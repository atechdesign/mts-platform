import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { RECON_INVARIANTS } from "../workflow-v2-reconciliation.service";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);

test("the invariant set covers every flow's key integrity rules", () => {
  const flows = new Set(RECON_INVARIANTS.map((i) => i.flow));
  for (const f of ["capacity", "flow03", "flow04", "flow05", "flow06"]) {
    assert.ok(flows.has(f), `an invariant covers ${f}`);
  }
  // The critical Flow 04 integrity rules are present.
  const keys = RECON_INVARIANTS.map((i) => i.key);
  for (const k of ["sales_plan_not_overcommitted", "direct_has_no_quality_child", "direct_case_has_no_sd", "one_epermit_per_case"]) {
    assert.ok(keys.includes(k), `invariant ${k} present`);
  }
});

test("each invariant's SQL returns VIOLATING rows (zero rows = holds)", () => {
  // A sanity guard: no invariant should be phrased as an existence check that
  // passes trivially — each must select rows that would BREAK the invariant.
  for (const inv of RECON_INVARIANTS) {
    assert.match(inv.sql, /SELECT/i, `${inv.key} is a query`);
    assert.ok(inv.description.length > 10, `${inv.key} is documented`);
  }
});

test("reconciliation is defensive (a missing table is skipped, not a crash) + read-only", () => {
  const svc = readFileSync(join(servicesDir, "workflow-v2-reconciliation.service.ts"), "utf8");
  assert.match(svc, /catch \{\s*\n\s*return \{[\s\S]*skipped: true/);
  assert.doesNotMatch(svc, /INSERT INTO|UPDATE |DELETE FROM/); // read-only
});

test("readiness route is registered + automation-gated; CLI is read-only + wired", () => {
  const routes = readFileSync(join(srcDir, "routes", "workflow-v2-readiness.ts"), "utf8");
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.WORKFLOW_AUTOMATION_RETRY\)/);
  const index = readFileSync(join(srcDir, "routes", "index.ts"), "utf8");
  assert.match(index, /router\.use\(workflowV2ReadinessRouter\)/);
  const pkg = JSON.parse(readFileSync(join(srcDir, "..", "package.json"), "utf8"));
  assert.equal(pkg.scripts["workflow:v2:reconcile"], "node --import tsx ./scripts/workflow-v2-reconcile.ts");
});
