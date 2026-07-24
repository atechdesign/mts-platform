import {
  pgTable,
  serial,
  varchar,
  integer,
  timestamp,
  numeric,
  text,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { companiesTable } from "./companies";

/**
 * Module `mineral-quality-control` (ກວດຄຸນນະພາບແຮ່ທາດ) — AI-265.
 *
 * Backs the 5-step approval workflow `wf_mqc` opened from an approved Sales
 * Plan (RequestQualityInspectionModal is Step 1). Kept SELF-CONTAINED from the
 * legacy Flow 02 `quality_inspection_requests` tables on purpose: this flow is
 * sales-plan driven, quarterly, and ends by issuing a signed ໜັງສືແຈ້ງຈຳໜ່າຍ.
 *
 * Table + column conventions mirror `sales_declarations` (see production.ts):
 * serial int PKs (frontend routes use numeric ids, e.g. /mineral-quality-control/53),
 * numeric(15,2) money, varchar status columns, defaultNow() audit timestamps.
 *
 * The step lifecycle is tracked on the request row:
 *   step 1  create              status=pending      currentStep=1
 *   step 2  confirm appointment status=confirmed|rejected  currentStep=2
 *   step 3  quality report + QR (quality_* filled, mqc_payments row)  currentStep=3
 *   step 4  payment callback    payment.status=paid currentStep=4
 *   step 5  issue + auto-sign   declaration_letter_no + signed_document_url  currentStep=5
 */
export const mqcRequestsTable = pgTable("mqc_requests", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  companyName: varchar("company_name", { length: 255 }),
  // Upstream sales plan the request derives from (→ quota_sales.id). Nullable
  // because the modal is opened with company + year and the plan link is
  // resolved by the caller.
  salesPlanId: integer("sales_plan_id"),
  year: integer("year"),
  period: varchar("period", { length: 20 }), // e.g. "2026-Q1"
  // ── Step 1 request fields (RequestQualityInspectionModal) ──
  route: varchar("route", { length: 100 }),
  vehicle: varchar("vehicle", { length: 100 }),
  borderGate: varchar("border_gate", { length: 100 }),
  transitCountry: varchar("transit_country", { length: 100 }),
  destinationCountry: varchar("destination_country", { length: 100 }),
  buyer: varchar("buyer", { length: 255 }),
  pitPrice: numeric("pit_price", { precision: 15, scale: 2 }),
  currency: varchar("currency", { length: 8 }).default("USD"),
  appointmentAt: timestamp("appointment_at"), // date + time combined
  // ── Workflow tracking ──
  workflowCode: varchar("workflow_code", { length: 32 }).default("wf_mqc"),
  currentStep: integer("current_step").default(1),
  // pending → confirmed | rejected. `pending` = awaiting the department's
  // appointment confirmation (Step 2); the value set the frontend already uses.
  status: varchar("status", { length: 32 }).default("pending"),
  rejectionReason: text("rejection_reason"),
  // ── Step 3 quality report ──
  qualityGrade: varchar("quality_grade", { length: 100 }), // ຄຸນນະພາບແຮ່ທາດ
  mineralSize: varchar("mineral_size", { length: 100 }), // ຂະໜາດແຮ່ທາດ
  moisture: numeric("moisture", { precision: 5, scale: 2 }), // ຄວາມຊຸ່ມ (%)
  qualityReportedAt: timestamp("quality_reported_at"),
  qualityReportedByUserId: integer("quality_reported_by_user_id"),
  // ── Step 5 issued document (auto-signature) ──
  declarationLetterNo: varchar("declaration_letter_no", { length: 100 }),
  signedDocumentUrl: text("signed_document_url"),
  signerName: varchar("signer_name", { length: 255 }),
  signedAt: timestamp("signed_at"),
  // ── Audit ──
  submittedByUserId: integer("submitted_by_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sale-contract uploads (ສັນຍາຊື້-ຂາຍ) — multi-file, one row per file. Bytes
// are stored via the shared /api/upload pipeline; only the /uploads/<f> URL is
// persisted here (same approach as sales_declarations.contract_file_url).
export const mqcAttachmentsTable = pgTable("mqc_attachments", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => mqcRequestsTable.id),
  fileUrl: text("file_url").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

// QR payment for the quality-inspection fee (Step 3 generates, Step 4 settles).
// One active payment per request; a superseding QR inserts a new row.
export const mqcPaymentsTable = pgTable("mqc_payments", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id")
    .notNull()
    .references(() => mqcRequestsTable.id),
  amount: numeric("amount", { precision: 15, scale: 2 }),
  currency: varchar("currency", { length: 8 }).default("USD"),
  reference: varchar("reference", { length: 100 }), // provider order/reference no
  qrPayload: text("qr_payload"), // scannable string (frontend renders the QR)
  qrImageUrl: text("qr_image_url"), // optional hosted QR image
  provider: varchar("provider", { length: 50 }).default("dev"),
  // pending → paid | failed
  status: varchar("status", { length: 32 }).default("pending"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const mqcRequestsRelations = relations(
  mqcRequestsTable,
  ({ one, many }) => ({
    company: one(companiesTable, {
      fields: [mqcRequestsTable.companyId],
      references: [companiesTable.id],
    }),
    attachments: many(mqcAttachmentsTable),
    payments: many(mqcPaymentsTable),
  }),
);

export const mqcAttachmentsRelations = relations(
  mqcAttachmentsTable,
  ({ one }) => ({
    request: one(mqcRequestsTable, {
      fields: [mqcAttachmentsTable.requestId],
      references: [mqcRequestsTable.id],
    }),
  }),
);

export const mqcPaymentsRelations = relations(mqcPaymentsTable, ({ one }) => ({
  request: one(mqcRequestsTable, {
    fields: [mqcPaymentsTable.requestId],
    references: [mqcRequestsTable.id],
  }),
}));
