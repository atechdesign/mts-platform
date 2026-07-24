import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const moduleConfig = readFileSync(join(srcRoot, "lib/moduleConfig.ts"), "utf8");
const sidebar = readFileSync(
  join(srcRoot, "pages/sections/MinistryOfFinanceDashboardSection.tsx"),
  "utf8",
);
const app = readFileSync(join(srcRoot, "App.tsx"), "utf8");

assert.match(
  app,
  /<Route path="\/workflow-monitoring">[\s\S]*?<RedirectToExistingWorkflowPage to="\/resource-calculation" \/>[\s\S]*?<\/Route>/,
  "workflow-monitoring alias should redirect to the existing resource-calculation UI",
);

const allMenuBlock = moduleConfig.match(/export const ALL_MENU_ITEMS[\s\S]*?\n\];/)?.[0] ?? "";
assert.ok(allMenuBlock, "ALL_MENU_ITEMS block should parse");
assert.doesNotMatch(
  allMenuBlock,
  /route:\s*"\/workflow-monitoring"[\s\S]*?nameEn:\s*"Workflow Monitoring"[\s\S]*?groupId:\s*"field_monitoring"/,
  "workflow monitoring must not be a standalone ALL_MENU_ITEMS entry",
);

const superOnlyBlock =
  sidebar.match(/const superAdminOnlyNavRoutes = new Set\(\[[\s\S]*?\]\);/)?.[0] ?? "";
assert.ok(superOnlyBlock, "superAdminOnlyNavRoutes block should parse");
assert.doesNotMatch(
  superOnlyBlock,
  /"\/workflow-monitoring"/,
  "workflow monitoring must no longer be super-admin-only; role menu_access should decide visibility",
);

assert.match(
  sidebar,
  /to:\s*"\/resource-calculation"[\s\S]*?isActive\("\/workflow-monitoring"\)/,
  "resource-calculation sidebar item should cover the workflow-monitoring alias",
);

console.log("workflow monitoring consolidation guards passed");
