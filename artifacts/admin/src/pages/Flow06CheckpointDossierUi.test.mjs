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
const page = read("pages/Flow06CheckpointClearancePage.tsx");
const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");

const dossierRoute = app.indexOf('<Route path="/checkpoint-clearance/dossier">');
const clearanceRoute = app.indexOf('<Route path="/checkpoint-clearance">');
assert.ok(dossierRoute > -1, "App.tsx should register /checkpoint-clearance/dossier");
assert.ok(clearanceRoute > -1, "App.tsx should keep /checkpoint-clearance as an alias");
assert.ok(dossierRoute < clearanceRoute, "dossier route should appear before the base clearance route");
assert.match(
  app,
  /<Route path="\/checkpoint-clearance\/dossier">[\s\S]*?<Flow06CheckpointClearancePage \/>[\s\S]*?<\/Route>/,
  "dossier route should render the Flow06 checkpoint clearance page",
);
assert.match(
  app,
  /<Route path="\/checkpoint-clearance">[\s\S]*?<RedirectToExistingWorkflowPage to="\/checkpoint-officer" \/>[\s\S]*?<\/Route>/,
  "base checkpoint-clearance should redirect to the existing checkpoint-officer UI",
);

assert.match(
  sidebar,
  /\/checkpoint-clearance\/dossier/,
  "super-admin route allowlist should include the dossier scan route",
);

assert.match(
  page,
  /data-testid="flow06-dossier-lookup"/,
  "checkpoint page should expose a stable test id for dossier lookup",
);

assert.match(
  page,
  /new URLSearchParams\(window\.location\.search\)\.get\("token"\)/,
  "dossier lookup should initialize from ?token= QR links",
);

assert.match(
  page,
  /apiRequest\("GET", `\/api\/checkpoint-clearances\/dossier\?token=\$\{encodeURIComponent\(/,
  "dossier lookup should call the canonical dossier endpoint with an encoded token",
);

for (const needle of [
  "qualityRequirementStatus",
  "advisoryAlerts",
  "ePermit",
  "movementCase",
  "clearance",
]) {
  assert.match(page, new RegExp(needle), `dossier UI should render ${needle} from the backend dossier`);
}

assert.match(
  page,
  /setOpenManifest\(dossierQ\.data\.manifest\.id\)/,
  "dossier result should let officers open the assigned clearance workflow for the resolved manifest",
);

assert.match(
  page,
  /dossierQ\.isError/,
  "dossier lookup should show an explicit error state for forbidden or unresolved QR tokens",
);

console.log("Flow 06 checkpoint dossier UI source checks passed");
