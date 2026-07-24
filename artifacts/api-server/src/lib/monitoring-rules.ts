/**
 * Flow 05 (Task 8.3) — PURE evaluation of published alert rules against a
 * normalized observation. Deterministic + side-effect-free so it is fully unit
 * testable; the service layer persists any triggered incidents. Rules carry typed
 * thresholds in jsonb; unknown/malformed thresholds simply don't trigger (a rule
 * can never raise an alert it didn't actually match).
 */

export interface AlertRule {
  key: string;
  severity: "orange" | "red";
  thresholds: Record<string, unknown>;
}

export interface AlertObservation {
  observedWeightKg?: number | null;
  declaredWeightKg?: number | null;
  routeDeviationMeters?: number | null;
}

export interface TriggeredRule {
  ruleKey: string;
  severity: "orange" | "red";
  reason: string;
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Return every published rule the observation breaches. Supported thresholds:
 *  - maxWeightKg              — observed gross weight exceeds a hard limit
 *  - maxOverDeclaredPct       — observed exceeds the manifest's declared weight by %
 *  - maxRouteDeviationMeters  — trip strayed beyond the corridor tolerance
 */
export function evaluateAlertRules(obs: AlertObservation, rules: AlertRule[]): TriggeredRule[] {
  const out: TriggeredRule[] = [];
  const observed = num(obs.observedWeightKg);
  const declared = num(obs.declaredWeightKg);
  const deviation = num(obs.routeDeviationMeters);

  for (const r of rules) {
    const t = r.thresholds ?? {};

    const maxWeight = num(t.maxWeightKg);
    if (maxWeight != null && observed != null && observed > maxWeight) {
      out.push({ ruleKey: r.key, severity: r.severity, reason: `weight ${observed}kg > ${maxWeight}kg` });
      continue;
    }

    const maxOverPct = num(t.maxOverDeclaredPct);
    if (maxOverPct != null && observed != null && declared != null && declared > 0) {
      const overPct = ((observed - declared) / declared) * 100;
      if (overPct > maxOverPct) {
        out.push({ ruleKey: r.key, severity: r.severity, reason: `over declared by ${overPct.toFixed(1)}% > ${maxOverPct}%` });
        continue;
      }
    }

    const maxDev = num(t.maxRouteDeviationMeters);
    if (maxDev != null && deviation != null && deviation > maxDev) {
      out.push({ ruleKey: r.key, severity: r.severity, reason: `route deviation ${deviation}m > ${maxDev}m` });
    }
  }
  return out;
}
