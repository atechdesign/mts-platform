import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";

/**
 * Flow 04 (Task 6.3) — conditional Quality child orchestration.
 *
 * When the government ACCEPTS a `quality_required` transport movement request,
 * this creates EXACTLY ONE quality inspection child bound to the parent
 * (`source_type='transport_scenario'`, `transport_movement_request_id=parent`)
 * and ATTACHES THE PARENT'S EXISTING RESERVATION — it never opens a second hold.
 * The child then flows through the normal Flow 02 inspection → result → SD path.
 *
 * Idempotent by construction: the parent's `child_quality_request_id` and the
 * partial-unique `transport_movement_request_id` on the child both guarantee a
 * replay returns the same child and the same single reservation.
 *
 * `direct_permit` requests get NO child, assay, signed result or SD — that path
 * is the transport-tax + shared E-Permit issuer (Task 6.4).
 *
 * Deferred (touches working Flow 02, follow-up slice): backfilling the parent's
 * SD/movement-case links when the child's signed-pass SD is issued, the
 * standalone-SD adoption path, and the signed-failed → quality_failed release.
 */

export type QualityChildResult =
  | { created: true; childRequestId: string }
  | { created: false; childRequestId?: string; reason: string };

const AGG = "transport_movement_request";

export async function ensureTransportQualityChild(
  transportRequestId: string,
): Promise<QualityChildResult> {
  if (!transportRequestId) return { created: false, reason: "request_id_required" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tmrRes = await client.query(
      `SELECT * FROM transport_movement_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
      [transportRequestId],
    );
    const tmr = tmrRes.rows[0];
    if (!tmr) {
      await client.query("ROLLBACK");
      return { created: false, reason: "request_not_found" };
    }
    // Only an accepted, quality-required request spawns a child.
    if (tmr.status !== "accepted") {
      await client.query("ROLLBACK");
      return { created: false, reason: "request_not_accepted" };
    }
    if (tmr.scenario_outcome !== "quality_required") {
      await client.query("ROLLBACK");
      return { created: false, reason: "not_quality_required" };
    }
    // Idempotent: already orchestrated.
    if (tmr.child_quality_request_id) {
      await client.query("ROLLBACK");
      return { created: false, childRequestId: tmr.child_quality_request_id, reason: "already_created" };
    }

    // Create the ONE child, copying the immutable movement facts from the parent.
    const childRes = await client.query(
      `INSERT INTO quality_inspection_requests
         (company_id, concession_project_id, quota_plan_id, certificate_id, allocation_id, sales_plan_id,
          requested_quantity, unit, mineral_normalized, route, transport_mode, checkpoint_id,
          destination_country, request_status, source_type, transport_movement_request_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'pending_review','transport_scenario',$14)
       RETURNING id`,
      [
        tmr.company_id,
        tmr.concession_project_id,
        tmr.quota_plan_id,
        tmr.annual_certificate_id,
        tmr.annual_allocation_id,
        tmr.sales_plan_id,
        tmr.quantity,
        tmr.unit,
        tmr.mineral,
        tmr.route,
        tmr.transport_mode,
        tmr.checkpoint_id,
        tmr.destination,
        transportRequestId,
      ],
    );
    const childId = childRes.rows[0].id as string;

    // Attach the parent's EXISTING held reservation to the child — re-point the
    // SAME row; never INSERT a second hold. (Downstream Flow 02 consume queries
    // by request_id, so it will consume this row on SD issuance.)
    const reAttach = await client.query(
      `UPDATE sales_plan_reservations
          SET request_id=$2, updated_at=now()
        WHERE transport_movement_request_id=$1 AND status='held'`,
      [transportRequestId, childId],
    );
    if (reAttach.rowCount === 0) {
      // An accepted quality-required request must still hold its capacity; if the
      // hold vanished, refuse rather than silently create an unbacked child.
      await client.query("ROLLBACK");
      return { created: false, reason: "parent_reservation_missing" };
    }

    await client.query(
      `UPDATE transport_movement_requests
          SET child_quality_request_id=$2, lock_version=lock_version+1, updated_at=now()
        WHERE id=$1`,
      [transportRequestId, childId],
    );

    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: transportRequestId,
        eventType: "quality_child_created",
        toStatus: "accepted",
        actorType: "system",
        metadata: { childRequestId: childId },
        idempotencyKey: `tmr:${transportRequestId}:quality`,
      },
      client,
    );

    await client.query("COMMIT");
    return { created: true, childRequestId: childId };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Outbox handler — enqueued by reviewRequest(accept) on quality_required. */
export function registerTransportQualityChildHandler(): void {
  registerOutboxHandler("transport_quality_child", async (job) => {
    const payload = (job.payload ?? {}) as { transportRequestId?: string };
    const result = await ensureTransportQualityChild(String(payload.transportRequestId ?? ""));
    if (result.created || result.reason === "already_created" || result.reason === "not_quality_required") {
      return; // done / benign no-op
    }
    // request_not_found / request_not_accepted / parent_reservation_missing —
    // transient during races; let the worker retry with backoff.
    throw new Error(`transport quality child not creatable yet (${result.reason})`);
  });
}
