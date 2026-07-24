import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the Workflow v2 shared runtime foundation (Phase 0 / Task 0.2).
 *
 * Follows the same hand-written-idempotent-SQL + runtime self-heal idiom as
 * ensureWorkflowLineageSchema (src/lib/workflow-schema.ts) and
 * ensureESignatureSchema (src/lib/esignature-schema.ts): this repo abandoned
 * `drizzle-kit generate` after snapshot 0004 and applies schema changes with
 * `CREATE TABLE / INDEX IF NOT EXISTS` on boot so a cold/un-migrated DB heals
 * itself and `db.select()` never 500s on a missing table/column.
 *
 * Mirrors drizzle/0024_workflow_runtime_foundation.sql exactly and MUST stay in
 * lockstep with src/db/schema/workflow-runtime.ts (columns) — the Drizzle
 * schema drives query types, this function drives the actual DDL.
 *
 * Purely additive: creates six brand-new tables and never touches legacy rows.
 * Each statement group is wrapped in its own try/catch so a single failure
 * never aborts boot or the rest of the heal. Cached: runs once per process.
 */
let ready: Promise<void> | null = null;

export function ensureWorkflowRuntimeSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[workflow-runtime-schema] ${label} failed (soft)`);
      }
    };

    // gen_random_uuid() is built-in on PG13+, but keep parity with 0023 for
    // older engines / fresh clusters that have not enabled it yet.
    await run("pgcrypto", `CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    // ── workflow_events — append-only transition log ─────────────────
    await run(
      "workflow_events",
      `CREATE TABLE IF NOT EXISTS workflow_events (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         aggregate_type text NOT NULL,
         aggregate_id text NOT NULL,
         event_type text NOT NULL,
         from_status text,
         to_status text,
         actor_type text NOT NULL DEFAULT 'user',
         actor_user_id integer,
         actor_role text,
         comment text,
         metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
         idempotency_key text,
         occurred_at timestamptz NOT NULL DEFAULT now(),
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await run(
      "workflow_events indexes",
      `CREATE INDEX IF NOT EXISTS idx_workflow_events_aggregate
         ON workflow_events (aggregate_type, aggregate_id, occurred_at);
       CREATE INDEX IF NOT EXISTS idx_workflow_events_type
         ON workflow_events (event_type);
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_events_idem
         ON workflow_events (idempotency_key)
         WHERE idempotency_key IS NOT NULL;`,
    );

    // ── workflow_outbox — transactional outbox ───────────────────────
    await run(
      "workflow_outbox",
      `CREATE TABLE IF NOT EXISTS workflow_outbox (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         event_key text NOT NULL,
         event_type text NOT NULL,
         aggregate_type text NOT NULL,
         aggregate_id text NOT NULL,
         payload jsonb NOT NULL DEFAULT '{}'::jsonb,
         status text NOT NULL DEFAULT 'pending',
         attempts integer NOT NULL DEFAULT 0,
         max_attempts integer NOT NULL DEFAULT 10,
         available_at timestamptz NOT NULL DEFAULT now(),
         locked_at timestamptz,
         locked_by text,
         last_error text,
         completed_at timestamptz,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await run(
      "workflow_outbox indexes",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_outbox_event_key
         ON workflow_outbox (event_key);
       CREATE INDEX IF NOT EXISTS idx_workflow_outbox_claim
         ON workflow_outbox (status, available_at)
         WHERE status IN ('pending', 'processing');
       CREATE INDEX IF NOT EXISTS idx_workflow_outbox_aggregate
         ON workflow_outbox (aggregate_type, aggregate_id);`,
    );

    // ── payment_orders — provider-agnostic payment aggregate ─────────
    await run(
      "payment_orders",
      `CREATE TABLE IF NOT EXISTS payment_orders (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         purpose text NOT NULL,
         entity_type text NOT NULL,
         entity_id text NOT NULL,
         company_id integer,
         provider text NOT NULL,
         idempotency_key text NOT NULL,
         amount numeric(20, 2) NOT NULL,
         currency text NOT NULL DEFAULT 'LAK',
         provider_reference text,
         provider_event_id text,
         qr_payload text,
         qr_url text,
         status text NOT NULL DEFAULT 'created',
         expires_at timestamptz,
         paid_at timestamptz,
         cancelled_at timestamptz,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         created_by text,
         updated_by text
       )`,
    );
    await run(
      "payment_orders indexes",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_payment_orders_idem
         ON payment_orders (idempotency_key);
       CREATE INDEX IF NOT EXISTS idx_payment_orders_entity
         ON payment_orders (entity_type, entity_id);
       CREATE INDEX IF NOT EXISTS idx_payment_orders_status
         ON payment_orders (status, expires_at);
       CREATE INDEX IF NOT EXISTS idx_payment_orders_company
         ON payment_orders (company_id);`,
    );

    // ── payment_order_events — append-only provider evidence ─────────
    await run(
      "payment_order_events",
      `CREATE TABLE IF NOT EXISTS payment_order_events (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         payment_order_id uuid NOT NULL REFERENCES payment_orders (id) ON DELETE CASCADE,
         source text NOT NULL,
         provider_event_id text,
         provider_transaction_ref text,
         normalized_status text NOT NULL,
         verification_result text NOT NULL,
         payload_hash text,
         amount numeric(20, 2),
         currency text,
         occurred_at timestamptz NOT NULL DEFAULT now(),
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await run(
      "payment_order_events indexes",
      `CREATE INDEX IF NOT EXISTS idx_poe_order
         ON payment_order_events (payment_order_id, occurred_at);
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_poe_event
         ON payment_order_events (provider_event_id)
         WHERE provider_event_id IS NOT NULL;
       CREATE UNIQUE INDEX IF NOT EXISTS uniq_poe_txn
         ON payment_order_events (provider_transaction_ref)
         WHERE provider_transaction_ref IS NOT NULL;`,
    );

    // ── document_sequences — concurrency-safe numbering ──────────────
    await run(
      "document_sequences",
      `CREATE TABLE IF NOT EXISTS document_sequences (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         doc_type text NOT NULL,
         year integer NOT NULL,
         counter integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    await run(
      "document_sequences index",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_document_sequences_type_year
         ON document_sequences (doc_type, year);`,
    );

    // ── workflow_attachments — private hash-verified registry ────────
    await run(
      "workflow_attachments",
      `CREATE TABLE IF NOT EXISTS workflow_attachments (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         resource_type text NOT NULL,
         resource_id text NOT NULL,
         kind text NOT NULL,
         storage_key text NOT NULL,
         original_filename text,
         mime_type text NOT NULL,
         byte_size integer NOT NULL,
         sha256 text NOT NULL,
         status text NOT NULL DEFAULT 'active',
         uploaded_by integer,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now(),
         deleted_at timestamptz,
         created_by text,
         updated_by text
       )`,
    );
    await run(
      "workflow_attachments indexes",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_attachments_key
         ON workflow_attachments (storage_key);
       CREATE INDEX IF NOT EXISTS idx_workflow_attachments_resource
         ON workflow_attachments (resource_type, resource_id, status);
       CREATE INDEX IF NOT EXISTS idx_workflow_attachments_sha256
         ON workflow_attachments (sha256);`,
    );

    // ── workflow_notifications — deduped per-recipient notifications ──
    await run(
      "workflow_notifications",
      `CREATE TABLE IF NOT EXISTS workflow_notifications (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         event_key text NOT NULL,
         recipient_user_id integer NOT NULL,
         aggregate_type text NOT NULL,
         aggregate_id text NOT NULL,
         company_id integer,
         locale text NOT NULL DEFAULT 'lo',
         title text NOT NULL,
         body text NOT NULL,
         deep_link jsonb,
         dedupe_key text NOT NULL,
         status text NOT NULL DEFAULT 'created',
         created_at timestamptz NOT NULL DEFAULT now(),
         read_at timestamptz
       )`,
    );
    await run(
      "workflow_notifications indexes",
      `CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_notifications_dedupe
         ON workflow_notifications (dedupe_key);
       CREATE INDEX IF NOT EXISTS idx_workflow_notifications_recipient
         ON workflow_notifications (recipient_user_id, status, created_at);`,
    );

    logger.info(
      "[workflow-runtime-schema] Workflow v2 runtime tables (events/outbox/payment/sequences/attachments) ensured",
    );
  })().catch((err) => {
    // Allow a retry on the next call rather than caching a rejected promise.
    ready = null;
    logger.warn(
      { err },
      "[workflow-runtime-schema] ensureWorkflowRuntimeSchema failed (soft)",
    );
  });
  return ready;
}
