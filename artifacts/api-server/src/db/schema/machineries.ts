import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  timestamp,
  date,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

/**
 * Company-owned heavy machinery (excavators, loaders, graders, etc.)
 * Used by the Company Detail → ຂໍ້ມູນກົນຈັກໜັກ tab.
 */
export const companyMachineriesTable = pgTable("company_machineries", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .references(() => companiesTable.id)
    .notNull(),
  concessionProjectId: integer("concession_project_id"),
  name: varchar("name", { length: 255 }).notNull(), // e.g. "Excavator ລົດຂຸດ"
  brand: varchar("brand", { length: 100 }), // e.g. "Komatsu"
  model: varchar("model", { length: 100 }), // e.g. "CAT 320D"
  year: integer("year"), // e.g. 2020
  serialNo: varchar("serial_no", { length: 100 }), // e.g. "EX92830"
  photoUrl: text("photo_url"),
  documentUrl: text("document_url"),
  status: varchar("status", { length: 50 }).default("ລໍຖ້າຢືນຢັນຂໍ້ມູນ"),
  approvalStatus: varchar("approval_status", { length: 32 }).default("approved"),
  submittedByUserId: integer("submitted_by_user_id"),
  submittedAt: timestamp("submitted_at"),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  // Asset category discriminator — drives the [ທັງໝົດ / ເຄື່ອງຈັກ /
  // ລົດບັນທຸກ / ອຸປະກອນ] tab strip on /heavy-machinery and the dynamic
  // field set on /heavy-machinery/create. Existing rows default to
  // 'equipment' (heavy machinery) for backward compatibility.
  assetType: varchar("asset_type", { length: 20 }).default("equipment"), // 'equipment' | 'truck' | 'tool'
  // Truck-specific
  registrationNo: varchar("registration_no", { length: 50 }),
  capacityTons: integer("capacity_tons"),
  // Machinery/equipment-specific (GPS, hours)
  gpsImei: varchar("gps_imei", { length: 50 }),
  operatingHours: integer("operating_hours"),
  // Tool/support-equipment specific (calibration, inspection)
  calibrationDueDate: timestamp("calibration_due_date"),
  lastInspectionDate: timestamp("last_inspection_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

/**
 * Yearly machinery contract history.
 *
 * One row represents one yearly contract period for one company machinery row.
 * Keeping this as a child table preserves renewal history instead of replacing
 * the previous period on every year-to-year extension.
 */
export const companyMachineryContractsTable = pgTable("company_machinery_contracts", {
  id: serial("id").primaryKey(),
  machineryId: integer("machinery_id")
    .references(() => companyMachineriesTable.id)
    .notNull(),
  contractNumber: varchar("contract_number", { length: 100 }).notNull(),
  contractYear: integer("contract_year").notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  status: varchar("status", { length: 32 }).default("active"),
  documentUrl: text("document_url"),
  note: text("note"),
  createdByUserId: integer("created_by_user_id"),
  updatedByUserId: integer("updated_by_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
