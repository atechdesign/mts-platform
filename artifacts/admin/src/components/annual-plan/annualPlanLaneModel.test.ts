import assert from "node:assert/strict";
import { test } from "node:test";
import { deriveLaneModel } from "./annualPlanLaneModel.ts";

const stepByKey = (m: ReturnType<typeof deriveLaneModel>, key: string) =>
  m.steps.find((s) => s.key === key)!;
const actionByKey = (actions: { key: string }[], key: string) => actions.find((a) => a.key === key)!;

test("draft: only submit/create available, no steps done", () => {
  const m = deriveLaneModel({ reviewStatus: "draft", submittedAt: null });
  assert.equal(stepByKey(m, "submit").status, "waiting");
  assert.equal(stepByKey(m, "review").status, "waiting");
  assert.equal(actionByKey(m.company.actions, "create").available, true);
  assert.equal(actionByKey(m.company.actions, "submit").available, true);
  assert.equal(actionByKey(m.company.actions, "pay").available, false);
  assert.equal(actionByKey(m.department.actions, "approve").available, false);
});

test("pending_review: submit done, review current, dept actions available", () => {
  const m = deriveLaneModel({ reviewStatus: "pending_review", submittedAt: "2026-07-20T00:00:00Z" });
  assert.equal(stepByKey(m, "submit").status, "done");
  assert.equal(stepByKey(m, "review").status, "current");
  assert.equal(stepByKey(m, "payment").status, "waiting");
  assert.equal(actionByKey(m.department.actions, "approve").available, true);
  assert.equal(actionByKey(m.department.actions, "reject").available, true);
  assert.equal(actionByKey(m.department.actions, "request_changes").available, true);
  assert.equal(actionByKey(m.company.actions, "cancel").available, true);
});

test("changes_requested: review flagged attention, resubmit available", () => {
  const m = deriveLaneModel({ reviewStatus: "changes_requested", submittedAt: "2026-07-20T00:00:00Z" });
  assert.equal(stepByKey(m, "review").status, "attention");
  const submit = actionByKey(m.company.actions, "submit");
  assert.equal(submit.available, true);
  assert.match(submit.labelEn, /Resubmit/);
});

test("rejected: review step is rejected, downstream waiting, cancel still allowed", () => {
  const m = deriveLaneModel({ reviewStatus: "rejected", submittedAt: "2026-07-20T00:00:00Z" });
  assert.equal(stepByKey(m, "review").status, "rejected");
  assert.equal(stepByKey(m, "payment").status, "waiting");
  assert.equal(actionByKey(m.company.actions, "cancel").available, true);
  assert.equal(actionByKey(m.department.actions, "approve").available, false);
});

test("approved, unpaid: review done, payment current, pay action + auto-sign gated on payment", () => {
  const m = deriveLaneModel({ reviewStatus: "approved", submittedAt: "x", paymentStatus: "pending" });
  assert.equal(stepByKey(m, "review").status, "done");
  assert.equal(stepByKey(m, "payment").status, "current");
  assert.equal(stepByKey(m, "certificate").status, "waiting");
  assert.equal(actionByKey(m.company.actions, "pay").available, true);
  assert.equal(actionByKey(m.ministry.actions, "auto_sign").available, false);
  assert.equal(m.paid, false);
});

test("approved, paid: payment done, certificate generating, auto-sign active", () => {
  const m = deriveLaneModel({ reviewStatus: "approved", submittedAt: "x", paymentStatus: "paid" });
  assert.equal(stepByKey(m, "payment").status, "done");
  assert.equal(stepByKey(m, "certificate").status, "current");
  assert.equal(actionByKey(m.ministry.actions, "auto_sign").available, true);
  assert.equal(actionByKey(m.company.actions, "pay").available, false);
  assert.equal(m.paid, true);
});

test("issued certificate: all four steps done, company pill success", () => {
  const m = deriveLaneModel({
    reviewStatus: "approved",
    submittedAt: "x",
    paymentStatus: "paid",
    certificateStatus: "issued",
  });
  assert.deepEqual(
    m.steps.map((s) => s.status),
    ["done", "done", "done", "done"],
  );
  assert.equal(m.issued, true);
  assert.equal(m.company.pill.tone, "success");
});

test("payment trouble (expired) after approval surfaces attention on payment step", () => {
  const m = deriveLaneModel({ reviewStatus: "approved", submittedAt: "x", paymentStatus: "expired" });
  assert.equal(stepByKey(m, "payment").status, "attention");
  assert.equal(actionByKey(m.company.actions, "pay").available, true);
});

test("step 4 is the only Auto step", () => {
  const m = deriveLaneModel({ reviewStatus: "approved", submittedAt: "x", paymentStatus: "paid" });
  assert.deepEqual(
    m.steps.map((s) => s.auto),
    [false, false, false, true],
  );
  assert.equal(actionByKey(m.ministry.actions, "auto_sign").mode, "auto");
  assert.equal(actionByKey(m.department.actions, "approve").mode, "onclick");
});

test("cancelled: neutral pill, no dept/pay actions", () => {
  const m = deriveLaneModel({ reviewStatus: "cancelled", submittedAt: "x" });
  assert.equal(m.company.pill.tone, "neutral");
  assert.equal(actionByKey(m.company.actions, "cancel").available, false);
  assert.equal(actionByKey(m.company.actions, "pay").available, false);
});
