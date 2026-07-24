import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const read = (relativePath) => readFileSync(join(srcRoot, relativePath), "utf8");

const registryPath = join(srcRoot, "company/companyWorkflowParity.ts");
assert.equal(
  existsSync(registryPath),
  true,
  "portal company workflow parity registry must exist",
);

const registrySource = read("company/companyWorkflowParity.ts");
const companyNavSource = read("company/companyNav.ts");
const moduleConfigSource = read("lib/moduleConfig.ts");
const requiredRoutes = [
  "/company-management",
  "/concession-project",
  "/quota-management",
  "/quota-management/create-annual",
  "/quota-management/create-sales-plan",
  "/resource-calculation",
  "/resource-calculation/create",
  "/sales-declaration",
  "/sales-declaration/create",
  "/e-permit",
  "/tax-declaration",
  "/transport-manifest",
  "/mineral-ledger",
  "/stockyard",
];

for (const route of requiredRoutes) {
  assert.match(
    registrySource,
    new RegExp(route.replaceAll("/", "\\/")),
    `portal parity registry must cover ${route}`,
  );
}

assert.match(
  registrySource,
  /companyScoped:\s*true/,
  "registry must explicitly mark portal workflows as company-scoped",
);
assert.match(
  registrySource,
  /status:\s*"admin_parity"/,
  "registry must identify workflows already aligned with the admin UX",
);
assert.match(
  registrySource,
  /status:\s*"admin_only"/,
  "registry must distinguish admin-owned actions from unfinished portal work",
);
assert.doesNotMatch(
  registrySource,
  /status:\s*"portal_pending"/,
  "high-priority portal/company workflows must not remain as generic pending placeholders",
);
assert.doesNotMatch(
  registrySource,
  /id:\s*"sales-declaration-create-detail"[\s\S]*?status:\s*"portal_pending"/,
  "sales declaration create/detail must not remain a portal-pending workflow",
);
assert.doesNotMatch(
  registrySource,
  /id:\s*"concession-project-create[\s\S]*?status:\s*"portal_pending"/,
  "concession-project create must open the company-scoped portal create surface",
);
assert.match(
  registrySource,
  /getPortalWorkflowNotice/,
  "registry must expose a lookup helper for route-specific portal notices",
);

const companyShellRoutes = [
  "/",
  "/company-management",
  "/concession-project",
  "/field-maps",
  "/labor-management",
  "/quota-management",
  "/mineral-quality",
  "/mineral-ledger",
  "/sales-declaration",
  "/resource-calculation",
  "/stockyard",
  "/heavy-machinery",
];

for (const route of companyShellRoutes) {
  assert.match(
    companyNavSource,
    new RegExp(route.replaceAll("/", "\\/")),
    `company sidebar must keep ${route} visible only when it is a real company-shell route`,
  );
  assert.match(
    moduleConfigSource,
    new RegExp(`COMPANY_PORTAL_ROUTES[\\s\\S]*${route.replaceAll("/", "\\/")}`),
    `moduleConfig COMPANY_PORTAL_ROUTES must include ${route} so RoutePermissionGuard does not deny visible company nav items`,
  );
}

assert.match(
  moduleConfigSource,
  /companyRouteAllowedByDefault[\s\S]*return true;[\s\S]*const roleAccess = getCurrentRoleMenuAccess/,
  "company portal routes must be allowed from the company default route list before stale role permission caches can deny them",
);

const appSource = read("App.tsx");
assert.match(
  appSource,
  /path="\/sales-declaration\/create"[\s\S]*?component=\{SalesDeclarationPage\}/,
  "portal /sales-declaration/create route must open the company sales declaration page, not a placeholder",
);
assert.match(
  appSource,
  /path="\/sales-declaration\/:id"[\s\S]*?component=\{SalesDeclarationPage\}/,
  "portal /sales-declaration/:id route must open the company sales declaration page, not a placeholder",
);
assert.match(
  appSource,
  /path="\/concession-project\/create"[\s\S]*?component=\{ConcessionProjectPage\}/,
  "portal /concession-project/create route must open the company concession create surface",
);

const salesDeclarationSource = read("pages/SalesDeclarationPage.tsx");
assert.match(
  salesDeclarationSource,
  /useLocation/,
  "SalesDeclarationPage must read the current route to support direct create/detail links",
);
assert.match(
  salesDeclarationSource,
  /cleanLocation\s*===\s*"\/sales-declaration\/create"[\s\S]*setCreateOpen\(true\)/,
  "SalesDeclarationPage must open the create form when navigated to /sales-declaration/create",
);

const concessionProjectSource = read("pages/ConcessionProjectPage.tsx");
assert.match(
  concessionProjectSource,
  /location\s*===\s*"\/concession-project\/create"[\s\S]*setCreateOpen\(true\)/,
  "ConcessionProjectPage must open the create dialog when navigated to /concession-project/create",
);

const comingSoonSource = read("pages/FeatureComingSoonPage.tsx");
assert.match(
  comingSoonSource,
  /getPortalWorkflowNotice/,
  "portal coming-soon page must render route-specific parity guidance",
);
assert.doesNotMatch(
  comingSoonSource,
  /ກຳລັງພັฒนา/,
  "portal coming-soon page must not keep mixed Thai/Lao placeholder copy",
);
