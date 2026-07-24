import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "checkpoint_clearance",
  title: "Workflow v2 checkpoint-clearance evidence backfill",
  warnings: [
    "Legacy close/destination/stockyard facts are not rewritten as export_exited.",
    "export_cleared/export_exited requires immutable pass/exit evidence.",
  ],
  checks: [
    {
      id: "approved-manifest-without-clearance",
      title: "Approved/export manifest without checkpoint clearance aggregate",
      description: "A clearance aggregate can only be created when checkpoint scope and dossier facts are known.",
      requiredTables: ["transport_manifests", "checkpoint_clearances"],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM transport_manifests tm
         WHERE COALESCE(tm.approval_status, 'approved') = 'approved'
           AND NOT EXISTS (
             SELECT 1 FROM checkpoint_clearances cc WHERE cc.manifest_id = tm.id::text
           )
      `,
      sampleSql: `
        SELECT tm.id, tm.company_id, tm.permit_id, tm.checkpoint_id, tm.approval_status, tm.arrived_at, tm.closed_at
          FROM transport_manifests tm
         WHERE COALESCE(tm.approval_status, 'approved') = 'approved'
           AND NOT EXISTS (
             SELECT 1 FROM checkpoint_clearances cc WHERE cc.manifest_id = tm.id::text
           )
         ORDER BY tm.created_at DESC NULLS LAST, tm.id DESC
         LIMIT 10
      `,
      applyNote: "No clearance status is synthesized from manifest approval alone.",
    },
    {
      id: "clearance-exited-without-exit-event",
      title: "Clearance marked exited without immutable exit event",
      description: "Exit state must be traceable to a checkpoint_clearance_events exit row.",
      requiredTables: ["checkpoint_clearances", "checkpoint_clearance_events"],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM checkpoint_clearances cc
         WHERE cc.status = 'export_exited'
           AND NOT EXISTS (
             SELECT 1 FROM checkpoint_clearance_events e
              WHERE e.clearance_id = cc.id
                AND e.action = 'exit'
           )
      `,
      sampleSql: `
        SELECT cc.id, cc.manifest_id, cc.checkpoint_id, cc.status, cc.exited_at
          FROM checkpoint_clearances cc
         WHERE cc.status = 'export_exited'
           AND NOT EXISTS (
             SELECT 1 FROM checkpoint_clearance_events e
              WHERE e.clearance_id = cc.id
                AND e.action = 'exit'
           )
         ORDER BY cc.updated_at DESC NULLS LAST, cc.created_at DESC
         LIMIT 10
      `,
      applyNote: "No exit event is fabricated; rows stay reconciliation failures until evidence is provided.",
    },
  ],
});
