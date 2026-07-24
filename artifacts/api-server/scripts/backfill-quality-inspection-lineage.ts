import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "quality_inspection",
  title: "Workflow v2 quality-inspection legacy evidence backfill",
  warnings: [
    "Legacy mineral_quality rows are classified as legacy_unlinked unless a real v2 request/appointment/checklist lineage exists.",
    "Sales Declarations are not marked inspected or passed by this script.",
  ],
  checks: [
    {
      id: "legacy-mineral-quality-rows",
      title: "Legacy mineral_quality evidence rows",
      description: "Rows from the old table are evidence only; they do not prove v2 appointment/checklist execution.",
      requiredTables: ["mineral_quality"],
      countSql: `SELECT COUNT(*)::int AS count FROM mineral_quality`,
      sampleSql: `
        SELECT id, company_id, mineral_type, status, sample_date
          FROM mineral_quality
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applySql: `
        ALTER TABLE mineral_quality
          ADD COLUMN IF NOT EXISTS lineage_status text,
          ADD COLUMN IF NOT EXISTS lineage_note text,
          ADD COLUMN IF NOT EXISTS lineage_reviewed_at timestamptz;
        UPDATE mineral_quality
           SET lineage_status = 'legacy_unlinked',
               lineage_note = COALESCE(
                 NULLIF(lineage_note, ''),
                 'Workflow v2 backfill: legacy quality row retained as evidence only; no v2 request/appointment/checklist lineage was inferred.'
               ),
               lineage_reviewed_at = now()
         WHERE COALESCE(lineage_status, '') = ''
      `,
      applyNote: "Adds additive lineage columns and classifies legacy mineral_quality rows as legacy_unlinked.",
    },
    {
      id: "legacy-sales-declarations-without-quality-request",
      title: "Sales Declarations not sourced from v2 quality inspection",
      description: "Manual/legacy SD rows stay auditable but cannot imply a v2 inspection result.",
      requiredTables: ["sales_declarations"],
      requiredColumns: [
        { table: "sales_declarations", column: "source_type" },
        { table: "sales_declarations", column: "quality_inspection_request_id" },
      ],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM sales_declarations
         WHERE quality_inspection_request_id IS NULL
           AND COALESCE(source_type, 'manual_ocr') IN ('', 'manual', 'manual_ocr')
      `,
      sampleSql: `
        SELECT id, company_id, mineral_type, approval_status, source_type
          FROM sales_declarations
         WHERE quality_inspection_request_id IS NULL
           AND COALESCE(source_type, 'manual_ocr') IN ('', 'manual', 'manual_ocr')
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applySql: `
        UPDATE sales_declarations
           SET source_type = 'legacy_manual',
               lineage_status = COALESCE(NULLIF(lineage_status, ''), 'legacy_manual_review'),
               lineage_note = COALESCE(
                 NULLIF(lineage_note, ''),
                 'Workflow v2 backfill: legacy/manual SD is not bound to a v2 quality request; manual review required before adoption.'
               ),
               lineage_reviewed_at = now()
         WHERE quality_inspection_request_id IS NULL
           AND COALESCE(source_type, 'manual_ocr') IN ('', 'manual', 'manual_ocr')
      `,
      applyNote: "Classifies legacy/manual SD rows without v2 request lineage; does not create inspection results.",
    },
  ],
});
