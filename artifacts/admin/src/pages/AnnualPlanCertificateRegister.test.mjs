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

const page = read("pages/AnnualPlanCertificateRegisterPage.tsx");
const app = read("App.tsx");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");

assert.match(
  app,
  /<Route path="\/annual-plan-certificate-register">[\s\S]*?<RedirectToExistingWorkflowPage to="\/approval-management\?tab=quota_plan" \/>[\s\S]*?<\/Route>/,
  "annual plan certificate register alias should redirect to the existing approval quota-plan workflow tab",
);
assert.doesNotMatch(
  sidebar,
  /to: "\/annual-plan-certificate-register"/,
  "sidebar must not render a separate annual plan certificate register menu item",
);
assert.doesNotMatch(
  moduleConfig,
  /route: "\/annual-plan-certificate-register"/,
  "Access Control registry must not manage annual certificate register as a separate route",
);
assert.match(
  page,
  /\/api\/annual-plan-certificates\/register/,
  "page must read the v2 certificate register API",
);
assert.match(
  page,
  /annual-plan-certificates\/\$\{encodeURIComponent\(row\.id\)\}\/document/,
  "register rows should link to the scoped annual certificate document artifact",
);
assert.match(
  page,
  /data-testid=\{`annual-certificate-document-\$\{row\.id\}`\}/,
  "register rows should expose a stable document download/open test id",
);
assert.match(
  page,
  /data-testid="page-annual-plan-certificate-register"/,
  "page should have a stable smoke-test id",
);
assert.doesNotMatch(
  page,
  /apiRequest\("POST"|apiRequest\("PATCH"|apiRequest\("PUT"|apiRequest\("DELETE"/,
  "minister register page must stay read-only",
);

console.log("annual plan certificate register UI guards passed");
