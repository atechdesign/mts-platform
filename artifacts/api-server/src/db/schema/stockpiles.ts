import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  numeric,
  boolean,
  integer,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const stockpilesTable = pgTable("stockpiles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  location: varchar("location", { length: 255 }).notNull(),
  staff: varchar("staff", { length: 100 }),
  cctvId: varchar("cctv_id", { length: 100 }),
  companyId: integer("company_id").references(() => companiesTable.id),
  companyName: varchar("company_name", { length: 255 }), // Denormalized for easier querying
  alert: boolean("alert").default(false),
  // Yard-level descriptive fields (used by company detail page)
  yardType: varchar("yard_type", { length: 50 }), // 'ຢູ່ນອກເໝືອງ' | 'ຢູ່ໃນເໝືອງ'
  ownership: varchar("ownership", { length: 50 }), // 'ລານເຊົ່າ' | 'ລານຂອງເຮົາ'
  mapUrl: varchar("map_url", { length: 500 }),
  sizeHectare: numeric("size_hectare", { precision: 12, scale: 2 }),
  capacityTons: numeric("capacity_tons", { precision: 15, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const stockpileZonesTable = pgTable("stockpile_zones", {
  id: serial("id").primaryKey(),
  stockpileId: integer("stockpile_id").references(() => stockpilesTable.id).notNull(),
  zoneCode: varchar("zone_code", { length: 50 }).notNull(), // E.g., 'A', 'B'
  mineralType: varchar("mineral_type", { length: 100 }).notNull(), // 'ທອງຄຳ', 'ທອງແດງ'
  grade: numeric("grade", { precision: 5, scale: 2 }),
  capacity: numeric("capacity", { precision: 15, scale: 2 }).notNull(),
  currentAmount: numeric("current_amount", { precision: 15, scale: 2 }).default("0"),
  status: varchar("status", { length: 50 }).default("ປົກກະຕິ"), // 'ເຕັມ', 'ປົກກະຕິ', 'ຕ່ຳ', 'ປິດ'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const stockpileTransactionsTable = pgTable("stockpile_transactions", {
  id: serial("id").primaryKey(),
  stockpileId: integer("stockpile_id").references(() => stockpilesTable.id).notNull(),
  zoneId: integer("zone_id").references(() => stockpileZonesTable.id).notNull(),
  truckPlate: varchar("truck_plate", { length: 50 }),
  action: varchar("action", { length: 20 }).notNull(), // 'ເຂົ້າ' (In), 'ອອກ' (Out)
  quantity: numeric("quantity", { precision: 15, scale: 2 }).notNull(),
  transactionTime: timestamp("transaction_time").defaultNow().notNull(),
  driverName: varchar("driver_name", { length: 100 }),
  notes: varchar("notes", { length: 255 }),
  // ── Reference lineage (ADR 0005 / Phase 1) ──────────────────────
  // Ties an auto-posted movement back to its source document so the
  // posting is idempotent: UNIQUE(reference_type, reference_doc_id,
  // action) for reference-backed rows. Legacy manual rows leave these
  // null. Vocab: workflow-status.ts StockpileReferenceType.
  referenceType: varchar("reference_type", { length: 32 }),
  referenceDocId: varchar("reference_doc_id", { length: 120 }),
  manifestId: text("manifest_id"), // → transport_manifests.id
  permitId: text("permit_id"), // → permit_requests.id
  createdAt: timestamp("created_at").defaultNow(),
});
