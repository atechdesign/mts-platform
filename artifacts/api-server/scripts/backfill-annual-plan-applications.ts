import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "annual_plan",
  title: "Workflow v2 annual-plan legacy evidence backfill",
  warnings: [
    "This script never fabricates annual payment, signature, certificate, or issued quota evidence.",
    "Legacy approved rows without v2 application/certificate lineage remain explicit review items.",
  ],
  checks: [
    {
      id: "legacy-approved-quota-without-v2-application",
      title: "Approved legacy annual quota without annual_plan_application_id",
      description: "These rows are readable legacy evidence but are not treated as v2 certificates.",
      requiredTables: ["quota_plans"],
      requiredColumns: [{ table: "quota_plans", column: "annual_plan_application_id" }],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM quota_plans
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND annual_plan_application_id IS NULL
      `,
      sampleSql: `
        SELECT id, company_id, concession_project_id, year, mineral_type, approval_status
          FROM quota_plans
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND annual_plan_application_id IS NULL
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applyNote: "No business mutation; apply records the run checkpoint only.",
    },
    {
      id: "approved-sales-plan-without-parent",
      title: "Approved sales plan without parent annual quota",
      description: "Unlinked sales plans must be mapped or marked for manual review before cutover.",
      requiredTables: ["quota_sales"],
      requiredColumns: [
        { table: "quota_sales", column: "quota_plan_id" },
        { table: "quota_sales", column: "lineage_status" },
      ],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM quota_sales
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND quota_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
      `,
      sampleSql: `
        SELECT id, company_id, tin, year, mineral_type, approval_status
          FROM quota_sales
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND quota_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applySql: `
        UPDATE quota_sales
           SET lineage_status = 'legacy_manual_review',
               lineage_note = COALESCE(
                 NULLIF(lineage_note, ''),
                 'Workflow v2 backfill: approved legacy sales plan has no unambiguous annual quota parent; manual review required before v2 quota consumption.'
               ),
               lineage_reviewed_at = now()
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND quota_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
      `,
      applyNote: "Marks unlinked legacy sales plans for manual review; does not consume quota or create certificates.",
    },
  ],
});
