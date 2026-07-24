import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the Flow 01 Annual Plan schema (ADR 0006, Phase 1 / Task 1.1).
 *
 * Mirrors drizzle/0025_annual_plan_flow.sql — creates every Flow 01 table up
 * front and adds the additive quota_plans backlink. Same idempotent-SQL + boot
 * self-heal idiom as the other ensure*(); each statement group soft-fails on its
 * own. Kept column-for-column consistent with src/db/schema/annual-plans.ts.
 */
let ready: Promise<void> | null = null;

export function ensureAnnualPlanSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[annual-plan-schema] ${label} failed (soft)`);
      }
    };

    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await run(
      "annual_plan_applications",
      `CREATE TABLE IF NOT EXISTS annual_plan_applications (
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
       -- Stage 2: authorized fee override (additive for existing DBs).
       ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount numeric(20, 2);
       ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_currency text;
       ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_reason text;
       ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_set_by_user_id integer;
       ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_set_at timestamptz;`,
    );

    await run(
      "annual_plan_drafts",
      `CREATE TABLE IF NOT EXISTS annual_plan_drafts (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         application_id uuid NOT NULL UNIQUE REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
         payload jsonb NOT NULL DEFAULT '{}'::jsonb,
         draft_lock_version integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    );

    await run(
      "annual_plan_revisions",
      `CREATE TABLE IF NOT EXISTS annual_plan_revisions (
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
         ON annual_plan_revisions (application_id, revision_no);`,
    );

    await run(
      "annual_plan_reviews",
      `CREATE TABLE IF NOT EXISTS annual_plan_reviews (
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
       CREATE INDEX IF NOT EXISTS idx_aprv_application ON annual_plan_reviews (application_id, revision_no);`,
    );

    await run(
      "annual_plan_allocations",
      `CREATE TABLE IF NOT EXISTS annual_plan_allocations (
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
         WHERE active = true;`,
    );

    await run(
      "annual_plan_fee_assessments",
      `CREATE TABLE IF NOT EXISTS annual_plan_fee_assessments (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         application_id uuid NOT NULL REFERENCES annual_plan_applications (id) ON DELETE CASCADE,
         revision_no integer NOT NULL,
         formula_id integer,
         formula_code text,
         formula_snapshot text,
         formula_hash text,
         formula_version_id uuid,
         formula_version integer,
         input_variables jsonb,
         amount numeric(20, 2) NOT NULL,
         currency text NOT NULL DEFAULT 'LAK',
         assessed_by_user_id integer,
         assessed_at timestamptz NOT NULL DEFAULT now()
       );
       -- Task 0.5: versioned-formula snapshot columns (additive for existing DBs).
       ALTER TABLE annual_plan_fee_assessments ADD COLUMN IF NOT EXISTS formula_version_id uuid;
       ALTER TABLE annual_plan_fee_assessments ADD COLUMN IF NOT EXISTS formula_version integer;
       CREATE INDEX IF NOT EXISTS idx_apfa_application ON annual_plan_fee_assessments (application_id, revision_no);`,
    );

    await run(
      "document_signing_authorities",
      `CREATE TABLE IF NOT EXISTS document_signing_authorities (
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
       CREATE INDEX IF NOT EXISTS idx_dsa_scope ON document_signing_authorities (scope, active);`,
    );

    await run(
      "annual_plan_certificates",
      `CREATE TABLE IF NOT EXISTS annual_plan_certificates (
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
       CREATE INDEX IF NOT EXISTS idx_apc_verification ON annual_plan_certificates (verification_token_hash);`,
    );

    await run(
      "quota_plans annual backlink",
      `ALTER TABLE quota_plans
         ADD COLUMN IF NOT EXISTS annual_plan_application_id uuid,
         ADD COLUMN IF NOT EXISTS updated_at timestamptz,
         ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
         ADD COLUMN IF NOT EXISTS created_by text,
         ADD COLUMN IF NOT EXISTS updated_by text;
       CREATE INDEX IF NOT EXISTS idx_qp_annual_application ON quota_plans (annual_plan_application_id);
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_qp_annual_mineral
         ON quota_plans (annual_plan_application_id, mineral_type)
         WHERE annual_plan_application_id IS NOT NULL;`,
    );

    logger.info(
      "[annual-plan-schema] Flow 01 annual plan tables + quota_plans backlink ensured",
    );
  })().catch((err) => {
    ready = null;
    logger.warn({ err }, "[annual-plan-schema] ensureAnnualPlanSchema failed (soft)");
  });
  return ready;
}
