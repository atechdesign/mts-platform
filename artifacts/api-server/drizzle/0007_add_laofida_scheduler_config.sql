-- Persistent storage for LaoFIDA scheduler config.
-- Before this migration, scheduler settings (auto-sync on/off, schedule time,
-- years, stages) lived only in module-level variables in the API process,
-- so a server restart wiped any user-configured values back to defaults.
--
-- This table holds 1 row per job ("tax-pay-info" or "smarttax"). The scheduler
-- loads from it on startup and writes back on every settings change.
--
-- Run via: cd packages/db && pnpm push    (drizzle-kit push)
-- Or apply directly via psql: psql "$DATABASE_URL" -f drizzle/0007_add_laofida_scheduler_config.sql

CREATE TABLE IF NOT EXISTS "laofida_scheduler_config" (
  "job_type" text PRIMARY KEY NOT NULL,
  "auto_enabled" boolean NOT NULL DEFAULT true,
  "schedule_hour" integer NOT NULL DEFAULT 2,
  "schedule_minute" integer NOT NULL DEFAULT 0,
  "years" jsonb NOT NULL DEFAULT '[2024,2025,2026]'::jsonb,
  "stages" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Seed default rows so the scheduler has something to load on first boot.
INSERT INTO "laofida_scheduler_config" ("job_type", "schedule_hour", "schedule_minute")
VALUES
  ('tax-pay-info', 2, 0),
  ('smarttax', 3, 0)
ON CONFLICT ("job_type") DO NOTHING;
