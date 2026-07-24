import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const td = readFileSync(join(routesDir, "transport-data.ts"), "utf8");

test("legacy /inspections keeps its role gate AND adds a flag-gated assignment check", () => {
  // The legacy role-label gate is still the first guard (unchanged when flag OFF).
  const roleGate = td.indexOf("isCheckpointInspectionRole((req.user as any)?.role)");
  const flagGate = td.indexOf("WORKFLOW_FLAGS.CHECKPOINT_INSPECTION_V2_WRITE");
  assert.ok(roleGate > -1, "legacy role gate present");
  assert.ok(flagGate > roleGate, "flag-gated assignment check is added after the legacy gate");
});

test("the assignment migration is additive + flag-gated (no behaviour change when OFF)", () => {
  // Only inside the flag branch do we require an assignment; otherwise it's a no-op.
  assert.match(
    td,
    /if \(\s*await isFlagEnabled\(WORKFLOW_FLAGS\.CHECKPOINT_INSPECTION_V2_WRITE[\s\S]*requireActiveAssignment\(pool as any, Number\(\(req\.user as any\)\?\.id\), String\(checkpointCode \?\? ""\)\)/,
  );
  assert.match(td, /CHECKPOINT_ASSIGNMENT_REQUIRED/);
});
