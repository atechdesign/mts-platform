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

const app = read("App.tsx");
const page = read("pages/QualityInspectionExecutionPage.tsx");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");

assert.match(
  app,
  /<Route path="\/quality-inspection-execution">[\s\S]*?<RedirectToExistingWorkflowPage to="\/mineral-quality-control" \/>[\s\S]*?<\/Route>/,
  "quality-inspection-execution should redirect to the existing mineral-quality-control UI",
);

assert.doesNotMatch(
  sidebar,
  /to:\s*"\/quality-inspection-execution"/,
  "sidebar should not expose the quality-inspection execution workbench as a separate page",
);

assert.match(
  page,
  /data-testid="page-quality-execution"/,
  "execution page should expose a stable page test id",
);

assert.match(
  page,
  /fetchAllPages<[^>]+>\("\/api\/quality-inspection-requests\/execution-inbox"\)/,
  "execution page should load the assigned-officer execution inbox",
);

assert.match(
  page,
  /apiRequest\("POST", `\/api\/quality-inspection-requests\/\$\{[^}]+\}\/start-inspection`\)/,
  "execution page should start the assigned inspection via the canonical endpoint",
);

assert.match(
  page,
  /apiRequest\("PUT", `\/api\/quality-inspection-requests\/\$\{[^}]+\}\/result-draft`, \{[\s\S]*\bitems,[\s\S]*\bmeasurementGroups,/,
  "execution page should save checklist answers and measurement groups as a draft",
);

assert.match(
  page,
  /apiRequest\("POST", `\/api\/quality-inspection-requests\/\$\{[^}]+\}\/complete-inspection`\)/,
  "execution page should complete without sending a client-selected outcome",
);

assert.doesNotMatch(
  page,
  /complete-inspection`[\s\S]*,\s*\{[\s\S]*(overallOutcome|resultOutcome)/,
  "execution page must not submit an overall outcome; the API derives it",
);

assert.match(
  page,
  /data-testid="qie-complete-blocked"/,
  "execution page should block completion locally when required checklist items are unanswered",
);

assert.match(
  page,
  /blocksOnFail/,
  "execution page should show blocking-item semantics from the published template snapshot",
);

assert.match(
  page,
  /quality-inspection-requests\/\$\{encodeURIComponent\(effectiveId\)\}\/signed-result\/document/,
  "execution page should expose the scoped signed-result document artifact after signing",
);
assert.match(
  page,
  /data-testid="qie-signed-result-document"/,
  "signed-result document link should have a stable test id",
);

console.log("Quality inspection execution flow guards passed");
