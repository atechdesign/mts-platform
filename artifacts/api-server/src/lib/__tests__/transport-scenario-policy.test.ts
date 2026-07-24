import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateTransportScenario,
  computeScenarioInputHash,
  validateRulesetForPublish,
  type TransportScenarioRule,
} from "../transport-scenario-policy";

const rule = (o: Partial<TransportScenarioRule>): TransportScenarioRule => ({
  key: "r",
  version: 1,
  priority: 10,
  condition: {},
  outcome: "direct_permit",
  status: "published",
  ...o,
});

test("classifies by matching condition; default-closed on no match", () => {
  const rules = [
    rule({ key: "gold-quality", priority: 10, condition: { mineral: ["ຄຳ"] }, outcome: "quality_required" }),
    rule({ key: "ck1-direct", priority: 20, condition: { checkpointId: ["CK1"] }, outcome: "direct_permit" }),
  ];
  assert.equal(evaluateTransportScenario({ mineral: "ຄຳ" }, rules).outcome, "quality_required");
  assert.equal(evaluateTransportScenario({ checkpointId: "CK1" }, rules).outcome, "direct_permit");
  // No published rule matches → default closed (never Scenario 1).
  const miss = evaluateTransportScenario({ mineral: "ເງິນ" }, rules);
  assert.equal(miss.matched, false);
  assert.equal(miss.reason, "TRANSPORT_SCENARIO_RULE_MISSING");
  assert.equal(miss.outcome, undefined);
});

test("priority ranks matches (lower number wins), independent of array order", () => {
  const rules = [
    rule({ key: "broad", priority: 30, condition: {}, outcome: "direct_permit" }), // wildcard
    rule({ key: "gold", priority: 5, condition: { mineral: ["ຄຳ"] }, outcome: "quality_required" }),
  ];
  const d = evaluateTransportScenario({ mineral: "ຄຳ", checkpointId: "CK9" }, rules);
  assert.equal(d.outcome, "quality_required");
  assert.equal(d.ruleKey, "gold");
  // Reversed input order → same decision (order-independent).
  assert.equal(evaluateTransportScenario({ mineral: "ຄຳ" }, [...rules].reverse()).ruleKey, "gold");
});

test("only PUBLISHED rules apply (draft/retired ignored)", () => {
  const rules = [
    rule({ key: "draft", priority: 1, condition: { mineral: ["ຄຳ"] }, outcome: "quality_required", status: "draft" }),
    rule({ key: "retired", priority: 2, condition: { mineral: ["ຄຳ"] }, outcome: "quality_required", status: "retired" }),
    rule({ key: "live", priority: 3, condition: { mineral: ["ຄຳ"] }, outcome: "direct_permit", status: "published" }),
  ];
  assert.equal(evaluateTransportScenario({ mineral: "ຄຳ" }, rules).ruleKey, "live");
});

test("input hash is deterministic + order/whitespace-independent", () => {
  const h1 = computeScenarioInputHash({ mineral: "ຄຳ", checkpointId: "CK1", route: "A-B" });
  const h2 = computeScenarioInputHash({ route: "A-B", checkpointId: "CK1", mineral: " ຄຳ " });
  assert.equal(h1, h2);
  assert.notEqual(h1, computeScenarioInputHash({ mineral: "ຄຳ", checkpointId: "CK2", route: "A-B" }));
});

test("publish rejects two same-priority rules that can match one input", () => {
  // Same priority, overlapping (one wildcard field vs a specific) → conflict.
  const conflicting = [
    rule({ key: "a", priority: 10, condition: { mineral: ["ຄຳ"] } }),
    rule({ key: "b", priority: 10, condition: { checkpointId: ["CK1"] } }), // both wildcard on the other dim → co-match on {ຄຳ, CK1}
  ];
  const r = validateRulesetForPublish(conflicting);
  assert.equal(r.ok, false);
  assert.equal(r.conflict?.priority, 10);

  // Disjoint on a shared dimension at the same priority → OK.
  const disjoint = [
    rule({ key: "a", priority: 10, condition: { mineral: ["ຄຳ"] } }),
    rule({ key: "b", priority: 10, condition: { mineral: ["ເງິນ"] } }),
  ];
  assert.equal(validateRulesetForPublish(disjoint).ok, true);

  // Same overlap but DIFFERENT priorities → OK (evaluation ranks them).
  const ranked = [
    rule({ key: "a", priority: 10, condition: { mineral: ["ຄຳ"] } }),
    rule({ key: "b", priority: 20, condition: { checkpointId: ["CK1"] } }),
  ];
  assert.equal(validateRulesetForPublish(ranked).ok, true);
});
