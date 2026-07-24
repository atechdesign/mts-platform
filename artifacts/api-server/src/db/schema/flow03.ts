import {
  pgTable,
  uuid,
  integer,
  text,
  jsonb,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * Flow 03 — Movement Case + legal/fiscal/physical projection (ADR 0006 E5,
 * Phase 5, Task 5.1). Additive: a movement_cases row is the single case per
 * Sales Declaration that a client reads to see the three independent lanes;
 * obligation_certificates and gps_trip_bindings are new supporting tables. The
 * existing Flow 03 tables (calculations, permit_requests, transport_manifests,
 * tax_declarations) are only touched with additive columns via the self-heal
 * (src/lib/flow03-schema.ts). Legacy int/text FKs keep their type.
 */

const tz = { withTimezone: true, mode: "string" } as const;

export const movementCasesTable = pgTable(
  "movement_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    salesDeclarationId: integer("sales_declaration_id").notNull().unique(),
    // Upstream lineage.
    companyId: integer("company_id"),
    concessionProjectId: integer("concession_project_id"),
    annualPlanApplicationId: uuid("annual_plan_application_id"),
    quotaPlanId: integer("quota_plan_id"),
    salesPlanId: integer("sales_plan_id"),
    qualityInspectionRequestId: uuid("quality_inspection_request_id"),
    // Backlinks.
    calculationId: text("calculation_id"),
    permitId: text("permit_id"),
    obligationCertificateId: uuid("obligation_certificate_id"),
    // Origin of this case + link back to a transport movement request that
    // spawned it (movement-first entry point, as opposed to SD-first).
    sourceType: text("source_type").notNull().default("quality_sales_declaration"),
    transportMovementRequestId: uuid("transport_movement_request_id"),
    // Three independent lanes — never one field.
    legalStatus: text("legal_status").notNull().default("awaiting_calculation"),
    fiscalStatus: text("fiscal_status").notNull().default("not_assessed"),
    physicalStatus: text("physical_status").notNull().default("planned"),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("idx_mc_company").on(t.companyId),
    index("idx_mc_calculation").on(t.calculationId),
    index("idx_mc_permit").on(t.permitId),
  ],
);

export const obligationCertificatesTable = pgTable(
  "obligation_certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    calculationId: text("calculation_id").notNull().unique(),
    documentNumber: text("document_number").unique(),
    paidReference: text("paid_reference"),
    status: text("status").notNull().default("issued"), // issued | revoked | suspended
    signerUserId: integer("signer_user_id"),
    signerName: text("signer_name"),
    signerRole: text("signer_role"),
    signatureImage: text("signature_image"),
    stampImage: text("stamp_image"),
    payload: jsonb("payload"),
    documentHash: text("document_hash"),
    verificationTokenHash: text("verification_token_hash"),
    storageKey: text("storage_key"),
    attachmentId: uuid("attachment_id"),
    issuedAt: timestamp("issued_at", tz),
    revokedAt: timestamp("revoked_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
  },
  (t) => [index("idx_obl_status").on(t.status)],
);

// Movement E-Permit — one per movement case (Task 5.4/6.4 shared issuer). Mirrors
// obligation_certificates: an immutable signer snapshot + document hash. Issuance
// sets the legal lane `epermit_issued`; it must NEVER set physical `in_transit`.
export const movementEpermitsTable = pgTable(
  "movement_epermits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    movementCaseId: uuid("movement_case_id").notNull().unique(),
    documentNumber: text("document_number").unique(),
    status: text("status").notNull().default("issued"), // issued | revoked | suspended | expired
    signerUserId: integer("signer_user_id"),
    signerName: text("signer_name"),
    signerRole: text("signer_role"),
    signatureImage: text("signature_image"),
    stampImage: text("stamp_image"),
    payload: jsonb("payload"),
    documentHash: text("document_hash"),
    verificationTokenHash: text("verification_token_hash"),
    issuedAt: timestamp("issued_at", tz),
    revokedAt: timestamp("revoked_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", tz).defaultNow().notNull(),
    createdBy: text("created_by"),
  },
  (t) => [index("idx_mep_status").on(t.status)],
);

export const gpsTripBindingsTable = pgTable(
  "gps_trip_bindings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manifestId: text("manifest_id").notNull(),
    deviceId: text("device_id").notNull(),
    active: boolean("active").notNull().default(true),
    startedAt: timestamp("started_at", tz).defaultNow().notNull(),
    endedAt: timestamp("ended_at", tz),
    createdAt: timestamp("created_at", tz).defaultNow().notNull(),
  },
  (t) => [index("idx_gtb_manifest").on(t.manifestId, t.active)],
);

export type MovementCase = typeof movementCasesTable.$inferSelect;
export type ObligationCertificate = typeof obligationCertificatesTable.$inferSelect;
export type MovementEpermit = typeof movementEpermitsTable.$inferSelect;
