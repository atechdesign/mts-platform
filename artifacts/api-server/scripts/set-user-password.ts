/**
 * Set (reset) a system_user's password by email and ensure the account is
 * active. Use this when you don't know an existing account's password.
 *
 * Run (from mts-api-v3):
 *   EMAIL=admin@mts.com PASSWORD='Admin@123' pnpm exec tsx --env-file=.env scripts/set-user-password.ts
 *
 * The password is hashed with the same scrypt scheme the API's login uses
 * (lib/auth.ts hashPassword), so the account can log in immediately.
 */
import { pool } from "../src/db";
import { hashPassword } from "../src/lib/auth";

(async () => {
  const email = process.env.EMAIL;
  const password = process.env.PASSWORD;
  if (!email || !password) {
    console.error(
      "Usage: EMAIL=<email> PASSWORD=<password> pnpm exec tsx --env-file=.env scripts/set-user-password.ts",
    );
    process.exit(1);
  }
  const hash = hashPassword(password);
  const res = await pool.query(
    `UPDATE system_users
        SET password_hash = $1, status = 'active', updated_at = NOW()
      WHERE lower(email) = lower($2)
      RETURNING id, email, role, category, status`,
    [hash, email],
  );
  if (res.rowCount === 0) {
    console.error(`No user found with email "${email}". Run scripts/list-users.ts to see existing accounts.`);
    process.exit(1);
  }
  console.log("Password updated for:", res.rows[0]);
  await pool.end();
})().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
