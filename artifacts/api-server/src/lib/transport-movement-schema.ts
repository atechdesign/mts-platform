import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for Flow 04 (Phase 6 / Task 6.1) — scenario-based transport
 * authorization. Creates the versioned transport_scenario_rules registry, the
 * per-company transport_movement_requests aggregate and its immutable revisions,
 * and makes sales_plan_reservations SOURCE-AWARE so a direct-permit request can
 * hold/consume capacity distinctly from a standalone quality reservation.
 * Mirrors drizzle/0032_transport_movement_requests.sql. Every ALTER on an
 * existing table is soft-wrapped (additive only, never changes legacy behaviour).
 */
let ready: Promise<void> | null = null;

export function ensureTransportMovementSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;
    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[transport-movement-schema] ${label} failed (soft)`);
      }
    };

    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await run(
      "transport_scenario_rules",
      `CREATE TABLE IF NOT EXISTS transport_scenario_rules (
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
         ON transport_scenario_rules (status, priority);`,
    );
    // At most one PUBLISHED version per rule key (default-closed policy relies on
    // exactly-one live definition — see lib/transport-scenario-policy.ts).
    await run(
      "transport_scenario_rules.one_published",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_scenario_published_key
         ON transport_scenario_rules (key) WHERE status = 'published'`,
    );

    await run(
      "transport_movement_requests",
      `CREATE TABLE IF NOT EXISTS transport_movement_requests (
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
         ON transport_movement_requests (sales_plan_id);`,
    );

    await run(
      "transport_movement_request_revisions",
      `CREATE TABLE IF NOT EXISTS transport_movement_request_revisions (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         request_id uuid NOT NULL,
         revision_no integer NOT NULL,
         snapshot jsonb NOT NULL,
         diff jsonb,
         created_by_user_id integer,
         created_at timestamptz NOT NULL DEFAULT now()
       );
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_tmr_revision
         ON transport_movement_request_revisions (request_id, revision_no);`,
    );

    // sales_plan_reservations → source-aware. Existing rows default to the legacy
    // standalone-quality flow. A direct-permit request owns at most one reservation.
    await run(
      "sales_plan_reservations.source",
      `ALTER TABLE sales_plan_reservations
         ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'standalone_quality',
         ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid,
         ADD COLUMN IF NOT EXISTS consumed_by_type text,
         ADD COLUMN IF NOT EXISTS consumed_document_id text`,
    );
    // A transport reservation keys on transport_movement_request_id and has NO
    // quality request_id at submit time — so request_id must be nullable. (The
    // UNIQUE on request_id still holds for the non-null quality rows; a quality
    // child later adopts the row and sets request_id.)
    await run(
      "sales_plan_reservations.request_nullable",
      `ALTER TABLE sales_plan_reservations ALTER COLUMN request_id DROP NOT NULL`,
    );
    await run(
      "sales_plan_reservations.one_per_request",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_reservation_transport_request
         ON sales_plan_reservations (transport_movement_request_id)
         WHERE transport_movement_request_id IS NOT NULL`,
    );

    // Task 6.3 — a Flow 04 quality-required request spawns exactly ONE quality
    // child bound to its parent (source_type='transport_scenario'). Standalone
    // Flow 02 requests keep a null parent + their original source type. Additive.
    await run(
      "quality_inspection_requests.transport_parent",
      `ALTER TABLE quality_inspection_requests
         ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'standalone',
         ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid`,
    );
    await run(
      "quality_inspection_requests.one_child_per_parent",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_qir_transport_parent
         ON quality_inspection_requests (transport_movement_request_id)
         WHERE transport_movement_request_id IS NOT NULL`,
    );
  })();
  return ready;
}
