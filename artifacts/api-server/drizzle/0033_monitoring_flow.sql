-- Flow 05 (Phase 8 / Task 8.1) — canonical monitoring evidence.
-- Mirror of src/lib/monitoring-schema.ts (boot self-heal). Additive; reuses
-- gps_*/IoT/WIM rather than creating a parallel telemetry source of truth.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS monitoring_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL,
  company_id integer,
  concession_project_id integer,
  checkpoint_id text,
  device_id text,
  location text,
  credential_ref text,
  calibration jsonb,
  fresh_window_ms integer,
  stale_ceiling_ms integer,
  enabled boolean NOT NULL DEFAULT true,
  last_observed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_monsrc_scope ON monitoring_sources (company_id, source_type);
CREATE INDEX IF NOT EXISTS idx_monsrc_checkpoint ON monitoring_sources (checkpoint_id);

CREATE TABLE IF NOT EXISTS drone_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id integer,
  concession_project_id integer,
  source_id uuid,
  operator text,
  geometry jsonb,
  flight_start_at timestamptz,
  flight_end_at timestamptz,
  status text NOT NULL DEFAULT 'planned',
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dronemission_project ON drone_missions (concession_project_id, status);

CREATE TABLE IF NOT EXISTS drone_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL,
  attachment_id uuid,
  content_hash text,
  artifact_type text NOT NULL,
  captured_at timestamptz,
  coordinates jsonb,
  processing_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_droneartifact_mission ON drone_artifacts (mission_id);

CREATE TABLE IF NOT EXISTS trip_route_corridors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_case_id uuid,
  manifest_id text,
  trip_id uuid,
  version integer NOT NULL DEFAULT 1,
  geometry jsonb NOT NULL,
  tolerance_meters numeric,
  effective_from timestamptz,
  effective_to timestamptz,
  decision_source text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_corridor_manifest_version
  ON trip_route_corridors (manifest_id, version) WHERE manifest_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS checkpoint_passage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id text,
  checkpoint_id text,
  device_id text,
  plate text,
  observed_weight_kg numeric,
  media_ref text,
  correlation_status text NOT NULL DEFAULT 'unmatched',
  source_event_id text,
  observed_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  raw_payload_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_passage_source_event
  ON checkpoint_passage_events (source_event_id) WHERE source_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_passage_manifest ON checkpoint_passage_events (manifest_id);
CREATE INDEX IF NOT EXISTS idx_passage_checkpoint ON checkpoint_passage_events (checkpoint_id, observed_at);

CREATE TABLE IF NOT EXISTS monitoring_alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  severity text NOT NULL,
  thresholds jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  effective_from timestamptz,
  effective_to timestamptz,
  content_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_alert_rule_key_version ON monitoring_alert_rules (key, version);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_alert_rule_published_key
  ON monitoring_alert_rules (key) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS monitoring_alert_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL,
  rule_key text,
  rule_version integer,
  severity text NOT NULL,
  company_id integer,
  concession_project_id integer,
  manifest_id text,
  status text NOT NULL DEFAULT 'open',
  first_observed_at timestamptz,
  last_observed_at timestamptz,
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- One OPEN incident per dedupe key (recurrence after resolve/dismiss opens a fresh one).
CREATE UNIQUE INDEX IF NOT EXISTS uniq_incident_dedupe_open
  ON monitoring_alert_incidents (dedupe_key) WHERE status IN ('open','acknowledged');
CREATE INDEX IF NOT EXISTS idx_incident_scope ON monitoring_alert_incidents (company_id, status);

CREATE TABLE IF NOT EXISTS monitoring_alert_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL,
  event_type text NOT NULL,
  actor_user_id integer,
  actor_role text,
  payload jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_alertevent_incident ON monitoring_alert_events (incident_id);
