/**
 * Regression test for the 2026-07-07 company-portal lockout:
 * role_permissions contains a placeholder row literally named "company"
 * (all canView:false) next to the real "company_user" row. Sessions whose
 * DB role is "company" must resolve to company_user — and must NEVER be
 * clobbered back to "company" by refreshAuthRoleKey after a config sync.
 *
 * Run:  ../mts-api-v3/node_modules/.bin/tsx admin-app/src/lib/RoleKeyResolve.test.mts
 * (any tsx works — the module under test has zero imports)
 */

// ── Browser-global stubs (module under test touches these lazily) ──────────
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
const { refreshAuthRoleKey, isMenuItemVisible, isCompanyRoleKey } = mod;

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

const ROUTES = ["/", "/sales-declaration", "/e-permit", "/user-settings"];

// Adversarial row order: the dead "company" placeholder row FIRST, so any
// order-dependent find() would hit it before company_user.
const CACHE = [
  {
    roleName: "company",
    displayNameLao: "ບໍລິສັດ",
    displayNameEn: "Company",
    menuAccess: perms(false, ROUTES),
  },
  {
    roleName: "company_user",
    displayNameLao: "ຜູ້ໃຊ້ຂອງບໍລິສັດ",
    displayNameEn: "Company User",
    menuAccess: perms(true, ["/", "/sales-declaration", "/e-permit"]),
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

// 1. Healthy session must NOT be clobbered by a config-sync event.
seed({ role: "company", roleKey: "company_user" });
check("no-clobber: refreshAuthRoleKey returns false", refreshAuthRoleKey(), false);
check("no-clobber: roleKey still company_user", roleKeyNow(), "company_user");

// 2. Already-poisoned session (roleKey "company") must self-heal.
seed({ role: "company", roleKey: "company" });
check("heal: refreshAuthRoleKey returns true", refreshAuthRoleKey(), true);
check("heal: roleKey re-resolved to company_user", roleKeyNow(), "company_user");

// 3. Menus resolve from the company_user row despite the dead row being
//    first in the cache array (order-independence) — and the company shell
//    recognises the key.
seed({ role: "company", roleKey: "company_user", email: "x@y.z" });
check("menu: /sales-declaration visible", isMenuItemVisible("/sales-declaration"), true);
check("menu: /e-permit visible", isMenuItemVisible("/e-permit"), true);
check("menu: /user-settings still hidden", isMenuItemVisible("/user-settings"), false);
check("shell: isCompanyRoleKey(company_user)", isCompanyRoleKey("company_user"), true);

// 4. The feature refreshAuthRoleKey exists for must keep working: a custom
//    role that was deleted/renamed re-resolves from its display label.
seed({ role: "ATECH Admin", roleKey: "custom_dead" });
check("custom-role catch-up: returns true", refreshAuthRoleKey(), true);
check("custom-role catch-up: resolves custom_live", roleKeyNow(), "custom_live");

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
