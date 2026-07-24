import { PORTAL_ROLE_MENU_ITEMS } from "./portalMenuCatalog";

// allowed: module/menu config — write-through cache synced from /api/system-config (Group A.5)
const STORAGE_KEY = "mts_module_config";
const MENU_STORAGE_KEY = "mts_menu_config";
// ROLE_PERMS_KEY / USER_PERMS_KEY are write-through caches populated by
// forceConfigSync() (reading /api/role-permissions) and by saveRolePermissionsCache()
// after every admin save. They serve as the synchronous read layer for the
// non-React permission engine (isMenuItemVisible, loadFirstVisibleRoute, etc.)
// which cannot use TanStack Query.
// TODO(A.7): When the permission engine is refactored to be async/hook-based,
// drop these keys entirely and read from the TanStack Query cache directly.
// Tracked: https://github.com/your-org/mts/issues/XXX
// allowed: write-through permission caches — synced from /api/role-permissions (Group A.7). See TODO above.
const ROLE_PERMS_KEY = "mts_role_permissions_cache";
const USER_PERMS_KEY = "mts_user_permissions_cache";
const EVENT_NAME = "mts_module_config_changed";
const SYNC_TS_KEY = "mts_config_sync_ts";

// One-time cleanup: remove any stale cache values written by an older code
// path that did not use the write-through pattern. forceConfigSync() will
// immediately refill both keys from the API on the next load cycle, so the
// flash window where permissions are unavailable is the same as without this.
// We only touch the cache keys here — NOT mts_module_config / mts_menu_config
// which are handled separately in Group A.5.
if (typeof window !== "undefined") {
  try {
    // Only wipe if the sync timestamp is absent (first load after upgrade).
    // If the timestamp is present the cache was populated by the current
    // write-through logic and is already fresh — leave it alone to avoid
    // an unnecessary permission flash on page reload.
    // Run this legacy-cache wipe EXACTLY ONCE per browser. The previous guard
    // read localStorage "mts_config_sync_ts" — but that freshness flag is only
    // ever written to sessionStorage (markSyncFresh), so it was ALWAYS absent
    // and this block wiped mts_role_permissions_cache on EVERY full page load.
    // Consequence: the Access-Control matrix (AccessManagementPanel) hydrated an
    // empty snapshot after a hard refresh — every permission looked unchecked —
    // and saving from there would overwrite every role with empty perms.
    const CLEANUP_FLAG = "mts_perm_cache_legacy_cleaned_v1";
    if (!localStorage.getItem(CLEANUP_FLAG)) {
      localStorage.removeItem("mts_role_permissions_cache"); // allowed: one-time legacy cleanup
      localStorage.removeItem("mts_user_permissions_cache"); // allowed: one-time legacy cleanup
      localStorage.setItem(CLEANUP_FLAG, "1"); // allowed: one-time legacy cleanup marker
    }
  } catch {
    /* ignore — storage may be unavailable in SSR or sandboxed contexts */
  }
}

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

/**
 * Which app surface(s) this menu item lives on. Used by the
 * RolePermissionsPage to scope-filter the permission tree so a Super
 * Admin can configure portal-side and admin-side permissions
 * independently.
 *
 *   "admin"  — mts-admin-v3 dashboard (this app)
 *   "portal" — mts-portal-v3 (company-facing)
 *   "mobile" — mts-app-v3 (field app, gov + company)
 *
 * A menu can appear in multiple apps (e.g. a Dashboard route shared
 * between admin and portal). Items without an explicit scope default
 * to ["admin"] in code that consumes this field.
 */
export type AppScope = "admin" | "portal" | "mobile";

/**
 * Resolve the effective app scope for a menu item. Items without an
 * explicit scope default to "admin only" since this codebase started
 * as an admin dashboard — making admin the safe default means tagging
 * new items as portal/mobile is opt-in.
 */
export function getMenuItemScope(item: MenuItemDef): AppScope[] {
  return item.scope && item.scope.length > 0 ? item.scope : ["admin"];
}

/**
 * Routes that companies need to access through the portal. Used as a
 * baseline tagging set when ALL_MENU_ITEMS is assembled — the actual
 * tagging happens inline on each entry. Listed here for review.
 */
const PORTAL_ROUTES = new Set<string>([
  "/company-management",
  "/concession-project",
  "/quota-management",
  "/resource-calculation",
  "/transport-manifest",
  "/licenses",
  "/labor-management",
  "/machinery-tracking",
  "/heavy-machinery",
  "/fleet-management",
  "/stockyard",
  "/mineral-market",
  "/reports",
]);

/**
 * Routes that gov officers + drivers hit on the mobile app. Drivers
 * scan QR / view permits; officers check trucks at checkpoints; field
 * inspectors log incidents.
 */
const MOBILE_ROUTES = new Set<string>([
  "/transport-manifest",
  "/checkpoint-officer",
  "/field-maps",
  "/incident-reports",
  "/machinery-tracking",
]);

/** Derive scope[] for a route from the baseline sets above. */
export function defaultScopeForRoute(route: string): AppScope[] {
  const scope: AppScope[] = ["admin"];
  if (PORTAL_ROUTES.has(route)) scope.push("portal");
  if (MOBILE_ROUTES.has(route)) scope.push("mobile");
  return scope;
}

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
  /**
   * Which app surface(s) this item lives on. Defaults to ["admin"]
   * when omitted — every current menu entry lives in the admin
   * dashboard. Set to ["portal"] for portal-only items, ["mobile"]
   * for mobile-only, or a combination for cross-surface routes.
   */
  scope?: AppScope[];
}

export type SidebarGroupId =
  | "overview"
  | "approval"
  | "company"
  | "quota"
  | "logistics"
  | "field_monitoring"
  | "revenue_integration"
  | "internal_admin"
  | "reporting"
  | "data_integration"
  | "website_management"
  | "sysadmin"
  | "portal_company"
  // Added later when SIDEBAR_GROUP_DEFS introduced a "ໜ້າວຽກຂອງຂ້ອຍ"
  // group — without this entry the AccessManagementPanel's GROUP_ICONS
  // map returned undefined for the group icon and crashed PermMatrix
  // with "Element type is invalid".
  | "my_workspace";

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
    // Operations Hub — the gov officer's working desk. Contains:
    //   · My Tasks (personal command center)
    //   · Approval Management (queue of items waiting for review)
    //   · Operations Report (summary of throughput)
    // The previous standalone "approval" group was folded in here so
    // related daily-work surfaces live under one heading.
    id: "my_workspace",
    labelLo: "ໜ່ວຍງານປະຕິບັດງານ",
    labelEn: "Operations Hub",
    badge: { bg: "#fdf2f8", text: "#db2777", border: "#fbcfe8" },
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
    id: "field_monitoring",
    labelLo: "ການຕິດຕາມການຂຸດຄົ້ນ",
    labelEn: "Mining Operations Monitoring",
    badge: { bg: "#f0fdf4", text: "#16a34a", border: "#bbf7d0" },
  },
  {
    id: "internal_admin",
    labelLo: "ບໍລິຫານພາຍໃນ",
    labelEn: "Internal Administration",
    badge: { bg: "#fef9ee", text: "#b45309", border: "#fde68a" },
  },
  {
    id: "reporting",
    labelLo: "ການລາຍງານ & AI",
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
    id: "website_management",
    labelLo: "ການຈັດການເວັບໄຊທ໌",
    labelEn: "Website Management",
    badge: { bg: "#eef2ff", text: "#4f46e5", border: "#c7d2fe" },
  },
  {
    id: "sysadmin",
    labelLo: "ຜູ້ດູແລລະບົບ",
    labelEn: "System Administration",
    badge: { bg: "#f5f3ff", text: "#7c3aed", border: "#ddd6fe" },
  },
  {
    id: "portal_company",
    labelLo: "ສິດທິ Portal ບໍລິສັດ",
    labelEn: "Company Portal",
    badge: { bg: "#eff6ff", text: "#2563eb", border: "#bfdbfe" },
  },
];

export const ALL_MENU_ITEMS: MenuItemDef[] = [
  // NOTE: the old "Company Portal" placeholder menus (/portal/dashboard,
  // /portal/projects, /portal/requests, /portal/payments) were removed
  // (2026-07-07). They never mapped to real MTS-Portal pages and the portal
  // ignored role menu_access for company routes anyway. Company-portal menu
  // visibility is now managed by CompanyMenuAccessPanel (all-companies default
  // in system_config `portal_company_menu_default` + per-company override in
  // companies.menu_access), NOT by this role-permission matrix.
  // ── Overview / Dashboard ──
  {
    route: "/",
    nameLao: "ພາບລວມທັງໝົດ",
    nameEn: "System Overview",
    moduleId: "dashboard",
    groupId: "overview",
  },
  {
    route: "/government-revenue",
    nameLao: "ລາຍຮັບລັດຖະບານ (ພາບລວມ)",
    nameEn: "Government Revenue (Overview)",
    moduleId: "dashboard",
    groupId: "overview",
  },
  {
    route: "/system-flow",
    nameLao: "ແຜນຜັງລະບົບ",
    nameEn: "System Flow Diagram",
    moduleId: "dashboard",
    groupId: "sysadmin",
  },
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
    nameLao: "ຄ່າທຳນຽມ",
    nameEn: "Fees",
    moduleId: "rev_fees",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/services",
    nameLao: "ຄ່າບໍລິການ",
    nameEn: "Services",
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
    nameLao: "ຄ່າປັບໃໝ",
    nameEn: "Fines",
    moduleId: "rev_fines",
    groupId: "overview",
    isSubItem: true,
  },
  {
    route: "/other-revenue",
    nameLao: "ລາຍຮັບອື່ນໆ",
    nameEn: "Other Revenue",
    moduleId: "rev_fines",
    groupId: "overview",
    isSubItem: true,
  },

  // ── ໜ່ວຍງານປະຕິບັດງານ (Operations Hub) ──
  // The gov officer's daily working desk. Three sibling surfaces:
  //   · My Tasks         — personal command-center (pending actions,
  //                        AI alerts, project portfolio)
  //   · Approval         — queue of items waiting for officer review
  //   · Operations Report— summary of throughput / output for the unit
  // The previous standalone "approval" group was folded in here so all
  // daily-work surfaces live under one heading.
  {
    // Route migrated from /my-workspace → /tasks; the old path is
    // preserved as a redirect in App.tsx so existing bookmarks resolve.
    route: "/tasks",
    nameLao: "ໜ້າວຽກ",
    nameEn: "Task",
    moduleId: "dashboard",
    groupId: "my_workspace",
  },
  {
    route: "/approval-management",
    nameLao: "ການອະນຸມັດ",
    nameEn: "Approval Management",
    moduleId: "internal_admin",
    groupId: "my_workspace",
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
    route: "/labor-management",
    nameLao: "ຈັດການແຮງງານ",
    nameEn: "Labor Management",
    moduleId: "company_concession",
    subSection: "concession",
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
  // ── ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ ──
  // Order matches the operational flow:
  //   1. issue movement permit
  //   2. issue transport manifest
  //   3. checkpoint clearance
  //   4. fleet (vehicles) management
  //   5. heavy machinery management
  // /monitoring-inspection removed from the admin (2026-07) — see
  // REMOVED_ROUTES in RoutePermissionGuard.
  {
    // Registered so the permission engine can gate it; was previously absent
    // from ALL_MENU_ITEMS and therefore leaked (default-visible) to every role
    // (e.g. it showed for transport_director even when only fleet was granted).
    route: "/mineral-quality-control",
    nameLao: "ກວດຄຸນນະພາບແຮ່ທາດ",
    nameEn: "Mineral Quality Control",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  {
    route: "/transport-manifest",
    nameLao: "ຕິດຕາມພາຫະນະຂົນສົ່ງ",
    nameEn: "Transport Manifest (QR)",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
  // Transport-company logistics pages (Phase 2). Keep in sync with the portal
  // moduleConfig + CompanyMenuAccessPanel transport catalog.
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
  {
    route: "/checkpoint-officer",
    nameLao: "ຕິດຕາມການສົ່ງອອກ",
    nameEn: "Export Tracking",
    moduleId: "logistics",
    subSection: "movement",
    groupId: "logistics",
  },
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
    nameLao: "ການຄຸ້ມຄອງຊັບສິນ",
    nameEn: "Asset Management",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "logistics",
  },
  // ── ການຕິດຕາມການຂຸດຄົ້ນ (Field Monitoring) ──
  {
    route: "/fleet-management",
    nameLao: "ຄຸ້ມຄອງພາຫະນະ ແລະ ຄົນຂັບ",
    nameEn: "Vehicle & Driver Hub",
    moduleId: "logistics",
    groupId: "field_monitoring",
  },
  {
    route: "/field-maps",
    nameLao: "ແຜນທີ່ GIS ໂຄງການ",
    nameEn: "Project GIS Maps",
    moduleId: "logistics",
    groupId: "field_monitoring",
  },
  {
    // Registered so it can be gated to IT/admin only (was leaking to all roles).
    route: "/website-management",
    nameLao: "ຈັດການເນື້ອຫາເວັບໄຊທ໌",
    nameEn: "Website Management",
    moduleId: "internal_admin",
    groupId: "website_management",
  },
  {
    route: "/iot-monitoring",
    nameLao: "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM",
    nameEn: "WIM Control Center",
    moduleId: "logistics",
    subSection: "monitoring",
    groupId: "field_monitoring",
  },
  {
    route: "/cctv-center",
    nameLao: "ສູນລວມກ້ອງວົງຈອນປິດ",
    nameEn: "CCTV Control Center",
    moduleId: "logistics",
    subSection: "monitoring",
    groupId: "field_monitoring",
  },
  {
    route: "/drone-monitoring",
    nameLao: "ຕິດຕາມການຂຸດຄົ້ນດ້ວຍ Drone",
    nameEn: "Drone Monitoring Hub",
    moduleId: "quota_permit",
    groupId: "field_monitoring",
  },
  {
    route: "/transport-route-tracking",
    nameLao: "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ",
    nameEn: "Transport Route Tracking",
    moduleId: "logistics",
    subSection: "monitoring",
    groupId: "field_monitoring",
  },
  {
    route: "/stockyard",
    nameLao: "ລານພັກແຮ່ທາດ",
    nameEn: "Mineral Stockyard",
    moduleId: "logistics",
    subSection: "vehicle",
    groupId: "field_monitoring",
  },
  {
    // Inventory module — sits between production monitoring and the
    // stockyard so the Producer → Storage → Sale workflow reads top-down.
    // Module id aligned with production so company roles that already have
    // production access automatically inherit Inventory.
    route: "/mineral-ledger",
    nameLao: "ບັນຊີແຮ່ທາດ",
    nameEn: "Mineral Ledger",
    moduleId: "production",
    subSection: "monitoring",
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
    moduleId: "analytics",
    groupId: "reporting",
  },
  {
    route: "/ai-knowledge",
    nameLao: "ຄຸ້ມຄອງຄວາມຮູ້ AI",
    nameEn: "AI Knowledge Management",
    moduleId: "internal_admin",
    groupId: "sysadmin",
  },
  {
    route: "/alarm",
    nameLao: "ລະບົບແຈ້ງເຕືອນ",
    nameEn: "Notification & Alerts",
    moduleId: "analytics",
    groupId: "reporting",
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
    route: "/document-templates",
    nameLao: "ຈັດການເທັມເພຼດເອກະສານ",
    nameEn: "Document Templates",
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
  "/mineral-movement-tracking": "/resource-calculation",
  "/sales-declaration": "/mineral-quality-control",
  "/annual-plan-review": "/quota-management",
  "/annual-plan-certificate-register": "/quota-management",
  "/quality-inspection-review": "/mineral-quality-control",
  "/quality-inspection-execution": "/mineral-quality-control",
  "/transport-movement-review": "/transport-manifest",
  "/workflow-monitoring": "/resource-calculation",
  "/checkpoint-clearance": "/checkpoint-officer",
  "/workflow-v2-ops": "/resource-calculation",
  "/workflow-v2-readiness": "/resource-calculation",
  "/role-permissions": "/user-settings",
  "/royalty-revenue": "/royalty-calculation",
  "/org-structure": "/organization",
};

const NAVIGABLE_ROUTE_ALIASES: Record<string, string> = {
  "/royalty-calculation": "/royalty-revenue",
};

export function normalizeMenuRoute(route: string): string {
  return MENU_ROUTE_ALIASES[route] ?? route;
}

function toNavigableRoute(route: string): string {
  return NAVIGABLE_ROUTE_ALIASES[route] ?? route;
}

const ACTIVE_MENU_ROUTES = new Set(ALL_MENU_ITEMS.map((item) => item.route));
const ROLE_PERMISSION_MENU_ITEMS: { route: string }[] = [
  ...ALL_MENU_ITEMS,
  ...PORTAL_ROLE_MENU_ITEMS.filter((item) => !ACTIVE_MENU_ROUTES.has(item.route)),
];
const ROLE_PERMISSION_ROUTES = new Set(
  ROLE_PERMISSION_MENU_ITEMS.map((item) => item.route),
);

function sanitizeMenuAccess(menuAccess: unknown): MenuAccess[] {
  if (!Array.isArray(menuAccess)) return [];

  const byRoute = new Map<string, MenuAccess>();
  for (const item of menuAccess) {
    const raw = item as Partial<MenuAccess> & { route?: unknown };
    const route = normalizeMenuRoute(String(raw?.route ?? ""));
    if (!ROLE_PERMISSION_ROUTES.has(route)) continue;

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

  return ROLE_PERMISSION_MENU_ITEMS.map((item) => byRoute.get(item.route)).filter(
    (item): item is MenuAccess => Boolean(item),
  );
}

function sanitizeRolePermissionRows(rows: unknown): any[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row: any) => ({
    ...row,
    menuAccess: sanitizeMenuAccess(row?.menuAccess),
    permissionKeys: Array.isArray(row?.permissionKeys)
      ? Array.from(
          new Set(
            row.permissionKeys
              .filter((key: unknown): key is string => typeof key === "string")
              .map((key: string) => key.trim())
              .filter(Boolean),
          ),
        )
      : [],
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
  ກົມຂົນສົ່ງ: "transport_director",
  "Transport Authority": "transport_director",
  ບໍລິສັດຂົນສົ່ງ: "transport_company",
  "Transport Company": "transport_company",
  "ພະນັກງານ WIM": "wim_officer",
  "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM": "wim_officer",
  "WIM Officer": "wim_officer",
  ບໍລິສັດ: "company_user",
  ຜູ້ໃຊ້ຂອງບໍລິສັດ: "company_user",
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

  const allRoles = loadRolePermissions();

  // 1. Exact roleName match — highest priority
  const exactMatch = allRoles.find(
    (role: any) => role?.roleName === normalized,
  );
  if (exactMatch?.roleName) return exactMatch.roleName;

  // 2. Match by displayName — if multiple roles share the same display
  //    name, prefer the custom role (starts with "custom_") because custom
  //    roles represent specific permission sets created by the admin, while
  //    built-in roles with the same label may have broader defaults.
  const displayMatches = allRoles.filter(
    (role: any) =>
      role?.displayNameLao === normalized ||
      role?.displayNameEn === normalized,
  );
  if (displayMatches.length > 0) {
    const customMatch = displayMatches.find((r: any) =>
      String(r.roleName ?? "").startsWith("custom_"),
    );
    return (customMatch ?? displayMatches[0]).roleName;
  }

  const mapped = ROLE_MAP[normalized];
  if (mapped) return mapped;

  return normalized;
}

// A stored roleKey that ROLE_MAP maps to a DIFFERENT id is a raw alias that
// leaked into mts_auth before it was resolved — treat it as stale so the
// session re-resolves to the canonical key instead of sticking to a dead
// placeholder row (see the portal "company" lockout, 2026-07-07).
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
        // Built-in role keys are always trusted.
        if (isBuiltInRoleKey(parsed.roleKey)) return parsed.roleKey;

        // Custom role keys (set at login time by buildAuthUser) are trusted
        // even when the role-permissions cache is empty. The cache may not
        // have loaded yet (async sync) and falling through to displayName
        // resolution risks matching a DIFFERENT role that shares the same
        // display label (e.g. tax_director vs custom_ກົມສ່ວຍສາອາກອນ_*).
        if (parsed.roleKey.startsWith("custom_")) {
          const cache = loadRolePermissions();
          // If cache is populated, verify the key still exists.
          if (cache.length === 0) return parsed.roleKey; // trust — cache not loaded yet
          const exists = cache.some(
            (r: { roleName?: string }) => r?.roleName === parsed.roleKey,
          );
          if (exists) return parsed.roleKey;
          // Key no longer exists → fall through to re-resolve
        } else {
          // Non-built-in, non-custom key (unlikely but safe fallback)
          const exists = loadRolePermissions().some(
            (r: { roleName?: string }) => r?.roleName === parsed.roleKey,
          );
          if (exists) return parsed.roleKey;
        }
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
  "customs_director",
  "transport_director",
  "transport_company",
  "wim_officer",
  "minister",
  "vice_minister",
  "director_general",
  "deputy_director",
  "section_head",
  "technical_analyst",
  "import_export_head",
  "applicant",
  "company_user",
  "gov",
]);

function isBuiltInRoleKey(key: string): boolean {
  return BUILT_IN_ROLE_KEYS.has(key);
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
    // config-sync event; re-resolving from the RAW role label can downgrade
    // a correctly-resolved key back to an alias/placeholder row name. Only
    // re-resolve when the stored key is missing, unknown (custom role
    // deleted/renamed), or itself a stale alias.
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
  // win — so a placeholder row sharing the raw label could shadow the real
  // role's row purely on row order.
  const myRole =
    allRoles.find((r: any) => r.roleName === roleKey) ??
    allRoles.find((r: any) => ROLE_MAP[r.roleName] === roleKey) ??
    allRoles.find((r: any) => r.roleName === role);
  if (!myRole || !myRole.menuAccess) return null;
  return sanitizeMenuAccess(myRole.menuAccess);
}

// Reads the currently logged-in user's role color from the same
// write-through cache the Access Control page saves to (ROLE_PERMS_KEY),
// so the topbar/profile-panel role chips reflect a saved custom color
// instead of a hardcoded Tailwind class.
export function getCurrentUserRoleColor(): string | null {
  const role = getCurrentUserRole();
  const roleKey = getCurrentRoleKey();
  const allRoles = loadRolePermissions();
  const myRole =
    allRoles.find((r: any) => r.roleName === roleKey) ??
    allRoles.find((r: any) => ROLE_MAP[r.roleName] === roleKey) ??
    allRoles.find((r: any) => r.roleName === role);
  return myRole?.color || null;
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
  // Transport Authority (ກົມຂົນສົ່ງ) — logistics/transport module only. The real
  // per-route visibility comes from role_permissions.menu_access (seeded); this
  // is just the pre-cache fallback so the sidebar isn't dark on first paint.
  transport_director: ["dashboard", "logistics"],
  // Private transport companies manage their own large trucks, drivers, GPS,
  // and assigned manifests. Route-level access is still DB-driven.
  transport_company: ["dashboard", "logistics"],
  // WIM Officer gets only /monitoring-inspection?tab=in-transit&content=wim
  // from role_permissions.menu_access (the WIM page moved under logistics).
  wim_officer: ["logistics"],
  company_user: [
    "dashboard",
    "company_concession",
    "quota_permit",
    "production",
  ],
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
  // Only super_admin is god-mode. admin (ກົມໄອທີ / IT) falls through to the
  // per-route matrix — a module shows when ≥1 of its routes is granted canView.
  // When the cache isn't loaded yet, the ROLE_DEFAULT_MODULES.admin fallback
  // (= ALL_MODULE_IDS) below keeps a fresh admin login from going dark.
  if (roleKey === "super_admin") return true;

  if (mod && roleKey) {
    const roleEntry = mod.roles?.find((r) => r.roleId === roleKey);
    // An explicit module-level DISABLE for this role always hides. An
    // explicit ENABLE must NOT short-circuit past the per-route matrix —
    // otherwise Module Management grants would resurrect sections whose
    // menus were all unticked in Access Control. Enabled falls through.
    if (roleEntry !== undefined && !roleEntry.enabled) {
      return false;
    }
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

  if (!isModuleVisible(menuDef.moduleId)) return false;

  const saved = loadSavedMenuItems();
  const item = saved.find((m) => m.route === normalizedRoute);
  if (item && !item.enabled) return false;

  const roleKey = getCurrentRoleKey();
  // Only super_admin is god-mode. admin (ກົມໄອທີ / IT) is now matrix-driven so
  // its sidebar reflects exactly the routes ticked in Access Control. The route
  // guard keeps a direct-URL safety net for /user-settings so an admin can't
  // lock themselves out of the permission editor.
  if (roleKey === "super_admin") return true;

  if (item && roleKey) {
    const roleEntry = item.roles?.find((r) => r.roleId === roleKey);
    if (roleEntry && !roleEntry.enabled) return false;
  }

  // Check user-specific permission overrides first
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (auth) {
      const { email } = JSON.parse(auth);
      const userPerms = getUserMenuAccess(email);
      if (userPerms) {
        const ma = userPerms.find((a) => a.route === normalizedRoute);
        if (ma !== undefined) return ma.canView;
      }
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }

  const roleAccess = getCurrentRoleMenuAccess();
  if (roleAccess) {
    const ma = roleAccess.find((a) => a.route === normalizedRoute);
    if (ma !== undefined) return ma.canView;
    // Route is known to ALL_MENU_ITEMS but the current role has no
    // permission entry for it — treat as no-access.
    return false;
  }

  // roleAccess is null: the role was not found in cache, or its menuAccess
  // field is missing/null. Fail CLOSED — refusing to render the menu is
  // safer than leaking access to a role we don't have config for.
  // Super-admin already short-circuited above (line ~1109).
  return false;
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
  "/alarm",
]);

/** True when the route has a real <Route> in App.tsx (not a planned placeholder).
 *  Used by the System Flow Diagram's "open this page" button. */
export function isRouteImplemented(route: string): boolean {
  return !PLACEHOLDER_ROUTES.has(route);
}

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
  }).catch(() => { });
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
    const local = localStorage.getItem(key); // allowed: one-time legacy cleanup — migrates old LS data to API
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
  if (_syncPending) return;
  if (isSyncFresh()) return;
  await _doSync();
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
    const [modRes, menuRes, roleRes, roleTableRes] = await Promise.all([
      fetch("/api/system-config/module_config", { credentials: "include" }),
      fetch("/api/system-config/menu_config", { credentials: "include" }),
      fetch("/api/system-config/role_permissions", { credentials: "include" }),
      fetch("/api/role-permissions", { credentials: "include" }),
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
            permissionKeys: r.permissionKeys ?? [],
            isSystem: r.isSystem,
            color: r.color ?? null,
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
  revenue: { lo: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ", en: "Mineral Movement Tracking" },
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
