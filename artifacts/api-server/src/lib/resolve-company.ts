import { db } from "../db";
import { companiesTable } from "../db/schema/companies";
import { systemUsersTable } from "../db/schema/admin";
import { eq } from "drizzle-orm";

/**
 * Resolve the company a user belongs to. Returns null if not resolvable.
 * Tries email match first (companies.email == system_users.email), then
 * falls back to a name match on system_users.companyName == companies.nameLao.
 *
 * Used by the quota submission/list endpoints to force company scoping for
 * company-side users so they cannot impersonate another company by sending a
 * different `companyId` / `tin` in the request body.
 */
export async function resolveCompanyForUser(
  userId: number | string,
): Promise<{
  id: number;
  tin: string | null;
  nameLao: string;
  companyType: string | null;
} | null> {
  const numericId = typeof userId === "string" ? Number(userId) : userId;
  if (!Number.isFinite(numericId)) return null;

  const [user] = await db
    .select({
      email: systemUsersTable.email,
      companyName: systemUsersTable.companyName,
      companyId: systemUsersTable.companyId,
    })
    .from(systemUsersTable)
    .where(eq(systemUsersTable.id, numericId))
    .limit(1);
  if (!user) return null;

  // 0. Authoritative relational link (added 2026-05). When present this is the
  //    single source of truth — no fuzzy matching needed.
  if (user.companyId != null) {
    const [byId] = await db
      .select({
        id: companiesTable.id,
        tin: companiesTable.tin,
        nameLao: companiesTable.nameLao,
        companyType: companiesTable.companyType,
      })
      .from(companiesTable)
      .where(eq(companiesTable.id, user.companyId))
      .limit(1);
    if (byId) return byId;
  }

  // 1. Email match (most reliable — companies.email is set when a portal
  //    user registers and is mapped to a company record)
  if (user.email) {
    const [byEmail] = await db
      .select({
        id: companiesTable.id,
        tin: companiesTable.tin,
        nameLao: companiesTable.nameLao,
        companyType: companiesTable.companyType,
      })
      .from(companiesTable)
      .where(eq(companiesTable.email, user.email))
      .limit(1);
    if (byEmail) return byEmail;
  }

  // 2. Fallback: legacy users whose `system_users.companyName` text matches
  //    `companies.nameLao` exactly.
  if (user.companyName) {
    const [byName] = await db
      .select({
        id: companiesTable.id,
        tin: companiesTable.tin,
        nameLao: companiesTable.nameLao,
        companyType: companiesTable.companyType,
      })
      .from(companiesTable)
      .where(eq(companiesTable.nameLao, user.companyName))
      .limit(1);
    if (byName) return byName;
  }

  return null;
}

/**
 * The company id to embed in a freshly-minted JWT. Prefers the authoritative
 * relational link / email / name resolution used everywhere else, and falls
 * back to the raw column only if resolution turns up nothing. Company-side
 * accounts often have `system_users.company_id = null` but still map to a
 * company via email/name — without this, `signAccessToken` would mint a token
 * with no companyId and the caller would fail `MQC_COMPANY_REQUIRED` (and any
 * other company-scoped write) at request time even though their login profile
 * shows the resolved company.
 */
export async function resolveCompanyIdForToken(
  userId: number | string,
  rawCompanyId?: number | null,
): Promise<number | null> {
  try {
    const company = await resolveCompanyForUser(userId);
    if (company?.id != null) return company.id;
  } catch (e: any) {
    console.warn("[resolveCompanyIdForToken] resolve failed:", e?.message);
  }
  return rawCompanyId ?? null;
}

/**
 * Government / officer roles that are allowed to act on any company's quota
 * data. Submissions / reads from any other role are force-scoped to the
 * caller's own company (resolved via `resolveCompanyForUser`).
 */
export const GOVERNMENT_ROLES = new Set([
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
  "wim_officer",
  "officer",
  "checkpoint_officer",
]);

export function isGovernmentRole(role: string | undefined | null): boolean {
  // Company read scoping is ON by default. Local demos can still opt out with
  // MTS_SCOPE_BY_COMPANY=false, but production-like runs should not leak data
  // between company users.
  if (process.env.MTS_SCOPE_BY_COMPANY === "false") return true;
  if (!role) return false;
  const r = role.trim();
  if (GOVERNMENT_ROLES.has(r)) return true;
  // The DB sometimes stores roles as display labels (e.g. "Super Admin")
  // instead of canonical ids ("super_admin"). Normalize before comparing so a
  // government/super-admin user isn't mistakenly treated as company-scoped
  // (which would 400 them out of /api/companies and leave the company picker
  // empty).
  const canonical = r.toLowerCase().replace(/\s+/g, "_");
  if (GOVERNMENT_ROLES.has(canonical)) return true;
  // Custom roles are created from the admin role-permission UI for internal
  // departments. They are not portal-company roles, so keep their reads
  // government-scoped instead of forcing a company link.
  if (canonical.startsWith("custom_")) return true;
  return false;
}

/**
 * Portal-side (company/operator) roles. These callers must always be
 * force-scoped to their OWN company — they can never read or write another
 * company's rows even if they send a different companyId/tin/:id in the
 * request. Kept in sync with the local copies historically duplicated across
 * quotas/permits/production/company-machineries route handlers.
 */
export const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
]);

export function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

/**
 * True when the caller's reads/writes must be force-scoped to their own
 * company. Explicit portal roles always qualify; any other non-government
 * role also qualifies (fail-closed) so an unknown/custom company role can
 * never widen its scope by omission.
 */
export function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return (
    COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role)
  );
}
