-- Flow 04 (Phase 6 / Task 6.1) — scenario-based transport authorization.
-- Mirror of src/lib/transport-movement-schema.ts (boot self-heal). Additive only.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Versioned government scenario rules (direct_permit vs quality_required).
CREATE TABLE IF NOT EXISTS transport_scenario_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  priority integer NOT NULL DEFAULT 100,
  condition jsonb NOT NULL,
  outcome text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  effective_from timestamptz,
  effective_to timestamptz,
  published_by_user_id integer,
  definition_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_scenario_key_version
  ON transport_scenario_rules (key, version);
CREATE INDEX IF NOT EXISTS idx_scenario_status
  ON transport_scenario_rules (status, priority);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_scenario_published_key
  ON transport_scenario_rules (key) WHERE status = 'published';

-- Per-company movement request (the Flow 04 aggregate root).
CREATE TABLE IF NOT EXISTS transport_movement_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id integer,
  concession_project_id integer,
  annual_certificate_id uuid,
  annual_allocation_id uuid,
  quota_plan_id integer,
  sales_plan_id integer,
  mineral text,
  quantity numeric,
  unit text,
  origin text,
  destination text,
  destination_type text,
  checkpoint_id text,
  route text,
  transport_mode text,
  movement_date timestamptz,
  candidate_existing_sd_id integer,
  adoption_facts_hash text,
  status text NOT NULL DEFAULT 'draft',
  scenario_rule_key text,
  scenario_rule_version integer,
  scenario_outcome text,
  decision_input_hash text,
  decision_at timestamptz,
  adopted_case_id uuid,
  child_quality_request_id uuid,
  sales_declaration_id integer,
  movement_case_id uuid,
  tax_declaration_id text,
  payment_order_id uuid,
  permit_id text,
  lock_version integer NOT NULL DEFAULT 0,
  created_by_user_id integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_tmr_company
  ON transport_movement_requests (company_id, status);
CREATE INDEX IF NOT EXISTS idx_tmr_sales_plan
  ON transport_movement_requests (sales_plan_id);

-- Immutable per-revision snapshot/diff of a request.
CREATE TABLE IF NOT EXISTS transport_movement_request_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  revision_no integer NOT NULL,
  snapshot jsonb NOT NULL,
  diff jsonb,
  created_by_user_id integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_tmr_revision
  ON transport_movement_request_revisions (request_id, revision_no);

-- Make sales_plan_reservations source-aware (direct-permit vs standalone quality).
ALTER TABLE sales_plan_reservations
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'standalone_quality',
  ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid,
  ADD COLUMN IF NOT EXISTS consumed_by_type text,
  ADD COLUMN IF NOT EXISTS consumed_document_id text;
-- Transport reservations key on transport_movement_request_id and carry no quality
-- request_id at submit time; the UNIQUE still holds for the non-null quality rows.
ALTER TABLE sales_plan_reservations ALTER COLUMN request_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_reservation_transport_request
  ON sales_plan_reservations (transport_movement_request_id)
  WHERE transport_movement_request_id IS NOT NULL;

-- Task 6.3 — bind a quality-required request's ONE quality child to its parent.
ALTER TABLE quality_inspection_requests
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'standalone',
  ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qir_transport_parent
  ON quality_inspection_requests (transport_movement_request_id)
  WHERE transport_movement_request_id IS NOT NULL;

-- Task 6.4 — movement_cases source-awareness for the DIRECT transport path (no SD).
ALTER TABLE movement_cases
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'quality_sales_declaration',
  ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid;
ALTER TABLE movement_cases ALTER COLUMN sales_declaration_id DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_mc_transport_request
  ON movement_cases (transport_movement_request_id) WHERE transport_movement_request_id IS NOT NULL;
