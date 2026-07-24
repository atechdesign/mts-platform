/**
 * Flow 06 (Task 10.1/10.3) — PURE export-checkpoint clearance state machine.
 *
 * A clearance tracks one manifest through the export checkpoint. Arrival and
 * inspection-start are DISTINCT idempotent actions; the inspection RESULT is
 * derived on the server (never sent by the client). Export exit is a separate
 * authorized online action after a valid pass — and it is NOT a destination
 * arrival and posts NO stockyard transaction (that separation is enforced in the
 * service; this module owns only the legal state graph).
 *
 *   approaching → awaiting_vehicle → arrived → inspecting → held | export_cleared
 *   held → inspecting (reinspection attempt)
 *   export_cleared → export_exited (terminal)
 */

export type ClearanceStatus =
  | "approaching"
  | "awaiting_vehicle"
  | "arrived"
  | "inspecting"
  | "held"
  | "export_cleared"
  | "export_exited";

export const CLEARANCE_STATES: readonly ClearanceStatus[] = [
  "approaching",
  "awaiting_vehicle",
  "arrived",
  "inspecting",
  "held",
  "export_cleared",
  "export_exited",
] as const;

const TRANSITIONS: Record<ClearanceStatus, ClearanceStatus[]> = {
  approaching: ["awaiting_vehicle", "arrived"], // projection may jump straight to arrival
  awaiting_vehicle: ["arrived"],
  arrived: ["inspecting"],
  inspecting: ["held", "export_cleared"], // server-derived from the inspection outcome
  held: ["inspecting"], // reinspection opens a new attempt
  export_cleared: ["export_exited"],
  export_exited: [], // terminal
};

const TERMINAL: ReadonlySet<ClearanceStatus> = new Set(["export_exited"]);

export function isTerminalClearance(status: ClearanceStatus): boolean {
  return TERMINAL.has(status);
}

/** Idempotent-friendly: a self-transition to the same state is allowed (replay). */
export function isValidClearanceTransition(from: ClearanceStatus, to: ClearanceStatus): boolean {
  if (from === to) return true;
  return (TRANSITIONS[from] ?? []).includes(to);
}

/**
 * The inspection result is authoritative and server-derived: a PASS clears for
 * export, anything else HOLDS. There is no manual pass/release override in v1.
 */
export function deriveClearanceResult(inspectionOutcome: string): "export_cleared" | "held" {
  return inspectionOutcome === "passed" ? "export_cleared" : "held";
}

/** Export exit is only reachable from a cleared clearance. */
export function canExit(status: ClearanceStatus): boolean {
  return status === "export_cleared";
}

/** Arrival gate: only an awaiting/approaching clearance can record a vehicle arrival. */
export function canArrive(status: ClearanceStatus): boolean {
  return status === "approaching" || status === "awaiting_vehicle";
}

/** Inspection can start (or a reinspection can begin) from arrived or a prior hold. */
export function canStartInspection(status: ClearanceStatus): boolean {
  return status === "arrived" || status === "held";
}

// ── Checklist gate (server-derived result) ────────────────────────────────
// Extracted from the legacy inline gate (transport-data.ts) so the clearance
// path and any future path share ONE rule set.

export interface ClearanceTemplateItem {
  itemKey: string;
  /** Absent/true → the officer must answer it. false → may be omitted. */
  required?: boolean;
  /** A blocking item can ONLY be satisfied by an affirmative `pass`. */
  blocksClearanceOnFail?: boolean;
}
export interface ClearanceAnswer {
  result?: "pass" | "fail" | "na" | null;
  notes?: string | null;
  evidenceHash?: string | null;
}
export interface ChecklistEvaluation {
  ok: boolean;
  outcome?: "passed" | "failed";
  missingRequired: string[]; // required items with no answer — rejected, never coerced to na
  invalidFail: string[]; // a 'fail' with neither notes nor evidence
  noActiveItems: boolean; // a template with zero active items can never clear
}

/**
 * Derive the inspection outcome on the SERVER from the versioned template's
 * active items and the officer's answers.
 *
 *  - a template with NO active items can never clear (vacuous-pass guard)
 *  - a REQUIRED item must be answered (missing → rejected, never coerced to `na`)
 *  - a `fail` needs notes or evidence
 *  - a BLOCKING item is only satisfied by an affirmative `pass`: a `fail` OR `na`
 *    (or, for an optional-but-blocking item, being unanswered) HOLDS the clearance
 *    — so an all-`na` submission can never clear a checkpoint with blocking items
 */
export function evaluateChecklist(
  activeItems: ClearanceTemplateItem[],
  answers: Record<string, ClearanceAnswer>,
): ChecklistEvaluation {
  if (activeItems.length === 0) {
    return { ok: false, missingRequired: [], invalidFail: [], noActiveItems: true };
  }
  const missingRequired: string[] = [];
  const invalidFail: string[] = [];
  let blockingFailure = false;

  for (const item of activeItems) {
    const a = answers[item.itemKey];
    const result = a?.result ?? null;
    const answered = result === "pass" || result === "fail" || result === "na";
    if (!answered) {
      if (item.required !== false) missingRequired.push(item.itemKey);
      if (item.blocksClearanceOnFail) blockingFailure = true; // unanswered blocking ≠ passed
      continue;
    }
    if (result === "fail") {
      const hasEvidence = Boolean((a?.notes && a.notes.trim()) || a?.evidenceHash);
      if (!hasEvidence) invalidFail.push(item.itemKey);
    }
    // A blocking check must be affirmatively passed; fail/na on it holds the clearance.
    if (item.blocksClearanceOnFail && result !== "pass") blockingFailure = true;
  }

  if (missingRequired.length > 0 || invalidFail.length > 0) {
    return { ok: false, missingRequired, invalidFail, noActiveItems: false };
  }
  return { ok: true, outcome: blockingFailure ? "failed" : "passed", missingRequired, invalidFail, noActiveItems: false };
}
