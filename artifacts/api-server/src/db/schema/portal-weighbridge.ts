import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  numeric,
  jsonb,
} from "drizzle-orm/pg-core";

// Weighbridge integration — per-truck weight measurements at gates /
// checkpoints. Complements transport-data's checkpoint_scans (those record
// permit scans; this records actual mass).
export const weighbridgeGatesTable = pgTable("weighbridge_gates", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  location: text("location"),
  province: text("province"),
  status: text("status").notNull().default("active"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const weighbridgeRecordsTable = pgTable("weighbridge_records", {
  id: serial("id").primaryKey(),
  gateCode: text("gate_code"),
  plate: text("plate"),
  permitNo: text("permit_no"),
  companyId: integer("company_id"),
  mineral: text("mineral"),
  grossKg: numeric("gross_kg"),
  tareKg: numeric("tare_kg"),
  netKg: numeric("net_kg"),
  scannedAt: timestamp("scanned_at").defaultNow().notNull(),
  photoUrl: text("photo_url"),
  raw: jsonb("raw").$type<Record<string, unknown>>(),
});
