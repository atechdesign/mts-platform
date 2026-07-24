import { pool } from "../src/db";
(async () => {
  const r = await pool.query(
    `SELECT id, email, role, status, (password_hash IS NOT NULL) AS has_password FROM system_users WHERE role IN ('super_admin','admin') OR email='admin@mts.test' LIMIT 5`,
  );
  console.log(JSON.stringify(r.rows, null, 2));
  await pool.end();
})();
