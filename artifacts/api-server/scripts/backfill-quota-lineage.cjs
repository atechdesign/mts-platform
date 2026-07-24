// Backfill script — fill in lineage fields on existing quota_plans
// rows and link existing quota_sales to their parent quota_plans.
//
// Run AFTER `pnpm --filter @workspace/db push` (which adds the new
// columns), then once via:
//   node scripts/backfill-quota-lineage.cjs
//
// Idempotent — safe to run multiple times.

const path = require("path");
const { Pool } = require("pg");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL not set in .env");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // ── 1. Backfill quota_plans lineage ────────────────────────────
    // For every existing row that doesn't have sourceYear set yet,
    // assume it's an original (not a carryover) and seed:
    //   sourceYear        = year
    //   parentQuotaId     = NULL
    //   half              = 'full' (legacy rows weren't half-split)
    //   quantityConsumed  = 0   (we recompute from sales below)
    //   quantityRemaining = planAmount
    //   status            = 'active'
    const planUpdate = await client.query(`
      UPDATE quota_plans
      SET source_year       = COALESCE(source_year, year),
          half              = COALESCE(half, 'full'),
          quantity_consumed = COALESCE(quantity_consumed, '0'),
          quantity_remaining = COALESCE(quantity_remaining, plan_amount),
          status            = COALESCE(status, 'active')
      WHERE source_year IS NULL
         OR quantity_remaining IS NULL
    `);
    console.log(`[1/3] Backfilled quota_plans lineage: ${planUpdate.rowCount} rows`);

    // ── 2. Link existing quota_sales to quota_plans ───────────────
    // Match by (tin, year, mineralType). If multiple matching plans
    // exist, pick the first by id (deterministic fallback).
    const linkUpdate = await client.query(`
      UPDATE quota_sales qs
      SET quota_plan_id = sub.plan_id
      FROM (
        SELECT DISTINCT ON (qs2.id)
          qs2.id as sale_id,
          qp.id as plan_id
        FROM quota_sales qs2
        JOIN quota_plans qp
          ON qp.tin = qs2.tin
         AND qp.year = qs2.year
         AND COALESCE(qp.mineral_type, '') = COALESCE(qs2.mineral_type, '')
        WHERE qs2.quota_plan_id IS NULL
        ORDER BY qs2.id, qp.id
      ) sub
      WHERE qs.id = sub.sale_id
    `);
    console.log(`[2/3] Linked quota_sales to quota_plans: ${linkUpdate.rowCount} rows`);

    // ── 3. Recompute quantity_consumed/remaining from linked sales ─
    // For every plan, sum qty_total of its child sales (in NUMERIC,
    // since quota math should not lose precision).
    const balanceUpdate = await client.query(`
      WITH consumed AS (
        SELECT quota_plan_id,
               COALESCE(SUM(qty_total::numeric), 0) AS total
        FROM quota_sales
        WHERE quota_plan_id IS NOT NULL
        GROUP BY quota_plan_id
      )
      UPDATE quota_plans qp
      SET quantity_consumed = COALESCE(c.total, 0)::text,
          quantity_remaining = (
            COALESCE(qp.plan_amount::numeric, 0) - COALESCE(c.total, 0)
          )::text,
          status = CASE
            WHEN COALESCE(c.total, 0) >= COALESCE(qp.plan_amount::numeric, 0)
              AND COALESCE(qp.plan_amount::numeric, 0) > 0
            THEN 'exhausted'
            ELSE COALESCE(qp.status, 'active')
          END
      FROM consumed c
      WHERE qp.id = c.quota_plan_id
    `);
    console.log(`[3/3] Recomputed plan balances: ${balanceUpdate.rowCount} rows`);

    await client.query("COMMIT");
    console.log("\nBackfill complete.");
    process.exit(0);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Backfill failed:", err.message);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
})();
