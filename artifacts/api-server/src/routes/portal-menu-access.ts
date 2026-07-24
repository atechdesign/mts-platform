import { Router } from "express";
import { and, ilike, inArray, isNotNull, or } from "drizzle-orm";
import { db } from "../db";
import { systemUsersTable } from "../db/schema/admin";
import { requireAuth } from "../middlewares/require-auth";
import { resolveCompanyForUser } from "../lib/resolve-company";
import {
  getCompanyMenuAccess,
  getMenuDefaultForType,
  getPortalRoleMenuOverride,
  mergeMenuAccess,
} from "../lib/company-menu-access";

const router = Router();

/**
 * GET /api/portal/my-menu-access
 *
 * The logged-in company user's own portal menu override, resolved server-side.
 * The portal frontend can't rely on a companyId in localStorage (it's null for
 * some company users), so it asks the API and we resolve the company from the
 * session via resolveCompanyForUser (companyId → email → name fallback).
 *
 * Returns { companyId, menuAccess } — the EFFECTIVE list = all-companies default
 * merged with this company's per-company override (override wins per route).
 * menuAccess is null when neither is set (→ portal falls back to its baseline).
 * Non-company users (no resolvable company) get null so their own role/baseline
 * applies untouched.
 */
router.get("/portal/my-menu-access", requireAuth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: "Unauthenticated" });
    }
    const company = await resolveCompanyForUser(userId);
    if (!company) {
      return res.json({ companyId: null, menuAccess: null });
    }
    // Resolve the effective portal menu list in three layers, later WINS per
    // route:
    //   1. type default   — the all-companies baseline for this company's TYPE
    //      (transport → logistics-only, else mining).
    //   2. role override   — the user's ADMIN-CREATED custom portal role's
    //      menu_access (non-system only, fail-open — see getPortalRoleMenuOverride).
    //   3. per-company override — the admin's per-company toggles (ultimate
    //      escape hatch, always wins).
    const [def, roleOverride, override] = await Promise.all([
      getMenuDefaultForType(company.companyType),
      getPortalRoleMenuOverride(req.user?.role),
      getCompanyMenuAccess(company.id),
    ]);
    const menuAccess = mergeMenuAccess(
      mergeMenuAccess(def, roleOverride),
      override,
    );
    return res.json({
      companyId: company.id,
      companyType: company.companyType ?? "mining",
      menuAccess,
    });
  } catch (err) {
    console.error("GET /portal/my-menu-access error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// Company-side account categories (portal logins). Government/admin users have
// no company so resolveCompanyForUser returns null and they're filtered out.
const COMPANY_USER_CATEGORIES = ["company", "mining", "transport", "operator"];

/**
 * GET /api/portal/companies-by-user?q=<text>
 *
 * With `q`: find companies by their USER LOGIN (system_users.email / name), not
 * just company name/TIN — admins think in the accounts they log in with.
 * Without `q`: list ALL companies that have a portal user account, so the panel
 * can show the existing company users without requiring a search first.
 *
 * Either way each candidate user is resolved with resolveCompanyForUser
 * (companyId → email → name fallback) so it returns exactly the company that
 * login is scoped to in the portal (covers company users whose companyId is
 * null). Deduped by company.
 */
router.get("/portal/companies-by-user", requireAuth, async (req, res) => {
  const q = String(req.query.q || "").trim();
  try {
    const whereClause =
      q.length >= 2
        ? and(
            or(
              ilike(systemUsersTable.email, `%${q}%`),
              ilike(systemUsersTable.name, `%${q}%`),
            ),
            isNotNull(systemUsersTable.email),
          )
        : and(
            or(
              isNotNull(systemUsersTable.companyId),
              inArray(systemUsersTable.category, COMPANY_USER_CATEGORIES),
            ),
            isNotNull(systemUsersTable.email),
          );

    const users = await db
      .select({
        id: systemUsersTable.id,
        email: systemUsersTable.email,
        name: systemUsersTable.name,
      })
      .from(systemUsersTable)
      .where(whereClause)
      .orderBy(systemUsersTable.email)
      .limit(q.length >= 2 ? 20 : 80);

    const seen = new Set<number>();
    const companies: {
      id: number;
      nameLao: string;
      tin: string | null;
      companyType: string;
      matchedEmail: string;
    }[] = [];
    for (const u of users) {
      const company = await resolveCompanyForUser(u.id);
      if (company && !seen.has(company.id)) {
        seen.add(company.id);
        companies.push({
          id: company.id,
          nameLao: company.nameLao,
          tin: company.tin,
          companyType: company.companyType ?? "mining",
          matchedEmail: u.email,
        });
      }
      if (companies.length >= 60) break;
    }
    return res.json({ companies });
  } catch (err) {
    console.error("GET /portal/companies-by-user error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

export default router;
