import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "transport_movement_request",
  title: "Workflow v2 transport-movement request backfill",
  warnings: [
    "This script does not infer direct_permit or quality_required from missing evidence.",
    "Scenario snapshots require a published rule and provable project/mineral/route/checkpoint facts.",
  ],
  checks: [
    {
      id: "manifest-without-transport-request",
      title: "Transport manifest without Flow 04 transport request",
      description: "Existing manifests may need a parent request only when strong lineage facts are present.",
      requiredTables: ["transport_manifests"],
      requiredColumns: [{ table: "transport_manifests", column: "movement_case_id" }],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM transport_manifests tm
         WHERE tm.movement_case_id IS NULL
           AND COALESCE(tm.approval_status, 'approved') = 'approved'
      `,
      sampleSql: `
        SELECT id, company_id, concession_project_id, permit_id, calculation_id, approval_status
          FROM transport_manifests tm
         WHERE tm.movement_case_id IS NULL
           AND COALESCE(tm.approval_status, 'approved') = 'approved'
         ORDER BY created_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applyNote: "No parent request is fabricated from manifest-only evidence.",
    },
    {
      id: "transport-request-decision-without-rule-version",
      title: "Transport request decision missing rule snapshot",
      description: "Accepted/submitted Flow 04 rows need immutable scenario rule/version/hash snapshots.",
      requiredTables: ["transport_movement_requests"],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM transport_movement_requests
         WHERE COALESCE(status, '') IN ('submitted', 'accepted', 'changes_requested')
           AND (scenario_rule_key IS NULL OR scenario_rule_version IS NULL OR decision_input_hash IS NULL)
      `,
      sampleSql: `
        SELECT id, company_id, sales_plan_id, status, scenario_outcome, scenario_rule_key, scenario_rule_version
          FROM transport_movement_requests
         WHERE COALESCE(status, '') IN ('submitted', 'accepted', 'changes_requested')
           AND (scenario_rule_key IS NULL OR scenario_rule_version IS NULL OR decision_input_hash IS NULL)
         ORDER BY created_at DESC NULLS LAST
         LIMIT 10
      `,
      applyNote: "No decision fields are synthesized; rows stay review items until facts/rules are provable.",
    },
  ],
});
