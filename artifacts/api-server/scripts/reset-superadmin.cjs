// Reset Super Admin password.
//
// Run from the project root:
//   node scripts/reset-superadmin.cjs                       # uses "demo123"
//   node scripts/reset-superadmin.cjs MyNewPassword         # custom password
//   node scripts/reset-superadmin.cjs MyPassword you@ex.com # custom email too
//
// What it does:
//   - Connects via DATABASE_URL from .env
//   - Re-hashes the password with scrypt (salt:hash format)
//   - UPDATES system_users for that email, or INSERTs if missing
//   - Sets role = 'Super Admin', status = 'active'

const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

// Load .env from project root (script lives in /scripts).
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

// CLI args: argv[2] = password, argv[3] = email (both optional).
const password =
  process.argv[2] || process.env.MTS_SEED_PASSWORD || "demo123";
const email = process.argv[3] || "admin@mts.com";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL not set in .env");
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const hash = crypto.scryptSync(password, salt, 64).toString("hex");
const passwordHash = `${salt}:${hash}`;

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
        [passwordHash, email],
      );
      console.log(`Updated existing user: ${email}`);
    } else {
      await pool.query(
        `INSERT INTO system_users (name, email, role, password_hash, status)
         VALUES ($1, $2, $3, $4, $5)`,
        ["Super Admin", email, "Super Admin", passwordHash, "active"],
      );
      console.log(`Inserted new user: ${email}`);
    }
    console.log(`\nLogin credentials:`);
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
    process.exit(0);
  } catch (err) {
    console.error("Reset failed:", err.message);
    process.exit(1);
  }
})();
