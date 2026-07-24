import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

// Monthly compliance / production reports submitted by operators.
// Sections are stored as a flexible jsonb blob to avoid schema churn while
// the report template is still being finalised.
export const monthlyReportsTable = pgTable("monthly_reports", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id"),
  periodYear: integer("period_year").notNull(),
  periodMonth: integer("period_month").notNull(),
  sections: jsonb("sections").$type<Record<string, unknown>>(),
  status: text("status").notNull().default("draft"),
  rejectReason: text("reject_reason"),
  submittedAt: timestamp("submitted_at"),
  reviewedAt: timestamp("reviewed_at"),
  reviewerId: integer("reviewer_id"),
  docHash: text("doc_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
