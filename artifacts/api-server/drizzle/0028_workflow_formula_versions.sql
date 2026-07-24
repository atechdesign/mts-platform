-- 0028_workflow_formula_versions.sql
-- Workflow v2 — Phase 0 / Task 0.5 (ADR 0006 E10): versioned, module-scoped
-- shared formula plane. Additive only; mirrors src/lib/workflow-formula-schema.ts
-- (the authoritative boot self-heal). Never mutates or deletes legacy `formulas`.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS workflow_formula_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_key text NOT NULL,
  version integer NOT NULL,
  expression text NOT NULL,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  currency text,
  unit text,
  status text NOT NULL DEFAULT 'draft',      -- draft | published | retired
  effective_from timestamptz,
  effective_to timestamptz,
  supersedes_id uuid,
  content_hash text NOT NULL,
  published_by_user_id integer,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  created_by text,
  updated_by text
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_wfv_module_version
  ON workflow_formula_versions (module_key, version);
CREATE INDEX IF NOT EXISTS idx_wfv_module_status
  ON workflow_formula_versions (module_key, status);
CREATE INDEX IF NOT EXISTS idx_wfv_effective
  ON workflow_formula_versions (module_key, effective_from, effective_to);

-- At most one PUBLISHED version effective at any instant per module.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'excl_wfv_effective_published'
  ) THEN
    ALTER TABLE workflow_formula_versions
      ADD CONSTRAINT excl_wfv_effective_published
      EXCLUDE USING gist (
        module_key WITH =,
        tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
      ) WHERE (status = 'published' AND deleted_at IS NULL);
  END IF;
END $$;

-- Versioned formula snapshot columns on the immutable fee assessment.
ALTER TABLE annual_plan_fee_assessments
  ADD COLUMN IF NOT EXISTS formula_version_id uuid;
ALTER TABLE annual_plan_fee_assessments
  ADD COLUMN IF NOT EXISTS formula_version integer;

-- Map a valid active legacy annual fee formula into a published version 1
-- (provenance preserved). Idempotent; the legacy `formulas` row is untouched.
INSERT INTO workflow_formula_versions
  (module_key, version, expression, variables, currency, unit, status,
   effective_from, content_hash, created_by)
SELECT
  'annual_plan_certificate_fee', 1, f.formula,
  '[]'::jsonb, 'LAK', NULL, 'published',
  COALESCE(f.created_at, now()),
  encode(digest(coalesce(f.formula, ''), 'sha256'), 'hex'),
  'migration:0028'
FROM formulas f
WHERE f.module_id = 'annual_plan_certificate_fee'
  AND f.is_active = true
  AND f.formula IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM workflow_formula_versions w
    WHERE w.module_key = 'annual_plan_certificate_fee'
  )
ORDER BY f.updated_at DESC NULLS LAST
LIMIT 1;
