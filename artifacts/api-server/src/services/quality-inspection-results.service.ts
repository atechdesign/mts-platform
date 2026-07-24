import type { PoolClient } from "pg";
import { pool } from "../db";
import { appendWorkflowEvent } from "./workflow-events.service";
import {
  evaluateLeaseGuard,
  leaseCoordsPresent,
  leaseErrorFor,
  resolveIdempotentComplete,
  type LeaseClaim,
} from "../lib/quality-inspection-session";
import {
  deriveInspectionOutcome,
  findMissingRequired,
  findMissingMeasurementGroups,
  normalizeTemplateItems,
  normalizeMeasurementGroups,
  canVoidInspection,
  type ChecklistAnswer,
} from "../lib/quality-inspection-outcome";
import {
  QIRNotFoundError,
  QIRConflictError,
  QIRForbiddenError,
  QIRValidationError,
  QIRStaleVersionError,
  type Actor,
} from "./quality-inspections.service";
import { computeSalesPlanCapacity } from "./sales-plan-capacity.service";

/**
 * Quality inspection execution (Task 3.3). start → result-draft → complete, with
 * the outcome derived STRICTLY on the server: a blocking item that fails → failed
 * (release reservation, no Sales Declaration); all blocking rules pass → passed
 * (issuance pending + one SD outbox job). Completed results are immutable.
 */

const AGG = "quality_inspection_request";
const SESSION_TTL_MS = Number(process.env.QI_SESSION_TTL_MS ?? 12 * 60 * 60 * 1000);

/**
 * Enforce the offline session lease on a write path (Task 3.3-tail). No-op when
 * the client sends no lease coordinates (legacy/online path). Relies on
 * uniq_qis_active_request to guarantee a single open session per request; still
 * takes FOR UPDATE so two concurrent offline writers serialise on it. Throws a
 * coded 409 (QI_SESSION_EXPIRED → re-lease, QI_SESSION_STALE → re-sync).
 */
async function enforceLease(client: PoolClient, requestId: string, claim: LeaseClaim): Promise<void> {
  if (!leaseCoordsPresent(claim)) return;
  const sess = (
    await client.query(
      `SELECT id, assignee_user_id, inspection_id, base_server_version, expires_at, closed_at
         FROM quality_inspection_sessions WHERE request_id=$1 AND closed_at IS NULL FOR UPDATE`,
      [requestId],
    )
  ).rows[0] ?? null;
  const decision = evaluateLeaseGuard(
    sess
      ? {
          id: sess.id,
          assigneeUserId: sess.assignee_user_id,
          inspectionId: sess.inspection_id,
          baseServerVersion: sess.base_server_version,
          expiresAt: sess.expires_at,
          closedAt: sess.closed_at,
        }
      : null,
    claim,
    new Date(),
  );
  if (!decision.ok) throw leaseErrorFor(decision);
}

export interface InspectionView {
  requestId: string;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  inspection: {
    id: string;
    templateVersion: number | null;
    overallOutcome: string;
    completedAt: string | null;
    measurementGroups: unknown;
  } | null;
  template: { id: string; version: number | null; items: unknown } | null;
  items: Array<{ key: string; result: string | null; value: unknown }>;
  // The live open lease, echoed so a reconnecting offline client can re-sync its
  // coordinates (null once the inspection is completed/voided and closed).
  session: { id: string; baseServerVersion: number | null; expiresAt: string | null } | null;
}

async function getActivePublishedTemplate(
  runner: Pick<typeof pool, "query">,
  mineralScope: string | null,
): Promise<{ id: string; version: number; items: unknown } | null> {
  const res = await runner.query(
    `SELECT id, version, items FROM quality_inspection_templates
      WHERE status='published' AND (mineral_scope=$1 OR mineral_scope IS NULL)
      ORDER BY (mineral_scope=$1) DESC, version DESC LIMIT 1`,
    [mineralScope],
  );
  return res.rows[0] ?? null;
}

/**
 * Start the inspection. Requires a waiting_inspection request with a confirmed
 * appointment, the caller to be the assigned officer, an active published
 * template, and no existing active inspection. Creates the inspection + session
 * lease and moves the request to inspection_in_progress.
 */
export async function startInspection(actor: Actor, requestId: string): Promise<InspectionView> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (await client.query(`SELECT * FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [requestId])).rows[0];
    if (!req) throw new QIRNotFoundError();
    if (req.request_status !== "waiting_inspection") throw new QIRConflictError(`Cannot start from status '${req.request_status}'`);

    const appt = (await client.query(`SELECT * FROM quality_inspection_appointments WHERE request_id=$1 AND status='confirmed' ORDER BY created_at DESC LIMIT 1`, [requestId])).rows[0];
    if (!appt) throw new QIRConflictError("No confirmed appointment for this request");
    if (actor.id == null || actor.id !== appt.assigned_officer_user_id) {
      throw new QIRForbiddenError("Only the assigned officer may start this inspection");
    }

    const template = await getActivePublishedTemplate(client, req.mineral_normalized ?? null);
    if (!template) throw new QIRValidationError("QI_NO_ACTIVE_TEMPLATE", "No active published inspection template");

    // Lineage: if this request had a prior voided inspection, link the new one to it.
    const priorVoided = (
      await client.query(
        `SELECT id FROM quality_inspections WHERE request_id=$1 AND voided=true ORDER BY voided_at DESC NULLS LAST, started_at DESC LIMIT 1`,
        [requestId],
      )
    ).rows[0];

    let inspectionId: string;
    try {
      inspectionId = (
        await client.query(
          `INSERT INTO quality_inspections (request_id, template_id, template_version, inspector_user_id, overall_outcome, started_at, supersedes_inspection_id)
           VALUES ($1,$2,$3,$4,'pending',now(),$5) RETURNING id`,
          [requestId, template.id, template.version, actor.id, priorVoided?.id ?? null],
        )
      ).rows[0].id;
    } catch (err) {
      if ((err as { code?: string }).code === "23505") throw new QIRConflictError("An active inspection already exists for this request");
      throw err;
    }
    await client.query(
      `INSERT INTO quality_inspection_sessions (request_id, inspection_id, assignee_user_id, template_version, base_server_version, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6::timestamptz)`,
      [requestId, inspectionId, actor.id, template.version, req.lock_version, new Date(Date.now() + SESSION_TTL_MS).toISOString()],
    );
    await client.query(
      `UPDATE quality_inspection_requests SET request_status='inspection_in_progress', started_at=now(), lock_version=lock_version+1, updated_at=now() WHERE id=$1`,
      [requestId],
    );
    await appendWorkflowEvent(
      { aggregateType: AGG, aggregateId: requestId, eventType: "inspection_started", fromStatus: "waiting_inspection", toStatus: "inspection_in_progress", actorType: "user", actorUserId: actor.id, actorRole: actor.role, metadata: { inspectionId, templateVersion: template.version } },
      client,
    );
    await client.query("COMMIT");
    return getResult(actor, requestId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export interface ResultDraftItem {
  key: string;
  result?: "pass" | "fail" | "na";
  value?: unknown;
  // Client-stamped edit time (offline replay) — an older stamp is ignored so an
  // out-of-order replay can't overwrite a newer answer. Absent → today's overwrite.
  clientUpdatedAt?: string | null;
}

/** Optional offline-lease coordinates a reconnecting client presents on writes. */
export interface LeaseInput {
  sessionId?: string | null;
  baseServerVersion?: number | null;
  inspectionId?: string | null;
}

function toIsoOrNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (s === "") return null;
  // Accept ISO strings AND epoch (a JS `Date.now()` millis number or numeric
  // string) — else an all-digit stamp parses to Invalid Date and silently
  // disables the ordering guard. All-digit: >=1e12 → ms, otherwise seconds.
  const d = /^\d+$/.test(s) ? new Date(Number(s) < 1e12 ? Number(s) * 1000 : Number(s)) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Save/replace answers for the active inspection (last-writer-by-intent per key). */
export async function saveResultDraft(
  actor: Actor,
  requestId: string,
  items: ResultDraftItem[],
  measurementGroups?: unknown,
  lease?: LeaseInput,
  measurementGroupsClientUpdatedAt?: string | null,
): Promise<InspectionView> {
  // Validate the assay groups (quality/size/concentration) before the tx.
  const normalizedGroups = normalizeMeasurementGroups(measurementGroups);
  const groupsClientTs = toIsoOrNull(measurementGroupsClientUpdatedAt);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Lock the request FIRST so every write path (start/complete/void/draft) shares
    // one lock hierarchy (request → session → inspection) — prevents an AB-BA
    // deadlock with a concurrent void (which may fire during inspection_in_progress).
    const req = (await client.query(`SELECT id FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [requestId])).rows[0];
    if (!req) throw new QIRNotFoundError();
    // Offline lease guard (no-op for the online path that sends no coordinates).
    await enforceLease(client, requestId, {
      actorId: actor.id ?? null,
      sessionId: lease?.sessionId ?? null,
      baseServerVersion: lease?.baseServerVersion ?? null,
      inspectionId: lease?.inspectionId ?? null,
    });
    const insp = (await client.query(`SELECT id, inspector_user_id FROM quality_inspections WHERE request_id=$1 AND voided=false`, [requestId])).rows[0];
    if (!insp) throw new QIRConflictError("No active inspection to save results for");
    if (actor.id == null || actor.id !== insp.inspector_user_id) {
      throw new QIRForbiddenError("Only the assigned officer may save inspection results");
    }
    for (const it of items ?? []) {
      if (!it.key) continue;
      // Timestamp-guarded UPSERT: an incoming edit strictly OLDER than the stored
      // one is ignored (the WHERE fails → no-op); NULL on either side keeps the
      // prior overwrite semantics. Mirrors shouldApplyDraftItem().
      await client.query(
        `INSERT INTO quality_inspection_items (inspection_id, item_key, result, value, client_updated_at)
           VALUES ($1,$2,$3,$4::jsonb,$5::timestamptz)
         ON CONFLICT (inspection_id, item_key) DO UPDATE
           SET result = EXCLUDED.result,
               value = EXCLUDED.value,
               client_updated_at = EXCLUDED.client_updated_at
           WHERE EXCLUDED.client_updated_at IS NULL
              OR quality_inspection_items.client_updated_at IS NULL
              OR EXCLUDED.client_updated_at >= quality_inspection_items.client_updated_at`,
        [insp.id, it.key, it.result ?? null, it.value != null ? JSON.stringify(it.value) : null, toIsoOrNull(it.clientUpdatedAt)],
      );
    }
    // Merge measurement groups (only when provided; a group can be updated in isolation).
    // Timestamp-guarded like items: a batch stamped strictly OLDER than the last
    // merge is ignored (WHERE fails → no-op) so an out-of-order replay can't revert
    // a newer certificate-bound assay value. NULL on either side keeps overwrite.
    if (normalizedGroups) {
      await client.query(
        `UPDATE quality_inspections
            SET measurement_groups = COALESCE(measurement_groups, '{}'::jsonb) || $2::jsonb,
                measurement_groups_client_updated_at = $3::timestamptz,
                updated_at=now()
          WHERE id=$1
            AND ($3::timestamptz IS NULL
              OR measurement_groups_client_updated_at IS NULL
              OR $3::timestamptz >= measurement_groups_client_updated_at)`,
        [insp.id, JSON.stringify(normalizedGroups), groupsClientTs],
      );
    }
    await client.query("COMMIT");
    return getResult(actor, requestId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Complete the inspection. Requires every required item answered; the server
 * derives the outcome. failed → release reservation, issuance not_ready, no SD.
 * passed → issuance pending + one SD outbox job. The result is then immutable.
 */
export async function completeInspection(actor: Actor, requestId: string, opts?: LeaseInput): Promise<InspectionView> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (await client.query(`SELECT * FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [requestId])).rows[0];
    if (!req) throw new QIRNotFoundError();
    if (req.request_status !== "inspection_in_progress") {
      // Offline idempotency: a dropped 200 followed by a retry of MY completion
      // returns the completed result instead of a spurious 409. A re-completion
      // of a DIFFERENT inspection (void→restart) or by another officer conflicts.
      const done = (await client.query(`SELECT id, inspector_user_id FROM quality_inspections WHERE request_id=$1 AND voided=false`, [requestId])).rows[0] ?? null;
      const resolution = resolveIdempotentComplete({
        requestStatus: req.request_status,
        storedInspectionId: done?.id ?? null,
        storedInspectorId: done?.inspector_user_id ?? null,
        clientInspectionId: opts?.inspectionId ?? null,
        actorId: actor.id ?? null,
      });
      if (resolution === "return") {
        // No writes happened — COMMIT only to release the request row lock, then
        // re-read. Must NOT re-close the session, re-run reservation logic, or
        // re-append inspection_passed/failed (would corrupt the event log).
        await client.query("COMMIT");
        return getResult(actor, requestId);
      }
      throw new QIRConflictError(`Cannot complete from status '${req.request_status}'`);
    }
    const insp = (await client.query(`SELECT * FROM quality_inspections WHERE request_id=$1 AND voided=false`, [requestId])).rows[0];
    if (!insp) throw new QIRConflictError("No active inspection to complete");
    if (actor.id == null || actor.id !== insp.inspector_user_id) {
      throw new QIRForbiddenError("Only the assigned officer may complete this inspection");
    }
    // Offline lease guard (no-op for the online path that sends no coordinates).
    await enforceLease(client, requestId, {
      actorId: actor.id ?? null,
      sessionId: opts?.sessionId ?? null,
      baseServerVersion: opts?.baseServerVersion ?? null,
      inspectionId: opts?.inspectionId ?? null,
    });

    const tmpl = (await client.query(`SELECT items FROM quality_inspection_templates WHERE id=$1`, [insp.template_id])).rows[0];
    const template = normalizeTemplateItems(tmpl?.items);
    const answerRows = (await client.query(`SELECT item_key, result FROM quality_inspection_items WHERE inspection_id=$1`, [insp.id])).rows;
    const answers: ChecklistAnswer[] = answerRows.map((r) => ({ key: r.item_key, result: r.result }));

    const missing = findMissingRequired(template, answers);
    if (missing.length > 0) {
      throw new QIRValidationError("QI_INCOMPLETE_CHECKLIST", `Missing required items: ${missing.join(", ")}`);
    }
    const normalizedGroups = normalizeMeasurementGroups(insp.measurement_groups);
    const missingGroups = findMissingMeasurementGroups(normalizedGroups);
    if (missingGroups.length > 0) {
      throw new QIRValidationError("QI_INCOMPLETE_MEASUREMENTS", `Missing measurement groups: ${missingGroups.join(", ")}`);
    }
    const outcome = deriveInspectionOutcome(template, answers);

    await client.query(`UPDATE quality_inspections SET overall_outcome=$2, completed_at=now(), updated_at=now() WHERE id=$1`, [insp.id, outcome]);
    await client.query(`UPDATE quality_inspection_sessions SET closed_at=now() WHERE request_id=$1 AND closed_at IS NULL`, [requestId]);

    const issuance = outcome === "passed" ? "pending" : "not_ready";
    await client.query(
      `UPDATE quality_inspection_requests SET request_status='completed', result_outcome=$2, issuance_status=$3, completed_at=now(), lock_version=lock_version+1, updated_at=now() WHERE id=$1`,
      [requestId, outcome, issuance],
    );

    if (outcome === "failed") {
      await client.query(`UPDATE sales_plan_reservations SET status='released', released_at=now(), updated_at=now() WHERE request_id=$1 AND status='held'`, [requestId]);
      await appendWorkflowEvent(
        { aggregateType: AGG, aggregateId: requestId, eventType: "inspection_failed", toStatus: "completed", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, metadata: { inspectionId: insp.id } },
        client,
      );
    } else {
      // Task 3.4 gate correction: a passed result no longer issues the Sales
      // Declaration here. Issuance is gated behind verified quality fee + technical
      // auto-sign — the signing handler enqueues `qi:<id>:sales_declaration` only
      // once the result is passed + paid + signed (Task 3.5 signing slice).
      await appendWorkflowEvent(
        { aggregateType: AGG, aggregateId: requestId, eventType: "inspection_passed", toStatus: "completed", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, metadata: { inspectionId: insp.id } },
        client,
      );
    }
    await client.query("COMMIT");
    return getResult(actor, requestId);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function getResult(actor: Actor, requestId: string): Promise<InspectionView> {
  const req = (await pool.query(`SELECT company_id, request_status, result_outcome, issuance_status FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL`, [requestId])).rows[0];
  if (!req) throw new QIRNotFoundError();
  if (actor.companyId != null && req.company_id !== actor.companyId) throw new QIRNotFoundError();
  const insp = (
    await pool.query(
      `SELECT i.id, i.template_id, i.template_version, i.overall_outcome, i.completed_at,
              i.measurement_groups, t.items AS template_items
         FROM quality_inspections i
         LEFT JOIN quality_inspection_templates t ON t.id = i.template_id
        WHERE i.request_id=$1 AND i.voided=false`,
      [requestId],
    )
  ).rows[0] ?? null;
  const templateItems = insp?.template_items ?? null;
  const items = insp
    ? (await pool.query(`SELECT item_key, result, value FROM quality_inspection_items WHERE inspection_id=$1 ORDER BY item_key`, [insp.id])).rows
    : [];
  // Echo the live open lease so a RECONNECTING OFFLINE OFFICER re-syncs coordinates.
  // Scoped to the lease holder (assignee) only — never disclose the officer's
  // session UUID / version baseline / expiry to the inspected company or other readers.
  const sess =
    actor.id == null
      ? null
      : (
          await pool.query(
            `SELECT id, base_server_version, expires_at FROM quality_inspection_sessions
              WHERE request_id=$1 AND closed_at IS NULL AND assignee_user_id=$2
              ORDER BY created_at DESC LIMIT 1`,
            [requestId, actor.id],
          )
        ).rows[0] ?? null;
  return {
    requestId,
    requestStatus: req.request_status,
    resultOutcome: req.result_outcome,
    issuanceStatus: req.issuance_status,
    inspection: insp ? { id: insp.id, templateVersion: insp.template_version, overallOutcome: insp.overall_outcome, completedAt: insp.completed_at, measurementGroups: insp.measurement_groups ?? null } : null,
    template: insp ? { id: insp.template_id, version: insp.template_version, items: templateItems } : null,
    items: items.map((r) => ({ key: r.item_key, result: r.result, value: r.value })),
    session: sess ? { id: sess.id, baseServerVersion: sess.base_server_version, expiresAt: sess.expires_at } : null,
  };
}

// ── Minimal template administration (published versions are immutable) ──
export interface VoidResult {
  requestId: string;
  requestStatus: string;
  voidedInspectionId: string;
  reHeldReservation: boolean;
}

/**
 * Void the active inspection and reopen the request for a superseding re-inspection
 * (Task 3.3-tail). Government correction action gated by `quality_inspection.result.void`.
 * SAFE ONLY before anything irreversible fired downstream — blocked once the fee is
 * paid, the result is signed, or the SD is issued (canVoidInspection). All in one tx.
 */
export async function voidInspection(
  actor: Actor,
  requestId: string,
  opts: { reason: string; expectedVersion?: number },
): Promise<VoidResult> {
  const reason = (opts.reason ?? "").trim();
  if (!reason) throw new QIRValidationError("QI_REASON_REQUIRED", "A reason is required to void an inspection");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (
      await client.query(
        `SELECT id, request_status, issuance_status, sales_plan_id, quality_payment_order_id, lock_version
           FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
        [requestId],
      )
    ).rows[0];
    if (!req) throw new QIRNotFoundError();
    if (opts.expectedVersion != null && Number(req.lock_version) !== Number(opts.expectedVersion)) {
      throw new QIRStaleVersionError();
    }
    const insp = (
      await client.query(
        `SELECT id, signature_status FROM quality_inspections WHERE request_id=$1 AND voided=false FOR UPDATE`,
        [requestId],
      )
    ).rows[0];

    let paymentPaid = false;
    if (req.quality_payment_order_id) {
      // FOR UPDATE so a concurrent payment-confirmation tx can't slip a 'paid'
      // past this check (void must stay strictly pre-payment).
      const po = (
        await client.query(`SELECT status FROM payment_orders WHERE id=$1 FOR UPDATE`, [req.quality_payment_order_id])
      ).rows[0];
      paymentPaid = po?.status === "paid";
    }

    const decision = canVoidInspection({
      hasActiveInspection: !!insp,
      requestStatus: req.request_status,
      issuanceStatus: req.issuance_status,
      signatureStatus: insp?.signature_status ?? "unsigned",
      paymentPaid,
    });
    if (!decision.ok) {
      const err = new QIRConflictError(decision.message);
      (err as { code: string }).code = decision.code; // coded 409 for the client
      throw err;
    }

    // 1) void the active inspection (frees the uniq_qi_active_request slot).
    await client.query(
      `UPDATE quality_inspections SET voided=true, voided_by=$2, voided_at=now(), void_reason=$3, updated_at=now() WHERE id=$1`,
      [insp.id, actor.id ?? null, reason],
    );
    // 2) close any open session so a fresh start-inspection can re-lease.
    await client.query(
      `UPDATE quality_inspection_sessions SET closed_at=now() WHERE request_id=$1 AND closed_at IS NULL`,
      [requestId],
    );
    // 3) reservation: re-HOLD ONLY if it was released by a failed complete —
    //    re-check availability under the sales-plan row lock (mirrors submitRequest);
    //    a still-held reservation is left exactly as-is (never double-release).
    let reHeld = false;
    if (req.sales_plan_id != null) {
      const resv = (
        await client.query(`SELECT quantity, status FROM sales_plan_reservations WHERE request_id=$1`, [requestId])
      ).rows[0];
      if (resv && resv.status === "consumed") {
        // Fail closed: a consumed reservation means a downstream document already
        // used it (should be unreachable — issued/signed already block above).
        const err = new QIRConflictError(
          "The sales-plan reservation is already consumed downstream — revoke the consuming document before voiding",
        );
        (err as { code: string }).code = "QI_RESULT_NOT_VOIDABLE";
        throw err;
      }
      if (resv && resv.status === "released") {
        // Re-check available with the CANONICAL source-aware capacity (issued SD +
        // direct-permit-consumed + all held, self-excluded), NOT a leaner
        // total−held — else a Flow 04 direct permit on the same plan is missed
        // and the re-hold could over-commit the quota.
        const capacity = await computeSalesPlanCapacity(client, Number(req.sales_plan_id), {
          lockPlan: true,
          excludeRequestId: requestId,
        });
        const requested = Number(resv.quantity);
        if (requested > capacity.available) {
          throw new QIRValidationError(
            "QI_INSUFFICIENT_SALES_PLAN",
            `Re-holding ${requested} exceeds the available sales-plan balance ${capacity.available}`,
          );
        }
        await client.query(
          `UPDATE sales_plan_reservations SET status='held', released_at=null, updated_at=now() WHERE request_id=$1`,
          [requestId],
        );
        reHeld = true;
      }
    }
    // 4) reopen the request for a superseding re-inspection (reuse the confirmed appointment).
    await client.query(
      `UPDATE quality_inspection_requests
          SET request_status='waiting_inspection', result_outcome='pending', issuance_status='not_ready',
              started_at=null, completed_at=null, quality_payment_order_id=null,
              decision_reason=$2, lock_version=lock_version+1, updated_at=now()
        WHERE id=$1`,
      [requestId, reason],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: requestId,
        eventType: "inspection_voided",
        fromStatus: req.request_status,
        toStatus: "waiting_inspection",
        actorType: "user",
        actorUserId: actor.id ?? null,
        actorRole: actor.role,
        comment: reason,
        metadata: { voidedInspectionId: insp.id, reHeldReservation: reHeld },
      },
      client,
    );
    await client.query("COMMIT");
    return { requestId, requestStatus: "waiting_inspection", voidedInspectionId: insp.id, reHeldReservation: reHeld };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function createTemplate(mineralScope: string | null, items: unknown): Promise<{ id: string }> {
  const res = await pool.query(
    `INSERT INTO quality_inspection_templates (mineral_scope, items, status) VALUES ($1,$2::jsonb,'draft') RETURNING id`,
    [mineralScope, JSON.stringify(items ?? [])],
  );
  return { id: res.rows[0].id };
}

export async function publishTemplate(id: string): Promise<void> {
  await pool.query(`UPDATE quality_inspection_templates SET status='published', updated_at=now() WHERE id=$1 AND status='draft'`, [id]);
}

export async function getActiveTemplate(mineralScope: string | null) {
  return getActivePublishedTemplate(pool, mineralScope);
}
