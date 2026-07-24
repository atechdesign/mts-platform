/**
 * Payment order status / dedupe policy (Phase 0 / Task 0.2).
 *
 * Pure, DB-free money-safety rules extracted from the payment service so the
 * critical behaviours — provider-event dedupe, status normalization and the
 * paid/cancel race → `late_payment` resolution — are unit-testable. The service
 * (src/services/payment-orders.service.ts) owns the SQL (unique provider-event
 * indexes, `SELECT … FOR UPDATE`) that enforces these decisions atomically.
 */

export const PaymentOrderStatus = {
  CREATED: "created",
  PENDING: "pending",
  PAID: "paid",
  FAILED: "failed",
  EXPIRED: "expired",
  CANCELLED: "cancelled",
  LATE_PAYMENT: "late_payment",
  REFUNDED: "refunded",
} as const;

export type PaymentOrderStatusValue =
  (typeof PaymentOrderStatus)[keyof typeof PaymentOrderStatus];

// Normalized provider status; "unknown" forces the caller to treat the event as
// unverified rather than silently mapping it to a terminal money state.
export type NormalizedProviderStatus = PaymentOrderStatusValue | "unknown";

const PROVIDER_STATUS_MAP: Array<[RegExp, NormalizedProviderStatus]> = [
  [/^(paid|success(ful)?|completed|settled|approved|cd000)$/i, "paid"],
  [/^(pending|processing|created|in[_-]?progress|initiated|waiting)$/i, "pending"],
  [/^(failed|error|declined|rejected|denied)$/i, "failed"],
  [/^(expired|timeout|timed[_-]?out)$/i, "expired"],
  [/^(cancelled|canceled|void(ed)?|aborted)$/i, "cancelled"],
  [/^(refunded|reversed|chargeback)$/i, "refunded"],
];

/**
 * Map a raw provider status token to a normalized status. Unknown tokens return
 * "unknown" — the caller must NOT treat that as paid. Note: mapping `CD000` here
 * only normalizes the token; whether an event counts as *verified paid* is a
 * separate decision (payment_order_events.verification_result) — a gateway code
 * alone is never proof of payment (see plan Task 5.4).
 */
export function normalizeProviderStatus(
  raw: string | null | undefined,
): NormalizedProviderStatus {
  if (!raw) return "unknown";
  const token = raw.trim();
  for (const [re, status] of PROVIDER_STATUS_MAP) {
    if (re.test(token)) return status;
  }
  return "unknown";
}

export interface SeenProviderKeys {
  eventIds?: Iterable<string>;
  transactionRefs?: Iterable<string>;
}

export interface IncomingProviderEvent {
  providerEventId?: string | null;
  providerTransactionRef?: string | null;
}

/**
 * Classify an incoming provider event against what has already been recorded.
 * A duplicate provider event id OR transaction ref means the event has already
 * been applied — the caller returns the prior result instead of re-applying
 * (idempotent callbacks/polls). Enforced at the DB layer by the unique partial
 * indexes `uniq_poe_event` / `uniq_poe_txn`.
 */
export function classifyProviderEvent(
  seen: SeenProviderKeys,
  incoming: IncomingProviderEvent,
): "duplicate" | "new" {
  const eventIds = new Set(seen.eventIds ?? []);
  const txnRefs = new Set(seen.transactionRefs ?? []);

  if (incoming.providerEventId && eventIds.has(incoming.providerEventId)) {
    return "duplicate";
  }
  if (
    incoming.providerTransactionRef &&
    txnRefs.has(incoming.providerTransactionRef)
  ) {
    return "duplicate";
  }
  return "new";
}

export interface PaymentResolutionInput {
  /** The order's lifecycle status as set by explicit actions/time sweeps. */
  lifecycle: PaymentOrderStatusValue;
  /** When a verified paid event was recorded, else null. */
  verifiedPaidAt?: Date | null;
  /** When the company/system cancelled the order, else null. */
  cancelledAt?: Date | null;
  /** When a verified refund/reversal was recorded, else null. */
  refundedAt?: Date | null;
}

/**
 * Resolve the authoritative payment status from lifecycle + evidence. Encodes
 * the money-safety rules from the plan:
 *   - a verified refund/reversal is terminal → `refunded`
 *   - paid that lands AFTER a cancel is `late_payment` (never silently reopens
 *     the order or issues downstream documents); paid at/before cancel wins as
 *     `paid` (the cancel should have 409'd — resolve defensively in paid's favor)
 *   - otherwise a verified paid → `paid`, else an explicit cancel → `cancelled`,
 *     else the lifecycle value stands (created/pending/expired/failed).
 */
export function resolvePaymentStatus(
  input: PaymentResolutionInput,
): PaymentOrderStatusValue {
  const { lifecycle } = input;
  const paidAt = input.verifiedPaidAt ?? null;
  const cancelledAt = input.cancelledAt ?? null;
  const refundedAt = input.refundedAt ?? null;

  if (refundedAt) return PaymentOrderStatus.REFUNDED;

  if (paidAt && cancelledAt) {
    return paidAt.getTime() <= cancelledAt.getTime()
      ? PaymentOrderStatus.PAID
      : PaymentOrderStatus.LATE_PAYMENT;
  }

  if (paidAt) return PaymentOrderStatus.PAID;
  if (cancelledAt) return PaymentOrderStatus.CANCELLED;
  return lifecycle;
}

/**
 * A created/pending order past its expiry (and not paid/cancelled) becomes
 * `expired`. Returns the new status, or null when no expiry transition applies.
 */
export function computeExpiry(
  lifecycle: PaymentOrderStatusValue,
  expiresAt: Date | null | undefined,
  now: Date,
): PaymentOrderStatusValue | null {
  if (!expiresAt) return null;
  const open: PaymentOrderStatusValue[] = [
    PaymentOrderStatus.CREATED,
    PaymentOrderStatus.PENDING,
  ];
  if (!open.includes(lifecycle)) return null;
  return expiresAt.getTime() < now.getTime()
    ? PaymentOrderStatus.EXPIRED
    : null;
}
