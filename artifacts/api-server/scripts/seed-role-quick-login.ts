/**
 * Seed the role-demo accounts into Quick Login with encrypted tile passwords.
 *
 * This is additive/idempotent:
 * - upserts only the listed quick_login_users rows,
 * - verifies each plaintext password against system_users.password_hash first,
 * - encrypts the tile password using the same AES-256-GCM format as
 *   src/routes/quick-login.ts,
 * - enables the Quick Login master switch,
 * - keeps any other existing tiles after these requested role tiles.
 *
 * Run: npx tsx --env-file=.env scripts/seed-role-quick-login.ts
 */
import { Pool } from "pg";
import crypto from "node:crypto";

const QUICK_LOGIN_ENABLED_KEY = "quick_login.enabled";

const ROLE_QUICK_LOGINS = [
  {
    email: "it@mts.test",
    name: "MOIC / ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ",
    expectedRole: "admin",
    password: "itdept123",
  },
  {
    email: "minister@mts.com",
    name: "ລັດຖະມົນຕີ / ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ",
    expectedRole: "minister",
    password: "12345678",
  },
  {
    email: "asset@mts.test",
    name: "ກົມຊັບສິນ",
    expectedRole: "asset_director",
    password: "asset123",
  },
  {
    email: "tax@mts.test",
    name: "ກົມອາກອນ",
    expectedRole: "tax_director",
    password: "tax123",
  },
  {
    email: "customs@mts.test",
    name: "ກົມພາສີ",
    expectedRole: "customs_director",
    password: "customs123",
  },
  {
    email: "checkpoint.officer@mts.gov.la",
    name: "ດ່ານ",
    expectedRole: "checkpoint_officer",
    password: "12345678",
  },
  {
    email: "mining@mts.test",
    name: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
    expectedRole: "geology_director",
    password: "12345678",
  },
  {
    email: "wim@mts.test",
    name: "WIM / ຈຸດຊັ່ງນ້ຳໜັກ",
    expectedRole: "wim_officer",
    password: "wim123",
  },
  {
    email: "company-aidc@mts.test",
    name: "ຜູ້ສົ່ງອອກ / ຜູ້ປະກອບການ",
    expectedRole: "company",
    password: "company123",
  },
  {
    email: "transport@mts.test",
    name: "ບໍລິສັດຜູ້ຂົນສົ່ງ",
    expectedRole: "transport_company",
    password: "transport123",
  },
] as const;

function encKey(): Buffer {
  const secret = process.env.QUICK_LOGIN_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "quick-login encryption requires QUICK_LOGIN_SECRET or JWT_SECRET to be set",
    );
  }
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [salt, hash] = String(stored).split(":");
  if (!salt || !hash) return stored === plain;
  const expected = Buffer.from(hash, "hex");
  const actual = Buffer.from(crypto.scryptSync(plain, salt, 64).toString("hex"), "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}

async function ensureSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS quick_login_users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      profile_image TEXT,
      pin TEXT,
      password_encrypted TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE quick_login_users
      ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS profile_image TEXT,
      ADD COLUMN IF NOT EXISTS pin TEXT,
      ADD COLUMN IF NOT EXISTS password_encrypted TEXT,
      ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");

  const pool = new Pool({ connectionString });
  const dbName = connectionString.replace(/.*\//, "").replace(/\?.*/, "");
  console.log(`\n🔌 Connected to ${dbName} (seed requested Quick Login role tiles)\n`);

  try {
    await ensureSchema(pool);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO system_config (key, data, updated_at)
         VALUES ($1, '{"value": true}'::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [QUICK_LOGIN_ENABLED_KEY],
      );

      for (let index = 0; index < ROLE_QUICK_LOGINS.length; index += 1) {
        const item = ROLE_QUICK_LOGINS[index];
        const { rows } = await client.query<{
          email: string;
          role: string;
          status: string | null;
          approval_status: string | null;
          password_hash: string | null;
        }>(
          `SELECT email, role, status, approval_status, password_hash
             FROM system_users
            WHERE LOWER(email) = LOWER($1)
            LIMIT 1`,
          [item.email],
        );
        const user = rows[0];
        if (!user) throw new Error(`system user not found: ${item.email}`);
        if (user.role !== item.expectedRole) {
          throw new Error(
            `${item.email} role mismatch: expected ${item.expectedRole}, got ${user.role}`,
          );
        }
        if (user.status !== "active" || user.approval_status !== "approved") {
          throw new Error(
            `${item.email} is not active/approved: ${user.status}/${user.approval_status}`,
          );
        }
        if (!verifyPassword(item.password, user.password_hash)) {
          throw new Error(`${item.email} password does not match system_users.password_hash`);
        }

        await client.query(
          `INSERT INTO quick_login_users
             (email, name, role, password_encrypted, sort_order, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (email) DO UPDATE SET
             name = EXCLUDED.name,
             role = EXCLUDED.role,
             password_encrypted = EXCLUDED.password_encrypted,
             sort_order = EXCLUDED.sort_order,
             updated_at = NOW()`,
          [item.email, item.name, item.expectedRole, encryptSecret(item.password), index],
        );
        console.log(`  ✅ ${String(index + 1).padStart(2, "0")}. ${item.email} (${item.expectedRole})`);
      }

      const roleEmails = ROLE_QUICK_LOGINS.map((item) => item.email);
      const { rows: others } = await client.query<{ email: string }>(
        `SELECT email
           FROM quick_login_users
          WHERE NOT (email = ANY($1::text[]))
          ORDER BY sort_order ASC, id ASC`,
        [roleEmails],
      );
      for (let index = 0; index < others.length; index += 1) {
        await client.query(
          `UPDATE quick_login_users
              SET sort_order = $1, updated_at = NOW()
            WHERE email = $2`,
          [ROLE_QUICK_LOGINS.length + index, others[index].email],
        );
      }

      await client.query("COMMIT");
      console.log(`\n✨ Done. ${ROLE_QUICK_LOGINS.length} requested Quick Login tiles are ready.\n`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ seed failed:", err);
  process.exit(1);
});
