-- Migration 0038 — Flow 01 Stage 2: authorized fee override (custom_amount).
-- Purely additive columns on annual_plan_applications. An authorized reviewer
-- may set a manual fee that takes precedence over the computed formula fee (the
-- real formula is not finalized — stakeholder decision). Set/cleared only before
-- the fee is paid; who + when are recorded for audit. Mirrored at runtime by
-- src/lib/annual-plan-schema.ts (ensureAnnualPlanSchema).

ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount numeric(20, 2);
ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_currency text;
ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_reason text;
ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_set_by_user_id integer;
ALTER TABLE annual_plan_applications ADD COLUMN IF NOT EXISTS custom_amount_set_at timestamptz;
