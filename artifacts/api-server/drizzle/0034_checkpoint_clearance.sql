-- Flow 06 (Phase 10 / Task 10.1) — export checkpoint clearance.
-- Mirror of src/lib/checkpoint-clearance-schema.ts (boot self-heal). Additive;
-- extends the immutable checkpoint_inspections, never replaces it.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS checkpoint_clearances (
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
CREATE INDEX IF NOT EXISTS idx_clearance_checkpoint_status ON checkpoint_clearances (checkpoint_id, status);

CREATE TABLE IF NOT EXISTS checkpoint_officer_assignments (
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
CREATE INDEX IF NOT EXISTS idx_assignment_officer ON checkpoint_officer_assignments (officer_user_id, active);
-- One ACTIVE assignment per (officer, checkpoint) — no conflicting active shifts.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_assignment_active
  ON checkpoint_officer_assignments (officer_user_id, checkpoint_id) WHERE active = true;

CREATE TABLE IF NOT EXISTS checkpoint_clearance_events (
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
CREATE INDEX IF NOT EXISTS idx_clearance_event_clearance ON checkpoint_clearance_events (clearance_id);
-- At most one exit event per clearance.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_clearance_exit
  ON checkpoint_clearance_events (clearance_id) WHERE action = 'exit';

-- Extend the immutable checkpoint_inspections into clearance attempts (additive).
ALTER TABLE checkpoint_inspections
  ADD COLUMN IF NOT EXISTS clearance_id uuid,
  ADD COLUMN IF NOT EXISTS attempt_no integer,
  ADD COLUMN IF NOT EXISTS inspection_status text,
  ADD COLUMN IF NOT EXISTS supersedes_inspection_id uuid,
  ADD COLUMN IF NOT EXISTS template_hash text,
  ADD COLUMN IF NOT EXISTS lock_version integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_inspection_clearance_attempt
  ON checkpoint_inspections (clearance_id, attempt_no) WHERE clearance_id IS NOT NULL;
