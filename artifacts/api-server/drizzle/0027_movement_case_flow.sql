-- Migration 0027 — Flow 03 Movement Case (ADR 0006 E5). Additive: new
-- movement_cases / obligation_certificates / gps_trip_bindings tables + additive
-- columns on the existing Flow 03 tables so the case projection can link them
-- without changing legacy behaviour. Mirrored by src/lib/flow03-schema.ts.
-- NOT VALID FKs are deferred to Phase 7 quarantine.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS movement_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_declaration_id integer NOT NULL UNIQUE,
  company_id integer, concession_project_id integer, annual_plan_application_id uuid,
  quota_plan_id integer, sales_plan_id integer, quality_inspection_request_id uuid,
  calculation_id text, permit_id text, obligation_certificate_id uuid,
  legal_status text NOT NULL DEFAULT 'awaiting_calculation',
  fiscal_status text NOT NULL DEFAULT 'not_assessed',
  physical_status text NOT NULL DEFAULT 'planned',
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text, updated_by text
);
CREATE INDEX IF NOT EXISTS idx_mc_company ON movement_cases (company_id);
CREATE INDEX IF NOT EXISTS idx_mc_calculation ON movement_cases (calculation_id);
CREATE INDEX IF NOT EXISTS idx_mc_permit ON movement_cases (permit_id);

CREATE TABLE IF NOT EXISTS obligation_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  calculation_id text NOT NULL UNIQUE, document_number text UNIQUE, paid_reference text,
  status text NOT NULL DEFAULT 'issued', signer_user_id integer, signer_name text,
  signature_image text, stamp_image text, payload jsonb, document_hash text,
  storage_key text, attachment_id uuid, issued_at timestamptz, revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), created_by text
);
CREATE INDEX IF NOT EXISTS idx_obl_status ON obligation_certificates (status);

CREATE TABLE IF NOT EXISTS gps_trip_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id text NOT NULL, device_id text NOT NULL, active boolean NOT NULL DEFAULT true,
  started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_gtb_manifest ON gps_trip_bindings (manifest_id, active);

-- Additive columns on existing Flow 03 tables.
ALTER TABLE calculations
  ADD COLUMN IF NOT EXISTS row_version integer NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS input_hash text,
  ADD COLUMN IF NOT EXISTS workflow_definition_id integer, ADD COLUMN IF NOT EXISTS workflow_version integer,
  ADD COLUMN IF NOT EXISTS workflow_hash text, ADD COLUMN IF NOT EXISTS current_step_key text;
ALTER TABLE permit_requests
  ADD COLUMN IF NOT EXISTS movement_case_id uuid, ADD COLUMN IF NOT EXISTS issuance_status text;
ALTER TABLE transport_manifests
  ADD COLUMN IF NOT EXISTS movement_case_id uuid, ADD COLUMN IF NOT EXISTS movement_status text,
  ADD COLUMN IF NOT EXISTS movement_version integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS departed_at timestamptz, ADD COLUMN IF NOT EXISTS destination_arrived_at timestamptz;
ALTER TABLE approval_otp_challenges
  ADD COLUMN IF NOT EXISTS step_key text, ADD COLUMN IF NOT EXISTS expected_entity_version integer, ADD COLUMN IF NOT EXISTS input_hash text;
ALTER TABLE gps_points ADD COLUMN IF NOT EXISTS manifest_id text, ADD COLUMN IF NOT EXISTS provider_event_id text;
ALTER TABLE approval_workflows
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS definition_hash text, ADD COLUMN IF NOT EXISTS workflow_state text DEFAULT 'published';
