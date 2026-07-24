/**
 * Regression test mirroring the portal's RoleKeyResolve.test.mts
 * (2026-07-07 role-key clobber class of bugs).
 *
 * Admin-specific scenario: a session whose raw role is a DISPLAY LABEL that
 * also matches a custom role's display name (e.g. tax_director vs
 * custom_*ກົມສ່ວຍສາອາກອນ*) must not have its valid roleKey clobbered by
 * refreshAuthRoleKey after a config sync — and menu access must resolve from
 * the row named exactly after the roleKey, not whichever row the API
 * happened to return first.
 *
 * Run:  ../mts-api-v3/node_modules/.bin/tsx src/lib/RoleKeyResolve.test.mts
 */

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
};
(globalThis as any).window = globalThis;
(globalThis as any).dispatchEvent = () => true;
(globalThis as any).addEventListener = () => {};
(globalThis as any).CustomEvent = class {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};

const mod = await import("./moduleConfig.ts");
const { refreshAuthRoleKey, isMenuItemVisible } = mod;

const perms = (canView: boolean, routes: string[]) =>
  routes.map((route) => ({
    route,
    canView,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    canApprove: false,
    canExport: false,
  }));

const TAX_LABEL = "ຫົວໜ້າກົມສ່ວຍສາອາກອນ";

// Adversarial order: a dead row whose roleName EQUALS the raw role label
// comes first, so any order-dependent raw-label find() hits it before the
// real tax_director row.
const CACHE = [
  {
    roleName: TAX_LABEL,
    displayNameLao: TAX_LABEL,
    displayNameEn: "Tax Dept Head (placeholder)",
    menuAccess: perms(false, ["/", "/tax-collection"]),
  },
  {
    roleName: "tax_director",
    displayNameLao: TAX_LABEL,
    displayNameEn: "Tax Director",
    menuAccess: perms(true, ["/", "/tax-collection"]),
  },
  {
    roleName: "custom_live",
    displayNameLao: "ATECH ແອດມິນ",
    displayNameEn: "ATECH Admin",
    menuAccess: perms(true, ["/"]),
  },
];

let failures = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  →`, actual);
  if (!ok) {
    console.log(`      expected:`, expected);
    failures++;
  }
};
const seed = (auth: Record<string, unknown>) => {
  store.clear();
  localStorage.setItem("mts_role_permissions_cache", JSON.stringify(CACHE));
  localStorage.setItem("mts_auth", JSON.stringify(auth));
};
const roleKeyNow = () => JSON.parse(store.get("mts_auth")!).roleKey;

// 1. Valid built-in roleKey survives a config-sync re-resolve even though the
//    raw label ALSO matches other rows (display-name collision).
seed({ role: TAX_LABEL, roleKey: "tax_director" });
check("no-clobber: refreshAuthRoleKey returns false", refreshAuthRoleKey(), false);
check("no-clobber: roleKey still tax_director", roleKeyNow(), "tax_director");

// 2. Menu access comes from the exact roleKey row, not the dead row that
//    shares the raw label and sits first in the array.
seed({ role: TAX_LABEL, roleKey: "tax_director", email: "x@y.z" });
check("menu: /tax-collection visible", isMenuItemVisible("/tax-collection"), true);

// 3. The rename/delete catch-up feature still works: dead custom key
//    re-resolves from the display label.
seed({ role: "ATECH Admin", roleKey: "custom_dead" });
check("custom-role catch-up: returns true", refreshAuthRoleKey(), true);
check("custom-role catch-up: resolves custom_live", roleKeyNow(), "custom_live");

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
