import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";

/**
 * Flow 04 (Task 6.4) — direct-permit path (Scenario 1). When the government
 * ACCEPTS a `direct_permit` transport request, this creates ONE direct-source
 * movement case (no Sales Declaration, no quality/calc) held at legal
 * `awaiting_transport_authorization`. The E-Permit is only issued later, after the
 * transport authorization tax is verified paid (6.4 slice 2 — the shared issuer).
 *
 * Idempotent: the parent's `movement_case_id` and the partial-unique
 * `movement_cases.transport_movement_request_id` both guarantee one case per request.
 */

const AGG = "transport_movement_request";

export type DirectCaseResult =
  | { created: true; movementCaseId: string }
  | { created: false; movementCaseId?: string; reason: string };

export async function ensureDirectMovementCase(transportRequestId: string): Promise<DirectCaseResult> {
  if (!transportRequestId) return { created: false, reason: "request_id_required" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tmr = (
      await client.query(`SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [transportRequestId])
    ).rows[0];
    if (!tmr) {
      await client.query("ROLLBACK");
      return { created: false, reason: "request_not_found" };
    }
    if (tmr.status !== "accepted") {
      await client.query("ROLLBACK");
      return { created: false, reason: "request_not_accepted" };
    }
    if (tmr.scenario_outcome !== "direct_permit") {
      await client.query("ROLLBACK");
      return { created: false, reason: "not_direct_permit" };
    }
    if (tmr.movement_case_id) {
      await client.query("ROLLBACK");
      return { created: false, movementCaseId: tmr.movement_case_id, reason: "already_created" };
    }

    const ins = await client.query(
      `INSERT INTO movement_cases
         (source_type, transport_movement_request_id, company_id, concession_project_id,
          quota_plan_id, sales_plan_id, legal_status, fiscal_status, physical_status)
       VALUES ('direct_transport', $1, $2, $3, $4, $5, 'awaiting_transport_authorization', 'not_assessed', 'planned')
       ON CONFLICT (transport_movement_request_id) WHERE transport_movement_request_id IS NOT NULL DO NOTHING
       RETURNING id`,
      [transportRequestId, tmr.company_id, tmr.concession_project_id, tmr.quota_plan_id, tmr.sales_plan_id],
    );
    if (!ins.rows[0]) {
      // Raced — adopt the case the other writer created.
      const existing = (
        await client.query(`SELECT id FROM movement_cases WHERE transport_movement_request_id=$1`, [transportRequestId])
      ).rows[0];
      await client.query(
        `UPDATE transport_movement_requests SET movement_case_id=$2, adopted_case_id=$2, updated_at=now() WHERE id=$1 AND movement_case_id IS NULL`,
        [transportRequestId, existing?.id ?? null],
      );
      await client.query("COMMIT");
      return { created: false, movementCaseId: existing?.id, reason: "already_created" };
    }
    const caseId = String(ins.rows[0].id);
    await client.query(
      `UPDATE transport_movement_requests SET movement_case_id=$2, adopted_case_id=$2, updated_at=now() WHERE id=$1`,
      [transportRequestId, caseId],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: transportRequestId,
        eventType: "direct_case_created",
        toStatus: "awaiting_transport_authorization",
        actorType: "system",
        metadata: { movementCaseId: caseId },
        idempotencyKey: `tmr:${transportRequestId}:direct_case`,
      },
      client,
    );
    await client.query("COMMIT");
    return { created: true, movementCaseId: caseId };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Outbox handler — enqueued by reviewRequest(accept) on a direct_permit request. */
export function registerTransportDirectPermitHandler(): void {
  registerOutboxHandler("transport_direct_permit", async (job) => {
    const payload = (job.payload ?? {}) as { transportRequestId?: string };
    const result = await ensureDirectMovementCase(String(payload.transportRequestId ?? ""));
    if (result.created || result.reason === "already_created" || result.reason === "not_direct_permit") return;
    // request_not_found / request_not_accepted — transient during races; retry.
    throw new Error(`transport direct case not creatable yet (${result.reason})`);
  });
}
