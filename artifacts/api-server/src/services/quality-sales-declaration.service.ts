import { createHash } from "node:crypto";
import { pool } from "../db";
import { registerOutboxHandler } from "../lib/workflow-outbox-worker";
import { appendWorkflowEvent } from "./workflow-events.service";
import { enqueueOutbox } from "./workflow-outbox.service";
import { allocateDocumentNumber } from "./document-sequences.service";

/**
 * System-issued Sales Declaration from a passed quality inspection (ADR 0006 E4,
 * Task 3.4). Runs as the `quality_sales_declaration` outbox handler: creates
 * exactly ONE approved sales_declarations row (source_type=quality_inspection)
 * with an official document number, marks the sales-plan reservation consumed,
 * and hands off to Flow 03 by enqueuing one `sd:<id>:calculation` job. Idempotent
 * — the unique `quality_inspection_request_id` and the outbox event keys prevent
 * duplicate SDs / calculations under retry.
 */

const AGG = "quality_inspection_request";

export interface IssueSdResult {
  salesDeclarationId: number;
  documentNumber: string;
  created: boolean;
}

export async function issueSalesDeclarationFromRequest(
  requestId: string,
  inspectionId?: string,
): Promise<IssueSdResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (
      await client.query(`SELECT * FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [requestId])
    ).rows[0];
    if (!req) throw new Error(`request ${requestId} not found`);
    if (req.result_outcome !== "passed") throw new Error(`request ${requestId} did not pass`);

    // Task 3.4 gate: issue ONLY when the result is passed AND the quality fee is
    // verified paid AND the technical result is signed (defense-in-depth behind
    // the signing handler that enqueues this job). Otherwise QUALITY_RESULT_NOT_ISSUABLE.
    const gate = (
      await client.query(
        `SELECT i.signature_status, p.status AS payment_status
           FROM quality_inspections i
           LEFT JOIN payment_orders p ON p.id = $2
          WHERE i.request_id = $1 AND i.voided = false`,
        [requestId, req.quality_payment_order_id ?? null],
      )
    ).rows[0];
    if (!gate || gate.signature_status !== "signed" || gate.payment_status !== "paid") {
      const err = new Error(
        `request ${requestId} is not issuable (paid=${gate?.payment_status}, signature=${gate?.signature_status})`,
      ) as Error & { code: string; status: number };
      err.code = "QUALITY_RESULT_NOT_ISSUABLE";
      err.status = 409;
      throw err;
    }

    // Idempotent: an SD already issued for this request.
    const existing = (
      await client.query(`SELECT id, shipment_id FROM sales_declarations WHERE quality_inspection_request_id=$1 LIMIT 1`, [requestId])
    ).rows[0];
    if (existing) {
      await client.query("COMMIT");
      return { salesDeclarationId: existing.id, documentNumber: existing.shipment_id ?? "", created: false };
    }

    const year = new Date().getFullYear();
    const counter = await allocateDocumentNumber("sales_declaration", year, client);
    const documentNumber = `SD-${year}-${String(counter).padStart(5, "0")}`;
    const buyerType = req.destination_country ? "export" : "domestic";
    const documentHash = createHash("sha256")
      .update(JSON.stringify({ documentNumber, requestId, mineral: req.mineral_normalized, quantity: String(req.requested_quantity), salesPlanId: req.sales_plan_id }))
      .digest("hex");

    const ins = await client.query(
      `INSERT INTO sales_declarations
         (company_id, mineral_type, volume, unit, buyer_type, buyer_name, price,
          transport_mode, destination_country, route_from, sale_date,
          approval_status, source_type, quality_inspection_request_id, quality_inspection_id,
          annual_certificate_id, annual_allocation_id, sales_plan_id, concession_project_id,
          lot_number, document_hash, shipment_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, now(),
               'approved','quality_inspection',$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING id`,
      [
        req.company_id,
        req.mineral_normalized,
        req.requested_quantity,
        req.unit,
        buyerType,
        req.buyer,
        req.mine_head_price,
        req.transport_mode,
        req.destination_country,
        req.route,
        requestId,
        inspectionId ?? null,
        req.certificate_id,
        req.allocation_id,
        req.sales_plan_id,
        req.concession_project_id,
        req.lot_number,
        documentHash,
        documentNumber,
      ],
    );
    const salesDeclarationId = ins.rows[0].id as number;

    // Consume the held reservation (summary counts the SD, not the reservation).
    await client.query(
      `UPDATE sales_plan_reservations SET status='consumed', consumed_at=now(), updated_at=now() WHERE request_id=$1 AND status='held'`,
      [requestId],
    );
    await client.query(
      `UPDATE quality_inspection_requests SET issuance_status='issued', updated_at=now() WHERE id=$1`,
      [requestId],
    );

    // Task 6.3 tail: if this quality request is a Flow 04 transport CHILD, backfill
    // its parent transport movement request with the issued SD and tag the shared
    // reservation as SD-consumed. Guarded by transport_movement_request_id — a pure
    // no-op for every standalone Flow 02 request, so it can't affect the legacy path.
    if (req.transport_movement_request_id) {
      await client.query(
        `UPDATE transport_movement_requests
            SET sales_declaration_id=$2, updated_at=now()
          WHERE id=$1 AND sales_declaration_id IS NULL`,
        [req.transport_movement_request_id, salesDeclarationId],
      );
      await client.query(
        `UPDATE sales_plan_reservations
            SET consumed_by_type='sales_declaration', consumed_document_id=$2, updated_at=now()
          WHERE request_id=$1 AND status='consumed'`,
        [requestId, String(salesDeclarationId)],
      );
      await appendWorkflowEvent(
        {
          aggregateType: "transport_movement_request",
          aggregateId: String(req.transport_movement_request_id),
          eventType: "quality_child_sd_issued",
          actorType: "system",
          metadata: { salesDeclarationId, childRequestId: requestId },
          idempotencyKey: `tmr:${req.transport_movement_request_id}:child_sd`,
        },
        client,
      );
    }

    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: requestId,
        eventType: "sales_declaration.issued",
        actorType: "system",
        metadata: { salesDeclarationId, documentNumber },
        idempotencyKey: `qi:${requestId}:sd_issued`,
      },
      client,
    );
    // Hand off to Flow 03: one calculation job per SD (ADR 0005 D1).
    await enqueueOutbox(
      {
        eventKey: `sd:${salesDeclarationId}:calculation`,
        eventType: "sales_declaration_calculation",
        aggregateType: "sales_declaration",
        aggregateId: String(salesDeclarationId),
        payload: { salesDeclarationId, requestId, source: "quality_inspection" },
      },
      client,
    );

    await client.query("COMMIT");
    return { salesDeclarationId, documentNumber, created: true };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Register the SD-issuance outbox handler (throws to retry on transient failure). */
export function registerQualitySalesDeclarationHandler(): void {
  registerOutboxHandler("quality_sales_declaration", async (job) => {
    const payload = job.payload as { requestId?: string; inspectionId?: string };
    if (!payload?.requestId) return;
    await issueSalesDeclarationFromRequest(String(payload.requestId), payload.inspectionId);
  });
}
