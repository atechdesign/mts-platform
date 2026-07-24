-- 0021_workflow_lineage.sql
--
-- Phase 1 of the canonical MTS workflow correction (ADR 0005):
-- adds lineage + approval + stockyard-routing columns and idempotency
-- indexes across the whole business chain so every downstream record can
-- be traced back to its source by FK (not by company name / TIN / shipment_id).
--
-- Idempotent and safe to re-run (ADD COLUMN IF NOT EXISTS / CREATE INDEX
-- IF NOT EXISTS). The same statements are mirrored at runtime by
-- src/lib/workflow-schema.ts (ensureWorkflowLineageSchema) so cold/dev DBs
-- self-heal on boot — this file is the canonical record for prod / manual apply.
--
-- Two persistence styles are covered:
--   * Drizzle-managed tables: concession_projects, quota_plans, quota_sales,
--     sales_declarations, tax_declarations, transport_manifests, stockpile_transactions
--   * Raw-SQL/pool tables (no Drizzle schema): calculations, permit_requests
--     (mineral_ledger_transactions already has project_id/reference_type/reference_doc_id)

BEGIN;

-- ── Drizzle-managed tables ─────────────────────────────────────────────
ALTER TABLE concession_projects
  ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS submitted_at timestamp,
  ADD COLUMN IF NOT EXISTS submitted_by_user_id integer,
  ADD COLUMN IF NOT EXISTS approved_at timestamp,
  ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
  ADD COLUMN IF NOT EXISTS rejected_at timestamp,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS business_verification_id integer,
  ADD COLUMN IF NOT EXISTS minerals_allowed jsonb DEFAULT '[]'::jsonb;

ALTER TABLE quota_plans
  ADD COLUMN IF NOT EXISTS concession_project_id integer;

ALTER TABLE quota_sales
  ADD COLUMN IF NOT EXISTS concession_project_id integer,
  ADD COLUMN IF NOT EXISTS lineage_status text,
  ADD COLUMN IF NOT EXISTS lineage_note text,
  ADD COLUMN IF NOT EXISTS lineage_reviewed_at timestamp;

ALTER TABLE sales_declarations
  ADD COLUMN IF NOT EXISTS sales_plan_id integer,
  ADD COLUMN IF NOT EXISTS annual_quota_id integer,
  ADD COLUMN IF NOT EXISTS concession_project_id integer,
  ADD COLUMN IF NOT EXISTS calculation_id text,
  ADD COLUMN IF NOT EXISTS lineage_status text,
  ADD COLUMN IF NOT EXISTS lineage_note text,
  ADD COLUMN IF NOT EXISTS lineage_reviewed_at timestamp;

ALTER TABLE tax_declarations
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS approved_at timestamp,
  ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
  ADD COLUMN IF NOT EXISTS calculation_id text,
  ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
  ADD COLUMN IF NOT EXISTS concession_project_id integer,
  ADD COLUMN IF NOT EXISTS company_id integer,
  ADD COLUMN IF NOT EXISTS ledger_transaction_id uuid;

ALTER TABLE transport_manifests
  ADD COLUMN IF NOT EXISTS permit_id text,
  ADD COLUMN IF NOT EXISTS calculation_id text,
  ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
  ADD COLUMN IF NOT EXISTS concession_project_id integer,
  ADD COLUMN IF NOT EXISTS company_id integer,
  ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS approved_at timestamp,
  ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
  ADD COLUMN IF NOT EXISTS arrived_at timestamp,
  ADD COLUMN IF NOT EXISTS closed_at timestamp,
  ADD COLUMN IF NOT EXISTS stockyard_transaction_id integer,
  ADD COLUMN IF NOT EXISTS origin_type text,
  ADD COLUMN IF NOT EXISTS destination_type text,
  ADD COLUMN IF NOT EXISTS stockyard_id integer,
  ADD COLUMN IF NOT EXISTS zone_id integer;

ALTER TABLE stockpile_transactions
  ADD COLUMN IF NOT EXISTS reference_type varchar(32),
  ADD COLUMN IF NOT EXISTS reference_doc_id varchar(120),
  ADD COLUMN IF NOT EXISTS manifest_id text,
  ADD COLUMN IF NOT EXISTS permit_id text;

-- ── Raw-SQL / pool tables ──────────────────────────────────────────────
ALTER TABLE calculations
  ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
  ADD COLUMN IF NOT EXISTS source_type text DEFAULT 'manual_ocr',
  ADD COLUMN IF NOT EXISTS concession_project_id integer,
  ADD COLUMN IF NOT EXISTS sales_plan_id integer;

ALTER TABLE permit_requests
  ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
  ADD COLUMN IF NOT EXISTS concession_project_id integer;

-- ── Idempotency indexes (partial = safe against dirty legacy data) ─────
CREATE UNIQUE INDEX IF NOT EXISTS uniq_calc_sales_decl
  ON calculations(sales_declaration_id)
  WHERE sales_declaration_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_manifest_permit
  ON transport_manifests(permit_id)
  WHERE permit_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_mlt_tax_ref
  ON mineral_ledger_transactions(reference_doc_id)
  WHERE reference_type = 'tax_declaration';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_stockpile_ref
  ON stockpile_transactions(reference_type, reference_doc_id, action)
  WHERE reference_type IS NOT NULL AND reference_doc_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'uniq_active_permit_calc'
  ) AND NOT EXISTS (
    SELECT 1
      FROM permit_requests
     WHERE calculation_id IS NOT NULL
       AND status IN ('pending_review', 'pending_permit', 'in_transit', 'arrived_checkpoint')
     GROUP BY calculation_id
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX uniq_active_permit_calc
      ON permit_requests(calculation_id)
      WHERE calculation_id IS NOT NULL
        AND status IN ('pending_review', 'pending_permit', 'in_transit', 'arrived_checkpoint');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'uniq_tax_per_permit'
  ) AND NOT EXISTS (
    SELECT 1
      FROM tax_declarations
     WHERE permit_id IS NOT NULL
     GROUP BY permit_id
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX uniq_tax_per_permit
      ON tax_declarations(permit_id)
      WHERE permit_id IS NOT NULL;
  END IF;
END $$;

-- ── Helpful lookup indexes for the new lineage columns ─────────────────
CREATE INDEX IF NOT EXISTS idx_sd_concession_project ON sales_declarations(concession_project_id);
CREATE INDEX IF NOT EXISTS idx_sd_sales_plan ON sales_declarations(sales_plan_id);
CREATE INDEX IF NOT EXISTS idx_sd_calculation ON sales_declarations(calculation_id);
CREATE INDEX IF NOT EXISTS idx_sd_lineage_status ON sales_declarations(lineage_status);
CREATE INDEX IF NOT EXISTS idx_calc_concession_project ON calculations(concession_project_id);
CREATE INDEX IF NOT EXISTS idx_calc_source_type ON calculations(source_type);
CREATE INDEX IF NOT EXISTS idx_permit_sales_decl ON permit_requests(sales_declaration_id);
CREATE INDEX IF NOT EXISTS idx_permit_concession_project ON permit_requests(concession_project_id);
CREATE INDEX IF NOT EXISTS idx_tm_permit ON transport_manifests(permit_id);
CREATE INDEX IF NOT EXISTS idx_tm_company ON transport_manifests(company_id);
CREATE INDEX IF NOT EXISTS idx_tm_concession_project ON transport_manifests(concession_project_id);
CREATE INDEX IF NOT EXISTS idx_tm_approval_status ON transport_manifests(approval_status);
CREATE INDEX IF NOT EXISTS idx_qs_lineage_status ON quota_sales(lineage_status);
CREATE INDEX IF NOT EXISTS idx_spt_reference_doc ON stockpile_transactions(reference_doc_id);
CREATE INDEX IF NOT EXISTS idx_spt_manifest ON stockpile_transactions(manifest_id);

COMMIT;
