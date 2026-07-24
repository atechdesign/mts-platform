import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { evaluateFormula } from "../lib/formula-evaluator";
import {
  FORMULA_MODULE_PERMISSIONS,
  configurePermissionForFormulaModule,
} from "../lib/workflow-permission-keys";
import type { VariableDeclaration } from "../schemas/workflow-formulas";

type Queryable = Pick<Pool | PoolClient, "query">;

/**
 * Versioned, module-scoped shared formula plane service (Task 0.5, ADR 0006 E10).
 *
 * Pure helpers (hash, validation, overlap, preview) are unit-testable without a
 * DB; the lifecycle functions take a `Queryable` runner so a caller can pass a
 * pool, a transaction client, or a fake in tests. No `eval`: expressions run
 * through the safe arithmetic evaluator only.
 */

// ── Errors (carry HTTP status + stable code) ────────────────────────────────
export class FormulaError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;
  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export const FormulaValidationError = (m: string, d?: Record<string, unknown>) =>
  new FormulaError(422, "VALIDATION_ERROR", m, d);
export const FormulaNotFound = () =>
  new FormulaError(404, "NOT_FOUND", "Formula version not found");
export const FormulaConfigMissing = (module: string) =>
  new FormulaError(422, "CONFIG_MISSING", `No effective formula for ${module}`);
export const FormulaStaleVersion = () =>
  new FormulaError(409, "STALE_VERSION", "Formula version changed since load");
export const FormulaPublishOverlap = () =>
  new FormulaError(
    422,
    "BUSINESS_RULE_VIOLATION",
    "Another published version overlaps this effective interval",
  );
export const FormulaImmutable = (m: string) =>
  new FormulaError(409, "CONFLICT", m);

// ── Module catalogue ────────────────────────────────────────────────────────
export const KNOWN_FORMULA_MODULES = Object.keys(
  FORMULA_MODULE_PERMISSIONS,
) as (keyof typeof FORMULA_MODULE_PERMISSIONS)[];

export function isKnownModule(moduleKey: string): boolean {
  return configurePermissionForFormulaModule(moduleKey) !== null;
}

// ── Pure helpers ────────────────────────────────────────────────────────────

/** Deterministic content hash over the canonical formula definition. */
export function computeContentHash(
  expression: string,
  variables: VariableDeclaration[],
  currency: string | null | undefined,
  unit: string | null | undefined,
): string {
  const canonical = JSON.stringify({
    expression: expression.trim(),
    variables: [...variables]
      .map((v) => ({ name: v.name, type: v.type, unit: v.unit ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    currency: currency ?? null,
    unit: unit ?? null,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** Validate the declared variables: unique snake_case names. Returns the name set. */
export function validateVariableDeclarations(
  variables: VariableDeclaration[],
): Set<string> {
  const names = new Set<string>();
  for (const v of variables) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(v.name)) {
      throw FormulaValidationError(`Invalid variable name '${v.name}'`);
    }
    if (names.has(v.name)) {
      throw FormulaValidationError(`Duplicate variable '${v.name}'`);
    }
    names.add(v.name);
  }
  return names;
}

/**
 * Preview: evaluate ONLY the safe expression against the declared variables and
 * the provided sample inputs. Rejects a sample input that is not a declared
 * variable and any expression referencing an undeclared variable (the evaluator
 * throws). Returns canonical inputs/output/hash WITHOUT persisting anything.
 */
export function previewFormula(input: {
  expression: string;
  variables: VariableDeclaration[];
  sampleInputs: Record<string, number>;
  currency?: string | null;
  unit?: string | null;
}): { inputs: Record<string, number>; output: number; contentHash: string } {
  const declared = validateVariableDeclarations(input.variables);
  // Every sample input must correspond to a declared variable (no injection).
  for (const key of Object.keys(input.sampleInputs)) {
    if (!declared.has(key)) {
      throw FormulaValidationError(`Unknown sample input '${key}'`);
    }
  }
  // Build the value map: declared variables default to their sample or 0.
  const values: Record<string, number> = {};
  for (const name of declared) {
    values[name] = input.sampleInputs[name] ?? 0;
  }
  let output: number;
  try {
    output = evaluateFormula(input.expression, values);
  } catch (err) {
    throw FormulaValidationError(
      err instanceof Error ? err.message : "Invalid expression",
    );
  }
  return {
    inputs: values,
    output,
    contentHash: computeContentHash(
      input.expression,
      input.variables,
      input.currency,
      input.unit,
    ),
  };
}

/** Assert the expression yields a positive representative result before publish. */
export function assertPositiveRepresentativeResult(
  expression: string,
  variables: VariableDeclaration[],
  representativeInputs: Record<string, number>,
): number {
  const declared = validateVariableDeclarations(variables);
  const values: Record<string, number> = {};
  for (const name of declared) {
    values[name] = representativeInputs[name] ?? 1; // representative = 1
  }
  let result: number;
  try {
    result = evaluateFormula(expression, values);
  } catch (err) {
    throw FormulaValidationError(
      err instanceof Error ? err.message : "Invalid expression",
    );
  }
  if (!(result > 0)) {
    throw FormulaValidationError(
      "Representative result must be greater than zero",
    );
  }
  return result;
}

/** Pure half-open interval overlap: [aFrom, aTo) ∩ [bFrom, bTo) ≠ ∅. `null` To = +∞. */
export function intervalsOverlap(
  aFrom: number,
  aTo: number | null,
  bFrom: number,
  bTo: number | null,
): boolean {
  const aEnd = aTo ?? Infinity;
  const bEnd = bTo ?? Infinity;
  return aFrom < bEnd && bFrom < aEnd;
}

// ── DB lifecycle ────────────────────────────────────────────────────────────

const SELECT_COLS = `id, module_key AS "moduleKey", version, expression, variables,
  currency, unit, status, effective_from AS "effectiveFrom", effective_to AS "effectiveTo",
  supersedes_id AS "supersedesId", content_hash AS "contentHash",
  published_by_user_id AS "publishedByUserId", published_at AS "publishedAt",
  created_at AS "createdAt", updated_at AS "updatedAt", created_by AS "createdBy"`;

export interface FormulaVersionRow {
  id: string;
  moduleKey: string;
  version: number;
  expression: string;
  variables: VariableDeclaration[];
  currency: string | null;
  unit: string | null;
  status: "draft" | "published" | "retired";
  effectiveFrom: string | null;
  effectiveTo: string | null;
  supersedesId: string | null;
  contentHash: string;
  publishedByUserId: number | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
}

export async function listVersions(
  runner: Queryable,
  moduleKey: string,
  opts: { page: number; pageSize: number },
): Promise<{ rows: FormulaVersionRow[]; total: number }> {
  if (!isKnownModule(moduleKey)) throw FormulaNotFound();
  const offset = (opts.page - 1) * opts.pageSize;
  const list = await runner.query(
    `SELECT ${SELECT_COLS} FROM workflow_formula_versions
      WHERE module_key = $1 AND deleted_at IS NULL
      ORDER BY version DESC
      LIMIT $2 OFFSET $3`,
    [moduleKey, opts.pageSize, offset],
  );
  const count = await runner.query(
    `SELECT count(*)::int AS n FROM workflow_formula_versions
      WHERE module_key = $1 AND deleted_at IS NULL`,
    [moduleKey],
  );
  return { rows: list.rows as FormulaVersionRow[], total: count.rows[0]?.n ?? 0 };
}

export async function getVersion(
  runner: Queryable,
  id: string,
): Promise<FormulaVersionRow | null> {
  const res = await runner.query(
    `SELECT ${SELECT_COLS} FROM workflow_formula_versions
      WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return (res.rows[0] as FormulaVersionRow) ?? null;
}

export async function createDraft(
  runner: Queryable,
  input: {
    moduleKey: string;
    expression: string;
    variables: VariableDeclaration[];
    currency?: string | null;
    unit?: string | null;
    supersedesId?: string | null;
    actor: string | null;
  },
): Promise<FormulaVersionRow> {
  if (!isKnownModule(input.moduleKey)) throw FormulaNotFound();
  validateVariableDeclarations(input.variables);
  // A draft's expression must reference only declared variables (validated by a
  // representative evaluation — catches typos before the row is ever published).
  assertPositiveRepresentativeResult(input.expression, input.variables, {});
  const contentHash = computeContentHash(
    input.expression,
    input.variables,
    input.currency,
    input.unit,
  );
  const next = await runner.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS v
       FROM workflow_formula_versions WHERE module_key = $1`,
    [input.moduleKey],
  );
  const version = next.rows[0]?.v ?? 1;
  const ins = await runner.query(
    `INSERT INTO workflow_formula_versions
       (module_key, version, expression, variables, currency, unit, status,
        supersedes_id, content_hash, created_by)
     VALUES ($1,$2,$3,$4::jsonb,$5,$6,'draft',$7,$8,$9)
     RETURNING ${SELECT_COLS}`,
    [
      input.moduleKey,
      version,
      input.expression.trim(),
      JSON.stringify(input.variables ?? []),
      input.currency ?? null,
      input.unit ?? null,
      input.supersedesId ?? null,
      contentHash,
      input.actor,
    ],
  );
  return ins.rows[0] as FormulaVersionRow;
}

export async function publishVersion(
  runner: Queryable,
  id: string,
  input: {
    effectiveFrom?: string;
    effectiveTo?: string | null;
    expectedVersion?: number;
    representativeInputs?: Record<string, number>;
    actor: number | null;
  },
): Promise<FormulaVersionRow> {
  const cur = await runner.query(
    `SELECT ${SELECT_COLS} FROM workflow_formula_versions
      WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
    [id],
  );
  const row = cur.rows[0] as FormulaVersionRow | undefined;
  if (!row) throw FormulaNotFound();
  if (input.expectedVersion != null && input.expectedVersion !== row.version) {
    throw FormulaStaleVersion();
  }
  if (row.status !== "draft") {
    throw FormulaImmutable(
      `Only a draft can be published (current: ${row.status})`,
    );
  }
  assertPositiveRepresentativeResult(
    row.expression,
    row.variables ?? [],
    input.representativeInputs ?? {},
  );

  const effectiveFrom = input.effectiveFrom ?? new Date().toISOString();
  const effectiveTo = input.effectiveTo ?? null;
  const fromMs = Date.parse(effectiveFrom);
  const toMs = effectiveTo ? Date.parse(effectiveTo) : null;
  if (toMs != null && !(fromMs < toMs)) {
    throw FormulaValidationError("effectiveTo must be after effectiveFrom");
  }

  // App-level overlap check for a clear error (the DB exclusion is the backstop).
  const others = await runner.query(
    `SELECT effective_from AS "effectiveFrom", effective_to AS "effectiveTo"
       FROM workflow_formula_versions
      WHERE module_key = $1 AND status = 'published' AND deleted_at IS NULL AND id <> $2`,
    [row.moduleKey, id],
  );
  for (const o of others.rows as {
    effectiveFrom: string | null;
    effectiveTo: string | null;
  }[]) {
    const oFrom = o.effectiveFrom ? Date.parse(o.effectiveFrom) : -Infinity;
    const oTo = o.effectiveTo ? Date.parse(o.effectiveTo) : null;
    if (intervalsOverlap(fromMs, toMs, oFrom, oTo)) throw FormulaPublishOverlap();
  }

  try {
    const upd = await runner.query(
      `UPDATE workflow_formula_versions
          SET status = 'published', effective_from = $2, effective_to = $3,
              published_by_user_id = $4, published_at = now(), updated_at = now()
        WHERE id = $1
      RETURNING ${SELECT_COLS}`,
      [id, effectiveFrom, effectiveTo, input.actor],
    );
    return upd.rows[0] as FormulaVersionRow;
  } catch (err) {
    // 23P01 = exclusion_violation (concurrent publish raced past the app check).
    if ((err as { code?: string })?.code === "23P01") throw FormulaPublishOverlap();
    throw err;
  }
}

export async function retireVersion(
  runner: Queryable,
  id: string,
  input: { actor: number | null },
): Promise<FormulaVersionRow> {
  const cur = await runner.query(
    `SELECT status FROM workflow_formula_versions
      WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
    [id],
  );
  const status = cur.rows[0]?.status as string | undefined;
  if (!status) throw FormulaNotFound();
  if (status === "retired") throw FormulaImmutable("Version already retired");
  const upd = await runner.query(
    `UPDATE workflow_formula_versions
        SET status = 'retired',
            effective_to = COALESCE(effective_to, now()),
            updated_by = $2::text, updated_at = now()
      WHERE id = $1
    RETURNING ${SELECT_COLS}`,
    [id, input.actor],
  );
  return upd.rows[0] as FormulaVersionRow;
}

/**
 * Resolve the single published version effective at `at` (default: now) for a
 * module. Returns null when none is effective — callers translate that to a
 * 422 CONFIG_MISSING and never mint a zero-value charge.
 */
export async function resolveEffectiveVersion(
  runner: Queryable,
  moduleKey: string,
  at?: string,
): Promise<FormulaVersionRow | null> {
  const res = at
    ? await runner.query(
        `SELECT ${SELECT_COLS} FROM workflow_formula_versions
          WHERE module_key = $1 AND status = 'published' AND deleted_at IS NULL
            AND effective_from <= $2::timestamptz
            AND (effective_to IS NULL OR $2::timestamptz < effective_to)
          ORDER BY effective_from DESC LIMIT 1`,
        [moduleKey, at],
      )
    : await runner.query(
        `SELECT ${SELECT_COLS} FROM workflow_formula_versions
          WHERE module_key = $1 AND status = 'published' AND deleted_at IS NULL
            AND effective_from <= now()
            AND (effective_to IS NULL OR now() < effective_to)
          ORDER BY effective_from DESC LIMIT 1`,
        [moduleKey],
      );
  return (res.rows[0] as FormulaVersionRow) ?? null;
}
