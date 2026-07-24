/**
 * Seed ministry department roles + their menu-visibility matrix, derived from
 * the product permission spreadsheet (modules × department, "Full/Own/No view").
 *
 * Scope of this seed (agreed with product):
 *   - Controls SIDEBAR MENU VISIBILITY only (canView). "Own view" and "Full
 *     view" in the spec both collapse to "menu visible" — per-module data
 *     scoping (own-records-only) is NOT enforced yet.
 *   - Action flags for visible routes use a sensible default (view/create/edit/
 *     export on, delete/approve off) — tune per role in the AccessManagement UI.
 *
 * Roles (canonical ids; government-scoped in code, approver status varies):
 *   admin            → ກົມໄອທີ (IT)        — sees everything (full grant)
 *   tax_director     → ກົມສ່ວຍສາອາກອນ (Tax)
 *   asset_director   → ກົມຄຸ້ມຄອງຊັບສິນ (State Assets)
 *   customs_director → ກົມພາສີ (Customs)
 *   geology_director → ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່ (Geology & Mines)
 *   minister         → ລັດຖະມົນຕີກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ (Annual cert signer)
 *   transport_director → ກົມຂົນສົ່ງ (Transport Authority) — logistics-only, system-wide
 *   wim_officer     → ພະນັກງານ WIM — WIM control center only
 *
 * Idempotent: re-running upserts roles + users and re-migrates Tax users.
 *
 * Run:  npx tsx --env-file=.env scripts/seed-department-roles.ts
 */
import { Pool } from "pg";
import crypto from "node:crypto";
import {
  buildDummySignatureDataUrl,
  buildDummyStampDataUrl,
} from "../src/lib/dummy-esignature-assets";

// Matches src/lib/auth.ts hashPassword (scrypt, "{salt}:{hash}")
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

// The full route universe from mts-admin-v3 src/lib/moduleConfig.ts ALL_MENU_ITEMS.
// Any route NOT granted canView:true is hidden (the engine is fail-closed).
const ALL_ROUTES = [
  "/",
  "/ai-knowledge",
  "/alarm",
  "/analytics",
  "/approval-management",
  "/approval-workflow",
  "/audit-log",
  "/cctv-center",
  "/checkpoint-officer",
  "/cms-integration",
  "/company-management",
  "/company-wallet",
  "/concession-fee",
  "/concession-project",
  "/customs",
  "/customs-integration",
  "/drone-monitoring",
  "/e-permit",
  "/fees-services",
  "/field-maps",
  "/fines-penalties",
  "/fleet-management",
  "/formula-management",
  "/government-revenue",
  "/gps-integration",
  "/heavy-machinery",
  "/incident-reports",
  "/internet-starlink",
  "/iot-devices",
  "/iot-monitoring",
  "/labor-management",
  "/licenses",
  "/lifmis-integration",
  "/machinery-tracking",
  "/master-data",
  "/mineral-ledger",
  "/mineral-market",
  "/mineral-quality",
  "/module-management",
  "/operations-report",
  "/org-chart",
  "/organization",
  "/portal/dashboard",
  "/portal/payments",
  "/portal/projects",
  "/portal/requests",
  "/quick-login-management",
  "/annual-plan-certificate-register",
  "/quota-management",
  "/reports",
  "/resource-calculation",
  "/royalty-calculation",
  "/sales-declaration",
  "/staff-management",
  "/stockyard",
  "/system-flow",
  "/system-settings",
  "/tasks",
  "/tax-collection",
  "/tax-declaration",
  "/transport-manifest",
  "/user-settings",
  "/weighbridge-integration",
  // Newly registered in moduleConfig ALL_MENU_ITEMS — gated IT-only here
  // (admin gets all routes; the 4 depts get canView:false → hidden).
  "/production-monitoring",
  "/website-management",
];

// Routes visible to ALL 5 departments (spec rows 1-23, 44, 46 — Full/Own → visible).
const COMMON_VISIBLE = [
  "/",
  "/customs",
  "/tax-collection",
  "/royalty-calculation",
  "/fees-services",
  "/concession-fee",
  "/fines-penalties",
  "/company-management",
  "/concession-project",
  "/field-maps",
  "/quota-management",
  "/approval-management",
  "/operations-report",
  "/reports",
  "/sales-declaration",
  "/alarm",
];

// Differentiated routes per department (spec rows 24-27). admin (IT) gets all.
const DEPT_EXTRA: Record<string, string[]> = {
  tax_director: ["/resource-calculation"],
  asset_director: ["/e-permit", "/transport-manifest"],
  customs_director: [
    "/resource-calculation",
    "/e-permit",
    "/tax-declaration",
    "/transport-manifest",
  ],
  geology_director: ["/tax-declaration"],
};

const DISPLAY: Record<string, [string, string]> = {
  admin: ["ກົມໄອທີ", "IT Department"],
  tax_director: ["ກົມສ່ວຍສາອາກອນ", "Tax Department"],
  asset_director: ["ກົມຄຸ້ມຄອງຊັບສິນ", "State Assets Department"],
  customs_director: ["ກົມພາສີ", "Customs Department"],
  geology_director: ["ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່", "Geology and Mines Department"],
  transport_director: ["ກົມຂົນສົ່ງ", "Transport Authority"],
  wim_officer: ["ພະນັກງານ WIM", "WIM Officer"],
  minister: [
    "ລັດຖະມົນຕີກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ",
    "Minister of Industry and Commerce",
  ],
};

// Transport Authority (ກົມຂົນສົ່ງ) route split — it does NOT inherit COMMON_VISIBLE.
// FULL  = manage + approve the core transport workflows.
// VIEW  = read-only on the upstream movement-permit / transport-tax pages + the
//         dashboard landing. Everything else stays hidden (transport-scoped).
const TRANSPORT_FULL = [
  "/transport-manifest",
  "/checkpoint-officer",
  "/iot-monitoring",
  "/fleet-management",
];
const TRANSPORT_VIEW = ["/", "/e-permit", "/tax-declaration"];
const WIM_ONLY = ["/iot-monitoring"];
const MINISTER_VISIBLE = [
  "/",
  "/annual-plan-certificate-register",
];

const PERMISSION_KEYS_BY_ROLE: Record<string, string[]> = {
  admin: ["annual_plan.minister_register.read"],
  geology_director: ["annual_plan.review", "quality_inspection.review"],
  minister: ["annual_plan.minister_register.read"],
};

type MenuEntry = {
  route: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
};

function entry(route: string, view: boolean, full: boolean): MenuEntry {
  if (!view) {
    return {
      route,
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canApprove: false,
      canExport: false,
    };
  }
  if (full) {
    return {
      route,
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canApprove: true,
      canExport: true,
    };
  }
  // Visible dept route: usable but conservative (no delete/approve by default).
  return {
    route,
    canView: true,
    canCreate: true,
    canEdit: true,
    canDelete: false,
    canApprove: false,
    canExport: true,
  };
}

function buildMenuAccess(roleName: string): MenuEntry[] {
  if (roleName === "admin") {
    return ALL_ROUTES.map((r) => entry(r, true, true));
  }
  if (roleName === "transport_director") {
    const full = new Set(TRANSPORT_FULL);
    const view = new Set(TRANSPORT_VIEW);
    return ALL_ROUTES.map((r) =>
      full.has(r) ? entry(r, true, true) : entry(r, view.has(r), false),
    );
  }
  if (roleName === "wim_officer") {
    const allowed = new Set(WIM_ONLY);
    return ALL_ROUTES.map((r) => entry(r, allowed.has(r), false));
  }
  if (roleName === "minister") {
    const allowed = new Set(MINISTER_VISIBLE);
    return ALL_ROUTES.map((r) => entry(r, allowed.has(r), false));
  }
  const allowed = new Set([...COMMON_VISIBLE, ...(DEPT_EXTRA[roleName] ?? [])]);
  return ALL_ROUTES.map((r) => entry(r, allowed.has(r), false));
}

// One clean test login per department. Flow 01 official actors use 12345678.
const USERS = [
  { email: "it@mts.test", name: "ກົມໄອທີ", role: "admin", pw: "itdept123" },
  { email: "tax@mts.test", name: "ກົມສ່ວຍສາອາກອນ", role: "tax_director", pw: "tax123" },
  { email: "asset@mts.test", name: "ກົມຄຸ້ມຄອງຊັບສິນ", role: "asset_director", pw: "asset123" },
  { email: "customs@mts.test", name: "ກົມພາສີ", role: "customs_director", pw: "customs123" },
  {
    email: "mining@mts.test",
    name: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
    role: "geology_director",
    pw: "12345678",
  },
  {
    email: "minister@mts.com",
    name: "ລັດຖະມົນຕີກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ",
    role: "minister",
    pw: "12345678",
  },
  { email: "transport-director@mts.test", name: "ກົມຂົນສົ່ງ", role: "transport_director", pw: "transport123" },
  { email: "wim@mts.test", name: "ພະນັກງານ WIM", role: "wim_officer", pw: "wim123" },
];

const CUSTOM_TAX_ROLE = "custom_ກົມສ່ວຍສາອາກອນ_mogu3vxn";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL not set");
  const pool = new Pool({ connectionString });
  const dbName = connectionString.replace(/.*\//, "").replace(/\?.*/, "");
  console.log(`\n🔌 Connected to ${dbName}\n`);

  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    await pool.query(`
      ALTER TABLE system_users
        ADD COLUMN IF NOT EXISTS signature_image text,
        ADD COLUMN IF NOT EXISTS signature_kind text,
        ADD COLUMN IF NOT EXISTS stamp_image text,
        ADD COLUMN IF NOT EXISTS permission_keys jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS document_signing_authorities (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        scope text NOT NULL,
        signer_user_id integer NOT NULL,
        valid_from timestamptz NOT NULL,
        valid_to timestamptz,
        active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        created_by text,
        updated_by text
      );
      CREATE INDEX IF NOT EXISTS idx_dsa_scope
        ON document_signing_authorities (scope, active);
    `);

    // 1) Upsert the ministry department role_permissions rows.
    for (const roleName of [
      "admin",
      "tax_director",
      "asset_director",
      "customs_director",
      "geology_director",
      "minister",
      "transport_director",
      "wim_officer",
    ]) {
      const [lao, en] = DISPLAY[roleName];
      const menu = buildMenuAccess(roleName);
      const permissionKeys = PERMISSION_KEYS_BY_ROLE[roleName] ?? [];
      const nVisible = menu.filter((m) => m.canView).length;
      await pool.query(
        `INSERT INTO role_permissions
           (role_name, display_name_lao, display_name_en, module_access, menu_access, permission_keys, is_system)
         VALUES ($1,$2,$3,'[]'::jsonb,$4::jsonb,$5::jsonb,$6)
         ON CONFLICT (role_name) DO UPDATE SET
           display_name_lao = EXCLUDED.display_name_lao,
           display_name_en  = EXCLUDED.display_name_en,
           menu_access      = EXCLUDED.menu_access,
           permission_keys  = COALESCE(
             (
               SELECT jsonb_agg(DISTINCT k)
                 FROM jsonb_array_elements_text(
                   COALESCE(role_permissions.permission_keys, '[]'::jsonb) ||
                   COALESCE(EXCLUDED.permission_keys, '[]'::jsonb)
                 ) AS k
             ),
             '[]'::jsonb
           ),
           updated_at       = NOW()`,
        [roleName, lao, en, JSON.stringify(menu), JSON.stringify(permissionKeys), roleName === "admin"],
      );
      console.log(`  ✅ role ${roleName.padEnd(17)} (${lao}) — ${nVisible}/${menu.length} menus visible`);
    }

    // 2) Migrate the existing Tax-dept users off the experimental custom role.
    const migrated = await pool.query(
      `UPDATE system_users SET role = 'tax_director', updated_at = NOW()
        WHERE role = $1 RETURNING email`,
      [CUSTOM_TAX_ROLE],
    );
    if (migrated.rowCount) {
      console.log(
        `\n  🔄 migrated ${migrated.rowCount} Tax users → tax_director: ${migrated.rows
          .map((r) => r.email)
          .join(", ")}`,
      );
    } else {
      console.log(`\n  ℹ️  no users on ${CUSTOM_TAX_ROLE} (already migrated)`);
    }

    // 3) Retire the now-empty custom role.
    const del = await pool.query(`DELETE FROM role_permissions WHERE role_name = $1`, [
      CUSTOM_TAX_ROLE,
    ]);
    if (del.rowCount) console.log(`  🗑️  removed stale role ${CUSTOM_TAX_ROLE}`);

    // 4) Upsert one test login per department.
    console.log("");
    for (const u of USERS) {
      const signature =
        u.role === "minister"
          ? buildDummySignatureDataUrl({
              id: u.email,
              name: u.name,
              email: u.email,
              role: u.role,
            })
          : null;
      const stamp =
        u.role === "minister"
          ? buildDummyStampDataUrl({ id: u.email, role: u.role })
          : null;
      await pool.query(
        `INSERT INTO system_users
           (name, email, role, department, category, status, approval_status,
            password_hash, registered_at, signature_image, signature_kind, stamp_image)
         VALUES ($1,$2,$3,$4,'government','active','approved',$5,$6,$7,$8,$9)
         ON CONFLICT (email) DO UPDATE SET
           role           = EXCLUDED.role,
           name           = EXCLUDED.name,
           department     = EXCLUDED.department,
           category       = 'government',
           status         = 'active',
           approval_status = 'approved',
           password_hash  = EXCLUDED.password_hash,
           signature_image = COALESCE(NULLIF(system_users.signature_image, ''), EXCLUDED.signature_image),
           signature_kind  = COALESCE(NULLIF(system_users.signature_kind, ''), EXCLUDED.signature_kind),
           stamp_image     = COALESCE(NULLIF(system_users.stamp_image, ''), EXCLUDED.stamp_image),
           updated_at     = NOW()`,
        [
          u.name,
          u.email,
          u.role,
          u.name,
          hashPassword(u.pw),
          new Date().toISOString().slice(0, 10),
          signature,
          signature ? "dummy" : null,
          stamp,
        ],
      );
      console.log(`  👤 ${u.email.padEnd(18)} pw=${u.pw.padEnd(10)} role=${u.role}`);
    }

    const signer = await pool.query<{ id: number }>(
      `SELECT id
         FROM system_users
        WHERE LOWER(email) = 'minister@mts.com'
          AND role = 'minister'
        LIMIT 1`,
    );
    const ministerId = signer.rows[0]?.id;
    if (!ministerId) throw new Error("minister@mts.com was not created");

    await pool.query(
      `UPDATE document_signing_authorities AS authority
          SET active = false,
              updated_at = now(),
              updated_by = 'seed-department-roles'
         FROM system_users AS signer
        WHERE authority.scope = 'annual_plan_certificate'
          AND authority.active = true
          AND signer.id = authority.signer_user_id
          AND signer.role <> 'minister'`,
    );
    await pool.query(
      `INSERT INTO document_signing_authorities
         (scope, signer_user_id, valid_from, valid_to, active, created_by, updated_by)
       SELECT 'annual_plan_certificate',
              $1,
              now() - interval '1 day',
              NULL,
              true,
              'seed-department-roles',
              'seed-department-roles'
        WHERE NOT EXISTS (
          SELECT 1
            FROM document_signing_authorities
           WHERE scope = 'annual_plan_certificate'
             AND active = true
        )`,
      [ministerId],
    );
    console.log("  🖊️  annual_plan_certificate signer = minister@mts.com");

    console.log("\n✨ Done. Department roles + logins seeded.\n");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ seed failed:", err);
  process.exit(1);
});
