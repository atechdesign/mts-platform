-- Atech-design merge (PR #66) introduced three new tables in mts_database_v5.sql
-- that previously had no Drizzle schema or migration. Without this migration,
-- the web pages that read/write them (TransportManifestPage, E-Permit scanning,
-- market-price lookups) will hit "relation does not exist" against any DB that
-- was built from v4 or earlier.
--
-- Tables added:
--   - transport_manifests       — single-row-per-shipment ledger (id text PK)
--   - checkpoint_scan_logs      — append-only log of every QR/barcode scan at a checkpoint
--   - market_prices             — external mineral price reference cache
--
-- Run via: cd packages/db && pnpm push    (drizzle-kit push)
-- Or apply directly via psql: psql "$DATABASE_URL" -f drizzle/0008_add_atech_design_tables.sql

CREATE TABLE IF NOT EXISTS "transport_manifests" (
  "id" text PRIMARY KEY NOT NULL,
  "company" text,
  "mineral" text,
  "plate" text,
  "driver" text,
  "e_permit_ref" text,
  "origin" text,
  "destination" text,
  "checkpoint_id" text,
  "declared_weight" numeric,
  "actual_weight" numeric,
  "status" text DEFAULT 'active',
  "qr_code" text,
  "notes" text,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "checkpoint_scan_logs" (
  "id" serial PRIMARY KEY NOT NULL,
  "manifest_id" text,
  "officer_name" text,
  "checkpoint_name" text,
  "scan_type" text,
  "plate" text,
  "result" text,
  "notes" text,
  "scanned_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "market_prices" (
  "id" serial PRIMARY KEY NOT NULL,
  "mineral_code" text NOT NULL,
  "mineral_name" text,
  "price_usd" numeric,
  "unit" text DEFAULT 'ton',
  "source" text,
  "fetched_at" timestamp DEFAULT now()
);
