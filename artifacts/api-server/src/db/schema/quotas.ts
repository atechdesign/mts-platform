import {
  pgTable,
  serial,
  integer,
  text,
  numeric,
  timestamp,
  uuid,
  index,
  uniqueIndex,
  jsonb,
  AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { companiesTable } from "./companies";

/**
 * quota_plans — annual mineral extraction quota assigned to a company.
 *
 * Lineage fields (added 2026-04):
 *   sourceYear      = original year this allocation was issued in
 *   parentQuotaId   = self-ref; if non-null, this row is a CARRYOVER
 *                     of the remaining balance from parentQuotaId
 *   half            = 'h1' | 'h2' | 'full' — calendar half-year split
 *   quantityConsumed/Remaining = running balance, decremented when
 *                                quota_sales rows are recorded
 *   status          = 'active' | 'exhausted' | 'rolled_over' | 'cancelled'
 */
export const quotaPlansTable = pgTable(
  "quota_plans",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").references(() => companiesTable.id),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    seqNo: text("seq_no"),
    companyName: text("company_name").notNull(),
    concessionArea: text("concession_area"),
    mineralType: text("mineral_type"),
    agreementNo: text("agreement_no"),
    agreementDate: text("agreement_date"),
    certNo: text("cert_no"),
    certDate: text("cert_date"),
    unit: text("unit").default("ກຼາມ"),
    planAmount: numeric("plan_amount"),
    note: text("note"),

    // FK → concession_projects.id (ADR 0005). Annual quota must point at
    // an approved/active project, and mineralType must be in that
    // project's minerals_allowed (enforced at the API layer in Phase 4).
    concessionProjectId: integer("concession_project_id"),
    annualPlanApplicationId: uuid("annual_plan_application_id"),

    // ── Lineage (added for rollover/carryover support) ────────────
    sourceYear: integer("source_year"),
    parentQuotaId: integer("parent_quota_id").references(
      (): AnyPgColumn => quotaPlansTable.id,
    ),
    half: text("half").default("full"), // 'h1' | 'h2' | 'full'

    // ── Running balance (decremented by quota_sales) ──────────────
    quantityConsumed: numeric("quantity_consumed").default("0"),
    quantityRemaining: numeric("quantity_remaining"),

    // ── Lifecycle status ──────────────────────────────────────────
    status: text("status").default("active"),
    // active | exhausted | rolled_over | cancelled

    // ── Approval workflow (added 2026-05-19) ──────────────────────
    // The lifecycle of a plan from a company-submitted request to an
    // active allocation is tracked by `approvalStatus`. `status` above
    // governs the post-approval lifecycle (active/exhausted/rolled_over);
    // `approvalStatus` governs the pre-approval lifecycle.
    approvalStatus: text("approval_status").default("approved"),
    // draft | pending_review | approved | rejected | revision_requested
    submittedByUserId: integer("submitted_by_user_id"),
    submittedAt: timestamp("submitted_at"),
    workflowId: integer("workflow_id"),
    currentStep: integer("current_step").default(0),
    approvedByUserId: integer("approved_by_user_id"),
    approvedAt: timestamp("approved_at"),
    rejectionReason: text("rejection_reason"),

    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at"),
    deletedAt: timestamp("deleted_at"),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_qp_year").on(t.year),
    index("idx_qp_tin").on(t.tin),
    index("idx_qp_concession_project").on(t.concessionProjectId),
    index("idx_qp_annual_application").on(t.annualPlanApplicationId),
    index("idx_qp_source_year").on(t.sourceYear),
    index("idx_qp_parent").on(t.parentQuotaId),
    index("idx_qp_status").on(t.status),
    index("idx_qp_approval_status").on(t.approvalStatus),
    index("idx_qp_submitted_by").on(t.submittedByUserId),
    index("idx_qp_workflow").on(t.workflowId),
    index("idx_qp_company_name").on(t.companyName),
    index("idx_qp_created_at").on(t.createdAt),
    // Partial unique index: a given parent quota plan can only have ONE
    // child rollover. Prevents the race where two approvers concurrently
    // call rolloverPlan on the same parent and both create child plans.
    uniqueIndex("idx_qp_parent_unique")
      .on(t.parentQuotaId)
      .where(sql`parent_quota_id IS NOT NULL`),
  ],
);

/**
 * quota_sales — sales plan derived from a parent quota_plan.
 *
 * Each row represents an admin-approved allocation of a quota into
 * export + domestic sales targets. Multiple quota_sales can exist per
 * quota_plan, but their combined qtyTotal must not exceed the parent's
 * planAmount (enforced at the API layer).
 *
 * `quotaPlanId` was added 2026-04 to make the linkage explicit. Older
 * rows imported before that may have it null — the backfill script
 * matches them by (tin, year, mineralType).
 */
export const quotaSalesTable = pgTable(
  "quota_sales",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").references(() => companiesTable.id),
    year: integer("year").notNull(),
    tin: text("tin").notNull(),
    seqNo: text("seq_no"),
    companyName: text("company_name").notNull(),
    concessionArea: text("concession_area"),
    mineralType: text("mineral_type"),
    decisionNo: text("decision_no"),
    decisionDate: text("decision_date"),
    certNo: text("cert_no"),
    certDate: text("cert_date"),
    unit: text("unit").default("ກຼາມ"),
    qtyExport: numeric("qty_export"),
    qtyDomestic: numeric("qty_domestic"),
    qtyTotal: numeric("qty_total"),
    remark: text("remark"),
    lineageStatus: text("lineage_status"),
    lineageNote: text("lineage_note"),
    lineageReviewedAt: timestamp("lineage_reviewed_at"),

    // ── Link to parent quota plan (FK) ────────────────────────────
    quotaPlanId: integer("quota_plan_id").references(
      () => quotaPlansTable.id,
    ),
    // Denormalised FK → concession_projects.id (ADR 0005), inherited from
    // the parent quota_plan so sales-plan queries can scope by project.
    concessionProjectId: integer("concession_project_id"),

    // ── Approval workflow (added 2026-05-19) — mirrors quota_plans ──
    approvalStatus: text("approval_status").default("approved"),
    // draft | pending_review | approved | rejected | revision_requested
    submittedByUserId: integer("submitted_by_user_id"),
    submittedAt: timestamp("submitted_at"),
    workflowId: integer("workflow_id"),
    currentStep: integer("current_step").default(0),
    approvedByUserId: integer("approved_by_user_id"),
    approvedAt: timestamp("approved_at"),
    rejectionReason: text("rejection_reason"),

    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("idx_qs_year").on(t.year),
    index("idx_qs_tin").on(t.tin),
    index("idx_qs_quota_plan").on(t.quotaPlanId),
    index("idx_qs_concession_project").on(t.concessionProjectId),
    index("idx_qs_company_name").on(t.companyName),
    index("idx_qs_approval_status").on(t.approvalStatus),
    index("idx_qs_lineage_status").on(t.lineageStatus),
    index("idx_qs_submitted_by").on(t.submittedByUserId),
  ],
);

/**
 * quota_consumption_log — append-only audit of every change to a
 * quota_plan's consumed/remaining balance.
 *
 * Written by the API whenever:
 *   - a quota_sale is created or updated   → action = 'sale_allocate'
 *   - a sale is cancelled / rolled back    → action = 'sale_reverse'
 *   - manual admin adjustment              → action = 'manual_adjust'
 *   - rollover from prior year             → action = 'rollover_in'
 *   - rollover sweeps remainder out         → action = 'rollover_out'
 *
 * Provides the audit trail required by FIFO consumption rules.
 */
export const quotaConsumptionLogTable = pgTable(
  "quota_consumption_log",
  {
    id: serial("id").primaryKey(),
    quotaPlanId: integer("quota_plan_id")
      .notNull()
      .references(() => quotaPlansTable.id),
    quotaSaleId: integer("quota_sale_id").references(() => quotaSalesTable.id),
    action: text("action").notNull(),
    // sale_allocate | sale_reverse | manual_adjust | rollover_in | rollover_out
    quantity: numeric("quantity").notNull(),
    balanceAfter: numeric("balance_after"),
    reverseOf: integer("reverse_of"),
    actorUserId: integer("actor_user_id"),
    note: text("note"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_qcl_plan").on(t.quotaPlanId),
    index("idx_qcl_action").on(t.action),
    index("idx_qcl_created").on(t.createdAt),
  ],
);

/**
 * quota_approval_records — append-only audit of every action in the
 * approval workflow for a quota_plan or quota_sale request.
 *
 * One row per (record, action) — when a submitter creates the request,
 * when each approver acts at each workflow step, and when a final
 * decision is rendered. Powers the "approval timeline" UI on both the
 * portal (read-only) and admin (with action buttons).
 */
export const quotaApprovalRecordsTable = pgTable(
  "quota_approval_records",
  {
    id: serial("id").primaryKey(),
    recordType: text("record_type").notNull(),
    // 'quota_plan' | 'quota_sale'
    recordId: integer("record_id").notNull(),
    workflowId: integer("workflow_id"),
    stepIndex: integer("step_index").notNull().default(0),
    stepName: text("step_name"),
    action: text("action").notNull(),
    // submit | approve | reject | request_revision | comment
    actorUserId: integer("actor_user_id"),
    actorRole: text("actor_role"),
    actorName: text("actor_name"),
    comment: text("comment"),
    // E-signature snapshot — populated only when the step that was acted on
    // has `requiresESignature: true` (workflow-builder toggle). Self-healed
    // by ensureESignatureSchema() so a cold DB adds this column on boot.
    eSignature: jsonb("e_signature"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_qar_record").on(t.recordType, t.recordId),
    index("idx_qar_workflow").on(t.workflowId),
    index("idx_qar_actor").on(t.actorUserId),
    index("idx_qar_created").on(t.createdAt),
    // Composite index for the timeline/inbox queries that filter by the
    // acting user and order by createdAt desc.
    index("idx_qar_actor_created").on(t.actorUserId, t.createdAt.desc()),
  ],
);

/**
 * quota_fines — fines attached to a quota_plan (typically discovered
 * during carryover/rollover, e.g. underuse penalty, late-report fine,
 * or manual admin adjustment).
 *
 * status lifecycle:
 *   'pending' → 'paid'   (paidAt set)
 *   'pending' → 'waived' (paidAt set, amount kept for audit)
 */
export const quotaFinesTable = pgTable(
  "quota_fines",
  {
    id: serial("id").primaryKey(),
    quotaPlanId: integer("quota_plan_id")
      .notNull()
      .references(() => quotaPlansTable.id),
    fineType: text("fine_type").notNull(),
    // underuse | late_report | manual | rollover_penalty
    fineAmount: numeric("fine_amount").notNull(),
    currency: text("currency").default("LAK"),
    fineReason: text("fine_reason"),
    status: text("status").notNull().default("pending"),
    // pending | paid | waived
    paidAt: timestamp("paid_at"),
    actorUserId: integer("actor_user_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_qf_plan").on(t.quotaPlanId),
    index("idx_qf_status").on(t.status),
    index("idx_qf_type").on(t.fineType),
    index("idx_qf_created").on(t.createdAt),
  ],
);
