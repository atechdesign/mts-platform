import { pool } from "../db";
import {
  createPaymentOrder,
  getPaymentOrder,
  recordProviderEvent,
} from "./payment-orders.service";
import { PaymentOrderStatus } from "../lib/payment-orders-policy";
import type { PaymentOrder } from "../db/schema/workflow-runtime";
import { assessQualityInspectionFee } from "./quality-inspection-fee.service";
import { appendWorkflowEvent } from "./workflow-events.service";
import { enqueueOutbox } from "./workflow-outbox.service";

/**
 * Quality-fee payment (Task 3.5, payment slice). Mirrors the annual-plan payment
 * flow on the provider-agnostic `payment_orders` foundation with a `manual_dev`
 * provider; the real provider callback (HMAC verification etc.) is wired only
 * when the approved provider spec lands, exactly like the annual flow.
 *
 * Assessment (Task 3.5 fee slice) is idempotent per inspection and must exist
 * before a session can be opened. On a VERIFIED paid transition this enqueues the
 * deterministic `quality:<requestId>:technical_sign` outbox job exactly once —
 * the technical auto-sign handler is added in the signing slice; until then the
 * worker defers the job (never lost), matching the annual certificate precedent.
 */

const AGG = "quality_inspection_request";
const QR_TTL_MS = Number(process.env.QUALITY_FEE_QR_TTL_MS ?? 24 * 60 * 60 * 1000);

export class QualityPaymentError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const notFound = () => new QualityPaymentError(404, "NOT_FOUND", "Request not found");
const forbidden = () => new QualityPaymentError(403, "FORBIDDEN", "Company users only");

export interface Actor {
  id?: number | null;
  role?: string;
  companyId?: number | null;
}
export interface QualityPaymentView {
  status: string;
  amount: string;
  currency: string;
  qrPayload: string | null;
  expiresAt: string | null;
  paidAt: string | null;
}

async function loadOwnRequest(requestId: string, companyId: number | null) {
  const res = await pool.query(
    `SELECT id, company_id, quality_payment_order_id
       FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL`,
    [requestId],
  );
  const req = res.rows[0];
  if (!req || (companyId != null && req.company_id !== companyId)) throw notFound();
  return req;
}

export async function createQualityPaymentSession(
  actor: Actor,
  requestId: string,
): Promise<QualityPaymentView> {
  if (actor.companyId == null) throw forbidden();
  const req = await loadOwnRequest(requestId, actor.companyId);

  // Reuse an existing open/paid order (idempotent session).
  if (req.quality_payment_order_id) {
    const existing = await getPaymentOrder(req.quality_payment_order_id);
    if (existing && (existing.status === "paid" || existing.status === "pending")) {
      return toView(existing);
    }
  }

  // Assessment must exist (completed inspection); reuses the idempotent fee slice.
  const fee = await assessQualityInspectionFee(pool, requestId, {
    id: actor.id ?? null,
    companyId: actor.companyId,
  });

  const { order } = await createPaymentOrder({
    purpose: "quality_inspection_fee",
    entityType: AGG,
    entityId: requestId,
    companyId: actor.companyId,
    provider: "manual_dev",
    idempotencyKey: `quality:${requestId}:fee:${fee.inspectionId}`,
    amount: fee.amount,
    currency: fee.currency,
    qrPayload: `MTS-QUALITY-${requestId}`,
    expiresAt: new Date(Date.now() + QR_TTL_MS),
    createdBy: actor.id != null ? `user:${actor.id}` : actor.role,
  });

  await pool.query(
    `UPDATE quality_inspection_requests SET quality_payment_order_id=$2, updated_at=now() WHERE id=$1`,
    [requestId, order.id],
  );
  await pool.query(
    `UPDATE payment_orders SET status='pending', updated_at=now() WHERE id=$1 AND status='created'`,
    [order.id],
  );
  await appendWorkflowEvent({
    aggregateType: AGG,
    aggregateId: requestId,
    eventType: "quality_payment_session_created",
    actorType: "user",
    actorUserId: actor.id ?? null,
    actorRole: actor.role ?? null,
    metadata: { amount: fee.amount, currency: fee.currency },
  });
  const pending = await getPaymentOrder(order.id);
  return toView(pending ?? order);
}

export async function getQualityPayment(
  actor: Actor,
  requestId: string,
): Promise<QualityPaymentView | null> {
  const req = await loadOwnRequest(requestId, actor.companyId ?? null);
  if (!req.quality_payment_order_id) return null;
  const order = await getPaymentOrder(req.quality_payment_order_id);
  return order ? toView(order) : null;
}

/**
 * DEV/TEST ONLY — simulate a verified paid callback. The route mounting this MUST
 * refuse to run under NODE_ENV=production. Production paid proof comes only from
 * a provider-authenticated callback/poller (deferred until the spec lands).
 */
export async function confirmDevQualityPayment(
  paymentOrderId: string,
): Promise<{ status: string; requestId: string | null }> {
  const result = await recordProviderEvent({
    paymentOrderId,
    source: "manual_dev",
    providerEventId: `dev:${paymentOrderId}`,
    normalizedStatus: PaymentOrderStatus.PAID,
    verificationResult: "verified",
    rawPayload: { dev: true },
  });
  const order = result.order;
  let requestId: string | null = null;
  if (order.status === "paid" && order.entityType === AGG) {
    requestId = order.entityId;
    await onQualityFeePaid(order.entityId, order.id);
  }
  return { status: order.status, requestId };
}

/**
 * Verified-paid side effect: append the paid event and enqueue the technical
 * auto-sign job exactly once (both idempotency-keyed). The signing handler is
 * added in the signing slice; until then the worker defers the job (not lost).
 */
export async function onQualityFeePaid(
  requestId: string,
  paymentOrderId: string,
): Promise<void> {
  await appendWorkflowEvent({
    aggregateType: AGG,
    aggregateId: requestId,
    eventType: "quality_fee_paid",
    actorType: "provider",
    metadata: { paymentOrderId },
    idempotencyKey: `quality:${requestId}:fee_paid`,
  });
  await enqueueOutbox({
    eventKey: `quality:${requestId}:technical_sign`,
    eventType: "quality_technical_sign",
    aggregateType: AGG,
    aggregateId: requestId,
    payload: { requestId, paymentOrderId },
  });
}

function toView(order: PaymentOrder): QualityPaymentView {
  return {
    status: order.status,
    amount: order.amount,
    currency: order.currency,
    qrPayload: order.qrPayload ?? null,
    expiresAt: order.expiresAt ?? null,
    paidAt: order.paidAt ?? null,
  };
}
