import test from "node:test";
import assert from "node:assert/strict";

import { canVoidInspection } from "../quality-inspection-outcome";

const base = {
  hasActiveInspection: true,
  requestStatus: "completed",
  issuanceStatus: "pending",
  signatureStatus: "unsigned",
  paymentPaid: false,
};

test("void allowed for the safe pre-payment states", () => {
  assert.deepEqual(canVoidInspection(base), { ok: true });
  assert.deepEqual(canVoidInspection({ ...base, requestStatus: "inspection_in_progress", issuanceStatus: "not_ready" }), { ok: true });
  // completed+failed (issuance not_ready, unsigned, unpaid) is voidable
  assert.deepEqual(canVoidInspection({ ...base, issuanceStatus: "not_ready" }), { ok: true });
});

test("void needs an active inspection", () => {
  const r = canVoidInspection({ ...base, hasActiveInspection: false });
  assert.equal(r.ok, false);
  assert.equal(r.ok === false && r.code, "QI_NO_ACTIVE_INSPECTION");
});

test("void refused from a non-inspection status", () => {
  for (const s of ["draft", "pending_review", "waiting_inspection", "cancelled", "rejected"]) {
    const r = canVoidInspection({ ...base, requestStatus: s });
    assert.equal(r.ok, false, `status ${s} not voidable`);
    assert.equal(r.ok === false && r.code, "QI_RESULT_NOT_VOIDABLE");
  }
});

test("void blocked once anything irreversible fired downstream", () => {
  // SD issued
  assert.equal(canVoidInspection({ ...base, issuanceStatus: "issued" }).ok, false);
  // result signed
  assert.equal(canVoidInspection({ ...base, signatureStatus: "signed" }).ok, false);
  // fee paid
  assert.equal(canVoidInspection({ ...base, paymentPaid: true }).ok, false);
  // all three carry the same not-voidable code
  for (const s of [{ issuanceStatus: "issued" }, { signatureStatus: "signed" }, { paymentPaid: true }]) {
    const r = canVoidInspection({ ...base, ...s });
    assert.equal(r.ok === false && r.code, "QI_RESULT_NOT_VOIDABLE");
  }
});
