import { runBackfill } from "./workflow-v2-backfill-common";

await runBackfill({
  flow: "monitoring",
  title: "Workflow v2 monitoring evidence backfill",
  warnings: [
    "Unmatched telemetry remains unmatched/legacy_unknown; this script never synthesizes a normal green state.",
    "Alerts are advisory evidence and do not mutate transport legal/fiscal state.",
  ],
  checks: [
    {
      id: "gps-points-without-manifest-binding",
      title: "GPS points without manifest binding",
      description: "Legacy GPS points need device/trip/manifest/time evidence before company trip projections can trust them.",
      requiredTables: ["gps_points"],
      requiredColumns: [{ table: "gps_points", column: "manifest_id" }],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM gps_points
         WHERE manifest_id IS NULL
      `,
      sampleSql: `
        SELECT id, device_id, provider_event_id, recorded_at
          FROM gps_points
         WHERE manifest_id IS NULL
         ORDER BY recorded_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applyNote: "No binding is inferred from device-only GPS evidence.",
    },
    {
      id: "checkpoint-passage-unmatched",
      title: "Checkpoint passage events not matched to a manifest",
      description: "Legacy WIM/checkpoint readings stay unmatched unless one strong manifest fact matches.",
      requiredTables: ["checkpoint_passage_events"],
      requiredColumns: [{ table: "checkpoint_passage_events", column: "manifest_id" }],
      countSql: `
        SELECT COUNT(*)::int AS count
          FROM checkpoint_passage_events
         WHERE manifest_id IS NULL
      `,
      sampleSql: `
        SELECT id, device_id, checkpoint_id, plate, observed_at, correlation_status
          FROM checkpoint_passage_events
         WHERE manifest_id IS NULL
         ORDER BY observed_at DESC NULLS LAST, id DESC
         LIMIT 10
      `,
      applyNote: "No normal/green state is created for unmatched telemetry.",
    },
  ],
});
