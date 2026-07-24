import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  numeric,
  boolean,
  integer,
  date,
  jsonb,
  uuid,
  index,
} from "drizzle-orm/pg-core";
import { companiesTable, companyVehiclesTable } from "./companies";

export const transportCheckpointsTable = pgTable("transport_checkpoints", {
  id: varchar("id", { length: 50 }).primaryKey(), // e.g. CP-SVK
  name: varchar("name", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }),
  country: varchar("country", { length: 100 }),
  region: varchar("region", { length: 100 }),
  officers: integer("officers").default(0),
  dailyCapacity: integer("daily_capacity").notNull().default(30),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const checkpointDailyCapacitiesTable = pgTable(
  "checkpoint_daily_capacities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    checkpointId: varchar("checkpoint_id", { length: 50 })
      .notNull()
      .references(() => transportCheckpointsTable.id, { onDelete: "cascade" }),
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    capacity: integer("capacity").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_checkpoint_daily_capacities_checkpoint_date").on(
      t.checkpointId,
      t.serviceDate,
    ),
  ],
);

export const transportVehiclesTable = pgTable("transport_vehicles", {
  id: serial("id").primaryKey(),
  plate: varchar("plate", { length: 50 }).notNull(),
  type: varchar("type", { length: 100 }), // 'ລົດບັນທຸກ 10 ລໍ້', 'ລົດພ່ວງ', 'ເຮືອ'
  capacity: numeric("capacity", { precision: 15, scale: 2 }), // Max capacity in tons
  companyId: integer("company_id").references(() => companiesTable.id),
  companyName: varchar("company_name", { length: 255 }), 
  status: varchar("status", { length: 50 }).default("ວ່າງ"), // 'ວ່າງ', 'ກຳລັງຂົນສົ່ງ', 'ສ້ອມແປງ'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const transportRoutesTable = pgTable("transport_routes", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  origin: varchar("origin", { length: 255 }),
  destination: varchar("destination", { length: 255 }),
  distanceKm: numeric("distance_km", { precision: 10, scale: 2 }),
  estimatedHours: numeric("estimated_hours", { precision: 5, scale: 2 }),
  status: varchar("status", { length: 50 }).default("ເປີດ"), // 'ເປີດ', 'ປິດຊົ່ວຄາວ'
  createdAt: timestamp("created_at").defaultNow(),
});

export const transportManifestsTable = pgTable("transport_manifests", {
  id: text("id").primaryKey(),
  company: text("company"),
  mineral: text("mineral"),
  plate: text("plate"),
  driver: text("driver"),
  ePermitRef: text("e_permit_ref"),
  origin: text("origin"),
  destination: text("destination"),
  checkpointId: text("checkpoint_id"),
  declaredWeight: numeric("declared_weight"),
  actualWeight: numeric("actual_weight"),
  status: text("status").default("active"),
  qrCode: text("qr_code"),
  notes: text("notes"),
  // ── Approval + lineage + stockyard routing (ADR 0005 / Phase 1) ──
  // `ePermitRef` above is the legacy free-text link; `permitId` is the
  // real FK → permit_requests.id used by the auto-create flow (Phase 7).
  // `approvalStatus` is the review gate; `status` stays the operational
  // movement state. Stockyard posting fires on arrived/closed (D3) and
  // backlinks via `stockyardTransactionId`.
  permitId: text("permit_id"), // → permit_requests.id
  calculationId: text("calculation_id"), // → calculations.id
  salesDeclarationId: integer("sales_declaration_id"),
  concessionProjectId: integer("concession_project_id"),
  companyId: integer("company_id"),
  manifestGroupId: text("manifest_group_id"),
  companyVehicleId: integer("company_vehicle_id").references(
    () => companyVehiclesTable.id,
  ),
  shipmentRoundWeight: numeric("shipment_round_weight", {
    precision: 15,
    scale: 2,
  }),
  vehicleMaxWeightTon: numeric("vehicle_max_weight_ton", {
    precision: 10,
    scale: 2,
  }),
  vehicleDocumentsSnapshot: jsonb("vehicle_documents_snapshot")
    .$type<unknown[]>()
    .notNull()
    .default([]),
  scheduledDepartureAt: timestamp("scheduled_departure_at", {
    mode: "string",
    withTimezone: true,
  }),
  expectedCheckpointAt: timestamp("expected_checkpoint_at", {
    mode: "string",
    withTimezone: true,
  }),
  checkpointBookingDate: date("checkpoint_booking_date", { mode: "string" }),
  checkpointBookingStatus: text("checkpoint_booking_status")
    .notNull()
    .default("booked"),
  checkpointBookingUpdatedAt: timestamp("checkpoint_booking_updated_at", {
    mode: "string",
    withTimezone: true,
  }),
  rescheduledFromDate: date("rescheduled_from_date", { mode: "string" }),
  noShowMarkedAt: timestamp("no_show_marked_at", {
    mode: "string",
    withTimezone: true,
  }),
  approvalStatus: text("approval_status").default("approved"),
  approvedAt: timestamp("approved_at"),
  approvedByUserId: integer("approved_by_user_id"),
  arrivedAt: timestamp("arrived_at"),
  closedAt: timestamp("closed_at"),
  stockyardTransactionId: integer("stockyard_transaction_id"), // → stockpile_transactions.id
  originType: text("origin_type"), // MovementEndpointType
  destinationType: text("destination_type"), // MovementEndpointType
  stockyardId: integer("stockyard_id"), // → stockpiles.id
  zoneId: integer("zone_id"), // → stockpile_zones.id
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  // Movement-case (Flow 03) linkage: a manifest can be spawned from / tied to
  // a movement case, mirroring its case-level status/version/timestamps.
  movementCaseId: uuid("movement_case_id"),
  movementStatus: text("movement_status"),
  movementVersion: integer("movement_version").notNull().default(0),
  departedAt: timestamp("departed_at", { withTimezone: true }),
  destinationArrivedAt: timestamp("destination_arrived_at", {
    withTimezone: true,
  }),
}, (t) => [
  index("idx_transport_manifests_checkpoint_booking").on(
    t.checkpointId,
    t.checkpointBookingDate,
    t.checkpointBookingStatus,
  ),
  index("idx_transport_manifests_company_vehicle").on(t.companyVehicleId),
  index("idx_transport_manifests_group").on(t.manifestGroupId),
]);

export const checkpointQueueEventsTable = pgTable(
  "checkpoint_queue_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manifestId: text("manifest_id")
      .notNull()
      .references(() => transportManifestsTable.id, { onDelete: "cascade" }),
    checkpointId: varchar("checkpoint_id", { length: 50 })
      .notNull()
      .references(() => transportCheckpointsTable.id),
    companyVehicleId: integer("company_vehicle_id").references(
      () => companyVehiclesTable.id,
    ),
    eventType: text("event_type").notNull(),
    fromServiceDate: date("from_service_date", { mode: "string" }),
    toServiceDate: date("to_service_date", { mode: "string" }),
    fromExpectedCheckpointAt: timestamp("from_expected_checkpoint_at", {
      mode: "string",
      withTimezone: true,
    }),
    toExpectedCheckpointAt: timestamp("to_expected_checkpoint_at", {
      mode: "string",
      withTimezone: true,
    }),
    reason: text("reason"),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: text("created_by"),
  },
  (t) => [
    index("idx_checkpoint_queue_events_checkpoint_date").on(
      t.checkpointId,
      t.toServiceDate,
    ),
    index("idx_checkpoint_queue_events_manifest").on(t.manifestId),
  ],
);

export const checkpointScanLogsTable = pgTable("checkpoint_scan_logs", {
  id: serial("id").primaryKey(),
  manifestId: text("manifest_id"),
  officerName: text("officer_name"),
  checkpointName: text("checkpoint_name"),
  scanType: text("scan_type"),
  plate: text("plate"),
  result: text("result"),
  notes: text("notes"),
  scannedAt: timestamp("scanned_at").defaultNow(),
});

export const checkpointChecklistTemplatesTable = pgTable(
  "checkpoint_checklist_templates",
  {
    id: text("id").primaryKey(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    version: integer("version").notNull().default(1),
    checkpointCode: text("checkpoint_code"),
    isActive: boolean("is_active").notNull().default(true),
    isDefault: boolean("is_default").notNull().default(false),
    items: jsonb("items").notNull().default([]),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp("deleted_at", { mode: "string", withTimezone: true }),
    createdByUserId: integer("created_by_user_id"),
    updatedByUserId: integer("updated_by_user_id"),
  },
  (t) => [
    index("idx_checkpoint_templates_checkpoint").on(t.checkpointCode),
    index("idx_checkpoint_templates_active").on(
      t.isActive,
      t.isDefault,
      t.version,
    ),
  ],
);

export const checkpointInspectionsTable = pgTable(
  "checkpoint_inspections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manifestId: text("manifest_id").notNull(),
    checklistTemplateId: text("checklist_template_id"),
    checklistTemplateVersion: integer("checklist_template_version"),
    checkpointCode: text("checkpoint_code"),
    checkpointName: text("checkpoint_name"),
    officerUserId: integer("officer_user_id"),
    officerName: text("officer_name"),
    plateExpected: text("plate_expected"),
    plateSeen: text("plate_seen"),
    declaredWeight: numeric("declared_weight"),
    actualWeight: numeric("actual_weight"),
    result: text("result").notNull(),
    notes: text("notes"),
    evidence: jsonb("evidence").notNull().default([]),
    manifestSnapshot: jsonb("manifest_snapshot").notNull(),
    documentSnapshot: jsonb("document_snapshot").notNull().default([]),
    inspectedAt: timestamp("inspected_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
    // Checkpoint-clearance linkage + re-inspection lineage.
    clearanceId: uuid("clearance_id"),
    attemptNo: integer("attempt_no"),
    inspectionStatus: text("inspection_status"),
    supersedesInspectionId: uuid("supersedes_inspection_id"),
    templateHash: text("template_hash"),
    lockVersion: integer("lock_version").notNull().default(0),
  },
  (t) => [
    index("idx_checkpoint_inspections_manifest").on(
      t.manifestId,
      t.inspectedAt,
    ),
    index("idx_checkpoint_inspections_checkpoint").on(
      t.checkpointCode,
      t.inspectedAt,
    ),
  ],
);

export const checkpointInspectionItemsTable = pgTable(
  "checkpoint_inspection_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inspectionId: uuid("inspection_id")
      .notNull()
      .references(() => checkpointInspectionsTable.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    labelLao: text("label_lao").notNull(),
    labelEn: text("label_en"),
    inputType: text("input_type").notNull(),
    result: text("result").notNull(),
    value: jsonb("value"),
    notes: text("notes"),
    blocksClearanceOnFail: boolean("blocks_clearance_on_fail")
      .notNull()
      .default(false),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("idx_checkpoint_inspection_items_inspection").on(
      t.inspectionId,
      t.displayOrder,
    ),
  ],
);

export const transportPermitsTable = pgTable("transport_permits", {
  id: serial("id").primaryKey(),
  permitNo: varchar("permit_no", { length: 100 }).notNull(), // MM-2026-001
  companyName: varchar("company_name", { length: 255 }),
  vehicleId: integer("vehicle_id").references(() => transportVehiclesTable.id),
  plate: varchar("plate", { length: 50 }),
  routeId: integer("route_id").references(() => transportRoutesTable.id),
  driverName: varchar("driver_name", { length: 255 }),
  driverLicense: varchar("driver_license", { length: 100 }),
  mineralType: varchar("mineral_type", { length: 100 }),
  mineralTypeEn: varchar("mineral_type_en", { length: 100 }),
  quantity: numeric("quantity", { precision: 15, scale: 2 }),
  unit: varchar("unit", { length: 20 }).default("ໂຕນ"),
  origin: varchar("origin", { length: 255 }),
  destinationCheckpointId: varchar("destination_checkpoint_id", { length: 50 }).references(() => transportCheckpointsTable.id),
  status: varchar("status", { length: 50 }).default("waiting"), // 'in_transit', 'waiting', 'arrived_checkpoint', 'exported'
  concession: varchar("concession", { length: 255 }),
  permitDate: varchar("permit_date", { length: 20 }), // YYYY-MM-DD
  arrivalTime: varchar("arrival_time", { length: 20 }), // HH:mm
  issuedAt: timestamp("issued_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
