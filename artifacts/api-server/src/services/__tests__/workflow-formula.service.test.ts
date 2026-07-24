import test from "node:test";
import assert from "node:assert/strict";

import {
  computeContentHash,
  validateVariableDeclarations,
  previewFormula,
  assertPositiveRepresentativeResult,
  intervalsOverlap,
  isKnownModule,
  KNOWN_FORMULA_MODULES,
  createDraft,
  publishVersion,
  retireVersion,
  resolveEffectiveVersion,
  FormulaError,
} from "../workflow-formula.service";
import type { VariableDeclaration } from "../../schemas/workflow-formulas";

/**
 * Task 0.5 behavioural tests for the versioned formula plane. Pure helpers are
 * tested directly; the DB lifecycle is driven through a fake `Queryable` that
 * dispatches on the SQL text — no real database.
 */

const V = (name: string): VariableDeclaration => ({ name, type: "number" });

// A fake runner: `handler(sql, params)` returns `{ rows }` (or throws to simulate
// a DB error like the exclusion-constraint violation).
function fakeRunner(
  handler: (sql: string, params: unknown[]) => { rows: unknown[] } | never,
) {
  return {
    query: async (sql: string, params: unknown[] = []) => handler(sql, params),
  };
}

async function expectFormulaError(
  fn: () => Promise<unknown>,
  code: string,
): Promise<void> {
  try {
    await fn();
    assert.fail(`expected FormulaError ${code} but none thrown`);
  } catch (err) {
    assert.ok(err instanceof FormulaError, `not a FormulaError: ${err}`);
    assert.equal((err as FormulaError).code, code);
  }
}

// ── Module allowlist ─────────────────────────────────────────────────────────
test("known modules are exactly the three fee/tax modules", () => {
  assert.deepEqual([...KNOWN_FORMULA_MODULES].sort(), [
    "annual_plan_certificate_fee",
    "quality_inspection_fee",
    "transport_authorization_tax",
  ]);
  assert.equal(isKnownModule("annual_plan_certificate_fee"), true);
  assert.equal(isKnownModule("nope"), false);
});

// ── Content hash ─────────────────────────────────────────────────────────────
test("content hash is deterministic and sensitive to definition changes", () => {
  const a = computeContentHash("q * 2", [V("q")], "LAK", "ton");
  const b = computeContentHash("q * 2", [V("q")], "LAK", "ton");
  assert.equal(a, b);
  assert.notEqual(a, computeContentHash("q * 3", [V("q")], "LAK", "ton"));
  assert.notEqual(a, computeContentHash("q * 2", [V("q")], "USD", "ton"));
  // Variable order does not matter (canonicalized).
  assert.equal(
    computeContentHash("a + b", [V("a"), V("b")], null, null),
    computeContentHash("a + b", [V("b"), V("a")], null, null),
  );
});

// ── Variable validation ──────────────────────────────────────────────────────
test("variable declarations reject bad names and duplicates", () => {
  assert.deepEqual([...validateVariableDeclarations([V("q"), V("rate")])], ["q", "rate"]);
  assert.throws(() => validateVariableDeclarations([V("q"), V("q")]), /Duplicate/);
  assert.throws(
    () => validateVariableDeclarations([{ name: "1bad", type: "number" }]),
    /Invalid variable name/,
  );
});

// ── Preview (safe eval, injection-proof, no persistence) ─────────────────────
test("preview evaluates only declared variables and returns output+hash", () => {
  const r = previewFormula({
    expression: "base + qty * rate",
    variables: [V("base"), V("qty"), V("rate")],
    sampleInputs: { base: 500000, qty: 10, rate: 1000 },
    currency: "LAK",
  });
  assert.equal(r.output, 510000);
  assert.deepEqual(r.inputs, { base: 500000, qty: 10, rate: 1000 });
  assert.equal(r.contentHash.length, 64);
});

test("preview rejects an undeclared sample input (injection surface)", () => {
  assert.throws(
    () =>
      previewFormula({
        expression: "qty * 2",
        variables: [V("qty")],
        sampleInputs: { qty: 3, evil: 9 },
      }),
    /Unknown sample input 'evil'/,
  );
});

test("preview rejects an expression referencing an undeclared variable", () => {
  assert.throws(
    () => previewFormula({ expression: "qty * secret", variables: [V("qty")], sampleInputs: { qty: 2 } }),
    /Unknown variable 'secret'/,
  );
});

test("preview rejects an unsafe expression (no eval, hard error on stray chars)", () => {
  assert.throws(
    () => previewFormula({ expression: "qty; DROP TABLE x", variables: [V("qty")], sampleInputs: { qty: 1 } }),
    /Unexpected character/,
  );
});

test("representative result must be positive", () => {
  assert.equal(assertPositiveRepresentativeResult("q * 1000", [V("q")], {}), 1000);
  assert.throws(
    () => assertPositiveRepresentativeResult("q - q", [V("q")], {}),
    /greater than zero/,
  );
});

// ── Interval overlap (pure) ──────────────────────────────────────────────────
test("half-open interval overlap handles open-ended (+∞) intervals", () => {
  assert.equal(intervalsOverlap(0, 10, 5, 15), true);
  assert.equal(intervalsOverlap(0, 10, 10, 20), false); // touching at boundary = no overlap
  assert.equal(intervalsOverlap(0, null, 100, null), true); // both open-ended
  assert.equal(intervalsOverlap(0, 5, 10, null), false);
});

// ── createDraft ──────────────────────────────────────────────────────────────
test("createDraft computes version = max+1 and inserts a draft", async () => {
  const seen: string[] = [];
  const runner = fakeRunner((sql) => {
    seen.push(sql);
    if (/MAX\(version\)/.test(sql)) return { rows: [{ v: 4 }] };
    if (/INSERT INTO workflow_formula_versions/.test(sql))
      return { rows: [{ id: "u1", moduleKey: "quality_inspection_fee", version: 4, status: "draft" }] };
    return { rows: [] };
  });
  const row = await createDraft(runner, {
    moduleKey: "quality_inspection_fee",
    expression: "base + qty * rate",
    variables: [V("base"), V("qty"), V("rate")],
    currency: "LAK",
    unit: "ton",
    actor: "user:7",
  });
  assert.equal(row.version, 4);
  assert.equal(row.status, "draft");
  assert.ok(seen.some((s) => /INSERT INTO workflow_formula_versions/.test(s)));
});

test("createDraft rejects an unknown module (fail-closed, masked 404)", async () => {
  const runner = fakeRunner(() => ({ rows: [] }));
  await expectFormulaError(
    () =>
      createDraft(runner, {
        moduleKey: "totally_unknown",
        expression: "q * 1",
        variables: [V("q")],
        actor: null,
      }),
    "NOT_FOUND",
  );
});

test("createDraft rejects a formula referencing an undeclared variable", async () => {
  const runner = fakeRunner(() => ({ rows: [{ v: 1 }] }));
  await expectFormulaError(
    () =>
      createDraft(runner, {
        moduleKey: "transport_authorization_tax",
        expression: "qty * undeclared_rate",
        variables: [V("qty")],
        actor: null,
      }),
    "VALIDATION_ERROR",
  );
});

// ── publishVersion ───────────────────────────────────────────────────────────
const draftRow = {
  id: "u1",
  moduleKey: "quality_inspection_fee",
  version: 2,
  expression: "base + qty * rate",
  variables: [V("base"), V("qty"), V("rate")],
  currency: "LAK",
  unit: "ton",
  status: "draft",
};

test("publishVersion publishes a draft with no overlapping effective interval", async () => {
  const runner = fakeRunner((sql) => {
    if (/FOR UPDATE/.test(sql)) return { rows: [{ ...draftRow }] };
    if (/status = 'published' AND deleted_at IS NULL AND id <> \$2/.test(sql)) return { rows: [] };
    if (/UPDATE workflow_formula_versions/.test(sql))
      return { rows: [{ ...draftRow, status: "published" }] };
    return { rows: [] };
  });
  const row = await publishVersion(runner, "u1", {
    effectiveFrom: "2026-08-01T00:00:00+07:00",
    actor: 9,
  });
  assert.equal(row.status, "published");
});

test("publishVersion refuses to publish a non-draft", async () => {
  const runner = fakeRunner((sql) =>
    /FOR UPDATE/.test(sql) ? { rows: [{ ...draftRow, status: "published" }] } : { rows: [] },
  );
  await expectFormulaError(() => publishVersion(runner, "u1", { actor: 1 }), "CONFLICT");
});

test("publishVersion enforces expectedVersion (stale guard)", async () => {
  const runner = fakeRunner((sql) =>
    /FOR UPDATE/.test(sql) ? { rows: [{ ...draftRow }] } : { rows: [] },
  );
  await expectFormulaError(
    () => publishVersion(runner, "u1", { expectedVersion: 99, actor: 1 }),
    "STALE_VERSION",
  );
});

test("publishVersion rejects an overlapping published interval (app-level)", async () => {
  const runner = fakeRunner((sql) => {
    if (/FOR UPDATE/.test(sql)) return { rows: [{ ...draftRow }] };
    if (/id <> \$2/.test(sql))
      return { rows: [{ effectiveFrom: "2020-01-01T00:00:00Z", effectiveTo: null }] };
    return { rows: [] };
  });
  await expectFormulaError(
    () => publishVersion(runner, "u1", { effectiveFrom: "2026-08-01T00:00:00Z", actor: 1 }),
    "BUSINESS_RULE_VIOLATION",
  );
});

test("publishVersion translates a DB exclusion violation (23P01) into an overlap error", async () => {
  const runner = fakeRunner((sql) => {
    if (/FOR UPDATE/.test(sql)) return { rows: [{ ...draftRow }] };
    if (/id <> \$2/.test(sql)) return { rows: [] }; // app check passes, DB races
    if (/UPDATE workflow_formula_versions/.test(sql)) {
      const e = new Error("exclusion_violation") as Error & { code: string };
      e.code = "23P01";
      throw e;
    }
    return { rows: [] };
  });
  await expectFormulaError(
    () => publishVersion(runner, "u1", { effectiveFrom: "2026-08-01T00:00:00Z", actor: 1 }),
    "BUSINESS_RULE_VIOLATION",
  );
});

test("publishVersion rejects effectiveTo <= effectiveFrom", async () => {
  const runner = fakeRunner((sql) =>
    /FOR UPDATE/.test(sql) ? { rows: [{ ...draftRow }] } : { rows: [] },
  );
  await expectFormulaError(
    () =>
      publishVersion(runner, "u1", {
        effectiveFrom: "2026-08-01T00:00:00Z",
        effectiveTo: "2026-07-01T00:00:00Z",
        actor: 1,
      }),
    "VALIDATION_ERROR",
  );
});

// ── retireVersion + resolveEffectiveVersion ──────────────────────────────────
test("retireVersion transitions a published version to retired", async () => {
  const runner = fakeRunner((sql) => {
    if (/SELECT status/.test(sql)) return { rows: [{ status: "published" }] };
    if (/UPDATE workflow_formula_versions/.test(sql))
      return { rows: [{ ...draftRow, status: "retired" }] };
    return { rows: [] };
  });
  const row = await retireVersion(runner, "u1", { actor: 3 });
  assert.equal(row.status, "retired");
});

test("resolveEffectiveVersion returns the effective row, or null when none", async () => {
  const hit = fakeRunner(() => ({ rows: [{ ...draftRow, status: "published" }] }));
  assert.equal((await resolveEffectiveVersion(hit, "annual_plan_certificate_fee"))?.status, "published");
  const miss = fakeRunner(() => ({ rows: [] }));
  assert.equal(await resolveEffectiveVersion(miss, "annual_plan_certificate_fee"), null);
  // With an explicit `at`, the parameterized query path is used.
  const at = fakeRunner((sql, params) => {
    assert.match(sql, /\$2::timestamptz/);
    assert.equal(params[1], "2026-08-01T00:00:00Z");
    return { rows: [] };
  });
  assert.equal(
    await resolveEffectiveVersion(at, "annual_plan_certificate_fee", "2026-08-01T00:00:00Z"),
    null,
  );
});
