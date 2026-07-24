import { pool } from "../../db";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";
import { enqueueOutbox } from "../workflow-outbox.service";
import { ensureMovementEPermit } from "../flow03/movement-epermit.service";
import { ensureDirectMovementCase } from "./transport-direct-permit.service";

/**
 * Flow 04 (Task 6.4 slice 2b) — issue the shared E-Permit for a DIRECT transport
 * request once its authorization tax is verified paid. Reuses the ONE movement
 * E-Permit issuer (single document series + QR verification) — the direct case is
 * gated on transport-tax-paid instead of an OBL. On issuance the single held
 * reservation is consumed as `direct_permit` (no SD is ever created).
 *
 * The `transport_permit_issue` outbox handler makes this durable + idempotent
 * (the issuer + the reservation consume + the permit link are all no-ops on replay).
 */

export interface DirectPermitResult {
  issued: boolean;
  reason?: string;
  permitId?: string;
  movementCaseId?: string;
}

export async function issueDirectTransportPermit(transportRequestId: string): Promise<DirectPermitResult> {
  // Make sure the direct-source case exists (idempotent).
  const caseRes = await ensureDirectMovementCase(transportRequestId);
  const movementCaseId = caseRes.movementCaseId;
  if (!movementCaseId) {
    return { issued: false, reason: "reason" in caseRes ? caseRes.reason : "case_unavailable" };
  }

  // Issue via the shared issuer (gates the direct case on transport-tax-paid).
  const ep = await ensureMovementEPermit(movementCaseId);
  if (!ep.issued) return { issued: false, reason: ep.reason, movementCaseId };

  // Consume the ONE held reservation as direct_permit + backlink the permit.
  await pool.query(
    `UPDATE sales_plan_reservations
        SET status='consumed', consumed_at=now(), consumed_by_type='direct_permit',
            consumed_document_id=$2, updated_at=now()
      WHERE transport_movement_request_id=$1 AND status='held'`,
    [transportRequestId, ep.documentNumber ?? ep.epermitId ?? null],
  );
  await pool.query(
    `UPDATE transport_movement_requests SET permit_id=$2, updated_at=now() WHERE id=$1 AND permit_id IS NULL`,
    [transportRequestId, ep.documentNumber ?? null],
  );
  return { issued: true, permitId: ep.documentNumber, movementCaseId };
}

/** The dev-confirm path is opt-in ONLY (default OFF) and never runs in production. */
export function devPaymentConfirmEnabled(): boolean {
  return process.env.MTS_ALLOW_DEV_PAYMENT_CONFIRM === "true" && process.env.NODE_ENV !== "production";
}

/**
 * DEV-ONLY transport-tax confirmation (mirrors the annual/quality dev-confirm;
 * production requires a provider-authenticated callback per the plan). Marks the
 * request's transport-tax order paid and enqueues durable issuance — ATOMICALLY
 * (same transaction as the mark-paid, so the outbox job can't be lost). Fail-
 * closed on the opt-in flag and OWN-COMPANY scoped (a company confirms only its
 * own request). Also asserts the request is a direct_permit (only it owes this tax).
 */
export async function confirmTransportTaxDev(
  transportRequestId: string,
  actor: { id?: number | null; companyId?: number | null },
): Promise<{ paid: boolean; reason?: string }> {
  if (!devPaymentConfirmEnabled()) return { paid: false, reason: "dev_confirm_disabled" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tmr = (
      await client.query(`SELECT company_id, scenario_outcome FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL`, [transportRequestId])
    ).rows[0];
    if (!tmr) {
      await client.query("ROLLBACK");
      return { paid: false, reason: "request_not_found" };
    }
    // Own-company scope (IDOR guard) — never pay/issue another company's request.
    if (actor.companyId != null && Number(tmr.company_id) !== Number(actor.companyId)) {
      await client.query("ROLLBACK");
      return { paid: false, reason: "forbidden" };
    }
    if (tmr.scenario_outcome !== "direct_permit") {
      await client.query("ROLLBACK");
      return { paid: false, reason: "not_direct_permit" };
    }

    const upd = await client.query(
      `UPDATE payment_orders SET status='paid', paid_at=now(), updated_at=now()
        WHERE entity_type='transport_movement_request' AND entity_id=$1
          AND purpose='transport_authorization_tax' AND status IN ('created','pending')
        RETURNING id`,
      [transportRequestId],
    );
    if (upd.rowCount === 0) {
      const paid = await client.query(
        `SELECT 1 FROM payment_orders WHERE entity_type='transport_movement_request' AND entity_id=$1
           AND purpose='transport_authorization_tax' AND status='paid' LIMIT 1`,
        [transportRequestId],
      );
      if (paid.rowCount === 0) {
        await client.query("ROLLBACK");
        return { paid: false, reason: "no_transport_tax_order" };
      }
    }
    // Transactional outbox — enqueue in the SAME txn so issuance can't be stranded.
    await enqueueOutbox(
      {
        eventKey: `tmr:${transportRequestId}:permit_issue`,
        eventType: "transport_permit_issue",
        aggregateType: "transport_movement_request",
        aggregateId: transportRequestId,
        payload: { transportRequestId },
      },
      client,
    );
    await client.query("COMMIT");
    return { paid: true };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Outbox handler — issue the direct permit once tax is confirmed paid. */
export function registerTransportPermitIssueHandler(): void {
  registerOutboxHandler("transport_permit_issue", async (job) => {
    const payload = (job.payload ?? {}) as { transportRequestId?: string };
    const r = await issueDirectTransportPermit(String(payload.transportRequestId ?? ""));
    if (r.issued) return;
    // Retry transient prerequisites; terminal no-op on permanent reasons.
    if (["no_signer", "transport_tax_not_verified", "prerequisite_not_ready"].includes(String(r.reason))) {
      throw new Error(`direct transport permit not issuable yet (${r.reason})`);
    }
  });
}
