import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Guards the permission pipeline against the "menu that cannot be turned
// off" class of bug:
//   1. Every route the sidebar renders must exist in ALL_MENU_ITEMS (or be
//      an alias of one) — otherwise the Access Control matrix cannot manage
//      it and sanitizeMenuAccess strips it from every saved snapshot.
//   2. The sidebar's showMenu fallback must stay fail-CLOSED for unknown
//      routes (isMenuItemVisible stays fail-open only for the route guard).
//   3. The Access Management panel's role default must stay deny-all.
//   4. The legacy RolePermissionsPage (grant-everything defaults) must not
//      come back.

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const panel = read("components/AccessManagementPanel.tsx");

const HIDDEN_INTERNAL_MENU_ROUTES = [
  "/operations-report",
  "/licenses",
  "/production-monitoring",
  "/mineral-quality",
  "/mineral-market",
  "/incident-reports",
  "/cms-integration",
  "/lifmis-integration",
  "/internet-starlink",
  "/gps-integration",
  "/weighbridge-integration",
  "/customs-integration",
  "/iot-devices",
];
const EXPECTED_REVENUE_SALES_TAX_LABEL = "ການຈຳໜ່າຍ ແລະ ພາສີ";
const LEGACY_REVENUE_SALES_TAX_LABEL = "ການຈັດຊື້-ຈຳໜ່າຍ ແລະ ພາສີ";

// ── 1. Sidebar route coverage ────────────────────────────────────────────────
const registryRoutes = new Set(
  [...moduleConfig.matchAll(/route: "([^"]+)"/g)].map((m) => m[1]),
);
assert.ok(
  registryRoutes.size > 50,
  `ALL_MENU_ITEMS should parse (got ${registryRoutes.size} routes)`,
);

const aliasBlock = moduleConfig.match(
  /const MENU_ROUTE_ALIASES[^=]*= \{([\s\S]*?)\};/,
);
assert.ok(aliasBlock, "MENU_ROUTE_ALIASES should exist in moduleConfig.ts");
const aliasRoutes = new Set(
  [...aliasBlock[1].matchAll(/"([^"]+)":/g)].map((m) => m[1]),
);

// Dashboard module views rendered as sidebar entries; their permissions are
// checked against the registry routes in parentheses by the sidebar code:
// "/?module=overview" → "/", "/?module=alarm" → "/alarm".
const moduleViewEntries = new Set(["/?module=overview", "/?module=alarm"]);

const sidebarRoutes = [...sidebar.matchAll(/to: "([^"]+)"/g)].map((m) => m[1]);
assert.ok(
  sidebarRoutes.length > 30,
  `sidebar routes should parse (got ${sidebarRoutes.length})`,
);

const hiddenSidebarRoutes = HIDDEN_INTERNAL_MENU_ROUTES.filter((route) =>
  sidebarRoutes.includes(route),
);
assert.deepEqual(
  hiddenSidebarRoutes,
  [],
  `requested internal menu routes must not render in the admin sidebar: ${hiddenSidebarRoutes.join(", ")}`,
);
assert.match(
  sidebar,
  new RegExp(EXPECTED_REVENUE_SALES_TAX_LABEL, "u"),
  "revenue/sales/tax group must use the requested Lao label",
);
assert.doesNotMatch(
  sidebar,
  new RegExp(LEGACY_REVENUE_SALES_TAX_LABEL, "u"),
  "revenue/sales/tax group must not keep the old purchasing wording",
);

const unmanaged = [...new Set(sidebarRoutes)].filter(
  (route) =>
    !registryRoutes.has(route) &&
    !aliasRoutes.has(route) &&
    !moduleViewEntries.has(route),
);
assert.deepEqual(
  unmanaged,
  [],
  `every sidebar menu route must be manageable from the Access Control matrix ` +
    `(add it to ALL_MENU_ITEMS in moduleConfig.ts with the right moduleId/groupId): ${unmanaged.join(", ")}`,
);

// ── 1b. Hidden internal routes stay out of the permission matrix ────────────
const allMenuItemsBlock = moduleConfig.match(
  /export const ALL_MENU_ITEMS[\s\S]*?\n\];/,
);
assert.ok(allMenuItemsBlock, "ALL_MENU_ITEMS block should parse");
const internalPermissionRoutes = new Set(
  [...allMenuItemsBlock[0].matchAll(/route: "([^"]+)"/g)].map((m) => m[1]),
);
const hiddenPermissionRoutes = HIDDEN_INTERNAL_MENU_ROUTES.filter((route) =>
  internalPermissionRoutes.has(route),
);
assert.deepEqual(
  hiddenPermissionRoutes,
  [],
  `requested hidden routes must not appear in /user-settings?tab=permissions&scope=internal: ${hiddenPermissionRoutes.join(", ")}`,
);

// ── 2. showMenu stays fail-closed for unknown routes ────────────────────────
const showMenuBlock = sidebar.match(
  /const showMenu = \(route: string\) => \{([\s\S]*?)\n  \};/,
);
assert.ok(showMenuBlock, "showMenu should exist in the sidebar");
assert.match(
  showMenuBlock[1],
  /return false;\s*$/,
  "showMenu must end by failing CLOSED for routes the matrix cannot manage",
);
assert.doesNotMatch(
  showMenuBlock[1],
  /return isMenuItemVisible\(/,
  "showMenu must not fall back to isMenuItemVisible (fail-open for the route guard)",
);

// ── 3. Panel role default stays deny-all ────────────────────────────────────
const buildDefaultBlock = panel.match(
  /function buildDefault\([\s\S]*?\n\}/,
);
assert.ok(buildDefaultBlock, "buildDefault should exist in AccessManagementPanel");
assert.doesNotMatch(
  buildDefaultBlock[0],
  /canView: true/,
  "new/unseeded roles must default to zero permissions (deny-all)",
);

// ── 4. Legacy grant-all editor stays deleted ─────────────────────────────────
assert.ok(
  !existsSync(join(srcRoot, "pages/RolePermissionsPage.tsx")),
  "RolePermissionsPage.tsx (legacy editor with grant-all defaults) must stay deleted — " +
    "use AccessManagementPanel at /user-settings?tab=permissions instead",
);

// ── 5. Empty sidebar groups must not render orphan headers ──────────────────
assert.match(
  sidebar,
  /fReports\.length === 0 &&\s*!showAnalyticsEntry &&\s*!showAlarmEntry/,
  "the Reporting group must skip rendering when every child is permission-hidden",
);

console.log("SidebarPermissionCoverage: all assertions passed");
