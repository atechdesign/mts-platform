import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  computeBackoffMs,
  nextRetry,
  isLockStale,
  DEAD_LETTER_MAX_ATTEMPTS,
  DEFAULT_LOCK_LEASE_MS,
} from "../workflow-outbox-policy";
import { redactSecrets, redactErrorMessage } from "../workflow-redaction";

const __dirname = dirname(fileURLToPath(import.meta.url));
const libDir = dirname(__dirname);
const srcDir = dirname(libDir);
const servicesDir = join(srcDir, "services");
const apiRoot = dirname(srcDir);

// ── Exponential backoff ─────────────────────────────────────────────────────
test("computeBackoffMs grows exponentially from the base", () => {
  assert.equal(computeBackoffMs(1), 1000);
  assert.equal(computeBackoffMs(2), 2000);
  assert.equal(computeBackoffMs(3), 4000);
});

test("computeBackoffMs caps at maxMs and is deterministic without jitter", () => {
  assert.equal(computeBackoffMs(100), 5 * 60 * 1000);
  assert.equal(computeBackoffMs(4), computeBackoffMs(4));
});

test("computeBackoffMs jitter only ever reduces the delay", () => {
  assert.equal(computeBackoffMs(1, { jitterRatio: 0.5, random: () => 1 }), 500);
  assert.equal(computeBackoffMs(1, { jitterRatio: 0.5, random: () => 0 }), 1000);
});

// ── Retry / dead-letter ─────────────────────────────────────────────────────
test("nextRetry increments attempts and schedules a future retry", () => {
  const now = new Date("2026-07-10T00:00:00.000Z");
  const decision = nextRetry(0, now);
  assert.equal(decision.attempts, 1);
  assert.equal(decision.status, "pending");
  assert.equal(decision.backoffMs, 1000);
  assert.equal(decision.availableAt.getTime(), now.getTime() + 1000);
});

test("nextRetry dead-letters exactly at the attempt cap", () => {
  const now = new Date("2026-07-10T00:00:00.000Z");
  assert.equal(nextRetry(8, now).status, "pending"); // 9th attempt still retries
  const dead = nextRetry(9, now); // 10th attempt → dead-letter
  assert.equal(dead.attempts, 10);
  assert.equal(dead.status, "dead_letter");
  assert.equal(dead.backoffMs, 0);
  assert.equal(dead.availableAt.getTime(), now.getTime());
  assert.equal(DEAD_LETTER_MAX_ATTEMPTS, 10);
});

test("nextRetry honors a custom maxAttempts", () => {
  const now = new Date("2026-07-10T00:00:00.000Z");
  assert.equal(nextRetry(1, now, { maxAttempts: 3 }).status, "pending");
  assert.equal(nextRetry(2, now, { maxAttempts: 3 }).status, "dead_letter");
});

// ── Stale-lock recovery ─────────────────────────────────────────────────────
test("isLockStale recognises abandoned locks past the lease", () => {
  const now = new Date("2026-07-10T12:00:00.000Z");
  assert.equal(isLockStale(null, now), false);
  assert.equal(isLockStale(new Date(now.getTime() - 1000), now), false);
  assert.equal(isLockStale(new Date(now.getTime() - DEFAULT_LOCK_LEASE_MS), now), false);
  assert.equal(
    isLockStale(new Date(now.getTime() - DEFAULT_LOCK_LEASE_MS - 1), now),
    true,
  );
});

// ── Secret redaction ────────────────────────────────────────────────────────
test("redactSecrets strips secret-keyed fields but keeps safe siblings", () => {
  const out = redactSecrets({
    accessToken: "abc",
    hmacSignature: "sig",
    qrSecret: "zzz",
    qrPayload: "PAY-123",
    signature: "AAAA",
    signatureHash: "hhhh",
    signerName: "Jane",
    author: "Jane",
    authorId: 7,
    amount: 100,
  }) as Record<string, unknown>;

  assert.equal(out.accessToken, "[redacted]");
  assert.equal(out.hmacSignature, "[redacted]");
  assert.equal(out.qrSecret, "[redacted]");
  assert.equal(out.signature, "[redacted]");
  // Evidence-safe fields must survive.
  assert.equal(out.qrPayload, "PAY-123");
  assert.equal(out.signatureHash, "hhhh");
  assert.equal(out.signerName, "Jane");
  assert.equal(out.author, "Jane"); // must NOT be caught by an "auth" substring
  assert.equal(out.authorId, 7);
  assert.equal(out.amount, 100);
});

test("redactSecrets redacts secret-looking values and recurses/handles arrays", () => {
  const out = redactSecrets({
    logo: "data:image/png;base64,AAAABBBBCCCC",
    items: [{ token: "t" }, "data:image/jpeg;base64,ZZZZ"],
    nested: { deep: { authorization: "Bearer x" } },
  }) as Record<string, any>;

  assert.equal(out.logo, "[redacted:data-url]");
  assert.equal(out.items[0].token, "[redacted]");
  assert.equal(out.items[1], "[redacted:data-url]");
  assert.equal(out.nested.deep.authorization, "[redacted]");
});

test("redactSecrets does not mutate its input", () => {
  const input = { token: "x", nested: { hmac: "y" } };
  const before = JSON.parse(JSON.stringify(input));
  redactSecrets(input);
  assert.deepEqual(input, before);
});

test("redactErrorMessage scrubs inline secrets from free text", () => {
  assert.match(
    redactErrorMessage("auth failed: Bearer abc123def456ghi"),
    /bearer \[redacted\]/,
  );
  assert.match(
    redactErrorMessage(`hmac=${"deadbeef".repeat(6)}`),
    /\[redacted:hex\]/,
  );
  assert.match(
    redactErrorMessage(new Error("blob data:image/png;base64,QUJD")),
    /\[redacted:data-url\]/,
  );
});

// ── Source guards: the concurrency/idempotency invariants live in SQL ────────
test("outbox service claims with FOR UPDATE SKIP LOCKED and dedupes by event_key", () => {
  const svc = readFileSync(
    join(servicesDir, "workflow-outbox.service.ts"),
    "utf8",
  );
  assert.match(svc, /FOR UPDATE\s+SKIP LOCKED/);
  assert.match(svc, /ON CONFLICT \(event_key\) DO NOTHING/);
});

test("runtime self-heal declares the unique/idempotency indexes", () => {
  const heal = readFileSync(join(libDir, "workflow-runtime-schema.ts"), "utf8");
  assert.match(heal, /uniq_workflow_outbox_event_key/);
  assert.match(heal, /uniq_workflow_events_idem/);
  assert.match(heal, /uniq_poe_event/);
  assert.match(heal, /provider_event_id IS NOT NULL/);
  assert.match(heal, /uniq_document_sequences_type_year/);
  assert.match(heal, /uniq_payment_orders_idem/);
});

test("outbox worker gates on the env flag, advisory lock and retry policy", () => {
  const worker = readFileSync(join(libDir, "workflow-outbox-worker.ts"), "utf8");
  assert.match(worker, /WORKFLOW_OUTBOX_ENABLED/);
  assert.match(worker, /pg_try_advisory_lock/);
  assert.match(worker, /markOutboxFailed/);
});

test("migration 0024 creates the six runtime tables", () => {
  const sql = readFileSync(
    join(apiRoot, "drizzle", "0024_workflow_runtime_foundation.sql"),
    "utf8",
  );
  for (const table of [
    "workflow_events",
    "workflow_outbox",
    "payment_orders",
    "payment_order_events",
    "document_sequences",
    "workflow_attachments",
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
  }
});
