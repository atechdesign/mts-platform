const STORAGE_KEY = "mts_module_config";
const MENU_STORAGE_KEY = "mts_menu_config";
const ROLE_PERMS_KEY = "mts_role_permissions_cache";
const USER_PERMS_KEY = "mts_user_permissions_cache";
const EVENT_NAME = "mts_module_config_changed";
const SYNC_TS_KEY = "mts_config_sync_ts";

interface ModuleRole {
  roleId: string;
  enabled: boolean;
}

interface SavedModule {
  id: string;
  enabled: boolean;
  roles: ModuleRole[];
}

interface SavedMenuItem {
  route: string;
  enabled: boolean;
  roles: ModuleRole[];
}

const MODULE_IDS = [
  "dashboard",
  "company_concession",
  "quota_permit",
  "production",
  "revenue",
  "logistics",
  "internal_admin",
  "analytics",
  "data_integration",
  // ── ລາຍຮັບພາກລັດ sub-modules ──
  "rev_tax",
  "rev_royalty",
  "rev_resource",
  "rev_fees",
  "rev_concession_fee",
  "rev_fines",
] as const;

const LEGACY_MODULE_FAN_OUT: Record<string, string[]> = {
  master_data: ["company_concession"],
  logistics_border: ["logistics"],
  executive_dashboard: ["dashboard", "analytics"],
  inspection: [],
  laboratory: [],
  environment: [],
  company_portal: [],
  // Old "revenue" module fans out to all state-revenue sub-modules
  revenue: [
    "rev_tax",
    "rev_royalty",
    "rev_resource",
    "rev_fees",
    "rev_concession_fee",
    "rev_fines",
  ],
};

const LEGACY_MODULE_MAP: Record<string, string> = {
  master_data: "company_concession",
  logistics_border: "logistics",
  executive_dashboard: "dashboard",
};

export type ModuleId = (typeof MODULE_IDS)[number];

export interface MenuItemDef {
  route: string;
  nameLao: string;
  nameEn: string;
  moduleId: ModuleId;
  subSection?: string;
  /**
   * Sidebar permission group this item belongs to. Drives the checkbox UI in
   * AccessManagementPanel. Items without a groupId fall into the "ອື່ນໆ /
   * Other" bucket so nothing slips through silently.
   */
  groupId?: SidebarGroupId;
  /** Renders the row indented under its parent in the permission UI. */
  isSubItem?: boolean;
}

export type SidebarGroupId =
  | "overview"
  | "company"
  | "quota"
  | "logistics"
  | "revenue_integration"
  | "internal_admin"
  | "reporting"
  | "data_integration"
  | "sysadmin";

export interface SidebarGroupDef {
  id: SidebarGroupId;
  labelLo: string;
  labelEn: string;
  badge: { bg: string; text: string; border: string };
}

/**
 * Canonical list of sidebar groups used to assemble the permission UI in
 * AccessManagementPanel. Visual concerns (icons, etc.) stay in the component
 * — only group identity, label, and badge palette live here so this file
 * remains UI-framework-free.
 */
export const SIDEBAR_GROUP_DEFS: SidebarGroupDef[] = [
  {
    id: "overview",
    labelLo: "ພາບລວມ",
    labelEn: "Overview",
    badge: { bg: "#eef2ff", text: "#4f46e5", border: "#c7d2fe" },
  },
  {
    id: "company",
    labelLo: "ບໍລິສັດ ແລະ ໂຄງການສຳປະທານ",
    labelEn: "Company & Concession Projects",
    badge: { bg: "#eff6ff", text: "#2563eb", border: "#bfdbfe" },
  },
  {
    id: "quota",
    labelLo: "ການຄຸ້ມຄອງແຮ່ທາດ",
    labelEn: "Quota & Minerals Management",
    badge: { bg: "#ecfeff", text: "#0891b2", border: "#a5f3fc" },
  },
  {
    id: "logistics",
    labelLo: "ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ",
    labelEn: "Logistics & Transport",
    badge: { bg: "#fff7ed", text: "#ea580c", border: "#fed7aa" },
  },
  {
    id: "internal_admin",
    labelLo: "ບໍລິຫານພາຍໃນ",
    labelEn: "Internal Administration",
    badge: { bg: "#fef9ee", text: "#b45309", border: "#fde68a" },
  },
  {
    id: "reporting",
    labelLo: "ການລາຍງານ",
    labelEn: "Reporting & AI",
    badge: { bg: "#fdf2f8", text: "#db2777", border: "#fbcfe8" },
  },
  {
    id: "revenue_integration",
    labelLo: "ການເຊື່ອມໂຍງລາຍຮັບ ແລະ ງົບປະມານ",
    labelEn: "Revenue & Budget Integration",
    badge: { bg: "#ecfdf5", text: "#059669", border: "#a7f3d0" },
  },
  {
    id: "data_integration",
    labelLo: "ການເຊື່ອມຕໍ່ຂໍ້ມູນ",
    labelEn: "Data Integration",
    badge: { bg: "#f0fdfa", text: "#0d9488", border: "#99f6e4" },
  },
  {
    id: "sysadmin",
    labelLo: "ຜູ້ດູແລລະບົບ",
    labelEn: "System Administration",
    badge: { bg: "#f5f3ff", text: "#7c3aed", border: "#ddd6fe" },
  },
];

export const ALL_MENU_ITEMS: MenuItemDef[] = [
  // ── Overview / Dashboard ──
  {
    route: "/",
    nameLao: "ພາບລວມທັງໝົດ",
    nameEn: "System Overview",
    moduleId: "dashboard",
    groupId: "overview",
  },
  // NOTE: /government-revenue menu item removed — page was deprecated and the
  // portal is now company-only (see design-mockups/sidebar-audit-report.md §1).
  // ── ລາຍຮັບພາກລັດ (sub-items under Overview group) ──
  {
    route: "/customs",
    nameLao: "ພາສີ (ພາບລວມ)",
    nameEn: "Customs Overview",
    moduleId: "rev_tax",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/tax-collection",
    nameLao: "ເກັບກຳພາສີ / ອາກອນ",
    nameEn: "Tax Collection",
    moduleId: "rev_tax",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/royalty-calculation",
    nameLao: "ຄ່າຊັບພະຍາກອນ (ຄິດໄລ່)",
    nameEn: "Royalty Calculation",
    moduleId: "rev_royalty",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/fees-services",
    nameLao: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",
    nameEn: "Fees & Services",
    moduleId: "rev_fees",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/concession-fee",
    nameLao: "ຄ່າສຳປະທານ",
    nameEn: "Concession Fees",
    moduleId: "rev_concession_fee",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/fines-penalties",
    nameLao: "ຄ່າປັບໃໝ & ລາຍຮັບອື່ນໆ",
    nameEn: "Fines & Other Revenue",
    moduleId: "rev_fines",
    groupId: "overview",
    isSubItem: true,
  },

  // ── ບໍລິສັດ ແລະ ໂຄງການສຳປະທານ ──
  {
    route: "/company-management",
    nameLao: "ຂໍ້ມູນບໍລິສັດ",
    nameEn: "Company Data",
    moduleId: "company_concession",
    subSection: "company",
    groupId: "company",
  },
  {
    route: "/concession-project",
    nameLao: "ຈັດການໂຄງການສຳປະທານ",
    nameEn: "Concession Project Management",
    moduleId: "company_concession",
    subSection: "concession",
    groupId: "company",
  },
  {
    route: "/licenses",
    nameLao: "ໃບອະນຸຍາດ",
    nameEn: "Licenses & Permits",
    moduleId: "company_concession",
    subSection: "concession",
    groupId: "company",
  },
  {
    route: "/labor-management",
    nameLao: "ຈັດການແຮງງານ",
    nameEn: "Labor Management",
    moduleId: "company_concession",
    subSection: "concession",
    groupId: "company",
  },
  {
    route: "/company-wallet",
    nameLao: "ຈັດການກະເປົາເງິນ",
    nameEn: "Company Wallet",
    moduleId: "company_concession",
    subSection: "company",
    groupId: "company",
  },

  // ── ການຄຸ້ມຄອງແຮ່ທາດ (ໂຄຕ້າ) ──
  {
    route: "/quota-management",
    nameLao: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ",
    nameEn: "Quota & Sales Management",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    route: "/resource-calculation",
    nameLao: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ",
    nameEn: "Mineral Movement Tracking",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    route: "/production-monitoring",
    nameLao: "ຕິດຕາມການຜະລິດ",
    nameEn: "Production Monitoring",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    route: "/mineral-quality-control",
    nameLao: "ກວດຄຸນນະພາບແຮ່ທາດ",
    nameEn: "Mineral Quality Control",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    route: "/mineral-quality",
    nameLao: "ຄຸນນະພາບແຮ່",
    nameEn: "Mineral Quality",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    // Flow 04 company movement-request create/submit (Phase 7 portal UX).
    route: "/transport-movement-request",
    nameLao: "ຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່",
    nameEn: "Movement Requests",
    moduleId: "logistics",
    groupId: "logistics",
  },
  {
    // Mineral Ledger — replaces the legacy /inventory entry. Same
    // module id so existing company role grants inherit access; the
    // /inventory route now redirects here for backwards compat. Label
    // mirrors the admin sidebar ("ບັນຊີແຮ່ທາດ" / Mineral Ledger).
    route: "/mineral-ledger",
    nameLao: "ບັນຊີແຮ່ທາດ",
    nameEn: "Mineral Ledger",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  {
    route: "/sales-declaration",
    nameLao: "ການແຈ້ງຈຳໜ່າຍ",
    nameEn: "Sales Declaration",
    moduleId: "quota_permit",
    groupId: "quota",
  },
  // NOTE (2026-07): /mineral-quality is a company quality stats/history surface.
  // Do not mount inline quality submission or workflow-payment forms on this list page.
  // /mineral-market remains removed from the company portal.

  // ── ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ ──
  {
    route: "/machinery-tracking",
    nameLao: "ຄຸ້ມຄອງຍານພາຫະນະ",
    nameEn: "Fleet Management",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  {
    route: "/heavy-machinery",
    nameLao: "ຄຸ້ມຄອງເຄື່ອງຈັກໜັກ",
    nameEn: "Heavy Machinery Management",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  {
    route: "/e-permit",
    nameLao: "ການເຄື່ອນຍ້າຍແຮ່ທາດ (E-Permit)",
    nameEn: "Mineral Movement (E-Permit)",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  {
    route: "/tax-declaration",
    nameLao: "ການແຈ້ງພາສີ",
    nameEn: "Tax Declaration",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  {
    route: "/transport-manifest",
    nameLao: "ໃບຂົນສົ່ງແຮ່ທາດ",
    nameEn: "Transport Manifest",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  {
    route: "/tracking",
    nameLao: "ຕິດຕາມການຂົນສົ່ງ",
    nameEn: "Trip Tracking",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  // ── Transport-company logistics menus (visible to company_type='transport'
  // via the portal_transport_menu_default; pages ship in Phase 2). ──
  {
    route: "/transport-queue",
    nameLao: "ຈັດຄິວລົດ",
    nameEn: "Truck Queue",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  {
    route: "/vehicle-licenses",
    nameLao: "ຕໍ່ອາຍຸໃບອະນຸຍາດລົດ",
    nameEn: "Vehicle Licenses",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  {
    route: "/transport-usage-report",
    nameLao: "ລາຍງານການໃຊ້ລົດ",
    nameEn: "Vehicle Usage Report",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  // /checkpoint-officer removed (2026-05).
  // ── ການຕິດຕາມການຂຸດຄົ້ນ group removed (2026-05) — /fleet-management deleted;
  // /field-maps + /stockyard moved into the Company + Mineral groups in the
  // visible nav and their groupIds re-pointed below.
  {
    route: "/field-maps",
    nameLao: "ແຜນທີ່ GIS ໂຄງການ",
    nameEn: "Project GIS Maps",
    moduleId: "logistics",
    groupId: "company",
  },
  {
    route: "/stockyard",
    nameLao: "ລານພັກແຮ່ທາດ",
    nameEn: "Stock Yard Management",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "quota",
  },

  // ── ບໍລິຫານພາຍໃນ (Internal Admin staff features) ──
  {
    route: "/org-chart",
    nameLao: "ໂຄງຮ່າງການຈັດຕັ້ງ",
    nameEn: "Org Chart",
    moduleId: "internal_admin",
    groupId: "internal_admin",
  },
  {
    route: "/staff-management",
    nameLao: "ຈັດການຂໍ້ມູນພະນັກງານ",
    nameEn: "Staff Data Management",
    moduleId: "internal_admin",
    groupId: "internal_admin",
  },
  // ── ການລາຍງານ & AI ──
  {
    route: "/reports",
    nameLao: "ລາຍງານ",
    nameEn: "Reports",
    moduleId: "logistics",
    groupId: "reporting",
  },
  {
    route: "/ai-knowledge",
    nameLao: "ຄຸ້ມຄອງຄວາມຮູ້ AI",
    nameEn: "AI Knowledge Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  // ── ການເຊື່ອມໂຍງລາຍຮັບ ແລະ ງົບປະມານ (Revenue & Budget Integration) ──
  {
    route: "/cms-integration",
    nameLao: "ເຊື່ອມລະບົບ CMS (Bank Transfer)",
    nameEn: "CMS Integration",
    moduleId: "revenue",
    groupId: "revenue_integration",
  },
  {
    route: "/lifmis-integration",
    nameLao: "ເຊື່ອມລະບົບ LIFMIS (ການເງິນ)",
    nameEn: "LIFMIS Integration",
    moduleId: "revenue",
    groupId: "revenue_integration",
  },

  // ── ການເຊື່ອມຕໍ່ຂໍ້ມູນ (Data Integration) ──
  {
    route: "/gps-integration",
    nameLao: "ເຊື່ອມຕໍ່ GPS",
    nameEn: "GPS Integration",
    moduleId: "data_integration",
    groupId: "data_integration",
  },
  {
    route: "/weighbridge-integration",
    nameLao: "ເຊື່ອມຕໍ່ຊິງຊັ່ງ",
    nameEn: "Weighbridge Integration",
    moduleId: "data_integration",
    groupId: "data_integration",
  },
  // /customs-integration removed (2026-05): page deleted in mass cleanup.
  {
    route: "/internet-starlink",
    nameLao: "ອິນເຕີເນັດ & Starlink",
    nameEn: "Internet & Starlink",
    moduleId: "data_integration",
    groupId: "data_integration",
  },
  {
    route: "/iot-devices",
    nameLao: "ອຸປະກອນ IoT",
    nameEn: "IoT Devices",
    moduleId: "data_integration",
    groupId: "data_integration",
  },

  // ── ຜູ້ດູແລລະບົບ (System Administration) ──
  {
    route: "/master-data",
    nameLao: "ຈັດການຂໍ້ມູນຫຼັກ",
    nameEn: "Master Data Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/organization",
    nameLao: "ຈັດການອົງກອນ",
    nameEn: "Organization Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/module-management",
    nameLao: "ຈັດການໂມດູນ",
    nameEn: "Module Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/approval-workflow",
    nameLao: "ຂັ້ນຕອນອະນຸມັດ",
    nameEn: "Approval Workflow",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/formula-management",
    nameLao: "ຈັດການສູດຄຳນວນ",
    nameEn: "Formula Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/user-settings",
    nameLao: "ຕັ້ງຄ່າຜູ້ໃຊ້",
    nameEn: "User Settings",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/quick-login-management",
    nameLao: "ຈັດການ Quick Login",
    nameEn: "Quick Login Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/audit-log",
    nameLao: "Audit Log",
    nameEn: "Audit Log",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/system-settings",
    nameLao: "ຕັ້ງຄ່າລະບົບ",
    nameEn: "System Settings",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
];

const MENU_ROUTE_ALIASES: Record<string, string> = {
  "/digital-map": "/field-maps",
  "/mineral-sales-declaration": "/quota-management",
  "/role-permissions": "/user-settings",
  "/royalty-revenue": "/royalty-calculation",
  "/org-structure": "/organization",
};

const NAVIGABLE_ROUTE_ALIASES: Record<string, string> = {
  "/royalty-calculation": "/royalty-revenue",
};

function normalizeMenuRoute(route: string): string {
  return MENU_ROUTE_ALIASES[route] ?? route;
}

function toNavigableRoute(route: string): string {
  return NAVIGABLE_ROUTE_ALIASES[route] ?? route;
}

const ACTIVE_MENU_ROUTES = new Set(ALL_MENU_ITEMS.map((item) => item.route));

function sanitizeMenuAccess(menuAccess: unknown): MenuAccess[] {
  if (!Array.isArray(menuAccess)) return [];

  const byRoute = new Map<string, MenuAccess>();
  for (const item of menuAccess) {
    const raw = item as Partial<MenuAccess> & { route?: unknown };
    const route = normalizeMenuRoute(String(raw?.route ?? ""));
    if (!ACTIVE_MENU_ROUTES.has(route)) continue;

    const next: MenuAccess = {
      route,
      canView: raw.canView === true,
      canCreate: raw.canCreate === true,
      canEdit: raw.canEdit === true,
      canDelete: raw.canDelete === true,
      canApprove: raw.canApprove === true,
      canExport: raw.canExport === true || raw.canView === true,
      ...(raw.btnAI !== undefined ? { btnAI: raw.btnAI === true } : {}),
      ...(raw.btnWorkflow !== undefined
        ? { btnWorkflow: raw.btnWorkflow === true }
        : {}),
      ...(raw.btnTracking !== undefined
        ? { btnTracking: raw.btnTracking === true }
        : {}),
      ...(raw.btnIssueLog !== undefined
        ? { btnIssueLog: raw.btnIssueLog === true }
        : {}),
      ...(raw.btnImport !== undefined
        ? { btnImport: raw.btnImport === true }
        : {}),
      ...(raw.btnCreate !== undefined
        ? { btnCreate: raw.btnCreate === true }
        : {}),
    };

    const prev = byRoute.get(route);
    byRoute.set(
      route,
      prev
        ? {
            ...next,
            canView: prev.canView || next.canView,
            canCreate: prev.canCreate || next.canCreate,
            canEdit: prev.canEdit || next.canEdit,
            canDelete: prev.canDelete || next.canDelete,
            canApprove: prev.canApprove || next.canApprove,
            canExport: prev.canExport || next.canExport,
            btnAI: Boolean(prev.btnAI || next.btnAI),
            btnWorkflow: Boolean(prev.btnWorkflow || next.btnWorkflow),
            btnTracking: Boolean(prev.btnTracking || next.btnTracking),
            btnIssueLog: Boolean(prev.btnIssueLog || next.btnIssueLog),
            btnImport: Boolean(prev.btnImport || next.btnImport),
            btnCreate: Boolean(prev.btnCreate || next.btnCreate),
          }
        : next,
    );
  }

  return ALL_MENU_ITEMS.map((item) => byRoute.get(item.route)).filter(
    (item): item is MenuAccess => Boolean(item),
  );
}

function sanitizeRolePermissionRows(rows: unknown): any[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row: any) => ({
    ...row,
    menuAccess: sanitizeMenuAccess(row?.menuAccess),
  }));
}

/**
 * Single source of truth for translating a human-readable role label (Lao or
 * English, possibly with localized suffix) into the canonical role ID used
 * everywhere downstream (DB role_name column, role-permissions cache, etc.).
 *
 * Previously this map was duplicated across LoginPage, AccessManagementPanel,
 * RolePermissionsPage, UserSettingsPage and moduleConfig — and had drifted out
 * of sync (RolePermissionsPage was missing 6 entries, AccessManagementPanel
 * was missing the suffixed Lao variants, etc.). When a label only exists in
 * some maps, role resolution silently falls back to the raw string and the
 * user lands with the wrong roleKey, causing permissions to be looked up
 * under the label instead of the canonical ID. Always import this constant
 * instead of redeclaring it locally.
 */
export const ROLE_LABEL_TO_ID: Record<string, string> = {
  "Super Admin": "super_admin",
  Admin: "admin",
  "MTS Admin": "admin",
  Manager: "manager",
  Officer: "officer",
  Viewer: "viewer",
  "Admin ຜູ້ບໍລິຫານ": "admin",
  "Manager ຜູ້ຈັດການ": "manager",
  "Officer ພະນັກງານ": "officer",
  "Viewer ຜູ້ເບິ່ງ": "viewer",
  ຫົວໜ້າກົມຊັບສິນ: "asset_director",
  ຫົວໜ້າກົມສ່ວຍສາອາກອນ: "tax_director",
  ຫົວໜ້າກົມທໍລະນີສາດ: "geology_director",
  ກົມຄຸ້ມຄອງຊັບສິນ: "asset_director",
  ບໍລິສັດ: "company_user",
  ຜູ້ໃຊ້ຂອງບໍລິສັດ: "company_user",
  // Bare english role id stored for primary company accounts
  // (system_users.role = "company"). Must map here too — otherwise
  // resolveRoleKey() passes it through as "company" and refreshAuthRoleKey()
  // clobbers the login-resolved "company_user" back to "company", which is
  // outside COMPANY_ROLE_KEYS. The user then falls out of the company shell
  // and the (backoffice)/layout.tsx guard stops redirecting them off the
  // legacy MUI /dashboard. Keep in sync with src/shared/hooks/auth.ts.
  company: "company_user",
  // Auto-created registration-approval user role → treat as company admin so
  // the portal admin-app resolves it into the company portal shell (keep in
  // sync with src/shared/hooks/auth.ts).
  operator_admin: "company_admin",
  "Operator Admin": "company_admin",
  ລັດຖະບານ: "gov",
  Government: "gov",
  ລັດຖະມົນຕີ: "minister",
  ຮອງລັດຖະມົນຕີ: "vice_minister",
  ຫົວໜ້າກົມ: "director_general",
  ຮອງຫົວໜ້າກົມ: "deputy_director",
  ຫົວໜ້າພະແນກ: "section_head",
  ວິຊາການຄິດໄລ່: "technical_analyst",
  "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ": "import_export_head",
  ຜູ້ຍື່ນຄຳຮ້ອງ: "applicant",
  ເຈົ້າໜ້າທີ່ດ່ານ: "officer",
  ວິຊາການ: "officer",
};

// Internal alias kept for the legacy resolveRoleKey path below. New code should
// import ROLE_LABEL_TO_ID directly.
const ROLE_MAP = ROLE_LABEL_TO_ID;

function resolveRoleKey(roleValue: string): string {
  const normalized = roleValue.trim();
  if (!normalized) return normalized;

  // Known alias/label → canonical id takes priority over the cache lookup,
  // mirroring the login-side resolver in src/shared/hooks/auth.ts. The
  // role_permissions table can legitimately contain a row literally named
  // "company" (an all-canView:false placeholder the permission panel
  // creates), so matching the cache first resolved primary company accounts
  // (system_users.role = "company") to that dead row instead of
  // company_user — locking every menu behind UnauthorizedPage.
  const mapped = ROLE_MAP[normalized];
  if (mapped) return mapped;

  const cachedRole = loadRolePermissions().find(
    (role: any) =>
      role?.roleName === normalized ||
      role?.displayNameLao === normalized ||
      role?.displayNameEn === normalized,
  );
  if (cachedRole?.roleName) return cachedRole.roleName;

  return normalized;
}

// A stored roleKey that ROLE_MAP maps to a DIFFERENT id is a raw alias
// (e.g. "company") that leaked into mts_auth before aliases were resolved
// map-first — treat it as stale so the session re-resolves to the canonical
// key instead of staying locked out.
function isStaleAliasRoleKey(roleKey: string): boolean {
  const mapped = ROLE_MAP[roleKey];
  return Boolean(mapped && mapped !== roleKey);
}

function getCurrentRoleKey(): string | null {
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (auth) {
      const parsed = JSON.parse(auth) as {
        role?: string;
        roleKey?: string;
      };
      if (parsed.roleKey && !isStaleAliasRoleKey(parsed.roleKey)) {
        // Sanity-check against the current role-permissions cache: if the
        // stored slug no longer exists (e.g. admin deleted+recreated the
        // custom role), fall through to a fresh resolve from the label.
        const exists = loadRolePermissions().some(
          (r: { roleName?: string }) => r?.roleName === parsed.roleKey,
        );
        if (exists || isBuiltInRoleKey(parsed.roleKey)) return parsed.roleKey;
      }
      const role = parsed.role as string;
      return role ? resolveRoleKey(role) : role;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return null;
}

const BUILT_IN_ROLE_KEYS = new Set<string>([
  "super_admin",
  "admin",
  "manager",
  "officer",
  "viewer",
  "tax_director",
  "asset_director",
  "geology_director",
  "minister",
  "vice_minister",
  "director_general",
  "deputy_director",
  "section_head",
  "technical_analyst",
  "import_export_head",
  "applicant",
  "company_user",
  "company_admin",
  "gov",
]);

function isBuiltInRoleKey(key: string): boolean {
  return BUILT_IN_ROLE_KEYS.has(key);
}

/**
 * Roles that belong to a private company (not government) and therefore get the
 * dedicated company-first portal shell + nav. `company_admin` is the company's
 * own admin (manages company sub-users); `company_user` is regular company
 * staff. Both see the same company portal. Keep this in sync with the inline
 * copy in mts-portal-v3/src/shared/hooks/auth.ts (cross-project import is
 * forbidden by the monorepo rules).
 */
export const COMPANY_ROLE_KEYS = new Set<string>([
  "company_user",
  "company_admin",
]);

export function isCompanyRoleKey(key: string | null | undefined): boolean {
  return !!key && COMPANY_ROLE_KEYS.has(key);
}

/**
 * Re-resolve `mts_auth.roleKey` from the role label using the current
 * role-permissions cache. Call this after role permissions change (e.g. admin
 * created/deleted/renamed a custom role) so the in-flight session catches up
 * without a forced logout. Returns true if the stored auth was updated.
 */
export function refreshAuthRoleKey(): boolean {
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (!auth) return false;
    const parsed = JSON.parse(auth) as {
      role?: string;
      roleKey?: string;
    };
    if (!parsed.role) return false;
    // Never clobber a roleKey that is still valid. This runs on every
    // config-sync event, and re-resolving from the RAW role label used to
    // downgrade a correctly-resolved key (company_user) back to its alias
    // ("company") the moment the role-permissions cache contained a row by
    // that name. Only re-resolve when the stored key is missing, unknown
    // (custom role deleted/renamed), or itself a stale alias.
    if (parsed.roleKey && !isStaleAliasRoleKey(parsed.roleKey)) {
      const stillValid =
        isBuiltInRoleKey(parsed.roleKey) ||
        loadRolePermissions().some(
          (r: { roleName?: string }) => r?.roleName === parsed.roleKey,
        );
      if (stillValid) return false;
    }
    const resolved = resolveRoleKey(parsed.role);
    if (!resolved || resolved === parsed.roleKey) return false;
    const next = { ...parsed, roleKey: resolved };
    localStorage.setItem("mts_auth", JSON.stringify(next)); // allowed: auth session state — must be local
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
    return true;
  } catch (err) {
    console.warn("[refreshAuthRoleKey] Failed:", err);
    return false;
  }
}

function loadSavedModules(): SavedModule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
    if (raw) {
      const parsed = JSON.parse(raw) as SavedModule[];
      const result: SavedModule[] = [];
      const seenIds = new Set<string>();
      for (const m of parsed) {
        if (MODULE_IDS.includes(m.id as ModuleId)) {
          if (!seenIds.has(m.id)) {
            result.push(m);
            seenIds.add(m.id);
          }
        } else {
          const targets = LEGACY_MODULE_FAN_OUT[m.id];
          if (targets) {
            for (const newId of targets) {
              if (newId && !seenIds.has(newId)) {
                result.push({ ...m, id: newId });
                seenIds.add(newId);
              }
            }
          }
        }
      }
      return result;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

function loadSavedMenuItems(): SavedMenuItem[] {
  try {
    const raw = localStorage.getItem(MENU_STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

function getCurrentUserRole(): string | null {
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (auth) return JSON.parse(auth).role as string;
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return null;
}

function getCurrentUserEmail(): string | null {
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (auth) {
      const email = JSON.parse(auth)?.email;
      return typeof email === "string" && email ? email : null;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return null;
}

function loadRolePermissions(): any[] {
  try {
    const raw = localStorage.getItem(ROLE_PERMS_KEY); // allowed: write-through permission caches — synced from /api/role-permissions
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

export interface MenuAccess {
  route: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  btnAI?: boolean;
  btnWorkflow?: boolean;
  btnTracking?: boolean;
  btnIssueLog?: boolean;
  btnImport?: boolean;
  btnCreate?: boolean;
}

function getCurrentRoleMenuAccess(): MenuAccess[] | null {
  const role = getCurrentUserRole();
  const roleKey = getCurrentRoleKey();
  if (!role || role === "Super Admin" || roleKey === "super_admin") return null;
  const allRoles = loadRolePermissions();
  // Deterministic precedence: the row named exactly after the resolved
  // roleKey wins; alias rows (ROLE_MAP maps their name onto roleKey) are the
  // fallback; matching the RAW role label comes last. A single find() over
  // all three predicates let whichever row the API happened to return first
  // win — so the placeholder "company" row (all canView:false) could shadow
  // the real company_user row purely on row order.
  const myRole =
    allRoles.find((r: any) => r.roleName === roleKey) ??
    allRoles.find((r: any) => ROLE_MAP[r.roleName] === roleKey) ??
    allRoles.find((r: any) => r.roleName === role);
  if (!myRole || !myRole.menuAccess) return null;
  return sanitizeMenuAccess(myRole.menuAccess);
}

const STATE_REVENUE_MODULE_IDS: ModuleId[] = [
  "rev_tax",
  "rev_royalty",
  "rev_resource",
  "rev_fees",
  "rev_concession_fee",
  "rev_fines",
];
const ALL_MODULE_IDS: ModuleId[] = [
  "dashboard",
  "company_concession",
  "quota_permit",
  "production",
  "revenue",
  "logistics",
  "internal_admin",
  "analytics",
  "data_integration",
  ...STATE_REVENUE_MODULE_IDS,
];

// Shared module set for both company portal roles (see COMPANY_ROLE_KEYS).
// The company-first shell surfaces the remaining company portal menus; the
// route guard gates on these module ids, so company nav routes must stay within
// this allow-list.
const COMPANY_PORTAL_MODULES: ModuleId[] = [
  "dashboard",
  "company_concession",
  "quota_permit",
  "production",
  "logistics",
  "analytics",
];

export const COMPANY_PORTAL_ROUTES = new Set<string>([
  "/",
  "/company-management",
  "/concession-project",
  "/field-maps",
  "/labor-management",
  "/quota-management",
  "/quota-management/quota-detail",
  "/mineral-quality",
  "/mineral-quality/create",
  "/mineral-quality-control",
  "/transport-manifest",
  "/mineral-ledger",
  "/sales-declaration",
  "/resource-calculation",
  "/stockyard",
  "/heavy-machinery",
  // Transport-company logistics routes (company_type='transport').
  "/transport-queue",
  "/vehicle-licenses",
  "/transport-usage-report",
]);

// Routes that ONLY transport-type companies may see. isMenuItemVisible hides
// these for everyone unless an override/default explicitly grants them (the
// transport-type default does). Keeps them off mining/trading companies without
// depending on seed data. Keep in sync with the transport catalog + seed.
export const TRANSPORT_ONLY_ROUTES = new Set<string>([
  "/transport-queue",
  "/vehicle-licenses",
  "/transport-usage-report",
]);

export const ROLE_DEFAULT_MODULES: Record<string, ModuleId[]> = {
  super_admin: ALL_MODULE_IDS,
  admin: ALL_MODULE_IDS,
  manager: ALL_MODULE_IDS,
  officer: [
    "dashboard",
    "company_concession",
    "quota_permit",
    "production",
    "logistics",
  ],
  viewer: ["dashboard", "analytics"],
  tax_director: [
    "dashboard",
    "analytics",
    "data_integration",
    "revenue",
    ...STATE_REVENUE_MODULE_IDS,
  ],
  asset_director: [
    "dashboard",
    "company_concession",
    "quota_permit",
    "production",
    "logistics",
    "analytics",
  ],
  geology_director: [
    "dashboard",
    "company_concession",
    "quota_permit",
    "production",
    "data_integration",
  ],
  company_user: COMPANY_PORTAL_MODULES,
  company_admin: COMPANY_PORTAL_MODULES,
  gov: [
    "dashboard",
    "company_concession",
    "quota_permit",
    "logistics",
    "rev_tax",
    "rev_royalty",
    "rev_resource",
    "rev_fees",
    "rev_concession_fee",
    "rev_fines",
  ],
};

function isModuleAllowedByRoleDefault(
  moduleId: ModuleId,
  roleKey: string | null,
): boolean {
  if (!roleKey) return true;
  const allowed = ROLE_DEFAULT_MODULES[roleKey];
  if (!allowed) return true;
  return allowed.includes(moduleId);
}

export function isModuleVisible(moduleId: ModuleId): boolean {
  const saved = loadSavedModules();
  const mod = saved.find((m) => m.id === moduleId);
  if (mod && !mod.enabled) return false;

  const roleKey = getCurrentRoleKey();
  if (roleKey === "super_admin") return true;

  // Per-user / per-company override: a route explicitly granted forces its
  // module (and group header) visible so a "shown" menu isn't swallowed by the
  // role's module gate; if EVERY route of the module is explicitly hidden by
  // the override, collapse the whole group so no empty header remains.
  const userOverride = getEffectiveUserMenuAccess();
  if (userOverride) {
    const moduleRoutes = ALL_MENU_ITEMS.filter(
      (mi) => mi.moduleId === moduleId,
    ).map((mi) => mi.route);
    const overridden = moduleRoutes
      .map((r) => userOverride.find((o) => o.route === r))
      .filter((o): o is MenuAccess => o !== undefined);
    if (overridden.some((o) => o.canView)) return true;
    if (
      moduleRoutes.length > 0 &&
      overridden.length === moduleRoutes.length &&
      overridden.every((o) => !o.canView)
    ) {
      return false;
    }
  }

  if (mod && roleKey) {
    const roleEntry = mod.roles?.find((r) => r.roleId === roleKey);
    if (roleEntry !== undefined) {
      return roleEntry.enabled;
    }
  }

  if (
    isCompanyRoleKey(roleKey) &&
    isModuleAllowedByRoleDefault(moduleId, roleKey)
  ) {
    return true;
  }

  const roleAccess = getCurrentRoleMenuAccess();
  if (roleAccess) {
    const moduleRoutes = ALL_MENU_ITEMS.filter(
      (mi) => mi.moduleId === moduleId,
    ).map((mi) => mi.route);
    // A module is visible only when at least one of its routes is explicitly
    // granted. Missing routes must stay hidden so old permission snapshots do
    // not accidentally expose newly added sidebar entries.
    const hasAnyVisible = moduleRoutes.some((route) => {
      const ma = roleAccess.find((a) => a.route === route);
      return ma?.canView === true;
    });
    if (hasAnyVisible) return true;
    return false;
  }

  if (!isModuleAllowedByRoleDefault(moduleId, roleKey)) return false;

  return true;
}

export function isMenuItemVisible(route: string): boolean {
  const normalizedRoute = normalizeMenuRoute(route);
  const menuDef = ALL_MENU_ITEMS.find((m) => m.route === normalizedRoute);
  if (!menuDef) return true;

  const saved = loadSavedMenuItems();
  const item = saved.find((m) => m.route === normalizedRoute);
  // Global master switch (Module/Menu management): hides a menu for everyone,
  // including super_admin — keep it as the highest-priority kill.
  if (item && !item.enabled) return false;

  const roleKey = getCurrentRoleKey();
  if (roleKey === "super_admin") return true;

  // Per-user / per-company override is authoritative for THIS route and is
  // checked BEFORE the module gate — so an admin can SHOW a company a menu its
  // role wouldn't normally grant, or HIDE one it normally would. No entry for
  // the route ⇒ fall through to the role/module logic unchanged.
  const userOverride = getEffectiveUserMenuAccess();
  if (userOverride) {
    const ma = userOverride.find((a) => a.route === normalizedRoute);
    if (ma !== undefined) return ma.canView;
  }

  // Transport-only routes are hidden for everyone UNLESS explicitly granted by
  // a per-user/company override (a transport-type company's default grants them
  // above). This keeps them off mining/trading companies at the code level,
  // independent of seed data / baseline / sibling-inheritance.
  if (TRANSPORT_ONLY_ROUTES.has(normalizedRoute)) return false;

  if (!isModuleVisible(menuDef.moduleId)) return false;

  if (item && roleKey) {
    const roleEntry = item.roles?.find((r) => r.roleId === roleKey);
    if (roleEntry && !roleEntry.enabled) return false;
  }

  const companyRouteAllowedByDefault =
    isCompanyRoleKey(roleKey) &&
    COMPANY_PORTAL_ROUTES.has(normalizedRoute) &&
    isModuleAllowedByRoleDefault(menuDef.moduleId, roleKey);
  if (companyRouteAllowedByDefault) return true;

  const roleAccess = getCurrentRoleMenuAccess();
  if (roleAccess) {
    const ma = roleAccess.find((a) => a.route === normalizedRoute);
    if (ma !== undefined) return ma.canView;
    // No explicit entry for this route in the role's saved access list
    // (e.g. a newly-added sub-module like /production-monitoring or
    // /sales-declaration). Inherit the MODULE's access: if any sibling route
    // in the same module is granted, show it. This stops freshly-added pages
    // from being silently hidden until the role's permission list is
    // re-synced, without exposing modules the role doesn't have at all.
    const siblingRoutes = new Set(
      ALL_MENU_ITEMS.filter((m) => m.moduleId === menuDef.moduleId).map(
        (m) => m.route,
      ),
    );
    const grantedSibling = roleAccess.some(
      (a) => siblingRoutes.has(a.route) && a.canView,
    );
    return grantedSibling;
  }

  return true;
}

// Placeholder routes that appear in role permission lists but don't have a
// real page registered in <Switch> in App.tsx — they're just sidebar group
// labels (e.g. "ລາຍຮັບພາກລັດ" parent), or features that are planned but
// haven't shipped yet. Never use these as a landing route or the user lands
// on a blank/404 screen.
//
// If you add a Route for one of these in App.tsx, remove it from this set.
// Conversely, if you add a new menu item to ALL_MENU_ITEMS but the page
// isn't ready, list it here so the post-login redirect doesn't pick it.
const PLACEHOLDER_ROUTES = new Set<string>([
  "/government-revenue",
  // Planned but not yet implemented (verified via the route audit script —
  // these have no <Route> in App.tsx and would render NotFound):
  "/attendance-ot",
  "/kpi-dashboard",
  "/incentive-system",
]);

export function getPreferredLandingRoute(): string | null {
  const pickFirst = (routes: string[]) => {
    const uniqueRoutes = routes
      .map((route) => normalizeMenuRoute(route))
      .filter((route) => ACTIVE_MENU_ROUTES.has(route))
      .map((route) => toNavigableRoute(route))
      .filter(
        (route, index, allRoutes) =>
          route && allRoutes.indexOf(route) === index,
      );

    // 1. Prefer Overview ("/") if the user has access to it and it's visible.
    if (uniqueRoutes.includes("/") && isMenuItemVisible("/")) {
      return "/";
    }

    // 2. Otherwise pick the first non-root, non-placeholder visible route —
    //    i.e. the first real menu item the user can see.
    const firstReal = uniqueRoutes.find(
      (route) =>
        route !== "/" &&
        !PLACEHOLDER_ROUTES.has(route) &&
        isMenuItemVisible(route),
    );
    if (firstReal) return firstReal;

    // 3. Last resort: any visible route (still skip placeholders so we never
    //    redirect somewhere that has no page).
    return (
      uniqueRoutes.find(
        (route) => !PLACEHOLDER_ROUTES.has(route) && isMenuItemVisible(route),
      ) ?? null
    );
  };

  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (auth) {
      const { email } = JSON.parse(auth) as { email?: string };
      if (email) {
        const userPerms = getUserMenuAccess(email);
        if (userPerms && userPerms.length > 0) {
          const firstUserRoute = pickFirst(
            userPerms.filter((item) => item.canView).map((item) => item.route),
          );
          if (firstUserRoute) return firstUserRoute;
        }
      }
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }

  const roleAccess = getCurrentRoleMenuAccess();
  if (roleAccess && roleAccess.length > 0) {
    const firstRoleRoute = pickFirst(
      roleAccess.filter((item) => item.canView).map((item) => item.route),
    );
    if (firstRoleRoute) return firstRoleRoute;
  }

  return isMenuItemVisible("/") ? "/" : null;
}

export function saveRolePermissionsCache(data: any[]) {
  localStorage.setItem( // allowed: write-through permission caches — synced from /api/role-permissions
    ROLE_PERMS_KEY,
    JSON.stringify(sanitizeRolePermissionRows(data)),
  );
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function saveUserPermissionsCache(data: any[]) {
  const sanitized = Array.isArray(data)
    ? data.map((entry: any) => ({
        ...entry,
        menuAccess: sanitizeMenuAccess(entry?.menuAccess),
      }))
    : [];
  localStorage.setItem(USER_PERMS_KEY, JSON.stringify(sanitized)); // allowed: write-through permission caches — synced from /api/role-permissions
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function loadUserPermissions(): {
  email: string;
  menuAccess: MenuAccess[];
}[] {
  try {
    const raw = localStorage.getItem(USER_PERMS_KEY); // allowed: write-through permission caches — synced from /api/role-permissions
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((entry: any) => ({
          ...entry,
          menuAccess: sanitizeMenuAccess(entry?.menuAccess),
        }));
      }
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

export function getUserMenuAccess(email: string): MenuAccess[] | null {
  const all = loadUserPermissions();
  const entry = all.find((u) => u.email.toLowerCase() === email.toLowerCase());
  return entry?.menuAccess ?? null;
}

/**
 * The per-user menu override for the CURRENTLY logged-in user. For company
 * users this carries the per-company portal menu override delivered by
 * /api/portal/my-menu-access (resolved server-side and cached under
 * USER_PERMS_KEY at sync time). Returns null when there's no override, so the
 * user follows their role baseline. Consumed by isMenuItemVisible /
 * isModuleVisible as an authoritative per-route on/off switch.
 */
function getEffectiveUserMenuAccess(): MenuAccess[] | null {
  const email = getCurrentUserEmail();
  if (!email) return null;
  return getUserMenuAccess(email);
}

export function saveModuleConfig(
  modules: { id: string; enabled: boolean; roles?: any[] }[],
) {
  let existing: any[] = [];
  try {
    const s = localStorage.getItem(STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
    if (s) existing = JSON.parse(s);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  const merged = modules.map((m) => {
    const prev = existing.find((e: any) => e.id === m.id);
    return {
      id: m.id,
      enabled: m.enabled,
      roles: m.roles && m.roles.length > 0 ? m.roles : prev?.roles || [],
    };
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); // allowed: module/menu config — write-through cache synced from /api/system-config
  fetch("/api/system-config/module_config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(merged),
    credentials: "include",
  }).catch(() => {});
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function getVisibleModules(): Record<ModuleId, boolean> {
  const result = {} as Record<ModuleId, boolean>;
  for (const id of MODULE_IDS) {
    result[id] = isModuleVisible(id);
  }
  return result;
}

export function getVisibleMenuItems(): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const item of ALL_MENU_ITEMS) {
    result[item.route] = isMenuItemVisible(item.route);
  }
  return result;
}

export function saveMenuConfig(items: SavedMenuItem[]) {
  localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(items)); // allowed: module/menu config — write-through cache synced from /api/system-config
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function dispatchModuleConfigChanged() {
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

// ─── Sync caching: user-keyed + TTL (60s) ───────────────────────────────────
let _syncPending = false;
// The in-flight _doSync promise, so concurrent callers of syncConfigFromApi
// can AWAIT the same sync instead of returning early. Without this, a caller
// that arrives while a sync is mid-flight resolves before the permission
// caches are written — so UI that re-reads visibility right after (the sidebar)
// would render off a stale/empty snapshot.
let _syncInFlight: Promise<boolean> | null = null;

function getSyncCacheKey(): string {
  const user = getCurrentUserRole() || "anonymous";
  return `${user}`;
}

function isSyncFresh(): boolean {
  try {
    const raw = sessionStorage.getItem(SYNC_TS_KEY);
    if (!raw) return false;
    const { user, ts } = JSON.parse(raw);
    if (user !== getSyncCacheKey()) return false;
    return Date.now() - ts < 60_000; // 60-second TTL
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return false;
}

function markSyncFresh() {
  try {
    sessionStorage.setItem(
      SYNC_TS_KEY,
      JSON.stringify({ user: getSyncCacheKey(), ts: Date.now() }),
    );
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

/** Call on logout/login to force re-sync on next mount */
export function resetConfigSync() {
  try {
    sessionStorage.removeItem(SYNC_TS_KEY);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

async function migrateLocalStorageToApi(
  key: string,
  apiKey: string,
): Promise<void> {
  try {
    const local = localStorage.getItem(key); // allowed: module/menu config — one-time migration helper for write-through cache
    if (local) {
      const parsed = JSON.parse(local);
      if (Array.isArray(parsed) && parsed.length > 0) {
        await fetch(`/api/system-config/${apiKey}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed),
          credentials: "include",
        });
      }
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

/** Sync config from API (skipped if already synced within TTL for same user) */
export async function syncConfigFromApi(): Promise<void> {
  // Await an in-flight sync (started by us) so callers resolve only AFTER the
  // permission caches are written — the sidebar relies on this to recompute
  // visibility with the freshly-loaded per-company override.
  if (_syncInFlight) {
    await _syncInFlight.catch(() => {});
    return;
  }
  // A forceConfigSync() is running (it drives _doSync directly); don't double-sync.
  if (_syncPending) return;
  if (isSyncFresh()) return;
  _syncInFlight = _doSync();
  try {
    await _syncInFlight;
  } catch {
    /* _doSync swallows its own errors and resolves false */
  } finally {
    _syncInFlight = null;
  }
}

/** Force re-sync ignoring cache – call after admin saves permissions */
export async function forceConfigSync(): Promise<boolean> {
  if (_syncPending) return false;
  resetConfigSync();
  return _doSync();
}

async function _doSync(): Promise<boolean> {
  _syncPending = true;
  try {
    const [modRes, menuRes, roleRes, roleTableRes, myMenuRes] =
      await Promise.all([
        fetch("/api/system-config/module_config", { credentials: "include" }),
        fetch("/api/system-config/menu_config", { credentials: "include" }),
        fetch("/api/system-config/role_permissions", { credentials: "include" }),
        fetch("/api/role-permissions", { credentials: "include" }),
        // Per-company portal menu override for THIS user (resolved server-side;
        // returns { menuAccess: null } for users with no company / no override).
        fetch("/api/portal/my-menu-access", { credentials: "include" }),
      ]);

    let modData: any = null;
    let menuData: any = null;
    let roleData: any = null;
    let roleTableData: any[] | null = null;
    let roleConfigData: any[] | null = null;

    if (modRes.ok) modData = await modRes.json();
    if (menuRes.ok) menuData = await menuRes.json();

    // Prefer the structured role_permissions table; fall back to system_config blob
    if (roleTableRes.ok) {
      const tableRows: any[] = await roleTableRes.json();
      if (Array.isArray(tableRows) && tableRows.length > 0) {
        roleTableData = sanitizeRolePermissionRows(
          tableRows.map((r) => ({
            roleName: r.roleName,
            displayNameLao: r.displayNameLao,
            displayNameEn: r.displayNameEn,
            menuAccess: r.menuAccess ?? [],
            moduleAccess: r.moduleAccess ?? [],
            isSystem: r.isSystem,
          })),
        );
      }
    }
    if (roleRes.ok) {
      const cfg = await roleRes.json();
      if (Array.isArray(cfg) && cfg.length > 0) {
        roleConfigData = sanitizeRolePermissionRows(cfg);
      }
    }

    roleData = roleTableData ?? roleConfigData;

    if (!modData || !Array.isArray(modData) || modData.length === 0) {
      await migrateLocalStorageToApi(STORAGE_KEY, "module_config");
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(modData)); // allowed: module/menu config — write-through cache synced from /api/system-config
    }

    if (!menuData || !Array.isArray(menuData) || menuData.length === 0) {
      await migrateLocalStorageToApi(MENU_STORAGE_KEY, "menu_config");
    } else {
      localStorage.setItem(MENU_STORAGE_KEY, JSON.stringify(menuData)); // allowed: module/menu config — write-through cache synced from /api/system-config
    }

    if (roleData && Array.isArray(roleData)) {
      localStorage.setItem( // allowed: write-through permission caches — synced from /api/role-permissions
        ROLE_PERMS_KEY,
        JSON.stringify(sanitizeRolePermissionRows(roleData)),
      );
    }

    // Per-company portal menu override for the current user. Delivered through
    // the existing per-user override cache (USER_PERMS_KEY) so the visibility
    // helpers pick it up with no extra plumbing. An empty/absent override
    // clears the cache so the user reverts to their role baseline.
    try {
      const email = getCurrentUserEmail();
      if (email) {
        let override: MenuAccess[] = [];
        if (myMenuRes && myMenuRes.ok) {
          const body = await myMenuRes.json();
          if (Array.isArray(body?.menuAccess)) {
            override = sanitizeMenuAccess(body.menuAccess);
          }
        }
        saveUserPermissionsCache(
          override.length > 0 ? [{ email, menuAccess: override }] : [],
        );
      }
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }

    markSyncFresh();
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
    return true;
  } catch (err) {
    console.warn("[Ignored Error]", err);
    return false;
  } finally {
    _syncPending = false;
  }
}

export const MODULE_DISPLAY_NAMES: Record<
  ModuleId,
  { lo: string; en: string }
> = {
  dashboard: { lo: "ພາບລວມລະບົບ", en: "Dashboard" },
  company_concession: {
    lo: "ບໍລິສັດ ແລະ ໂຄງການສຳປະທານ",
    en: "Company & Concession Projects",
  },
  quota_permit: { lo: "ການຄຸ້ມຄອງແຮ່ທາດ", en: "Quota & Mineral Management" },
  production: { lo: "ການດຳເນີນງານໜ້າບໍ່ແຮ່", en: "Mining Operations" },
  revenue: { lo: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ", en: "Resource Calculation" },
  logistics: { lo: "ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ", en: "Logistics & Transport" },
  internal_admin: { lo: "ບໍລິຫານພາຍໃນ", en: "Internal Administration" },
  analytics: { lo: "ການວິເຄາະ ແລະ ລາຍງານ", en: "Analytics & Reporting" },
  data_integration: { lo: "ການເຊື່ອມຕໍ່ຂໍ້ມູນ", en: "Data Integration" },
  // ── ລາຍຮັບພາກລັດ sub-modules ──
  rev_tax: { lo: "ພາສີ", en: "Customs & Tax" },
  rev_royalty: { lo: "ອາກອນ / ຄ່າຊັບພະຍາກອນ", en: "Royalty / Resource Fees" },
  rev_resource: { lo: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fees" },
  rev_fees: { lo: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ", en: "Fees & Services" },
  rev_concession_fee: { lo: "ຄ່າສຳປະທານ", en: "Concession Fees" },
  rev_fines: { lo: "ຄ່າປັບໃໝ & ລາຍຮັບອື່ນໆ", en: "Fines & Other Revenue" },
};

export const SIDEBAR_MODULE_IDS: readonly ModuleId[] = [
  "dashboard",
  "company_concession",
  "quota_permit",
  "production",
  "revenue",
  "logistics",
  "internal_admin",
  "analytics",
  "data_integration",
  // ── ລາຍຮັບພາກລັດ sub-modules ──
  "rev_tax",
  "rev_royalty",
  "rev_resource",
  "rev_fees",
  "rev_concession_fee",
  "rev_fines",
] as const;

export {
  STORAGE_KEY,
  MENU_STORAGE_KEY,
  ROLE_PERMS_KEY,
  USER_PERMS_KEY,
  EVENT_NAME,
  MODULE_IDS,
};
