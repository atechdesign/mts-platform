/**
 * One-off migration script: create the incident_reports table + indexes.
 *
 * Run: pnpm exec tsx --env-file=.env scripts/migrate-add-incident-reports.ts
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
      CREATE TABLE IF NOT EXISTS incident_reports (
        id                    TEXT PRIMARY KEY,
        created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
        reported_by           TEXT NOT NULL,
        reported_by_email     TEXT,
        reported_by_user_id   INTEGER,
        type                  TEXT NOT NULL,
        urgency               TEXT NOT NULL DEFAULT 'normal',
        status                TEXT NOT NULL DEFAULT 'pending',
        description           TEXT NOT NULL DEFAULT '',
        location              JSONB,
        location_label        TEXT,
        company_id            TEXT,
        company_name          TEXT,
        project_id            TEXT,
        project_name          TEXT,
        ministry_id           TEXT,
        photo_urls            JSONB NOT NULL DEFAULT '[]',
        read_by               JSONB NOT NULL DEFAULT '{}',
        updated_at            TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS incident_status_idx ON incident_reports (status)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS incident_type_idx ON incident_reports (type)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS incident_ministry_idx ON incident_reports (ministry_id)`,
    );

    await client.query("COMMIT");
    console.log(
      "[migrate-add-incident-reports] ✅ OK — table + 3 indexes created",
    );

    // Verify the table exists
    const result = await client.query(
      `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'incident_reports'`,
    );
    const tableExists = parseInt(result.rows[0].count, 10) > 0;
    console.log(
      `[migrate-add-incident-reports] Table exists in schema: ${tableExists}`,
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
  console.error("[migrate-add-incident-reports] ❌ FAILED:", e);
  process.exit(1);
});
