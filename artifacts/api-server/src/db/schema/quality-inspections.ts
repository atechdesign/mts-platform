import {
  pgTable,
  uuid,
  integer,
  text,
  numeric,
  jsonb,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * Flow 02 — Quality Inspection request → appointment → checklist → Sales
 * Declaration (ADR 0006 E4, Phase 3). New UUID-keyed domain that does NOT
 * repurpose `mineral_quality` or `sales_declarations`. Migration
 * drizzle/0026_quality_inspection_flow.sql creates every table up front; later
 * Phase-3 tasks implement services on this additive schema. Authoritative DDL
 * runs on boot via ensureQualityInspectionSchema.
 *
 * Lineage FKs to Flow 01 keep their source types: annual_plan_application_id /
 * certificate_id / allocation_id are UUID; quota_plan_id and sales_plan_id
 * (= quota_sales.id) are integer.
 */

const tz = { withTimezone: true, mode: "string" } as const;

// ── quality_inspection_requests ─────────────────────────────────────────────
export const qualityInspectionRequestsTable = pgTable(
  "quality_inspection_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Flow 01 lineage (server-resolved; client never sets labels).
    annualPlanApplicationId: uuid("annual_plan_application_id"),
    certificateId: uuid("certificate_id"),
    allocationId: uuid("allocation_id"),
    quotaPlanId: integer("quota_plan_id"),
    salesPlanId: integer("sales_plan_id"),
    companyId: integer("company_id").notNull(),
    concessionProjectId: integer("concession_project_id"),
    // System-generated lot/period + requested quantity.
    lotNumber: text("lot_number"),
    periodId: text("period_id"),
    // Origin of this request + link back to a transport movement request
    // that spawned it (movement-first entry point).
    sourceType: text("source_type").notNull().default("standalone"),
    transportMovementRequestId: uuid("transport_movement_request_id"),
    requestedQuantity: numeric("requested_quantity", { precision: 20, scale: 3 }),
    unit: text("unit"),
    mineralNormalized: text("mineral_normalized"),
    // Operational fields.
    route: text("route"),
    transportMode: text("transport_mode"),
    vehicleType: text("vehicle_type"),
    checkpointId: text("checkpoint_id"),
    destinationCountry: text("destination_country"),
    buyer: text("buyer"),
    mineHeadPrice: numeric("mine_head_price", { precision: 20, scale: 2 }),
    priceCurrency: text("price_currency").default("LAK"),
    // Private sale-contract attachment (workflow_attachments id + hash).
    saleContractAttachmentId: uuid("sale_contract_attachment_id"),
    saleContractHash: text("sale_contract_hash"),
    // Lifecycle (separate axes: request status, appointment, result, issuance).
    requestStatus: text("request_status").notNull().default("draft"),
    resultOutcome: text("result_outcome").notNull().default("pending"),
    issuanceStatus: text("issuance_status").notNull().default("not_ready"),
    // Quality-fee payment child backlink (Task 3.5 payment slice).
    qualityPaymentOrderId: uuid("quality_payment_order_id"),
    currentRevisionNo: integer("current_revision_no").notNull().default(0),
    lockVersion: integer("lock_version").notNull().default(0),
    workflowId: integer("workflow_id"),
    startedAt: timestamp("started_at", tz),
    decisionReason: text("decision_reason"),
    submittedAt: timestamp("submitted_at", tz),
    submittedByUserId: integer("submitted_by_user_id"),
    reviewedAt: timestamp("reviewed_at", tz),
    reviewedByUserId: integer("reviewed_by_user_id"),
    cancelledAt: timestamp("cancelled_at", tz),
    completedAt: timestamp("completed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", tz),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_qir_company").on(t.companyId),
    index("idx_qir_status").on(t.requestStatus),
    index("idx_qir_sales_plan").on(t.salesPlanId),
    index("idx_qir_application").on(t.annualPlanApplicationId),
  ],
);

// ── quality_inspection_request_revisions (immutable) ────────────────────────
export const qualityInspectionRequestRevisionsTable = pgTable(
  "quality_inspection_request_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    revisionNo: integer("revision_no").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    changedFields: jsonb("changed_fields"),
    changeSummary: text("change_summary"),
    contentHash: text("content_hash"),
    submittedByUserId: integer("submitted_by_user_id"),
    submittedAt: timestamp("submitted_at", tz).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uniq_qirr_request_revision").on(t.requestId, t.revisionNo)],
);

// ── quality_inspection_request_vehicles + transit countries (ordered) ───────
export const qualityInspectionRequestVehiclesTable = pgTable(
  "quality_inspection_request_vehicles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    // Strong master id (own fleet or registered provider fleet) + snapshots.
    companyVehicleId: integer("company_vehicle_id"),
    plateSnapshot: text("plate_snapshot"),
    capacitySnapshot: numeric("capacity_snapshot", { precision: 15, scale: 2 }),
    countrySnapshot: text("country_snapshot"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_qirv_request").on(t.requestId, t.position)],
);

export const qualityInspectionTransitCountriesTable = pgTable(
  "quality_inspection_transit_countries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    country: text("country").notNull(),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_qitc_request").on(t.requestId, t.position)],
);

// ── quality_inspection_appointments (versioned) ─────────────────────────────
export const qualityInspectionAppointmentsTable = pgTable(
  "quality_inspection_appointments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    scheduledStart: timestamp("scheduled_start", tz),
    scheduledEnd: timestamp("scheduled_end", tz),
    location: text("location"),
    lab: text("lab"),
    assignedOfficerUserId: integer("assigned_officer_user_id"),
    status: text("status").notNull().default("proposed"), // proposed|confirmed|reschedule_requested|cancelled|completed|no_show
    supersedesAppointmentId: uuid("supersedes_appointment_id"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
  },
  (t) => [index("idx_qia_request").on(t.requestId, t.status)],
);

// ── quality_inspection_templates ────────────────────────────────────────────
export const qualityInspectionTemplatesTable = pgTable(
  "quality_inspection_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mineralScope: text("mineral_scope"),
    version: integer("version").notNull().default(1),
    status: text("status").notNull().default("draft"), // draft | published
    items: jsonb("items").notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_qit_scope").on(t.mineralScope, t.status)],
);

// ── quality_inspections (execution header) + items + files ──────────────────
export const qualityInspectionsTable = pgTable(
  "quality_inspections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    templateId: uuid("template_id"),
    templateVersion: integer("template_version"),
    inspectorUserId: integer("inspector_user_id"),
    overallOutcome: text("overall_outcome").notNull().default("pending"), // pending|passed|failed
    supersedesInspectionId: uuid("supersedes_inspection_id"),
    voided: boolean("voided").notNull().default(false),
    // Void audit trail (Task 3.3-tail).
    voidedBy: integer("voided_by"),
    voidedAt: timestamp("voided_at", tz),
    voidReason: text("void_reason"),
    // Three assay measurement-group snapshots (Task 3.5): quality/size/concentration.
    measurementGroups: jsonb("measurement_groups"),
    // Task 3.3-tail (offline replay): client-stamped time of the last assay merge,
    // so an out-of-order replay can't clobber newer certificate-bound measurements.
    measurementGroupsClientUpdatedAt: timestamp("measurement_groups_client_updated_at", tz),
    // ── Technical auto-sign snapshot (Task 3.5 signing slice) ──────────────
    // unsigned → pending_payment → signing → signed | failed
    signatureStatus: text("signature_status").notNull().default("unsigned"),
    signingAuthorityId: uuid("signing_authority_id"),
    signerUserId: integer("signer_user_id"),
    signerName: text("signer_name"),
    signerRole: text("signer_role"),
    signatureImage: text("signature_image"),
    stampImage: text("stamp_image"),
    unsignedHash: text("unsigned_hash"),
    signedHash: text("signed_hash"),
    signedArtifactKey: text("signed_artifact_key"),
    signedAt: timestamp("signed_at", tz),
    startedAt: timestamp("started_at", tz),
    completedAt: timestamp("completed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_qi_request").on(t.requestId),
    // Only one active (non-voided) execution per request.
    uniqueIndex("uniq_qi_active_request")
      .on(t.requestId)
      .where(sql`${t.voided} = false`),
  ],
);

export const qualityInspectionItemsTable = pgTable(
  "quality_inspection_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inspectionId: uuid("inspection_id")
      .notNull()
      .references(() => qualityInspectionsTable.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    inputType: text("input_type"),
    value: jsonb("value"),
    result: text("result"), // pass | fail | na
    blocksOnFail: boolean("blocks_on_fail").notNull().default(false),
    // Task 3.3-tail (offline replay): client-stamped edit time for last-writer-
    // by-intent so an out-of-order offline replay can't clobber a newer answer.
    clientUpdatedAt: timestamp("client_updated_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_qii_inspection").on(t.inspectionId),
    // One row per (inspection, item): the draft UPSERT conflict-targets this.
    uniqueIndex("uniq_qii_inspection_item").on(t.inspectionId, t.itemKey),
  ],
);

export const qualityInspectionFilesTable = pgTable(
  "quality_inspection_files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inspectionId: uuid("inspection_id")
      .notNull()
      .references(() => qualityInspectionsTable.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id"),
    sha256: text("sha256"),
    capturedAt: timestamp("captured_at", tz),
    deviceId: text("device_id"),
    gps: jsonb("gps"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_qif_inspection").on(t.inspectionId),
    // One link per (inspection, attachment): registerAttachment is content-
    // addressed, so identical re-uploads must NOT create duplicate evidence rows.
    // (Postgres treats NULL attachment_id as distinct, so drafts are unaffected.)
    uniqueIndex("uniq_qif_inspection_attachment").on(t.inspectionId, t.attachmentId),
  ],
);

// ── quality_inspection_sessions (offline lease) ─────────────────────────────
export const qualityInspectionSessionsTable = pgTable(
  "quality_inspection_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => qualityInspectionRequestsTable.id, { onDelete: "cascade" }),
    inspectionId: uuid("inspection_id"),
    assigneeUserId: integer("assignee_user_id"),
    deviceId: text("device_id"),
    templateVersion: integer("template_version"),
    leaseTokenHash: text("lease_token_hash"),
    baseServerVersion: integer("base_server_version"),
    expiresAt: timestamp("expires_at", tz),
    closedAt: timestamp("closed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [
    // One active (open) session per request.
    uniqueIndex("uniq_qis_active_request")
      .on(t.requestId)
      .where(sql`${t.closedAt} IS NULL`),
  ],
);

// ── sales_plan_reservations ─────────────────────────────────────────────────
export const salesPlanReservationsTable = pgTable(
  "sales_plan_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requestId: uuid("request_id").notNull().unique(),
    salesPlanId: integer("sales_plan_id").notNull(),
    quantity: numeric("quantity", { precision: 20, scale: 3 }).notNull(),
    status: text("status").notNull().default("held"), // held | released | consumed
    heldAt: timestamp("held_at", tz).defaultNow().notNull(),
    releasedAt: timestamp("released_at", tz),
    consumedAt: timestamp("consumed_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    // Origin of the reservation + what ultimately consumed it.
    sourceType: text("source_type").notNull().default("standalone_quality"),
    transportMovementRequestId: uuid("transport_movement_request_id"),
    consumedByType: text("consumed_by_type"),
    consumedDocumentId: text("consumed_document_id"),
  },
  (t) => [index("idx_spr_sales_plan").on(t.salesPlanId, t.status)],
);

// ── quality_inspection_fee_assessments (immutable, Task 3.5) ────────────────
// One assessment per completed inspection (passed OR failed — the lab work was
// performed). Resolves the effective published `quality_inspection_fee` version
// from the versioned formula plane (Task 0.5) and snapshots it immutably.
export const qualityInspectionFeeAssessmentsTable = pgTable(
  "quality_inspection_fee_assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    inspectionId: uuid("inspection_id").notNull().unique(),
    requestId: uuid("request_id").notNull(),
    outcome: text("outcome").notNull(), // passed | failed
    formulaVersionId: uuid("formula_version_id"),
    formulaVersion: integer("formula_version"),
    formulaExpression: text("formula_expression"),
    formulaHash: text("formula_hash"),
    inputVariables: jsonb("input_variables"),
    amount: numeric("amount", { precision: 20, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("LAK"),
    assessedByUserId: integer("assessed_by_user_id"),
    assessedAt: timestamp("assessed_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_qifa_request").on(t.requestId)],
);

export type QualityInspectionFeeAssessment =
  typeof qualityInspectionFeeAssessmentsTable.$inferSelect;
export type QualityInspectionRequest = typeof qualityInspectionRequestsTable.$inferSelect;
export type QualityInspectionRequestRevision = typeof qualityInspectionRequestRevisionsTable.$inferSelect;
export type QualityInspectionAppointment = typeof qualityInspectionAppointmentsTable.$inferSelect;
export type QualityInspection = typeof qualityInspectionsTable.$inferSelect;
export type SalesPlanReservation = typeof salesPlanReservationsTable.$inferSelect;
