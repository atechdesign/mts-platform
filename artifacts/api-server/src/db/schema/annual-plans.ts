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
 * Flow 01 — Annual Plan aggregate + payment + certificate (ADR 0006, Phase 1).
 *
 * A NEW, UUID-keyed aggregate that sits ALONGSIDE the legacy `quota_plans`
 * (which stays the issued-quota row); an application backlinks to the quota it
 * eventually activates. Review / payment / certificate are separate status axes
 * — never one field. Migration `drizzle/0025_annual_plan_flow.sql` creates every
 * table below up front; later Phase-1 tasks implement services on this additive
 * schema. Authoritative DDL runs on boot via `ensureAnnualPlanSchema`.
 *
 * FKs to legacy integer tables (companies, concession_projects, quota_plans,
 * system_users) keep their integer type; new PKs are UUID.
 */

const tz = { withTimezone: true, mode: "string" } as const;

// ── annual_plan_applications ────────────────────────────────────────────────
export const annualPlanApplicationsTable = pgTable(
  "annual_plan_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: integer("company_id").notNull(),
    concessionProjectId: integer("concession_project_id").notNull(),
    planYear: integer("plan_year").notNull(),
    currentRevisionNo: integer("current_revision_no").notNull().default(0),
    // Optimistic concurrency, distinct from revision number.
    lockVersion: integer("lock_version").notNull().default(0),
    // Authoritative review status; overall phase is DERIVED from review +
    // payment + certificate children (never stored as one field).
    reviewStatus: text("review_status").notNull().default("draft"),
    workflowId: integer("workflow_id"),
    currentStep: integer("current_step").notNull().default(0),
    decisionReason: text("decision_reason"),
    // Fee override (Stage 2 — stakeholder decision; the real fee formula is not
    // finalized). An authorized manual amount that takes precedence over the
    // computed formula fee. Null = use the formula. Set/cleared only before the
    // fee is paid, via the fee-override command, which records who + when.
    customAmount: numeric("custom_amount", { precision: 20, scale: 2 }),
    customAmountCurrency: text("custom_amount_currency"),
    customAmountReason: text("custom_amount_reason"),
    customAmountSetByUserId: integer("custom_amount_set_by_user_id"),
    customAmountSetAt: timestamp("custom_amount_set_at", tz),
    // Backlinks to the current children (nullable until they exist).
    currentPaymentOrderId: uuid("current_payment_order_id"),
    currentCertificateId: uuid("current_certificate_id"),
    submittedAt: timestamp("submitted_at", tz),
    submittedByUserId: integer("submitted_by_user_id"),
    reviewedAt: timestamp("reviewed_at", tz),
    reviewedByUserId: integer("reviewed_by_user_id"),
    cancelledAt: timestamp("cancelled_at", tz),
    cancelledByUserId: integer("cancelled_by_user_id"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", tz),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_apa_company").on(t.companyId),
    index("idx_apa_project").on(t.concessionProjectId),
    index("idx_apa_review_status").on(t.reviewStatus),
    // One ACTIVE application per (company, project, year) — rejected/cancelled/
    // deleted excluded so a company can re-apply after a terminal outcome.
    uniqueIndex("uniq_apa_active")
      .on(t.companyId, t.concessionProjectId, t.planYear)
      .where(
        sql`${t.reviewStatus} NOT IN ('rejected', 'cancelled') AND ${t.deletedAt} IS NULL`,
      ),
  ],
);

// ── annual_plan_drafts ──────────────────────────────────────────────────────
export const annualPlanDraftsTable = pgTable("annual_plan_drafts", {
  id: uuid("id").defaultRandom().primaryKey(),
  // One mutable draft per application; PATCH never mutates a submitted revision.
  applicationId: uuid("application_id")
    .notNull()
    .unique()
    .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
  // The editable five-section payload + allocations working set.
  payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
  draftLockVersion: integer("draft_lock_version").notNull().default(0),
  createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
});

// ── annual_plan_revisions (immutable) ───────────────────────────────────────
export const annualPlanRevisionsTable = pgTable(
  "annual_plan_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
    revisionNo: integer("revision_no").notNull(),
    // Full five-section + allocations snapshot at submit time.
    snapshot: jsonb("snapshot").notNull(),
    changedFields: jsonb("changed_fields"),
    changeSummary: text("change_summary"),
    contentHash: text("content_hash"),
    submittedByUserId: integer("submitted_by_user_id"),
    submittedAt: timestamp("submitted_at", tz).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uniq_apr_application_revision").on(t.applicationId, t.revisionNo),
  ],
);

// ── annual_plan_reviews (immutable) ─────────────────────────────────────────
export const annualPlanReviewsTable = pgTable(
  "annual_plan_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
    revisionNo: integer("revision_no").notNull(),
    decision: text("decision").notNull(), // approve | reject | request_changes
    reason: text("reason"),
    // Validated JSON-pointer annotations for changes_requested/reject.
    fieldAnnotations: jsonb("field_annotations"),
    reviewerUserId: integer("reviewer_user_id"),
    reviewerDepartment: text("reviewer_department"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_aprv_application").on(t.applicationId, t.revisionNo)],
);

// ── annual_plan_allocations ─────────────────────────────────────────────────
export const annualPlanAllocationsTable = pgTable(
  "annual_plan_allocations",
  {
    // Stable allocation key — kept across revisions for the same mineral+period.
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
    mineralNormalized: text("mineral_normalized").notNull(),
    mineralLabel: text("mineral_label"),
    unit: text("unit").notNull(),
    // Stable server period id (not a display label).
    periodId: text("period_id").notNull(),
    requestedQuantity: numeric("requested_quantity", { precision: 20, scale: 3 }).notNull(),
    approvedQuantity: numeric("approved_quantity", { precision: 20, scale: 3 }),
    active: boolean("active").notNull().default(true),
    // The annual quota this allocation belongs to — nullable until issuance;
    // many period allocations of one mineral share one quota_plan row.
    quotaPlanId: integer("quota_plan_id"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
  },
  (t) => [
    index("idx_apal_application").on(t.applicationId),
    index("idx_apal_quota_plan").on(t.quotaPlanId),
    // One active allocation per (application, normalized mineral, period).
    uniqueIndex("uniq_apal_active_key")
      .on(t.applicationId, t.mineralNormalized, t.periodId)
      .where(sql`${t.active} = true`),
  ],
);

// ── annual_plan_fee_assessments (immutable) ─────────────────────────────────
export const annualPlanFeeAssessmentsTable = pgTable(
  "annual_plan_fee_assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
    revisionNo: integer("revision_no").notNull(),
    // Snapshot of the resolving formula (from the `formulas` table).
    formulaId: integer("formula_id"),
    formulaVersionId: uuid("formula_version_id"),
    formulaVersion: integer("formula_version"),
    formulaCode: text("formula_code"),
    formulaSnapshot: text("formula_snapshot"),
    formulaHash: text("formula_hash"),
    inputVariables: jsonb("input_variables"),
    amount: numeric("amount", { precision: 20, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("LAK"),
    assessedByUserId: integer("assessed_by_user_id"),
    assessedAt: timestamp("assessed_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_apfa_application").on(t.applicationId, t.revisionNo)],
);

// ── document_signing_authorities ────────────────────────────────────────────
export const documentSigningAuthoritiesTable = pgTable(
  "document_signing_authorities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    scope: text("scope").notNull(), // e.g. annual_plan_certificate
    signerUserId: integer("signer_user_id").notNull(),
    validFrom: timestamp("valid_from", tz).notNull(),
    validTo: timestamp("valid_to", tz),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [index("idx_dsa_scope").on(t.scope, t.active)],
);

// ── annual_plan_certificates ────────────────────────────────────────────────
export const annualPlanCertificatesTable = pgTable(
  "annual_plan_certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .unique()
      .references(() => annualPlanApplicationsTable.id, { onDelete: "cascade" }),
    certificateNumber: text("certificate_number").unique(),
    payload: jsonb("payload"),
    version: integer("version").notNull().default(1),
    // Immutable signer/signature/stamp snapshot at issue time.
    signerUserId: integer("signer_user_id"),
    signerName: text("signer_name"),
    signerRole: text("signer_role"),
    signatureImage: text("signature_image"),
    stampImage: text("stamp_image"),
    documentHash: text("document_hash"),
    signatureHash: text("signature_hash"),
    verificationTokenHash: text("verification_token_hash"),
    // Private artifact — no permanent public URL.
    storageKey: text("storage_key"),
    attachmentId: uuid("attachment_id"),
    status: text("status").notNull().default("not_ready"), // not_ready|generating|issued|failed|revoked
    issuedAt: timestamp("issued_at", tz),
    failedAt: timestamp("failed_at", tz),
    revokedAt: timestamp("revoked_at", tz),
    revokeReason: text("revoke_reason"),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_apc_status").on(t.status),
    index("idx_apc_verification").on(t.verificationTokenHash),
  ],
);

export type AnnualPlanApplication = typeof annualPlanApplicationsTable.$inferSelect;
export type NewAnnualPlanApplication = typeof annualPlanApplicationsTable.$inferInsert;
export type AnnualPlanDraft = typeof annualPlanDraftsTable.$inferSelect;
export type AnnualPlanRevision = typeof annualPlanRevisionsTable.$inferSelect;
export type AnnualPlanReview = typeof annualPlanReviewsTable.$inferSelect;
export type AnnualPlanAllocation = typeof annualPlanAllocationsTable.$inferSelect;
export type AnnualPlanFeeAssessment = typeof annualPlanFeeAssessmentsTable.$inferSelect;
export type DocumentSigningAuthority = typeof documentSigningAuthoritiesTable.$inferSelect;
export type AnnualPlanCertificate = typeof annualPlanCertificatesTable.$inferSelect;
