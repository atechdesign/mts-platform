/* eslint-disable no-console */
/**
 * reset-rbac.cjs
 *
 * 1) ล้าง users และ roles ทั้งหมด ยกเว้น admin@mts.com (role = super_admin)
 * 2) Seed roles ใหม่ตามหน้า /approval-workflow (ROLE_OPTIONS + roles ใน workflow steps)
 * 3) Seed user 1 บัญชี/role โดยใช้รหัสผ่าน demo123 (เก็บแบบ scrypt: salt:hash)
 *
 * NOTE: admin@mts.com จะถูกตั้งเป็น role 'super_admin' — frontend (moduleConfig.ts)
 * มี logic `if (roleKey === "super_admin") return true` ใน isModuleVisible /
 * isMenuItemVisible ดังนั้นเห็นทุกเมนูโดยอัตโนมัติ
 *
 * Run:  node scripts/reset-rbac.cjs
 *       DATABASE_URL=postgresql://postgres:1234@localhost:5432/mts_replit_db node scripts/reset-rbac.cjs
 */

const path = require("node:path");
const crypto = require("node:crypto");
const { Client } = require(
  path.join(__dirname, "..", "node_modules", ".pnpm", "pg@8.20.0", "node_modules", "pg"),
);

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://postgres:1234@localhost:5432/mts_replit_db";

const ADMIN_EMAIL = "admin@mts.com";
const ADMIN_ROLE_NAME = "super_admin";
const DEMO_PASSWORD = "demo123";

/* ─── ทุก route ในระบบ (ดึงจาก ALL_MENU_ITEMS ใน apps/web/src/lib/moduleConfig.ts) ── */
const ALL_MENU_ROUTES = [
  "/", "/government-revenue", "/company-management", "/concession-project",
  "/licenses", "/labor-management", "/company-wallet", "/digital-map",
  "/quota-management", "/mineral-sales-declaration", "/mineral-quality",
  "/mineral-market", "/drone-monitoring", "/machinery-tracking",
  "/heavy-machinery", "/stockyard", "/e-permit", "/transport-manifest",
  "/checkpoint-officer", "/export-tracking", "/iot-monitoring",
  "/iot-infrastructure", "/mineral-movement-check", "/cctv-center",
  "/staff-management", "/attendance-ot", "/kpi-dashboard", "/incentive-system",
  "/reports", "/gps-integration", "/weighbridge-integration",
  "/customs-integration", "/excel-import", "/internet-starlink",
  "/iot-devices", "/customs", "/tax-collection", "/export-duty",
  "/import-duty", "/pre-paid-tax", "/royalty-calculation", "/fees-services",
  "/concession-fee", "/fines-penalties", "/resource-calculation",
  "/fleet-management", "/field-maps", "/analytics", "/alarm",
  "/master-data", "/organization", "/module-management",
  "/approval-workflow", "/formula-management", "/user-settings",
  "/audit-log", "/system-settings",
];

/* ─── Roles ที่ต้องมีตามหน้า /approval-workflow ──────────────────────────── */
/* อิงจาก ROLE_OPTIONS + role ที่ปรากฏใน INITIAL workflow steps                */
const REQUIRED_ROLES = [
  { roleName: "technical_analyst", lao: "ວິຊາການຄິດໄລ່", en: "Technical Analyst" },
  { roleName: "section_head", lao: "ຫົວໜ້າພະແນກ", en: "Section Head" },
  { roleName: "deputy_director", lao: "ຮອງຫົວໜ້າກົມ", en: "Deputy Director" },
  { roleName: "director_general", lao: "ຫົວໜ້າກົມ", en: "Director General" },
  { roleName: "vice_minister", lao: "ຮອງລັດຖະມົນຕີ", en: "Vice Minister" },
  { roleName: "minister", lao: "ລັດຖະມົນຕີ", en: "Minister" },
  { roleName: "technician", lao: "ວິຊາການ", en: "Technician" },
  { roleName: "officer", lao: "ເຈົ້າໜ້າທີ", en: "Officer" },
  { roleName: "applicant", lao: "ຜູ້ຍື່ນຄຳຮ້ອງ", en: "Applicant" },
  { roleName: "import_export_head", lao: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ", en: "Import / Export Head" },
];

/* ─── menuAccess (subset ของ ALL_MENU_ROUTES สำหรับ role อื่น) ───────────── */
const ALL_ROUTES = [
  "/", "/approval-workflow", "/government-revenue", "/company-management",
  "/concession-project", "/licenses", "/digital-map", "/quota-management",
  "/mineral-sales-declaration", "/mineral-quality", "/mineral-market",
  "/resource-calculation", "/user-settings", "/system-settings",
];

const fullAccess = (route) => ({
  route, canView: true, canCreate: true, canEdit: true,
  canDelete: true, canApprove: true, canExport: true,
});
const viewOnly = (route) => ({
  route, canView: true, canCreate: false, canEdit: false,
  canDelete: false, canApprove: false, canExport: false,
});
const editAccess = (route) => ({
  route, canView: true, canCreate: true, canEdit: true,
  canDelete: false, canApprove: false, canExport: true,
});
const approveAccess = (route) => ({
  route, canView: true, canCreate: false, canEdit: true,
  canDelete: false, canApprove: true, canExport: true,
});

/* role -> menuAccess strategy */
function buildMenuAccess(roleName) {
  switch (roleName) {
    case "minister":
    case "vice_minister":
    case "director_general":
      return ALL_ROUTES.map(approveAccess);
    case "deputy_director":
    case "section_head":
      return ALL_ROUTES.map((r) =>
        ["/approval-workflow", "/quota-management", "/mineral-sales-declaration", "/resource-calculation"].includes(r)
          ? approveAccess(r)
          : editAccess(r),
      );
    case "technical_analyst":
    case "technician":
    case "officer":
    case "import_export_head":
      return ALL_ROUTES.map((r) =>
        ["/access-management", "/system-config"].includes(r) ? viewOnly(r) : editAccess(r),
      );
    case "applicant":
      return ["/", "/mineral-sales-declaration", "/quota-management", "/licenses"].map(viewOnly);
    case "super_admin":
      // ครอบคลุมทุก route ในระบบ — full access
      return ALL_MENU_ROUTES.map(fullAccess);
    default:
      return ALL_ROUTES.map(viewOnly);
  }
}

/* ─── Password hashing (เหมือน apps/api/src/routes/users.ts) ─────────────── */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/* ─── User payload ───────────────────────────────────────────────────────── */
function emailFor(roleName) {
  return `${roleName.replace(/_/g, ".")}@mts.com`;
}
function staffIdFor(idx) {
  return `MTS-${String(idx + 1).padStart(3, "0")}`;
}

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  console.log(`[reset-rbac] connected to ${DATABASE_URL.replace(/:[^:@/]+@/, ":***@")}`);

  try {
    /* ─── Show current state ───────────────────────────────────────────── */
    const beforeUsers = await client.query("SELECT id, email, role FROM system_users ORDER BY id");
    const beforeRoles = await client.query("SELECT id, role_name FROM role_permissions ORDER BY id");
    const beforeCfg = await client.query(
      "SELECT key, jsonb_array_length(COALESCE(data,'[]'::jsonb)) AS n FROM system_config WHERE key='role_permissions'",
    );
    console.log(`[before] users=${beforeUsers.rowCount} roles=${beforeRoles.rowCount} system_config.role_permissions.n=${beforeCfg.rows[0]?.n ?? 0}`);

    /* ─── Verify admin exists & ensure role=admin ──────────────────────── */
    const adminRow = beforeUsers.rows.find(
      (u) => String(u.email).toLowerCase() === ADMIN_EMAIL,
    );
    if (!adminRow) {
      throw new Error(
        `ไม่พบ user ${ADMIN_EMAIL} ในตาราง system_users — ยกเลิกเพื่อความปลอดภัย`,
      );
    }
    console.log(`[admin] kept: id=${adminRow.id} email=${adminRow.email} role=${adminRow.role}`);

    await client.query("BEGIN");

    /* ─── 1. ลบ users อื่นทั้งหมด (ทุกอย่างยกเว้น admin@mts.com) ──────── */
    const delUsers = await client.query(
      "DELETE FROM system_users WHERE LOWER(email) <> $1 RETURNING id",
      [ADMIN_EMAIL],
    );
    console.log(`[step 1] deleted ${delUsers.rowCount} users (kept ${ADMIN_EMAIL})`);

    /* ─── 2. ลบ roles อื่นทั้งหมดใน role_permissions table ─────────────── */
    const delRoles = await client.query(
      "DELETE FROM role_permissions WHERE role_name <> $1 RETURNING id",
      [ADMIN_ROLE_NAME],
    );
    console.log(`[step 2] deleted ${delRoles.rowCount} roles from role_permissions (kept role_name='${ADMIN_ROLE_NAME}')`);

    /* ─── 2b. force admin user → role='super_admin' ────────────────────── */
    /*    frontend bypass ทุก check ถ้า role === 'super_admin' (เห็นทุกเมนู)    */
    await client.query(
      "UPDATE system_users SET role=$2 WHERE LOWER(email)=$1",
      [ADMIN_EMAIL, ADMIN_ROLE_NAME],
    );

    /* ─── ensure super_admin role row exists with full menu_access ─────── */
    /*    NOTE: display_name_lao = 'Super Admin' (ไม่ใช่ภาษาลาว) เพราะ        */
    /*    frontend หลายจุดเช็ค auth.role === "Super Admin" ตรงๆ              */
    /*    เช่น MinistryOfFinanceDashboardSection.tsx บรรทัด 418              */
    await client.query(
      `INSERT INTO role_permissions (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
       VALUES ($1, 'Super Admin', 'Super Admin', '[]'::jsonb, $2::jsonb, true)
       ON CONFLICT (role_name) DO UPDATE
         SET display_name_lao = EXCLUDED.display_name_lao,
             display_name_en  = EXCLUDED.display_name_en,
             menu_access      = EXCLUDED.menu_access,
             is_system        = true,
             updated_at       = NOW()`,
      [ADMIN_ROLE_NAME, JSON.stringify(ALL_MENU_ROUTES.map(fullAccess))],
    );

    /* ─── 3. seed roles ────────────────────────────────────────────────── */
    for (const r of REQUIRED_ROLES) {
      const menuAccess = buildMenuAccess(r.roleName);
      await client.query(
        `INSERT INTO role_permissions (role_name, display_name_lao, display_name_en, module_access, menu_access, is_system)
         VALUES ($1, $2, $3, '[]'::jsonb, $4::jsonb, false)
         ON CONFLICT (role_name) DO UPDATE
           SET display_name_lao = EXCLUDED.display_name_lao,
               display_name_en  = EXCLUDED.display_name_en,
               menu_access      = EXCLUDED.menu_access,
               updated_at       = NOW()`,
        [r.roleName, r.lao, r.en, JSON.stringify(menuAccess)],
      );
    }
    console.log(`[step 3] seeded ${REQUIRED_ROLES.length} roles`);

    /* ─── 4. seed users (1 บัญชี/role, password=demo123) ──────────────── */
    let created = 0;
    for (let i = 0; i < REQUIRED_ROLES.length; i++) {
      const r = REQUIRED_ROLES[i];
      const email = emailFor(r.roleName);
      if (email.toLowerCase() === ADMIN_EMAIL) continue;
      const passwordHash = hashPassword(DEMO_PASSWORD);
      await client.query(
        `INSERT INTO system_users
           (staff_id, name, email, role, department, phone, status, category,
            approval_status, registered_at, password_hash, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,'active','government','approved',
                 to_char(NOW(),'YYYY-MM-DD'), $7, NOW(), NOW())
         ON CONFLICT (email) DO UPDATE
           SET role          = EXCLUDED.role,
               name          = EXCLUDED.name,
               password_hash = EXCLUDED.password_hash,
               status        = 'active',
               updated_at    = NOW()`,
        [
          staffIdFor(i),
          `${r.en} (Demo)`,
          email,
          r.roleName,
          "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
          "020-0000-0000",
          passwordHash,
        ],
      );
      created++;
    }
    console.log(`[step 4] seeded ${created} demo users`);

    /* ─── refresh admin password to demo123 ────────────────────────────── */
    await client.query(
      `UPDATE system_users SET password_hash=$2, updated_at=NOW() WHERE LOWER(email)=$1`,
      [ADMIN_EMAIL, hashPassword(DEMO_PASSWORD)],
    );
    console.log(`[admin] password reset to '${DEMO_PASSWORD}'`);

    /* ─── 5. ตั้งค่า system_config['role_permissions'] ให้ตรงกับ table ─── */
    /*    frontend (moduleConfig.ts) จะ MERGE ข้อมูลจากทั้ง table + system_config */
    /*    ถ้าไม่ sync ให้ตรงกัน role เก่า (admin/manager/officer/...) จะค้าง       */
    const finalRolesRes = await client.query(
      `SELECT role_name        AS "roleName",
              display_name_lao AS "displayNameLao",
              display_name_en  AS "displayNameEn",
              module_access    AS "moduleAccess",
              menu_access      AS "menuAccess",
              is_system        AS "isSystem"
       FROM role_permissions
       ORDER BY id`,
    );
    await client.query(
      `INSERT INTO system_config (key, data, updated_at)
       VALUES ('role_permissions', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE
         SET data = EXCLUDED.data,
             updated_at = NOW()`,
      [JSON.stringify(finalRolesRes.rows)],
    );
    console.log(`[step 5] synced system_config['role_permissions'] (${finalRolesRes.rowCount} roles)`);

    /* ─── 6. ลบ system_config blobs อื่นที่อาจ cache role/user เก่า ────── */
    const cleanupKeys = [
      "user_settings",
      "users_cache",
      "system_users_cache",
      "access_management",
    ];
    for (const k of cleanupKeys) {
      await client.query("DELETE FROM system_config WHERE key=$1", [k]);
    }
    console.log(`[step 6] cleaned ${cleanupKeys.length} stale config blobs`);

    /* ─── 7. force-enable ทุก module ใน system_config['module_config'] ── */
    /*    isModuleVisible() ใน moduleConfig.ts บรรทัด 738-741:                */
    /*       if (mod && !mod.enabled) return false                            */
    /*    ← block ก่อน super_admin check ดังนั้น ถ้า internal_admin disabled  */
    /*    super admin ก็ยังเห็นเมนู /master-data, /user-settings ฯลฯ ไม่ได้    */
    const MODULE_IDS = [
      "dashboard", "company_concession", "quota_permit", "production",
      "revenue", "logistics", "internal_admin", "analytics",
      "data_integration", "rev_tax", "rev_royalty", "rev_resource",
      "rev_fees", "rev_concession_fee", "rev_fines",
    ];
    const ALL_ROLE_IDS = [
      "super_admin", "admin", "manager", "officer", "viewer",
      "asset_director", "tax_director", "geology_director",
      "company_user", "gov",
      ...REQUIRED_ROLES.map((r) => r.roleName),
    ];
    const moduleConfig = MODULE_IDS.map((id) => ({
      id,
      enabled: true,
      roles: ALL_ROLE_IDS.map((roleId) => ({ roleId, enabled: true })),
    }));
    await client.query(
      `INSERT INTO system_config (key, data, updated_at)
       VALUES ('module_config', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE
         SET data = EXCLUDED.data,
             updated_at = NOW()`,
      [JSON.stringify(moduleConfig)],
    );
    console.log(`[step 7] enabled all ${MODULE_IDS.length} modules for ${ALL_ROLE_IDS.length} roles`);

    /* ─── 8. force-enable ทุก menu item ใน system_config['menu_config'] ── */
    const ALL_MENU_ROUTES_FULL = ALL_MENU_ROUTES; // alias for clarity
    const menuConfig = ALL_MENU_ROUTES_FULL.map((route) => ({
      route,
      enabled: true,
      roles: ALL_ROLE_IDS.map((roleId) => ({ roleId, enabled: true })),
    }));
    await client.query(
      `INSERT INTO system_config (key, data, updated_at)
       VALUES ('menu_config', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE
         SET data = EXCLUDED.data,
             updated_at = NOW()`,
      [JSON.stringify(menuConfig)],
    );
    console.log(`[step 8] enabled all ${ALL_MENU_ROUTES_FULL.length} menu items`);

    await client.query("COMMIT");

    /* ─── Show final state ─────────────────────────────────────────────── */
    const afterUsers = await client.query(
      "SELECT email, role FROM system_users ORDER BY id",
    );
    const afterRoles = await client.query(
      "SELECT role_name, display_name_lao FROM role_permissions ORDER BY id",
    );
    const afterCfg = await client.query(
      "SELECT jsonb_array_length(COALESCE(data,'[]'::jsonb)) AS n FROM system_config WHERE key='role_permissions'",
    );
    console.log("\n[after] users:");
    afterUsers.rows.forEach((u) => console.log(`  • ${u.email}  →  role=${u.role}`));
    console.log("\n[after] roles (table):");
    afterRoles.rows.forEach((r) => console.log(`  • ${r.role_name}  (${r.display_name_lao})`));
    console.log(`\n[after] system_config.role_permissions blob has ${afterCfg.rows[0]?.n ?? 0} roles`);
    console.log(`\n⚠  Browser cache: ใน DevTools Console ของแต่ละผู้ใช้ ให้รัน:`);
    console.log(`     localStorage.clear(); location.reload();`);
    console.log(`   เพื่อล้าง role_permissions / module_config / menu_config cache เก่า`);

    console.log(`\n✓ done. login any user with password = '${DEMO_PASSWORD}'`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => { });
    console.error("[reset-rbac] FAILED:", err.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => { });
  }
}

main();
