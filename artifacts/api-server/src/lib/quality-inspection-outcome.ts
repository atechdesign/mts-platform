/**
 * Strict quality-inspection outcome derivation (ADR 0006 A.3, Task 3.3).
 *
 * The server — never the client — derives the overall outcome from the template
 * definition + the recorded answers: `failed` if ANY blocking item failed,
 * `passed` only when all blocking rules pass. `findMissingRequired` gates
 * completion so every required item is answered first. Pure + unit-testable.
 */

export interface ChecklistItemDef {
  key: string;
  required?: boolean;
  blocksOnFail?: boolean;
}

export interface ChecklistAnswer {
  key: string;
  result?: "pass" | "fail" | "na" | null;
}

/** Required items with no recorded pass/fail/na answer (completion is blocked). */
export function findMissingRequired(
  template: ChecklistItemDef[],
  answers: ChecklistAnswer[],
): string[] {
  const byKey = new Map(answers.map((a) => [a.key, a]));
  const missing: string[] = [];
  for (const t of template) {
    if (!t.required) continue;
    const r = byKey.get(t.key)?.result;
    if (r !== "pass" && r !== "fail" && r !== "na") missing.push(t.key);
  }
  return missing;
}

/**
 * Derive the outcome. Call ONLY after findMissingRequired is empty. Any blocking
 * item answered `fail` → `failed`; otherwise `passed`.
 */
export function deriveInspectionOutcome(
  template: ChecklistItemDef[],
  answers: ChecklistAnswer[],
): "passed" | "failed" {
  const byKey = new Map(answers.map((a) => [a.key, a]));
  for (const t of template) {
    if (t.blocksOnFail && byKey.get(t.key)?.result === "fail") {
      return "failed";
    }
  }
  return "passed";
}

/** Normalize a stored template `items` jsonb into clean item definitions. */
export function normalizeTemplateItems(raw: unknown): ChecklistItemDef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === "object")
    .map((i) => ({
      key: String(i.key ?? ""),
      required: Boolean(i.required),
      blocksOnFail: Boolean(i.blocksOnFail ?? i.blocks_on_fail),
    }))
    .filter((i) => i.key.length > 0);
}

/**
 * Validate/normalize the three assay measurement-group snapshots (Task 3.5):
 * `quality`, `size`, `concentration`. Each present group must be a plain JSON
 * object (the concrete fields are free-form per mineral). An unknown top-level
 * key or a non-object group is rejected. Returns the normalized subset, or null
 * when nothing was provided. Pure + unit-testable.
 */
export const MEASUREMENT_GROUP_KEYS = ["quality", "size", "concentration"] as const;
export type MeasurementGroupKey = (typeof MEASUREMENT_GROUP_KEYS)[number];

export class MeasurementGroupError extends Error {
  code = "QI_INVALID_MEASUREMENT_GROUPS";
  status = 422;
  constructor(message: string) {
    super(message);
  }
}

export function normalizeMeasurementGroups(
  raw: unknown,
): Partial<Record<MeasurementGroupKey, Record<string, unknown>>> | null {
  if (raw == null) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new MeasurementGroupError("measurementGroups must be an object");
  }
  const allowed = new Set<string>(MEASUREMENT_GROUP_KEYS);
  const out: Partial<Record<MeasurementGroupKey, Record<string, unknown>>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowed.has(key)) {
      throw new MeasurementGroupError(`Unknown measurement group '${key}'`);
    }
    if (value == null) continue;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new MeasurementGroupError(`Measurement group '${key}' must be an object`);
    }
    out[key as MeasurementGroupKey] = value as Record<string, unknown>;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Completion requires all three assay groups to contain at least one value. */
export function findMissingMeasurementGroups(
  groups: Partial<Record<MeasurementGroupKey, Record<string, unknown>>> | null,
): MeasurementGroupKey[] {
  const missing: MeasurementGroupKey[] = [];
  for (const key of MEASUREMENT_GROUP_KEYS) {
    const group = groups?.[key];
    if (!group || Object.keys(group).length === 0) {
      missing.push(key);
    }
  }
  return missing;
}

/**
 * Pure gate for voiding an active inspection (Task 3.3-tail). A plain void is
 * only safe BEFORE anything irreversible fired downstream: it is blocked once
 * the quality fee is paid, the result is signed, or the Sales Declaration is
 * issued (each needs a compensating revoke first, out of this slice's scope).
 */
export interface VoidInspectionState {
  hasActiveInspection: boolean;
  requestStatus: string;
  issuanceStatus: string;
  signatureStatus: string;
  paymentPaid: boolean;
}
export type VoidDecision = { ok: true } | { ok: false; code: string; message: string };

export function canVoidInspection(s: VoidInspectionState): VoidDecision {
  if (!s.hasActiveInspection) {
    return { ok: false, code: "QI_NO_ACTIVE_INSPECTION", message: "No active inspection to void" };
  }
  if (s.requestStatus !== "inspection_in_progress" && s.requestStatus !== "completed") {
    return { ok: false, code: "QI_RESULT_NOT_VOIDABLE", message: `Cannot void an inspection from status '${s.requestStatus}'` };
  }
  if (s.issuanceStatus === "issued") {
    return { ok: false, code: "QI_RESULT_NOT_VOIDABLE", message: "The Sales Declaration is already issued — revoke it before voiding" };
  }
  if (s.signatureStatus === "signed") {
    return { ok: false, code: "QI_RESULT_NOT_VOIDABLE", message: "The technical result is already signed — supersede the signed result first" };
  }
  if (s.paymentPaid) {
    return { ok: false, code: "QI_RESULT_NOT_VOIDABLE", message: "The quality fee is already paid — a post-payment void needs a compensating refund" };
  }
  return { ok: true };
}
