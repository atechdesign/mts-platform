import { createHash } from "node:crypto";

/**
 * Pure allocation reconciliation + hashing for the Annual Plan aggregate
 * (Task 1.1). Keeps a stable allocation id across revisions for the same
 * normalized mineral + period, soft-removes dropped ones, and assigns new
 * mineral/period combinations a fresh row. Dependency-free + unit-testable.
 */

/** NFKC-normalize a mineral name so ຄຳ/ຄໍາ etc. collapse to one stable key. */
export function normalizeMineral(s: string): string {
  return (s ?? "").normalize("NFKC").trim();
}

export function buildAllocationKey(
  mineralNormalized: string,
  periodId: string,
): string {
  return `${mineralNormalized.toLowerCase()}::${periodId}`;
}

export interface AllocationInputLike {
  mineral: string;
  unit: string;
  periodId: string;
  requestedQuantity: string | number;
}

export interface ExistingAllocationLike {
  id: string;
  mineralNormalized: string;
  periodId: string;
  active: boolean;
}

export interface AllocationReconciliation {
  toInsert: Array<{
    mineralNormalized: string;
    mineralLabel: string;
    unit: string;
    periodId: string;
    requestedQuantity: string;
  }>;
  toUpdate: Array<{
    id: string;
    requestedQuantity: string;
    unit: string;
    mineralLabel: string;
  }>;
  toDeactivate: string[];
}

export function reconcileAllocations(
  existing: ExistingAllocationLike[],
  input: AllocationInputLike[],
): AllocationReconciliation {
  const existingByKey = new Map<string, ExistingAllocationLike>();
  for (const e of existing) {
    if (e.active) existingByKey.set(buildAllocationKey(e.mineralNormalized, e.periodId), e);
  }

  const inputKeys = new Set<string>();
  const toInsert: AllocationReconciliation["toInsert"] = [];
  const toUpdate: AllocationReconciliation["toUpdate"] = [];

  for (const a of input) {
    const mineralNormalized = normalizeMineral(a.mineral);
    const key = buildAllocationKey(mineralNormalized, a.periodId);
    inputKeys.add(key);
    const requestedQuantity = String(a.requestedQuantity);
    const ex = existingByKey.get(key);
    if (ex) {
      toUpdate.push({ id: ex.id, requestedQuantity, unit: a.unit, mineralLabel: a.mineral });
    } else {
      toInsert.push({
        mineralNormalized,
        mineralLabel: a.mineral,
        unit: a.unit,
        periodId: a.periodId,
        requestedQuantity,
      });
    }
  }

  const toDeactivate: string[] = [];
  for (const [key, e] of existingByKey) {
    if (!inputKeys.has(key)) toDeactivate.push(e.id);
  }

  return { toInsert, toUpdate, toDeactivate };
}

export interface AllocationSnapshotLike {
  mineral_normalized: string;
  period_id: string;
  requested_quantity: string | number;
}

/**
 * Diff two revision allocation snapshots into added / removed / changed keys —
 * the change summary a reviewer sees between revisions. Pure + testable.
 */
export function diffAllocations(
  prev: AllocationSnapshotLike[],
  next: AllocationSnapshotLike[],
): { added: string[]; removed: string[]; changed: string[] } {
  const keyOf = (a: AllocationSnapshotLike) =>
    buildAllocationKey(normalizeMineral(a.mineral_normalized), a.period_id);
  const prevMap = new Map(prev.map((a) => [keyOf(a), String(a.requested_quantity)]));
  const nextMap = new Map(next.map((a) => [keyOf(a), String(a.requested_quantity)]));

  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  for (const [k, q] of nextMap) {
    if (!prevMap.has(k)) added.push(k);
    else if (prevMap.get(k) !== q) changed.push(k);
  }
  for (const k of prevMap.keys()) {
    if (!nextMap.has(k)) removed.push(k);
  }
  return { added, removed, changed };
}

/** Deterministic content hash (sorted keys) for immutable revision snapshots. */
export function computeContentHash(payload: unknown): string {
  return createHash("sha256").update(canonicalJson(payload)).digest("hex");
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      out[k] = sortKeys((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  return value;
}
