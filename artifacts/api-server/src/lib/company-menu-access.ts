import { db } from "../db";
import { companiesTable } from "../db/schema/companies";
import { systemConfigTable, rolePermissionsTable } from "../db/schema/admin";
import { eq } from "drizzle-orm";

// system_config key holding the "default for ALL companies" portal menu list.
// Deliberately SEPARATE from role_permissions.menu_access — the seeded company
// role rows are dirty (the `company` row is all-false, `company_user` has some
// company routes false), and the portal intentionally ignores them to avoid
// locking company users out. This clean key is the only source for the default.
export const COMPANY_MENU_DEFAULT_KEY = "portal_company_menu_default";

// Logistics-only default for TRANSPORT-type companies (company_type='transport').
// Separate blob so mining and transport companies get different baselines.
export const TRANSPORT_MENU_DEFAULT_KEY = "portal_transport_menu_default";

/**
 * A single per-company portal menu override entry. `route` is a portal sidebar
 * route (e.g. "/e-permit"); `canView` flips it on/off for THIS company only,
 * relative to the company-role baseline the portal applies by default.
 */
export interface CompanyMenuAccessEntry {
  route: string;
  canView: boolean;
}

/**
 * Normalize arbitrary client input into a clean override list.
 * - non-array / null → null (= "no override", follow the baseline)
 * - dedupes by route (last write wins), drops entries without a "/" route
 * - an empty result normalizes to null so clearing all toggles reverts the
 *   company to the default baseline instead of pinning an empty override.
 */
export function sanitizeCompanyMenuAccess(
  input: unknown,
): CompanyMenuAccessEntry[] | null {
  if (!Array.isArray(input)) return null;
  const byRoute = new Map<string, CompanyMenuAccessEntry>();
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const route = String((raw as { route?: unknown }).route ?? "").trim();
    if (!route.startsWith("/")) continue;
    byRoute.set(route, {
      route,
      canView: (raw as { canView?: unknown }).canView === true,
    });
  }
  const out = [...byRoute.values()];
  return out.length ? out : null;
}

/** Read a company's stored portal menu override (null when unset). */
export async function getCompanyMenuAccess(
  companyId: number,
): Promise<CompanyMenuAccessEntry[] | null> {
  const [row] = await db
    .select({ menuAccess: companiesTable.menuAccess })
    .from(companiesTable)
    .where(eq(companiesTable.id, companyId))
    .limit(1);
  if (!row) return null;
  return sanitizeCompanyMenuAccess(row.menuAccess);
}

/** Read a menu-default blob from system_config by key (null when unset). */
async function readMenuDefaultByKey(
  key: string,
): Promise<CompanyMenuAccessEntry[] | null> {
  const [row] = await db
    .select({ data: systemConfigTable.data })
    .from(systemConfigTable)
    .where(eq(systemConfigTable.key, key))
    .limit(1);
  if (!row) return null;
  return sanitizeCompanyMenuAccess(row.data);
}

/** Read the "default for all (mining) companies" portal menu list. */
export async function getCompanyMenuDefault(): Promise<
  CompanyMenuAccessEntry[] | null
> {
  return readMenuDefaultByKey(COMPANY_MENU_DEFAULT_KEY);
}

/**
 * Pick the all-companies default blob for a company TYPE. 'transport' companies
 * get the logistics-only transport blob; everything else (mining/trading/null)
 * gets the standard mining default.
 */
export async function getMenuDefaultForType(
  companyType: string | null | undefined,
): Promise<CompanyMenuAccessEntry[] | null> {
  const key =
    companyType === "transport"
      ? TRANSPORT_MENU_DEFAULT_KEY
      : COMPANY_MENU_DEFAULT_KEY;
  return readMenuDefaultByKey(key);
}

/** Read a company's business type ('mining' | 'trading' | 'transport'). */
export async function getCompanyType(
  companyId: number,
): Promise<string | null> {
  const [row] = await db
    .select({ companyType: companiesTable.companyType })
    .from(companiesTable)
    .where(eq(companiesTable.id, companyId))
    .limit(1);
  return row?.companyType ?? null;
}

/**
 * Fold an ADMIN-CREATED (non-system) portal role's menu_access into the portal
 * menu resolution. Returns a clean {route,canView} list, or null when the role
 * must NOT affect resolution.
 *
 * Why this is safe (and why it's scoped to non-system roles):
 * The portal's isMenuItemVisible() treats the my-menu-access list as
 * AUTHORITATIVE — it's checked before the "company baseline routes are always
 * visible" exemption that protects company users from lockout. So whatever we
 * fold in here CAN hide company menus. To keep that power from re-introducing
 * the historic all-false lockout we:
 *   - only apply NON-SYSTEM roles (is_system=false) — i.e. roles an admin
 *     created/edited via the panel. The seeded, deliberately-ignored `company`
 *     / `company_user` rows are is_system=true and stay ignored, so existing
 *     company users' behavior is unchanged;
 *   - fail OPEN: a role that grants nothing (empty list / every canView false)
 *     is treated as "not configured yet" and skipped, so a user assigned to a
 *     freshly-created blank role is never locked out of everything;
 *   - never emit "/" (the always-exempt portal landing route).
 *
 * `menu_access` rows carry the richer admin-matrix shape
 * ({route, canView, canCreate, ...}); only `canView` matters for the portal
 * sidebar, so we project down to {route, canView}.
 */
/**
 * Pure projection + safety filter for a role's stored menu_access. Extracted
 * from the DB read so it can be unit-tested. See getPortalRoleMenuOverride for
 * the safety rationale. Returns null when the role must not affect resolution.
 */
export function projectRoleMenuOverride(
  rawMenuAccess: unknown,
  isSystem: boolean,
): CompanyMenuAccessEntry[] | null {
  if (isSystem) return null; // seeded/dirty rows stay ignored
  const raw = Array.isArray(rawMenuAccess) ? rawMenuAccess : [];
  const byRoute = new Map<string, CompanyMenuAccessEntry>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const route = String((entry as { route?: unknown }).route ?? "").trim();
    // Skip malformed routes and never hide the always-exempt landing route.
    if (!route.startsWith("/") || route === "/") continue;
    byRoute.set(route, {
      route,
      canView: (entry as { canView?: unknown }).canView === true,
    });
  }
  const list = [...byRoute.values()];
  // Fail open: an unconfigured / all-hidden role must not lock the user out.
  if (!list.some((e) => e.canView)) return null;
  return list;
}

export async function getPortalRoleMenuOverride(
  roleName: string | null | undefined,
): Promise<CompanyMenuAccessEntry[] | null> {
  if (!roleName) return null;
  const [row] = await db
    .select({
      menuAccess: rolePermissionsTable.menuAccess,
      isSystem: rolePermissionsTable.isSystem,
    })
    .from(rolePermissionsTable)
    .where(eq(rolePermissionsTable.roleName, roleName))
    .limit(1);
  if (!row) return null;
  return projectRoleMenuOverride(row.menuAccess, row.isSystem);
}

/**
 * Merge the all-companies default with a per-company override. Both are
 * per-route {route,canView} lists; the per-company override WINS on any route
 * it names, otherwise the default applies. Routes named by neither are absent
 * from the result → the portal falls back to its baseline for them.
 */
export function mergeMenuAccess(
  base: CompanyMenuAccessEntry[] | null,
  override: CompanyMenuAccessEntry[] | null,
): CompanyMenuAccessEntry[] | null {
  const byRoute = new Map<string, CompanyMenuAccessEntry>();
  for (const e of base ?? []) byRoute.set(e.route, { ...e });
  for (const e of override ?? []) byRoute.set(e.route, { ...e });
  const out = [...byRoute.values()];
  return out.length ? out : null;
}
