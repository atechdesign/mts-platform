import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

/**
 * Flow 05 (Task 8.1) — canonical monitoring evidence. These tables replace
 * demo/empty projections with verifiable, source/trip/manifest/checkpoint-scoped
 * telemetry. They REUSE gps_devices/gps_points/gps_trip_bindings (Task 5.5) — they
 * do not create a parallel telemetry source of truth. Task 8.1 creates the whole
 * Phase 8 table set up front; 8.2/8.3 add behaviour without re-migrating.
 */

/** Scoped inventory of every evidence source + its freshness policy. Secrets stay out of responses. */
export const monitoringSourcesTable = pgTable(
  "monitoring_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceType: text("source_type").notNull(), // drone|cctv|gps|wim|static_scale|production_feed|checkpoint_weight
    companyId: integer("company_id"),
    concessionProjectId: integer("concession_project_id"),
    checkpointId: text("checkpoint_id"),
    deviceId: text("device_id"),
    location: text("location"),
    credentialRef: text("credential_ref"), // pointer only — never the secret
    calibration: jsonb("calibration"),
    freshWindowMs: integer("fresh_window_ms"),
    staleCeilingMs: integer("stale_ceiling_ms"),
    enabled: boolean("enabled").notNull().default(true),
    lastObservedAt: timestamp("last_observed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_monsrc_scope").on(t.companyId, t.sourceType),
    index("idx_monsrc_checkpoint").on(t.checkpointId),
  ],
);

/** Drone flight over a concession — evidence session header. */
export const droneMissionsTable = pgTable(
  "drone_missions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: integer("company_id"),
    concessionProjectId: integer("concession_project_id"),
    sourceId: uuid("source_id"),
    operator: text("operator"),
    geometry: jsonb("geometry"),
    flightStartAt: timestamp("flight_start_at", tz),
    flightEndAt: timestamp("flight_end_at", tz),
    status: text("status").notNull().default("planned"),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_dronemission_project").on(t.concessionProjectId, t.status)],
);

/** A single artifact captured on a mission; binary stays private behind attachment auth. */
export const droneArtifactsTable = pgTable(
  "drone_artifacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    missionId: uuid("mission_id").notNull(),
    attachmentId: uuid("attachment_id"),
    contentHash: text("content_hash"),
    artifactType: text("artifact_type").notNull(), // photo|video|orthomosaic|measurement
    capturedAt: timestamp("captured_at", tz),
    coordinates: jsonb("coordinates"),
    processingStatus: text("processing_status").notNull().default("pending"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_droneartifact_mission").on(t.missionId)],
);

/** Versioned planned route corridor for a movement/manifest/trip — the deviation baseline. */
export const tripRouteCorridorsTable = pgTable(
  "trip_route_corridors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    movementCaseId: uuid("movement_case_id"),
    manifestId: text("manifest_id"),
    tripId: uuid("trip_id"),
    version: integer("version").notNull().default(1),
    geometry: jsonb("geometry").notNull(),
    toleranceMeters: numeric("tolerance_meters"),
    effectiveFrom: timestamp("effective_from", tz),
    effectiveTo: timestamp("effective_to", tz),
    decisionSource: text("decision_source"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_corridor_manifest_version").on(t.manifestId, t.version)],
);

/** Normalized checkpoint/WIM passage reading; deduped by source event id. */
export const checkpointPassageEventsTable = pgTable(
  "checkpoint_passage_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manifestId: text("manifest_id"),
    checkpointId: text("checkpoint_id"),
    deviceId: text("device_id"),
    plate: text("plate"),
    observedWeightKg: numeric("observed_weight_kg"),
    mediaRef: text("media_ref"),
    correlationStatus: text("correlation_status").notNull().default("unmatched"), // matched|unmatched|ambiguous
    sourceEventId: text("source_event_id"),
    observedAt: timestamp("observed_at", tz),
    receivedAt: timestamp("received_at", tz).defaultNow().notNull(),
    rawPayloadHash: text("raw_payload_hash"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_passage_source_event").on(t.sourceEventId),
    index("idx_passage_manifest").on(t.manifestId),
    index("idx_passage_checkpoint").on(t.checkpointId, t.observedAt),
  ],
);

/** Immutable versioned alert rule (draft/published/retired). */
export const monitoringAlertRulesTable = pgTable(
  "monitoring_alert_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    version: integer("version").notNull().default(1),
    severity: text("severity").notNull(), // orange|red
    thresholds: jsonb("thresholds").notNull(),
    status: text("status").notNull().default("draft"),
    effectiveFrom: timestamp("effective_from", tz),
    effectiveTo: timestamp("effective_to", tz),
    contentHash: text("content_hash"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_alert_rule_key_version").on(t.key, t.version)],
);

/** Current deduped incident lifecycle — does NOT auto-issue a legal hold. */
export const monitoringAlertIncidentsTable = pgTable(
  "monitoring_alert_incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    dedupeKey: text("dedupe_key").notNull(),
    ruleKey: text("rule_key"),
    ruleVersion: integer("rule_version"),
    severity: text("severity").notNull(),
    companyId: integer("company_id"),
    concessionProjectId: integer("concession_project_id"),
    manifestId: text("manifest_id"),
    status: text("status").notNull().default("open"), // open|acknowledged|resolved|dismissed
    firstObservedAt: timestamp("first_observed_at", tz),
    lastObservedAt: timestamp("last_observed_at", tz),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    // Real constraint is a PARTIAL unique (one OPEN incident per dedupe key) in the
    // self-heal SQL — a recurrence after resolve/dismiss opens a fresh incident.
    index("idx_incident_dedupe").on(t.dedupeKey),
    index("idx_incident_scope").on(t.companyId, t.status),
  ],
);

/** Append-only observation/action/evidence history for an incident. */
export const monitoringAlertEventsTable = pgTable(
  "monitoring_alert_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    incidentId: uuid("incident_id").notNull(),
    eventType: text("event_type").notNull(),
    actorUserId: integer("actor_user_id"),
    actorRole: text("actor_role"),
    payload: jsonb("payload"),
    occurredAt: timestamp("occurred_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_alertevent_incident").on(t.incidentId)],
);

export type MonitoringSource = typeof monitoringSourcesTable.$inferSelect;
export type CheckpointPassageEvent = typeof checkpointPassageEventsTable.$inferSelect;
export type MonitoringAlertIncident = typeof monitoringAlertIncidentsTable.$inferSelect;
