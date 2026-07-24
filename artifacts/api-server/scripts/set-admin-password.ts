/**
 * One-shot: set the password for admin@mts.test to 'admin123' so the
 * E2E browser flow can log in.
 *
 * Run: tsx --env-file=.env scripts/set-admin-password.ts
 */
import { pool } from "../src/db";
import { hashPassword } from "../src/lib/auth";

(async () => {
  const hash = hashPassword("admin123");
  const r = await pool.query(
    `UPDATE system_users SET password_hash=$1, updated_at=NOW() WHERE email='admin@mts.test' RETURNING id, email, role`,
    [hash],
  );
  console.log("updated:", r.rows);
  await pool.end();
})();
