import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = dirname(__dirname);
const read = (relativePath) => readFileSync(join(srcDir, relativePath), "utf8");

const app = read("App.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");

const consolidatedRoutes = [
  "/annual-plan-review",
  "/annual-plan-certificate-register",
  "/quality-inspection-review",
  "/quality-inspection-execution",
  "/transport-movement-review",
  "/workflow-monitoring",
  "/checkpoint-clearance",
  "/workflow-v2-ops",
  "/workflow-v2-readiness",
];

for (const route of consolidatedRoutes) {
  assert.doesNotMatch(
    moduleConfig,
    new RegExp(`route:\\s*"${route.replace(/\//g, "\\/")}"`),
    `${route} should not be a standalone menu/access-control catalog item`,
  );
  assert.doesNotMatch(
    sidebar,
    new RegExp(`to:\\s*"${route.replace(/\//g, "\\/")}"`),
    `${route} should not be shown as a standalone sidebar item`,
  );
}

const redirects = [
  ["/annual-plan-review", "/approval-management?tab=quota_plan"],
  ["/annual-plan-certificate-register", "/approval-management?tab=quota_plan"],
  ["/quality-inspection-review", "/mineral-quality-control"],
  ["/quality-inspection-execution", "/mineral-quality-control"],
  ["/transport-movement-review", "/transport-manifest"],
  ["/workflow-monitoring", "/resource-calculation"],
  ["/checkpoint-clearance", "/checkpoint-officer"],
  ["/workflow-v2-ops", "/resource-calculation"],
  ["/workflow-v2-readiness", "/resource-calculation"],
];

for (const [from, to] of redirects) {
  assert.match(
    app,
    new RegExp(
      `<Route\\s+path="${from.replace(/\//g, "\\/")}"\\s*>[\\s\\S]*?<RedirectToExistingWorkflowPage\\s+to="${to.replace(/\//g, "\\/").replace(/\?/g, "\\?")}"\\s*\\/>[\\s\\S]*?<\\/Route>`,
    ),
    `${from} should redirect to the existing ${to} UI instead of rendering a separate workflow page`,
  );
}

assert.match(
  sidebar,
  /to:\s*"\/approval-management"[\s\S]*isActive\("\/annual-plan-review"\)[\s\S]*isActive\("\/annual-plan-certificate-register"\)/,
  "approval sidebar item should stay active when an old annual workflow alias is visited",
);
assert.match(
  sidebar,
  /to:\s*"\/mineral-quality-control"[\s\S]*isActive\("\/quality-inspection-review"\)[\s\S]*isActive\("\/quality-inspection-execution"\)/,
  "quality sidebar item should stay active when an old quality workflow alias is visited",
);
assert.match(
  sidebar,
  /to:\s*"\/transport-manifest"[\s\S]*isActive\("\/transport-movement-review"\)/,
  "transport manifest sidebar item should stay active when the old Flow 04 alias is visited",
);
assert.match(
  sidebar,
  /to:\s*"\/checkpoint-officer"[\s\S]*isActive\("\/checkpoint-clearance"\)/,
  "checkpoint-officer sidebar item should stay active when the old Flow 06 alias is visited",
);

console.log("Workflow route consolidation source checks passed");
