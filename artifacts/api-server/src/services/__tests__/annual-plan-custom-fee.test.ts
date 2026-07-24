import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assessAnnualPlanFee,
  AnnualPlanFeeAmountError,
} from "../annual-plan-fee.service";
import { isReusablePaymentOrder } from "../annual-plan-payment.service";
import { PaymentOrderStatus } from "../../lib/payment-orders-policy";
import pg from "pg";

// Stage 2 — configurable fee (custom_amount override) + T6 reissue-on-expiry.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

/** Minimal `.query` stub that records every SQL it sees and canned-returns. */
function stubRunner(returns: Array<{ rows: any[] }>) {
  const calls: Array<{ sql: string; params: any[] }> = [];
  let i = 0;
  return {
    calls,
    query: async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      return returns[i++] ?? { rows: [] };
    },
  };
}

test("custom_amount override takes precedence and snapshots a custom assessment", async () => {
  const runner = stubRunner([{ rows: [{ id: "assess-1" }] }]);
  const result = await assessAnnualPlanFee(
    runner as any,
    { id: "app-1", plan_year: 2026, current_revision_no: 2, custom_amount: "1500.5" },
    77,
  );

  assert.equal(result.source, "custom_override");
  assert.equal(result.amount, "1500.50");
  assert.equal(result.formulaVersionId, null);
  // Only the immutable INSERT ran — the formula/allocations were never read.
  assert.equal(runner.calls.length, 1);
  assert.match(runner.calls[0].sql, /INSERT INTO annual_plan_fee_assessments/);
  assert.ok(
    runner.calls[0].params.includes("custom_override"),
    "assessment must be tagged custom_override (formula_code)",
  );
  assert.ok(
    runner.calls[0].params.includes("1500.50"),
    "override amount must be snapshotted",
  );
});

test("custom_amount currency is honored when supplied", async () => {
  const runner = stubRunner([{ rows: [{ id: "assess-2" }] }]);
  const result = await assessAnnualPlanFee(
    runner as any,
    {
      id: "app-2",
      plan_year: 2026,
      current_revision_no: 0,
      custom_amount: 200,
      custom_amount_currency: "USD",
    },
    null,
  );
  assert.equal(result.currency, "USD");
  assert.equal(result.amount, "200.00");
});

test("a non-positive custom override never mints a fee (422)", async () => {
  const runner = stubRunner([]);
  await assert.rejects(
    () =>
      assessAnnualPlanFee(
        runner as any,
        { id: "app-3", plan_year: 2026, current_revision_no: 0, custom_amount: "0" },
        null,
      ),
    (err) => err instanceof AnnualPlanFeeAmountError && (err as any).status === 422,
  );
  assert.equal(runner.calls.length, 0, "no INSERT for a zero override");
});

test("T6: an expired pending QR is not reusable, a live one is", () => {
  const now = new Date("2026-07-20T12:00:00Z");
  const past = new Date("2026-07-19T12:00:00Z");
  const future = new Date("2026-07-21T12:00:00Z");

  // Paid → always reusable (nothing to reissue).
  assert.equal(isReusablePaymentOrder(PaymentOrderStatus.PAID, past, now), true);
  // Pending + not yet expired → reuse the live QR.
  assert.equal(isReusablePaymentOrder(PaymentOrderStatus.PENDING, future, now), true);
  // Pending but past expiry → NOT reusable → caller reissues a fresh QR.
  assert.equal(isReusablePaymentOrder(PaymentOrderStatus.PENDING, past, now), false);
  // Terminal-ish states never reuse.
  assert.equal(isReusablePaymentOrder(PaymentOrderStatus.EXPIRED, future, now), false);
  assert.equal(isReusablePaymentOrder(PaymentOrderStatus.FAILED, future, now), false);
});

test("reissue mints a fresh order via a distinct idempotency key past expiry", () => {
  const svc = read(join(servicesDir, "annual-plan-payment.service.ts"));
  // Reuse gate is expiry-aware, not a raw status check.
  assert.match(svc, /isReusablePaymentOrder\(existing\.status, existing\.expiresAt/);
  // First order keeps the stable key; reissues get a `:r<n>` suffix.
  assert.match(svc, /reissueSeq === 0/);
  assert.match(svc, /:r\$\{reissueSeq\}/);
});

test("GET surfaces the effective fee; override wins over the last assessment", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /interface FeeSummary/);
  assert.match(svc, /effectiveAmount: customAmount \?\? assessed\?\.amount \?\? null/);
  assert.match(svc, /source: customAmount != null \? "custom_override"/);
  // GET must not evaluate the formula (an unconfigured fee cannot break reads).
  assert.doesNotMatch(svc, /getApplicationDetail[\s\S]*assessAnnualPlanFee/);
});

test("fee-override command is authorized, paid-locked, and audited", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  const block =
    svc.match(/export async function setCustomFeeAmount[\s\S]*?\n}\n/)?.[0] ?? "";
  assert.ok(block, "setCustomFeeAmount should parse");
  // Company actors can never price their own fee — enforced via the Stage-3
  // RBAC role matrix (department lane only).
  assert.match(block, /authorizeAnnualPlanTransition\(actor, "fee_override"\)/);
  // Locked once paid.
  assert.match(block, /already paid and cannot be overridden/);
  // Any open QR is invalidated so the next session reissues at the new amount.
  assert.match(block, /status='expired'[\s\S]*status IN \('created','pending'\)/);
  // Audited transition event.
  assert.match(block, /fee_override_set/);
});

test("fee-override route is gated by the review permission", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  const line = routes.match(/fee-override[\s\S]*?setFeeOverrideHandler/)?.[0] ?? "";
  assert.ok(line, "fee-override route should exist");
  assert.match(line, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.ANNUAL_PLAN_REVIEW\)/);
});

// ── Regression: 42P08 on the fee-override UPDATE (AI-331) ──────────────────
// The `custom_amount` UPDATE binds $2 both as the assigned value and inside a
// CASE. Without an explicit cast Postgres cannot resolve a single type for $2
// across those uses and aborts at PARSE time (42P08 — fires for every value,
// null or numeric). The pure suite above never touches a DB, so it could not
// see the malformed SQL. These two guard the real statement.

test("the fee-override UPDATE casts $2 so its type is unambiguous", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  const stmt =
    svc.match(/UPDATE annual_plan_applications\s+SET custom_amount=[\s\S]*?WHERE id=\$1/)?.[0] ?? "";
  assert.ok(stmt, "the custom_amount UPDATE should exist");
  // Both uses of $2 (assigned value + the CASE guard) must be cast, else
  // Postgres 42P08 could not determine data type of parameter $2.
  assert.doesNotMatch(
    stmt,
    /\$2(?!::)/,
    "every $2 in the fee-override UPDATE must carry an explicit cast (e.g. $2::numeric)",
  );
  assert.match(stmt, /custom_amount=\$2::numeric/);
  assert.match(stmt, /CASE WHEN \$2::numeric IS NULL/);
});

// Actually PARSE the real statement against Postgres — this is the coverage
// that was missing: it would have thrown 42P08 pre-fix. Skips cleanly when no
// DATABASE_URL is configured (e.g. CI without a DB) and refuses a prod target.
const DB_URL = process.env.DATABASE_URL ?? "";
const PROD_DB = /mts_prod_db|:5555/.test(DB_URL);
test(
  "the fee-override UPDATE parses against Postgres for both a numeric override and a null clear",
  { skip: !DB_URL ? "DATABASE_URL not set" : PROD_DB ? "refusing prod DB target" : false },
  async () => {
    const svc = read(join(servicesDir, "annual-plan.service.ts"));
    const stmt =
      svc.match(/UPDATE annual_plan_applications\s+SET custom_amount=[\s\S]*?WHERE id=\$1/)?.[0] ?? "";
    assert.ok(stmt, "the custom_amount UPDATE should exist");

    const pool = new pg.Pool({ connectionString: DB_URL });
    const client = await pool.connect();
    try {
      // A random non-existent id → 0 rows touched; we only care that the
      // statement PARSES + PLANS. Rolled back regardless.
      const noSuchId = "00000000-0000-0000-0000-000000000000";
      for (const amount of ["12345.00", null]) {
        await client.query("BEGIN");
        try {
          await client.query(stmt, [noSuchId, amount, "LAK", "regression", null, "test"]);
        } finally {
          await client.query("ROLLBACK");
        }
      }
    } finally {
      client.release();
      await pool.end();
    }
  },
);
