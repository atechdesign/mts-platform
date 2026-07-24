import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("approvals.service binds + enforces the hash-binding (backward compatible)", () => {
  const svc = read(join(srcDir, "services", "approvals.service.ts"));
  // Capture the 3 binding columns at create.
  assert.match(svc, /stepKey: capture\?\.stepKey \?\? null/);
  assert.match(svc, /expectedEntityVersion: capture\?\.expectedEntityVersion \?\? null/);
  assert.match(svc, /inputHash: capture\?\.inputHash \?\? null/);
  // Enforce freshness at verify; new "stale" reason; only when `current` supplied.
  assert.match(svc, /isOtpChallengeFresh\(/);
  assert.match(svc, /reason: "stale"/);
  assert.match(svc, /current\?: OtpBindingContext/);
});

test("approve/otp endpoints capture at issue and enforce at approve (calc only)", () => {
  const routes = read(join(routesDir, "approvals.ts"));
  assert.match(routes, /function calcOtpContext/);
  assert.match(routes, /RESOURCE_CALC_SIGNATURE_STEP_KEYS\[stepIndex - 1\]/);
  // Freshness hash is RECOMPUTED from live items (not the stored column) so the
  // legacy PATCH items-swap bypass is closed.
  assert.match(routes, /computeResourceCalcInputHash\(calcRowToResourceInput\(calcRow\)\)/);
  // capture at otp, current at approve, stale→409, inputHash on the snapshot.
  assert.match(routes, /await createChallenge\(binding, choice, code, capture\)/);
  assert.match(routes, /verifyAndConsumeChallenge\(binding, otp, current\)/);
  assert.match(routes, /stale: 409/);
  assert.match(routes, /expectedRowVersion: current\?\.entityVersion/);
});

test("finalizeCalculationApproval has an optimistic-lock guard AND bumps row_version", () => {
  const calc = read(join(routesDir, "calculations.ts"));
  assert.match(calc, /expectedRowVersion\?: number/);
  assert.match(calc, /\$6::int IS NULL OR row_version = \$6::int/);
  assert.match(calc, /code: "stale_version"/);
  // A signature bumps row_version so a concurrent data-entry CAS detects it
  // (fixes the lost-update where an approval would be silently overwritten).
  assert.match(calc, /row_version = COALESCE\(row_version, 0\) \+ 1/);
});

test("data-entry router: prepare-gated, recompute, freeze, amendment restart", () => {
  const de = read(join(routesDir, "resource-calculation-data-entry.ts"));
  assert.match(de, /requirePermission\(PREPARE\)/);
  assert.match(de, /RESOURCE_CALCULATION_PREPARE/);
  assert.match(de, /computeResourceCalcInputHash\(effectiveInput\)/);
  assert.match(de, /recomputeResourceCalcTotals\(effectiveInput\)/);
  // Amendment path: needs explicit amend:true, invalidates pending challenges,
  // resets signature steps, optimistic-locked persist.
  assert.match(de, /amendment_required/);
  assert.match(de, /UPDATE approval_otp_challenges SET consumed_at = now\(\)/);
  assert.match(de, /WHERE id=\$15 AND row_version=\$16/);
  // Both endpoints present.
  assert.match(de, /"\/calculations\/:id\/state-assets-input"/);
  assert.match(de, /"\/calculations\/:id\/submit-data-entry"/);
  // Mounted before the main calculations router.
  const index = read(join(routesDir, "index.ts"));
  assert.match(index, /router\.use\(resourceCalcDataEntryRouter\);.*\n.*router\.use\(calculationsRouter\)/);
});
