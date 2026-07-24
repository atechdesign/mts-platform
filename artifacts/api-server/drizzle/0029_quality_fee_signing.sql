-- 0029_quality_fee_signing.sql
-- Flow 02 — Phase 3 / Task 3.5: quality inspection fee assessment. Additive after
-- the applied 0026 quality core and formula migration 0028; NEVER rewrite 0026.
-- Mirrors the boot self-heal in src/lib/quality-inspection-schema.ts.
--
-- NOTE: the technical-signing / payment-order columns and the signed-result
-- artifact are added in a later slice of this migration as those services ship.

CREATE TABLE IF NOT EXISTS quality_inspection_fee_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL,
  request_id uuid NOT NULL,
  outcome text NOT NULL,               -- passed | failed (both assessed)
  formula_version_id uuid,
  formula_version integer,
  formula_expression text,
  formula_hash text,
  input_variables jsonb,
  amount numeric(20, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'LAK',
  assessed_by_user_id integer,
  assessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_qifa_inspection
  ON quality_inspection_fee_assessments (inspection_id);
CREATE INDEX IF NOT EXISTS idx_qifa_request
  ON quality_inspection_fee_assessments (request_id);

-- Quality-fee payment child backlink on the request (payment slice).
ALTER TABLE quality_inspection_requests
  ADD COLUMN IF NOT EXISTS quality_payment_order_id uuid;

-- Three assay measurement-group snapshots + technical auto-sign on the result.
ALTER TABLE quality_inspections
  ADD COLUMN IF NOT EXISTS measurement_groups jsonb,
  ADD COLUMN IF NOT EXISTS signature_status text NOT NULL DEFAULT 'unsigned',
  ADD COLUMN IF NOT EXISTS signing_authority_id uuid,
  ADD COLUMN IF NOT EXISTS signer_user_id integer,
  ADD COLUMN IF NOT EXISTS signer_name text,
  ADD COLUMN IF NOT EXISTS signer_role text,
  ADD COLUMN IF NOT EXISTS signature_image text,
  ADD COLUMN IF NOT EXISTS stamp_image text,
  ADD COLUMN IF NOT EXISTS unsigned_hash text,
  ADD COLUMN IF NOT EXISTS signed_hash text,
  ADD COLUMN IF NOT EXISTS signed_artifact_key text,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz;
