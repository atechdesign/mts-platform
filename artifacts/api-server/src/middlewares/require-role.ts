import type { Request, Response, NextFunction } from "express";

// The DB sometimes stores a user's role as a human-readable LABEL
// (e.g. "Super Admin", "MTS Admin", "ລັດຖະບານ") instead of the canonical id
// ("super_admin", "admin", "gov") that every backend role check uses. The JWT
// carries that raw label, so a legitimate Super Admin would be 403'd by
// requireRole(["super_admin"]) (e.g. when creating a system user). Normalize
// the role to its canonical id before comparing so both forms are accepted.
const ROLE_LABEL_TO_ID: Record<string, string> = {
  "Super Admin": "super_admin",
  "MTS Admin": "admin",
  Admin: "admin",
  Manager: "manager",
  Officer: "officer",
  Viewer: "viewer",
  Government: "gov",
  ລັດຖະບານ: "gov",
  "WIM Officer": "wim_officer",
  "ພະນັກງານ WIM": "wim_officer",
  "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM": "wim_officer",
};

/** Map a role label/id to its canonical id. Already-canonical ids pass
 *  through; unknown labels fall back to lowercase + spaces→underscore
 *  ("Super Admin" → "super_admin"). */
export function canonicalRoleId(role: string | undefined | null): string {
  const r = (role ?? "").toString().trim();
  if (!r) return "";
  if (ROLE_LABEL_TO_ID[r]) return ROLE_LABEL_TO_ID[r];
  return r.toLowerCase().replace(/\s+/g, "_");
}

/** True if the user's role (raw or normalized) is in the allowed set. */
function roleAllowed(allow: Set<string>, role: string | undefined | null): boolean {
  if (!role) return false;
  return allow.has(role) || allow.has(canonicalRoleId(role));
}

export const APPROVER_ROLES = new Set([
  "super_admin",
  "admin",
  "minister",
  "vice_minister",
  "director_general",
  "deputy_director",
  "section_head",
  "tax_director",
  "asset_director",
  "geology_director",
  "customs_director",
  "transport_director",
  "officer",
]);

export function requireRole(allowed: string[] | readonly string[]) {
  const allow = new Set(allowed);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (!roleAllowed(allow, req.user.role)) {
      res.status(403).json({ error: "Forbidden", role: req.user.role });
      return;
    }
    next();
  };
}

export function requireApprover() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (!roleAllowed(APPROVER_ROLES, req.user.role)) {
      res.status(403).json({ error: "Forbidden — role cannot approve", role: req.user.role });
      return;
    }
    next();
  };
}
