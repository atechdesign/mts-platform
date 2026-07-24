import { isCompanyRoleKey } from "@admin/lib/moduleConfig";

/** Read the logged-in account's roleKey synchronously from mts_auth. */
export function getStoredRoleKey(): string {
  try {
    return JSON.parse(localStorage.getItem("mts_auth") || "{}").roleKey || "";
  } catch {
    return "";
  }
}

/**
 * True when the logged-in account is a company/operator role (rendered under
 * CompanyShell); false for government/internal roles (rendered under the MoF
 * Layout). This mirrors `ActiveShell` in App.tsx so role-branched pages pick
 * the same audience the shell does — synchronous, no flicker.
 *
 * Pattern for dual-audience pages:
 *   if (!isCompanyView()) return <FooGovView />;   // gov officer console
 *   ... existing company-scoped view ...
 */
export function isCompanyView(): boolean {
  return isCompanyRoleKey(getStoredRoleKey());
}
