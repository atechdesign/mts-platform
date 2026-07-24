import { pool, hasDatabase } from "../db";
import { logger } from "./logger";
import { ensureCheckpointInspectionSchema } from "./checkpoint-inspection-schema";

/**
 * Self-heal for Flow 06 (Phase 10 / Task 10.1) — export checkpoint clearance.
 * Creates checkpoint_clearances / checkpoint_officer_assignments /
 * checkpoint_clearance_events and adds ADDITIVE attempt columns to the existing
 * checkpoint_inspections (which stays an immutable audit record). Mirrors
 * drizzle/0034_checkpoint_clearance.sql. Runs AFTER the base inspection schema so
 * the ALTER has its target; every legacy inspection row stays readable (its new
 * columns are null → legacy=true).
 */
let ready: Promise<void> | null = null;

export function ensureCheckpointClearanceSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;
    // The additive columns target checkpoint_inspections — make sure it exists.
    await ensureCheckpointInspectionSchema();

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[checkpoint-clearance-schema] ${label} failed (soft)`);
      }
    };

    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await run(
      "checkpoint_clearances",
      `CREATE TABLE IF NOT EXISTS checkpoint_clearances (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         manifest_id text NOT NULL,
         checkpoint_id text,
         status text NOT NULL DEFAULT 'awaiting_vehicle',
         attempt_no integer NOT NULL DEFAULT 0,
         arrived_at timestamptz,
         arrived_by_user_id integer,
         cleared_at timestamptz,
         cleared_by_user_id integer,
         exited_at timestamptz,
         exited_by_user_id integer,
         hold_reason text,
         dossier_hash text,
         dossier_version integer,
         lock_version integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       );
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_clearance_manifest ON checkpoint_clearances (manifest_id);
       CREATE INDEX IF NOT EXISTS idx_clearance_checkpoint_status ON checkpoint_clearances (checkpoint_id, status);`,
    );

    await run(
      "checkpoint_officer_assignments",
      `CREATE TABLE IF NOT EXISTS checkpoint_officer_assignments (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         officer_user_id integer NOT NULL,
         checkpoint_id text NOT NULL,
         shift_start timestamptz,
         shift_end timestamptz,
         capability text,
         active boolean NOT NULL DEFAULT true,
         assigned_by_user_id integer,
         reason text,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       );
       CREATE INDEX IF NOT EXISTS idx_assignment_officer ON checkpoint_officer_assignments (officer_user_id, active);`,
    );
    // At most one ACTIVE assignment per (officer, checkpoint) — no conflicting active shifts.
    await run(
      "checkpoint_officer_assignments.one_active",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_assignment_active
         ON checkpoint_officer_assignments (officer_user_id, checkpoint_id) WHERE active = true`,
    );

    await run(
      "checkpoint_clearance_events",
      `CREATE TABLE IF NOT EXISTS checkpoint_clearance_events (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         clearance_id uuid NOT NULL,
         action text NOT NULL,
         idempotency_key text,
         actor_user_id integer,
         source text,
         device_id text,
         evidence_hash text,
         payload jsonb,
         occurred_at timestamptz NOT NULL DEFAULT now()
       );
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_clearance_event
         ON checkpoint_clearance_events (clearance_id, action, idempotency_key);
       CREATE INDEX IF NOT EXISTS idx_clearance_event_clearance ON checkpoint_clearance_events (clearance_id);`,
    );
    // At most one exit event per clearance.
    await run(
      "checkpoint_clearance_events.one_exit",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_clearance_exit
         ON checkpoint_clearance_events (clearance_id) WHERE action = 'exit'`,
    );

    // Extend the IMMUTABLE checkpoint_inspections into clearance attempts. Additive
    // nullable columns — legacy rows keep null clearance_id (legacy=true).
    await run(
      "checkpoint_inspections.clearance_attempt",
      `ALTER TABLE checkpoint_inspections
         ADD COLUMN IF NOT EXISTS clearance_id uuid,
         ADD COLUMN IF NOT EXISTS attempt_no integer,
         ADD COLUMN IF NOT EXISTS inspection_status text,
         ADD COLUMN IF NOT EXISTS supersedes_inspection_id uuid,
         ADD COLUMN IF NOT EXISTS template_hash text,
         ADD COLUMN IF NOT EXISTS lock_version integer NOT NULL DEFAULT 0`,
    );
    await run(
      "checkpoint_inspections.one_attempt",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_inspection_clearance_attempt
         ON checkpoint_inspections (clearance_id, attempt_no) WHERE clearance_id IS NOT NULL`,
    );
  })();
  return ready;
}
