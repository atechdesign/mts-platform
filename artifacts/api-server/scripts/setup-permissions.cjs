/**
 * setup-permissions.cjs
 * 
 * Sets up sensible role-based permissions for MTS Mineral Tracking System.
 * Run: node scripts/setup-permissions.cjs
 */
const path = require("path");
const { Pool } = require(path.join(__dirname, "../node_modules/.pnpm/pg@8.20.0/node_modules/pg"));

const DATABASE_URL = process.env.DATABASE_URL || "postgresql://postgres:1234@localhost:5432/mts_replit_db";
const pool = new Pool({ connectionString: DATABASE_URL });

// ── All 57 routes ──────────────────────────────────────────────────
const ALL_ROUTES = [
  "/", "/alarm", "/analytics", "/approval-workflow", "/attendance-ot",
  "/audit-log", "/cctv-center", "/checkpoint-officer", "/company-management",
  "/company-wallet", "/concession-fee", "/concession-project", "/customs",
  "/customs-integration", "/digital-map", "/drone-monitoring", "/e-permit",
  "/excel-import", "/export-duty", "/export-tracking", "/fees-services",
  "/field-maps", "/fines-penalties", "/fleet-management", "/formula-management",
  "/government-revenue", "/gps-integration", "/heavy-machinery", "/import-duty",
  "/incentive-system", "/internet-starlink", "/iot-devices", "/iot-infrastructure",
  "/iot-monitoring", "/kpi-dashboard", "/labor-management", "/licenses",
  "/machinery-tracking", "/master-data", "/mineral-market", "/mineral-movement-check",
  "/mineral-quality", "/mineral-sales-declaration", "/module-management",
  "/organization", "/pre-paid-tax", "/quota-management", "/reports",
  "/resource-calculation", "/royalty-calculation", "/staff-management",
  "/stockyard", "/system-settings", "/tax-collection", "/transport-manifest",
  "/user-settings", "/weighbridge-integration",
];

// ── Route Groups ───────────────────────────────────────────────────
const GROUPS = {
  // Dashboard & Overview
  overview: ["/"],
  
  // Company & Concession Management
  company: ["/company-management", "/company-wallet", "/concession-project",
    "/licenses", "/fleet-management", "/labor-management", "/heavy-machinery"],
  
  // Quota & Permits
  quota_permit: ["/quota-management", "/e-permit", "/mineral-sales-declaration"],
  
  // Production & Mining
  production: ["/resource-calculation", "/mineral-quality", "/stockyard",
    "/mineral-market"],
  
  // Revenue & Tax (State Revenue)
  revenue: ["/government-revenue", "/tax-collection", "/royalty-calculation",
    "/customs", "/export-duty", "/import-duty", "/fees-services",
    "/concession-fee", "/fines-penalties", "/pre-paid-tax"],
  
  // Logistics & Transport
  logistics: ["/export-tracking", "/transport-manifest", "/mineral-movement-check",
    "/checkpoint-officer", "/machinery-tracking"],
  
  // Monitoring & IoT
  monitoring: ["/iot-monitoring", "/iot-devices", "/iot-infrastructure",
    "/cctv-center", "/drone-monitoring", "/field-maps", "/digital-map"],
  
  // Data Integration
  data_integration: ["/gps-integration", "/weighbridge-integration",
    "/customs-integration", "/excel-import", "/internet-starlink"],
  
  // Analytics & Reports
  analytics: ["/analytics", "/reports", "/alarm", "/kpi-dashboard"],
  
  // Internal Admin / HR
  internal_hr: ["/attendance-ot", "/incentive-system", "/staff-management"],
  
  // System Administration (super_admin / admin only)
  sysadmin: ["/master-data", "/organization", "/module-management",
    "/approval-workflow", "/formula-management", "/user-settings",
    "/audit-log", "/system-settings"],
};

// Flatten groups for easy lookup
function routesFromGroups(...groupNames) {
  const routes = new Set();
  for (const g of groupNames) {
    if (GROUPS[g]) GROUPS[g].forEach(r => routes.add(r));
  }
  return routes;
}

// ── Permission builder ─────────────────────────────────────────────
function fullAccess(route) {
  return { route, canView: true, canCreate: true, canEdit: true, canDelete: true, canExport: true, canApprove: true };
}
function editAccess(route) {
  return { route, canView: true, canCreate: true, canEdit: true, canDelete: false, canExport: true, canApprove: false };
}
function viewExport(route) {
  return { route, canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: true, canApprove: false };
}
function viewOnly(route) {
  return { route, canView: true, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false };
}
function noAccess(route) {
  return { route, canView: false, canCreate: false, canEdit: false, canDelete: false, canExport: false, canApprove: false };
}

function buildMenuAccess(allowedRoutes, level = "view") {
  const levelFn = level === "full" ? fullAccess
    : level === "edit" ? editAccess
    : level === "viewExport" ? viewExport
    : viewOnly;
  
  return ALL_ROUTES.map(route => {
    if (allowedRoutes.has(route)) return levelFn(route);
    return noAccess(route);
  });
}

function buildMixed(config) {
  // config: { full: Set, edit: Set, viewExport: Set, view: Set }
  return ALL_ROUTES.map(route => {
    if (config.full && config.full.has(route)) return fullAccess(route);
    if (config.edit && config.edit.has(route)) return editAccess(route);
    if (config.viewExport && config.viewExport.has(route)) return viewExport(route);
    if (config.view && config.view.has(route)) return viewOnly(route);
    return noAccess(route);
  });
}

// ── Role Permission Definitions ────────────────────────────────────

const allRoutes = new Set(ALL_ROUTES);

const ROLE_PERMISSIONS = {
  // ═══ SUPER ADMIN: Everything, full access ═══
  super_admin: {
    displayNameLao: "Super Admin",
    displayNameEn: "Super Admin",
    menuAccess: buildMenuAccess(allRoutes, "full"),
  },

  // ═══ ADMIN: Everything except system-settings ═══
  admin: {
    displayNameLao: "Admin ຜູ້ບໍລິຫານ",
    displayNameEn: "Admin",
    menuAccess: buildMixed({
      full: new Set([...allRoutes].filter(r => r !== "/system-settings")),
      view: new Set(["/system-settings"]),
    }),
  },

  // ═══ MINISTER (ລັດຖະມົນຕີ): High-level oversight, approve everything ═══
  minister: {
    displayNameLao: "ລັດຖະມົນຕີ",
    displayNameEn: "Minister",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "revenue"),
      viewExport: routesFromGroups("company", "quota_permit", "production", "logistics",
        "analytics", "monitoring"),
      view: routesFromGroups("data_integration", "internal_hr"),
    }),
  },

  // ═══ VICE MINISTER (ຮອງລັດຖະມົນຕີ): Similar to minister, slightly less ═══
  vice_minister: {
    displayNameLao: "ຮອງລັດຖະມົນຕີ",
    displayNameEn: "Vice Minister",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "revenue"),
      viewExport: routesFromGroups("company", "quota_permit", "production", "logistics",
        "analytics", "monitoring"),
      view: routesFromGroups("data_integration"),
    }),
  },

  // ═══ DIRECTOR GENERAL (ຫົວໜ້າກົມ): Department head, full on operations ═══
  director_general: {
    displayNameLao: "ຫົວໜ້າກົມ",
    displayNameEn: "Director General",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "company", "quota_permit", "production",
        "revenue", "logistics"),
      edit: routesFromGroups("analytics", "monitoring"),
      viewExport: routesFromGroups("data_integration", "internal_hr"),
      view: new Set(["/organization", "/approval-workflow", "/staff-management"]),
    }),
  },

  // ═══ DEPUTY DIRECTOR (ຮອງຫົວໜ້າກົມ): Same as DG but no delete ═══
  deputy_director: {
    displayNameLao: "ຮອງຫົວໜ້າກົມ",
    displayNameEn: "Deputy Director",
    menuAccess: buildMixed({
      edit: routesFromGroups("overview", "company", "quota_permit", "production",
        "revenue", "logistics"),
      viewExport: routesFromGroups("analytics", "monitoring", "data_integration"),
      view: routesFromGroups("internal_hr"),
    }),
  },

  // ═══ SECTION HEAD (ຫົວໜ້າພະແນກ): Section-level management ═══
  section_head: {
    displayNameLao: "ຫົວໜ້າພະແນກ",
    displayNameEn: "Section Head",
    menuAccess: buildMixed({
      edit: routesFromGroups("overview", "company", "quota_permit", "production",
        "logistics"),
      viewExport: routesFromGroups("revenue", "analytics", "monitoring"),
      view: routesFromGroups("data_integration"),
    }),
  },

  // ═══ TECHNICAL ANALYST (ວິຊາການຄິດໄລ່): Calculation & analysis specialist ═══
  technical_analyst: {
    displayNameLao: "ວິຊາການຄິດໄລ່",
    displayNameEn: "Technical Analyst",
    menuAccess: buildMixed({
      full: new Set(["/resource-calculation", "/mineral-quality", "/formula-management"]),
      edit: routesFromGroups("overview", "production", "quota_permit"),
      viewExport: routesFromGroups("company", "revenue", "logistics", "analytics"),
      view: routesFromGroups("monitoring"),
    }),
  },

  // ═══ IMPORT/EXPORT HEAD (ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ): Trade operations ═══
  import_export_head: {
    displayNameLao: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
    displayNameEn: "Import/Export Head",
    menuAccess: buildMixed({
      full: routesFromGroups("logistics"),
      edit: new Set(["/e-permit", "/customs", "/export-duty", "/import-duty",
        "/quota-management"]),
      viewExport: routesFromGroups("overview", "company", "production", "revenue"),
      view: routesFromGroups("analytics"),
    }),
  },

  // ═══ ASSET DIRECTOR (ຫົວໜ້າກົມຊັບສິນ): Asset & concession focus ═══
  asset_director: {
    displayNameLao: "ຫົວໜ້າກົມຊັບສິນ",
    displayNameEn: "Asset Director",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "company"),
      edit: routesFromGroups("quota_permit", "production", "logistics"),
      viewExport: routesFromGroups("revenue", "analytics", "monitoring"),
    }),
  },

  // ═══ TAX DIRECTOR (ກົมສ່ວຍສາອາກອນ): Tax & revenue focus ═══
  tax_director: {
    displayNameLao: "ກົມສ່ວຍສາອາກອນ",
    displayNameEn: "Tax Director",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "revenue"),
      edit: new Set(["/resource-calculation"]),
      viewExport: routesFromGroups("company", "quota_permit", "production",
        "logistics", "analytics"),
      view: routesFromGroups("data_integration"),
    }),
  },

  // ═══ GEOLOGY DIRECTOR (ຫົວໜ້າກົມທໍລະນີສາດ): Geology & mining focus ═══
  geology_director: {
    displayNameLao: "ຫົວໜ້າກົມທໍລະນີສາດ",
    displayNameEn: "Geology Director",
    menuAccess: buildMixed({
      full: routesFromGroups("overview", "production"),
      edit: routesFromGroups("company", "quota_permit"),
      viewExport: routesFromGroups("logistics", "monitoring", "analytics"),
      view: routesFromGroups("data_integration"),
    }),
  },

  // ═══ MANAGER (ผู้จัดการ): Broad operational access ═══
  manager: {
    displayNameLao: "Manager ຜູ້ຈັດການ",
    displayNameEn: "Manager",
    menuAccess: buildMixed({
      edit: routesFromGroups("overview", "company", "quota_permit", "production",
        "logistics"),
      viewExport: routesFromGroups("revenue", "analytics", "monitoring"),
      view: routesFromGroups("data_integration"),
    }),
  },

  // ═══ OFFICER (ເຈົ້າໜ້າທີ): Day-to-day operations ═══
  officer: {
    displayNameLao: "ເຈົ້າໜ້າທີ",
    displayNameEn: "Officer",
    menuAccess: buildMixed({
      edit: routesFromGroups("overview", "company", "quota_permit", "production"),
      viewExport: routesFromGroups("logistics", "monitoring"),
      view: routesFromGroups("revenue", "analytics"),
    }),
  },

  // ═══ TECHNICIAN (ວິຊາການ): Technical field work ═══
  technician: {
    displayNameLao: "ວິຊາການ",
    displayNameEn: "Technician",
    menuAccess: buildMixed({
      edit: new Set(["/", "/resource-calculation", "/mineral-quality",
        "/mineral-market", "/stockyard"]),
      viewExport: routesFromGroups("company", "quota_permit", "logistics",
        "monitoring"),
      view: routesFromGroups("revenue"),
    }),
  },

  // ═══ APPLICANT (ຜູ້ຍື່ນຄຳຮ້ອງ): Limited to application-related ═══
  applicant: {
    displayNameLao: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    displayNameEn: "Applicant",
    menuAccess: buildMixed({
      edit: new Set(["/", "/e-permit", "/resource-calculation"]),
      view: new Set(["/company-management", "/concession-project", "/licenses",
        "/quota-management", "/royalty-calculation", "/fees-services"]),
    }),
  },

  // ═══ COMPANY USER (ຜູ້ໃຊ້ຂອງບໍລິສັດ): Company portal access ═══
  company_user: {
    displayNameLao: "ຜູ້ໃຊ້ຂອງບໍລິສັດ",
    displayNameEn: "Company User",
    menuAccess: buildMixed({
      edit: new Set(["/", "/resource-calculation", "/e-permit",
        "/mineral-sales-declaration"]),
      viewExport: new Set(["/company-management", "/concession-project",
        "/licenses", "/quota-management", "/fleet-management",
        "/labor-management", "/heavy-machinery", "/mineral-quality"]),
      view: new Set(["/royalty-calculation", "/fees-services", "/concession-fee",
        "/export-tracking", "/transport-manifest"]),
    }),
  },

  // ═══ GOV (ລັດຖະບານ): Government oversight (read-heavy) ═══
  gov: {
    displayNameLao: "ລັດຖະບານ",
    displayNameEn: "Government",
    menuAccess: buildMixed({
      viewExport: routesFromGroups("overview", "company", "quota_permit",
        "revenue", "logistics", "analytics"),
      view: routesFromGroups("production", "monitoring"),
    }),
  },

  // ═══ VIEWER (ผู้ดู): Read-only everything visible ═══
  viewer: {
    displayNameLao: "Viewer ຜູ້ເບິ່ງ",
    displayNameEn: "Viewer",
    menuAccess: buildMixed({
      view: routesFromGroups("overview", "company", "quota_permit", "production",
        "revenue", "logistics", "analytics"),
    }),
  },

  // ═══ Lao-label roles (aliases that map to same perms) ═══
  "ວິຊາການ": null,       // same as technician
  "ຫົວໜ້າພະແນກ": null,  // same as section_head
  "ຫົວໜ້າກົມ": null,     // same as director_general
};

// Alias mappings
const ALIASES = {
  "ວິຊາການ": "technician",
  "ຫົວໜ້າພະແນກ": "section_head",
  "ຫົວໜ້າກົມ": "director_general",
};

async function main() {
  console.log("🔧 Setting up role permissions...\n");

  for (const [roleName, config] of Object.entries(ROLE_PERMISSIONS)) {
    let menuAccess;
    let displayNameLao, displayNameEn;

    if (config === null) {
      // Alias role
      const sourceRole = ALIASES[roleName];
      const source = ROLE_PERMISSIONS[sourceRole];
      menuAccess = source.menuAccess;
      displayNameLao = roleName;
      displayNameEn = source.displayNameEn;
    } else {
      menuAccess = config.menuAccess;
      displayNameLao = config.displayNameLao;
      displayNameEn = config.displayNameEn;
    }

    const viewableCount = menuAccess.filter(m => m.canView).length;
    const editCount = menuAccess.filter(m => m.canEdit).length;
    const fullCount = menuAccess.filter(m => m.canApprove).length;

    await pool.query(`
      UPDATE role_permissions
      SET menu_access = $2::jsonb,
          display_name_lao = COALESCE($3, display_name_lao),
          display_name_en = COALESCE($4, display_name_en)
      WHERE role_name = $1
    `, [roleName, JSON.stringify(menuAccess), displayNameLao, displayNameEn]);

    console.log(`  ✅ ${roleName.padEnd(25)} → view:${String(viewableCount).padStart(3)} edit:${String(editCount).padStart(3)} full:${String(fullCount).padStart(3)}`);
  }

  // Handle custom roles — keep their existing permissions
  const { rows: customRoles } = await pool.query(`
    SELECT role_name FROM role_permissions
    WHERE role_name LIKE 'custom_%'
  `);
  for (const row of customRoles) {
    console.log(`  ⏭️  ${row.role_name.padEnd(25)} → kept existing (custom role)`);
  }

  // ── Also update system_config cache ──
  console.log("\n📦 Syncing to system_config cache...");
  const { rows: allPerms } = await pool.query(`
    SELECT role_name, display_name_lao, display_name_en, menu_access
    FROM role_permissions ORDER BY role_name
  `);
  const configData = allPerms.map(r => ({
    roleName: r.role_name,
    displayNameLao: r.display_name_lao,
    displayNameEn: r.display_name_en,
    menuAccess: r.menu_access,
  }));
  await pool.query(`
    INSERT INTO system_config (key, data, updated_at)
    VALUES ('role_permissions', $1::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET data = $1::jsonb, updated_at = NOW()
  `, [JSON.stringify(configData)]);

  console.log(`  ✅ system_config.role_permissions updated (${configData.length} roles)\n`);

  // ── Summary table ──
  console.log("📊 Permission Summary:");
  console.log("─".repeat(80));
  console.log("Role".padEnd(26) + "View".padStart(5) + "Edit".padStart(6) + "Full".padStart(6) + " │ Key Access Areas");
  console.log("─".repeat(80));

  const summaryOrder = [
    "super_admin", "admin", "minister", "vice_minister",
    "director_general", "deputy_director", "section_head",
    "technical_analyst", "import_export_head", "asset_director",
    "tax_director", "geology_director", "manager", "officer",
    "technician", "applicant", "company_user", "gov", "viewer",
  ];

  for (const role of summaryOrder) {
    const config = ROLE_PERMISSIONS[role];
    if (!config) continue;
    const v = config.menuAccess.filter(m => m.canView).length;
    const e = config.menuAccess.filter(m => m.canEdit).length;
    const f = config.menuAccess.filter(m => m.canApprove).length;
    const areas = [];
    if (f === ALL_ROUTES.length) areas.push("ALL");
    else {
      if (f > 0) areas.push(`approve:${f}`);
    }
    console.log(
      `${role.padEnd(26)}${String(v).padStart(5)}${String(e).padStart(6)}${String(f).padStart(6)} │ ${config.displayNameEn}`
    );
  }
  console.log("─".repeat(80));

  await pool.end();
  console.log("\n✅ Done! Restart the server and visit http://localhost:3000?reset=1");
}

main().catch(err => {
  console.error("❌ Error:", err);
  process.exit(1);
});
