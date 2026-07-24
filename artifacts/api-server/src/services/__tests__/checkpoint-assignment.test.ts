import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const libDir = join(srcDir, "lib");

const svc = readFileSync(join(servicesDir, "flow06", "checkpoint-assignment.service.ts"), "utf8");
const routes = readFileSync(join(srcDir, "routes", "checkpoint-clearance.ts"), "utf8");
const schema = readFileSync(join(libDir, "checkpoint-clearance-schema.ts"), "utf8");

test("authority is assignment-based (server-now shift window), not a role label", () => {
  assert.match(svc, /active = true[\s\S]*shift_start IS NULL OR shift_start <= now\(\)[\s\S]*shift_end IS NULL OR now\(\) < shift_end/);
  assert.match(svc, /CHECKPOINT_ASSIGNMENT_REQUIRED/);
});

test("one active assignment per (officer, checkpoint) + no overlapping cross-checkpoint shift", () => {
  assert.match(schema, /uniq_assignment_active[\s\S]*WHERE active = true/);
  assert.match(svc, /CHECKPOINT_ASSIGNMENT_CONFLICT/);
  assert.match(svc, /checkpoint_id <> \$2/); // conflict check targets a DIFFERENT checkpoint
});

test("clearance schema is additive over the immutable inspection record", () => {
  assert.match(schema, /await ensureCheckpointInspectionSchema\(\)/); // ordering: base table first
  assert.match(schema, /ALTER TABLE checkpoint_inspections\s*\n\s*ADD COLUMN IF NOT EXISTS clearance_id uuid/);
  assert.match(schema, /uniq_inspection_clearance_attempt[\s\S]*WHERE clearance_id IS NOT NULL/);
});

test("clearance + exit uniqueness constraints exist", () => {
  assert.match(schema, /uniq_clearance_manifest ON checkpoint_clearances \(manifest_id\)/);
  assert.match(schema, /uniq_clearance_exit[\s\S]*WHERE action = 'exit'/);
});

test("schema wired into boot + barrel", () => {
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /import \{ ensureCheckpointClearanceSchema \}/);
  assert.match(index, /const checkpointClearanceReady = ensureCheckpointClearanceSchema\(\)/);
  assert.match(index, /await checkpointClearanceReady/);
  const barrel = readFileSync(join(srcDir, "db", "schema", "index.ts"), "utf8");
  assert.match(barrel, /export \* from "\.\/checkpoint-clearance"/);
});

test("assignment management exposes a permission-gated admin list endpoint", () => {
  assert.match(svc, /export async function listAssignments/);
  assert.match(svc, /WHERE \(\$1::boolean IS NULL OR active = \$1::boolean\)/);
  const idxList = routes.indexOf('"/checkpoint-officer-assignments"');
  const idxParam = routes.indexOf('"/checkpoint-officer-assignments/:id/end"');
  assert.ok(idxList > -1 && idxList < idxParam, "assignment list route should precede param route");
  assert.match(
    routes,
    /router\.get\(\s*"\/checkpoint-officer-assignments",\s*requireAuth,\s*requirePermission\(WORKFLOW_PERMISSION_KEYS\.CHECKPOINT_ASSIGNMENT_CONFIGURE\)/,
  );
});
