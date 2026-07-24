import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const common = readFileSync(join(root, "scripts", "workflow-v2-backfill-common.ts"), "utf8");

const scripts = [
  "backfill-annual-plan-applications.ts",
  "backfill-quality-inspection-lineage.ts",
  "backfill-movement-cases.ts",
  "backfill-transport-movement-requests.ts",
  "backfill-monitoring-lineage.ts",
  "backfill-checkpoint-clearance.ts",
];

test("workflow v2 backfill commands expose dry/apply pairs for every flow", () => {
  for (const name of ["annual", "quality", "movement", "transport", "monitoring", "checkpoint"]) {
    assert.match(pkg.scripts[`workflow:v2:backfill:${name}:dry`], /node --import tsx .*backfill-/);
    assert.doesNotMatch(pkg.scripts[`workflow:v2:backfill:${name}:dry`], /--apply/);
    assert.match(pkg.scripts[`workflow:v2:backfill:${name}`], /--apply/);
  }
  assert.equal(pkg.scripts["workflow:v2:reconcile"], "node --import tsx ./scripts/workflow-v2-reconcile.ts");
});

test("common runner defaults to dry-run and records apply checkpoints", () => {
  assert.match(common, /const apply = hasFlag\("--apply"\)/);
  assert.match(common, /const mode = apply \? "apply" : "dry-run"/);
  assert.match(common, /workflow_events/);
  assert.match(common, /workflow_v2_backfill/);
  assert.match(common, /ON CONFLICT \(idempotency_key\) DO NOTHING/);
  assert.match(common, /No data was changed/);
});

test("per-flow scripts preserve evidence and avoid fabricated terminal states", () => {
  for (const script of scripts) {
    const src = readFileSync(join(root, "scripts", script), "utf8");
    assert.match(src, /runBackfill/);
    assert.match(src, /warnings:/);
    assert.doesNotMatch(src, /SET\s+status\s*=\s*'paid'/i);
    assert.doesNotMatch(src, /SET\s+status\s*=\s*'passed'/i);
    assert.doesNotMatch(src, /SET\s+status\s*=\s*'export_cleared'/i);
    assert.doesNotMatch(src, /SET\s+status\s*=\s*'export_exited'/i);
    assert.doesNotMatch(src, /SET\s+physical_status\s*=\s*'departed'/i);
  }
});

test("migration report documents command usage and production limits", () => {
  const doc = readFileSync(join(root, "..", "docs", "mts-workflow-v2-migration-report.md"), "utf8");
  assert.match(doc, /defaults to dry-run/);
  assert.match(doc, /workflow:v2:backfill:annual:dry/);
  assert.match(doc, /workflow:v2:backfill:checkpoint/);
  assert.match(doc, /Real payment-provider callback/);
  assert.match(doc, /Browser\/full-stack E2E/);
});
