import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Task 1.7 — the retry batch is an AUTOMATION action, never bulk approval. These
 * guards lock the permission, the automation-only semantics and the no-bypass
 * invariant; the behaviour is covered by the service unit tests + live drive.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("retry-batch route is gated by annual_plan.automation.retry", () => {
  const ops = read(join(routesDir, "workflow-operations.ts"));
  assert.match(ops, /annual-certificates\/retry-batch/);
  assert.match(ops, /ANNUAL_PLAN_AUTOMATION_RETRY/);
  assert.match(ops, /requireAnnualAutomationRetry/);
  // Bounded batch size, uuid-validated items.
  assert.match(ops, /\.max\(MAX_CERT_BATCH\)/);
  assert.match(ops, /applicationId: z\.string\(\)\.uuid\(\)/);
});

test("the batch only re-queues the deterministic outbox job (no business bypass)", () => {
  const svc = read(join(srcDir, "services", "annual-certificate-batch.service.ts"));
  // It enqueues/resets the certificate job — never sets approved/paid/signed.
  assert.match(svc, /annual:\$\{item\.applicationId\}:certificate/);
  assert.match(svc, /enqueueOutbox/);
  assert.match(svc, /resetOutboxToPendingByEventKey/);
  assert.doesNotMatch(svc, /UPDATE annual_plan_applications/);
  assert.doesNotMatch(svc, /SET status='paid'|review_status='approved'/);
  // Per-item, not all-or-nothing; issued certs are terminal.
  assert.match(svc, /already_issued/);
  assert.match(svc, /status: "failed"/);
});

test("classifier mirrors the single-issuance gates (approved + paid + not issued)", () => {
  const svc = read(join(srcDir, "services", "annual-certificate-batch.service.ts"));
  assert.match(svc, /reviewStatus !== "approved"/);
  assert.match(svc, /paymentStatus !== "paid"/);
  assert.match(svc, /certStatus === "issued"/);
  assert.match(svc, /reason: "stale_version"/);
});

test("outbox service exposes a safe reset-by-event-key for retries", () => {
  const outbox = read(join(srcDir, "services", "workflow-outbox.service.ts"));
  assert.match(outbox, /resetOutboxToPendingByEventKey/);
  // Only dead/failed/stuck jobs are reset — never a completed/pending one.
  assert.match(outbox, /status IN \('dead_letter', 'failed', 'processing'\)/);
});
