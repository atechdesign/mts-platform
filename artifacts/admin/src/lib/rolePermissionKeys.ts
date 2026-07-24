import { ROLE_LABEL_TO_ID } from "@/lib/moduleConfig";

/**
 * Client-side read of the Workflow v2 permission keys granted to the logged-in
 * user's role. The server is still the only authority (see mts-api-v3
 * `middlewares/require-permission.ts`, which fails closed) — this exists so the
 * UI can hide controls the caller could never use, instead of showing a button
 * that always answers 403.
 *
 * Keys come from the role matrix that `moduleConfig._doSync` fetches from
 * `GET /api/role-permissions` and write-through-caches into localStorage, so a
 * cold cache reads as "no permission" until that sync lands.
 */

export const AUTH_SESSION_KEY = "mts_auth";
export const ROLE_PERMISSIONS_CACHE_KEY = "mts_role_permissions_cache";

type StoredAuthSession = {
  role?: string;
  roleKey?: string;
};

type StoredRolePermissionRow = {
  roleName?: string;
  permissionKeys?: unknown;
};

function readJsonStorage<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function resolveStoredRoleKey(auth: StoredAuthSession | null): string | null {
  const roleKey = typeof auth?.roleKey === "string" ? auth.roleKey.trim() : "";
  if (roleKey) return roleKey;

  const role = typeof auth?.role === "string" ? auth.role.trim() : "";
  if (!role) return null;
  return ROLE_LABEL_TO_ID[role] ?? role;
}

/** Read the permission keys granted to the current user's role. */
export function currentRolePermissionKeys(): string[] {
  const auth = readJsonStorage<StoredAuthSession>(AUTH_SESSION_KEY);
  const roleKey = resolveStoredRoleKey(auth);
  const roleLabel = typeof auth?.role === "string" ? auth.role : null;
  if (!roleKey && !roleLabel) return [];

  const rows =
    readJsonStorage<StoredRolePermissionRow[]>(ROLE_PERMISSIONS_CACHE_KEY) ?? [];
  const row =
    rows.find((item) => item.roleName === roleKey) ??
    rows.find((item) => ROLE_LABEL_TO_ID[String(item.roleName ?? "")] === roleKey) ??
    rows.find((item) => item.roleName === roleLabel);

  return Array.isArray(row?.permissionKeys)
    ? row.permissionKeys.filter((key): key is string => typeof key === "string")
    : [];
}

/** True when the current user's role holds `permissionKey`. Fails closed. */
export function hasCurrentRolePermission(permissionKey: string): boolean {
  return currentRolePermissionKeys().includes(permissionKey);
}

/**
 * Whether the role matrix has actually been synced yet. Callers need this to
 * tell "this role has no grant" apart from "the cache has not landed", which
 * both read as zero keys — without it, every hard load flashes a spurious
 * no-permission state before `_doSync` finishes.
 */
export function isRolePermissionCacheReady(): boolean {
  const rows = readJsonStorage<StoredRolePermissionRow[]>(ROLE_PERMISSIONS_CACHE_KEY);
  return Array.isArray(rows) && rows.length > 0;
}
