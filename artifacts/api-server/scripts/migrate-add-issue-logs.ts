/**
 * One-off migration script: create the issue_logs table + indexes.
 *
 * Run: pnpm exec tsx --env-file=.env scripts/migrate-add-issue-logs.ts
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
      CREATE TABLE IF NOT EXISTS issue_logs (
        id                    TEXT PRIMARY KEY,
        module_key            TEXT NOT NULL,
        title                 TEXT NOT NULL,
        description           TEXT DEFAULT '',
        status                TEXT NOT NULL DEFAULT 'open',
        priority              TEXT NOT NULL DEFAULT 'medium',
        created_by            TEXT NOT NULL,
        created_by_user_id    INTEGER,
        created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
        comments              JSONB NOT NULL DEFAULT '[]',
        updated_at            TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS issue_log_module_idx ON issue_logs (module_key)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS issue_log_status_idx ON issue_logs (status)`,
    );

    await client.query("COMMIT");
    console.log(
      "[migrate-add-issue-logs] ✅ OK — table + 2 indexes created",
    );

    // Verify the table exists
    const result = await client.query(
      `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'issue_logs'`,
    );
    const tableExists = parseInt(result.rows[0].count, 10) > 0;
    console.log(
      `[migrate-add-issue-logs] Table exists in schema: ${tableExists}`,
    );
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate-add-issue-logs] ❌ FAILED:", e);
  process.exit(1);
});
