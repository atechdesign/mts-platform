import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the versioned shared formula plane (Phase 0 / Task 0.5, ADR 0006 E10).
 *
 * Same hand-written-idempotent-SQL + boot self-heal idiom as
 * ensureWorkflowRuntimeSchema: this repo applies schema changes with
 * `CREATE TABLE / INDEX / COLUMN IF NOT EXISTS` on boot so a cold/un-migrated DB
 * heals itself. Mirrors drizzle/0028_workflow_formula_versions.sql exactly and
 * MUST stay in lockstep with src/db/schema/workflow-formulas.ts.
 *
 * Purely additive:
 *   1. creates `workflow_formula_versions` + its indexes + the one-effective-
 *      published-version-per-module exclusion constraint (btree_gist);
 *   2. idempotently maps a valid *active* legacy annual fee formula into a
 *      published version 1 (with provenance) so the flag-gated annual flow keeps
 *      resolving a fee — the legacy `formulas` row is never mutated or deleted.
 *
 * The versioned-formula snapshot columns on `annual_plan_fee_assessments`
 * (formula_version_id / formula_version) are owned by ensureAnnualPlanSchema.
 */
let ready: Promise<void> | null = null;

export function ensureWorkflowFormulaSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[workflow-formula-schema] ${label} failed (soft)`);
      }
    };

    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    // btree_gist is needed for the tstzrange exclusion constraint below.
    await run("btree_gist", `CREATE EXTENSION IF NOT EXISTS btree_gist`);

    await run(
      "workflow_formula_versions",
      `CREATE TABLE IF NOT EXISTS workflow_formula_versions (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         module_key text NOT NULL,
         version integer NOT NULL,
         expression text NOT NULL,
         variables jsonb NOT NULL DEFAULT '[]'::jsonb,
         currency text,
         unit text,
         status text NOT NULL DEFAULT 'draft',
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
       )`,
    );
    await run(
      "workflow_formula_versions indexes",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_wfv_module_version
         ON workflow_formula_versions (module_key, version);
       CREATE INDEX IF NOT EXISTS idx_wfv_module_status
         ON workflow_formula_versions (module_key, status);
       CREATE INDEX IF NOT EXISTS idx_wfv_effective
         ON workflow_formula_versions (module_key, effective_from, effective_to);`,
    );
    // At most one PUBLISHED version effective at any instant per module. The
    // service also locks + checks overlap for a clear error; this is the DB backstop.
    await run(
      "workflow_formula_versions exclusion constraint",
      `DO $$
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
       END $$;`,
    );

    // NOTE: the versioned-formula snapshot columns on annual_plan_fee_assessments
    // (formula_version_id / formula_version) are healed by ensureAnnualPlanSchema
    // — that owns the table, so the ALTER can never race this concurrent self-heal.

    // Idempotent legacy → published v1 map (provenance preserved; source untouched).
    await run(
      "legacy annual fee formula → published v1",
      `INSERT INTO workflow_formula_versions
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
       LIMIT 1`,
    );

    logger.info(
      "[workflow-formula-schema] workflow_formula_versions ensured (+ fee-assessment snapshot columns)",
    );
  })().catch((err) => {
    ready = null;
    logger.warn(
      { err },
      "[workflow-formula-schema] ensureWorkflowFormulaSchema failed (soft)",
    );
  });
  return ready;
}
