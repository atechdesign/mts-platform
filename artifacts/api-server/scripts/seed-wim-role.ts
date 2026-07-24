/**
 * Additive-only seed for the WIM Officer role (ພະນັກງານ WIM / wim_officer).
 *
 * This ONLY upserts `wim_officer` + its test login. It does not touch other
 * roles, menu grants, or passwords, so it is safe to run against production.
 *
 * Role scope:
 *   VIEW/EXPORT: /iot-monitoring (ສູນຄວບຄຸມດ່ານຊັ່ງ WIM)
 *   everything else: hidden
 *
 * Run: npx tsx --env-file=.env scripts/seed-wim-role.ts
 */
import { Pool } from "pg";
import crypto from "node:crypto";

// Matches src/lib/auth.ts hashPassword (scrypt, "{salt}:{hash}")
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const WIM_ROUTE = "/iot-monitoring";
const WIM_EMAIL = "wim@mts.test";
const WIM_PASSWORD = "wim123";

type MenuEntry = {
  route: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
};

function entry(route: string): MenuEntry {
  const allowed = route === WIM_ROUTE;
  return {
    route,
    canView: allowed,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    canApprove: false,
    canExport: allowed,
  };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const pool = new Pool({ connectionString });
  const dbName = connectionString.replace(/.*\//, "").replace(/\?.*/, "");
  console.log(`\n🔌 Connected to ${dbName} (additive-only — only wim_officer is touched)\n`);

  try {
    // 1) Derive the full route universe from the admin role (has all routes).
    const { rows } = await pool.query(
      `SELECT menu_access FROM role_permissions WHERE role_name = 'admin' LIMIT 1`,
    );
    const adminMenu = (rows[0]?.menu_access ?? []) as Array<{ route: string }>;
    const routes = adminMenu.map((m) => m.route);
    if (!routes.includes(WIM_ROUTE)) routes.push(WIM_ROUTE);

    const menu = routes.map(entry);
    const nVisible = menu.filter((m) => m.canView).length;

    // 2) Upsert ONLY the WIM role.
    await pool.query(
      `INSERT INTO role_permissions
         (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
       VALUES ('wim_officer','ພະນັກງານ WIM','WIM Officer','[]'::jsonb,$1::jsonb,true)
       ON CONFLICT (role_name) DO UPDATE SET
         display_name_lao = EXCLUDED.display_name_lao,
         display_name_en  = EXCLUDED.display_name_en,
         menu_access      = EXCLUDED.menu_access,
         is_system        = true,
         updated_at       = NOW()`,
      [JSON.stringify(menu)],
    );
    console.log(
      `  ✅ role wim_officer (ພະນັກງານ WIM) — ${nVisible}/${menu.length} menus visible`,
    );

    // 3) Upsert ONLY the WIM test login.
    await pool.query(
      `INSERT INTO system_users
         (name, email, role, department, category, status, approval_status, password_hash, registered_at)
       VALUES ('ພະນັກງານ WIM',$1,'wim_officer','ສູນຄວບຄຸມດ່ານຊັ່ງ WIM','government','active','approved',$2,$3)
       ON CONFLICT (email) DO UPDATE SET
         role          = EXCLUDED.role,
         name          = EXCLUDED.name,
         department    = EXCLUDED.department,
         category      = 'government',
         status        = 'active',
         approval_status = 'approved',
         password_hash = EXCLUDED.password_hash,
         updated_at    = NOW()`,
      [WIM_EMAIL, hashPassword(WIM_PASSWORD), new Date().toISOString().slice(0, 10)],
    );
    console.log(`  👤 ${WIM_EMAIL}  pw=${WIM_PASSWORD}  role=wim_officer`);

    console.log("\n✨ Done. WIM Officer role seeded (additive-only).\n");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ seed failed:", err);
  process.exit(1);
});
