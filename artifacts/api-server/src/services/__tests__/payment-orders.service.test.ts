import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  classifyProviderEvent,
  normalizeProviderStatus,
  resolvePaymentStatus,
  computeExpiry,
  PaymentOrderStatus,
} from "../../lib/payment-orders-policy";
import { redactSecrets } from "../../lib/workflow-redaction";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const libDir = join(srcDir, "lib");

// ── Provider status normalization ───────────────────────────────────────────
test("normalizeProviderStatus maps common provider tokens", () => {
  assert.equal(normalizeProviderStatus("PAID"), "paid");
  assert.equal(normalizeProviderStatus("success"), "paid");
  assert.equal(normalizeProviderStatus("CD000"), "paid");
  assert.equal(normalizeProviderStatus("processing"), "pending");
  assert.equal(normalizeProviderStatus("FAILED"), "failed");
  assert.equal(normalizeProviderStatus("expired"), "expired");
  assert.equal(normalizeProviderStatus("cancelled"), "cancelled");
  assert.equal(normalizeProviderStatus("refunded"), "refunded");
  assert.equal(normalizeProviderStatus("something-weird"), "unknown");
  assert.equal(normalizeProviderStatus(null), "unknown");
});

// ── Provider-event dedupe ───────────────────────────────────────────────────
test("classifyProviderEvent flags duplicates by event id or transaction ref", () => {
  assert.equal(
    classifyProviderEvent({ eventIds: ["e1"] }, { providerEventId: "e1" }),
    "duplicate",
  );
  assert.equal(
    classifyProviderEvent(
      { transactionRefs: ["t1"] },
      { providerTransactionRef: "t1" },
    ),
    "duplicate",
  );
  assert.equal(
    classifyProviderEvent({ eventIds: ["e1"] }, { providerEventId: "e2" }),
    "new",
  );
  assert.equal(classifyProviderEvent({}, { providerEventId: "e1" }), "new");
  assert.equal(classifyProviderEvent({ eventIds: ["e1"] }, {}), "new");
});

// ── Money-safety status resolution ──────────────────────────────────────────
test("resolvePaymentStatus: a verified refund is terminal", () => {
  const status = resolvePaymentStatus({
    lifecycle: PaymentOrderStatus.PAID,
    verifiedPaidAt: new Date("2026-07-10T01:00:00Z"),
    refundedAt: new Date("2026-07-10T02:00:00Z"),
  });
  assert.equal(status, "refunded");
});

test("resolvePaymentStatus: verified paid flips pending to paid", () => {
  assert.equal(
    resolvePaymentStatus({
      lifecycle: PaymentOrderStatus.PENDING,
      verifiedPaidAt: new Date("2026-07-10T01:00:00Z"),
    }),
    "paid",
  );
});

test("resolvePaymentStatus: paid AFTER cancel is late_payment, not paid", () => {
  const cancelledAt = new Date("2026-07-10T01:00:00Z");
  const paidLater = new Date("2026-07-10T03:00:00Z");
  assert.equal(
    resolvePaymentStatus({
      lifecycle: PaymentOrderStatus.CANCELLED,
      cancelledAt,
      verifiedPaidAt: paidLater,
    }),
    "late_payment",
  );
});

test("resolvePaymentStatus: paid at/before cancel resolves in paid's favor", () => {
  const paidFirst = new Date("2026-07-10T01:00:00Z");
  const cancelledLater = new Date("2026-07-10T03:00:00Z");
  assert.equal(
    resolvePaymentStatus({
      lifecycle: PaymentOrderStatus.CANCELLED,
      cancelledAt: cancelledLater,
      verifiedPaidAt: paidFirst,
    }),
    "paid",
  );
});

test("resolvePaymentStatus: passthrough when there is no paid/cancel/refund", () => {
  assert.equal(
    resolvePaymentStatus({ lifecycle: PaymentOrderStatus.CANCELLED, cancelledAt: new Date() }),
    "cancelled",
  );
  assert.equal(resolvePaymentStatus({ lifecycle: PaymentOrderStatus.PENDING }), "pending");
  assert.equal(resolvePaymentStatus({ lifecycle: PaymentOrderStatus.EXPIRED }), "expired");
});

// ── Expiry ──────────────────────────────────────────────────────────────────
test("computeExpiry only expires open orders past their expiry", () => {
  const now = new Date("2026-07-10T12:00:00Z");
  const past = new Date("2026-07-10T11:00:00Z");
  const future = new Date("2026-07-10T13:00:00Z");
  assert.equal(computeExpiry(PaymentOrderStatus.PENDING, past, now), "expired");
  assert.equal(computeExpiry(PaymentOrderStatus.CREATED, past, now), "expired");
  assert.equal(computeExpiry(PaymentOrderStatus.PENDING, future, now), null);
  assert.equal(computeExpiry(PaymentOrderStatus.PAID, past, now), null);
  assert.equal(computeExpiry(PaymentOrderStatus.PENDING, null, now), null);
});

// ── Redaction on a provider payload ─────────────────────────────────────────
test("redactSecrets keeps receipt evidence but strips provider secrets", () => {
  const out = redactSecrets({
    hmac: "signature-bytes",
    TRY_RECT_NO: "R-123",
    amount: "5000.00",
    currency: "LAK",
  }) as Record<string, unknown>;
  assert.equal(out.hmac, "[redacted]");
  assert.equal(out.TRY_RECT_NO, "R-123");
  assert.equal(out.amount, "5000.00");
  assert.equal(out.currency, "LAK");
});

// ── Source guards ───────────────────────────────────────────────────────────
test("payment service records append-only evidence, locks the order and dedupes", () => {
  const svc = readFileSync(
    join(servicesDir, "payment-orders.service.ts"),
    "utf8",
  );
  assert.match(svc, /FOR UPDATE/);
  assert.match(svc, /INSERT INTO payment_order_events/);
  assert.match(svc, /classifyProviderEvent/);
  assert.match(svc, /resolvePaymentStatus/);
  assert.match(svc, /ON CONFLICT \(idempotency_key\) DO NOTHING/);
});

test("payment service refuses a non-positive amount (no zero-value QR)", () => {
  const svc = readFileSync(
    join(servicesDir, "payment-orders.service.ts"),
    "utf8",
  );
  assert.match(svc, /PaymentOrderAmountError/);
});

test("runtime self-heal declares the partial-unique provider-event indexes", () => {
  const heal = readFileSync(join(libDir, "workflow-runtime-schema.ts"), "utf8");
  assert.match(heal, /uniq_poe_event/);
  assert.match(heal, /uniq_poe_txn/);
});

test("document sequence allocator is atomic (ON CONFLICT DO UPDATE increment)", () => {
  const docSvc = readFileSync(
    join(servicesDir, "document-sequences.service.ts"),
    "utf8",
  );
  assert.match(docSvc, /ON CONFLICT \(doc_type, year\)[\s\S]*DO UPDATE SET counter/);
});
