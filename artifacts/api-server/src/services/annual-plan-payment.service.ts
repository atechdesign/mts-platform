import { pool } from "../db";
import {
  createPaymentOrder,
  getPaymentOrder,
  recordProviderEvent,
} from "./payment-orders.service";
import {
  PaymentOrderStatus,
  computeExpiry,
  type PaymentOrderStatusValue,
} from "../lib/payment-orders-policy";
import { buildTaxrisPaymentUrl } from "../lib/taxris-qr-payment";
import type { PaymentOrder } from "../db/schema/workflow-runtime";
import { assessAnnualPlanFee } from "./annual-plan-fee.service";
import { appendWorkflowEvent } from "./workflow-events.service";
import { enqueueOutbox } from "./workflow-outbox.service";
import {
  AnnualPlanNotFoundError,
  AnnualPlanForbiddenError,
  AnnualPlanConflictError,
  type Actor,
} from "./annual-plan.service";
import { WorkflowsService } from "./workflows.service";
import { advancePastAutoWorkflowSteps } from "../lib/workflow-step-mode";

/**
 * Annual-plan payment (Task 1.3 — dev/v1 slice). Uses the provider-agnostic
 * Phase-0 `payment_orders` foundation with a `manual_dev` provider; the real
 * provider callback (HMAC verification etc.) is wired only when the approved
 * provider spec lands. On a verified paid transition, the certificate outbox
 * event is enqueued exactly once (projection phase → paid_pending_signature).
 */

const AGG = "annual_plan_application";
const QR_TTL_MS = Number(process.env.ANNUAL_PLAN_QR_TTL_MS ?? 24 * 60 * 60 * 1000);

export interface PaymentView {
  id: string;
  status: string;
  amount: string;
  currency: string;
  qrPayload: string | null;
  qrUrl: string | null;
  paymentUrl: string;
  expiresAt: string | null;
  paidAt: string | null;
}

/**
 * T6 reuse guard. An open QR is reused only while it is still spendable — paid
 * (nothing more to do) or pending and NOT past its expiry. A pending order past
 * `expires_at` (whose lifecycle row still reads 'pending' until a sweep) is
 * treated as expired, so the next `payment-session` call reissues a fresh QR
 * instead of handing back a dead one. Self-loop, no auto-cancel.
 */
export function isReusablePaymentOrder(
  status: PaymentOrderStatusValue | string,
  expiresAt: Date | string | null | undefined,
  now: Date,
): boolean {
  if (status === PaymentOrderStatus.PAID) return true;
  if (status !== PaymentOrderStatus.PENDING) return false;
  const expiry = expiresAt ? new Date(expiresAt) : null;
  return computeExpiry(status, expiry, now) === null;
}

/** True when the pending workflow step is a payment-check step. */
async function isPendingPaymentStep(app: Record<string, any>): Promise<boolean> {
  if (!app.workflow_id) return false;
  try {
    const wf = await WorkflowsService.getById(app.workflow_id as number);
    if (!wf) return false;
    const pendingIdx = ((app.current_step as number | null) ?? -1) + 1;
    const step = wf.steps[pendingIdx] as Record<string, any> | undefined;
    return (
      step?.stepActionType === "PAYMENT" ||
      String(step?.stepType ?? "").toLowerCase() === "check"
    );
  } catch {
    return false;
  }
}

export async function createPaymentSession(
  actor: Actor,
  applicationId: string,
): Promise<PaymentView> {
  const appRes = await pool.query(
    `SELECT id, company_id, review_status, plan_year, current_revision_no, current_payment_order_id,
            workflow_id, current_step, custom_amount, custom_amount_currency
       FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL`,
    [applicationId],
  );
  const app = appRes.rows[0];
  if (!app) throw new AnnualPlanNotFoundError();
  if (actor.companyId != null && app.company_id !== actor.companyId) {
    throw new AnnualPlanNotFoundError();
  }
  // Allow payment session when:
  //  (a) already approved (old single-step flow), OR
  //  (b) pending_review with a workflow whose pending step is a payment check
  const isApproved = app.review_status === "approved";
  const isPendingPay = app.review_status === "pending_review" && (await isPendingPaymentStep(app));
  if (!isApproved && !isPendingPay) {
    throw new AnnualPlanConflictError(
      `Payment session requires an approved application or a pending payment step (current '${app.review_status}')`,
    );
  }

  // Reuse an existing order only while it is still spendable (T6). A pending
  // order past its expiry falls through to a fresh reissue below.
  if (app.current_payment_order_id) {
    const existing = await getPaymentOrder(app.current_payment_order_id);
    if (existing && isReusablePaymentOrder(existing.status, existing.expiresAt, new Date())) {
      return toView(existing);
    }
  }

  // Reissue key: first order keeps the stable per-revision key; each subsequent
  // reissue (expiry/failure) gets a distinct suffix so `createPaymentOrder`'s
  // idempotency guard mints a NEW QR rather than returning the dead one.
  const priorOrders = await pool.query(
    `SELECT count(*)::int AS n FROM payment_orders WHERE entity_type=$1 AND entity_id=$2`,
    [AGG, applicationId],
  );
  const reissueSeq = (priorOrders.rows[0]?.n as number | undefined) ?? 0;
  const idempotencyKey =
    reissueSeq === 0
      ? `annual:${applicationId}:rev${app.current_revision_no}`
      : `annual:${applicationId}:rev${app.current_revision_no}:r${reissueSeq}`;

  const fee = await assessAnnualPlanFee(pool, app, actor.id ?? null);
  const { order } = await createPaymentOrder({
    purpose: "annual_plan_fee",
    entityType: AGG,
    entityId: applicationId,
    companyId: app.company_id,
    provider: "manual_dev",
    idempotencyKey,
    amount: fee.amount,
    currency: fee.currency,
    qrPayload: `MTS-ANNUAL-${applicationId}`,
    expiresAt: new Date(Date.now() + QR_TTL_MS),
    createdBy: actor.id != null ? `user:${actor.id}` : actor.role,
  });

  await pool.query(
    `UPDATE annual_plan_applications SET current_payment_order_id=$2, updated_at=now() WHERE id=$1`,
    [applicationId, order.id],
  );
  // Session issued → the order moves created → pending (awaiting payment).
  await pool.query(
    `UPDATE payment_orders SET status='pending', updated_at=now() WHERE id=$1 AND status='created'`,
    [order.id],
  );
  await appendWorkflowEvent({
    aggregateType: AGG,
    aggregateId: applicationId,
    eventType: "payment_session_created",
    actorType: "user",
    actorUserId: actor.id ?? null,
    actorRole: actor.role,
    metadata: { amount: fee.amount, currency: fee.currency },
  });
  const pending = await getPaymentOrder(order.id);
  return toView(pending ?? order);
}

export async function getPayment(
  actor: Actor,
  applicationId: string,
): Promise<PaymentView | null> {
  const appRes = await pool.query(
    `SELECT company_id, current_payment_order_id FROM annual_plan_applications
      WHERE id=$1 AND deleted_at IS NULL`,
    [applicationId],
  );
  const app = appRes.rows[0];
  if (!app) throw new AnnualPlanNotFoundError();
  if (actor.companyId != null && app.company_id !== actor.companyId) {
    throw new AnnualPlanNotFoundError();
  }
  if (!app.current_payment_order_id) return null;
  const order = await getPaymentOrder(app.current_payment_order_id);
  return order ? toView(order) : null;
}

/**
 * DEV/TEST ONLY — simulate a verified paid callback. The route mounting this
 * MUST refuse to run under NODE_ENV=production.
 */
export async function confirmDevPayment(
  paymentOrderId: string,
): Promise<{ status: string; applicationId: string | null }> {
  const result = await recordProviderEvent({
    paymentOrderId,
    source: "manual_dev",
    providerEventId: `dev:${paymentOrderId}`,
    normalizedStatus: PaymentOrderStatus.PAID,
    verificationResult: "verified",
    rawPayload: { dev: true },
  });
  const order = result.order;
  let applicationId: string | null = null;
  if (order.status === "paid" && order.entityType === AGG) {
    applicationId = order.entityId;
    await onAnnualPlanPaid(order.entityId, order.id);
  }
  return { status: order.status, applicationId };
}

/**
 * Verified-paid side effect: append the paid event, advance the workflow step
 * (if the application is workflow-managed and the pending step is a payment
 * check), and enqueue the certificate outbox job exactly once.
 */
export async function onAnnualPlanPaid(
  applicationId: string,
  paymentOrderId: string,
): Promise<void> {
  await appendWorkflowEvent({
    aggregateType: AGG,
    aggregateId: applicationId,
    eventType: "paid",
    actorType: "provider",
    metadata: { paymentOrderId },
    idempotencyKey: `annual:${applicationId}:paid`,
  });

  // ── Workflow step advancement ──────────────────────────────────────────────
  // When the pending step is a payment-check step, advancing past it (and any
  // following auto steps) may finalize the application immediately.
  try {
    const appRes = await pool.query(
      `SELECT review_status, workflow_id, current_step FROM annual_plan_applications
        WHERE id=$1 AND deleted_at IS NULL`,
      [applicationId],
    );
    const app = appRes.rows[0];
    if (app && app.workflow_id && app.review_status === "pending_review") {
      const wf = await WorkflowsService.getById(app.workflow_id as number);
      if (wf) {
        const pendingIdx = ((app.current_step as number | null) ?? -1) + 1;
        const pendingStep = wf.steps[pendingIdx] as Record<string, any> | undefined;
        const isPaymentStep =
          pendingStep?.stepActionType === "PAYMENT" ||
          String(pendingStep?.stepType ?? "").toLowerCase() === "check";

        if (isPaymentStep) {
          const advance = advancePastAutoWorkflowSteps(wf.steps, pendingIdx);
          if (advance.finalized) {
            // All remaining steps are auto → application is now fully approved.
            await pool.query(
              `UPDATE annual_plan_allocations
                  SET approved_quantity=requested_quantity, updated_at=now()
                WHERE application_id=$1 AND active=true`,
              [applicationId],
            );
            await pool.query(
              `UPDATE annual_plan_applications
                  SET review_status='approved', current_step=$2,
                      reviewed_at=now(), lock_version=lock_version+1, updated_at=now(), updated_by='payment_callback'
                WHERE id=$1`,
              [applicationId, pendingIdx],
            );
            await appendWorkflowEvent({
              aggregateType: AGG,
              aggregateId: applicationId,
              eventType: "review_approve",
              fromStatus: "pending_review",
              toStatus: "approved",
              actorType: "provider",
              metadata: { paymentOrderId, stepIndex: pendingIdx, via: "payment" },
            });
          } else {
            // More manual steps remain — just advance the cursor.
            await pool.query(
              `UPDATE annual_plan_applications
                  SET current_step=$2, lock_version=lock_version+1, updated_at=now(), updated_by='payment_callback'
                WHERE id=$1`,
              [applicationId, pendingIdx],
            );
            await appendWorkflowEvent({
              aggregateType: AGG,
              aggregateId: applicationId,
              eventType: "step_approved",
              fromStatus: "pending_review",
              toStatus: "pending_review",
              actorType: "provider",
              metadata: { paymentOrderId, stepIndex: pendingIdx, nextStepIndex: advance.pendingStepIndex },
            });
          }
        }
      }
    }
  } catch (wfErr) {
    // Non-fatal — payment is already recorded; workflow advancement is best-effort.
    console.warn("[annual-plan-payment] workflow step advance failed:", (wfErr as Error).message);
  }

  await enqueueOutbox({
    eventKey: `annual:${applicationId}:certificate`,
    eventType: "annual_plan_certificate",
    aggregateType: AGG,
    aggregateId: applicationId,
    payload: { applicationId, paymentOrderId },
  });
}

function toView(order: PaymentOrder): PaymentView {
  return {
    id: order.id,
    status: order.status,
    amount: order.amount,
    currency: order.currency,
    qrPayload: order.qrPayload ?? null,
    qrUrl: order.qrUrl ?? buildTaxrisPaymentUrl(order.id),
    paymentUrl: buildTaxrisPaymentUrl(order.id),
    expiresAt: order.expiresAt ?? null,
    paidAt: order.paidAt ?? null,
  };
}
