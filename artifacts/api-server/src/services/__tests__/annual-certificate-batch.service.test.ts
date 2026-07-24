import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyEligibility,
  retryCertificateBatch,
  BatchTooLargeError,
  MAX_CERT_BATCH,
  type BatchItemResult,
} from "../annual-certificate-batch.service";

/**
 * Task 1.7 — the classifier mirrors the single-issuance gates (so a batch can
 * never enqueue an ineligible application), and the runner is per-item and
 * idempotent. DB integration (enqueue/reset dedup) is covered by the live drive.
 */

const APP = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

const row = (over: Partial<Parameters<typeof classifyEligibility>[0]> = {}) => ({
  exists: true,
  companyId: 1,
  reviewStatus: "approved",
  lockVersion: 3,
  paymentStatus: "paid",
  certStatus: null,
  ...over,
});

// ── Pure eligibility classifier ──────────────────────────────────────────────
test("classifier: an approved + paid + unissued application is eligible", () => {
  assert.deepEqual(classifyEligibility(row()), { kind: "eligible" });
});

test("classifier blocks every ineligible state with a safe reason", () => {
  assert.deepEqual(classifyEligibility(row({ exists: false })), { kind: "blocked", reason: "not_found" });
  assert.deepEqual(classifyEligibility(row({ certStatus: "issued" })), { kind: "already_issued" });
  assert.deepEqual(classifyEligibility(row({ reviewStatus: "pending_review" })), { kind: "blocked", reason: "not_approved" });
  assert.deepEqual(classifyEligibility(row({ paymentStatus: "pending" })), { kind: "blocked", reason: "not_paid" });
  assert.deepEqual(classifyEligibility(row({ paymentStatus: null })), { kind: "blocked", reason: "not_paid" });
  assert.deepEqual(classifyEligibility(row(), 99), { kind: "blocked", reason: "stale_version" });
});

test("classifier: already_issued takes precedence over version/paid checks", () => {
  // A certificate that is already issued is terminal — never re-blocked.
  assert.deepEqual(classifyEligibility(row({ certStatus: "issued", lockVersion: 1 }), 99), { kind: "already_issued" });
});

// ── Batch runner (mock Queryable) ────────────────────────────────────────────
function makeRunner(appRows: Record<string, ReturnType<typeof row> | undefined>, enqueue: {
  insertReturnsId?: boolean; // false → conflict (deduped)
  resetHits?: boolean; // reset UPDATE affects a row
} = {}) {
  const calls: string[] = [];
  const runner = {
    calls,
    query: async (sql: string, params: unknown[] = []) => {
      calls.push(sql.replace(/\s+/g, " ").trim().slice(0, 60));
      if (/FROM annual_plan_applications a/.test(sql)) {
        const r = appRows[String(params[0])];
        return r ? { rows: [{ company_id: r.companyId, review_status: r.reviewStatus, lock_version: r.lockVersion, payment_status: r.paymentStatus, cert_status: r.certStatus }], rowCount: 1 } : { rows: [], rowCount: 0 };
      }
      if (/INSERT INTO workflow_outbox/.test(sql)) {
        return enqueue.insertReturnsId === false ? { rows: [], rowCount: 0 } : { rows: [{ id: "job1" }], rowCount: 1 };
      }
      if (/SELECT id FROM workflow_outbox WHERE event_key/.test(sql)) return { rows: [{ id: "job1" }], rowCount: 1 };
      if (/UPDATE workflow_outbox[\s\S]*RETURNING id/.test(sql)) return enqueue.resetHits ? { rows: [{ id: "job1" }], rowCount: 1 } : { rows: [], rowCount: 0 };
      if (/SELECT 1 FROM workflow_outbox WHERE event_key/.test(sql)) return { rows: [{ n: 1 }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
  };
  return runner;
}
const statusOf = (results: BatchItemResult[], id: string) => results.find((r) => r.applicationId === id);

test("eligible item → enqueues a new certificate job (accepted)", async () => {
  const id = APP(1);
  const runner = makeRunner({ [id]: row() }, { insertReturnsId: true });
  const results = await retryCertificateBatch(runner, [{ applicationId: id }]);
  assert.deepEqual(statusOf(results, id), { applicationId: id, status: "accepted", reason: "enqueued" });
});

test("eligible item with an existing failed job → reset to pending (retried)", async () => {
  const id = APP(2);
  const runner = makeRunner({ [id]: row() }, { insertReturnsId: false, resetHits: true });
  const results = await retryCertificateBatch(runner, [{ applicationId: id }]);
  assert.deepEqual(statusOf(results, id), { applicationId: id, status: "accepted", reason: "retried" });
});

test("eligible item whose job is already active → already_queued (no duplicate)", async () => {
  const id = APP(3);
  const runner = makeRunner({ [id]: row() }, { insertReturnsId: false, resetHits: false });
  const results = await retryCertificateBatch(runner, [{ applicationId: id }]);
  assert.deepEqual(statusOf(results, id), { applicationId: id, status: "accepted", reason: "already_queued" });
});

test("batch is per-item: a blocked item never aborts the eligible ones", async () => {
  const good = APP(4), bad = APP(5), gone = APP(6);
  const runner = makeRunner(
    { [good]: row(), [bad]: row({ certStatus: "issued" }), [gone]: undefined },
    { insertReturnsId: true },
  );
  const results = await retryCertificateBatch(runner, [
    { applicationId: good },
    { applicationId: bad },
    { applicationId: gone },
  ]);
  assert.equal(results.length, 3);
  assert.equal(statusOf(results, good)!.status, "accepted");
  assert.equal(statusOf(results, bad)!.status, "already_issued");
  assert.deepEqual(statusOf(results, gone), { applicationId: gone, status: "blocked", reason: "not_found" });
});

test("cohort guard blocks an application outside the enabled cohort", async () => {
  const id = APP(7);
  const runner = makeRunner({ [id]: row({ companyId: 42 }) }, { insertReturnsId: true });
  const results = await retryCertificateBatch(runner, [{ applicationId: id }], {
    isCohortEnabled: (companyId) => companyId === 1, // 42 is not in cohort
  });
  assert.deepEqual(statusOf(results, id), { applicationId: id, status: "blocked", reason: "cohort_disabled" });
});

test("an item that throws is isolated as failed, not propagated", async () => {
  const boom = APP(8);
  const runner = {
    query: async (sql: string) => {
      if (/FROM annual_plan_applications a/.test(sql)) throw new Error("db blip");
      return { rows: [], rowCount: 0 };
    },
  };
  const results = await retryCertificateBatch(runner, [{ applicationId: boom }]);
  assert.deepEqual(results, [{ applicationId: boom, status: "failed", reason: "internal_error" }]);
});

test("a batch larger than the cap is rejected wholesale", async () => {
  const runner = makeRunner({});
  const items = Array.from({ length: MAX_CERT_BATCH + 1 }, (_, i) => ({ applicationId: APP(i) }));
  await assert.rejects(() => retryCertificateBatch(runner, items), (e) => e instanceof BatchTooLargeError);
});
