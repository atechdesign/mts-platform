-- 0010_add_company_id_to_system_users.sql
--
-- Adds a real relational link `system_users.company_id -> companies.id`, plus a
-- one-time backfill of existing rows using the same heuristic that
-- src/lib/resolve-company.ts used at runtime (email match first, then exact
-- company-name match). After this runs, company scoping is enforced by the FK
-- instead of fuzzy text matching.
--
-- Idempotent and safe to run more than once. If you use `npm run db:push`,
-- that adds the column + FK from the schema; this file then only needs to do
-- the data backfill — but it re-creates the column/FK/index defensively in
-- case it is applied stand-alone.

BEGIN;

-- 1. Column (no-op if db:push already created it)
ALTER TABLE system_users
  ADD COLUMN IF NOT EXISTS company_id integer;

-- 2. Foreign key constraint (guarded — ADD CONSTRAINT has no IF NOT EXISTS)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'system_users_company_id_companies_id_fk'
  ) THEN
    ALTER TABLE system_users
      ADD CONSTRAINT system_users_company_id_companies_id_fk
      FOREIGN KEY (company_id) REFERENCES companies(id);
  END IF;
END $$;

-- 3. Index for the company-scoped WHERE company_id = ? lookups
CREATE INDEX IF NOT EXISTS idx_system_users_company_id
  ON system_users (company_id);

-- 4a. Backfill by email match (most reliable): companies.email == users.email
UPDATE system_users su
SET company_id = c.id
FROM companies c
WHERE su.company_id IS NULL
  AND su.email IS NOT NULL
  AND su.email <> ''
  AND lower(c.email) = lower(su.email);

-- 4b. Backfill fallback by exact company-name match for rows still unmatched
UPDATE system_users su
SET company_id = c.id
FROM companies c
WHERE su.company_id IS NULL
  AND su.company_name IS NOT NULL
  AND su.company_name <> ''
  AND c.name_lao = su.company_name;

COMMIT;
