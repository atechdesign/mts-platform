import test from "node:test";
import assert from "node:assert/strict";

import {
  assessQualityInspectionFee,
  QualityFeeError,
} from "../quality-inspection-fee.service";

/**
 * Task 3.5 (fee slice) — behavioural coverage via a fake Queryable that
 * dispatches on SQL. The real SQL + idempotency is covered by the live drive.
 */

const INSP = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const REQ = "11111111-1111-1111-1111-111111111111";

function fakeRunner(h: (sql: string, params: unknown[]) => { rows: unknown[] }) {
  return { query: async (sql: string, params: unknown[] = []) => h(sql, params) };
}
const inspectionRow = (over: Record<string, unknown> = {}) => ({
  inspection_id: INSP, request_id: REQ, overall_outcome: "passed",
  completed_at: "2026-07-01T00:00:00Z", company_id: 1, requested_quantity: 100, ...over,
});

async function expectErr(fn: () => Promise<unknown>, code: string) {
  try { await fn(); assert.fail(`expected ${code}`); }
  catch (e) { assert.ok(e instanceof QualityFeeError, `not a QualityFeeError: ${e}`); assert.equal((e as QualityFeeError).code, code); }
}

test("assesses a completed inspection from the effective published formula", async () => {
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow()] };
    if (/FROM quality_inspection_fee_assessments WHERE inspection_id/.test(sql)) return { rows: [] };
    if (/FROM workflow_formula_versions/.test(sql)) return { rows: [{ id: "v1", version: 1, expression: "base + requested_quantity * rate", currency: "LAK", contentHash: "h" }] };
    if (/FROM sales_plan_reservations/.test(sql)) return { rows: [{ q: 90 }] };
    if (/FROM quality_inspection_request_vehicles/.test(sql)) return { rows: [{ n: 2 }] };
    if (/INSERT INTO quality_inspection_fee_assessments/.test(sql)) return { rows: [{ id: "a1", inspection_id: INSP, request_id: REQ, outcome: "passed", amount: "1090.00", currency: "LAK", formula_version_id: "v1", formula_version: 1, input_variables: {} }] };
    return { rows: [] };
  });
  // expression uses `base` and `rate` which aren't provided → evaluator throws;
  // use a formula that only references whitelisted vars for the happy path:
  const runner2 = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow()] };
    if (/FROM quality_inspection_fee_assessments WHERE inspection_id/.test(sql)) return { rows: [] };
    if (/FROM workflow_formula_versions/.test(sql)) return { rows: [{ id: "v1", version: 1, expression: "requested_quantity * 10 + vehicle_count * 5", currency: "LAK", contentHash: "h" }] };
    if (/FROM sales_plan_reservations/.test(sql)) return { rows: [{ q: 90 }] };
    if (/FROM quality_inspection_request_vehicles/.test(sql)) return { rows: [{ n: 2 }] };
    if (/INSERT INTO quality_inspection_fee_assessments/.test(sql)) return { rows: [{ id: "a1", inspection_id: INSP, request_id: REQ, outcome: "passed", amount: "1010.00", currency: "LAK", formula_version_id: "v1", formula_version: 1, input_variables: { requested_quantity: 100, vehicle_count: 2 } }] };
    return { rows: [] };
  });
  void runner;
  const a = await assessQualityInspectionFee(runner2, REQ, { id: 7, companyId: 1 });
  assert.equal(a.amount, "1010.00");
  assert.equal(a.formulaVersion, 1);
  assert.equal(a.outcome, "passed");
});

test("failed outcomes are still assessed (lab work was performed)", async () => {
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow({ overall_outcome: "failed" })] };
    if (/FROM quality_inspection_fee_assessments WHERE inspection_id/.test(sql)) return { rows: [] };
    if (/FROM workflow_formula_versions/.test(sql)) return { rows: [{ id: "v1", version: 1, expression: "requested_quantity * 10", currency: "LAK", contentHash: "h" }] };
    if (/FROM sales_plan_reservations/.test(sql)) return { rows: [{ q: 0 }] };
    if (/FROM quality_inspection_request_vehicles/.test(sql)) return { rows: [{ n: 0 }] };
    if (/INSERT INTO quality_inspection_fee_assessments/.test(sql)) return { rows: [{ id: "a1", inspection_id: INSP, request_id: REQ, outcome: "failed", amount: "1000.00", currency: "LAK", formula_version_id: "v1", formula_version: 1, input_variables: {} }] };
    return { rows: [] };
  });
  const a = await assessQualityInspectionFee(runner, REQ, { id: 7, companyId: 1 });
  assert.equal(a.outcome, "failed");
  assert.equal(a.amount, "1000.00");
});

test("idempotent: an existing assessment is returned without re-charging", async () => {
  let inserted = false;
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow()] };
    if (/FROM quality_inspection_fee_assessments WHERE inspection_id/.test(sql)) return { rows: [{ id: "existing", inspection_id: INSP, request_id: REQ, outcome: "passed", amount: "500.00", currency: "LAK", formula_version_id: "v1", formula_version: 1, input_variables: {} }] };
    if (/INSERT INTO quality_inspection_fee_assessments/.test(sql)) { inserted = true; return { rows: [] }; }
    return { rows: [] };
  });
  const a = await assessQualityInspectionFee(runner, REQ, { id: 7, companyId: 1 });
  assert.equal(a.assessmentId, "existing");
  assert.equal(inserted, false, "must not INSERT when an assessment already exists");
});

test("missing published formula → 422 CONFIG_MISSING (no zero fee)", async () => {
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow()] };
    if (/FROM quality_inspection_fee_assessments WHERE inspection_id/.test(sql)) return { rows: [] };
    if (/FROM workflow_formula_versions/.test(sql)) return { rows: [] }; // no effective version
    return { rows: [] };
  });
  await expectErr(() => assessQualityInspectionFee(runner, REQ, { id: 7, companyId: 1 }), "CONFIG_MISSING");
});

test("an inspection that is not completed → 409 CONFLICT", async () => {
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow({ completed_at: null, overall_outcome: "pending" })] };
    return { rows: [] };
  });
  await expectErr(() => assessQualityInspectionFee(runner, REQ, { id: 7, companyId: 1 }), "CONFLICT");
});

test("a foreign-company request → 404 NOT_FOUND (IDOR masked)", async () => {
  const runner = fakeRunner((sql) => {
    if (/FROM quality_inspections i/.test(sql)) return { rows: [inspectionRow({ company_id: 999 })] };
    return { rows: [] };
  });
  await expectErr(() => assessQualityInspectionFee(runner, REQ, { id: 7, companyId: 1 }), "NOT_FOUND");
});
