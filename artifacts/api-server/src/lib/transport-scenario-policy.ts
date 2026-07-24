import { createHash } from "node:crypto";

/**
 * Transport scenario policy (Flow 04 / Task 6.1) — PURE, deterministic.
 *
 * The government publishes versioned rules; a company movement request is
 * classified `direct_permit` (no inspection) or `quality_required` by the
 * highest-priority PUBLISHED rule whose typed condition matches the normalized
 * input. Key invariants (so a client can never inject a scenario):
 *   - DEFAULT CLOSED: no published match ⇒ TRANSPORT_SCENARIO_RULE_MISSING, never
 *     silently "Scenario 1".
 *   - Order-independent + deterministic: rules are ranked by priority (ties are a
 *     PUBLISH error, never resolved by row order); the input hash is stable.
 *   - Ambiguity rejected at publish: two same-priority rules that can match one
 *     input are refused, so evaluation never has to break a tie.
 */

export type ScenarioOutcome = "direct_permit" | "quality_required";
export type ScenarioRuleStatus = "draft" | "published" | "retired";

// Typed condition snapshot: each present field constrains a normalized input
// dimension to a set of allowed values; an absent/empty field is a wildcard.
export interface ScenarioRuleCondition {
  mineral?: string[];
  checkpointId?: string[];
  route?: string[];
  destinationType?: string[];
}

export interface TransportScenarioRule {
  key: string;
  version: number;
  priority: number; // lower number = higher precedence
  condition: ScenarioRuleCondition;
  outcome: ScenarioOutcome;
  status: ScenarioRuleStatus;
}

export interface ScenarioInput {
  mineral?: string | null;
  checkpointId?: string | null;
  route?: string | null;
  destinationType?: string | null;
}

export interface TransportScenarioDecision {
  matched: boolean;
  outcome?: ScenarioOutcome;
  ruleKey?: string;
  ruleVersion?: number;
  inputHash: string;
  reason?: "TRANSPORT_SCENARIO_RULE_MISSING";
}

const CONDITION_FIELDS = ["mineral", "checkpointId", "route", "destinationType"] as const;
type ConditionField = (typeof CONDITION_FIELDS)[number];

function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

function norm(v: string | null | undefined): string | undefined {
  const t = (v ?? "").trim();
  return t === "" ? undefined : t;
}

export function normalizeScenarioInput(input: ScenarioInput): Record<ConditionField, string | undefined> {
  return {
    mineral: norm(input.mineral),
    checkpointId: norm(input.checkpointId),
    route: norm(input.route),
    destinationType: norm(input.destinationType),
  };
}

/** Deterministic, order-independent hash of the normalized decision input. */
export function computeScenarioInputHash(input: ScenarioInput): string {
  const n = normalizeScenarioInput(input);
  return sha256(JSON.stringify(CONDITION_FIELDS.map((f) => [f, n[f] ?? null])));
}

function ruleMatches(
  condition: ScenarioRuleCondition,
  n: Record<ConditionField, string | undefined>,
): boolean {
  for (const f of CONDITION_FIELDS) {
    const allowed = condition[f];
    if (allowed && allowed.length > 0) {
      const v = n[f];
      if (v == null || !allowed.includes(v)) return false;
    }
  }
  return true;
}

/**
 * Classify a movement request. Ranks PUBLISHED rules by priority (then key, only
 * as a stable secondary sort — publish rejects real ties) and returns the first
 * match. No match is default-closed.
 */
export function evaluateTransportScenario(
  input: ScenarioInput,
  rules: TransportScenarioRule[],
): TransportScenarioDecision {
  const inputHash = computeScenarioInputHash(input);
  const n = normalizeScenarioInput(input);
  const published = rules
    .filter((r) => r.status === "published")
    .sort((a, b) => a.priority - b.priority || a.key.localeCompare(b.key));
  for (const r of published) {
    if (ruleMatches(r.condition, n)) {
      return { matched: true, outcome: r.outcome, ruleKey: r.key, ruleVersion: r.version, inputHash };
    }
  }
  return { matched: false, reason: "TRANSPORT_SCENARIO_RULE_MISSING", inputHash };
}

// ── Publish-time ambiguity check ─────────────────────────────────────────
function fieldsOverlap(a?: string[], b?: string[]): boolean {
  // Absent/empty = wildcard → overlaps anything.
  if (!a || a.length === 0 || !b || b.length === 0) return true;
  return a.some((x) => b.includes(x));
}

function conditionsCanCoMatch(a: ScenarioRuleCondition, b: ScenarioRuleCondition): boolean {
  return CONDITION_FIELDS.every((f) => fieldsOverlap(a[f], b[f]));
}

export interface RulesetConflict {
  priority: number;
  ruleA: string;
  ruleB: string;
}

/**
 * Reject a published ruleset where two rules of the SAME priority can both match
 * one input — evaluation must never resolve an ambiguity by row order.
 */
export function validateRulesetForPublish(
  rules: TransportScenarioRule[],
): { ok: boolean; conflict?: RulesetConflict } {
  const published = rules.filter((r) => r.status === "published");
  const byPriority = new Map<number, TransportScenarioRule[]>();
  for (const r of published) {
    const arr = byPriority.get(r.priority) ?? [];
    arr.push(r);
    byPriority.set(r.priority, arr);
  }
  for (const [priority, group] of byPriority) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (conditionsCanCoMatch(group[i].condition, group[j].condition)) {
          return { ok: false, conflict: { priority, ruleA: group[i].key, ruleB: group[j].key } };
        }
      }
    }
  }
  return { ok: true };
}
