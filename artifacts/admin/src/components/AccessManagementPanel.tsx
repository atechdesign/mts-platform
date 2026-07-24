import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  ShieldCheckIcon,
  ShieldIcon,
  EyeIcon,
  PlusCircleIcon,
  PencilIcon,
  Trash2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  SaveIcon,
  RefreshCwIcon,
  LockIcon,
  CheckIcon,
  MinusIcon,
  ZapIcon,
  UsersIcon,
  InfoIcon,
  LayoutDashboardIcon,
  Building2Icon,
  PackageIcon,
  CalculatorIcon,
  TruckIcon,
  UsersRoundIcon,
  BarChart3Icon,
  LinkIcon,
  LandmarkIcon,
  ReceiptIcon,
  WalletIcon,
  GavelIcon,
  BadgeCheckIcon,
  SearchIcon,
  XIcon,
  PlusIcon,
  ArrowRightLeftIcon,
  AlertTriangleIcon,
  Loader2Icon,
  ChevronUpIcon,
  PaletteIcon,
  UserPlusIcon,
  NavigationIcon,
  GlobeIcon,
  BriefcaseIcon,
} from "lucide-react";
import {
  ALL_MENU_ITEMS,
  SIDEBAR_GROUP_DEFS,
  ROLE_LABEL_TO_ID,
  forceConfigSync,
  EVENT_NAME,
  ROLE_PERMS_KEY,
  type MenuAccess,
  type SidebarGroupId,
} from "@/lib/moduleConfig";
import {
  PORTAL_ROLE_MENU_GROUPS,
  PORTAL_ROLE_MENU_ITEMS,
} from "@/lib/portalMenuCatalog";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────
type ActionKey =
  | "canView"
  | "canCreate"
  | "canEdit"
  | "canDelete"
  | "canApprove";
type PermMap = Record<string, Record<ActionKey, boolean>>;

type RoleDef = {
  id: string;
  labelLo: string;
  labelEn: string;
  icon: React.ElementType;
  color: string;
  locked?: boolean;
  isCustom?: boolean;
  description?: string;
};

type StoredRoleRow = {
  roleName: string;
  displayNameLao?: string;
  displayNameEn?: string;
  isSystem?: boolean;
  menuAccess?: MenuAccess[];
  permissionKeys?: string[];
  /** Hex colour saved via the role-color picker (role_permissions.color). */
  color?: string | null;
};

export interface AMPUser {
  id?: number | string;
  name: string;
  role: string;
  email: string;
  status?: string;
  department?: string;
  /** system_users.profile_image — shown instead of the initials avatar
   *  whenever present (role-member list + the "Add Users to Role" modal). */
  profileImage?: string | null;
}

interface AccessManagementPanelProps {
  allUsers: AMPUser[];
  loadingUsers: boolean;
  onUsersReload: () => void;
  // Role scope tab is controlled by the parent so its tab strip can live in
  // the page toolbar (above this panel) rather than inside it.
  roleScope: "internal" | "portal";
  onRoleScopeChange: (scope: "internal" | "portal") => void;
  // Reports how many roles are visible for the current scope so the parent's
  // header badge can stay in sync with the role list shown here.
  onDisplayedRolesCountChange?: (count: number) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────
// Roles are 100% DB-driven — no hardcoded list, no localStorage overrides.
// All identity (id, labels, color) comes from the role_permissions table via
// /api/role-permissions. The only protected operation is DELETE on
// "super_admin" at the API layer; the UI itself imposes no role-name rules.

const IDX_COLORS = [
  "#4f46e5",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#ef4444",
  "#6366f1",
  "#14b8a6",
  "#a855f7",
  "#f43f5e",
];

const GRANULAR_PERMISSION_ITEMS = [
  {
    key: "annual_plan.minister_register.read",
    labelLo: "ອ່ານທະບຽນໃບຢັ້ງຢືນແຜນປະຈຳປີ",
    labelEn: "Read annual plan certificate register",
    descriptionLo:
      "ອະນຸຍາດໃຫ້ເປີດໜ້າທະບຽນໃບຢັ້ງຢືນ Flow 01 ແບບອ່ານຢ່າງດຽວ",
    descriptionEn:
      "Allows read-only access to the Flow 01 annual plan certificate register",
  },
  {
    key: "checkpoint.template.configure",
    labelLo: "ຈັດການ Template ດ່ານກວດ",
    labelEn: "Manage checkpoint templates",
    descriptionLo:
      "ອະນຸຍາດໃຫ້ເຫັນ/ສ້າງ/ແກ້ໄຂ checklist template ຂອງ Flow 06",
    descriptionEn:
      "Allows viewing, creating and editing Flow 06 checkpoint checklist templates",
  },
] as const;
const SPECIAL_ROUTES = new Set([
  "/government-revenue",
  "/royalty-calculation",
  "/customs",
  "/tax-collection",
  "/fees-services",
  "/concession-fee",
  "/fines-penalties",
]);

// ─── Sidebar-based group structure ─────────────────────────────────────────────
type SBItem = {
  route: string;
  nameLao: string;
  nameEn: string;
  isSubItem?: boolean;
};
type SBGroup = {
  id: string;
  labelLo: string;
  labelEn: string;
  icon: React.ElementType;
  badge: { bg: string; text: string; border: string };
  items: SBItem[];
};

// ─── Sidebar groups (assembled from moduleConfig) ────────────────────────────
// SIDEBAR_GROUPS is now derived from a single source of truth — every checkbox
// row comes from ALL_MENU_ITEMS filtered by `groupId`, and every group's label
// + colour palette comes from SIDEBAR_GROUP_DEFS. Both live in moduleConfig.ts,
// so adding a new menu item there immediately makes it appear in this UI as
// well — no more "I ticked 100% but the menu still doesn't show" drift.

const GROUP_ICONS: Record<SidebarGroupId, React.ElementType> = {
  overview: LayoutDashboardIcon,
  approval: BadgeCheckIcon,
  company: Building2Icon,
  quota: PackageIcon,
  logistics: TruckIcon,
  field_monitoring: NavigationIcon,
  revenue_integration: LandmarkIcon,
  internal_admin: UsersRoundIcon,
  reporting: BarChart3Icon,
  data_integration: LinkIcon,
  website_management: GlobeIcon,
  sysadmin: ShieldCheckIcon,
  portal_company: Building2Icon,
  // "ໜ່ວຍງານປະຕິບັດງານ" (Operations Hub) — renamed from My Workspace.
  // BriefcaseIcon is the ERP-standard glyph for "operations / daily work".
  my_workspace: BriefcaseIcon,
};

function computeSidebarGroups(): SBGroup[] {
  const isLao = (s: string) => s; // language pivot is done at render time
  void isLao;
  const groups: SBGroup[] = SIDEBAR_GROUP_DEFS.map((def) => ({
    id: def.id,
    labelLo: def.labelLo,
    labelEn: def.labelEn,
    icon: GROUP_ICONS[def.id],
    badge: def.badge,
    items: ALL_MENU_ITEMS.filter((m) => m.groupId === def.id).map((m) => ({
      route: m.route,
      nameLao: m.nameLao,
      nameEn: m.nameEn,
      ...(m.isSubItem ? { isSubItem: true } : {}),
    })),
  }));

  // Safety net: anything in ALL_MENU_ITEMS that doesn't declare a groupId
  // ends up here so it still gets a checkbox rather than silently saving as
  // canView=false and disappearing from the sidebar.
  const placed = new Set<string>();
  for (const g of groups) for (const it of g.items) placed.add(it.route);
  const orphans = ALL_MENU_ITEMS.filter((m) => !placed.has(m.route));
  if (orphans.length > 0) {
    groups.push({
      id: "misc",
      labelLo: "ອື່ນໆ",
      labelEn: "Other",
      icon: PackageIcon,
      badge: { bg: "#f1f5f9", text: "#475569", border: "#cbd5e1" },
      items: orphans.map((m) => ({
        route: m.route,
        nameLao: m.nameLao,
        nameEn: m.nameEn,
        ...(m.isSubItem ? { isSubItem: true } : {}),
      })),
    });
  }
  return groups.filter((group) => group.items.length > 0);
}

const SIDEBAR_GROUPS: SBGroup[] = computeSidebarGroups();

// A role is a "Company Portal" role when its id references company/portal/
// operator (company_admin, operator, portal_custom_*, …). Module-scope so both
// the component and serialize() classify roles the same way.
function roleIsPortal(id: string): boolean {
  return /company|portal|operator/i.test(id);
}

// ── Company-Portal role matrix groups ──
// The portal_company SIDEBAR group is deliberately item-less (portal menus moved
// to CompanyMenuAccessPanel in 2026-07). Company-portal ROLES, however, DO drive
// portal visibility now (role_permissions.menu_access, honored by
// GET /api/portal/my-menu-access). So build the portal role matrix from the
// shared portal catalog — the exact routes the portal resolves against — rather
// than the empty portal_company group.
const PORTAL_GROUP_ICONS: Record<string, React.ElementType> = {
  company: Building2Icon,
  production: PackageIcon,
  sales: ReceiptIcon,
  transport: NavigationIcon,
};
const PORTAL_GROUP_BADGES: Record<
  string,
  { bg: string; text: string; border: string }
> = {
  company: { bg: "#eff6ff", text: "#2563eb", border: "#bfdbfe" },
  production: { bg: "#f5f3ff", text: "#7c3aed", border: "#ddd6fe" },
  sales: { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" },
  transport: { bg: "#ecfeff", text: "#0e7490", border: "#a5f3fc" },
};
const PORTAL_SB_GROUPS: SBGroup[] = PORTAL_ROLE_MENU_GROUPS.map((g) => ({
  id: g.id as SidebarGroupId,
  labelLo: g.lo,
  labelEn: g.en,
  icon: PORTAL_GROUP_ICONS[g.id] ?? Building2Icon,
  badge: PORTAL_GROUP_BADGES[g.id] ?? {
    bg: "#eff6ff",
    text: "#2563eb",
    border: "#bfdbfe",
  },
  items: g.items.map((it) => ({
    route: it.route,
    nameLao: it.lo,
    nameEn: it.en,
  })),
}));

const ACTIONS: {
  key: ActionKey;
  labelLo: string;
  labelEn: string;
  icon: React.ElementType;
  color: string;
}[] = [
  {
    key: "canView",
    labelLo: "ເບິ່ງ",
    labelEn: "View",
    icon: EyeIcon,
    color: "text-indigo-600",
  },
  {
    key: "canCreate",
    labelLo: "ສ້າງ",
    labelEn: "Create",
    icon: PlusCircleIcon,
    color: "text-emerald-600",
  },
  {
    key: "canEdit",
    labelLo: "ແກ້ໄຂ",
    labelEn: "Edit",
    icon: PencilIcon,
    color: "text-amber-600",
  },
  {
    key: "canDelete",
    labelLo: "ລຶບ",
    labelEn: "Delete",
    icon: Trash2Icon,
    color: "text-red-600",
  },
  {
    key: "canApprove",
    labelLo: "ພິເສດ",
    labelEn: "Special",
    icon: ZapIcon,
    color: "text-violet-600",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getInitials(name: string) {
  const p = name.trim().split(/\s+/);
  return p.length === 1
    ? p[0].slice(0, 2).toUpperCase()
    : (p[0][0] + p[p.length - 1][0]).toUpperCase();
}
function avColor(_role: string, idx = 0) {
  return IDX_COLORS[idx % IDX_COLORS.length];
}
// `portal` prefixes the id with "portal_custom_" so the new role classifies as
// a Company-Portal role (isPortalRoleId matches /company|portal|operator/) and
// shows up in the portal scope instead of leaking into the Internal list.
function slugify(name: string, portal = false) {
  return (
    (portal ? "portal_custom_" : "custom_") +
    name
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_ກ-ໝ]/g, "")
      .slice(0, 32) +
    "_" +
    Date.now().toString(36)
  );
}

// All new/unseeded roles start with zero permissions. The admin grants what
// they need from there — no role-specific defaults are baked in anymore.
function buildDefault(_roleId?: string): PermMap {
  const res: PermMap = {};
  for (const item of ALL_MENU_ITEMS) {
    res[item.route] = {
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canApprove: false,
    };
  }
  return res;
}

function loadStored(): Record<string, PermMap> {
  const rows = loadStoredRoleRows();
  if (rows.length === 0) return {};
  const out: Record<string, PermMap> = {};
  for (const entry of rows) {
    const pm: PermMap = {};
    for (const ma of entry.menuAccess ?? [])
      pm[ma.route] = {
        // Missing flags hydrate as DENIED — the matrix must never show (or
        // later save) a grant the stored row doesn't explicitly contain.
        canView: ma.canView ?? false,
        canCreate: ma.canCreate ?? false,
        canEdit: ma.canEdit ?? false,
        canDelete: ma.canDelete ?? false,
        canApprove: ma.canApprove ?? false,
      };
    if (entry.roleName) out[entry.roleName] = pm;
  }
  return out;
}

function normalizePermissionKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((key): key is string => typeof key === "string")
        .map((key) => key.trim())
        .filter(Boolean),
    ),
  );
}

function loadStoredPermissionKeys(
  rows = loadStoredRoleRows(),
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const row of rows) {
    if (!row?.roleName) continue;
    out[row.roleName] = normalizePermissionKeys(row.permissionKeys);
  }
  return out;
}

function loadStoredRoleRows(): StoredRoleRow[] {
  try {
    const raw = localStorage.getItem(ROLE_PERMS_KEY); // allowed: write-through permission caches — synced from /api/role-permissions
    if (raw) {
      const arr = JSON.parse(raw) as StoredRoleRow[];
      if (Array.isArray(arr)) return arr.filter((row) => !!row?.roleName);
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

function saveStoredRoleRows(rows: StoredRoleRow[]) {
  localStorage.setItem(ROLE_PERMS_KEY, JSON.stringify(rows)); // allowed: write-through permission caches — synced from /api/role-permissions
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

function resolveRoleId(roleValue: string, roles: RoleDef[]): string {
  const normalized = roleValue?.trim();
  if (!normalized) return roleValue;
  const matched = roles.find(
    (role) =>
      role.id === normalized ||
      role.labelLo === normalized ||
      role.labelEn === normalized,
  );
  return matched?.id ?? ROLE_LABEL_TO_ID[normalized] ?? normalized;
}

function resolveRoleLabel(
  roleValue: string,
  roles: RoleDef[],
  isLo: boolean,
): string {
  const resolvedId = resolveRoleId(roleValue, roles);
  const role = roles.find((item) => item.id === resolvedId);
  if (role) return isLo ? role.labelLo : role.labelEn;
  return roleValue;
}

function readCurrentSessionRoleId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { role?: string; roleKey?: string };
    if (typeof parsed.roleKey === "string" && parsed.roleKey.trim()) {
      return parsed.roleKey.trim();
    }
    if (typeof parsed.role === "string" && parsed.role.trim()) {
      return parsed.role.trim();
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return null;
}

function serialize(
  allPerms: Record<string, PermMap>,
  allPermissionKeys: Record<string, string[]>,
  allRoles: RoleDef[],
  onlyRoleIds?: Set<string>,
) {
  return allRoles
    .filter((r) => !r.locked)
    .filter((r) => !onlyRoleIds || onlyRoleIds.has(r.id))
    .map((role) => {
      const rolePerms = allPerms[role.id];
      const missingRoutePerm = {
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
      };

      // Portal roles are stored + honored over the PORTAL route set (the routes
      // GET /api/portal/my-menu-access resolves against). Internal roles use the
      // admin catalog. Serializing a portal role over ALL_MENU_ITEMS would drop
      // portal-only routes (e.g. /company-wallet, /transport-queue).
      const catalogItems: { route: string }[] = roleIsPortal(role.id)
        ? PORTAL_ROLE_MENU_ITEMS
        : ALL_MENU_ITEMS;

      return {
        roleName: role.id,
        permissionKeys: normalizePermissionKeys(allPermissionKeys[role.id] ?? []),
        menuAccess: catalogItems.map((item) => {
          const pm =
            rolePerms?.[item.route] ??
            (rolePerms ? missingRoutePerm : buildDefault(role.id)[item.route]) ??
            missingRoutePerm;
          return {
            route: item.route,
            canView: pm.canView,
            canCreate: pm.canCreate,
            canEdit: pm.canEdit,
            canDelete: pm.canDelete,
            canApprove: pm.canApprove,
            canExport: pm.canView,
          } as MenuAccess;
        }),
      };
    });
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────
function TCheck({
  state,
  onChange,
  disabled,
}: {
  state: "all" | "some" | "none";
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`w-[17px] h-[17px] rounded-[4px] border-2 flex items-center justify-center transition-all shrink-0
        ${
          disabled
            ? "bg-[#f1f5f9] border-[#e2e8f0] dark:border-[#2d3348] cursor-not-allowed opacity-50"
            : state === "all"
              ? "bg-[#4f46e5] border-[#4f46e5] hover:bg-[#4338ca] cursor-pointer"
              : state === "some"
                ? "bg-white dark:bg-[#1a1d2e] border-[#4f46e5] cursor-pointer"
                : "bg-white dark:bg-[#1a1d2e] border-[#cbd5e1] cursor-pointer hover:border-[#4f46e5]"
        }`}
    >
      {state === "all" && (
        <CheckIcon className="w-2.5 h-2.5 text-white" strokeWidth={3.5} />
      )}
      {state === "some" && (
        <MinusIcon className="w-2.5 h-2.5 text-[#4f46e5]" strokeWidth={3.5} />
      )}
    </button>
  );
}

// ─── Permission Matrix ─────────────────────────────────────────────────────────
function PermMatrix({
  perms,
  isLocked,
  isLo,
  onSetPerm,
  onToggleRow,
  onToggleGroup,
  openGroups,
  onOpenGroup,
  groups,
}: {
  perms: PermMap;
  isLocked: boolean;
  isLo: boolean;
  onSetPerm: (route: string, action: ActionKey, val: boolean) => void;
  onToggleRow: (route: string) => void;
  onToggleGroup: (gid: string) => void;
  openGroups: Record<string, boolean>;
  onOpenGroup: (gid: string) => void;
  // Which sidebar groups to render. Lets the caller swap the admin catalog
  // for the company-portal catalog depending on the selected role scope.
  groups: SBGroup[];
}) {
  const gp = (route: string, action: ActionKey) =>
    isLocked ? true : (perms[route]?.[action] ?? false);
  const rowSt = (route: string): "all" | "some" | "none" => {
    const acts: ActionKey[] = SPECIAL_ROUTES.has(route)
      ? ["canView", "canCreate", "canEdit", "canDelete", "canApprove"]
      : ["canView", "canCreate", "canEdit", "canDelete"];
    const n = acts.filter((a) => gp(route, a)).length;
    return n === 0 ? "none" : n === acts.length ? "all" : "some";
  };
  const grpSt = (gid: string): "all" | "some" | "none" => {
    const grp = groups.find((g) => g.id === gid);
    if (!grp) return "none";
    const ss = grp.items.map((it) => rowSt(it.route));
    return ss.every((s) => s === "all")
      ? "all"
      : ss.every((s) => s === "none")
        ? "none"
        : "some";
  };

  return (
    <div className="flex flex-col gap-0">
      {/* ── Sticky action-column header ── */}
      <div className="sticky top-0 z-20 pb-2">
        <div
          className="hidden sm:grid grid-cols-[1fr_repeat(5,44px)_36px] gap-0.5 px-3 py-2
          bg-white/95 dark:bg-[#131629]/95 backdrop-blur-sm
          rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-sm"
        >
          <span className="text-[9px] text-[#94a3b8] font-semibold uppercase tracking-wide self-center">
            {isLo ? "ເມນູ / ໜ້າ" : "Menu / Page"}
          </span>
          {ACTIONS.map((a) => (
            <div key={a.key} className="flex flex-col items-center gap-0.5">
              <a.icon className={`w-3 h-3 ${a.color}`} />
              <span className="text-[8px] text-[#94a3b8] ">
                {isLo ? a.labelLo : a.labelEn}
              </span>
            </div>
          ))}
          <span className="text-[8px] text-center text-[#94a3b8] font-semibold self-center">
            All
          </span>
        </div>
      </div>

      {/* ── Groups ── */}
      <div className="flex flex-col gap-2">
        {groups.map((grp) => {
          // Defensive: if a future SIDEBAR_GROUP_DEFS entry is added
          // before its GROUP_ICONS mapping, fall back to a neutral
          // icon instead of throwing "Element type is invalid".
          const Icon = grp.icon || PackageIcon;
          const isOpen = openGroups[grp.id] ?? true;
          return (
            <div
              key={grp.id}
              className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shadow-sm"
            >
              {/* Group header */}
              <div
                className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none"
                style={{
                  background: grp.badge.bg,
                  borderBottom: isOpen
                    ? `1px solid ${grp.badge.border}`
                    : "none",
                }}
                onClick={() => onOpenGroup(grp.id)}
              >
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: "white",
                    border: `1.5px solid ${grp.badge.border}`,
                  }}
                >
                  <Icon
                    className="w-3.5 h-3.5"
                    style={{ color: grp.badge.text }}
                  />
                </div>
                <div className="flex-1 min-w-0 flex items-center gap-1.5">
                  <span
                    className="text-[11px] font-bold "
                    style={{ color: grp.badge.text }}
                  >
                    {isLo ? grp.labelLo : grp.labelEn}
                  </span>
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded-full font-semibold"
                    style={{
                      background: grp.badge.border + "80",
                      color: grp.badge.text,
                    }}
                  >
                    {grp.items.length}
                  </span>
                </div>
                {/* Select-all for group. The wrapper only stops the click from
                    reaching the header (which would collapse the group) — the
                    TCheck itself performs the toggle. Do NOT also call
                    onToggleGroup here or the checkbox click fires it twice
                    (button onClick + this bubbled onClick) → net no-op. */}
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span
                    className="text-[9px] hidden sm:inline"
                    style={{ color: grp.badge.text + "cc" }}
                  >
                    {isLo ? "ທັງໝົດ" : "All"}
                  </span>
                  <TCheck
                    state={grpSt(grp.id)}
                    onChange={() => {
                      if (!isLocked) onToggleGroup(grp.id);
                    }}
                    disabled={isLocked}
                  />
                </div>
                {isOpen ? (
                  <ChevronUpIcon
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: grp.badge.text + "99" }}
                  />
                ) : (
                  <ChevronDownIcon
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: grp.badge.text + "99" }}
                  />
                )}
              </div>

              {/* Group items */}
              {isOpen && (
                <div className="bg-white dark:bg-[#131629]">
                  {grp.items.map((item, idx) => {
                    const hasSpec = SPECIAL_ROUTES.has(item.route);
                    const isSub = !!item.isSubItem;
                    return (
                      <div
                        key={item.route}
                        className={`grid grid-cols-[1fr_repeat(5,44px)_36px] gap-0.5 items-center px-3 py-2
                          border-t transition-colors
                          ${idx % 2 === 0 ? "bg-white dark:bg-[#131629]" : "bg-[#f8fafc] dark:bg-[#0f111a]"}
                          hover:bg-[#eef2ff] dark:hover:bg-[#1a1d35]
                          ${isSub ? "border-[#f1f5f9] dark:border-[#1e2235]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
                      >
                        <div
                          className="flex items-center gap-1.5 min-w-0"
                          style={{ paddingLeft: isSub ? 20 : 0 }}
                        >
                          {isSub ? (
                            <div
                              className="w-px h-5 rounded-full shrink-0"
                              style={{ background: grp.badge.border }}
                            />
                          ) : (
                            <div
                              className="w-0.5 h-3.5 rounded-full shrink-0"
                              style={{ background: grp.badge.border }}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold text-[#334155] dark:text-[#e2e8f0] truncate ">
                              {isLo ? item.nameLao : item.nameEn}
                            </p>
                            <p className="text-[9px] text-[#94a3b8] truncate ">
                              {item.route}
                            </p>
                            {hasSpec && (
                              <span className="inline-flex items-center gap-0.5 text-[7px] text-violet-500 font-semibold">
                                <ZapIcon className="w-1.5 h-1.5" />
                                Sync/Approve
                              </span>
                            )}
                          </div>
                        </div>
                        {ACTIONS.map((a) => {
                          if (a.key === "canApprove" && !hasSpec)
                            return (
                              <div key={a.key} className="flex justify-center">
                                <div className="w-2.5 h-px bg-[#e2e8f0] dark:bg-[#2d3348]" />
                              </div>
                            );
                          const checked = gp(item.route, a.key);
                          const disabled =
                            isLocked ||
                            (a.key !== "canView" && !gp(item.route, "canView"));
                          return (
                            <div key={a.key} className="flex justify-center">
                              <TCheck
                                state={checked ? "all" : "none"}
                                onChange={() =>
                                  onSetPerm(item.route, a.key, !checked)
                                }
                                disabled={disabled}
                              />
                            </div>
                          );
                        })}
                        <div className="flex justify-center">
                          <TCheck
                            state={rowSt(item.route)}
                            onChange={() => onToggleRow(item.route)}
                            disabled={isLocked}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Users In Role ─────────────────────────────────────────────────────────────
function UsersInRole({
  roleId,
  roleLabelLo,
  roleColor,
  allRoles,
  allUsers,
  loadingUsers,
  isLo,
  onReload,
}: {
  roleId: string;
  roleLabelLo: string;
  roleColor: string;
  allRoles: RoleDef[];
  allUsers: AMPUser[];
  loadingUsers: boolean;
  isLo: boolean;
  onReload: () => void;
}) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [movingId, setMovingId] = useState<string | number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addSearch, setAddSearch] = useState("");

  const roleUsers = useMemo(
    () =>
      allUsers.filter((u) => {
        const rid = resolveRoleId(u.role, allRoles);
        return rid === roleId;
      }),
    [allRoles, allUsers, roleId],
  );
  const otherUsers = useMemo(
    () =>
      allUsers.filter((u) => {
        const rid = resolveRoleId(u.role, allRoles);
        return rid !== roleId;
      }),
    [allRoles, allUsers, roleId],
  );

  // role id → saved color, for the avatar circle + role chip below — both
  // only have a user's raw `role` string, not the full RoleDef, and must
  // resolve through the same alias logic (resolveRoleId) the rest of the
  // panel uses so a role's label/id mismatch doesn't silently fall through
  // to the index palette.
  const roleColorById = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of allRoles) m.set(r.id, r.color);
    return m;
  }, [allRoles]);
  const colorForUserRole = useCallback(
    (role: string, fallbackIdx: number) => {
      const rid = resolveRoleId(role, allRoles);
      return (
        roleColorById.get(rid) ??
        roleColorById.get(role) ??
        avColor(role, fallbackIdx)
      );
    },
    [allRoles, roleColorById],
  );
  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    return roleUsers.filter(
      (u) =>
        normalizeSearchText(u.name).includes(q) ||
        normalizeSearchText(u.email).includes(q),
    );
  }, [roleUsers, search]);
  const addFiltered = useMemo(() => {
    const q = normalizeSearchText(addSearch);
    return otherUsers.filter(
      (u) =>
        normalizeSearchText(u.name).includes(q) ||
        normalizeSearchText(u.email).includes(q),
    );
  }, [otherUsers, addSearch]);

  const changeRole = async (
    uid: string | number | undefined,
    newRole: string,
  ) => {
    if (!uid) return;
    setMovingId(uid);
    try {
      const res = await fetch(`/api/system-users/${uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
        credentials: "include",
      });
      if (res.ok) {
        toast({
          variant: "success",
          title: isLo ? "ອັບເດດສຳເລັດ" : "Updated",
          description: isLo ? "Role ຖືກປ່ຽນແລ້ວ" : "Role changed",
        });
        onReload();
      } else
        toast({ title: isLo ? "ຜິດພາດ" : "Error", variant: "destructive" });
    } catch {
      toast({ title: isLo ? "ຜິດພາດ" : "Error", variant: "destructive" });
    }
    setMovingId(null);
  };

  const assignToRole = async (user: AMPUser) => {
    await changeRole(user.id ?? user.email, roleId);
    setShowAdd(false);
    setAddSearch("");
  };
  const removeFromRole = async (user: AMPUser) => {
    await changeRole(user.id ?? user.email, "officer");
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[13px] font-bold text-[#1e293b] dark:text-white ">
            {isLo ? "ຜູ້ໃຊ້ໃນ Role ນີ້" : "Users in this Role"}
          </p>
          <p className="text-[10px] text-[#94a3b8] ">
            {isLo
              ? `${formatNumber(roleUsers.length)} ຄົນ — ສິດທີ່ປ່ຽນຈະກະທົບທຸກຄົນ`
              : `${formatNumber(roleUsers.length)} users — permission changes apply to all`}
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] transition-all "
        >
          <PlusIcon className="w-3 h-3" />
          {isLo ? "ເພີ່ມ" : "Add"}
        </button>
      </div>

      <div className="relative mb-2">
        <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#94a3b8]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isLo ? "ຄົ້ນຫາ..." : "Search..."}
          className="w-full pl-8 pr-3 py-1.5 text-[11px] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] "
        />
      </div>

      {loadingUsers ? (
        <div className="flex items-center justify-center py-8 gap-2">
          <Loader2Icon className="w-4 h-4 text-[#4f46e5] animate-spin" />
          <span className="text-[11px] text-[#94a3b8]">
            {isLo ? "ກຳລັງໂຫລດ..." : "Loading..."}
          </span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-8 gap-2">
          <UsersIcon className="w-8 h-8 text-[#e2e8f0]" />
          <p className="text-[11px] text-[#94a3b8] ">
            {roleUsers.length === 0
              ? isLo
                ? "ຍັງບໍ່ມີ User ໃນ Role ນີ້"
                : "No users in this role"
              : isLo
                ? "ບໍ່ພົບ"
                : "Not found"}
          </p>
          <button
            onClick={() => setShowAdd(true)}
            className="text-[11px] text-[#4f46e5] hover:underline "
          >
            {isLo ? "+ ເພີ່ມ User" : "+ Add users"}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 max-h-[320px] overflow-y-auto">
          {filtered.map((user, idx) => {
            const color = colorForUserRole(user.role, idx);
            const busy = movingId === (user.id ?? user.email);
            return (
              <div
                key={user.email}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#f1f5f9] dark:border-[#2d3348] bg-white dark:bg-[#131629]"
              >
                {user.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#e2e8f0] dark:border-[#2d3348]"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                    style={{ background: color }}
                  >
                    {getInitials(user.name)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-[#1e293b] dark:text-white truncate ">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-[#94a3b8] truncate">
                    {user.email}
                    {user.department ? ` · ${user.department}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => removeFromRole(user)}
                  disabled={busy}
                  className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#ef4444] border border-[#fecaca] hover:bg-red-50 disabled:opacity-40 transition-all "
                >
                  {busy ? (
                    <Loader2Icon className="w-3 h-3 animate-spin" />
                  ) : (
                    <ArrowRightLeftIcon className="w-3 h-3" />
                  )}
                  {isLo ? "ຍ້າຍ" : "Move"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="w-full max-w-[400px] bg-white dark:bg-[#131629] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#f1f5f9] dark:border-[#2d3348]">
              <div>
                <p className="text-[13px] font-bold text-[#1e293b] dark:text-white ">
                  {isLo ? "ເພີ່ມ User ເຂົ້າ Role" : "Add Users to Role"}
                </p>
                <p className="text-[10px] text-[#94a3b8] mt-0.5">
                  {roleLabelLo}
                </p>
              </div>
              <button
                onClick={() => setShowAdd(false)}
                className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9]"
              >
                <XIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
              </button>
            </div>
            <div className="px-4 py-3">
              <div className="relative mb-2">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#94a3b8]" />
                <input
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                  autoFocus
                  placeholder={isLo ? "ຄົ້ນຫາ..." : "Search..."}
                  className="w-full pl-8 pr-3 py-1.5 text-[11px] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] "
                />
              </div>
              <div className="max-h-[280px] overflow-y-auto flex flex-col gap-1">
                {addFiltered.length === 0 ? (
                  <div className="text-center py-6 text-[11px] text-[#94a3b8] ">
                    {isLo ? "ບໍ່ມີ User ທີ່ຈະເພີ່ມ" : "No users available"}
                  </div>
                ) : (
                  addFiltered.map((user, idx) => {
                    const color = colorForUserRole(user.role, idx);
                    const busy = movingId === (user.id ?? user.email);
                    return (
                      <div
                        key={user.email}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d35]"
                      >
                        {user.profileImage ? (
                          <img
                            src={user.profileImage}
                            alt={user.name}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#e2e8f0] dark:border-[#2d3348]"
                          />
                        ) : (
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                            style={{ background: color }}
                          >
                            {getInitials(user.name)}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate ">
                            {user.name}
                          </p>
                          <p className="text-[9px] text-[#94a3b8] truncate">
                            {user.email}
                          </p>
                          <span
                            className="text-[8px] px-1 py-0.5 rounded-full font-semibold"
                            style={{ background: color + "22", color }}
                          >
                            {resolveRoleLabel(user.role, allRoles, isLo)}
                          </span>
                        </div>
                        <button
                          onClick={() => assignToRole(user)}
                          disabled={busy}
                          className="shrink-0 flex items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 transition-all "
                        >
                          {busy ? (
                            <Loader2Icon className="w-3 h-3 animate-spin" />
                          ) : (
                            <PlusIcon className="w-3 h-3" />
                          )}
                          {isLo ? "ເພີ່ມ" : "Add"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            <div className="px-4 py-2.5 border-t border-[#f1f5f9] dark:border-[#2d3348] text-right">
              <button
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 rounded-lg text-[11px] text-[#64748b] hover:bg-[#f1f5f9] "
              >
                {isLo ? "ປິດ" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Create / Edit Role Modal ──────────────────────────────────────────────────
function RoleFormModal({
  mode,
  initial,
  onConfirm,
  onClose,
  isLo,
}: {
  mode: "create" | "edit";
  initial?: { name: string; description: string; color: string };
  onConfirm: (
    name: string,
    description: string,
    color: string,
  ) => void | Promise<void>;
  onClose: () => void;
  isLo: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [color, setColor] = useState(initial?.color ?? IDX_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setTimeout(() => nameRef.current?.focus(), 80);
  }, []);

  const valid = name.trim().length >= 2;
  const handleSubmit = async () => {
    if (!valid || submitting) return;
    try {
      setSubmitting(true);
      await onConfirm(name.trim(), desc.trim(), color);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] bg-white dark:bg-[#131629] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#2d3348]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f1f5f9] dark:border-[#2d3348]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: color + "22" }}
            >
              {mode === "create" ? (
                <UserPlusIcon className="w-4 h-4" style={{ color }} />
              ) : (
                <PencilIcon className="w-4 h-4" style={{ color }} />
              )}
            </div>
            <div>
              <p className="text-[14px] font-bold text-[#1e293b] dark:text-white ">
                {mode === "create"
                  ? isLo
                    ? "ສ້າງບົດບາດໃໝ່"
                    : "Create New Role"
                  : isLo
                    ? "ແກ້ໄຂບົດບາດ"
                    : "Edit Role"}
              </p>
              <p className="text-[10px] text-[#94a3b8] ">
                {isLo
                  ? "ຕັ້ງຊື່ ແລະ ກຳນົດສີຂອງ Role"
                  : "Set role name and color"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
          >
            <XIcon className="w-4 h-4 text-[#94a3b8]" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 flex flex-col gap-4">
          {/* Name */}
          <div>
            <label className="block text-[11px] font-semibold text-[#475569] mb-1.5 ">
              {isLo ? "ຊື່ບົດບາດ *" : "Role Name *"}
            </label>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder={
                isLo
                  ? "ຊື່ບົດບາດ (ຕ.ຢ: ວິຊາການບໍ່ແຮ່)"
                  : "e.g. Mining Technical Officer"
              }
              className="w-full px-3 py-2 text-[12px] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 transition-all "
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-[11px] font-semibold text-[#475569] mb-1.5 ">
              {isLo ? "ຄຳອະທິບາຍ (ຖ້າມີ)" : "Description (optional)"}
            </label>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              maxLength={120}
              placeholder={
                isLo
                  ? "ໜ້າທີ່ ແລະ ຂອບເຂດຂອງ Role ນີ້..."
                  : "Describe the responsibilities of this role..."
              }
              className="w-full px-3 py-2 text-[12px] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 transition-all "
            />
          </div>

          {/* Color */}
          <div>
            <label className="block text-[11px] font-semibold text-[#475569] mb-2 ">
              {isLo ? "ສີ Role" : "Role Color"}
            </label>
            <div className="flex flex-wrap gap-2">
              {IDX_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className="w-7 h-7 rounded-full border-2 transition-all"
                  style={{
                    background: c,
                    borderColor: color === c ? "#1e293b" : "transparent",
                    boxShadow:
                      color === c ? `0 0 0 2px white, 0 0 0 4px ${c}` : "none",
                  }}
                ></button>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border"
            style={{ background: `${color}12`, borderColor: `${color}40` }}
          >
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: color }}
            >
              <UsersRoundIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-[12px] font-bold text-[#1e293b] dark:text-white ">
                {name.trim() || (isLo ? "ຊື່ບົດບາດ" : "Role Name")}
              </p>
              <p className="text-[10px] text-[#64748b] ">
                {isLo ? "ຕົວຢ່າງ" : "Preview"}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#f1f5f9] dark:border-[#2d3348]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-[12px] font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] transition-all "
          >
            {isLo ? "ຍົກເລີກ" : "Cancel"}
          </button>
          <button
            onClick={handleSubmit}
            disabled={!valid || submitting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12px] font-semibold text-white transition-all  disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: valid
                ? `linear-gradient(135deg, ${color}, ${color}cc)`
                : "#94a3b8",
            }}
          >
            {submitting ? (
              <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
            ) : mode === "create" ? (
              <PlusIcon className="w-3.5 h-3.5" />
            ) : (
              <CheckIcon className="w-3.5 h-3.5" />
            )}
            {submitting
              ? isLo
                ? "ກຳລັງບັນທຶກ..."
                : "Saving..."
              : mode === "create"
                ? isLo
                  ? "ສ້າງບົດບາດ"
                  : "Create Role"
                : isLo
                  ? "ບັນທຶກ"
                  : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Delete Confirm Dialog ─────────────────────────────────────────────────────
function DeleteConfirmDialog({
  role,
  userCount,
  onConfirm,
  onClose,
  isLo,
}: {
  role: RoleDef;
  userCount: number;
  onConfirm: () => void;
  onClose: () => void;
  isLo: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[380px] bg-white dark:bg-[#131629] rounded-2xl shadow-2xl border border-[#fecaca]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-5 flex flex-col gap-4">
          {/* Icon + Title */}
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <Trash2Icon className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="text-[14px] font-bold text-[#1e293b] dark:text-white ">
                {isLo ? "ຢືນຢັນການລຶບ Role" : "Confirm Role Deletion"}
              </p>
              <p className="text-[11px] text-[#64748b] mt-0.5 ">
                {isLo
                  ? `ທ່ານຕ້ອງການລຶບ "${role.labelLo}" ແທ້ບໍ?`
                  : `Are you sure you want to delete "${role.labelEn}"?`}
              </p>
            </div>
          </div>

          {/* Warning */}
          {userCount > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
              <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-[10px] text-amber-800 ">
                {isLo
                  ? `ມີ ${userCount} User ຢູ່ໃນ Role ນີ້. ກະລຸນາຍ້າຍພວກເຂົາອອກກ່ອນລຶບ.`
                  : `${userCount} user(s) are still assigned to this role. Move them out before deleting it.`}
              </p>
            </div>
          )}

          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-100">
            <InfoIcon className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
            <p className="text-[10px] text-red-700 ">
              {isLo
                ? "ການລຶບ Role ນີ້ບໍ່ສາມາດຍ້ອນກັບໄດ້."
                : "This action cannot be undone."}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#f1f5f9] dark:border-[#2d3348]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-[12px] font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] transition-all "
          >
            {isLo ? "ຍົກເລີກ" : "Cancel"}
          </button>
          <button
            onClick={onConfirm}
            disabled={userCount > 0}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12px] font-semibold text-white transition-all ${
              userCount > 0
                ? "bg-[#cbd5e1] cursor-not-allowed"
                : "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600"
            }`}
          >
            <Trash2Icon className="w-3.5 h-3.5" />
            {isLo ? "ລຶບ Role" : "Delete Role"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Panel ────────────────────────────────────────────────────────────────
type RightTab = "permissions" | "users";

export function AccessManagementPanel({
  allUsers,
  loadingUsers,
  onUsersReload,
  roleScope,
  onRoleScopeChange,
  onDisplayedRolesCountChange,
}: AccessManagementPanelProps): JSX.Element {
  const { language } = useLanguage();
  const { toast } = useToast();
  const isLo = language === "lo";
  const currentSessionRoleRaw = useRef<string | null>(
    readCurrentSessionRoleId(),
  );

  // ── Core state ──
  const [selectedRole, setSelectedRole] = useState(
    () => currentSessionRoleRaw.current ?? "admin",
  );
  const [allPerms, setAllPerms] = useState<Record<string, PermMap>>({});
  const [permissionKeysByRole, setPermissionKeysByRole] = useState<
    Record<string, string[]>
  >({});
  const [isDirty, setIsDirty] = useState(false);
  // Roles whose matrix the admin actually edited this session. Save PUTs only
  // these rows — untouched roles are never rewritten, so a stale panel can no
  // longer resurrect permissions someone else changed since this panel loaded.
  const dirtyRolesRef = useRef<Set<string>>(new Set());
  const markRoleDirty = useCallback((roleId: string) => {
    dirtyRolesRef.current.add(roleId);
    setIsDirty(true);
  }, []);
  const [saving, setSaving] = useState(false);
  const [rightTab, setRightTab] = useState<RightTab>("permissions");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  // Role scope (Internal vs Company Portal) is controlled by the parent; its
  // tab strip lives in the page toolbar above this panel.

  // ── Role list state — DB-backed only ──
  const [storedRoleRows, setStoredRoleRows] = useState<StoredRoleRow[]>([]);
  const [deletedRoleIds, setDeletedRoleIds] = useState<string[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDef | null>(null);
  const [deleteConfirmRole, setDeleteConfirmRole] = useState<RoleDef | null>(
    null,
  );

  // ── Roles derived purely from DB rows (cached in storedRoleRows) ──
  // Source of truth is /api/role-permissions. Icon is presentational only
  // (generic user icon for everyone); color is the role's saved
  // role_permissions.color when set, falling back to a stable palette pick
  // by index for roles nobody has customized yet.
  const mergedRoles = useMemo<RoleDef[]>(() => {
    return storedRoleRows
      .filter((row) => !!row?.roleName)
      .map((row, index) => ({
        id: row.roleName,
        labelLo: row.displayNameLao || row.roleName,
        labelEn: row.displayNameEn || row.displayNameLao || row.roleName,
        icon: UsersRoundIcon,
        color: row.color || IDX_COLORS[index % IDX_COLORS.length],
        isCustom: !row.isSystem,
      }));
  }, [storedRoleRows]);

  // ── User counts per role ──
  const roleCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of mergedRoles) c[r.id] = 0;
    for (const u of allUsers) {
      const rid = resolveRoleId(u.role, mergedRoles);
      if (rid in c) c[rid]++;
    }
    return c;
  }, [allUsers, mergedRoles]);

  // ── Load roles + perms from DB cache, then refresh from server ──
  useEffect(() => {
    let cancelled = false;
    const hydrateFromLocalStores = () => {
      const storedRows = loadStoredRoleRows();
      const stored = loadStored();
      const storedPermissionKeys = loadStoredPermissionKeys(storedRows);
      setStoredRoleRows(storedRows);
      // Preserve any role the admin already started editing (dirty) — the
      // post-mount forceConfigSync must not clobber in-flight toggles.
      setAllPerms((prev) => {
        const init: Record<string, PermMap> = {};
        for (const row of storedRows) {
          if (!row?.roleName) continue;
          init[row.roleName] = dirtyRolesRef.current.has(row.roleName)
            ? (prev[row.roleName] ?? stored[row.roleName] ?? buildDefault())
            : (stored[row.roleName] ?? buildDefault());
        }
        return init;
      });
      setPermissionKeysByRole((prev) => {
        const init: Record<string, string[]> = {};
        for (const row of storedRows) {
          if (!row?.roleName) continue;
          init[row.roleName] = dirtyRolesRef.current.has(row.roleName)
            ? (prev[row.roleName] ?? storedPermissionKeys[row.roleName] ?? [])
            : (storedPermissionKeys[row.roleName] ?? []);
        }
        return init;
      });
      const g: Record<string, boolean> = {};
      for (const grp of SIDEBAR_GROUPS) g[grp.id] = true;
      setOpenGroups(g);
    };
    hydrateFromLocalStores();
    forceConfigSync()
      .then((synced) => {
        if (!cancelled && synced) hydrateFromLocalStores();
      })
      .catch((err) =>
        console.warn("[AccessManagement] initial sync failed:", err),
      );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const syncStoredRoles = () => {
      const rows = loadStoredRoleRows();
      setStoredRoleRows(rows);
      setPermissionKeysByRole(loadStoredPermissionKeys(rows));
    };
    window.addEventListener(EVENT_NAME, syncStoredRoles);
    return () => window.removeEventListener(EVENT_NAME, syncStoredRoles);
  }, []);

  const currentSessionRoleId = currentSessionRoleRaw.current
    ? resolveRoleId(currentSessionRoleRaw.current, mergedRoles)
    : null;
  const effectiveSelectedRole =
    mergedRoles.find((r) => r.id === selectedRole)?.id ??
    mergedRoles.find((r) => r.id === currentSessionRoleId)?.id ??
    mergedRoles[0]?.id ??
    selectedRole;
  const currentSessionRole = currentSessionRoleId
    ? (mergedRoles.find((r) => r.id === currentSessionRoleId) ?? null)
    : null;
  const currentRole =
    mergedRoles.find((r) => r.id === effectiveSelectedRole) ?? mergedRoles[0];
  const isLocked = !!currentRole?.locked;
  const currentPerms = allPerms[effectiveSelectedRole] ?? {};
  const currentPermissionKeys =
    permissionKeysByRole[effectiveSelectedRole] ?? [];

  // ── Internal vs Company-Portal scope split ──
  // A role is a "Company Portal" role if its id references company/portal/
  // operator (e.g. company_admin, company_operator, company_user, operator_admin,
  // portal_admin). Everything else (super_admin, admin, minister, officer, ...)
  // is an Internal role.
  const isPortalRoleId = roleIsPortal;
  const displayedRoles = useMemo(
    () =>
      mergedRoles.filter((r) =>
        roleScope === "portal" ? isPortalRoleId(r.id) : !isPortalRoleId(r.id),
      ),
    [mergedRoles, roleScope],
  );
  // Keep the parent header badge in sync with the count actually shown here.
  useEffect(() => {
    onDisplayedRolesCountChange?.(displayedRoles.length);
  }, [displayedRoles.length, onDisplayedRolesCountChange]);
  // Matrix catalog per scope: portal roles edit the shared portal company
  // catalog (PORTAL_SB_GROUPS — the routes the portal actually resolves against);
  // internal roles edit the admin sidebar minus the portal group.
  const displayGroups = useMemo(
    () =>
      roleScope === "portal"
        ? PORTAL_SB_GROUPS
        : SIDEBAR_GROUPS.filter((g) => g.id !== "portal_company"),
    [roleScope],
  );
  // Keep the selected role valid for the active scope — when switching tabs,
  // jump to the first role of that scope so the matrix shows the right perms.
  useEffect(() => {
    if (displayedRoles.length === 0) return;
    if (!displayedRoles.some((r) => r.id === effectiveSelectedRole)) {
      setSelectedRole(displayedRoles[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleScope, displayedRoles]);

  // ── Permission mutators ──
  const setPerm = useCallback(
    (route: string, action: ActionKey, val: boolean) => {
      setAllPerms((prev) => {
        const rp = {
          ...(prev[effectiveSelectedRole] ??
            buildDefault(effectiveSelectedRole)),
        };
        const cur = rp[route] ?? {
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canApprove: false,
        };
        rp[route] = { ...cur, [action]: val };
        if (action === "canView" && !val) {
          rp[route].canCreate = false;
          rp[route].canEdit = false;
          rp[route].canDelete = false;
          rp[route].canApprove = false;
        }
        return { ...prev, [effectiveSelectedRole]: rp };
      });
      markRoleDirty(effectiveSelectedRole);
    },
    [effectiveSelectedRole, markRoleDirty],
  );

  const togglePermissionKey = useCallback(
    (key: string) => {
      setPermissionKeysByRole((prev) => {
        const current = normalizePermissionKeys(prev[effectiveSelectedRole] ?? []);
        const exists = current.includes(key);
        return {
          ...prev,
          [effectiveSelectedRole]: exists
            ? current.filter((item) => item !== key)
            : [...current, key],
        };
      });
      markRoleDirty(effectiveSelectedRole);
    },
    [effectiveSelectedRole, markRoleDirty],
  );

  const toggleRow = useCallback(
    (route: string) => {
      setAllPerms((prev) => {
        const rp = {
          ...(prev[effectiveSelectedRole] ??
            buildDefault(effectiveSelectedRole)),
        };
        const acts: ActionKey[] = SPECIAL_ROUTES.has(route)
          ? ["canView", "canCreate", "canEdit", "canDelete", "canApprove"]
          : ["canView", "canCreate", "canEdit", "canDelete"];
        const cur = rp[route] ?? {};
        const allOn = acts.every((a) => cur[a]);
        rp[route] = {
          canView: !allOn,
          canCreate: !allOn,
          canEdit: !allOn,
          canDelete: !allOn,
          canApprove: !allOn && SPECIAL_ROUTES.has(route),
        };
        return { ...prev, [effectiveSelectedRole]: rp };
      });
      markRoleDirty(effectiveSelectedRole);
    },
    [effectiveSelectedRole, markRoleDirty],
  );

  const toggleGroup = useCallback(
    (gid: string) => {
      setAllPerms((prev) => {
        const rp = {
          ...(prev[effectiveSelectedRole] ??
            buildDefault(effectiveSelectedRole)),
        };
        // Resolve the group from the ACTIVE scope's catalog (displayGroups), not
        // the global SIDEBAR_GROUPS — in portal scope the "company" id maps to
        // the portal company group, not the admin one.
        const grp = displayGroups.find((g) => g.id === gid);
        if (!grp) return prev;
        const allOn = grp.items.every((it) => {
          const p = rp[it.route] ?? {};
          return (
            ["canView", "canCreate", "canEdit", "canDelete"] as ActionKey[]
          ).every((a) => p[a]);
        });
        for (const it of grp.items)
          rp[it.route] = {
            canView: !allOn,
            canCreate: !allOn,
            canEdit: !allOn,
            canDelete: !allOn,
            canApprove: !allOn && SPECIAL_ROUTES.has(it.route),
          };
        return { ...prev, [effectiveSelectedRole]: rp };
      });
      markRoleDirty(effectiveSelectedRole);
    },
    [effectiveSelectedRole, markRoleDirty, displayGroups],
  );

  // ── Save permissions ──
  // Writes ONLY the roles the admin actually edited in this panel session
  // (dirtyRolesRef) — untouched roles are never rewritten. This kills the
  // "stale panel resurrects another admin's change" class of bug, keeps a
  // 403 on one role from being masked by the others, and never writes the
  // localStorage cache until the server accepted the change (no optimistic
  // flash that reverts a second later).
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const dirtyIds = new Set(dirtyRolesRef.current);
      const data = serialize(allPerms, permissionKeysByRole, mergedRoles, dirtyIds);

      // 1. Upsert each edited role into the role_permissions table.
      const roleUpserts = await Promise.allSettled(
        data.map((r) => {
          const roleDef = mergedRoles.find((rd) => rd.id === r.roleName);
          return fetch(
            `/api/role-permissions/${encodeURIComponent(r.roleName)}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                displayNameLao: roleDef?.labelLo ?? r.roleName,
                displayNameEn: roleDef?.labelEn ?? r.roleName,
                moduleAccess: [],
                menuAccess: r.menuAccess,
                permissionKeys: r.permissionKeys,
                isSystem: !roleDef?.isCustom,
              }),
              credentials: "include",
            },
          ).then((res) => ({ roleName: r.roleName, res }));
        }),
      );

      const roleDeletes = await Promise.allSettled(
        deletedRoleIds.map((roleId) =>
          fetch(`/api/role-permissions/${encodeURIComponent(roleId)}`, {
            method: "DELETE",
            credentials: "include",
          }).then((res) => ({ roleName: roleId, res })),
        ),
      );

      const failedRoles: string[] = [];
      let forbidden = false;
      let usedFallback = false;
      for (const result of roleUpserts) {
        if (result.status !== "fulfilled") {
          failedRoles.push("?");
          continue;
        }
        const { roleName, res } = result.value;
        if (!res.ok) {
          failedRoles.push(roleName);
          if (res.status === 403) forbidden = true;
          continue;
        }
        // Server accepted this role — it is no longer dirty.
        dirtyRolesRef.current.delete(roleName);
        try {
          const body = await res.clone().json();
          if (body?.fallback === true) usedFallback = true;
        } catch {
          // Ignore non-JSON responses; ok status is enough for success path.
        }
      }
      const failedDeletes: string[] = [];
      for (const result of roleDeletes) {
        if (result.status !== "fulfilled") {
          failedDeletes.push("?");
          continue;
        }
        // 404 = the row is already gone (handleDeleteRole deletes eagerly;
        // this pass is just the retry queue) — that is success, not failure.
        if (!result.value.res.ok && result.value.res.status !== 404) {
          failedDeletes.push(result.value.roleName);
          if (result.value.res.status === 403) forbidden = true;
        }
      }
      setDeletedRoleIds(failedDeletes.filter((r) => r !== "?"));

      // 2. Mirror the accepted state into the system_config blob cache.
      // Merge: current stored rows + the rows the server just accepted, so
      // roles this panel never touched keep whatever the server has.
      const acceptedRows = data.filter((r) => !failedRoles.includes(r.roleName));
      if (acceptedRows.length > 0) {
        const byName = new Map(
          loadStoredRoleRows().map((row) => [row.roleName, row]),
        );
        for (const r of acceptedRows) {
          const prev = byName.get(r.roleName);
          byName.set(r.roleName, {
            ...(prev ?? { roleName: r.roleName }),
            menuAccess: r.menuAccess,
            permissionKeys: r.permissionKeys,
          } as StoredRoleRow);
        }
        const mergedBlob = [...byName.values()];
        await fetch("/api/system-config/role_permissions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(mergedBlob),
          credentials: "include",
        }).catch((err) => {
          console.error(
            "[AccessManagement] role_permissions cache write failed:",
            err,
          );
        });
      }

      // 3. Pull the server truth back into the local cache (also rolls back
      // anything the server rejected) and refresh the sidebar.
      await forceConfigSync();
      setIsDirty(dirtyRolesRef.current.size > 0);

      if (failedRoles.length > 0 || failedDeletes.length > 0) {
        const failed = [...failedRoles, ...failedDeletes].join(", ");
        toast({
          title: isLo ? "ບັນທຶກບໍ່ສຳເລັດບາງ Role" : "Some roles failed to save",
          description: forbidden
            ? isLo
              ? `ບໍ່ມີສິດບັນທຶກ: ${failed} — ຕ້ອງເປັນ Super Admin ຫຼື ກົມໄອທີ`
              : `Not authorized to save: ${failed} — requires Super Admin or IT admin`
            : isLo
              ? `Role ທີ່ຜິດພາດ: ${failed} — ລອງໃໝ່ອີກຄັ້ງ`
              : `Failed roles: ${failed} — try saving again`,
          variant: "destructive",
        });
      } else if (usedFallback) {
        toast({
          variant: "success",
          title: isLo ? "ບັນທຶກໃນໂໝດສຳຮອງ" : "Saved in fallback mode",
          description: isLo
            ? "DB ຍັງບໍ່ພ້ອມ: ຂໍ້ມູນຖືກບັນທຶກໄຟລ໌ສຳຮອງ"
            : "DB unavailable: permissions were saved to fallback config files",
        });
      } else {
        toast({
          variant: "success",
          title: isLo ? "ບັນທຶກສຳເລັດ" : "Saved",
          description: isLo
            ? "ສິດ Sync ໄປ Sidebar ທັນທີ"
            : "Permissions synced to sidebar and stored in DB",
        });
      }
    } catch {
      toast({ title: isLo ? "ຜິດພາດ" : "Error", variant: "destructive" });
    }
    setSaving(false);
  }, [allPerms, deletedRoleIds, mergedRoles, permissionKeysByRole, toast, isLo]);

  // ── Create role ──
  // Writes a new role directly to the role_permissions DB table. UI state is
  // updated optimistically; on server failure we roll back. There is no
  // localStorage list of roles — the DB row IS the role.
  const handleCreateRole = async (
    name: string,
    description: string,
    color: string,
  ) => {
    void description;
    // New roles created from the Company-Portal scope must be portal-classified
    // so they appear in that scope's list (and get folded into portal menu
    // resolution server-side), not the Internal list.
    const id = slugify(name, roleScope === "portal");
    if (
      mergedRoles.some((role) => role.id === id) ||
      deletedRoleIds.includes(id)
    ) {
      toast({
        title: isLo ? "ຊື່ຊ້ຳ" : "Duplicate role",
        description: isLo
          ? "ຊື່ Role ນີ້ຖືກໃຊ້ແລ້ວ"
          : "This role name is already in use",
        variant: "destructive",
      });
      return;
    }

    const prevStoredRows = storedRoleRows;
    const prevAllPerms = allPerms;

    const nextStoredRows = [
      ...storedRoleRows,
      {
        roleName: id,
        displayNameLao: name,
        displayNameEn: name,
        isSystem: false,
        menuAccess: [] as MenuAccess[],
        permissionKeys: [],
        color,
      } as StoredRoleRow,
    ];
    setStoredRoleRows(nextStoredRows);
    saveStoredRoleRows(nextStoredRows);
    setAllPerms((prev) => ({ ...prev, [id]: buildDefault() }));
    setPermissionKeysByRole((prev) => ({ ...prev, [id]: [] }));

    try {
      const response = await fetch(
        `/api/role-permissions/${encodeURIComponent(id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayNameLao: name,
            displayNameEn: name,
            moduleAccess: [],
            menuAccess: [],
            permissionKeys: [],
            isSystem: false,
            color,
          }),
          credentials: "include",
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await forceConfigSync();
      setSelectedRole(id);
      setShowCreateModal(false);
      toast({
        variant: "success",
        title: isLo ? "ສ້າງ Role ສຳເລັດ" : "Role Created",
        description: isLo
          ? `"${name}" ຖືກສ້າງ ແລະ ບັນທຶກລົງ Database ແລ້ວ`
          : `"${name}" created and saved to Database`,
      });
    } catch (err: any) {
      setStoredRoleRows(prevStoredRows);
      saveStoredRoleRows(prevStoredRows);
      setAllPerms(prevAllPerms);
      setPermissionKeysByRole(loadStoredPermissionKeys(prevStoredRows));
      toast({
        variant: "error",
        title: isLo ? "ສ້າງ Role ບໍ່ສຳເລັດ" : "Failed to create role",
        description: err?.message || "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້",
      });
    }
  };

  // ── Edit role ──
  // Renames the role in the DB. Color and description are presentational and
  // not persisted (no column for them yet); they only affect the active UI
  // session.
  const handleEditRole = async (
    name: string,
    description: string,
    color: string,
  ) => {
    void description;
    if (!editingRole) return;
    const roleId = editingRole.id;
    const existingStoredRow =
      storedRoleRows.find((row) => row.roleName === roleId) ?? null;

    const prevStoredRows = storedRoleRows;

    const nextStoredRows = existingStoredRow
      ? storedRoleRows.map((row) =>
          row.roleName === roleId
            ? { ...row, displayNameLao: name, displayNameEn: name, color }
            : row,
        )
      : [
          ...storedRoleRows,
          {
            roleName: roleId,
            displayNameLao: name,
            displayNameEn: name,
            isSystem: false,
            menuAccess: [] as MenuAccess[],
            permissionKeys: [],
            color,
          } as StoredRoleRow,
        ];
    setStoredRoleRows(nextStoredRows);
    saveStoredRoleRows(nextStoredRows);

    try {
      const response = await fetch(
        `/api/role-permissions/${encodeURIComponent(roleId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayNameLao: name,
            displayNameEn: name,
            moduleAccess: [],
            menuAccess: existingStoredRow?.menuAccess ?? [],
            permissionKeys:
              existingStoredRow?.permissionKeys ??
              permissionKeysByRole[roleId] ??
              [],
            isSystem: existingStoredRow?.isSystem ?? false,
            color,
          }),
          credentials: "include",
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await forceConfigSync();

      setEditingRole(null);
      toast({
        variant: "success",
        title: isLo ? "ແກ້ໄຂສຳເລັດ" : "Updated",
        description: isLo
          ? `"${name}" ຖືກບັນທຶກລົງ Database ແລ້ວ`
          : `"${name}" was saved to Database`,
      });
    } catch (err: any) {
      setStoredRoleRows(prevStoredRows);
      saveStoredRoleRows(prevStoredRows);
      setEditingRole(null);
      toast({
        title: isLo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: err?.message || (isLo ? "Server ບໍ່ຕອບ" : "Server unreachable"),
        variant: "error",
      });
    }
  };

  // ── Delete role ──
  // Always hits the DELETE endpoint. The API still refuses to delete the
  // role literally named "super_admin" (last-resort lockout protection); the
  // UI surfaces that as a regular error toast.
  const handleDeleteRole = async () => {
    if (!deleteConfirmRole) return;

    if (roleCounts[deleteConfirmRole.id] > 0) {
      toast({
        title: isLo ? "ລຶບບໍ່ໄດ້" : "Cannot delete role",
        description: isLo
          ? "ກະລຸນາຍ້າຍຜູ້ໃຊ້ອອກຈາກ role ນີ້ກ່ອນ"
          : "Move users out of this role before deleting it",
        variant: "destructive",
      });
      return;
    }
    const target = deleteConfirmRole;

    const prevAllPerms = allPerms;
    const prevStoredRows = storedRoleRows;
    const prevPermissionKeysByRole = permissionKeysByRole;

    const nextStored = storedRoleRows.filter((r) => r.roleName !== target.id);
    setStoredRoleRows(nextStored);
    saveStoredRoleRows(nextStored);
    setDeletedRoleIds((prev) =>
      prev.includes(target.id) ? prev : [...prev, target.id],
    );
    setAllPerms((prev) => {
      const n = { ...prev };
      delete n[target.id];
      return n;
    });
    setPermissionKeysByRole((prev) => {
      const next = { ...prev };
      delete next[target.id];
      return next;
    });
    if (selectedRole === target.id) {
      const fallback = nextStored[0]?.roleName ?? "";
      setSelectedRole(fallback);
    }
    setDeleteConfirmRole(null);

    try {
      const response = await fetch(
        `/api/role-permissions/${encodeURIComponent(target.id)}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!response.ok && response.status !== 404) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || `HTTP ${response.status}`);
      }
      await forceConfigSync();
      toast({
        variant: "error",
        title: isLo ? "ລຶບ Role ສຳເລັດ" : "Role deleted",
        description: isLo
          ? `"${target.labelLo}" ຖືກລຶບອອກຈາກ Database ແລ້ວ`
          : `"${target.labelEn}" deleted from Database`,
      });
    } catch (err: any) {
      setStoredRoleRows(prevStoredRows);
      saveStoredRoleRows(prevStoredRows);
      setAllPerms(prevAllPerms);
      setPermissionKeysByRole(prevPermissionKeysByRole);
      setDeletedRoleIds((prev) => prev.filter((id) => id !== target.id));
      toast({
        variant: "error",
        title: isLo ? "ລຶບ Role ບໍ່ສຳເລັດ" : "Failed to delete role",
        description:
          err?.message ||
          (isLo ? "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້" : "Server unreachable"),
      });
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3 min-h-0">
      {/* ── Main Two-Panel Layout ── */}
      <div className="flex gap-3 min-h-0">
        {/* ─── Left: Role List ─── */}
        <div className="w-[210px] shrink-0 flex flex-col gap-2">
          {/* Create button */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#dedcff] dark:border-[#312e5f] bg-[#eef2ff] dark:bg-[#1e2245] text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#e0e7ff] dark:hover:bg-[#2a2d5a] transition-all "
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {isLo ? "ສ້າງບົດບາດໃໝ່" : "Create New Role"}
          </button>

          <p className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide px-0.5  mt-0.5">
            {roleScope === "portal"
              ? isLo
                ? "ບົດບາດ Portal ບໍລິສັດ"
                : "Company Portal Roles"
              : isLo
                ? "ບົດບາດພາຍໃນ"
                : "Internal Roles"}{" "}
            ({displayedRoles.length})
          </p>

          <div
            className="flex flex-col gap-1 overflow-y-auto"
            style={{ maxHeight: "calc(100vh - 320px)" }}
          >
            {displayedRoles.map((role) => {
              const Icon = role.icon ?? UsersRoundIcon;
              const isSelected = effectiveSelectedRole === role.id;
              const isCurrentSessionRole = currentSessionRoleId === role.id;
              const count = roleCounts[role.id] ?? 0;

              return (
                <div key={role.id} className="group relative">
                  <button
                    onClick={() => setSelectedRole(role.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all duration-150
                      ${isSelected ? "border-current shadow-sm" : "border-transparent hover:border-[#e2e8f0] dark:border-[#2d3348] dark:hover:border-[#2d3348] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#131629]"}`}
                    style={
                      isSelected
                        ? {
                            background: `${role.color}14`,
                            borderColor: role.color,
                          }
                        : {}
                    }
                  >
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        background: isSelected ? role.color : `${role.color}20`,
                      }}
                    >
                      <Icon
                        className="w-3.5 h-3.5"
                        style={{ color: isSelected ? "white" : role.color }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-[11px] font-semibold truncate  ${isSelected ? "text-[#1e293b] dark:text-white" : "text-[#475569] dark:text-[#94a3b8]"}`}
                      >
                        {isLo ? role.labelLo : role.labelEn}
                      </p>
                      <div className="flex items-center gap-0.5">
                        {isCurrentSessionRole && (
                          <span className="text-[7px] px-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                            {isLo ? "ໃຊ້ຢູ່" : "Current"}
                          </span>
                        )}
                        <span className="text-[9px] text-[#94a3b8]">
                          {formatNumber(count)} {isLo ? "ຄົນ" : "users"}
                        </span>
                      </div>
                    </div>
                    {isSelected && (
                      <ChevronRightIcon
                        className="w-3 h-3 shrink-0"
                        style={{ color: role.color }}
                      />
                    )}
                  </button>

                  {/* Edit / Delete actions — show on hover */}
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingRole(role);
                      }}
                      title={isLo ? "ແກ້ໄຂ" : "Edit"}
                      className="w-5 h-5 flex items-center justify-center rounded-md bg-white dark:bg-[#1a1d35] border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#94a3b8] shadow-sm transition-all"
                    >
                      <PencilIcon className="w-2.5 h-2.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmRole(role);
                      }}
                      title={isLo ? "ລຶບ" : "Delete"}
                      className="w-5 h-5 flex items-center justify-center rounded-md bg-white dark:bg-[#1a1d35] border border-[#e2e8f0] dark:border-[#2d3348] hover:border-red-400 hover:text-red-500 text-[#94a3b8] shadow-sm transition-all"
                    >
                      <Trash2Icon className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── Right Panel ─── */}
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          {/* Role Banner */}
          <div
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border shadow-sm"
            style={{
              background: `${currentRole?.color}12`,
              borderColor: `${currentRole?.color}40`,
            }}
          >
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: currentRole?.color }}
            >
              {currentRole && (
                <currentRole.icon className="w-4 h-4 text-white" />
              )}
            </div>
            <div className="flex-1">
              <p className="text-[13px] font-bold text-[#1e293b] dark:text-white ">
                {isLo ? currentRole?.labelLo : currentRole?.labelEn}
              </p>
              <p className="text-[10px] text-[#64748b] ">
                {formatNumber(roleCounts[effectiveSelectedRole] ?? 0)}{" "}
                {isLo ? "ຄົນ" : "users"}
                {isLocked && (
                  <span className="ml-2 inline-flex items-center gap-0.5 text-amber-600">
                    <LockIcon className="w-2.5 h-2.5" />
                    {isLo ? "ລ໊ອກ" : "Locked"}
                  </span>
                )}
                {currentRole?.isCustom && (
                  <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] bg-indigo-100 text-indigo-600 font-semibold">
                    Custom Role
                  </span>
                )}
                {currentRole?.description && (
                  <span className="ml-2 text-[10px] text-[#94a3b8]">
                    — {currentRole.description}
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isLocked && currentRole && (
                <button
                  onClick={() => setEditingRole(currentRole)}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] bg-white/60 dark:bg-[#12141f]/60 hover:bg-white dark:bg-[#1a1d2e] transition-all "
                >
                  <PencilIcon className="w-3 h-3" />
                  {isLo ? "ແກ້ໄຂ" : "Edit"}
                </button>
              )}
              {!isLocked && (
                <button
                  onClick={() => {
                    setAllPerms((p) => ({
                      ...p,
                      [effectiveSelectedRole]: buildDefault(
                        effectiveSelectedRole,
                      ),
                    }));
                    markRoleDirty(effectiveSelectedRole);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#64748b] border border-[#e2e8f0] dark:border-[#2d3348] bg-white/60 dark:bg-[#12141f]/60 hover:bg-white dark:bg-[#1a1d2e] transition-all "
                >
                  <RefreshCwIcon className="w-3 h-3" />
                  {isLo ? "Default" : "Reset"}
                </button>
              )}
              <button
                onClick={handleSave}
                disabled={saving || isLocked || !isDirty}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all 
                  ${saving || isLocked || !isDirty ? "bg-[#e2e8f0] text-[#94a3b8] cursor-not-allowed" : "bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] cursor-pointer shadow-sm"}`}
              >
                {saving ? (
                  <Loader2Icon className="w-3 h-3 animate-spin" />
                ) : (
                  <SaveIcon className="w-3 h-3" />
                )}
                {saving
                  ? isLo
                    ? "ກຳລັງ Sync..."
                    : "Syncing..."
                  : isLo
                    ? "ບັນທຶກ"
                    : "Save"}
              </button>
            </div>
          </div>

          {currentSessionRole &&
            currentSessionRole.id !== effectiveSelectedRole && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-800 leading-4">
                  {isLo
                    ? `ບັນຊີທີ່ກຳລັງໃຊ້ຢູ່ໃຊ້ Role "${currentSessionRole.labelLo}". ການແກ້ໄຂ role ດ້ານເທິງນີ້ຍັງບໍ່ກະທົບ menu ຂອງບັນຊີນີ້ ຈົນກວ່າຈະໄປແກ້ Role ທີ່ບັນຊີນີ້ໃຊ້ຢູ່ຈິງ`
                    : `This signed-in account currently uses the "${currentSessionRole.labelEn}" role. Changes here will not affect this account's menu until you edit the role it actually uses.`}
                </p>
              </div>
            )}

          {/* Tab switcher */}
          <div className="flex gap-1 bg-[#f1f5f9] dark:bg-[#0f111a] rounded-lg p-0.5 w-fit">
            {(["permissions", "users"] as RightTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setRightTab(tab)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all 
                  ${rightTab === tab ? "bg-white dark:bg-[#131629] text-[#4f46e5] shadow-sm" : "text-[#64748b] hover:text-[#1e293b] dark:text-white"}`}
              >
                {tab === "permissions" ? (
                  <ShieldCheckIcon className="w-3 h-3" />
                ) : (
                  <UsersIcon className="w-3 h-3" />
                )}
                {tab === "permissions"
                  ? isLo
                    ? "ກຳນົດສິດ"
                    : "Permissions"
                  : isLo
                    ? "ຜູ້ໃຊ້ໃນ Role"
                    : "Users in Role"}
                {tab === "users" && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[8px] ${rightTab === "users" ? "bg-[#4f46e5] text-white" : "bg-[#e2e8f0] text-[#64748b]"}`}
                  >
                    {roleCounts[effectiveSelectedRole] ?? 0}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {rightTab === "permissions" ? (
            <div
              className="overflow-y-auto space-y-3"
              style={{ maxHeight: "calc(100vh - 440px)", minHeight: 200 }}
            >
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-3 shadow-sm dark:border-[#2d3348] dark:bg-[#131629]">
                <div className="mb-2 flex items-center gap-2">
                  <ShieldCheckIcon className="h-4 w-4 text-[#4f46e5]" />
                  <div>
                    <p className="text-xs font-bold text-[#1e293b] dark:text-white">
                      {isLo ? "ສິດການກະທຳ Workflow" : "Workflow action permissions"}
                    </p>
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      {isLo
                        ? "ສິດທີ່ backend ໃຊ້ກວດກ່ອນອະນຸຍາດ action ສຳຄັນ"
                        : "Backend-checked keys for sensitive workflow actions"}
                    </p>
                  </div>
                </div>
                <div className="grid gap-2">
                  {GRANULAR_PERMISSION_ITEMS.map((item) => {
                    const enabled = currentPermissionKeys.includes(item.key);
                    return (
                      <div
                        key={item.key}
                        role="button"
                        tabIndex={isLocked ? -1 : 0}
                        onClick={() => {
                          if (!isLocked) togglePermissionKey(item.key);
                        }}
                        onKeyDown={(event) => {
                          if (isLocked) return;
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            togglePermissionKey(item.key);
                          }
                        }}
                        className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                          enabled
                            ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e1b4b]/40"
                            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:border-[#2d3348] dark:bg-[#16192a] dark:hover:bg-[#20243a]"
                        } ${isLocked ? "cursor-not-allowed opacity-60" : ""}`}
                      >
                        <span onClick={(event) => event.stopPropagation()}>
                          <TCheck
                            state={enabled ? "all" : "none"}
                            onChange={() => togglePermissionKey(item.key)}
                            disabled={isLocked}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[#1e293b] dark:text-white">
                            {isLo ? item.labelLo : item.labelEn}
                          </span>
                          <span className="block text-xs text-[#64748b] dark:text-[#94a3b8]">
                            {isLo ? item.descriptionLo : item.descriptionEn}
                          </span>
                          <span className="mt-1 block font-mono text-[11px] text-[#4f46e5]">
                            {item.key}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <PermMatrix
                perms={currentPerms}
                isLocked={isLocked}
                isLo={isLo}
                onSetPerm={setPerm}
                onToggleRow={toggleRow}
                onToggleGroup={toggleGroup}
                openGroups={openGroups}
                onOpenGroup={(mid) =>
                  setOpenGroups((p) => ({ ...p, [mid]: !p[mid] }))
                }
                groups={displayGroups}
              />
            </div>
          ) : (
            <div
              className="bg-white dark:bg-[#131629] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-4 overflow-y-auto shadow-sm"
              style={{ maxHeight: "calc(100vh - 440px)", minHeight: 200 }}
            >
              <UsersInRole
                roleId={effectiveSelectedRole}
                roleLabelLo={currentRole?.labelLo ?? ""}
                roleColor={currentRole?.color ?? "#4f46e5"}
                allRoles={mergedRoles}
                allUsers={allUsers}
                loadingUsers={loadingUsers}
                isLo={isLo}
                onReload={onUsersReload}
              />
            </div>
          )}

          {/* Unsaved changes banner */}
          {isDirty && !isLocked && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1e293b] border border-[#2d3348] shadow-md">
              <div className="flex items-center gap-1.5">
                <InfoIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="text-[11px] text-white ">
                  {isLo ? "ມີການປ່ຽນທີ່ຍັງບໍ່ໄດ້ບັນທຶກ" : "Unsaved changes"}
                </span>
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-semibold bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] "
              >
                {saving ? (
                  <Loader2Icon className="w-3 h-3 animate-spin" />
                ) : (
                  <SaveIcon className="w-3 h-3" />
                )}
                {saving
                  ? isLo
                    ? "ກຳລັງ Sync..."
                    : "Syncing..."
                  : isLo
                    ? "ບັນທຶກ"
                    : "Save Now"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ── */}
      {showCreateModal && (
        <RoleFormModal
          mode="create"
          onConfirm={handleCreateRole}
          onClose={() => setShowCreateModal(false)}
          isLo={isLo}
        />
      )}
      {editingRole && !editingRole.locked && (
        <RoleFormModal
          mode="edit"
          initial={{
            name: editingRole.labelLo,
            description: editingRole.description ?? "",
            color: editingRole.color,
          }}
          onConfirm={handleEditRole}
          onClose={() => setEditingRole(null)}
          isLo={isLo}
        />
      )}
      {deleteConfirmRole && (
        <DeleteConfirmDialog
          role={deleteConfirmRole}
          userCount={roleCounts[deleteConfirmRole.id] ?? 0}
          onConfirm={handleDeleteRole}
          onClose={() => setDeleteConfirmRole(null)}
          isLo={isLo}
        />
      )}
    </div>
  );
}
