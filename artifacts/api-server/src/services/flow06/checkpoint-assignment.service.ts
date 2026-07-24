import type { PoolClient } from "pg";
import { pool } from "../../db";

/**
 * Flow 06 (Task 10.1) — officer ↔ checkpoint ↔ shift assignment authority.
 *
 * THIS TABLE — not a client role label, not system_users.department, not a
 * hardcoded default checkpoint — authorizes checkpoint operations. Every
 * clearance mutation rechecks the effective assignment at server time. An
 * officer may hold at most one ACTIVE assignment per checkpoint (partial unique),
 * and may not hold overlapping active shifts at different checkpoints.
 */

type Queryable = Pick<PoolClient, "query">;

export class AssignmentError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const AssignmentRequired = () =>
  new AssignmentError(
    403,
    "CHECKPOINT_ASSIGNMENT_REQUIRED",
    "You have no active assignment for this checkpoint/shift",
  );

export interface AssignmentActor {
  id?: number | null;
  role?: string;
}

export interface CreateAssignmentInput {
  officerUserId: number;
  checkpointId: string;
  shiftStart?: Date | string | null;
  shiftEnd?: Date | string | null;
  capability?: string | null;
  reason?: string | null;
}

export interface ListAssignmentsInput {
  active?: boolean | null;
  officerUserId?: number | null;
  checkpointId?: string | null;
}

/**
 * The officer's effective assignment for a checkpoint at server-now, or null.
 * Active + within shift window (null bounds = open-ended).
 */
export async function resolveActiveAssignment(
  client: Queryable,
  officerUserId: number,
  checkpointId: string,
): Promise<Record<string, any> | null> {
  const res = await client.query(
    `SELECT * FROM checkpoint_officer_assignments
       WHERE officer_user_id=$1 AND checkpoint_id=$2 AND active = true
         AND (shift_start IS NULL OR shift_start <= now())
         AND (shift_end IS NULL OR now() < shift_end)
       ORDER BY created_at DESC LIMIT 1`,
    [officerUserId, checkpointId],
  );
  return res.rows[0] ?? null;
}

/** Throws CHECKPOINT_ASSIGNMENT_REQUIRED (403) if the officer isn't on this checkpoint now. */
export async function requireActiveAssignment(
  client: Queryable,
  officerUserId: number,
  checkpointId: string,
): Promise<Record<string, any>> {
  const a = await resolveActiveAssignment(client, officerUserId, checkpointId);
  if (!a) throw AssignmentRequired();
  return a;
}

function iso(v: Date | string | null | undefined): string | null {
  return v ? new Date(v).toISOString() : null;
}

/**
 * Create an assignment (admin only, gated at the route by
 * CHECKPOINT_ASSIGNMENT_CONFIGURE). Rejects a conflicting active shift at a
 * different checkpoint and a duplicate active assignment at the same checkpoint.
 */
export async function createAssignment(input: CreateAssignmentInput, actor: AssignmentActor) {
  if (!Number.isFinite(input.officerUserId)) {
    throw new AssignmentError(422, "VALIDATION_ERROR", "officerUserId required");
  }
  if (!input.checkpointId) {
    throw new AssignmentError(422, "VALIDATION_ERROR", "checkpointId required");
  }
  const start = iso(input.shiftStart);
  const end = iso(input.shiftEnd);
  if (start && end && start >= end) {
    throw new AssignmentError(422, "VALIDATION_ERROR", "shiftStart must be before shiftEnd");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize concurrent creates for the SAME officer so the check-then-insert
    // below can't race two rows past the unlocked overlap check (write-skew). The
    // lock is released at COMMIT/ROLLBACK.
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`ckpt-assign:${input.officerUserId}`]);
    // No overlapping active shift at a DIFFERENT checkpoint. Open-ended nulls
    // are treated as ±infinity; ranges overlap when start_a < end_b AND start_b < end_a.
    const conflict = await client.query(
      `SELECT id, checkpoint_id FROM checkpoint_officer_assignments
         WHERE officer_user_id=$1 AND active = true AND checkpoint_id <> $2
           AND (shift_start IS NULL OR $4::timestamptz IS NULL OR shift_start < $4::timestamptz)
           AND ($3::timestamptz IS NULL OR shift_end IS NULL OR $3::timestamptz < shift_end)
         LIMIT 1`,
      [input.officerUserId, input.checkpointId, start, end],
    );
    if (conflict.rows[0]) {
      throw new AssignmentError(
        409,
        "CHECKPOINT_ASSIGNMENT_CONFLICT",
        `Officer already has an overlapping active shift at checkpoint ${conflict.rows[0].checkpoint_id}`,
      );
    }

    let ins;
    try {
      ins = await client.query(
        `INSERT INTO checkpoint_officer_assignments
           (officer_user_id, checkpoint_id, shift_start, shift_end, capability, active, assigned_by_user_id, reason)
         VALUES ($1,$2,$3::timestamptz,$4::timestamptz,$5,true,$6,$7)
         RETURNING *`,
        [input.officerUserId, input.checkpointId, start, end, input.capability ?? null, actor.id ?? null, input.reason ?? null],
      );
    } catch (err: any) {
      if (String(err?.code) === "23505") {
        throw new AssignmentError(
          409,
          "CHECKPOINT_ASSIGNMENT_CONFLICT",
          "Officer already has an active assignment at this checkpoint",
        );
      }
      throw err;
    }
    await client.query("COMMIT");
    return ins.rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** End (deactivate) an assignment — releases the active-slot so a new one can be created. */
export async function endAssignment(id: string, actor: AssignmentActor) {
  const res = await pool.query(
    `UPDATE checkpoint_officer_assignments
        SET active=false, shift_end=COALESCE(shift_end, now()), updated_at=now()
      WHERE id=$1 AND active = true
      RETURNING *`,
    [id],
  );
  if (!res.rows[0]) throw new AssignmentError(404, "ASSIGNMENT_NOT_FOUND", "no active assignment with that id");
  return res.rows[0];
}

/** Admin list for assignment-management UI. Route is gated by CHECKPOINT_ASSIGNMENT_CONFIGURE. */
export async function listAssignments(input: ListAssignmentsInput = {}) {
  const officerUserId = Number.isFinite(input.officerUserId) ? Number(input.officerUserId) : null;
  const checkpointId = input.checkpointId?.trim() || null;
  const res = await pool.query(
    `SELECT *
       FROM checkpoint_officer_assignments
      WHERE ($1::boolean IS NULL OR active = $1::boolean)
        AND ($2::integer IS NULL OR officer_user_id = $2::integer)
        AND ($3::text IS NULL OR checkpoint_id = $3::text)
      ORDER BY active DESC, shift_start DESC NULLS LAST, created_at DESC
      LIMIT 200`,
    [input.active ?? null, officerUserId, checkpointId],
  );
  return res.rows;
}

/** List an officer's assignments (own-scope read enforced at the route). */
export async function listOfficerAssignments(officerUserId: number) {
  const res = await pool.query(
    `SELECT * FROM checkpoint_officer_assignments
       WHERE officer_user_id=$1 ORDER BY active DESC, created_at DESC`,
    [officerUserId],
  );
  return res.rows;
}
