import {
  pgTable,
  serial,
  text,
  timestamp,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

// LIFMIS integration (Lao Integrated Financial Management Information
// System — distinct from LAOFIDA which is the tax-side integration). LIFMIS
// is the Ministry of Finance budget/payment system; we sync revenue receipts
// from there to reconcile what mining companies actually paid.
export const lifmisSettingsTable = pgTable("lifmis_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const lifmisSyncLogsTable = pgTable("lifmis_sync_logs", {
  id: serial("id").primaryKey(),
  syncType: text("sync_type").notNull(),
  status: text("status").notNull(),
  message: text("message"),
  recordsProcessed: text("records_processed"),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  finishedAt: timestamp("finished_at"),
  payload: jsonb("payload").$type<Record<string, unknown>>(),
});

export const lifmisReceiptsTable = pgTable("lifmis_receipts", {
  id: serial("id").primaryKey(),
  receiptNo: text("receipt_no").unique(),
  tin: text("tin"),
  amount: text("amount"),
  currency: text("currency"),
  paymentDate: text("payment_date"),
  description: text("description"),
  matched: boolean("matched").notNull().default(false),
  matchedRecordType: text("matched_record_type"),
  matchedRecordId: text("matched_record_id"),
  raw: jsonb("raw").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
