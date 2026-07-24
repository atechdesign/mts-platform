-- Task 3.3-tail (void slice): void audit trail on quality_inspections.
-- A void marks the active inspection voided=true (freeing uniq_qi_active_request
-- for a superseding re-inspection) and records who/when/why. Mirrors the
-- self-heal in src/lib/quality-inspection-schema.ts and the Drizzle def.
ALTER TABLE quality_inspections
  ADD COLUMN IF NOT EXISTS voided_by integer,
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS void_reason text;
