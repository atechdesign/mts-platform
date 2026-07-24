-- 0019_add_concession_project_extras.sql
--
-- Adds a free-form JSONB `extras` bag to concession_projects to hold
-- form fields that haven't earned their own column yet:
--   - shareholdingPct, countryOfOrigin
--   - productionStart, totalReserves, remainingReserves
--   - constructionLicenseNo / Issued / Expiry
--   - miningLicenseNo / Issued / Expiry
--
-- Pragmatic for now — when one of these stabilises (e.g. mining license
-- expiry drives a real workflow alert), promote it to a column with a
-- follow-up migration.
--
-- Safe to re-run.

BEGIN;

ALTER TABLE concession_projects
  ADD COLUMN IF NOT EXISTS extras JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMIT;
