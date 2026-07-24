import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { registerRequestsTable } from "./portal-register";
import { companyVerificationsTable } from "./portal-company-verifications";

// Workflow template — one per moduleId can be marked `is_default=true`.
// Steps are ordered approval gates; a single-step workflow behaves as a
// straight approve/reject. Multi-step chains (admin → director → minister)
// advance one step per approval.
export const workflowTemplatesTable = pgTable(
  "workflow_templates",
  {
    id: serial("id").primaryKey(),
    moduleId: text("module_id").notNull(),
    nameLao: text("name_lao").notNull(),
    nameEn: text("name_en").default(""),
    description: text("description").default(""),
    isActive: boolean("is_active").notNull().default(true),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_wf_templates_module").on(t.moduleId),
    index("idx_wf_templates_active").on(t.isActive),
  ],
);

export const workflowStepsTable = pgTable(
  "workflow_steps",
  {
    id: serial("id").primaryKey(),
    workflowId: integer("workflow_id")
      .notNull()
      .references(() => workflowTemplatesTable.id, { onDelete: "cascade" }),
    stepName: text("step_name").notNull(),
    stepOrder: integer("step_order").notNull(),
    assignedRole: text("assigned_role").notNull(),
    description: text("description").default(""),
    isTerminal: boolean("is_terminal").notNull().default(false),
    slaHours: integer("sla_hours"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_wf_step_order").on(t.workflowId, t.stepOrder),
    index("idx_wf_steps_workflow").on(t.workflowId),
  ],
);

// One row per (registration × workflow step). On chain init we create N rows
// with status="pending"; approvals march through them in stepOrder. Once the
// terminal row flips to approved, register_requests.status becomes "approved"
// and post-approve actions (create company, create user, queue email) fire.
export const registrationApprovalsTable = pgTable(
  "registration_approvals",
  {
    id: serial("id").primaryKey(),
    registrationId: integer("registration_id")
      .notNull()
      .references(() => registerRequestsTable.id, { onDelete: "cascade" }),
    workflowStepId: integer("workflow_step_id")
      .notNull()
      .references(() => workflowStepsTable.id),
    stepOrder: integer("step_order").notNull(),
    assignedRole: text("assigned_role").notNull(),
    status: text("status").notNull().default("pending"),
    comment: text("comment"),
    actorId: integer("actor_id"),
    actorName: text("actor_name"),
    actorRole: text("actor_role"),
    actedAt: timestamp("acted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_reg_approvals_reg").on(t.registrationId),
    index("idx_reg_approvals_status").on(t.status),
    uniqueIndex("uq_reg_approval_step").on(
      t.registrationId,
      t.workflowStepId,
    ),
  ],
);

// One row per (verification × sectionKey). sectionKey="__final__" is reserved
// for the final approval gate. Resubmission replaces the section row's status
// back to "pending" without touching previously-approved sections.
export const companyVerificationApprovalsTable = pgTable(
  "company_verification_approvals",
  {
    id: serial("id").primaryKey(),
    verificationId: integer("verification_id")
      .notNull()
      .references(() => companyVerificationsTable.id, { onDelete: "cascade" }),
    sectionKey: text("section_key").notNull(),
    workflowStepId: integer("workflow_step_id").references(
      () => workflowStepsTable.id,
    ),
    stepOrder: integer("step_order"),
    assignedRole: text("assigned_role"),
    status: text("status").notNull().default("pending"),
    comment: text("comment"),
    actorId: integer("actor_id"),
    actorName: text("actor_name"),
    actorRole: text("actor_role"),
    actedAt: timestamp("acted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_cv_approvals_ver").on(t.verificationId),
    index("idx_cv_approvals_section").on(t.sectionKey),
    index("idx_cv_approvals_status").on(t.status),
    uniqueIndex("uq_cv_approval_section").on(
      t.verificationId,
      t.sectionKey,
    ),
  ],
);

export type WorkflowTemplate = typeof workflowTemplatesTable.$inferSelect;
export type WorkflowStep = typeof workflowStepsTable.$inferSelect;
export type RegistrationApproval =
  typeof registrationApprovalsTable.$inferSelect;
export type CompanyVerificationApproval =
  typeof companyVerificationApprovalsTable.$inferSelect;

export const MODULE_IDS = {
  REGISTRATION: "registration",
  COMPANY_VERIFICATION: "company_verification",
} as const;

export const APPROVAL_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SUPERSEDED: "superseded",
} as const;

export const FINAL_SECTION_KEY = "__final__";

// Sections used by the 8-step company verification flow in mts-portal-v3.
// Final approval only succeeds when each of these has an approved row.
export const VERIFICATION_SECTION_KEYS = [
  "step1_company_type",
  "step2_headquarters",
  "step3_investment",
  "step4_mining_permit",
  "step5_location",
  "step6_machinery",
  "step7_equipment",
  "step8_labor",
] as const;

export type VerificationSectionKey =
  (typeof VERIFICATION_SECTION_KEYS)[number];
