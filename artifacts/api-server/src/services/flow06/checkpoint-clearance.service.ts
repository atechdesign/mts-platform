import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import { requireActiveAssignment, resolveActiveAssignment } from "./checkpoint-assignment.service";
import {
  activeChecklistItems,
  normalizeChecklistTemplateRow,
  DEFAULT_CHECKPOINT_TEMPLATE,
  type CheckpointChecklistTemplate,
} from "../../lib/checkpoint-inspection";
import {
  evaluateChecklist,
  deriveClearanceResult,
  canArrive,
  canStartInspection,
  canExit,
  type ClearanceAnswer,
} from "../../lib/checkpoint-clearance";

/**
 * Flow 06 (Task 10.2/10.3) — export-checkpoint clearance lifecycle.
 *
 * Arrival and inspection-start are distinct idempotent actions. The inspection
 * RESULT is derived on the server from the versioned template's blocking items
 * (never sent by the client): pass → export_cleared, fail → held. A failed
 * attempt is immutable; a reinspection is a NEW attempt. Export exit is a
 * separate authorized action from a cleared clearance and posts ZERO stockyard
 * and never sets the manifest to arrived/closed (it only appends an event).
 * Every mutation rechecks the officer's active assignment at server time.
 */

export class ClearanceError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ClearanceActor {
  id?: number | null;
  role?: string;
  companyId?: number | null;
}

const AGG_MANIFEST = "transport_manifest";

/** A write action must carry an Idempotency-Key so a null key can't defeat dedup. */
function requireIdempotencyKey(key: string | null | undefined): string {
  const k = (key ?? "").trim();
  if (!k) throw new ClearanceError(422, "IDEMPOTENCY_KEY_REQUIRED", "an idempotencyKey is required for this action");
  return k;
}

/**
 * The officer must operate the checkpoint the vehicle actually arrived at — the
 * clearance's recorded checkpoint, NOT the client-supplied one. This closes the
 * cross-checkpoint bypass where an officer assigned to B acts on a clearance at A.
 */
function assertCheckpointMatch(clr: Record<string, any>, checkpointId: string): void {
  if (clr.checkpoint_id && String(clr.checkpoint_id) !== String(checkpointId)) {
    throw new ClearanceError(
      403,
      "CHECKPOINT_MISMATCH",
      `this clearance is at checkpoint ${clr.checkpoint_id}, not ${checkpointId}`,
    );
  }
}

async function lockClearance(
  client: PoolClient,
  manifestId: string,
  checkpointId: string,
  createIfMissing: boolean,
): Promise<Record<string, any> | null> {
  const found = await client.query(
    `SELECT * FROM checkpoint_clearances WHERE manifest_id=$1 FOR UPDATE`,
    [manifestId],
  );
  if (found.rows[0]) return found.rows[0];
  if (!createIfMissing) return null;
  const ins = await client.query(
    `INSERT INTO checkpoint_clearances (manifest_id, checkpoint_id, status)
       VALUES ($1,$2,'awaiting_vehicle')
       ON CONFLICT (manifest_id) DO NOTHING
       RETURNING *`,
    [manifestId, checkpointId],
  );
  if (ins.rows[0]) return ins.rows[0];
  const raced = await client.query(`SELECT * FROM checkpoint_clearances WHERE manifest_id=$1 FOR UPDATE`, [manifestId]);
  return raced.rows[0];
}

async function eventExists(
  client: PoolClient,
  clearanceId: string,
  action: string,
  idempotencyKey: string | null,
): Promise<boolean> {
  if (!idempotencyKey) return false;
  const r = await client.query(
    `SELECT 1 FROM checkpoint_clearance_events WHERE clearance_id=$1 AND action=$2 AND idempotency_key=$3`,
    [clearanceId, action, idempotencyKey],
  );
  return (r.rowCount ?? 0) > 0;
}

async function writeEvent(
  client: PoolClient,
  clearanceId: string,
  action: string,
  actor: ClearanceActor,
  opts: { idempotencyKey?: string | null; source?: string | null; deviceId?: string | null; evidenceHash?: string | null; payload?: Record<string, unknown> } = {},
): Promise<void> {
  await client.query(
    `INSERT INTO checkpoint_clearance_events
       (clearance_id, action, idempotency_key, actor_user_id, source, device_id, evidence_hash, payload)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
     ON CONFLICT (clearance_id, action, idempotency_key) DO NOTHING`,
    [clearanceId, action, opts.idempotencyKey ?? null, actor.id ?? null, opts.source ?? null, opts.deviceId ?? null, opts.evidenceHash ?? null, opts.payload ? JSON.stringify(opts.payload) : null],
  );
}

async function resolveTemplate(client: PoolClient, checkpointCode: string | null): Promise<CheckpointChecklistTemplate> {
  const res = await client.query(
    `SELECT * FROM checkpoint_checklist_templates
       WHERE deleted_at IS NULL AND is_active = true
         AND (checkpoint_code = $1 OR is_default = true)
       ORDER BY COALESCE(checkpoint_code = $1, false) DESC, version DESC
       LIMIT 1`,
    [checkpointCode],
  );
  if (res.rows[0]) return normalizeChecklistTemplateRow(res.rows[0]);
  return DEFAULT_CHECKPOINT_TEMPLATE;
}

/** Record a vehicle arrival (awaiting_vehicle/approaching → arrived). Idempotent. */
export async function recordArrival(
  manifestId: string,
  checkpointId: string,
  actor: ClearanceActor,
  opts: { idempotencyKey?: string | null; deviceId?: string | null; evidenceHash?: string | null } = {},
) {
  if (!manifestId || !checkpointId) throw new ClearanceError(422, "VALIDATION_ERROR", "manifestId and checkpointId required");
  const idempotencyKey = requireIdempotencyKey(opts.idempotencyKey);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await requireActiveAssignment(client, Number(actor.id), checkpointId);
    const clr = await lockClearance(client, manifestId, checkpointId, true);
    if (!clr) throw new ClearanceError(500, "CLEARANCE_UNAVAILABLE", "could not open clearance");
    // A clearance already homed to another checkpoint can't be re-arrived elsewhere.
    assertCheckpointMatch(clr, checkpointId);

    if (await eventExists(client, clr.id, "arrival", idempotencyKey)) {
      await client.query("COMMIT");
      return clr; // replay
    }
    if (clr.status === "arrived") {
      await client.query("COMMIT");
      return clr; // already arrived, idempotent
    }
    if (!canArrive(clr.status)) {
      throw new ClearanceError(409, "CLEARANCE_NOT_ARRIVABLE", `cannot record arrival from '${clr.status}'`);
    }
    const upd = await client.query(
      `UPDATE checkpoint_clearances
          SET status='arrived', checkpoint_id=$2, arrived_at=now(), arrived_by_user_id=$3,
              lock_version=lock_version+1, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [clr.id, checkpointId, actor.id ?? null],
    );
    await writeEvent(client, clr.id, "arrival", actor, { idempotencyKey, deviceId: opts.deviceId, evidenceHash: opts.evidenceHash });
    await appendWorkflowEvent(
      { aggregateType: AGG_MANIFEST, aggregateId: manifestId, eventType: "checkpoint_arrived", toStatus: "arrived", actorType: actor.id != null ? "user" : "system", actorUserId: actor.id ?? null, actorRole: actor.role, idempotencyKey: `clr:${clr.id}:arrived` },
      client,
    );
    await client.query("COMMIT");
    return upd.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Submit an inspection attempt atomically. Rechecks assignment, resolves the
 * versioned template, rejects missing-required / evidence-less fails, persists an
 * immutable attempt (extended checkpoint_inspections + items), derives the result
 * on the server and moves the clearance to export_cleared | held.
 */
export async function submitInspection(
  manifestId: string,
  actor: ClearanceActor,
  input: {
    checkpointId: string;
    answers: Record<string, ClearanceAnswer>;
    idempotencyKey?: string | null;
  },
) {
  const { checkpointId, answers } = input;
  if (!manifestId || !checkpointId) throw new ClearanceError(422, "VALIDATION_ERROR", "manifestId and checkpointId required");
  const idempotencyKey = requireIdempotencyKey(input.idempotencyKey);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await requireActiveAssignment(client, Number(actor.id), checkpointId);
    const clr = await lockClearance(client, manifestId, checkpointId, false);
    if (!clr) throw new ClearanceError(409, "CLEARANCE_NOT_ARRIVED", "vehicle has not arrived at the checkpoint");
    assertCheckpointMatch(clr, checkpointId); // officer must be at the vehicle's actual checkpoint

    if (await eventExists(client, clr.id, "submit", idempotencyKey)) {
      await client.query("COMMIT");
      return clr; // idempotent replay of the same submission
    }
    if (!(clr.status === "arrived" || clr.status === "inspecting" || clr.status === "held")) {
      throw new ClearanceError(409, "CLEARANCE_NOT_INSPECTABLE", `cannot inspect from '${clr.status}'`);
    }

    const template = await resolveTemplate(client, checkpointId);
    const items = activeChecklistItems(template.items);
    const evaluation = evaluateChecklist(
      items.map((i) => ({ itemKey: i.key, required: i.required, blocksClearanceOnFail: i.blocksClearanceOnFail })),
      answers,
    );
    if (evaluation.noActiveItems) {
      throw new ClearanceError(422, "CHECKLIST_NO_ITEMS", "the active checklist template has no items — cannot clear");
    }
    if (!evaluation.ok) {
      throw new ClearanceError(422, "CHECKLIST_INCOMPLETE", "checklist has missing or unsupported answers", {
        missingRequired: evaluation.missingRequired,
        invalidFail: evaluation.invalidFail,
      });
    }

    const attemptNo = Number(clr.attempt_no ?? 0) + 1;
    const outcome = evaluation.outcome!; // passed | failed
    const inspectionResult = outcome === "passed" ? "pass" : "fail";
    const templateHash = createHash("sha256")
      .update(JSON.stringify({ id: template.id, version: template.version, items: items.map((i) => i.key) }))
      .digest("hex");
    const manifestSnapshot = { manifestId, checkpointId, attemptNo, templateId: template.id, templateVersion: template.version };

    const insInsp = await client.query(
      `INSERT INTO checkpoint_inspections
         (manifest_id, checklist_template_id, checklist_template_version, checkpoint_code,
          officer_user_id, result, manifest_snapshot,
          clearance_id, attempt_no, inspection_status, template_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11)
       RETURNING id`,
      [manifestId, template.id, template.version, checkpointId, actor.id ?? null, inspectionResult, JSON.stringify(manifestSnapshot), clr.id, attemptNo, outcome, templateHash],
    );
    const inspectionId = insInsp.rows[0].id as string;

    for (const item of items) {
      const a = answers[item.key];
      await client.query(
        `INSERT INTO checkpoint_inspection_items
           (inspection_id, item_key, label_lao, label_en, input_type, result, value, notes, blocks_clearance_on_fail)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)`,
        [inspectionId, item.key, item.labelLao, item.labelEn ?? null, item.inputType, a?.result ?? "na", a?.evidenceHash ? JSON.stringify({ evidenceHash: a.evidenceHash }) : null, a?.notes ?? null, Boolean(item.blocksClearanceOnFail)],
      );
    }

    const newStatus = deriveClearanceResult(outcome); // export_cleared | held
    const upd = await client.query(
      `UPDATE checkpoint_clearances
          SET status=$2, attempt_no=$3,
              cleared_at = CASE WHEN $2='export_cleared' THEN now() ELSE cleared_at END,
              cleared_by_user_id = CASE WHEN $2='export_cleared' THEN $4 ELSE cleared_by_user_id END,
              hold_reason = CASE WHEN $2='held' THEN $5 ELSE NULL END,
              lock_version=lock_version+1, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [clr.id, newStatus, attemptNo, actor.id ?? null, `attempt ${attemptNo} failed`],
    );
    await writeEvent(client, clr.id, "submit", actor, { idempotencyKey, payload: { outcome, inspectionId, attemptNo, newStatus } });
    await appendWorkflowEvent(
      { aggregateType: AGG_MANIFEST, aggregateId: manifestId, eventType: outcome === "passed" ? "checkpoint_export_cleared" : "checkpoint_held", toStatus: newStatus, actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, idempotencyKey: `clr:${clr.id}:attempt:${attemptNo}` },
      client,
    );
    await client.query("COMMIT");
    return { ...upd.rows[0], inspectionId, outcome };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Export exit — a separate authorized action from a CLEARED clearance. Appends a
 * physical checkpoint event but NEVER maps to destination_arrived/closed and posts
 * ZERO stockyard (it does not touch transport_manifests.status/movement_status nor
 * call any stockyard poster). Idempotent + optimistic-locked.
 */
export async function recordExit(
  manifestId: string,
  checkpointId: string,
  actor: ClearanceActor,
  opts: { idempotencyKey?: string | null; expectedVersion?: number } = {},
) {
  const idempotencyKey = requireIdempotencyKey(opts.idempotencyKey);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await requireActiveAssignment(client, Number(actor.id), checkpointId);
    const clr = await lockClearance(client, manifestId, checkpointId, false);
    if (!clr) throw new ClearanceError(404, "CLEARANCE_NOT_FOUND", "no clearance for this manifest");
    assertCheckpointMatch(clr, checkpointId); // officer must be at the vehicle's actual checkpoint

    if (clr.status === "export_exited") {
      await client.query("COMMIT");
      return clr; // idempotent terminal
    }
    if (await eventExists(client, clr.id, "exit", idempotencyKey)) {
      await client.query("COMMIT");
      return clr;
    }
    if (!canExit(clr.status)) {
      throw new ClearanceError(409, "CLEARANCE_NOT_EXITABLE", `cannot exit from '${clr.status}' — only a cleared clearance exits`);
    }
    if (opts.expectedVersion != null && Number(clr.lock_version) !== Number(opts.expectedVersion)) {
      throw new ClearanceError(409, "STALE_VERSION", "clearance was modified");
    }

    const upd = await client.query(
      `UPDATE checkpoint_clearances
          SET status='export_exited', exited_at=now(), exited_by_user_id=$2,
              lock_version=lock_version+1, updated_at=now()
        WHERE id=$1 RETURNING *`,
      [clr.id, actor.id ?? null],
    );
    await writeEvent(client, clr.id, "exit", actor, { idempotencyKey });
    // Physical checkpoint event only — NOT destination_arrived, NOT closed, NO stockyard.
    await appendWorkflowEvent(
      { aggregateType: AGG_MANIFEST, aggregateId: manifestId, eventType: "checkpoint_export_exited", toStatus: "export_exited", actorType: "user", actorUserId: actor.id ?? null, actorRole: actor.role, idempotencyKey: `clr:${clr.id}:exited` },
      client,
    );
    await client.query("COMMIT");
    return upd.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * The officer's work queue: clearances at the checkpoints they are actively
 * assigned to right now. Scoped by construction — an officer with no active
 * assignment gets an empty inbox, and never sees another checkpoint's vehicles.
 */
export async function getCheckpointInbox(actor: ClearanceActor, opts: { status?: string } = {}) {
  const res = await pool.query(
    `SELECT c.id, c.manifest_id, c.checkpoint_id, c.status, c.attempt_no,
            c.hold_reason, c.arrived_at, c.cleared_at, c.updated_at
       FROM checkpoint_clearances c
      WHERE c.checkpoint_id IN (
              SELECT checkpoint_id FROM checkpoint_officer_assignments
               WHERE officer_user_id=$1 AND active = true
                 AND (shift_start IS NULL OR shift_start <= now())
                 AND (shift_end IS NULL OR now() < shift_end)
            )
        AND ($2::text IS NULL OR c.status = $2)
      ORDER BY c.arrived_at DESC NULLS LAST, c.updated_at DESC
      LIMIT 100`,
    [Number(actor.id), opts.status ?? null],
  );
  return { clearances: res.rows };
}

function normalizeCompanyCheckpointStatus(status: string | null): string {
  if (!status || status === "awaiting_vehicle") return "pending_checkpoint";
  return status;
}

function companyCheckpointInstruction(status: string): string {
  if (status === "arrived") return "Vehicle has arrived at the checkpoint and is waiting for inspection.";
  if (status === "inspecting") return "Checkpoint inspection is in progress. Please wait for the officer decision.";
  if (status === "held") return "Vehicle is held at the checkpoint. Review the safe reason and wait for officer instructions.";
  if (status === "export_cleared") return "Vehicle is cleared for export exit at the checkpoint.";
  if (status === "export_exited") return "Vehicle has exited the export checkpoint.";
  return "Vehicle has not reached the checkpoint yet or the checkpoint event has not been recorded.";
}

/**
 * Company portal read-only view of its OWN manifest clearance. This deliberately
 * does not reuse getClearance(): officer reads are assignment-scoped and expose
 * actor/payload audit details, while company reads are manifest.company_id scoped
 * and expose only safe timeline facts.
 */
export async function getCompanyCheckpointStatus(manifestId: string, actor: ClearanceActor) {
  const companyId = actor.companyId == null ? null : Number(actor.companyId);
  if (!manifestId) throw new ClearanceError(422, "VALIDATION_ERROR", "manifestId is required");
  if (companyId == null || !Number.isFinite(companyId) || companyId <= 0) {
    throw new ClearanceError(403, "COMPANY_SCOPE_REQUIRED", "company-scoped access is required");
  }

  const statusRes = await pool.query(
    `SELECT
        tm.id AS manifest_id,
        tm.checkpoint_id AS manifest_checkpoint_id,
        tm.status AS manifest_status,
        tm.updated_at AS manifest_updated_at,
        c.id AS clearance_id,
        c.checkpoint_id,
        c.status,
        c.attempt_no,
        c.arrived_at,
        c.cleared_at,
        c.exited_at,
        c.hold_reason,
        c.lock_version,
        c.updated_at,
        li.inspected_at AS latest_inspection_at,
        li.result AS latest_inspection_result
       FROM transport_manifests tm
       LEFT JOIN checkpoint_clearances c ON c.manifest_id = tm.id
       LEFT JOIN LATERAL (
         SELECT inspected_at, result
           FROM checkpoint_inspections
          WHERE manifest_id = tm.id
          ORDER BY inspected_at DESC
          LIMIT 1
       ) li ON true
      WHERE tm.id=$1 AND tm.company_id=$2`,
    [manifestId, companyId],
  );

  const row = statusRes.rows[0];
  if (!row) throw new ClearanceError(404, "MANIFEST_NOT_FOUND", "manifest not found");

  const status = normalizeCompanyCheckpointStatus(row.status);
  const events = row.clearance_id
    ? await pool.query(
        `SELECT action, occurred_at
           FROM checkpoint_clearance_events
          WHERE clearance_id=$1
          ORDER BY occurred_at ASC`,
        [row.clearance_id],
      )
    : { rows: [] };

  return {
    manifestId: row.manifest_id,
    checkpointId: row.checkpoint_id ?? row.manifest_checkpoint_id ?? null,
    status,
    attemptNo: Number(row.attempt_no ?? 0),
    arrivedAt: row.arrived_at ?? null,
    clearedAt: row.cleared_at ?? null,
    exitedAt: row.exited_at ?? null,
    holdReason: row.hold_reason ?? null,
    safeReason: status === "held" ? row.hold_reason ?? "Checkpoint inspection found a blocking issue." : null,
    latestInspectionAt: row.latest_inspection_at ?? null,
    latestInspectionResult: row.latest_inspection_result ?? null,
    lockVersion: row.lock_version ?? null,
    updatedAt: row.updated_at ?? row.manifest_updated_at ?? null,
    nextInstruction: companyCheckpointInstruction(status),
    canCompanyAct: false,
    timeline: events.rows.map((event: Record<string, any>) => ({
      action: event.action,
      occurredAt: event.occurred_at,
    })),
  };
}

/**
 * Read a clearance + its event trail, SCOPED: the caller must hold an active
 * assignment at the clearance's checkpoint. Prevents any authenticated user from
 * reading an arbitrary manifest's clearance + actor trail (cross-checkpoint /
 * cross-company disclosure). A supervisory read is a separate future endpoint.
 */
export async function getClearance(manifestId: string, actor: ClearanceActor) {
  const clr = await pool.query(`SELECT * FROM checkpoint_clearances WHERE manifest_id=$1`, [manifestId]);
  if (!clr.rows[0]) throw new ClearanceError(404, "CLEARANCE_NOT_FOUND", "no clearance for this manifest");
  const row = clr.rows[0];
  // A clearance with a checkpoint is readable only by an officer on that checkpoint.
  if (row.checkpoint_id) {
    const assignment = await resolveActiveAssignment(pool as any, Number(actor.id), String(row.checkpoint_id));
    if (!assignment) {
      throw new ClearanceError(403, "CLEARANCE_FORBIDDEN", "you are not assigned to this clearance's checkpoint");
    }
  }
  const events = await pool.query(
    `SELECT action, actor_user_id, occurred_at, payload FROM checkpoint_clearance_events
      WHERE clearance_id=$1 ORDER BY occurred_at ASC`,
    [row.id],
  );
  return { clearance: row, events: events.rows };
}
