/**
 * Movement-case lane state machines (ADR 0006 E5 / Appendix C.1, Phase 5).
 *
 * Three INDEPENDENT lanes — legal (issuance), fiscal (per-truck tax) and
 * physical (real movement). Pure transition validators + the depart gate, which
 * encodes the core rule that an E-Permit being `issued` (legal) does NOT mean a
 * truck may move: departure additionally needs the fiscal lane cleared. Used by
 * the additive movement-lane service — no existing Flow 03 code is touched.
 */

export const MovementLegalStatus = {
  AWAITING_CALCULATION: "awaiting_calculation",
  CALCULATION_DATA_ENTRY: "calculation_data_entry",
  CALCULATION_SIGNING: "calculation_signing",
  AWAITING_RESOURCE_PAYMENT: "awaiting_resource_payment",
  OBL_ISSUED: "obl_issued",
  // Flow 04 (Task 6.1) wait state: OBL issued but the E-Permit is gated on the
  // scenario/transport-tax prerequisites. A direct-source case STARTS here.
  AWAITING_TRANSPORT_AUTHORIZATION: "awaiting_transport_authorization",
  EPERMIT_ISSUED: "epermit_issued",
  SUSPENDED: "suspended",
  REVOKED: "revoked",
  EXPIRED: "expired",
} as const;

export const ManifestFiscalStatus = {
  NOT_ASSESSED: "not_assessed",
  PENDING_REVIEW: "pending_review",
  APPROVED: "approved",
  PENDING_PAYMENT: "pending_payment",
  PAID: "paid",
  LEDGER_POSTED: "ledger_posted",
  REJECTED: "rejected",
  REVERSED: "reversed",
} as const;

export const MovementPhysicalStatus = {
  PLANNED: "planned",
  APPROVED: "approved",
  DEPARTED: "departed",
  IN_TRANSIT: "in_transit",
  CHECKPOINT_ARRIVED: "checkpoint_arrived",
  CLEARED: "cleared",
  HELD: "held",
  DESTINATION_ARRIVED: "destination_arrived",
  CLOSED: "closed",
  CANCELLED: "cancelled",
} as const;

const LEGAL_TRANSITIONS: Record<string, string[]> = {
  awaiting_calculation: ["calculation_data_entry"],
  calculation_data_entry: ["calculation_signing"],
  calculation_signing: ["awaiting_resource_payment"],
  awaiting_resource_payment: ["obl_issued"],
  // obl_issued keeps the direct Flow-03 path to epermit_issued AND gains the
  // Flow-04 wait state; a direct-source case is created directly at the wait state.
  obl_issued: ["awaiting_transport_authorization", "epermit_issued"],
  awaiting_transport_authorization: ["epermit_issued", "revoked", "expired"],
  epermit_issued: ["suspended", "revoked", "expired"],
  suspended: ["epermit_issued", "revoked"],
};

const FISCAL_TRANSITIONS: Record<string, string[]> = {
  not_assessed: ["pending_review", "approved"],
  pending_review: ["approved", "rejected"],
  approved: ["pending_payment", "paid"],
  pending_payment: ["paid"],
  paid: ["ledger_posted", "reversed"],
  ledger_posted: ["reversed"],
};

const PHYSICAL_TRANSITIONS: Record<string, string[]> = {
  planned: ["approved", "cancelled"],
  approved: ["departed", "cancelled"],
  departed: ["in_transit", "checkpoint_arrived"],
  in_transit: ["checkpoint_arrived"],
  checkpoint_arrived: ["cleared", "held"],
  held: ["cleared", "checkpoint_arrived"],
  cleared: ["destination_arrived", "checkpoint_arrived"],
  destination_arrived: ["closed"],
};

function isValid(map: Record<string, string[]>, from: string, to: string): boolean {
  if (from === to) return true; // idempotent re-assert
  return (map[from] ?? []).includes(to);
}

export function isValidLegalTransition(from: string, to: string): boolean {
  return isValid(LEGAL_TRANSITIONS, from, to);
}
export function isValidFiscalTransition(from: string, to: string): boolean {
  return isValid(FISCAL_TRANSITIONS, from, to);
}
export function isValidPhysicalTransition(from: string, to: string): boolean {
  return isValid(PHYSICAL_TRANSITIONS, from, to);
}

/**
 * The depart gate. A truck may transition physical → departed only when the
 * E-Permit is issued (legal) AND the fiscal lane is cleared (paid or already
 * posted). This is where "issued ≠ departed" is enforced.
 */
export function canDepart(legal: string, fiscal: string): boolean {
  return (
    legal === MovementLegalStatus.EPERMIT_ISSUED &&
    (fiscal === ManifestFiscalStatus.PAID || fiscal === ManifestFiscalStatus.LEDGER_POSTED)
  );
}
