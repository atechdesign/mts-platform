import {
  pgTable,
  serial,
  varchar,
  integer,
  timestamp,
  numeric,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { companiesTable } from "./companies";

export const productionPlansTable = pgTable("production_plans", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  concessionProjectId: integer("concession_project_id"),
  year: integer("year").notNull(),
  mineralType: varchar("mineral_type", { length: 100 }),
  plannedVolume: numeric("planned_volume", { precision: 15, scale: 2 }),
  unit: varchar("unit", { length: 50 }).default("ໂຕນ"),
  status: varchar("status", { length: 50 }).default("Pending"),
  approvalStatus: varchar("approval_status", { length: 32 }).default("approved"),
  submittedByUserId: integer("submitted_by_user_id"),
  submittedAt: timestamp("submitted_at"),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const productionActualsTable = pgTable("production_actuals", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id").references(() => productionPlansTable.id),
  companyId: integer("company_id").references(() => companiesTable.id),
  concessionProjectId: integer("concession_project_id"),
  month: integer("month").notNull(),
  actualVolume: numeric("actual_volume", { precision: 15, scale: 2 }),
  approvalStatus: varchar("approval_status", { length: 32 }).default("approved"),
  submittedByUserId: integer("submitted_by_user_id"),
  submittedAt: timestamp("submitted_at"),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  recordedAt: timestamp("recorded_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const mineralQualityTable = pgTable("mineral_quality", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  concessionProjectId: integer("concession_project_id"),
  qualityInspectionId: uuid("quality_inspection_id"),
  mineralType: varchar("mineral_type", { length: 100 }),
  grade: numeric("grade", { precision: 5, scale: 2 }), // e.g. 99.99
  moisture: numeric("moisture", { precision: 5, scale: 2 }),
  impurities: numeric("impurities", { precision: 5, scale: 2 }),
  sampleDate: timestamp("sample_date"),
  labName: varchar("lab_name", { length: 255 }),
  status: varchar("status", { length: 50 }).default("Passed"),
  approvalStatus: varchar("approval_status", { length: 32 }).default("approved"),
  submittedByUserId: integer("submitted_by_user_id"),
  submittedAt: timestamp("submitted_at"),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const salesDeclarationsTable = pgTable("sales_declarations", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  mineralType: varchar("mineral_type", { length: 100 }),
  volume: numeric("volume", { precision: 15, scale: 2 }),
  buyerType: varchar("buyer_type", { length: 50 }), // domestic or export
  buyerName: varchar("buyer_name", { length: 255 }),
  price: numeric("price", { precision: 15, scale: 2 }),
  totalValue: numeric("total_value", { precision: 15, scale: 2 }),
  shipmentId: varchar("shipment_id", { length: 100 }),
  saleDate: timestamp("sale_date"),
  // ── Product + export detail ─────────────────────────────────
  // Captured by the create form (CreateSalesDeclarationForm) but
  // historically dropped on save. Persisted so an SD-sourced resource
  // calculation + its TaxRIS barcode can inherit the mineral, contract,
  // and export-route fields instead of failing with CD 903 (parameters
  // not set). All nullable — older rows simply have them blank.
  unit: varchar("unit", { length: 32 }),
  mineralNameEn: varchar("mineral_name_en", { length: 255 }),
  hsCode: varchar("hs_code", { length: 32 }),
  productType: varchar("product_type", { length: 100 }),
  grade: varchar("grade", { length: 100 }),
  size: varchar("size", { length: 100 }),
  transportMode: varchar("transport_mode", { length: 100 }),
  routeFrom: varchar("route_from", { length: 255 }),
  customsOffice: varchar("customs_office", { length: 255 }),
  province: varchar("province", { length: 100 }),
  destinationCountry: varchar("destination_country", { length: 100 }),
  contractNo: varchar("contract_no", { length: 100 }),
  contractDate: timestamp("contract_date"),
  miningLicenseId: varchar("mining_license_id", { length: 100 }),
  proposalLetterNo: varchar("proposal_letter_no", { length: 100 }),
  royaltyReceiptNo: varchar("royalty_receipt_no", { length: 100 }),
  royaltyReceiptDate: timestamp("royalty_receipt_date"),
  // Real uploaded attachment URLs (final-workflow §4.1): the sale contract +
  // commitment-payment receipt. Previously the form sent only the filename and
  // the backend dropped it; now the files are uploaded to /api/upload and the
  // returned /uploads/<file> URL is persisted here.
  contractFileUrl: text("contract_file_url"),
  receiptFileUrl: text("receipt_file_url"),
  status: varchar("status", { length: 50 }).default("pending"),
  // ── Approval workflow ─────────────────────────────────────
  // Mirrors the pattern already established on quota_plans /
  // quota_sales (see /db/schema/quotas.ts). `workflowId` points
  // at the approval_workflows row picked at create time;
  // `currentStep` is the 1-based index of the step that needs
  // to act next. `approvalStatus` is the lifecycle gate
  // governing visibility on the inbox + table.
  workflowId: integer("workflow_id"),
  currentStep: integer("current_step").default(0),
  approvalStatus: varchar("approval_status", { length: 32 }).default(
    "pending_review",
  ),
  // draft | pending_review | approved | rejected | revision_requested
  submittedByUserId: integer("submitted_by_user_id"),
  submittedAt: timestamp("submitted_at"),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  // ── Lineage (ADR 0005 / Phase 1) ────────────────────────────
  // Upstream refs the declaration is derived from. `calculationId`
  // points DOWN to the resource calculation auto-created AFTER this
  // declaration is approved (D1); UNIQUE(sales_declaration_id) on the
  // calculations side guarantees one calc per declaration.
  salesPlanId: integer("sales_plan_id"), // → quota_sales.id
  annualQuotaId: integer("annual_quota_id"), // → quota_plans.id
  concessionProjectId: integer("concession_project_id"),
  calculationId: text("calculation_id"), // → calculations.id (text PK)
  lineageStatus: text("lineage_status"),
  lineageNote: text("lineage_note"),
  lineageReviewedAt: timestamp("lineage_reviewed_at"),
  // ── Flow 02 (Quality Inspection) lineage/sourcing ─────────────
  qualityInspectionRequestId: uuid("quality_inspection_request_id"),
  qualityInspectionId: uuid("quality_inspection_id"),
  annualCertificateId: uuid("annual_certificate_id"),
  annualAllocationId: uuid("annual_allocation_id"),
  contractAttachmentId: uuid("contract_attachment_id"),
  contractHash: text("contract_hash"),
  sourceType: text("source_type"),
  lotNumber: text("lot_number"),
  documentHash: text("document_hash"),
  createdAt: timestamp("created_at").defaultNow(),
});

// ── Drizzle Relational API declarations ─────────────────────────────────────
// Required for db.query.X.findMany({ with: { ... } }) to work
export const salesDeclarationsRelations = relations(
  salesDeclarationsTable,
  ({ one }) => ({
    company: one(companiesTable, {
      fields: [salesDeclarationsTable.companyId],
      references: [companiesTable.id],
    }),
  }),
);

export const productionPlansRelations = relations(
  productionPlansTable,
  ({ one }) => ({
    company: one(companiesTable, {
      fields: [productionPlansTable.companyId],
      references: [companiesTable.id],
    }),
  }),
);

export const mineralQualityRelations = relations(
  mineralQualityTable,
  ({ one }) => ({
    company: one(companiesTable, {
      fields: [mineralQualityTable.companyId],
      references: [companiesTable.id],
    }),
  }),
);
