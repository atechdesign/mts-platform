import {
  pgTable,
  text,
  integer,
  numeric,
  timestamp,
  uuid,
  index,
} from "drizzle-orm/pg-core";

export const taxDeclarationsTable = pgTable(
  "tax_declarations",
  {
    id: text("id").primaryKey(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    createdByUserId: integer("created_by_user_id"),
    permitId: text("permit_id").notNull(),
    // Per-truck tax (final-workflow §6): each transport manifest (truck) gets
    // its own tax_declaration. `manifestId` is the per-vehicle key (id =
    // `TAX-<manifestId>`); `plate` snapshots the truck registration so the
    // ledger/UI can show "which truck paid how much".
    manifestId: text("manifest_id"),
    plate: text("plate"),
    company: text("company").notNull(),
    companyEn: text("company_en"),
    mineral: text("mineral").notNull(),
    declaredQty: numeric("declared_qty", { precision: 14, scale: 4 }).notNull(),
    taxedQty: numeric("taxed_qty", { precision: 14, scale: 4 }).notNull(),
    unitTaxRate: numeric("unit_tax_rate", {
      precision: 14,
      scale: 4,
    }).notNull(),
    taxAmount: numeric("tax_amount", { precision: 16, scale: 2 }).notNull(),
    paymentStatus: text("payment_status").notNull().default("pending"),
    paidAt: timestamp("paid_at"),
    remark: text("remark"),
    // ── Approval workflow + lineage (ADR 0005 / Phase 1) ──────────
    // `approvalStatus` is the review gate (separate from paymentStatus).
    // Defaults 'approved' for legacy rows; auto-created-from-permit rows
    // (Phase 7) start 'pending_review'. A ledger qty_out is written only
    // when approved AND paid (D2) — `ledgerTransactionId` backlinks it.
    approvalStatus: text("approval_status").notNull().default("approved"),
    approvedAt: timestamp("approved_at"),
    approvedByUserId: integer("approved_by_user_id"),
    calculationId: text("calculation_id"), // → calculations.id
    salesDeclarationId: integer("sales_declaration_id"),
    concessionProjectId: integer("concession_project_id"),
    companyId: integer("company_id"),
    ledgerTransactionId: uuid("ledger_transaction_id"), // → mineral_ledger_transactions.transaction_id
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    permitIdx: index("tax_decl_permit_idx").on(t.permitId),
    statusIdx: index("tax_decl_status_idx").on(t.paymentStatus),
    approvalIdx: index("tax_decl_approval_idx").on(t.approvalStatus),
    companyIdx: index("tax_decl_company_idx").on(t.companyId),
  }),
);
