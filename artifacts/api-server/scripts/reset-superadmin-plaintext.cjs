// Reset Super Admin password using PLAINTEXT (no scrypt hash).
//
// Why: the API route auto-upgrades plaintext to scrypt on first login,
// so this avoids any scrypt hash format mismatch.
//
// Run from the project root:
//   node scripts/reset-superadmin-plaintext.cjs
//   node scripts/reset-superadmin-plaintext.cjs MyNewPassword

const path = require("path");
const { Pool } = require("pg");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const password = process.argv[2] || "demo123";
const email = "admin@mts.com";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL not set in .env");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  try {
    const exists = await pool.query(
      "SELECT id FROM system_users WHERE email = $1",
      [email],
    );
    if (exists.rows.length > 0) {
      await pool.query(
        `UPDATE system_users
         SET password_hash = $1,
             role = 'Super Admin',
             status = 'active'
         WHERE email = $2`,
        [password, email], // store as plaintext — no salt:hash format
      );
      console.log(`Updated existing user: ${email}`);
    } else {
      await pool.query(
        `INSERT INTO system_users (name, email, role, password_hash, status)
         VALUES ($1, $2, $3, $4, $5)`,
        ["Super Admin", email, "Super Admin", password, "active"],
      );
      console.log(`Inserted new user: ${email}`);
    }
    console.log(`\nLogin credentials (plaintext, will auto-upgrade on login):`);
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
    process.exit(0);
  } catch (err) {
    console.error("Reset failed:", err.message);
    process.exit(1);
  }
})();
