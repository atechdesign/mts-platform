import { createHash } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { db, pool } from "../db";
import {
  classifyProviderEvent,
  resolvePaymentStatus,
  PaymentOrderStatus,
  type PaymentOrderStatusValue,
} from "../lib/payment-orders-policy";
import {
  paymentOrdersTable,
  paymentOrderEventsTable,
  type PaymentOrder,
  type PaymentOrderEvent,
} from "../db/schema/workflow-runtime";

export class PaymentOrderNotFoundError extends Error {
  code = "PAYMENT_ORDER_NOT_FOUND";
  status = 404;
  constructor(id: string) {
    super(`Payment order ${id} not found`);
  }
}

export interface CreatePaymentOrderInput {
  purpose: string;
  entityType: string;
  entityId: string;
  companyId?: number | null;
  provider: string;
  /** One open order per (entity + version); server-computed, unique. */
  idempotencyKey: string;
  amount: string | number;
  currency?: string;
  providerReference?: string | null;
  qrPayload?: string | null;
  qrUrl?: string | null;
  expiresAt?: Date | null;
  createdBy?: string | null;
}

export interface CreatePaymentOrderResult {
  order: PaymentOrder;
  /** false when an order already existed for the idempotency key. */
  created: boolean;
}

/**
 * Idempotently create a payment order. A repeated call with the same
 * idempotency key returns the existing order instead of a second row — the
 * money-side "exactly one open order per application/version" guarantee.
 */
export async function createPaymentOrder(
  input: CreatePaymentOrderInput,
): Promise<CreatePaymentOrderResult> {
  const amount = normalizeAmount(input.amount);
  if (amount === null || Number(amount) <= 0) {
    // Guard: never mint a zero/negative payment order (plan: amount <= 0 never
    // creates a QR). Callers resolve the fee before creating the order.
    throw new PaymentOrderAmountError(input.amount);
  }

  const inserted = await pool.query(
    `INSERT INTO payment_orders
       (purpose, entity_type, entity_id, company_id, provider, idempotency_key,
        amount, currency, provider_reference, qr_payload, qr_url, status, expires_at, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'created',$12::timestamptz,$13)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id`,
    [
      input.purpose,
      input.entityType,
      input.entityId,
      input.companyId ?? null,
      input.provider,
      input.idempotencyKey,
      amount,
      input.currency ?? "LAK",
      input.providerReference ?? null,
      input.qrPayload ?? null,
      input.qrUrl ?? null,
      input.expiresAt ? input.expiresAt.toISOString() : null,
      input.createdBy ?? null,
    ],
  );

  if (inserted.rows[0]?.id) {
    const order = await getPaymentOrder(inserted.rows[0].id as string);
    return { order: order!, created: true };
  }
  const existing = await getPaymentOrderByIdempotencyKey(input.idempotencyKey);
  return { order: existing!, created: false };
}

export async function getPaymentOrder(id: string): Promise<PaymentOrder | null> {
  const rows = await db
    .select()
    .from(paymentOrdersTable)
    .where(eq(paymentOrdersTable.id, id))
    .limit(1);
  return rows[0] ?? null;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getPaymentOrderByPublicToken(
  token: string,
): Promise<PaymentOrder | null> {
  const value = String(token || "").trim();
  if (!value) return null;

  if (uuidPattern.test(value)) {
    const byId = await getPaymentOrder(value);
    if (byId) return byId;
  }

  const rows = await db
    .select()
    .from(paymentOrdersTable)
    .where(
      or(
        eq(paymentOrdersTable.qrPayload, value),
        eq(paymentOrdersTable.qrUrl, value),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getPaymentOrderByIdempotencyKey(
  idempotencyKey: string,
): Promise<PaymentOrder | null> {
  const rows = await db
    .select()
    .from(paymentOrdersTable)
    .where(eq(paymentOrdersTable.idempotencyKey, idempotencyKey))
    .limit(1);
  return rows[0] ?? null;
}

export async function listPaymentOrderEvents(
  paymentOrderId: string,
): Promise<PaymentOrderEvent[]> {
  return db
    .select()
    .from(paymentOrderEventsTable)
    .where(eq(paymentOrderEventsTable.paymentOrderId, paymentOrderId));
}

export interface RecordProviderEventInput {
  paymentOrderId: string;
  source: "callback" | "poll" | "reversal" | "refund" | "manual_dev";
  providerEventId?: string | null;
  providerTransactionRef?: string | null;
  /** Normalized status derived from the provider payload by the caller. */
  normalizedStatus: PaymentOrderStatusValue;
  verificationResult: "verified" | "unverified" | "rejected";
  /** Raw provider payload — hashed for evidence, never stored in the clear. */
  rawPayload?: unknown;
  payloadHash?: string | null;
  amount?: string | number | null;
  currency?: string | null;
}

export interface RecordProviderEventResult {
  /** false when the event was a duplicate provider event/txn (no-op). */
  applied: boolean;
  order: PaymentOrder;
}

/**
 * Append append-only provider evidence and re-derive the order's authoritative
 * status. Locks the order row so concurrent callbacks/polls for the same order
 * serialize; a duplicate provider event id / transaction ref is a no-op that
 * returns the prior order (idempotent). Only a `verified` + `paid` event flips
 * the order to paid; a paid event that lands after a cancel becomes
 * `late_payment` and never reopens the order (see payment-orders-policy).
 */
export async function recordProviderEvent(
  input: RecordProviderEventInput,
): Promise<RecordProviderEventResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const orderRes = await client.query(
      `SELECT * FROM payment_orders WHERE id = $1 FOR UPDATE`,
      [input.paymentOrderId],
    );
    if (orderRes.rows.length === 0) {
      await client.query("ROLLBACK");
      throw new PaymentOrderNotFoundError(input.paymentOrderId);
    }

    const seen = await client.query(
      `SELECT provider_event_id, provider_transaction_ref
         FROM payment_order_events WHERE payment_order_id = $1`,
      [input.paymentOrderId],
    );
    const classification = classifyProviderEvent(
      {
        eventIds: seen.rows
          .map((r) => r.provider_event_id as string | null)
          .filter((v): v is string => Boolean(v)),
        transactionRefs: seen.rows
          .map((r) => r.provider_transaction_ref as string | null)
          .filter((v): v is string => Boolean(v)),
      },
      {
        providerEventId: input.providerEventId,
        providerTransactionRef: input.providerTransactionRef,
      },
    );
    if (classification === "duplicate") {
      await client.query("COMMIT");
      const order = await getPaymentOrder(input.paymentOrderId);
      return { applied: false, order: order! };
    }

    const payloadHash =
      input.payloadHash ??
      (input.rawPayload !== undefined ? sha256Json(input.rawPayload) : null);
    const eventAmount = normalizeAmount(input.amount ?? null);

    try {
      await client.query(
        `INSERT INTO payment_order_events
           (payment_order_id, source, provider_event_id, provider_transaction_ref,
            normalized_status, verification_result, payload_hash, amount, currency)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          input.paymentOrderId,
          input.source,
          input.providerEventId ?? null,
          input.providerTransactionRef ?? null,
          input.normalizedStatus,
          input.verificationResult,
          payloadHash,
          eventAmount,
          input.currency ?? null,
        ],
      );
    } catch (err) {
      // Unique index backstop for a concurrent insert of the same provider event.
      if (isUniqueViolation(err)) {
        await client.query("ROLLBACK");
        const order = await getPaymentOrder(input.paymentOrderId);
        return { applied: false, order: order! };
      }
      throw err;
    }

    const order = orderRes.rows[0];
    const verifiedPaid =
      input.verificationResult === "verified" &&
      input.normalizedStatus === PaymentOrderStatus.PAID;
    const isRefund =
      input.verificationResult === "verified" &&
      (input.source === "refund" ||
        input.source === "reversal" ||
        input.normalizedStatus === PaymentOrderStatus.REFUNDED);

    const now = new Date();
    const priorPaidAt = order.paid_at ? new Date(order.paid_at) : null;
    const cancelledAt = order.cancelled_at ? new Date(order.cancelled_at) : null;
    const newPaidAt = priorPaidAt ?? (verifiedPaid ? now : null);
    const refundedAt = isRefund ? now : null;

    const resolved = resolvePaymentStatus({
      lifecycle: order.status as PaymentOrderStatusValue,
      verifiedPaidAt: newPaidAt,
      cancelledAt,
      refundedAt,
    });

    await client.query(
      `UPDATE payment_orders
          SET status = $2,
              paid_at = COALESCE(paid_at, $3::timestamptz),
              provider_event_id = COALESCE($4, provider_event_id),
              updated_at = now()
        WHERE id = $1`,
      [
        input.paymentOrderId,
        resolved,
        verifiedPaid && newPaidAt ? newPaidAt.toISOString() : null,
        input.providerEventId ?? null,
      ],
    );

    await client.query("COMMIT");
    const updated = await getPaymentOrder(input.paymentOrderId);
    return { applied: true, order: updated! };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export class PaymentOrderAmountError extends Error {
  code = "PAYMENT_ORDER_INVALID_AMOUNT";
  status = 422;
  constructor(amount: unknown) {
    super(`Payment order amount must be > 0 (got ${String(amount)})`);
  }
}

function normalizeAmount(amount: string | number | null): string | null {
  if (amount === null || amount === undefined) return null;
  if (typeof amount === "number") {
    if (!Number.isFinite(amount)) return null;
    return amount.toFixed(2);
  }
  const trimmed = amount.trim();
  return trimmed === "" ? null : trimmed;
}

function sha256Json(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "23505"
  );
}
