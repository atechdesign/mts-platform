/**
 * One-off migration: enforce that each quota_plans.parent_quota_id is
 * referenced by AT MOST ONE child plan. Without this, two concurrent
 * approvers calling rolloverPlan() against the same parent both pass the
 * "ALREADY_ROLLED_OVER" check, both insert a child row, and the parent
 * silently has two children claiming its remaining balance.
 *
 * Idempotent:
 *   - Skips if `idx_qp_parent_unique` already exists.
 *   - Detects duplicate parent_quota_id rows BEFORE attempting to create
 *     the index — if any exist, logs them and refuses to create the
 *     index (would otherwise fail with a SQL error and require manual
 *     cleanup of historic dupes).
 *
 * Run: tsx --env-file=.env scripts/migrate-add-parent-quota-unique-index.ts
 */
import { pool } from "../src/db";

async function main() {
  const client = await pool.connect();
  try {
    // 1. Check if index already exists — bail early if so.
    const existing = await client.query(
      `SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename  = 'quota_plans'
          AND indexname  = 'idx_qp_parent_unique'`,
    );
    if (existing.rowCount && existing.rowCount > 0) {
      console.log(
        "[migrate-add-parent-quota-unique-index] OK — index already exists, nothing to do",
      );
      return;
    }

    // 2. Detect duplicates that would prevent the unique index.
    const dupes = await client.query(`
      SELECT parent_quota_id, COUNT(*) AS cnt, ARRAY_AGG(id ORDER BY id) AS child_ids
        FROM quota_plans
       WHERE parent_quota_id IS NOT NULL
       GROUP BY parent_quota_id
      HAVING COUNT(*) > 1
       ORDER BY parent_quota_id
    `);

    if (dupes.rowCount && dupes.rowCount > 0) {
      console.error(
        `[migrate-add-parent-quota-unique-index] CONCERN — found ${dupes.rowCount} parent_quota_id value(s) with multiple children.`,
      );
      console.error(
        "  Cannot create unique index until these are resolved manually.",
      );
      for (const row of dupes.rows) {
        console.error(
          `  parent_quota_id=${row.parent_quota_id}  child_ids=[${row.child_ids.join(", ")}]  count=${row.cnt}`,
        );
      }
      console.error(
        "[migrate-add-parent-quota-unique-index] SKIPPED — index NOT created. Manual cleanup required.",
      );
      return;
    }

    // 3. Safe to create — wrap in BEGIN so any unexpected failure rolls back.
    await client.query("BEGIN");
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_qp_parent_unique
        ON quota_plans (parent_quota_id)
        WHERE parent_quota_id IS NOT NULL
    `);
    await client.query("COMMIT");

    console.log(
      "[migrate-add-parent-quota-unique-index] OK — partial unique index created on quota_plans(parent_quota_id) WHERE parent_quota_id IS NOT NULL",
    );
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* swallow — likely not in a tx */
    }
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate-add-parent-quota-unique-index] FAILED:", e);
  process.exit(1);
});
