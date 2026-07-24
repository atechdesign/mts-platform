/**
 * Migration: switch Quick Login from per-device PIN/localStorage password
 * to a server-side encrypted password stored on the row.
 *
 * Run: tsx --env-file=.env scripts/migrate-quick-login-password.ts
 *
 * Idempotent — safe to re-run. Each ALTER uses IF [NOT] EXISTS.
 *
 * Before running: ensure QUICK_LOGIN_ENC_KEY is set in .env (generate with
 * `openssl rand -hex 32`). The migration itself does not encrypt anything;
 * admins set passwords through the /quick-login-management UI after.
 */
import { pool } from "../src/db";

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`
      ALTER TABLE quick_login_users
      ADD COLUMN IF NOT EXISTS password_encrypted TEXT
    `);

    await client.query(`
      ALTER TABLE quick_login_users
      DROP COLUMN IF EXISTS pin
    `);

    await client.query("COMMIT");
    console.log(
      "[migrate-quick-login-password] OK — password_encrypted added, pin dropped",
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
  console.error("[migrate-quick-login-password] FAILED:", e);
  process.exit(1);
});
