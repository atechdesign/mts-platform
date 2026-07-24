import {
  pgTable,
  serial,
  integer,
  text,
  numeric,
  boolean,
  timestamp,
  date,
  char,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  tin: text("tin"),
  businessRegNo: text("business_reg_no"),
  concessionName: text("concession_name"),
  nameLao: text("name_lao").notNull(),
  // ── LaoBiz registry enrichment fields ─────────────────────────
  businessType: text("business_type"),
  vatStatus: char("vat_status", { length: 1 }), // single-char status flag from LaoBiz
  companyKind: text("company_kind"),
  previousNameLao: text("previous_name_lao"),
  laobizUpdatedAt: date("laobiz_updated_at"),
  enrichedFromLaobiz: boolean("enriched_from_laobiz").notNull().default(false),
  duplicateOfId: integer("duplicate_of_id"),
  investCountry: text("invest_country"),
  investCompany: text("invest_company"),
  investRatio: text("invest_ratio"),
  licenseNo: text("license_no"),
  licenseDate: text("license_date"),
  capitalKip: text("capital_kip"),
  capitalUsd: text("capital_usd"),
  currency: text("currency"),
  rentRate: numeric("rent_rate"),
  projectValue: numeric("project_value"),
  address: text("address"),
  website: text("website"),
  email: text("email"),
  director: text("director"),
  phone: text("phone"),
  coordinator: text("coordinator"),
  phone2: text("phone2"),
  stage: text("stage"),
  minerals: text("minerals"),
  area: numeric("area"),
  village: text("village"),
  district: text("district"),
  province: text("province"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  contractDate: text("contract_date"),
  contractExpiry: text("contract_expiry"),
  renewal1: text("renewal1"),
  renewal2: text("renewal2"),
  transferToProvince: text("transfer_to_province"),
  permitAgreement: text("permit_agreement"),
  permitNo: text("permit_no"),
  permitDate: text("permit_date"),
  permitPeriod: text("permit_period"),
  permitExpiry: text("permit_expiry"),
  permitRenewalNo: text("permit_renewal_no"),
  permitRenewalDate: text("permit_renewal_date"),
  permitRenewalPeriod: text("permit_renewal_period"),
  permitRenewalExpiry: text("permit_renewal_expiry"),
  fundManagement: numeric("fund_management"),
  fundTraining: numeric("fund_training"),
  fundLocalDev: numeric("fund_local_dev"),
  fundSocialDev: numeric("fund_social_dev"),
  fundEnvironment: numeric("fund_environment"),
  fundMonitoring: numeric("fund_monitoring"),
  landLeaseNo: text("land_lease_no"),
  landLeaseDate: text("land_lease_date"),
  landLeaseExpiry: text("land_lease_expiry"),
  landLeaseRateLak: numeric("land_lease_rate_lak"),
  businessRegDate: text("business_reg_date"),
  businessRegExpiry: text("business_reg_expiry"),
  lifecycleStage: text("lifecycle_stage"),
  ownerFirstName: text("owner_first_name"),
  ownerLastName: text("owner_last_name"),
  ownerPhone: text("owner_phone"),
  ownerPhoneCode: text("owner_phone_code"),
  ownerAddress: text("owner_address"),
  identityType: text("identity_type"),
  identityNo: text("identity_no"),
  identityExpiry: text("identity_expiry"),
  identityIssueDate: text("identity_issue_date"),
  nameEnglish: text("name_english"),
  evaluation: text("evaluation"),
  note: text("note"),
  status: text("status").default("active"),
  statusType: text("status_type").default("active"),
  // Business TYPE of the company: 'mining' | 'trading' | 'transport'.
  // Drives which portal menu set the company sees (transport = logistics-only)
  // and which backend scoping applies (see resolveTransportCompanyId). Distinct
  // from `stage` (lifecycle) which legacy TRANSPORT_COMPANY_STAGE carve-outs
  // still key off — keep both. Default 'mining' for all existing companies.
  companyType: text("company_type").default("mining"),
  deleted: boolean("deleted").default(false),
  // Per-company portal menu override. NULL = follow the company-role baseline
  // (default behaviour). When set, it's an array of { route, canView } entries
  // that flip individual portal sidebar menus on/off for THIS company only.
  // Consumed by GET /api/portal/my-menu-access → portal admin-app moduleConfig.
  menuAccess: jsonb("menu_access"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (t) => [
  index("idx_companies_tin").on(t.tin),
  index("idx_companies_business_reg_no").on(t.businessRegNo),
  index("idx_companies_name_lao").on(t.nameLao),
  index("idx_companies_province").on(t.province),
  index("idx_companies_stage").on(t.stage),
  index("idx_companies_deleted").on(t.deleted),
  index("idx_companies_created_at").on(t.createdAt),
]);

export const insertCompanySchema = createInsertSchema(companiesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companiesTable.$inferSelect;

export const companyDocumentsTable = pgTable("company_documents", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  docType: text("doc_type").notNull(), // "ca" | "permit" | "land_lease" | "other"
  docName: text("doc_name"),
  fileUrl: text("file_url"),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  uploadedBy: text("uploaded_by"),
});

export const insertCompanyDocumentSchema = createInsertSchema(
  companyDocumentsTable,
).omit({ id: true, uploadedAt: true });
export type InsertCompanyDocument = z.infer<typeof insertCompanyDocumentSchema>;
export type CompanyDocument = typeof companyDocumentsTable.$inferSelect;

export const licensesTable = pgTable("licenses", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id, {
    onDelete: "cascade",
  }),
  companyName: text("company_name"),
  licenseTitle: text("license_title").notNull(),
  licenseType: text("license_type").notNull(),
  licenseNo: text("license_no"),
  issuedDate: text("issued_date"),
  expiryDate: text("expiry_date"),
  renewalDate: text("renewal_date"),
  issuedBy: text("issued_by"),
  province: text("province"),
  minerals: text("minerals"),
  area: numeric("area"),
  feeAmountLak: numeric("fee_amount_lak"),
  feeAmountUsd: numeric("fee_amount_usd"),
  fileUrl: text("file_url"),
  note: text("note"),
  status: text("status").default("active"),
  deleted: boolean("deleted").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertLicenseSchema = createInsertSchema(licensesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertLicense = z.infer<typeof insertLicenseSchema>;
export type License = typeof licensesTable.$inferSelect;

export const companyVehiclesTable = pgTable("company_vehicles", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  name: text("name"),
  brand: text("brand"),
  model: text("model"),
  plateNumber: text("plate_number"),
  registrationNumber: text("registration_number"),
  /** ISO 3166-1 alpha-2 country of the licence plate (e.g. "LA","TH"). Null = unspecified. */
  plateCountry: text("plate_country"),
  year: integer("year"),
  capacity: text("capacity"),
  maxWeightTon: numeric("max_weight_ton", { precision: 10, scale: 2 }),
  status: text("status").default("active"),
  lastInspection: text("last_inspection"),
  nextInspection: text("next_inspection"),
  driver: text("driver"),
  driverPhone: text("driver_phone"),
  driverLicense: text("driver_license"),
  driverLicenseExpiry: text("driver_license_expiry"),
  gpsEnabled: boolean("gps_enabled").default(false),
  gpsImei: text("gps_imei"),
  gpsProvider: text("gps_provider"),
  gpsStatus: text("gps_status").default("offline"),
  currentLat: numeric("current_lat", { precision: 10, scale: 6 }),
  currentLng: numeric("current_lng", { precision: 10, scale: 6 }),
  speedKph: numeric("speed_kph", { precision: 10, scale: 2 }),
  lastSeen: timestamp("last_seen"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type CompanyVehicle = typeof companyVehiclesTable.$inferSelect;

export const companyVehicleDocumentsTable = pgTable(
  "company_vehicle_documents",
  {
    id: serial("id").primaryKey(),
    companyVehicleId: integer("company_vehicle_id")
      .notNull()
      .references(() => companyVehiclesTable.id, { onDelete: "cascade" }),
    documentType: text("document_type").notNull(),
    documentNumber: text("document_number"),
    issuedDate: date("issued_date", { mode: "string" }),
    expiryDate: date("expiry_date", { mode: "string" }),
    fileUrl: text("file_url"),
    status: text("status").notNull().default("active"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    index("idx_company_vehicle_documents_vehicle").on(t.companyVehicleId),
    index("idx_company_vehicle_documents_expiry").on(t.expiryDate),
  ],
);

export type CompanyVehicleDocument =
  typeof companyVehicleDocumentsTable.$inferSelect;
