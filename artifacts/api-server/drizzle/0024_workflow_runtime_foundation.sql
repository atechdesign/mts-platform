-- Migration 0024 — Workflow v2 shared runtime foundation (Phase 0 / Task 0.2).
-- Six greenfield, additive tables underpinning every later flow (Annual Plan,
-- Quality Inspection, Movement Case). Purely additive: no legacy table/column is
-- touched. Mirrored at runtime by src/lib/workflow-runtime-schema.ts
-- (ensureWorkflowRuntimeSchema) so a cold/un-migrated DB self-heals on boot.
--
-- Timestamps are TIMESTAMP WITH TIME ZONE (payment/event ordering must be
-- timezone-safe). New PKs are UUID; FKs to legacy int/text tables keep their
-- legacy type and live in the later per-flow migrations, not here.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── workflow_events — append-only transition log ────────────────────────────
CREATE TABLE IF NOT EXISTS workflow_events (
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
);
CREATE INDEX IF NOT EXISTS idx_workflow_events_aggregate
  ON workflow_events (aggregate_type, aggregate_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_workflow_events_type
  ON workflow_events (event_type);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_events_idem
  ON workflow_events (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- ── workflow_outbox — transactional outbox for durable side effects ─────────
CREATE TABLE IF NOT EXISTS workflow_outbox (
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
);
-- event_key is the business dedupe key: enqueueing the same effect twice is a no-op.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_outbox_event_key
  ON workflow_outbox (event_key);
CREATE INDEX IF NOT EXISTS idx_workflow_outbox_claim
  ON workflow_outbox (status, available_at)
  WHERE status IN ('pending', 'processing');
CREATE INDEX IF NOT EXISTS idx_workflow_outbox_aggregate
  ON workflow_outbox (aggregate_type, aggregate_id);

-- ── payment_orders — provider-agnostic payment aggregate ────────────────────
CREATE TABLE IF NOT EXISTS payment_orders (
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
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_payment_orders_idem
  ON payment_orders (idempotency_key);
CREATE INDEX IF NOT EXISTS idx_payment_orders_entity
  ON payment_orders (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_status
  ON payment_orders (status, expires_at);
CREATE INDEX IF NOT EXISTS idx_payment_orders_company
  ON payment_orders (company_id);

-- ── payment_order_events — append-only provider evidence ────────────────────
CREATE TABLE IF NOT EXISTS payment_order_events (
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
);
CREATE INDEX IF NOT EXISTS idx_poe_order
  ON payment_order_events (payment_order_id, occurred_at);
-- Provider identifiers dedupe duplicate callbacks/polls into a single evidence row.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_poe_event
  ON payment_order_events (provider_event_id)
  WHERE provider_event_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_poe_txn
  ON payment_order_events (provider_transaction_ref)
  WHERE provider_transaction_ref IS NOT NULL;

-- ── document_sequences — concurrency-safe document numbering ─────────────────
CREATE TABLE IF NOT EXISTS document_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type text NOT NULL,
  year integer NOT NULL,
  counter integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_document_sequences_type_year
  ON document_sequences (doc_type, year);

-- ── workflow_attachments — private, hash-verified attachment registry ───────
CREATE TABLE IF NOT EXISTS workflow_attachments (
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
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_attachments_key
  ON workflow_attachments (storage_key);
CREATE INDEX IF NOT EXISTS idx_workflow_attachments_resource
  ON workflow_attachments (resource_type, resource_id, status);
CREATE INDEX IF NOT EXISTS idx_workflow_attachments_sha256
  ON workflow_attachments (sha256);

-- ── workflow_notifications — deduped per-recipient notifications ─────────────
CREATE TABLE IF NOT EXISTS workflow_notifications (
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
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_workflow_notifications_dedupe
  ON workflow_notifications (dedupe_key);
CREATE INDEX IF NOT EXISTS idx_workflow_notifications_recipient
  ON workflow_notifications (recipient_user_id, status, created_at);
