/**
 * Canonical MTS workflow status & reference vocabulary.
 *
 * Single source of truth for every status string, source_type, and
 * reference_type used across the business chain:
 *
 *   Company → Business Verification → Concession Project → Annual Quota
 *           → Sales Plan → Sales Declaration → Resource Calculation
 *           → E-Permit → Tax Declaration (→ Ledger)
 *                      → Transport Manifest (→ Stockyard)
 *
 * Decisions behind these values: see
 *   claude-rules/decisions/0005-mts-workflow-lineage-and-automation.md
 *
 * Keep this file pure (no DB / no imports). Routes, services, schemas, and
 * the self-heal migration all reference these constants so the vocabulary
 * cannot drift between layers.
 */

// ─── Generic approval lifecycle ──────────────────────────────────────────
// Already in use on quota_plans / quota_sales / sales_declarations.
// `default 'approved'` on legacy/direct-created rows; portal submissions
// start at 'draft' → 'pending_review'.
export const ApprovalStatus = {
  DRAFT: "draft",
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  REJECTED: "rejected",
  REVISION_REQUESTED: "revision_requested",
} as const;
export type ApprovalStatus =
  (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

// ─── Concession project lifecycle ────────────────────────────────────────
export const ConcessionProjectStatus = {
  DRAFT: "draft",
  SUBMITTED: "submitted",
  UNDER_REVIEW: "under_review",
  APPROVED: "approved",
  REJECTED: "rejected",
  SUSPENDED: "suspended",
  EXPIRED: "expired",
} as const;
export type ConcessionProjectStatus =
  (typeof ConcessionProjectStatus)[keyof typeof ConcessionProjectStatus];

/** Project states that downstream modules (quota, license, fee, map) treat as usable. */
export const CONCESSION_ACTIVE_STATUSES: readonly string[] = [
  ConcessionProjectStatus.APPROVED,
];

// ─── Resource calculation source (D1) ────────────────────────────────────
// Distinguishes the legacy/manual OCR path from the canonical
// sales-declaration-driven path. Legacy rows backfill to 'manual_ocr'.
export const CalculationSourceType = {
  MANUAL_OCR: "manual_ocr",
  SALES_DECLARATION: "sales_declaration",
} as const;
export type CalculationSourceType =
  (typeof CalculationSourceType)[keyof typeof CalculationSourceType];

// ─── Tax declaration (D2) ────────────────────────────────────────────────
// `approval_status` is the review gate; `payment_status` is fiscal state.
// A ledger qty_out is written only when approved AND paid.
export const TaxApprovalStatus = {
  DRAFT: "draft",
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;
export type TaxApprovalStatus =
  (typeof TaxApprovalStatus)[keyof typeof TaxApprovalStatus];

export const TaxPaymentStatus = {
  PENDING: "pending",
  PAID: "paid",
} as const;
export type TaxPaymentStatus =
  (typeof TaxPaymentStatus)[keyof typeof TaxPaymentStatus];

// ─── Transport manifest (D3) ─────────────────────────────────────────────
// `approval_status` = review gate; `status` = operational movement state.
// Stockyard posting fires on ARRIVED / CLOSED, never on APPROVE.
export const ManifestApprovalStatus = {
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;
export type ManifestApprovalStatus =
  (typeof ManifestApprovalStatus)[keyof typeof ManifestApprovalStatus];

export const ManifestStatus = {
  // 'active' is the legacy default still present on old rows.
  ACTIVE: "active",
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  IN_TRANSIT: "in_transit",
  ARRIVED: "arrived",
  CLOSED: "closed",
  CANCELLED: "cancelled",
  // Destination not yet resolved — manifest held, stockyard NOT posted.
  PENDING_STOCKYARD_ASSIGNMENT: "pending_stockyard_assignment",
} as const;
export type ManifestStatus =
  (typeof ManifestStatus)[keyof typeof ManifestStatus];

/** Manifest states that trigger a stockyard posting (D3). */
export const MANIFEST_STOCKYARD_TRIGGER_STATUSES: readonly string[] = [
  ManifestStatus.ARRIVED,
  ManifestStatus.CLOSED,
];

// ─── Movement endpoint types (manifest origin/destination routing, D3) ────
export const MovementEndpointType = {
  MINE: "mine",
  PROJECT: "project",
  STOCKYARD: "stockyard",
  BUYER: "buyer",
  EXPORT: "export",
} as const;
export type MovementEndpointType =
  (typeof MovementEndpointType)[keyof typeof MovementEndpointType];

// ─── Mineral ledger reference types (D2) ─────────────────────────────────
// Extends the existing set in mineral-ledger.ts with 'tax_declaration'.
// `mineral_ledger.ts` should import LEDGER_REFERENCE_TYPES rather than
// keep its own private VALID_REFERENCE_TYPES list.
export const LedgerReferenceType = {
  WIM_TICKET: "wim_ticket",
  TRANSPORT_PERMIT: "transport_permit",
  PRODUCTION_REPORT: "production_report",
  SALES_DECLARATION: "sales_declaration",
  TAX_DECLARATION: "tax_declaration",
  MANUAL_ADJUSTMENT: "manual_adjustment",
} as const;
export type LedgerReferenceType =
  (typeof LedgerReferenceType)[keyof typeof LedgerReferenceType];

export const LEDGER_REFERENCE_TYPES: readonly string[] =
  Object.values(LedgerReferenceType);

export const LedgerStatus = {
  VERIFIED: "verified",
  FLAGGED: "flagged",
  UNDER_AUDIT: "under_audit",
  VOID: "void",
} as const;
export type LedgerStatus = (typeof LedgerStatus)[keyof typeof LedgerStatus];

// ─── Stockpile transaction references (D3) ───────────────────────────────
export const StockpileReferenceType = {
  TRANSPORT_MANIFEST: "transport_manifest",
  PRODUCTION_REPORT: "production_report",
  MANUAL_ADJUSTMENT: "manual_adjustment",
} as const;
export type StockpileReferenceType =
  (typeof StockpileReferenceType)[keyof typeof StockpileReferenceType];

// Physical movement direction — Lao strings already stored in
// stockpile_transactions.action (see db/schema/stockpiles.ts).
export const StockpileAction = {
  IN: "ເຂົ້າ",
  OUT: "ອອກ",
} as const;
export type StockpileAction =
  (typeof StockpileAction)[keyof typeof StockpileAction];
