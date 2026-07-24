/**
 * Flow 05 (Task 8.2) — PURE correlation of a raw checkpoint/WIM reading to a
 * manifest by STRONG facts only. A fuzzy or multi-way match is never silently
 * resolved: it stays `unmatched`/`ambiguous` for authorized human review.
 *
 *   matched    — a single unambiguous manifest (explicit manifestId that exists,
 *                or exactly one active candidate matching the observed plate)
 *   ambiguous  — the observed plate matches more than one active candidate
 *   unmatched  — no candidate matches (weak/absent evidence)
 */

export type CorrelationStatus = "matched" | "unmatched" | "ambiguous";

export interface PassageObservation {
  manifestId?: string | null;
  plate?: string | null;
  checkpointId?: string | null;
}

export interface ManifestCandidate {
  manifestId: string;
  plate?: string | null;
  /** Only manifests that could legitimately be at this checkpoint now. */
  active: boolean;
}

export interface CorrelationResult {
  status: CorrelationStatus;
  manifestId?: string;
}

function normPlate(v: string | null | undefined): string {
  return (v ?? "").replace(/\s+/g, "").toUpperCase();
}

export function correlateCheckpointPassage(
  obs: PassageObservation,
  candidates: ManifestCandidate[],
): CorrelationResult {
  // 1) An explicit, existing manifest id is the strongest fact.
  const explicit = (obs.manifestId ?? "").trim();
  if (explicit) {
    const hit = candidates.find((c) => c.manifestId === explicit);
    if (hit) return { status: "matched", manifestId: hit.manifestId };
    // An id that names no known candidate is NOT trusted — fall through to plate.
  }

  // 2) Plate against ACTIVE candidates only.
  const plate = normPlate(obs.plate);
  if (!plate) return { status: "unmatched" };
  const byPlate = candidates.filter((c) => c.active && normPlate(c.plate) === plate);
  if (byPlate.length === 1) return { status: "matched", manifestId: byPlate[0].manifestId };
  if (byPlate.length > 1) return { status: "ambiguous" };
  return { status: "unmatched" };
}

/**
 * Deterministic dedupe key for an alert incident so repeated observations of the
 * SAME condition collapse into one lifecycle rather than spamming new incidents.
 * Order-stable and null-safe.
 */
export function incidentDedupeKey(parts: {
  ruleKey: string;
  manifestId?: string | null;
  checkpointId?: string | null;
  companyId?: number | null;
}): string {
  return [
    parts.ruleKey,
    parts.manifestId ?? "-",
    parts.checkpointId ?? "-",
    parts.companyId == null ? "-" : String(parts.companyId),
  ].join("|");
}
