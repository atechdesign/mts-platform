-- Task 3.3-tail (evidence): one link row per (inspection, attachment).
-- registerAttachment is content-addressed (same bytes → same attachment), so
-- without this a concurrent identical re-upload creates duplicate evidence links
-- that both point at one shared attachment; removing one would then strand the
-- other. Mirrors the self-heal in src/lib/quality-inspection-schema.ts and the
-- Drizzle def in src/db/schema/quality-inspections.ts.
-- (Postgres treats NULL attachment_id as distinct, so unlinked drafts are unaffected.)
CREATE UNIQUE INDEX IF NOT EXISTS uniq_qif_inspection_attachment
  ON quality_inspection_files (inspection_id, attachment_id);
