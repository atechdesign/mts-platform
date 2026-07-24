import type { Request, Response, NextFunction } from "express";
import { resolveCompanyForUser } from "../lib/resolve-company";

/**
 * Roles permitted to administer their OWN company's users from the portal.
 *
 * Per the agreed model: the first user provisioned when a company registration
 * is approved is `operator_admin` — that user is the company administrator and
 * may manage the rest of their company's accounts. Ordinary company users
 * (`company_user`) cannot. `super_admin` manages everything via the global
 * /system-users endpoints, not these company-scoped ones.
 */
export const COMPANY_ADMIN_ROLES = new Set(["operator_admin"]);

/**
 * Gate for company-scoped endpoints. Requires:
 *   1. an authenticated caller (requireAuth must run first),
 *   2. a company-admin role, and
 *   3. a resolvable company.
 *
 * On success, `req.user.companyId` is guaranteed to be set to the caller's
 * company id, so downstream handlers can scope every query with it. The
 * companyId comes from the JWT claim when present; otherwise it is resolved
 * from the DB (covers tokens minted before the claim existed).
 */
export async function requireCompanyAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  if (!COMPANY_ADMIN_ROLES.has(req.user.role)) {
    res.status(403).json({
      error: "Forbidden — only a company administrator can manage company users",
      role: req.user.role,
    });
    return;
  }

  // Prefer the token claim; fall back to a DB resolve for older tokens.
  let companyId = req.user.companyId;
  if (companyId == null) {
    try {
      const company = await resolveCompanyForUser(req.user.id);
      companyId = company?.id;
    } catch (e: any) {
      console.error("[requireCompanyAdmin] resolveCompanyForUser failed:", e?.message);
    }
  }

  if (companyId == null) {
    res.status(403).json({
      error: "No company context — this account is not linked to a company",
    });
    return;
  }

  req.user.companyId = companyId;
  next();
}
