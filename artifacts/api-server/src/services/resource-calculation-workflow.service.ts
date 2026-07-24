import { createHash } from "node:crypto";
import type { StateAssetsInput, ResourceCalcItemInput } from "../schemas/resource-calculation";

/**
 * Resource-calculation State-Assets workflow — PURE logic (Task 5.3, slice 1).
 *
 * This module holds the security-critical primitives with NO DB / no HTTP so
 * they are exhaustively unit-testable and reusable by the (later) live wiring:
 *   1. a canonical, order-independent INPUT HASH that freezes exactly the fields
 *      that define the signed calculation (client display-only totals never
 *      participate),
 *   2. a server-authoritative TOTALS recompute (client `salesValue`/`totalValue`
 *      are hints only),
 *   3. an extended OTP-binding FRESHNESS check (stepKey + entity version + input
 *      hash) that closes the replay-against-a-mutated-calc hole, backward
 *      compatible with legacy challenges that lack the new binding,
 *   4. AMENDMENT detection (editing inputs after the first signature must bump
 *      the version, invalidate pending challenges and restart signing).
 *
 * Stable step KEYS (not the legacy integer stepIndex) identify the steps.
 */

// ── Stable step keys (plan Task 5.2 published workflow keys) ─────────────
export const RESOURCE_CALC_STEP_KEYS = {
  STATE_ASSETS_DATA_ENTRY: "state_assets_data_entry",
  CALCULATOR_SIGN: "calculator_sign",
  STATE_ASSETS_AUTHORITY_SIGN: "state_assets_authority_sign",
  REVENUE_VERIFIER_SIGN: "revenue_verifier_sign",
} as const;

/** The three human OTP signature steps, in signing order. */
export const RESOURCE_CALC_SIGNATURE_STEP_KEYS = [
  RESOURCE_CALC_STEP_KEYS.CALCULATOR_SIGN,
  RESOURCE_CALC_STEP_KEYS.STATE_ASSETS_AUTHORITY_SIGN,
  RESOURCE_CALC_STEP_KEYS.REVENUE_VERIFIER_SIGN,
] as const;

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

// ── Canonical JSON: deterministic, stable key order ──────────────────────
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortDeep(value));
}
function sortDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === "object") {
    const src = v as Record<string, unknown>;
    return Object.keys(src)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = sortDeep(src[k]);
        return acc;
      }, {});
  }
  return v;
}

// ── Numeric parsing (comma-tolerant) ─────────────────────────────────────
export function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value == null) return 0;
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// ── Authoritative-only normalized input (the freeze surface) ─────────────
// Derived totals (salesValue/totalValue) are DROPPED so client tampering with
// them cannot change the hash; items are sorted canonically so reordering is a
// no-op. Blank optionals collapse to undefined so "" vs absent hash the same.
function blankToUndef(s: string | undefined): string | undefined {
  const t = (s ?? "").trim();
  return t === "" ? undefined : t;
}

function normalizeItem(item: ResourceCalcItemInput): Record<string, string | undefined> {
  return {
    mineralType: item.mineralType.trim(),
    quantity: String(toNumber(item.quantity)),
    quantityUnit: blankToUndef(item.quantityUnit),
    marketPrice: blankToUndef(item.marketPrice),
    unitPrice: blankToUndef(item.unitPrice),
    rate: blankToUndef(item.rate),
    moisture: blankToUndef(item.moisture),
    quality: blankToUndef(item.quality),
    contractNumber: blankToUndef(item.contractNumber),
    date: blankToUndef(item.date),
  };
}

export function normalizeResourceCalcInput(input: StateAssetsInput): unknown {
  const items = input.items.map(normalizeItem);
  // Order-independent: sort items by their own canonical form.
  items.sort((a, b) => canonicalize(a).localeCompare(canonicalize(b)));
  return {
    mineral: blankToUndef(input.mineral),
    exportCheckpoint: blankToUndef(input.exportCheckpoint),
    transitCountry: blankToUndef(input.transitCountry),
    destinationCountry: blankToUndef(input.destinationCountry),
    hsCode: blankToUndef(input.hsCode),
    productType: blankToUndef(input.productType),
    items,
  };
}

/**
 * The frozen input hash. Deterministic + order-independent + independent of any
 * client-supplied derived total. Reissuing the identical inputs yields the
 * identical hash; changing any authoritative field changes it.
 */
export function computeResourceCalcInputHash(input: StateAssetsInput): string {
  return sha256(canonicalize(normalizeResourceCalcInput(input)));
}

function safeJsonArray(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Map a stored calc ROW (its `items` JSON + export columns) into the hashable
 * input shape. Robust to legacy item shapes so the OTP freshness recompute is
 * deterministic across issue + approve. The OTP binding hashes THIS (the live
 * items) rather than a stored `input_hash` column, so any write path that
 * mutates items — including the legacy PATCH /calculations/:id — is detected as
 * drift and cannot slip a mutated document past an already-issued code.
 */
export function calcRowToResourceInput(calcRow: any): StateAssetsInput {
  const rawItems = safeJsonArray(calcRow?.items);
  const items = rawItems.map((it: any) => ({
    mineralType: String(it?.mineralType ?? it?.mineral_type ?? calcRow?.mineral ?? ""),
    quantity: String(it?.quantity ?? ""),
    quantityUnit: it?.quantityUnit != null ? String(it.quantityUnit) : undefined,
    marketPrice: it?.marketPrice != null ? String(it.marketPrice) : undefined,
    unitPrice: it?.unitPrice != null ? String(it.unitPrice) : undefined,
    rate: it?.rate != null ? String(it.rate) : undefined,
    moisture: it?.moisture != null ? String(it.moisture) : undefined,
    quality: it?.quality != null ? String(it.quality) : undefined,
    contractNumber: it?.contractNumber != null ? String(it.contractNumber) : undefined,
    date: it?.date != null ? String(it.date) : undefined,
  }));
  return {
    mineral: calcRow?.mineral ?? undefined,
    items: items.length
      ? items
      : [{ mineralType: String(calcRow?.mineral ?? ""), quantity: String(calcRow?.quantity ?? "") }],
    exportCheckpoint: calcRow?.export_checkpoint ?? undefined,
    transitCountry: calcRow?.transit_country ?? undefined,
    destinationCountry: calcRow?.destination_country ?? undefined,
    hsCode: calcRow?.hs_code ?? undefined,
    productType: calcRow?.product_type ?? undefined,
  };
}

// ── Server-authoritative totals recompute ────────────────────────────────
export interface RecomputedItem {
  mineralType: string;
  quantity: string;
  quantityUnit?: string;
  marketPrice?: string;
  unitPrice?: string;
  rate?: string;
  moisture?: string;
  quality?: string;
  contractNumber?: string;
  date?: string;
  // Server-derived (authoritative) — overwrites any client hint.
  salesValue: number;
  totalValue: number;
}
export interface RecomputedTotals {
  items: RecomputedItem[];
  grandTotal: number;
}

/**
 * Recompute per-item and grand totals from the authoritative inputs. The unit
 * price is `marketPrice` (falling back to `unitPrice`); `salesValue = price ×
 * quantity`. Client `salesValue`/`totalValue` are ignored (display hints). The
 * royalty amount from `rate` is intentionally NOT computed here yet — the rate
 * plane integration is a later slice; `rate` is carried through verbatim.
 */
export function recomputeResourceCalcTotals(input: StateAssetsInput): RecomputedTotals {
  let grandTotal = 0;
  const items = input.items.map((it): RecomputedItem => {
    const qty = toNumber(it.quantity);
    const price = toNumber(it.marketPrice ?? "") || toNumber(it.unitPrice ?? "");
    const salesValue = round2(price * qty);
    grandTotal += salesValue;
    return {
      mineralType: it.mineralType.trim(),
      quantity: String(qty),
      quantityUnit: blankToUndef(it.quantityUnit),
      marketPrice: blankToUndef(it.marketPrice),
      unitPrice: blankToUndef(it.unitPrice),
      rate: blankToUndef(it.rate),
      moisture: blankToUndef(it.moisture),
      quality: blankToUndef(it.quality),
      contractNumber: blankToUndef(it.contractNumber),
      date: blankToUndef(it.date),
      salesValue,
      totalValue: salesValue,
    };
  });
  return { items, grandTotal: round2(grandTotal) };
}

// ── Extended OTP-binding freshness ───────────────────────────────────────
export interface OtpBindingContext {
  stepKey: string;
  entityVersion: number; // calc row_version at the time
  inputHash: string; // calc input_hash at the time
}

/**
 * Is an OTP challenge still valid against the calc's CURRENT context? Each of
 * stepKey / entityVersion / inputHash that was captured at issue time must still
 * match now — otherwise the calc drifted (edited or amended) after the code was
 * sent and the code must NOT sign the mutated document. A captured field that is
 * null/undefined (a legacy challenge issued before this binding existed) is not
 * enforced, so the change is backward compatible.
 */
export function isOtpChallengeFresh(
  captured: Partial<OtpBindingContext>,
  current: OtpBindingContext,
): boolean {
  if (captured.stepKey != null && captured.stepKey !== current.stepKey) return false;
  if (captured.entityVersion != null && captured.entityVersion !== current.entityVersion) {
    return false;
  }
  if (captured.inputHash != null && captured.inputHash !== current.inputHash) return false;
  return true;
}

// ── Amendment detection ──────────────────────────────────────────────────
/**
 * Editing the calc inputs is free BEFORE the first signature. Once any signature
 * exists, changing the frozen input is an AMENDMENT: the caller must bump the
 * entity version, invalidate every pending OTP challenge, and restart the
 * signature chain (preserving history). Returns true when that is required.
 */
export function requiresAmendment(
  previousInputHash: string | null | undefined,
  nextInputHash: string,
  signatureCount: number,
): boolean {
  if (signatureCount <= 0) return false;
  return (previousInputHash ?? "") !== nextInputHash;
}
