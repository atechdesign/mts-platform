-- Migration 0016: Mineral Ledger
-- ──────────────────────────────
-- Immutable, append-only ledger of national mineral movements. Every row
-- must cite a verifiable reference (WIM ticket / transport permit /
-- production report / sales declaration / manual adjustment). Corrections
-- are made by writing a new row whose original_transaction_id points to
-- the superseded row; the original is set to status='void' but is never
-- deleted.
--
-- This migration is the canonical source for the schema. The runtime
-- ensureSchema() in src/routes/mineral-ledger.ts also creates these
-- tables idempotently as a safety net for dev DBs that boot from
-- drizzle push without applying migrations.

CREATE TABLE IF NOT EXISTS mineral_ledger_transactions (
  transaction_id          UUID PRIMARY KEY,
  company_id              INTEGER NOT NULL,
  company_name            VARCHAR(255),
  project_id              INTEGER,
  project_name            VARCHAR(255),
  mineral_type            VARCHAR(120) NOT NULL,
  unit                    VARCHAR(32) NOT NULL DEFAULT 'ໂຕນ',
  qty_in                  NUMERIC(18, 3) NOT NULL DEFAULT 0,
  qty_out                 NUMERIC(18, 3) NOT NULL DEFAULT 0,
  net_balance             NUMERIC(18, 3) NOT NULL DEFAULT 0,
  reference_type          VARCHAR(32) NOT NULL,
  reference_doc_id        VARCHAR(120) NOT NULL,
  reference_url           TEXT,
  status                  VARCHAR(20) NOT NULL DEFAULT 'verified',
  flag_reason             TEXT,
  original_transaction_id UUID REFERENCES mineral_ledger_transactions(transaction_id),
  adjustment_reason       TEXT,
  notes                   TEXT,
  created_by              VARCHAR(255),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  occurred_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mlt_company       ON mineral_ledger_transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_mlt_project       ON mineral_ledger_transactions(project_id);
CREATE INDEX IF NOT EXISTS idx_mlt_mineral       ON mineral_ledger_transactions(mineral_type);
CREATE INDEX IF NOT EXISTS idx_mlt_status        ON mineral_ledger_transactions(status);
CREATE INDEX IF NOT EXISTS idx_mlt_occurred_at   ON mineral_ledger_transactions(occurred_at);
CREATE INDEX IF NOT EXISTS idx_mlt_reference_doc ON mineral_ledger_transactions(reference_doc_id);

-- Reservations: portions of stock earmarked for an active sale/transport.
-- Subtracted from current_stock to give "Available for Distribution".
CREATE TABLE IF NOT EXISTS mineral_ledger_reservations (
  id               SERIAL PRIMARY KEY,
  company_id       INTEGER NOT NULL,
  mineral_type     VARCHAR(120) NOT NULL,
  qty_reserved     NUMERIC(18, 3) NOT NULL DEFAULT 0,
  reference_doc_id VARCHAR(120),
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mlr_company  ON mineral_ledger_reservations(company_id);
CREATE INDEX IF NOT EXISTS idx_mlr_mineral  ON mineral_ledger_reservations(mineral_type);
