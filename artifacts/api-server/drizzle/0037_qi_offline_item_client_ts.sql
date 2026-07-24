-- Flow 02 offline replay (Task 3.3-tail): per-item client edit time for
-- last-writer-by-intent, plus the (inspection,item) unique key the draft UPSERT
-- conflict-targets. Additive + idempotent (mirrors self-heal in
-- src/lib/quality-inspection-schema.ts).
--
-- Column first, on its own, so a later index failure can never revert it.
ALTER TABLE quality_inspection_items ADD COLUMN IF NOT EXISTS client_updated_at timestamptz;

-- The pre-feature path (unlocked DELETE+INSERT, no unique key) could race two rows
-- for the same (inspection_id, item_key). De-dup — keeping the latest answer —
-- BEFORE building the unique index, so the build cannot fail on legacy duplicates
-- (a failed build would leave the UPSERT with no conflict target → 42P10).
DELETE FROM quality_inspection_items a
  USING quality_inspection_items b
 WHERE a.inspection_id = b.inspection_id
   AND a.item_key = b.item_key
   AND (a.created_at, a.ctid) < (b.created_at, b.ctid);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_qii_inspection_item
  ON quality_inspection_items (inspection_id, item_key);

-- Client stamp for the last assay-group merge, so an out-of-order replay can't
-- clobber newer certificate-bound quality/size/concentration measurements.
ALTER TABLE quality_inspections ADD COLUMN IF NOT EXISTS measurement_groups_client_updated_at timestamptz;
