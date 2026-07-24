/**
 * List all system_users in the database — id, email, role, category, status,
 * and whether a password is set. Use this to find which accounts actually
 * exist (the seed scripts may never have been run on this DB).
 *
 * Run (from mts-api-v3):
 *   pnpm exec tsx --env-file=.env scripts/list-users.ts
 *
 * Optional role filter:
 *   ROLE=super_admin pnpm exec tsx --env-file=.env scripts/list-users.ts
 *
 * NOTE: selects explicit columns (NOT *) so it works even before the
 * company_id migration (0010) has been applied.
 */
import { pool } from "../src/db";

(async () => {
  const role = process.env.ROLE;
  const res = await pool.query(
    `SELECT id, email, role, category, status,
            (password_hash IS NOT NULL) AS has_password
       FROM system_users
       ${role ? "WHERE role = $1" : ""}
      ORDER BY id`,
    role ? [role] : [],
  );
  console.table(res.rows);
  console.log(`\nTotal: ${res.rowCount} user(s)`);
  await pool.end();
})().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
