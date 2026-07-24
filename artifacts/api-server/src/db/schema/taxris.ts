import {
  pgTable,
  serial,
  text,
  numeric,
  timestamp,
  index,
  integer,
  varchar,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const taxrisInvoicesTable = pgTable(
  "taxris_invoices",
  {
    id: serial("id").primaryKey(),
    trackingNumber: text("tracking_number").notNull().unique(),
    calculationId: text("calculation_id").notNull(),
    company: text("company").default(""),
    companyTin: text("company_tin").default(""),
    mineral: text("mineral").default(""),
    amount: numeric("amount").default("0"),
    currency: text("currency").default("LAK"),
    status: text("status").notNull().default("pending"), // "pending" | "paid"
    submittedAt: timestamp("submitted_at").defaultNow().notNull(),
    paidAt: timestamp("paid_at"),
    paymentRef: text("payment_ref"),
  },
  (t) => [
    index("idx_taxris_tracking").on(t.trackingNumber),
    index("idx_taxris_calc_id").on(t.calculationId),
    index("idx_taxris_status").on(t.status),
  ],
);

export type TaxRISInvoice = typeof taxrisInvoicesTable.$inferSelect;

export const taxAssessmentsTable = pgTable("tax_assessments", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  taxType: varchar("tax_type", { length: 100 }),
  assessedAmount: numeric("assessed_amount", { precision: 15, scale: 2 }),
  paidAmount: numeric("paid_amount", { precision: 15, scale: 2 }).default("0"),
  balance: numeric("balance", { precision: 15, scale: 2 }),
  dueDate: timestamp("due_date"),
  status: varchar("status", { length: 50 }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});
