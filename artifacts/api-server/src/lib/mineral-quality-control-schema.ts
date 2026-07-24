import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the `mineral-quality-control` module (AI-265). Same idempotent
 * boot idiom as ensureQualityInspectionSchema / ensureFlow03Schema — creates
 * every `mqc_*` table up front with CREATE TABLE IF NOT EXISTS so dev boxes
 * that skip `pnpm db:push` still serve the routes. Mirrors
 * src/db/schema/mineral-quality-control.ts one-for-one.
 */
let ready: Promise<void> | null = null;

export function ensureMineralQualityControlSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;
    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[mineral-quality-control-schema] ${label} failed (soft)`);
      }
    };

    await run(
      "mqc_requests",
      `CREATE TABLE IF NOT EXISTS mqc_requests (
         id serial PRIMARY KEY,
         company_id integer,
         company_name varchar(255),
         sales_plan_id integer,
         year integer,
         period varchar(20),
         route varchar(100),
         vehicle varchar(100),
         border_gate varchar(100),
         transit_country varchar(100),
         destination_country varchar(100),
         buyer varchar(255),
         pit_price numeric(15,2),
         currency varchar(8) DEFAULT 'USD',
         appointment_at timestamp,
         workflow_code varchar(32) DEFAULT 'wf_mqc',
         current_step integer DEFAULT 1,
         status varchar(32) DEFAULT 'pending',
         rejection_reason text,
         quality_grade varchar(100),
         mineral_size varchar(100),
         moisture numeric(5,2),
         quality_reported_at timestamp,
         quality_reported_by_user_id integer,
         declaration_letter_no varchar(100),
         signed_document_url text,
         signer_name varchar(255),
         signed_at timestamp,
         submitted_by_user_id integer,
         created_at timestamp DEFAULT now(),
         updated_at timestamp DEFAULT now()
       )`,
    );

    await run(
      "mqc_attachments",
      `CREATE TABLE IF NOT EXISTS mqc_attachments (
         id serial PRIMARY KEY,
         request_id integer NOT NULL REFERENCES mqc_requests(id),
         file_url text NOT NULL,
         file_name varchar(255),
         uploaded_at timestamp DEFAULT now()
       )`,
    );

    await run(
      "mqc_payments",
      `CREATE TABLE IF NOT EXISTS mqc_payments (
         id serial PRIMARY KEY,
         request_id integer NOT NULL REFERENCES mqc_requests(id),
         amount numeric(15,2),
         currency varchar(8) DEFAULT 'USD',
         reference varchar(100),
         qr_payload text,
         qr_image_url text,
         provider varchar(50) DEFAULT 'dev',
         status varchar(32) DEFAULT 'pending',
         paid_at timestamp,
         created_at timestamp DEFAULT now()
       )`,
    );

    await run(
      "mqc_requests_company_idx",
      `CREATE INDEX IF NOT EXISTS mqc_requests_company_idx ON mqc_requests(company_id)`,
    );
    await run(
      "mqc_attachments_request_idx",
      `CREATE INDEX IF NOT EXISTS mqc_attachments_request_idx ON mqc_attachments(request_id)`,
    );
    await run(
      "mqc_payments_request_idx",
      `CREATE INDEX IF NOT EXISTS mqc_payments_request_idx ON mqc_payments(request_id)`,
    );
    await run(
      "mqc_payments_reference_idx",
      `CREATE UNIQUE INDEX IF NOT EXISTS mqc_payments_reference_idx ON mqc_payments(reference)`,
    );
  })();
  return ready;
}
