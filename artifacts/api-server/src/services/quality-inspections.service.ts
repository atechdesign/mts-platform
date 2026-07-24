import type { Pool, PoolClient } from "pg";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, pool } from "../db";
import {
  qualityInspectionRequestsTable,
  qualityInspectionRequestRevisionsTable,
  qualityInspectionAppointmentsTable,
  salesPlanReservationsTable,
  type QualityInspectionRequest,
  type QualityInspectionRequestRevision,
} from "../db/schema/quality-inspections";
import { appendWorkflowEvent, listWorkflowEvents } from "./workflow-events.service";
import { allocateDocumentNumber } from "./document-sequences.service";
import { computeContentHash } from "../lib/annual-plan-allocations";

type Queryable = Pick<Pool | PoolClient, "query">;

const AGG = "quality_inspection_request";
const EDITABLE = new Set(["draft", "changes_requested"]);
const PRE_INSPECTION = new Set(["draft", "pending_review", "changes_requested", "waiting_inspection"]);

export class QIRNotFoundError extends Error {
  code = "NOT_FOUND";
  status = 404;
  constructor() {
    super("Quality inspection request not found");
  }
}
export class QIRForbiddenError extends Error {
  code = "FORBIDDEN";
  status = 403;
  constructor(m = "Company users only") {
    super(m);
  }
}
export class QIRConflictError extends Error {
  code = "CONFLICT";
  status = 409;
  constructor(m: string) {
    super(m);
  }
}
export class QIRStaleVersionError extends Error {
  code = "STALE_VERSION";
  status = 409;
  constructor() {
    super("The request changed since you loaded it. Refresh and retry.");
  }
}
export class QIRValidationError extends Error {
  code: string;
  status = 422;
  constructor(code: string, m: string) {
    super(m);
    this.code = code;
  }
}

export interface Actor {
  id?: number | null;
  role: string;
  companyId?: number | null;
}

export interface CreateRequestInput {
  certificateId: string;
  allocationId: string;
  salesPlanId: number;
  requestedQuantity: string | number;
  route?: string;
  transportMode?: string;
  vehicleType?: string;
  checkpointId?: string;
  destinationCountry?: string;
  buyer?: string;
  mineHeadPrice?: string | number;
  priceCurrency?: string;
}

export interface RequestDetail {
  request: QualityInspectionRequest;
  revisions: QualityInspectionRequestRevision[];
  reservation: { id: string; salesPlanId: number; quantity: string; status: string } | null;
  appointment: {
    id: string;
    scheduledStart: string | null;
    location: string | null;
    assignedOfficerUserId: number | null;
    status: string;
  } | null;
  events: Awaited<ReturnType<typeof listWorkflowEvents>>;
}

export interface QualityInspectionExecutionRow {
  id: string;
  companyId: number;
  concessionProjectId: number | null;
  lotNumber: string | null;
  mineralNormalized: string | null;
  unit: string | null;
  requestedQuantity: string | null;
  route: string | null;
  transportMode: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  lockVersion: number;
  currentRevisionNo: number;
  submittedAt: string | null;
  createdAt: string;
  appointment: {
    id: string;
    scheduledStart: string | null;
    location: string | null;
    assignedOfficerUserId: number | null;
    status: string;
  };
  inspection: {
    id: string;
    templateVersion: number | null;
    overallOutcome: string;
    completedAt: string | null;
    draftItemCount: number;
  } | null;
}

/**
 * Create a company-owned draft. The server RESOLVES all lineage from strong IDs
 * (certificate → application/concession, allocation → mineral/unit/period/quota,
 * approved sales plan) and never trusts client labels. A draft does NOT reserve
 * quantity.
 */
export async function createRequest(actor: Actor, input: CreateRequestInput): Promise<RequestDetail> {
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const lineage = await resolveLineage(client, companyId, input);

    const ins = await client.query(
      `INSERT INTO quality_inspection_requests
         (annual_plan_application_id, certificate_id, allocation_id, quota_plan_id, sales_plan_id,
          company_id, concession_project_id, period_id, requested_quantity, unit, mineral_normalized,
          route, transport_mode, vehicle_type, checkpoint_id, destination_country, buyer,
          mine_head_price, price_currency, request_status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'draft',$20)
       RETURNING id`,
      [
        lineage.applicationId,
        input.certificateId,
        input.allocationId,
        lineage.quotaPlanId,
        input.salesPlanId,
        companyId,
        lineage.concessionProjectId,
        lineage.periodId,
        String(input.requestedQuantity),
        lineage.unit,
        lineage.mineralNormalized,
        input.route ?? null,
        input.transportMode ?? null,
        input.vehicleType ?? null,
        input.checkpointId ?? null,
        input.destinationCountry ?? null,
        input.buyer ?? null,
        input.mineHeadPrice != null ? String(input.mineHeadPrice) : null,
        input.priceCurrency ?? "LAK",
        actorLabel(actor),
      ],
    );
    const requestId = ins.rows[0].id as string;
    await appendWorkflowEvent(
      { aggregateType: AGG, aggregateId: requestId, eventType: "created", toStatus: "draft", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role },
      client,
    );
    await client.query("COMMIT");
    return getRequestDetail(actor, requestId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Submit a draft/changes_requested request. Under a quota_sales (sales plan) row
 * lock, computes available = plan total − active held reservations and refuses
 * to over-reserve; then snapshots an immutable revision, HELDs the reservation,
 * assigns a lot number and moves to pending_review — atomically.
 */
export async function submitRequest(actor: Actor, id: string, expectedVersion?: number): Promise<RequestDetail> {
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = await lockOwnRequest(client, id, companyId);
    if (!EDITABLE.has(req.request_status)) {
      throw new QIRConflictError(`Cannot submit from status '${req.request_status}'`);
    }
    assertVersion(req, expectedVersion);

    const requested = Number(req.requested_quantity ?? 0);
    if (!(requested > 0)) {
      throw new QIRValidationError("QI_INVALID_QUANTITY", "Requested quantity must be greater than zero");
    }

    // Reserve under the sales-plan row lock.
    const planRes = await client.query(`SELECT qty_total FROM quota_sales WHERE id=$1 FOR UPDATE`, [req.sales_plan_id]);
    const plan = planRes.rows[0];
    if (!plan) throw new QIRValidationError("QI_SALES_PLAN_INVALID", "Sales plan not found");
    const total = Number(plan.qty_total ?? 0);
    const heldRes = await client.query(
      `SELECT COALESCE(SUM(quantity),0) AS held FROM sales_plan_reservations
        WHERE sales_plan_id=$1 AND status='held' AND request_id <> $2`,
      [req.sales_plan_id, id],
    );
    const held = Number(heldRes.rows[0].held ?? 0);
    const available = total - held;
    if (requested > available) {
      throw new QIRValidationError(
        "QI_INSUFFICIENT_SALES_PLAN",
        `Requested ${requested} exceeds available sales-plan balance ${available}`,
      );
    }

    const revisionNo = (req.current_revision_no ?? 0) + 1;
    const snapshot = buildSnapshot(req);
    const contentHash = computeContentHash(snapshot);
    await client.query(
      `INSERT INTO quality_inspection_request_revisions
         (request_id, revision_no, snapshot, content_hash, submitted_by_user_id)
       VALUES ($1,$2,$3::jsonb,$4,$5)`,
      [id, revisionNo, JSON.stringify(snapshot), contentHash, actor.id ?? null],
    );

    // Hold (or top-up) the reservation for this request.
    await client.query(
      `INSERT INTO sales_plan_reservations (request_id, sales_plan_id, quantity, status)
       VALUES ($1,$2,$3,'held')
       ON CONFLICT (request_id) DO UPDATE SET quantity=EXCLUDED.quantity, status='held', released_at=null, updated_at=now()`,
      [id, req.sales_plan_id, String(requested)],
    );

    const lotNumber = req.lot_number ?? `QI-${new Date().getFullYear()}-${String(await allocateDocumentNumber("quality_inspection_lot", new Date().getFullYear(), client)).padStart(5, "0")}`;
    await client.query(
      `UPDATE quality_inspection_requests
          SET request_status='pending_review', current_revision_no=$2, lot_number=$3,
              submitted_at=now(), submitted_by_user_id=$4, lock_version=lock_version+1, updated_at=now(), updated_by=$5
        WHERE id=$1`,
      [id, revisionNo, lotNumber, actor.id ?? null, actorLabel(actor)],
    );
    await appendWorkflowEvent(
      { aggregateType: AGG, aggregateId: id, eventType: "submitted", fromStatus: req.request_status, toStatus: "pending_review", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, metadata: { revisionNo, reservedQuantity: requested } },
      client,
    );
    await client.query("COMMIT");
    return getRequestDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Cancel before inspection starts; releases the held reservation. */
export async function cancelRequest(actor: Actor, id: string, reason: string, expectedVersion?: number): Promise<RequestDetail> {
  const companyId = requireCompany(actor);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = await lockOwnRequest(client, id, companyId);
    if (!PRE_INSPECTION.has(req.request_status) || req.started_at) {
      throw new QIRConflictError(`Cannot cancel from status '${req.request_status}'`);
    }
    assertVersion(req, expectedVersion);
    await client.query(
      `UPDATE quality_inspection_requests SET request_status='cancelled', cancelled_at=now(), decision_reason=$2, lock_version=lock_version+1, updated_at=now(), updated_by=$3 WHERE id=$1`,
      [id, reason, actorLabel(actor)],
    );
    await client.query(
      `UPDATE sales_plan_reservations SET status='released', released_at=now(), updated_at=now() WHERE request_id=$1 AND status='held'`,
      [id],
    );
    await appendWorkflowEvent(
      { aggregateType: AGG, aggregateId: id, eventType: "cancelled", fromStatus: req.request_status, toStatus: "cancelled", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, comment: reason },
      client,
    );
    await client.query("COMMIT");
    return getRequestDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ── Queries ──────────────────────────────────────────────────────────────────

export async function getRequestDetail(actor: Actor, id: string): Promise<RequestDetail> {
  const rows = await db.select().from(qualityInspectionRequestsTable).where(eq(qualityInspectionRequestsTable.id, id)).limit(1);
  const request = rows[0];
  if (!request || request.deletedAt) throw new QIRNotFoundError();
  if (actor.companyId != null && request.companyId !== actor.companyId) throw new QIRNotFoundError();

  const [revisions, reservationRows, appointmentRows, events] = await Promise.all([
    db.select().from(qualityInspectionRequestRevisionsTable).where(eq(qualityInspectionRequestRevisionsTable.requestId, id)).orderBy(desc(qualityInspectionRequestRevisionsTable.revisionNo)),
    db.select().from(salesPlanReservationsTable).where(eq(salesPlanReservationsTable.requestId, id)).limit(1),
    db.select().from(qualityInspectionAppointmentsTable).where(eq(qualityInspectionAppointmentsTable.requestId, id)).orderBy(desc(qualityInspectionAppointmentsTable.createdAt)).limit(1),
    listWorkflowEvents(AGG, id),
  ]);
  const r = reservationRows[0];
  const appt = appointmentRows[0];
  return {
    request,
    revisions,
    reservation: r ? { id: r.id, salesPlanId: r.salesPlanId, quantity: r.quantity, status: r.status } : null,
    appointment: appt
      ? { id: appt.id, scheduledStart: appt.scheduledStart, location: appt.location, assignedOfficerUserId: appt.assignedOfficerUserId, status: appt.status }
      : null,
    events,
  };
}

// ── DGM review + appointment transitions ─────────────────────────────────────

export interface ReviewRequestInput {
  expectedVersion: number;
  decision: "accept" | "reject" | "request_changes";
  reason?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  location?: string;
  lab?: string;
  assignedOfficerUserId?: number;
  fieldPaths?: Array<{ path: string; message: string }>;
}

/**
 * DGM review. accept requires a timezone-aware slot + location + assignee and
 * creates a confirmed appointment (request → waiting_inspection). reject
 * releases the reservation (terminal). request_changes keeps the reservation and
 * records structured fieldPaths. Caller (route) enforces quality_inspection.review.
 */
export async function reviewRequest(actor: Actor, id: string, body: ReviewRequestInput): Promise<RequestDetail> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (await client.query(`SELECT * FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [id])).rows[0];
    if (!req) throw new QIRNotFoundError();
    if (req.request_status !== "pending_review") throw new QIRConflictError(`Cannot review from status '${req.request_status}'`);
    assertVersion(req, body.expectedVersion);

    if (body.decision === "accept") {
      if (!body.scheduledStart || !body.location || !body.assignedOfficerUserId) {
        throw new QIRValidationError("QI_SCHEDULE_REQUIRED", "accept requires scheduledStart, location and an assigned officer");
      }
      await client.query(
        `INSERT INTO quality_inspection_appointments
           (request_id, scheduled_start, scheduled_end, location, lab, assigned_officer_user_id, status, created_by)
         VALUES ($1,$2::timestamptz,$3::timestamptz,$4,$5,$6,'confirmed',$7)`,
        [id, body.scheduledStart, body.scheduledEnd ?? null, body.location, body.lab ?? null, body.assignedOfficerUserId, actorLabel(actor)],
      );
      await client.query(
        `UPDATE quality_inspection_requests
            SET request_status='waiting_inspection', reviewed_at=now(), reviewed_by_user_id=$2,
                lock_version=lock_version+1, updated_at=now(), updated_by=$3
          WHERE id=$1`,
        [id, actor.id ?? null, actorLabel(actor)],
      );
      await appendWorkflowEvent(
        { aggregateType: AGG, aggregateId: id, eventType: "review_accept", fromStatus: "pending_review", toStatus: "waiting_inspection", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, metadata: { assignedOfficerUserId: body.assignedOfficerUserId, scheduledStart: body.scheduledStart } },
        client,
      );
    } else if (body.decision === "reject") {
      if (!body.reason) throw new QIRValidationError("QI_REASON_REQUIRED", "reason is required for reject");
      await client.query(
        `UPDATE quality_inspection_requests SET request_status='rejected', reviewed_at=now(), reviewed_by_user_id=$2, decision_reason=$3, lock_version=lock_version+1, updated_at=now(), updated_by=$4 WHERE id=$1`,
        [id, actor.id ?? null, body.reason, actorLabel(actor)],
      );
      await client.query(`UPDATE sales_plan_reservations SET status='released', released_at=now(), updated_at=now() WHERE request_id=$1 AND status='held'`, [id]);
      await appendWorkflowEvent(
        { aggregateType: AGG, aggregateId: id, eventType: "review_reject", fromStatus: "pending_review", toStatus: "rejected", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, comment: body.reason },
        client,
      );
    } else {
      if (!body.reason) throw new QIRValidationError("QI_REASON_REQUIRED", "reason is required for request_changes");
      await client.query(
        `UPDATE quality_inspection_requests SET request_status='changes_requested', reviewed_at=now(), reviewed_by_user_id=$2, decision_reason=$3, lock_version=lock_version+1, updated_at=now(), updated_by=$4 WHERE id=$1`,
        [id, actor.id ?? null, body.reason, actorLabel(actor)],
      );
      // Reservation is retained through changes_requested.
      await appendWorkflowEvent(
        { aggregateType: AGG, aggregateId: id, eventType: "review_request_changes", fromStatus: "pending_review", toStatus: "changes_requested", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, comment: body.reason, metadata: { fieldPaths: body.fieldPaths ?? [] } },
        client,
      );
    }
    await client.query("COMMIT");
    return getRequestDetail(actor, id);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Mark a confirmed appointment as no-show (only after the scheduled window). The
 * request stays waiting for a DGM resolution and the reservation is retained for
 * the grace period — a no-show never silently changes quantity/lineage.
 */
export async function markNoShow(actor: Actor, requestId: string, appointmentId: string): Promise<RequestDetail> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const appt = (
      await client.query(
        `SELECT a.* FROM quality_inspection_appointments a
          WHERE a.id=$1 AND a.request_id=$2 FOR UPDATE`,
        [appointmentId, requestId],
      )
    ).rows[0];
    if (!appt) throw new QIRNotFoundError();
    // A no-show only makes sense before the officer has started; once the request
    // has left waiting_inspection (started/completed, possibly via a void→reopen),
    // marking the reused confirmed appointment no_show would strand re-inspection.
    const reqRow = (
      await client.query(`SELECT request_status FROM quality_inspection_requests WHERE id=$1 FOR UPDATE`, [requestId])
    ).rows[0];
    if (!reqRow) throw new QIRNotFoundError();
    if (reqRow.request_status !== "waiting_inspection") {
      throw new QIRConflictError("Cannot mark no-show: the inspection has already started or completed");
    }
    if (appt.status !== "confirmed") throw new QIRConflictError(`Cannot mark no-show from '${appt.status}'`);
    if (appt.scheduled_start && new Date(appt.scheduled_start) > new Date()) {
      throw new QIRConflictError("Cannot mark no-show before the scheduled window");
    }
    await client.query(`UPDATE quality_inspection_appointments SET status='no_show', updated_at=now() WHERE id=$1`, [appointmentId]);
    await appendWorkflowEvent(
      { aggregateType: AGG, aggregateId: requestId, eventType: "appointment_no_show", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, metadata: { appointmentId } },
      client,
    );
    await client.query("COMMIT");
    return getRequestDetail(actor, requestId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function listMyRequests(actor: Actor, page = 1, pageSize = 20) {
  const companyId = requireCompany(actor);
  return listRequests(
    and(eq(qualityInspectionRequestsTable.companyId, companyId), sql`${qualityInspectionRequestsTable.deletedAt} IS NULL`),
    page,
    pageSize,
  );
}

export async function listInbox(_actor: Actor, page = 1, pageSize = 20) {
  return listRequests(
    and(eq(qualityInspectionRequestsTable.requestStatus, "pending_review"), sql`${qualityInspectionRequestsTable.deletedAt} IS NULL`),
    page,
    pageSize,
  );
}

export async function listExecutionInbox(actor: Actor, page = 1, pageSize = 20) {
  if (actor.id == null) throw new QIRForbiddenError("Only an assigned inspection officer may view this inbox");
  const size = Math.min(Math.max(1, pageSize), 100);
  const p = Math.max(1, page);
  const offset = (p - 1) * size;
  const params = [actor.id, size, offset];

  const rows = await pool.query(
    `SELECT
        r.id,
        r.company_id AS "companyId",
        r.concession_project_id AS "concessionProjectId",
        r.lot_number AS "lotNumber",
        r.mineral_normalized AS "mineralNormalized",
        r.unit,
        r.requested_quantity AS "requestedQuantity",
        r.route,
        r.transport_mode AS "transportMode",
        r.destination_country AS "destinationCountry",
        r.buyer,
        r.request_status AS "requestStatus",
        r.result_outcome AS "resultOutcome",
        r.issuance_status AS "issuanceStatus",
        r.lock_version AS "lockVersion",
        r.current_revision_no AS "currentRevisionNo",
        r.submitted_at AS "submittedAt",
        r.created_at AS "createdAt",
        a.id AS "appointmentId",
        a.scheduled_start AS "scheduledStart",
        a.location AS "appointmentLocation",
        a.assigned_officer_user_id AS "assignedOfficerUserId",
        a.status AS "appointmentStatus",
        i.id AS "inspectionId",
        i.template_version AS "templateVersion",
        i.overall_outcome AS "overallOutcome",
        i.completed_at AS "completedAt",
        COUNT(qii.item_key)::int AS "draftItemCount"
       FROM quality_inspection_requests r
       JOIN LATERAL (
         SELECT id, scheduled_start, location, assigned_officer_user_id, status, created_at
           FROM quality_inspection_appointments
          WHERE request_id=r.id AND status='confirmed'
          ORDER BY created_at DESC
          LIMIT 1
       ) a ON true
       LEFT JOIN quality_inspections i ON i.request_id=r.id AND i.voided=false
       LEFT JOIN quality_inspection_items qii ON qii.inspection_id=i.id
      WHERE r.deleted_at IS NULL
        AND r.request_status IN ('waiting_inspection','inspection_in_progress')
        AND a.assigned_officer_user_id=$1
      GROUP BY r.id, a.id, a.scheduled_start, a.location, a.assigned_officer_user_id, a.status,
               i.id, i.template_version, i.overall_outcome, i.completed_at
      ORDER BY COALESCE(a.scheduled_start, r.created_at) ASC
      LIMIT $2 OFFSET $3`,
    params,
  );
  const countRows = await pool.query(
    `SELECT count(*)::int AS n
       FROM quality_inspection_requests r
       JOIN LATERAL (
         SELECT assigned_officer_user_id
           FROM quality_inspection_appointments
          WHERE request_id=r.id AND status='confirmed'
          ORDER BY created_at DESC
          LIMIT 1
       ) a ON true
      WHERE r.deleted_at IS NULL
        AND r.request_status IN ('waiting_inspection','inspection_in_progress')
        AND a.assigned_officer_user_id=$1`,
    [actor.id],
  );
  const total = Number(countRows.rows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / size));
  return {
    data: rows.rows.map(mapExecutionRow),
    pagination: { page: p, pageSize: size, total, totalPages, hasMore: p < totalPages },
  };
}

// ── Internals ────────────────────────────────────────────────────────────────

async function resolveLineage(
  client: Queryable,
  companyId: number,
  input: CreateRequestInput,
): Promise<{ applicationId: string; concessionProjectId: number | null; quotaPlanId: number | null; mineralNormalized: string | null; unit: string | null; periodId: string | null }> {
  const cert = (
    await client.query(
      `SELECT c.status AS cert_status, a.id AS app_id, a.company_id, a.concession_project_id
         FROM annual_plan_certificates c JOIN annual_plan_applications a ON a.id = c.application_id
        WHERE c.id=$1`,
      [input.certificateId],
    )
  ).rows[0];
  if (!cert || cert.company_id !== companyId) {
    throw new QIRValidationError("QI_CERTIFICATE_INVALID", "Certificate not found or not owned by your company");
  }
  if (cert.cert_status !== "issued") {
    throw new QIRValidationError("QI_CERTIFICATE_NOT_ISSUED", "Certificate is not issued/active");
  }
  const alloc = (
    await client.query(
      `SELECT mineral_normalized, unit, period_id, quota_plan_id FROM annual_plan_allocations WHERE id=$1 AND application_id=$2 AND active=true`,
      [input.allocationId, cert.app_id],
    )
  ).rows[0];
  if (!alloc) {
    throw new QIRValidationError("QI_ALLOCATION_INVALID", "Allocation not found for this certificate");
  }
  const plan = (
    await client.query(`SELECT company_id, approval_status, quota_plan_id FROM quota_sales WHERE id=$1`, [input.salesPlanId])
  ).rows[0];
  if (!plan || plan.company_id !== companyId || plan.approval_status !== "approved") {
    throw new QIRValidationError("QI_SALES_PLAN_INVALID", "Approved sales plan not found for your company");
  }
  if (alloc.quota_plan_id != null && Number(plan.quota_plan_id) !== Number(alloc.quota_plan_id)) {
    throw new QIRValidationError(
      "QI_SALES_PLAN_LINEAGE_MISMATCH",
      "Selected sales plan does not belong to the selected annual allocation",
    );
  }
  return {
    applicationId: cert.app_id,
    concessionProjectId: cert.concession_project_id,
    quotaPlanId: alloc.quota_plan_id,
    mineralNormalized: alloc.mineral_normalized,
    unit: alloc.unit,
    periodId: alloc.period_id,
  };
}

function buildSnapshot(req: Record<string, any>) {
  return {
    lineage: {
      applicationId: req.annual_plan_application_id,
      certificateId: req.certificate_id,
      allocationId: req.allocation_id,
      quotaPlanId: req.quota_plan_id,
      salesPlanId: req.sales_plan_id,
      mineral: req.mineral_normalized,
      unit: req.unit,
      periodId: req.period_id,
    },
    requestedQuantity: req.requested_quantity,
    operational: {
      route: req.route,
      transportMode: req.transport_mode,
      vehicleType: req.vehicle_type,
      checkpointId: req.checkpoint_id,
      destinationCountry: req.destination_country,
      buyer: req.buyer,
      mineHeadPrice: req.mine_head_price,
      priceCurrency: req.price_currency,
    },
  };
}

async function listRequests(where: ReturnType<typeof and>, page: number, pageSize: number) {
  const size = Math.min(Math.max(1, pageSize), 100);
  const p = Math.max(1, page);
  const [rows, countRows] = await Promise.all([
    db.select().from(qualityInspectionRequestsTable).where(where).orderBy(desc(qualityInspectionRequestsTable.createdAt)).limit(size).offset((p - 1) * size),
    db.select({ n: sql<number>`count(*)::int` }).from(qualityInspectionRequestsTable).where(where),
  ]);
  const total = countRows[0]?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / size));
  return { data: rows, pagination: { page: p, pageSize: size, total, totalPages, hasMore: p < totalPages } };
}

async function lockOwnRequest(client: Queryable, id: string, companyId: number): Promise<Record<string, any>> {
  const res = await client.query(`SELECT * FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [id]);
  const req = res.rows[0];
  if (!req || req.company_id !== companyId) throw new QIRNotFoundError();
  return req;
}

function requireCompany(actor: Actor): number {
  if (actor.companyId == null) throw new QIRForbiddenError();
  return actor.companyId;
}
function assertVersion(req: Record<string, any>, expectedVersion?: number): void {
  if (expectedVersion !== undefined && req.lock_version !== expectedVersion) throw new QIRStaleVersionError();
}
function actorLabel(actor: Actor): string {
  return actor.id != null ? `user:${actor.id}` : actor.role;
}

function mapExecutionRow(row: Record<string, any>): QualityInspectionExecutionRow {
  return {
    id: String(row.id),
    companyId: Number(row.companyId),
    concessionProjectId: row.concessionProjectId != null ? Number(row.concessionProjectId) : null,
    lotNumber: row.lotNumber ?? null,
    mineralNormalized: row.mineralNormalized ?? null,
    unit: row.unit ?? null,
    requestedQuantity: row.requestedQuantity != null ? String(row.requestedQuantity) : null,
    route: row.route ?? null,
    transportMode: row.transportMode ?? null,
    destinationCountry: row.destinationCountry ?? null,
    buyer: row.buyer ?? null,
    requestStatus: String(row.requestStatus),
    resultOutcome: String(row.resultOutcome),
    issuanceStatus: String(row.issuanceStatus),
    lockVersion: Number(row.lockVersion ?? 0),
    currentRevisionNo: Number(row.currentRevisionNo ?? 0),
    submittedAt: row.submittedAt ?? null,
    createdAt: String(row.createdAt),
    appointment: {
      id: String(row.appointmentId),
      scheduledStart: row.scheduledStart ?? null,
      location: row.appointmentLocation ?? null,
      assignedOfficerUserId: row.assignedOfficerUserId != null ? Number(row.assignedOfficerUserId) : null,
      status: String(row.appointmentStatus),
    },
    inspection: row.inspectionId
      ? {
          id: String(row.inspectionId),
          templateVersion: row.templateVersion != null ? Number(row.templateVersion) : null,
          overallOutcome: String(row.overallOutcome),
          completedAt: row.completedAt ?? null,
          draftItemCount: Number(row.draftItemCount ?? 0),
        }
      : null,
  };
}
