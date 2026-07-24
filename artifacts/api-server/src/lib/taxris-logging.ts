import { pool } from "../db";

/**
 * Shared TaxRIS API logger — writes every outbound/inbound call to the
 * `taxris_api_logs` table (same table the Bearer sandbox uses). Best-effort:
 * a logging failure must never break the actual integration call, so all
 * errors are swallowed (console.warn only).
 */

let schemaReady: Promise<void> | null = null;

function sqlJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS taxris_api_logs (
          id serial PRIMARY KEY,
          environment text NOT NULL DEFAULT 'sandbox',
          direction text NOT NULL,
          method text NOT NULL,
          endpoint text NOT NULL,
          request_headers jsonb,
          request_body jsonb,
          response_status integer,
          response_body jsonb,
          error_message text,
          correlation_id text,
          created_at timestamp with time zone NOT NULL DEFAULT now()
        )
      `);
      await pool.query(`
        ALTER TABLE taxris_api_logs
          ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox',
          ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'outbound',
          ADD COLUMN IF NOT EXISTS method text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS endpoint text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS request_headers jsonb,
          ADD COLUMN IF NOT EXISTS request_body jsonb,
          ADD COLUMN IF NOT EXISTS response_status integer,
          ADD COLUMN IF NOT EXISTS response_body jsonb,
          ADD COLUMN IF NOT EXISTS error_message text,
          ADD COLUMN IF NOT EXISTS correlation_id text,
          ADD COLUMN IF NOT EXISTS created_at timestamp with time zone NOT NULL DEFAULT now()
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_api_logs_created_at
        ON taxris_api_logs(created_at DESC)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_api_logs_correlation
        ON taxris_api_logs(correlation_id)
      `);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}

export interface TaxRisLogInput {
  environment: string;
  direction: "outbound" | "inbound" | "polling";
  method: string;
  endpoint: string;
  requestHeaders?: unknown;
  requestBody?: unknown;
  responseStatus?: number | null;
  responseBody?: unknown;
  errorMessage?: string | null;
  correlationId?: string | null;
}

export async function logTaxRisApi(input: TaxRisLogInput): Promise<void> {
  try {
    await ensureSchema();
    await pool.query(
      `INSERT INTO taxris_api_logs
        (environment, direction, method, endpoint, request_headers, request_body,
         response_status, response_body, error_message, correlation_id)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8::jsonb,$9,$10)`,
      [
        input.environment,
        input.direction,
        input.method,
        input.endpoint,
        sqlJson(input.requestHeaders ?? null),
        sqlJson(input.requestBody ?? null),
        input.responseStatus ?? null,
        sqlJson(input.responseBody ?? null),
        input.errorMessage ?? null,
        input.correlationId ?? null,
      ],
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[taxris-logging] failed to persist log: ${message}`);
  }
}
