-- Migration 0026 — Flow 02 Quality Inspection (ADR 0006 E4). Creates every Flow
-- 02 table up front; later Phase-3 tasks build services on this additive schema.
-- Additive-only on legacy tables (mineral_quality / sales_declarations / tasks).
-- Mirrored at runtime by src/lib/quality-inspection-schema.ts.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS quality_inspection_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  annual_plan_application_id uuid, certificate_id uuid, allocation_id uuid,
  quota_plan_id integer, sales_plan_id integer, company_id integer NOT NULL,
  concession_project_id integer, lot_number text, period_id text,
  requested_quantity numeric(20,3), unit text, mineral_normalized text,
  route text, transport_mode text, vehicle_type text, checkpoint_id text,
  destination_country text, buyer text, mine_head_price numeric(20,2), price_currency text DEFAULT 'LAK',
  sale_contract_attachment_id uuid, sale_contract_hash text,
  request_status text NOT NULL DEFAULT 'draft', result_outcome text NOT NULL DEFAULT 'pending',
  issuance_status text NOT NULL DEFAULT 'not_ready', current_revision_no integer NOT NULL DEFAULT 0,
  lock_version integer NOT NULL DEFAULT 0, workflow_id integer, started_at timestamptz, decision_reason text,
  submitted_at timestamptz, submitted_by_user_id integer, reviewed_at timestamptz, reviewed_by_user_id integer,
  cancelled_at timestamptz, completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz, created_by text, updated_by text
);
CREATE INDEX IF NOT EXISTS idx_qir_company ON quality_inspection_requests (company_id);
CREATE INDEX IF NOT EXISTS idx_qir_status ON quality_inspection_requests (request_status);
CREATE INDEX IF NOT EXISTS idx_qir_sales_plan ON quality_inspection_requests (sales_plan_id);
CREATE INDEX IF NOT EXISTS idx_qir_application ON quality_inspection_requests (annual_plan_application_id);

CREATE TABLE IF NOT EXISTS quality_inspection_request_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  revision_no integer NOT NULL, snapshot jsonb NOT NULL, changed_fields jsonb, change_summary text,
  content_hash text, submitted_by_user_id integer, submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qirr_request_revision ON quality_inspection_request_revisions (request_id, revision_no);

CREATE TABLE IF NOT EXISTS quality_inspection_request_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0, company_vehicle_id integer, plate_snapshot text,
  capacity_snapshot numeric(15,2), country_snapshot text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qirv_request ON quality_inspection_request_vehicles (request_id, position);

CREATE TABLE IF NOT EXISTS quality_inspection_transit_countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0, country text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qitc_request ON quality_inspection_transit_countries (request_id, position);

CREATE TABLE IF NOT EXISTS quality_inspection_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  scheduled_start timestamptz, scheduled_end timestamptz, location text, lab text,
  assigned_officer_user_id integer, status text NOT NULL DEFAULT 'proposed', supersedes_appointment_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), created_by text
);
CREATE INDEX IF NOT EXISTS idx_qia_request ON quality_inspection_appointments (request_id, status);

CREATE TABLE IF NOT EXISTS quality_inspection_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mineral_scope text, version integer NOT NULL DEFAULT 1, status text NOT NULL DEFAULT 'draft',
  items jsonb NOT NULL DEFAULT '[]'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qit_scope ON quality_inspection_templates (mineral_scope, status);

CREATE TABLE IF NOT EXISTS quality_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  template_id uuid, template_version integer, inspector_user_id integer,
  overall_outcome text NOT NULL DEFAULT 'pending', supersedes_inspection_id uuid, voided boolean NOT NULL DEFAULT false,
  started_at timestamptz, completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qi_request ON quality_inspections (request_id);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qi_active_request ON quality_inspections (request_id) WHERE voided = false;

CREATE TABLE IF NOT EXISTS quality_inspection_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES quality_inspections (id) ON DELETE CASCADE,
  item_key text NOT NULL, input_type text, value jsonb, result text, blocks_on_fail boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qii_inspection ON quality_inspection_items (inspection_id);

CREATE TABLE IF NOT EXISTS quality_inspection_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES quality_inspections (id) ON DELETE CASCADE,
  attachment_id uuid, sha256 text, captured_at timestamptz, device_id text, gps jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qif_inspection ON quality_inspection_files (inspection_id);

CREATE TABLE IF NOT EXISTS quality_inspection_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES quality_inspection_requests (id) ON DELETE CASCADE,
  inspection_id uuid, assignee_user_id integer, device_id text, template_version integer,
  lease_token_hash text, base_server_version integer, expires_at timestamptz, closed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qis_active_request ON quality_inspection_sessions (request_id) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS sales_plan_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE, sales_plan_id integer NOT NULL, quantity numeric(20,3) NOT NULL,
  status text NOT NULL DEFAULT 'held', held_at timestamptz NOT NULL DEFAULT now(), released_at timestamptz, consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_spr_sales_plan ON sales_plan_reservations (sales_plan_id, status);

-- Additive linkage on legacy tables.
ALTER TABLE mineral_quality ADD COLUMN IF NOT EXISTS quality_inspection_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_mq_quality_inspection ON mineral_quality (quality_inspection_id) WHERE quality_inspection_id IS NOT NULL;
ALTER TABLE sales_declarations
  ADD COLUMN IF NOT EXISTS quality_inspection_request_id uuid, ADD COLUMN IF NOT EXISTS quality_inspection_id uuid,
  ADD COLUMN IF NOT EXISTS annual_certificate_id uuid, ADD COLUMN IF NOT EXISTS annual_allocation_id uuid,
  ADD COLUMN IF NOT EXISTS contract_attachment_id uuid, ADD COLUMN IF NOT EXISTS contract_hash text,
  ADD COLUMN IF NOT EXISTS source_type text, ADD COLUMN IF NOT EXISTS lot_number text, ADD COLUMN IF NOT EXISTS document_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_sd_quality_request ON sales_declarations (quality_inspection_request_id) WHERE quality_inspection_request_id IS NOT NULL;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS source_key text, ADD COLUMN IF NOT EXISTS source_event_id text;
