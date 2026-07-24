import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

function routeObject(source, route) {
  const match = source.match(
    new RegExp(`\\{[\\s\\S]*?route: "${route}"[\\s\\S]*?\\n\\s*\\}`, "u"),
  );
  assert.ok(match, `${route} route entry should exist`);
  return match[0];
}

const REQUESTED_LABEL = "ກວດຄຸນນະພາບແຮ່ທາດ";
const REQUESTED_LABEL_EN = "Mineral Quality Control";
const REQUESTED_CREATE_LABEL = "ສ້າງການກວດຄຸນນະພາບ";
const CANONICAL_ROUTE = "/mineral-quality-control";
const LEGACY_ROUTE = "/sales-declaration";
const LEGACY_MENU_LABEL = "ການແຈ້ງຈຳໜ່າຍ";

const listPage = read("pages/SalesDeclarationPage.tsx");
const createForm = read("components/CreateSalesDeclarationForm.tsx");
const detailPage = read("pages/SalesDeclarationDetailPage.tsx");
const app = read("App.tsx");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const portalMenuCatalog = read("lib/portalMenuCatalog.ts");
const translations = read("lib/translations.ts");

assert.match(
  listPage,
  new RegExp(`pageTitle: \\{ lo: "${REQUESTED_LABEL}"`, "u"),
  "/sales-declaration page heading should use the requested Lao name",
);
assert.match(
  listPage,
  new RegExp(`breadSales: \\{ lo: "${REQUESTED_LABEL}"`, "u"),
  "/sales-declaration breadcrumb should use the requested Lao name",
);
assert.doesNotMatch(
  listPage,
  new RegExp(`pageTitle: \\{ lo: "${LEGACY_MENU_LABEL}"`, "u"),
  "/sales-declaration heading must not keep the old Lao menu name",
);
assert.match(
  listPage,
  /pageDesc:\s*\{\s*lo:\s*"[^"]*ກວດສອບຄຸນນະພາບ/u,
  "/mineral-quality-control description should describe quality checking",
);
assert.match(
  listPage,
  new RegExp(`createBtn: \\{ lo: "${REQUESTED_CREATE_LABEL}"`, "u"),
  "/mineral-quality-control create button should match the menu name",
);
assert.match(
  listPage,
  new RegExp(`setLocation\\("${CANONICAL_ROUTE}/create"\\)`, "u"),
  "list create button should navigate to the canonical quality-control URL",
);
assert.ok(
  listPage.includes("setLocation(`" + CANONICAL_ROUTE + "/${sale.id}`)"),
  "row click should navigate to the canonical quality-control detail URL",
);
assert.doesNotMatch(
  listPage,
  new RegExp(`setLocation\\("${LEGACY_ROUTE}/create"\\)`, "u"),
  "list page should not navigate new actions to the legacy sales-declaration URL",
);

const salesDeclarationSidebarBlock = sidebar.match(
  /label:\s*language === "lo"\s*\?\s*"([^"]+)"\s*:\s*"Mineral Quality Control",\s*to: "\/mineral-quality-control"/u,
);
assert.ok(
  salesDeclarationSidebarBlock,
  "/mineral-quality-control sidebar item should parse",
);
assert.equal(
  salesDeclarationSidebarBlock[1],
  REQUESTED_LABEL,
  "/mineral-quality-control sidebar item should use the requested Lao name",
);

assert.match(
  routeObject(moduleConfig, CANONICAL_ROUTE),
  new RegExp(`nameLao: "${REQUESTED_LABEL}"`, "u"),
  "/mineral-quality-control internal permission catalog should use the requested Lao name",
);
assert.match(
  routeObject(moduleConfig, CANONICAL_ROUTE),
  new RegExp(`nameEn: "${REQUESTED_LABEL_EN}"`, "u"),
  "/mineral-quality-control internal permission catalog should use the requested English name",
);
assert.match(
  moduleConfig,
  new RegExp(`"${LEGACY_ROUTE}": "${CANONICAL_ROUTE}"`, "u"),
  "legacy sales-declaration permission snapshots should normalize to the canonical route",
);

assert.match(
  routeObject(portalMenuCatalog, CANONICAL_ROUTE),
  new RegExp(`lo: "${REQUESTED_LABEL}"`, "u"),
  "/mineral-quality-control portal menu catalog should use the requested Lao name",
);
assert.match(
  routeObject(portalMenuCatalog, CANONICAL_ROUTE),
  new RegExp(`en: "${REQUESTED_LABEL_EN}"`, "u"),
  "/mineral-quality-control portal menu catalog should use the requested English name",
);

assert.match(
  translations,
  new RegExp(`salesDeclaration:\\s*\\{\\s*lo: "${REQUESTED_LABEL}"`, "u"),
  "shared sidebar translation for salesDeclaration should use the requested Lao name",
);
assert.match(
  translations,
  new RegExp(`en: "${REQUESTED_LABEL_EN}"`, "u"),
  "shared sidebar translation for salesDeclaration should use the requested English name",
);

assert.match(
  detailPage,
  new RegExp(`"${REQUESTED_LABEL_EN}"`, "u"),
  "/mineral-quality-control/:id breadcrumb parent should use the requested Lao name",
);
assert.match(
  detailPage,
  new RegExp(`useRoute<\\{ id: string \\}>\\("${CANONICAL_ROUTE}/:id"\\)`, "u"),
  "detail page should read params from the canonical quality-control URL",
);
assert.doesNotMatch(
  detailPage,
  new RegExp(`href="${LEGACY_ROUTE}"`, "u"),
  "detail page links should not point to the legacy route",
);
assert.ok(
  detailPage.includes(
    "setLocation(`" + CANONICAL_ROUTE + "/create?edit=${row.id}`)",
  ),
  "detail edit button should use the canonical quality-control create URL",
);

assert.match(
  createForm,
  new RegExp(`const back = \\(\\) => setLoc\\("${CANONICAL_ROUTE}"\\)`, "u"),
  "create/edit form back action should return to the canonical quality-control URL",
);
assert.match(
  createForm,
  new RegExp(`t\\("${REQUESTED_LABEL}", "Mineral Quality Control", lang\\)`, "u"),
  "create/edit form breadcrumb should match the menu name",
);
assert.match(
  createForm,
  new RegExp(`"${REQUESTED_CREATE_LABEL}ແຮ່ທາດ"`, "u"),
  "create/edit form heading should match the menu name",
);

assert.match(
  app,
  new RegExp(`path="${CANONICAL_ROUTE}/create"`),
  "App.tsx should register the canonical create route",
);
assert.match(
  app,
  new RegExp(`path="${CANONICAL_ROUTE}/:id"`),
  "App.tsx should register the canonical detail route",
);
assert.match(
  app,
  new RegExp(`path="${CANONICAL_ROUTE}"`),
  "App.tsx should register the canonical list route",
);
assert.match(
  app,
  new RegExp(`path="${LEGACY_ROUTE}/create"`),
  "App.tsx should preserve the legacy create route",
);
assert.match(
  app,
  new RegExp(`path="${LEGACY_ROUTE}/:id"`),
  "App.tsx should preserve the legacy detail route",
);
assert.match(
  app,
  new RegExp(`path="${LEGACY_ROUTE}"`),
  "App.tsx should preserve the legacy list route",
);

console.log("Sales declaration Lao label rename checks passed");
