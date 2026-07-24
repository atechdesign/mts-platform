/**
 * One-off migration script: create the quota_fines table + indexes.
 *
 * Run: tsx --env-file=.env scripts/migrate-add-quota-fines.ts
 *
 * Safe to re-run (uses IF NOT EXISTS everywhere). Created because
 * drizzle-kit push needs a TTY for its schema-resolver prompts and
 * was failing in the agent shell.
 */
import { pool } from "../src/db";

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS quota_fines (
        id           SERIAL PRIMARY KEY,
        quota_plan_id INTEGER NOT NULL REFERENCES quota_plans(id),
        fine_type    TEXT NOT NULL,
        fine_amount  NUMERIC NOT NULL,
        currency     TEXT DEFAULT 'LAK',
        fine_reason  TEXT,
        status       TEXT NOT NULL DEFAULT 'pending',
        paid_at      TIMESTAMP,
        actor_user_id INTEGER,
        created_at   TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_qf_plan ON quota_fines (quota_plan_id)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_qf_status ON quota_fines (status)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_qf_type ON quota_fines (fine_type)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_qf_created ON quota_fines (created_at)`,
    );

    await client.query("COMMIT");
    console.log("[migrate-add-quota-fines] OK — table + 4 indexes created");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate-add-quota-fines] FAILED:", e);
  process.exit(1);
});
