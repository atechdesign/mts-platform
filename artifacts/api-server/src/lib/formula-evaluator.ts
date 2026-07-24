/**
 * Safe arithmetic formula evaluator (Task 1.3) — for the annual-plan fee formula
 * from the `formulas` table. NO `eval`/`Function`: it tokenizes, converts to RPN
 * (shunting-yard) and evaluates only numbers, `+ - * /`, parentheses and a
 * whitelist of named variables. Any unknown character, function call or
 * unresolved variable is a hard error. Pure + dependency-free + unit-testable.
 */

export class FormulaEvaluationError extends Error {
  code = "FORMULA_INVALID";
  constructor(message: string) {
    super(message);
  }
}

type Token =
  | { type: "num"; value: string }
  | { type: "var"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" }
  | { type: "lparen" }
  | { type: "rparen" };

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };

export function tokenizeFormula(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i += 1;
      continue;
    }
    if ((c >= "0" && c <= "9") || c === ".") {
      let num = "";
      while (i < input.length && /[0-9.]/.test(input[i])) num += input[i++];
      if (!/^\d*\.?\d+$/.test(num)) {
        throw new FormulaEvaluationError(`Invalid number '${num}'`);
      }
      tokens.push({ type: "num", value: num });
      continue;
    }
    if (c === "(") {
      tokens.push({ type: "lparen" });
      i += 1;
      continue;
    }
    if (c === ")") {
      tokens.push({ type: "rparen" });
      i += 1;
      continue;
    }
    if (c === "+" || c === "-" || c === "*" || c === "/") {
      tokens.push({ type: "op", value: c });
      i += 1;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let name = "";
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) name += input[i++];
      tokens.push({ type: "var", value: name });
      continue;
    }
    throw new FormulaEvaluationError(`Unexpected character '${c}' in formula`);
  }
  return tokens;
}

/** Evaluate a formula against a variable map. Throws on any unsafe/invalid input. */
export function evaluateFormula(
  formula: string,
  variables: Record<string, number>,
): number {
  const tokens = tokenizeFormula(formula);

  // Shunting-yard → RPN.
  const output: Token[] = [];
  const stack: Token[] = [];
  for (const t of tokens) {
    if (t.type === "num" || t.type === "var") {
      output.push(t);
    } else if (t.type === "op") {
      while (
        stack.length > 0 &&
        stack[stack.length - 1].type === "op" &&
        PREC[(stack[stack.length - 1] as { value: string }).value] >= PREC[t.value]
      ) {
        output.push(stack.pop()!);
      }
      stack.push(t);
    } else if (t.type === "lparen") {
      stack.push(t);
    } else {
      // rparen
      while (stack.length > 0 && stack[stack.length - 1].type !== "lparen") {
        output.push(stack.pop()!);
      }
      if (stack.length === 0) throw new FormulaEvaluationError("Mismatched parentheses");
      stack.pop(); // discard the lparen
    }
  }
  while (stack.length > 0) {
    const t = stack.pop()!;
    if (t.type === "lparen") throw new FormulaEvaluationError("Mismatched parentheses");
    output.push(t);
  }

  // Evaluate RPN.
  const values: number[] = [];
  for (const t of output) {
    if (t.type === "num") {
      values.push(Number(t.value));
    } else if (t.type === "var") {
      if (!Object.prototype.hasOwnProperty.call(variables, t.value)) {
        throw new FormulaEvaluationError(`Unknown variable '${t.value}'`);
      }
      const v = variables[t.value];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        throw new FormulaEvaluationError(`Variable '${t.value}' is not a finite number`);
      }
      values.push(v);
    } else if (t.type === "op") {
      const b = values.pop();
      const a = values.pop();
      if (a === undefined || b === undefined) {
        throw new FormulaEvaluationError("Malformed expression");
      }
      if (t.value === "/" && b === 0) {
        throw new FormulaEvaluationError("Division by zero");
      }
      values.push(
        t.value === "+" ? a + b : t.value === "-" ? a - b : t.value === "*" ? a * b : a / b,
      );
    }
  }
  if (values.length !== 1) throw new FormulaEvaluationError("Malformed expression");
  const result = values[0];
  if (!Number.isFinite(result)) {
    throw new FormulaEvaluationError("Formula produced a non-finite result");
  }
  return result;
}
