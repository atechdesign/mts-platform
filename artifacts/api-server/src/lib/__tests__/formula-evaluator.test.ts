import test from "node:test";
import assert from "node:assert/strict";

import { evaluateFormula, FormulaEvaluationError } from "../formula-evaluator";

test("evaluates arithmetic with precedence + parentheses", () => {
  assert.equal(evaluateFormula("2 + 3 * 4", {}), 14);
  assert.equal(evaluateFormula("(2 + 3) * 4", {}), 20);
  assert.equal(evaluateFormula("10 / 4", {}), 2.5);
  assert.equal(evaluateFormula("2 * 3 + 4 * 5", {}), 26);
});

test("resolves whitelisted variables", () => {
  assert.equal(
    evaluateFormula("1000000 + total_quantity * 500", {
      total_quantity: 10,
      mineral_count: 2,
      allocation_count: 3,
      plan_year: 2026,
    }),
    1005000,
  );
  assert.equal(evaluateFormula("mineral_count * 250000", { mineral_count: 2 }), 500000);
});

test("rejects unknown variables", () => {
  assert.throws(() => evaluateFormula("secret_rate * 2", {}), FormulaEvaluationError);
});

test("rejects unsafe characters / injection / function calls", () => {
  assert.throws(() => evaluateFormula("process.exit(1)", {}), FormulaEvaluationError);
  assert.throws(() => evaluateFormula("2 ^ 3", {}), FormulaEvaluationError);
  assert.throws(() => evaluateFormula("require('fs')", {}), FormulaEvaluationError);
});

test("rejects malformed expressions, division by zero, mismatched parens", () => {
  assert.throws(() => evaluateFormula("2 + ", {}), FormulaEvaluationError);
  assert.throws(() => evaluateFormula("1 / 0", {}), FormulaEvaluationError);
  assert.throws(() => evaluateFormula("(1 + 2", {}), FormulaEvaluationError);
  assert.throws(() => evaluateFormula("1 + 2)", {}), FormulaEvaluationError);
});
