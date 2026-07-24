import type { Request, Response, NextFunction } from "express";
import { pool } from "../db";
import { logger } from "../lib/logger";
import { canonicalRoleId } from "./require-role";
import {
  resolvePermission,
  normalizeGrantedKeys,
} from "../lib/workflow-permission-keys";

/**
 * Granular Workflow v2 permission gate (Task 0.3) — ADDITIVE to requireRole /
 * requireApprover. Gates a workflow *action* on a permission key granted to the
 * caller's role in `role_permissions.permission_keys`. Fails closed: if the
 * grant can't be loaded, only super_admin automation-retry keys pass (see
 * resolvePermission). Role matching goes through `canonicalRoleId` so a Lao/label
 * role resolves to its canonical id — never hard-coded display labels.
 */

interface CacheEntry {
  keys: string[];
  expires: number;
}
const roleCache = new Map<string, CacheEntry>();
const TTL_MS = 30_000;

/** Load (cached) the permission keys granted to a canonical role. */
export async function loadRolePermissionKeys(
  canonicalRole: string,
): Promise<string[]> {
  if (!canonicalRole) return [];
  const now = Date.now();
  const cached = roleCache.get(canonicalRole);
  if (cached && cached.expires > now) return cached.keys;

  let keys: string[] = [];
  try {
    const res = await pool.query(
      `SELECT permission_keys FROM role_permissions WHERE role_name = $1 LIMIT 1`,
      [canonicalRole],
    );
    keys = normalizeGrantedKeys(res.rows[0]?.permission_keys);
  } catch (err) {
    // Fail closed — a missing column / DB blip must not silently grant access.
    logger.warn(
      { err, canonicalRole },
      "[require-permission] grant load failed (fail-closed)",
    );
    keys = [];
  }
  roleCache.set(canonicalRole, { keys, expires: now + TTL_MS });
  return keys;
}

/** Grant/replace the permission keys for a role (ops/seed) + bust the cache. */
export async function setRolePermissionKeys(
  canonicalRole: string,
  keys: string[],
): Promise<void> {
  await pool.query(
    `UPDATE role_permissions SET permission_keys = $2::jsonb, updated_at = now()
      WHERE role_name = $1`,
    [canonicalRole, JSON.stringify(normalizeGrantedKeys(keys))],
  );
  roleCache.delete(canonicalRole);
}

/** Drop the grant cache (tests / after a permission-matrix save). */
export function clearPermissionCache(): void {
  roleCache.clear();
}

/**
 * Express middleware requiring a single permission key. `super_admin` passes
 * automation-retry keys implicitly but not business-approval keys.
 */
export function requirePermission(requiredKey: string) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "UNAUTHENTICATED", message: "Not authenticated" });
      return;
    }
    const canonical = canonicalRoleId(req.user.role);
    const granted = await loadRolePermissionKeys(canonical);
    if (!resolvePermission(granted, requiredKey, canonical)) {
      res.status(403).json({
        error: "FORBIDDEN",
        message: `Missing permission: ${requiredKey}`,
      });
      return;
    }
    next();
  };
}

/** Require ANY of the given keys (OR). */
export function requireAnyPermission(requiredKeys: string[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "UNAUTHENTICATED", message: "Not authenticated" });
      return;
    }
    const canonical = canonicalRoleId(req.user.role);
    const granted = await loadRolePermissionKeys(canonical);
    const ok = requiredKeys.some((k) => resolvePermission(granted, k, canonical));
    if (!ok) {
      res.status(403).json({
        error: "FORBIDDEN",
        message: `Missing any of: ${requiredKeys.join(", ")}`,
      });
      return;
    }
    next();
  };
}
