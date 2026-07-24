import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "movement_case",
  title: "Workflow v2 movement-case legacy evidence backfill",
  warnings: [
    "Movement cases can only be created from strong SD/calculation IDs; this script reports candidates and records checkpoints.",
    "It never changes legal/fiscal/physical states to departed/arrived/closed.",
  ],
  checks: [
    {
      id: "approved-sd-with-calculation-no-movement-case",
      title: "Approved Sales Declaration with calculation but no movement case",
      description: "These are candidates for one-case-per-SD backfill using strong IDs.",
      requiredTables: ["sales_declarations", "movement_cases"],
      requiredColumns: [
        { table: "sales_declarations", column: "calculation_id" },
        { table: "sales_declarations", column: "source_type" },
      ],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM sales_declarations sd
         WHERE COALESCE(sd.approval_status, '') = 'approved'
           AND sd.calculation_id IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM movement_cases mc WHERE mc.sales_declaration_id = sd.id
           )
      `,
      sampleSql: `
        SELECT sd.id, sd.company_id, sd.concession_project_id, sd.sales_plan_id, sd.calculation_id, sd.source_type
          FROM sales_declarations sd
         WHERE COALESCE(sd.approval_status, '') = 'approved'
           AND sd.calculation_id IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM movement_cases mc WHERE mc.sales_declaration_id = sd.id
           )
         ORDER BY sd.created_at DESC NULLS LAST, sd.id DESC
         LIMIT 10
      `,
      applyNote: "No automatic insert yet; candidates require strong permit/manifest reconciliation before apply.",
    },
    {
      id: "legacy-issued-permit-without-movement-case",
      title: "Legacy permit request with no movement_case_id",
      description: "Issued permits must be linked to a movement case by calculation or SD before cutover.",
      requiredTables: ["permit_requests"],
      requiredColumns: [{ table: "permit_requests", column: "movement_case_id" }],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM permit_requests
         WHERE movement_case_id IS NULL
           AND COALESCE(status, '') IN ('approved', 'pending_permit', 'issued', 'in_transit', 'arrived_checkpoint')
      `,
      sampleSql: `
        SELECT id, calculation_id, sales_declaration_id, company_id, status
          FROM permit_requests
         WHERE movement_case_id IS NULL
           AND COALESCE(status, '') IN ('approved', 'pending_permit', 'issued', 'in_transit', 'arrived_checkpoint')
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applyNote: "No state mutation; legacy in_transit remains review evidence until depart proof exists.",
    },
  ],
});
