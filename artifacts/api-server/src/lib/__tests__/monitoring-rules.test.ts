import test from "node:test";
import assert from "node:assert/strict";

import { evaluateAlertRules, type AlertRule } from "../monitoring-rules";

const RULES: AlertRule[] = [
  { key: "overweight", severity: "red", thresholds: { maxWeightKg: 45000 } },
  { key: "over_declared", severity: "orange", thresholds: { maxOverDeclaredPct: 10 } },
  { key: "route_deviation", severity: "orange", thresholds: { maxRouteDeviationMeters: 500 } },
  { key: "misconfigured", severity: "red", thresholds: {} }, // no usable threshold → never triggers
];

test("hard weight limit triggers only when exceeded", () => {
  assert.deepEqual(
    evaluateAlertRules({ observedWeightKg: 46000 }, RULES).map((t) => t.ruleKey),
    ["overweight"],
  );
  assert.deepEqual(evaluateAlertRules({ observedWeightKg: 45000 }, RULES), []); // equal is not over
});

test("over-declared percentage triggers on the manifest's declared weight", () => {
  const t = evaluateAlertRules({ observedWeightKg: 12000, declaredWeightKg: 10000 }, RULES);
  assert.ok(t.some((x) => x.ruleKey === "over_declared" && x.severity === "orange"));
  // within 10% → no over_declared
  assert.ok(!evaluateAlertRules({ observedWeightKg: 10500, declaredWeightKg: 10000 }, RULES).some((x) => x.ruleKey === "over_declared"));
});

test("route deviation triggers beyond the corridor tolerance", () => {
  assert.ok(evaluateAlertRules({ routeDeviationMeters: 600 }, RULES).some((x) => x.ruleKey === "route_deviation"));
  assert.ok(!evaluateAlertRules({ routeDeviationMeters: 400 }, RULES).some((x) => x.ruleKey === "route_deviation"));
});

test("a rule with no usable threshold never triggers (can't raise an unmatched alert)", () => {
  assert.ok(!evaluateAlertRules({ observedWeightKg: 999999 }, RULES).some((x) => x.ruleKey === "misconfigured"));
});

test("a clean reading triggers nothing", () => {
  assert.deepEqual(evaluateAlertRules({ observedWeightKg: 20000, declaredWeightKg: 20000, routeDeviationMeters: 10 }, RULES), []);
});
