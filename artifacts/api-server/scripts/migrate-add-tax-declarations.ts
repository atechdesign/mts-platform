/**
 * One-off migration script: create the tax_declarations table + indexes.
 *
 * Run: tsx --env-file=.env scripts/migrate-add-tax-declarations.ts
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
      CREATE TABLE IF NOT EXISTS tax_declarations (
        id                  TEXT PRIMARY KEY,
        created_at          TIMESTAMP NOT NULL DEFAULT NOW(),
        created_by_user_id  INTEGER,
        permit_id           TEXT NOT NULL,
        company             TEXT NOT NULL,
        company_en          TEXT,
        mineral             TEXT NOT NULL,
        declared_qty        NUMERIC(14, 4) NOT NULL,
        taxed_qty           NUMERIC(14, 4) NOT NULL,
        unit_tax_rate       NUMERIC(14, 4) NOT NULL,
        tax_amount          NUMERIC(16, 2) NOT NULL,
        payment_status      TEXT NOT NULL DEFAULT 'pending',
        paid_at             TIMESTAMP,
        remark              TEXT,
        updated_at          TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(
      `CREATE INDEX IF NOT EXISTS tax_decl_permit_idx ON tax_declarations (permit_id)`,
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS tax_decl_status_idx ON tax_declarations (payment_status)`,
    );

    await client.query("COMMIT");
    console.log(
      "[migrate-add-tax-declarations] ✅ OK — table + 2 indexes created",
    );

    // Verify the table exists
    const result = await client.query(
      `SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'tax_declarations'`,
    );
    const tableExists = parseInt(result.rows[0].count, 10) > 0;
    console.log(
      `[migrate-add-tax-declarations] Table exists in schema: ${tableExists}`,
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
  console.error("[migrate-add-tax-declarations] ❌ FAILED:", e);
  process.exit(1);
});
