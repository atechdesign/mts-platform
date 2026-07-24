/**
 * One-off migration script: create the chat_history table + index.
 *
 * Run: pnpm exec tsx --env-file=.env scripts/migrate-add-chat-history.ts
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
      CREATE TABLE IF NOT EXISTS chat_history (
        id          SERIAL PRIMARY KEY,
        user_id     INTEGER NOT NULL,
        role        TEXT NOT NULL,
        content     TEXT NOT NULL,
        metadata    JSONB,
        created_at  TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS chat_user_time_idx ON chat_history (user_id, created_at)`,
    );

    await client.query("COMMIT");
    console.log(
      "[migrate-add-chat-history] ✅ OK — table + 1 index created",
    );

    // Verify the table exists
    const result = await client.query(
      `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'chat_history'`,
    );
    const tableExists = parseInt(result.rows[0].count, 10) > 0;
    console.log(
      `[migrate-add-chat-history] Table exists in schema: ${tableExists}`,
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
  console.error("[migrate-add-chat-history] ❌ FAILED:", e);
  process.exit(1);
});
