/**
 * One-off migration script: create the user_preferences table + indexes.
 *
 * Run: tsx --env-file=.env scripts/migrate-add-user-preferences.ts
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
      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id    INTEGER NOT NULL,
        key        TEXT NOT NULL,
        data       JSONB NOT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, key)
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS user_prefs_user_idx ON user_preferences (user_id)`,
    );

    await client.query("COMMIT");
    console.log("[migrate-add-user-preferences] ✅ OK — table + 1 index created");

    // Verify the table exists
    const result = await client.query(
      `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'user_preferences'`,
    );
    const tableExists = parseInt(result.rows[0].count, 10) > 0;
    console.log(
      `[migrate-add-user-preferences] Table exists in schema: ${tableExists}`,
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
  console.error("[migrate-add-user-preferences] ❌ FAILED:", e);
  process.exit(1);
});
