import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for Flow 03 Movement Case (ADR 0006 E5, Phase 5 / Task 5.1).
 * Creates the new movement_cases / obligation_certificates / gps_trip_bindings
 * tables and adds ADDITIVE columns to the existing Flow 03 tables so the case
 * projection can link them — never changing legacy behaviour. Mirrors
 * drizzle/0027_movement_case_flow.sql. Each ALTER on a legacy table is soft-
 * wrapped (absent in some envs). NOT VALID FKs are deferred to Phase 7.
 */
let ready: Promise<void> | null = null;

export function ensureFlow03Schema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;
    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[flow03-schema] ${label} failed (soft)`);
      }
    };

    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    await run(
      "movement_cases",
      `CREATE TABLE IF NOT EXISTS movement_cases (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         sales_declaration_id integer NOT NULL UNIQUE,
         company_id integer,
         concession_project_id integer,
         annual_plan_application_id uuid,
         quota_plan_id integer,
         sales_plan_id integer,
         quality_inspection_request_id uuid,
         calculation_id text,
         permit_id text,
         obligation_certificate_id uuid,
         legal_status text NOT NULL DEFAULT 'awaiting_calculation',
         fiscal_status text NOT NULL DEFAULT 'not_assessed',
         physical_status text NOT NULL DEFAULT 'planned',
         version integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         created_by text,
         updated_by text
       );
       CREATE INDEX IF NOT EXISTS idx_mc_company ON movement_cases (company_id);
       CREATE INDEX IF NOT EXISTS idx_mc_calculation ON movement_cases (calculation_id);
       CREATE INDEX IF NOT EXISTS idx_mc_permit ON movement_cases (permit_id);`,
    );

    await run(
      "obligation_certificates",
      `CREATE TABLE IF NOT EXISTS obligation_certificates (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         calculation_id text NOT NULL UNIQUE,
         document_number text UNIQUE,
         paid_reference text,
         status text NOT NULL DEFAULT 'issued',
         signer_user_id integer,
         signer_name text,
         signer_role text,
         signature_image text,
         stamp_image text,
         payload jsonb,
         document_hash text,
         verification_token_hash text,
         storage_key text,
         attachment_id uuid,
         issued_at timestamptz,
         revoked_at timestamptz,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         created_by text
       );
       CREATE INDEX IF NOT EXISTS idx_obl_status ON obligation_certificates (status);`,
    );

    // Task 5.4/6.4 — shared movement E-Permit issuer target (mirrors 0030).
    await run(
      "movement_epermits",
      `CREATE TABLE IF NOT EXISTS movement_epermits (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         movement_case_id uuid NOT NULL UNIQUE,
         document_number text UNIQUE,
         status text NOT NULL DEFAULT 'issued',
         signer_user_id integer,
         signer_name text,
         signer_role text,
         signature_image text,
         stamp_image text,
         payload jsonb,
         document_hash text,
         verification_token_hash text,
         issued_at timestamptz,
         revoked_at timestamptz,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         created_by text
       );
       CREATE INDEX IF NOT EXISTS idx_mep_status ON movement_epermits (status);`,
    );

    await run(
      "gps_trip_bindings",
      `CREATE TABLE IF NOT EXISTS gps_trip_bindings (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         manifest_id text NOT NULL,
         device_id text NOT NULL,
         active boolean NOT NULL DEFAULT true,
         started_at timestamptz NOT NULL DEFAULT now(),
         ended_at timestamptz,
         created_at timestamptz NOT NULL DEFAULT now()
       );
       CREATE INDEX IF NOT EXISTS idx_gtb_manifest ON gps_trip_bindings (manifest_id, active);`,
    );

    // ── Additive columns on existing Flow 03 tables (soft) ──────────
    await run(
      "calculations.flow03",
      `ALTER TABLE calculations
         ADD COLUMN IF NOT EXISTS row_version integer NOT NULL DEFAULT 0,
         ADD COLUMN IF NOT EXISTS input_hash text,
         ADD COLUMN IF NOT EXISTS workflow_definition_id integer,
         ADD COLUMN IF NOT EXISTS workflow_version integer,
         ADD COLUMN IF NOT EXISTS workflow_hash text,
         ADD COLUMN IF NOT EXISTS current_step_key text`,
    );
    await run(
      "permit_requests.flow03",
      `ALTER TABLE permit_requests
         ADD COLUMN IF NOT EXISTS movement_case_id uuid,
         ADD COLUMN IF NOT EXISTS issuance_status text`,
    );
    await run(
      "transport_manifests.flow03",
      `ALTER TABLE transport_manifests
         ADD COLUMN IF NOT EXISTS movement_case_id uuid,
         ADD COLUMN IF NOT EXISTS movement_status text,
         ADD COLUMN IF NOT EXISTS movement_version integer NOT NULL DEFAULT 0,
         ADD COLUMN IF NOT EXISTS departed_at timestamptz,
         ADD COLUMN IF NOT EXISTS destination_arrived_at timestamptz`,
    );
    await run(
      "approval_otp_challenges.flow03",
      `ALTER TABLE approval_otp_challenges
         ADD COLUMN IF NOT EXISTS step_key text,
         ADD COLUMN IF NOT EXISTS expected_entity_version integer,
         ADD COLUMN IF NOT EXISTS input_hash text`,
    );
    await run(
      "gps_points.flow03",
      `DO $$
       BEGIN
         IF to_regclass('public.gps_points') IS NOT NULL THEN
           EXECUTE $sql$
             ALTER TABLE gps_points
               ADD COLUMN IF NOT EXISTS manifest_id text,
               ADD COLUMN IF NOT EXISTS provider_event_id text
           $sql$;
         END IF;
       END $$`,
    );
    // Task 5.5 — device credential (HMAC secret) + provider-event dedup so GPS
    // ingest can be proven to come from registered hardware, not a user JWT.
    await run(
      "gps_devices.secret",
      `DO $$
       BEGIN
         IF to_regclass('public.gps_devices') IS NOT NULL THEN
           EXECUTE $sql$
             ALTER TABLE gps_devices ADD COLUMN IF NOT EXISTS device_secret text
           $sql$;
         END IF;
       END $$`,
    );
    await run(
      "gps_points.dedup",
      `DO $$
       BEGIN
         IF to_regclass('public.gps_points') IS NOT NULL THEN
           EXECUTE $sql$
             CREATE UNIQUE INDEX IF NOT EXISTS uniq_gps_provider_event
               ON gps_points (provider_event_id) WHERE provider_event_id IS NOT NULL
           $sql$;
         END IF;
       END $$`,
    );
    await run(
      "approval_workflows.flow03",
      `ALTER TABLE approval_workflows
         ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
         ADD COLUMN IF NOT EXISTS definition_hash text,
         ADD COLUMN IF NOT EXISTS workflow_state text DEFAULT 'published'`,
    );
    // Task 5.4 — OBL signer snapshot uniformity with movement_epermits (for DBs
    // where obligation_certificates predates these columns).
    await run(
      "obligation_certificates.signer_cols",
      `ALTER TABLE obligation_certificates
         ADD COLUMN IF NOT EXISTS signer_role text,
         ADD COLUMN IF NOT EXISTS verification_token_hash text`,
    );
    // Task 6.4 — movement_cases source-awareness for the DIRECT transport path.
    // A direct-source case has NO Sales Declaration (no quality/calc), so
    // sales_declaration_id must be nullable; existing rows default to the quality
    // source and keep their SD (UNIQUE still holds for the non-null quality rows).
    await run(
      "movement_cases.transport_source",
      `ALTER TABLE movement_cases
         ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'quality_sales_declaration',
         ADD COLUMN IF NOT EXISTS transport_movement_request_id uuid`,
    );
    await run(
      "movement_cases.sd_nullable",
      `ALTER TABLE movement_cases ALTER COLUMN sales_declaration_id DROP NOT NULL`,
    );
    await run(
      "movement_cases.uniq_transport_request",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_mc_transport_request
         ON movement_cases (transport_movement_request_id) WHERE transport_movement_request_id IS NOT NULL`,
    );

    logger.info("[flow03-schema] Movement Case tables + additive Flow 03 columns ensured");
  })().catch((err) => {
    ready = null;
    logger.warn({ err }, "[flow03-schema] ensureFlow03Schema failed (soft)");
  });
  return ready;
}
