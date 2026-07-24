import {
  pgTable,
  serial,
  integer,
  smallint,
  text,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const concessionProjectsTable = pgTable(
  "concession_projects",
  {
    id: serial("id").primaryKey(),
    tin: text("tin").notNull(),
    companyId: integer("company_id"),
    companyName: text("company_name").notNull(),
    businessType: text("business_type"),
    activity: text("activity"),
    mineralType: text("mineral_type"),
    concessionArea: numeric("concession_area"),
    rentRatePerHa: numeric("rent_rate_per_ha"),
    projectValue: numeric("project_value"),
    currency: text("currency").default("ໂດລາ"),
    province: text("province"),
    district: text("district"),
    village: text("village"),
    latitude: numeric("latitude"),
    longitude: numeric("longitude"),
    signDate: text("sign_date"),
    endDate: text("end_date"),
    transferToProvince: text("transfer_to_province"),
    description: text("description"),
    polygon: jsonb("polygon"),
    // Free-form bag for fields that aren't worth their own column yet
    // (shareholding %, country of origin, production start, reserves,
    // construction-license trio, mining-license trio). The form packs
    // them in on save and unpacks them in edit mode. Keep this opt-in
    // so legacy rows without the column don't break drizzle parsing.
    extras: jsonb("extras").default({}),

    // ── Approval workflow + lineage (ADR 0005 / Phase 1) ──────────
    // `approvalStatus` defaults to 'approved' so legacy/imported projects
    // stay visible in approved-only views (field maps, quota). Portal
    // submissions start 'draft' → 'submitted'. Vocab: workflow-status.ts
    // ConcessionProjectStatus.
    approvalStatus: text("approval_status").default("approved"),
    submittedAt: timestamp("submitted_at"),
    submittedByUserId: integer("submitted_by_user_id"),
    approvedAt: timestamp("approved_at"),
    approvedByUserId: integer("approved_by_user_id"),
    rejectedAt: timestamp("rejected_at"),
    rejectionReason: text("rejection_reason"),
    // FK → company_verifications.id (the approved business-verification packet)
    businessVerificationId: integer("business_verification_id"),
    // Multiple allowed minerals — supersedes single `mineralType` going
    // forward; quota mineral must be a member of this array.
    mineralsAllowed: jsonb("minerals_allowed").default([]),

    // ── Normalized geo/mineral codes + contract duration ──────────
    // Populated alongside the free-text province/district/mineralType
    // fields above so lookups against master-data code tables don't
    // depend on fuzzy text matching.
    status: text("status"),
    signYear: smallint("sign_year"),
    endYear: smallint("end_year"),
    durationYears: smallint("duration_years"),
    geoSource: text("geo_source"),
    mineralCode: text("mineral_code"),
    activityCode: text("activity_code"),
    provinceCode: text("province_code"),
    districtCode: text("district_code"),
    dataSource: text("data_source"),

    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    index("idx_cp_tin").on(t.tin),
    index("idx_cp_province").on(t.province),
    index("idx_cp_company_name").on(t.companyName),
    index("idx_cp_created_at").on(t.createdAt),
    index("idx_cp_approval_status").on(t.approvalStatus),
    index("idx_cp_business_verification").on(t.businessVerificationId),
  ],
);
