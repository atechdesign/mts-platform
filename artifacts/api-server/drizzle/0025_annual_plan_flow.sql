-- Migration 0025 — Flow 01 Annual Plan aggregate + payment + certificate (ADR 0006).
-- Creates every Flow 01 table up front (drafts, revisions, reviews, allocations,
-- fee assessments, signing authorities, certificates); later Phase-1 tasks build
-- services on this additive schema. Purely additive — the only legacy touch is
-- additive columns on quota_plans. Mirrored at runtime by
-- src/lib/annual-plan-schema.ts (ensureAnnualPlanSchema).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── annual_plan_applications ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id integer NOT NULL,
  concession_project_id integer NOT NULL,
  plan_year integer NOT NULL,
  current_revision_no integer NOT NULL DEFAULT 0,
  lock_version integer NOT NULL DEFAULT 0,
  review_status text NOT NULL DEFAULT 'draft',
  workflow_id integer,
  current_step integer NOT NULL DEFAULT 0,
  decision_reason text,
  current_payment_order_id uuid,
  current_certificate_id uuid,
  submitted_at timestamptz,
  submitted_by_user_id integer,
  reviewed_at timestamptz,
  reviewed_by_user_id integer,
  cancelled_at timestamptz,
  cancelled_by_user_id integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  created_by text,
  updated_by text
);
CREATE INDEX IF NOT EXISTS idx_apa_company ON annual_plan_applications (company_id);
CREATE INDEX IF NOT EXISTS idx_apa_project ON annual_plan_applications (concession_project_id);
CREATE INDEX IF NOT EXISTS idx_apa_review_status ON annual_plan_applications (review_status);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_apa_active
  ON annual_plan_applications (company_id, concession_project_id, plan_year)
  WHERE review_status NOT IN ('rejected', 'cancelled') AND deleted_at IS NULL;

-- ── annual_plan_drafts ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_lock_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── annual_plan_revisions (immutable) ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  revision_no integer NOT NULL,
  snapshot jsonb NOT NULL,
  changed_fields jsonb,
  change_summary text,
  content_hash text,
  submitted_by_user_id integer,
  submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_apr_application_revision
  ON annual_plan_revisions (application_id, revision_no);

-- ── annual_plan_reviews (immutable) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  revision_no integer NOT NULL,
  decision text NOT NULL,
  reason text,
  field_annotations jsonb,
  reviewer_user_id integer,
  reviewer_department text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_aprv_application ON annual_plan_reviews (application_id, revision_no);

-- ── annual_plan_allocations ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  mineral_normalized text NOT NULL,
  mineral_label text,
  unit text NOT NULL,
  period_id text NOT NULL,
  requested_quantity numeric(20, 3) NOT NULL,
  approved_quantity numeric(20, 3),
  active boolean NOT NULL DEFAULT true,
  quota_plan_id integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_apal_application ON annual_plan_allocations (application_id);
CREATE INDEX IF NOT EXISTS idx_apal_quota_plan ON annual_plan_allocations (quota_plan_id);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_apal_active_key
  ON annual_plan_allocations (application_id, mineral_normalized, period_id)
  WHERE active = true;

-- ── annual_plan_fee_assessments (immutable) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_fee_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  revision_no integer NOT NULL,
  formula_id integer,
  formula_code text,
  formula_snapshot text,
  formula_hash text,
  input_variables jsonb,
  amount numeric(20, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'LAK',
  assessed_by_user_id integer,
  assessed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_apfa_application ON annual_plan_fee_assessments (application_id, revision_no);

-- ── document_signing_authorities ────────────────────────────────────────────
-- The non-overlapping-range EXCLUDE constraint (btree_gist) is added in Task 1.4;
-- until then the service checks overlap under a row lock.
CREATE TABLE IF NOT EXISTS document_signing_authorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  signer_user_id integer NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text,
  updated_by text
);
CREATE INDEX IF NOT EXISTS idx_dsa_scope ON document_signing_authorities (scope, active);

-- ── annual_plan_certificates ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS annual_plan_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
  certificate_number text UNIQUE,
  payload jsonb,
  version integer NOT NULL DEFAULT 1,
  signer_user_id integer,
  signer_name text,
  signer_role text,
  signature_image text,
  stamp_image text,
  document_hash text,
  signature_hash text,
  verification_token_hash text,
  storage_key text,
  attachment_id uuid,
  status text NOT NULL DEFAULT 'not_ready',
  issued_at timestamptz,
  failed_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by text,
  updated_by text
);
CREATE INDEX IF NOT EXISTS idx_apc_status ON annual_plan_certificates (status);
CREATE INDEX IF NOT EXISTS idx_apc_verification ON annual_plan_certificates (verification_token_hash);

-- ── quota_plans backlink (additive) ─────────────────────────────────────────
ALTER TABLE quota_plans
  ADD COLUMN IF NOT EXISTS annual_plan_application_id uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by text,
  ADD COLUMN IF NOT EXISTS updated_by text;
CREATE INDEX IF NOT EXISTS idx_qp_annual_application ON quota_plans (annual_plan_application_id);
-- v2 quota: one quota_plan per application + normalized mineral.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qp_annual_mineral
  ON quota_plans (annual_plan_application_id, mineral_type)
  WHERE annual_plan_application_id IS NOT NULL;
