import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

/**
 * Flow 06 (Task 10.1/10.3) — export-checkpoint clearance. NEW tables; the
 * existing checkpoint_inspections/_items/_templates (transport.ts) are EXTENDED
 * additively, not replaced. See lib/checkpoint-clearance.ts for the pure state
 * graph and lib/checkpoint-clearance-schema.ts for the self-heal.
 */

/** One clearance per manifest at the export checkpoint (own lane; never posts stockyard). */
export const checkpointClearancesTable = pgTable(
  "checkpoint_clearances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manifestId: text("manifest_id").notNull(),
    checkpointId: text("checkpoint_id"),
    status: text("status").notNull().default("awaiting_vehicle"),
    attemptNo: integer("attempt_no").notNull().default(0),
    arrivedAt: timestamp("arrived_at", tz),
    arrivedByUserId: integer("arrived_by_user_id"),
    clearedAt: timestamp("cleared_at", tz),
    clearedByUserId: integer("cleared_by_user_id"),
    exitedAt: timestamp("exited_at", tz),
    exitedByUserId: integer("exited_by_user_id"),
    holdReason: text("hold_reason"),
    dossierHash: text("dossier_hash"),
    dossierVersion: integer("dossier_version"),
    lockVersion: integer("lock_version").notNull().default(0),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_clearance_manifest").on(t.manifestId),
    index("idx_clearance_checkpoint_status").on(t.checkpointId, t.status),
  ],
);

/**
 * Officer ↔ checkpoint ↔ shift assignment. THIS TABLE — not a client role label —
 * authorizes checkpoint operations. One active assignment per (officer, checkpoint).
 */
export const checkpointOfficerAssignmentsTable = pgTable(
  "checkpoint_officer_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    officerUserId: integer("officer_user_id").notNull(),
    checkpointId: text("checkpoint_id").notNull(),
    shiftStart: timestamp("shift_start", tz),
    shiftEnd: timestamp("shift_end", tz),
    capability: text("capability"),
    active: boolean("active").notNull().default(true),
    assignedByUserId: integer("assigned_by_user_id"),
    reason: text("reason"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_assignment_officer").on(t.officerUserId, t.active)],
);

/** Append-only clearance history; idempotent per (clearance, action, key). */
export const checkpointClearanceEventsTable = pgTable(
  "checkpoint_clearance_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clearanceId: uuid("clearance_id").notNull(),
    action: text("action").notNull(),
    idempotencyKey: text("idempotency_key"),
    actorUserId: integer("actor_user_id"),
    source: text("source"),
    deviceId: text("device_id"),
    evidenceHash: text("evidence_hash"),
    payload: jsonb("payload"),
    occurredAt: timestamp("occurred_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_clearance_event").on(t.clearanceId, t.action, t.idempotencyKey),
    index("idx_clearance_event_clearance").on(t.clearanceId),
  ],
);

export type CheckpointClearance = typeof checkpointClearancesTable.$inferSelect;
export type CheckpointOfficerAssignment = typeof checkpointOfficerAssignmentsTable.$inferSelect;
export type CheckpointClearanceEvent = typeof checkpointClearanceEventsTable.$inferSelect;
