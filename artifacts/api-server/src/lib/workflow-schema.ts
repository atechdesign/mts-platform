import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the Phase-1 workflow lineage/approval columns and
 * idempotency indexes (ADR 0005).
 *
 * This repo abandoned `drizzle-kit generate` after snapshot 0004 and applies
 * schema changes with hand-written idempotent SQL + runtime self-heal (see
 * ensureExtrasColumn in concession-projects.service.ts,
 * ensureSalesDeclarationApprovalCols in production.service.ts, ensurePermitSchema
 * in routes/permits.ts). This function follows that idiom for the whole
 * lineage foundation in one place. It mirrors drizzle/0021_workflow_lineage.sql
 * exactly, so a cold/un-migrated DB heals itself on boot and `db.select()`
 * (which now references the new columns) never 500s with "column ... does not
 * exist".
 *
 * Cached: runs once per process. Each statement group is wrapped in its own
 * try/catch so a single failure — e.g. a UNIQUE index blocked by legacy
 * duplicates, or a table absent in a given environment — never aborts boot or
 * the rest of the heal.
 */
let ready: Promise<void> | null = null;

export function ensureWorkflowLineageSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[workflow-schema] ${label} failed (soft)`);
      }
    };

    // ── Drizzle-managed tables ───────────────────────────────────────
    await run(
      "concession_projects.lineage",
      `ALTER TABLE concession_projects
         ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'approved',
         ADD COLUMN IF NOT EXISTS submitted_at timestamp,
         ADD COLUMN IF NOT EXISTS submitted_by_user_id integer,
         ADD COLUMN IF NOT EXISTS approved_at timestamp,
         ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
         ADD COLUMN IF NOT EXISTS rejected_at timestamp,
         ADD COLUMN IF NOT EXISTS rejection_reason text,
         ADD COLUMN IF NOT EXISTS business_verification_id integer,
         ADD COLUMN IF NOT EXISTS minerals_allowed jsonb DEFAULT '[]'::jsonb`,
    );
    await run(
      "quota_plans.concession_project_id",
      `ALTER TABLE quota_plans
         ADD COLUMN IF NOT EXISTS concession_project_id integer`,
    );
    await run(
      "quota_sales.concession_project_id",
      `ALTER TABLE quota_sales
         ADD COLUMN IF NOT EXISTS concession_project_id integer,
         ADD COLUMN IF NOT EXISTS lineage_status text,
         ADD COLUMN IF NOT EXISTS lineage_note text,
         ADD COLUMN IF NOT EXISTS lineage_reviewed_at timestamp`,
    );
    await run(
      "sales_declarations.lineage",
      `ALTER TABLE sales_declarations
         ADD COLUMN IF NOT EXISTS sales_plan_id integer,
         ADD COLUMN IF NOT EXISTS annual_quota_id integer,
         ADD COLUMN IF NOT EXISTS concession_project_id integer,
         ADD COLUMN IF NOT EXISTS calculation_id text,
         ADD COLUMN IF NOT EXISTS lineage_status text,
         ADD COLUMN IF NOT EXISTS lineage_note text,
         ADD COLUMN IF NOT EXISTS lineage_reviewed_at timestamp`,
    );
    await run(
      "tax_declarations.lineage",
      `DO $$
       BEGIN
         IF to_regclass('public.tax_declarations') IS NOT NULL THEN
           EXECUTE $sql$
             ALTER TABLE tax_declarations
               ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'approved',
               ADD COLUMN IF NOT EXISTS approved_at timestamp,
               ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
               ADD COLUMN IF NOT EXISTS calculation_id text,
               ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
               ADD COLUMN IF NOT EXISTS concession_project_id integer,
               ADD COLUMN IF NOT EXISTS company_id integer,
               ADD COLUMN IF NOT EXISTS ledger_transaction_id uuid,
               ADD COLUMN IF NOT EXISTS manifest_id text,
               ADD COLUMN IF NOT EXISTS plate text
           $sql$;
         END IF;
       END $$`,
    );
    // Per-truck tax (final-workflow §6): one tax_declaration per transport
    // manifest (truck) so qty_out / tax_amount are attributed per vehicle.
    await run(
      "mineral_ledger_transactions.per_truck",
      `DO $$
       BEGIN
         IF to_regclass('public.mineral_ledger_transactions') IS NOT NULL THEN
           EXECUTE $sql$
             ALTER TABLE mineral_ledger_transactions
               ADD COLUMN IF NOT EXISTS tax_amount numeric(16, 2),
               ADD COLUMN IF NOT EXISTS truck_plate text,
               ADD COLUMN IF NOT EXISTS stockyard_id integer,
               ADD COLUMN IF NOT EXISTS zone_id integer
           $sql$;
         END IF;
       END $$`,
    );
    await run(
      "transport_manifests.lineage",
      `ALTER TABLE transport_manifests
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
         ADD COLUMN IF NOT EXISTS zone_id integer`,
    );
    await run(
      "stockpile_transactions.references",
      `ALTER TABLE stockpile_transactions
         ADD COLUMN IF NOT EXISTS reference_type varchar(32),
         ADD COLUMN IF NOT EXISTS reference_doc_id varchar(120),
         ADD COLUMN IF NOT EXISTS manifest_id text,
         ADD COLUMN IF NOT EXISTS permit_id text`,
    );

    // ── Raw-SQL / pool tables (no Drizzle schema) ────────────────────
    await run(
      "calculations.lineage",
      `ALTER TABLE calculations
         ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
         ADD COLUMN IF NOT EXISTS source_type text DEFAULT 'manual_ocr',
         ADD COLUMN IF NOT EXISTS concession_project_id integer,
         ADD COLUMN IF NOT EXISTS sales_plan_id integer`,
    );
    await run(
      "permit_requests.lineage",
      `ALTER TABLE permit_requests
         ADD COLUMN IF NOT EXISTS sales_declaration_id integer,
         ADD COLUMN IF NOT EXISTS concession_project_id integer`,
    );
    // mineral_ledger_transactions already carries project_id, reference_type,
    // and reference_doc_id (created by ensureSchema in routes/mineral-ledger.ts).
    // Only the idempotency index below is new.

    // ── Idempotency indexes (D1/D2/D3) ───────────────────────────────
    // Partial WHERE clauses keep these safe against dirty legacy data:
    // new columns are NULL on legacy rows (so excluded), and the ledger
    // index is scoped to the tax_declaration reference type we control.
    await run(
      "idx uniq calc per sales_declaration",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_calc_sales_decl
         ON calculations(sales_declaration_id)
         WHERE sales_declaration_id IS NOT NULL`,
    );
    // Per-truck rebuild (final-workflow §5–6): one ໃບກຳກັບຂົນສົ່ງ carries N
    // trucks = N manifest rows that all share the same permit_id, so the old
    // one-manifest-per-permit unique index must go (manifests are keyed by
    // their own unique id; the per-permit auto-seed no longer runs on issue).
    await run(
      "drop uniq manifest per permit",
      `DROP INDEX IF EXISTS uniq_manifest_permit`,
    );
    await run(
      "idx uniq ledger per tax_declaration",
      `DO $$
       BEGIN
         IF to_regclass('public.mineral_ledger_transactions') IS NOT NULL THEN
           EXECUTE $sql$
             CREATE UNIQUE INDEX IF NOT EXISTS uniq_mlt_tax_ref
               ON mineral_ledger_transactions(reference_doc_id)
               WHERE reference_type = 'tax_declaration'
           $sql$;
         END IF;
       END $$`,
    );
    await run(
      "idx uniq active permit per calculation",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_permit_calc
         ON permit_requests(calculation_id)
         WHERE calculation_id IS NOT NULL
           AND status IN ('pending_review', 'pending_permit', 'in_transit', 'arrived_checkpoint')`,
    );
    // Per-truck tax (final-workflow §6): tax is now 1-per-manifest (truck),
    // so MANY tax rows legitimately share one permit_id. Drop the old
    // one-tax-per-permit unique index and enforce idempotency per manifest.
    await run(
      "drop uniq tax per permit",
      `DROP INDEX IF EXISTS uniq_tax_per_permit`,
    );
    await run(
      "idx uniq tax per manifest",
      `DO $$
       BEGIN
         IF to_regclass('public.tax_declarations') IS NOT NULL THEN
           EXECUTE $sql$
             CREATE UNIQUE INDEX IF NOT EXISTS uniq_tax_per_manifest
               ON tax_declarations(manifest_id)
               WHERE manifest_id IS NOT NULL
           $sql$;
         END IF;
       END $$`,
    );
    await run(
      "idx uniq stockpile per reference movement",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_stockpile_ref
         ON stockpile_transactions(reference_type, reference_doc_id, action)
         WHERE reference_type IS NOT NULL AND reference_doc_id IS NOT NULL`,
    );
    // NOTE: one-tax-per-permit is intentionally NOT a DB unique index yet —
    // tax_declarations.permit_id is populated on legacy rows and may already
    // contain duplicates. Phase 8 enforces it at the application layer
    // (SELECT-before-INSERT) and may add the constraint after a dedupe pass.

    // ── Helpful lookup indexes for the new lineage columns ───────────
    await run(
      "idx lineage lookups",
      `CREATE INDEX IF NOT EXISTS idx_sd_concession_project ON sales_declarations(concession_project_id);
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
       CREATE INDEX IF NOT EXISTS idx_spt_manifest ON stockpile_transactions(manifest_id);`,
    );

    // ── Per-truck cutover reconciliation ─────────────────────────────
    // The OLD flow auto-created ONE full-weight placeholder manifest per permit
    // (`ensureTransportManifestForPermit`, id `MNF-<permitId>`, status 'active',
    // no plate/driver/company_id) at e-permit issue. The per-truck rebuild
    // removed that step, but those orphan rows consume the permit's entire
    // declared weight — so the manifest-create picker shows every issued permit
    // as 0-remaining and refuses new per-truck manifests. Delete them once
    // (real per-truck manifests use `QTM-*` ids + a plate, so this is safe and
    // self-limiting: after the first boot none match).
    await run(
      "cleanup legacy MNF placeholder manifests",
      `DO $$
       BEGIN
         IF to_regclass('public.transport_manifests') IS NOT NULL
           AND EXISTS (
             SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'transport_manifests'
                AND column_name = 'status'
           )
           AND EXISTS (
             SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'transport_manifests'
                AND column_name = 'plate'
           )
           AND EXISTS (
             SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'transport_manifests'
                AND column_name = 'company_id'
           )
         THEN
           EXECUTE $sql$
             DELETE FROM transport_manifests
              WHERE id LIKE 'MNF-%'
                AND status = 'active'
                AND COALESCE(plate, '') = ''
                AND company_id IS NULL
           $sql$;
         END IF;
       END $$`,
    );

    logger.info(
      "[workflow-schema] Phase-1 lineage columns + idempotency indexes ensured",
    );
  })().catch((err) => {
    // Allow a retry on the next call rather than caching a rejected promise.
    ready = null;
    logger.warn(
      { err },
      "[workflow-schema] ensureWorkflowLineageSchema failed (soft)",
    );
  });
  return ready;
}
