import { pool } from "../../db";
import { evaluateFormula } from "../../lib/formula-evaluator";
import { resolveEffectiveVersion } from "../workflow-formula.service";
import {
  createPaymentOrder,
  getPaymentOrderByIdempotencyKey,
} from "../payment-orders.service";
import type { PaymentOrder } from "../../db/schema/workflow-runtime";

/**
 * Flow 04 (Task 6.4, slice 1) — transport authorization tax assessment.
 *
 * Resolves the canonical `transport_authorization_tax` module from the versioned
 * formula plane (Task 0.5), snapshots the inputs/amount/currency and issues a
 * dynamic payment order with its OWN purpose — this receipt can never satisfy an
 * annual fee, quality fee, resource payment or per-truck manifest tax. Missing or
 * unpublished config returns 422 CONFIG_MISSING (never a zero-priced QR).
 *
 * Only assessed after government acceptance (status='accepted'). Idempotent: one
 * open order per request. The E-Permit issuer + reservation-consume on verified
 * payment is Task 6.4 slice 2 (shared ensureMovementEPermit).
 */

const TAX_MODULE_KEY = "transport_authorization_tax";
const AGG = "transport_movement_request";
const QR_TTL_MS = 24 * 60 * 60 * 1000;

export class TransportTaxError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const TransportTaxConfigMissing = () =>
  new TransportTaxError(
    422,
    "CONFIG_MISSING",
    "No published transport_authorization_tax formula — configure the formula plane before assessing",
  );

export interface TransportTaxAssessment {
  order: PaymentOrder;
  amount: string;
  currency: string;
  formulaVersionId: string | null;
  created: boolean;
}

export async function assessTransportTax(
  transportRequestId: string,
  actor: { id?: number | null; role?: string; companyId?: number | null },
): Promise<TransportTaxAssessment> {
  if (!transportRequestId) throw new TransportTaxError(422, "VALIDATION_ERROR", "request id required");

  const tmrRes = await pool.query(
    `SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL`,
    [transportRequestId],
  );
  const tmr = tmrRes.rows[0];
  if (!tmr) throw new TransportTaxError(404, "TMR_NOT_FOUND", "transport movement request not found");
  if (actor.companyId != null && Number(tmr.company_id) !== Number(actor.companyId)) {
    throw new TransportTaxError(403, "TMR_FORBIDDEN", "not your request");
  }
  if (tmr.status !== "accepted") {
    throw new TransportTaxError(409, "TMR_NOT_ACCEPTED", `cannot assess tax from status '${tmr.status}'`);
  }
  // Only the DIRECT path owes this tax. A quality_required request's fiscal
  // obligation is its calculation/OBL — assessing transport tax on it would bill a
  // charge with no deliverable (issuance is direct-only), so refuse it here.
  if (tmr.scenario_outcome !== "direct_permit") {
    throw new TransportTaxError(
      409,
      "TAX_NOT_APPLICABLE",
      "transport authorization tax applies only to direct-permit requests",
    );
  }

  const idempotencyKey = `transport_tax:${transportRequestId}`;

  // Idempotent: return the existing open order untouched.
  const existing = await getPaymentOrderByIdempotencyKey(idempotencyKey);
  if (existing) {
    return {
      order: existing,
      amount: String(existing.amount),
      currency: String(existing.currency),
      formulaVersionId: null,
      created: false,
    };
  }

  const version = await resolveEffectiveVersion(pool, TAX_MODULE_KEY);
  if (!version || !version.expression) throw TransportTaxConfigMissing();

  const variables = { quantity: Number(tmr.quantity ?? 0) };
  const rawAmount = evaluateFormula(String(version.expression), variables);
  if (!(rawAmount > 0)) {
    throw new TransportTaxError(422, "VALIDATION_ERROR", "computed transport tax must be greater than zero");
  }
  const amount = rawAmount.toFixed(2);
  const currency = version.currency ?? "LAK";

  const { order, created } = await createPaymentOrder({
    purpose: "transport_authorization_tax",
    entityType: AGG,
    entityId: transportRequestId,
    companyId: tmr.company_id,
    provider: "manual_dev",
    idempotencyKey,
    amount,
    currency,
    qrPayload: `MTS-TRANSPORT-TAX-${transportRequestId}`,
    expiresAt: new Date(Date.now() + QR_TTL_MS),
    createdBy: actor.id != null ? `user:${actor.id}` : actor.role ?? null,
  });

  // Link the order to the request (first writer wins; snapshot the decision).
  await pool.query(
    `UPDATE transport_movement_requests
        SET payment_order_id=$2, updated_at=now()
      WHERE id=$1 AND payment_order_id IS NULL`,
    [transportRequestId, order.id],
  );

  return { order, amount, currency, formulaVersionId: version.id, created };
}
