import { useState, useMemo, useCallback, useEffect, useRef, Component, type ReactNode } from "react";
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
  PickaxeIcon,
  CalculatorIcon,
  TruckIcon,
  UsersRoundIcon,
  BarChart3Icon,
  LinkIcon,
  LandmarkIcon,
  CoinsIcon,
  ReceiptIcon,
  WalletIcon,
  GavelIcon,
  BadgeCheckIcon,
  UserCircleIcon,
  SearchIcon,
  XIcon,
  PlusIcon,
  ArrowRightLeftIcon,
  AlertTriangleIcon,
  Loader2Icon,
  ChevronUpIcon,
  ShieldAlertIcon,
  PaletteIcon,
  UserPlusIcon,
  NavigationIcon,
} from "lucide-react";
import {
  ALL_MENU_ITEMS,
  SIDEBAR_GROUP_DEFS,
  ROLE_LABEL_TO_ID,
  saveRolePermissionsCache,
  forceConfigSync,
  EVENT_NAME,
  ROLE_PERMS_KEY,
  type MenuAccess,
  type SidebarGroupId,
} from "@admin/lib/moduleConfig";
import { useLanguage } from "@admin/lib/useLanguage";
import { useToast } from "@admin/hooks/use-toast";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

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
};

export interface AMPUser {
  id?: number | string;
  name: string;
  role: string;
  email: string;
  status?: string;
  department?: string;
}

interface AccessManagementPanelProps {
  allUsers: AMPUser[];
  loadingUsers: boolean;
  onUsersReload: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────
// TODO(role-customization-backend): CUSTOM_ROLES_KEY, HIDDEN_ROLES_KEY, LABEL_OVERRIDES_KEY are
// source-of-truth client state with no API backing — they store admin UI
// customizations (custom role definitions, hidden built-in roles, label
// overrides) that live only in this browser. Until a backend endpoint is
// added to persist these, they must stay in local storage. Do NOT remove
// them as part of the cache-cleanup sweep (unlike ROLE_PERMS_KEY which is
// a write-through cache of /api/role-permissions data).
// allowed: TODO(role-customization-backend) — needs schema before migration
const CUSTOM_ROLES_KEY = "mts_custom_roles_v1";
const HIDDEN_ROLES_KEY = "mts_hidden_roles_v1";
const LABEL_OVERRIDES_KEY = "mts_role_label_overrides_v1";

const BUILT_IN_ROLES: RoleDef[] = [
  {
    id: "super_admin",
    labelLo: "Super Admin",
    labelEn: "Super Admin",
    icon: ShieldAlertIcon,
    color: "#4f46e5",
    locked: true,
  },
  {
    id: "admin",
    labelLo: "Admin ຜູ້ບໍລິຫານ",
    labelEn: "Admin",
    icon: ShieldCheckIcon,
    color: "#6d28d9",
  },
  {
    id: "manager",
    labelLo: "Manager ຜູ້ຈັດການ",
    labelEn: "Manager",
    icon: UsersRoundIcon,
    color: "#0ea5e9",
  },
  {
    id: "officer",
    labelLo: "Officer ພະນັກງານ",
    labelEn: "Officer",
    icon: UserCircleIcon,
    color: "#10b981",
  },
  {
    id: "viewer",
    labelLo: "Viewer ຜູ້ເບິ່ງ",
    labelEn: "Viewer",
    icon: EyeIcon,
    color: "#64748b",
  },
  {
    id: "asset_director",
    labelLo: "ຫົວໜ້າກົມຊັບສິນ",
    labelEn: "Asset Director",
    icon: LandmarkIcon,
    color: "#ec4899",
  },
  {
    id: "tax_director",
    labelLo: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
    labelEn: "Tax Director",
    icon: CoinsIcon,
    color: "#f59e0b",
  },
  {
    id: "geology_director",
    labelLo: "ຫົວໜ້າກົມທໍລະນີສາດ",
    labelEn: "Geology Director",
    icon: PickaxeIcon,
    color: "#8b5cf6",
  },
  {
    id: "company_user",
    labelLo: "ຜູ້ໃຊ້ຂອງບໍລິສັດ",
    labelEn: "Company User",
    icon: Building2Icon,
    color: "#f97316",
  },
  {
    id: "gov",
    labelLo: "ລັດຖະບານ",
    labelEn: "Government",
    icon: LandmarkIcon,
    color: "#2563eb",
  },
];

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
const CUSTOM_ROLE_COLORS = [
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
  company: Building2Icon,
  quota: PackageIcon,
  logistics: TruckIcon,
  revenue_integration: LandmarkIcon,
  internal_admin: UsersRoundIcon,
  reporting: BarChart3Icon,
  data_integration: LinkIcon,
  sysadmin: ShieldCheckIcon,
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
  return groups;
}

const SIDEBAR_GROUPS: SBGroup[] = computeSidebarGroups();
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
function avColor(role: string, idx = 0) {
  const f = BUILT_IN_ROLES.find(
    (r) => r.labelLo === role || r.labelEn === role || r.id === role,
  );
  return f?.color ?? IDX_COLORS[idx % IDX_COLORS.length];
}
function slugify(name: string) {
  return (
    "custom_" +
    name
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_ກ-ໝ]/g, "")
      .slice(0, 32) +
    "_" +
    Date.now().toString(36)
  );
}

function buildDefault(roleId: string): PermMap {
  const res: PermMap = {};
  const isAdmin = ["admin", "super_admin", "manager"].includes(roleId);
  const isViewer = ["viewer", "company_user"].includes(roleId);
  for (const item of ALL_MENU_ITEMS) {
    res[item.route] = {
      canView: true,
      canCreate: isAdmin,
      canEdit: isAdmin,
      canDelete: ["admin", "super_admin"].includes(roleId),
      canApprove:
        (isAdmin || roleId === "manager") && SPECIAL_ROUTES.has(item.route),
    };
    if (isViewer) {
      res[item.route].canCreate = false;
      res[item.route].canEdit = false;
      res[item.route].canDelete = false;
    }
    if (roleId === "officer")
      [
        "/staff-management",
        "/module-management",
        "/user-settings",
        "/role-permissions",
      ].forEach((r) => {
        if (item.route === r) res[item.route].canView = false;
      });
  }
  return res;
}

function buildCustomDefault(): PermMap {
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
        canView: ma.canView ?? true,
        canCreate: ma.canCreate ?? false,
        canEdit: ma.canEdit ?? false,
        canDelete: ma.canDelete ?? false,
        canApprove: ma.canApprove ?? false,
      };
    if (entry.roleName) out[entry.roleName] = pm;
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

function loadCustomRoles(): RoleDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ROLES_KEY); // allowed: TODO(role-customization-backend) — needs schema before migration
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}

function saveCustomRoles(roles: RoleDef[]) {
  const serializable = roles.map((r) => ({
    id: r.id,
    labelLo: r.labelLo,
    labelEn: r.labelEn,
    color: r.color,
    isCustom: true,
    description: r.description,
  }));
  localStorage.setItem(CUSTOM_ROLES_KEY, JSON.stringify(serializable)); // allowed: TODO(role-customization-backend) — needs schema before migration
}

type LabelOverride = {
  labelLo: string;
  labelEn: string;
  color: string;
  description?: string;
};
function saveStoredRoleRows(rows: StoredRoleRow[]) {
  localStorage.setItem(ROLE_PERMS_KEY, JSON.stringify(rows)); // allowed: write-through permission caches — synced from /api/role-permissions
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}
function loadHiddenRoleIds(): string[] {
  try {
    const r = localStorage.getItem(HIDDEN_ROLES_KEY); // allowed: TODO(role-customization-backend) — needs schema before migration
    if (r) return JSON.parse(r);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return [];
}
function saveHiddenRoleIds(ids: string[]) {
  localStorage.setItem(HIDDEN_ROLES_KEY, JSON.stringify(ids)); // allowed: TODO(role-customization-backend) — needs schema before migration
}
function loadLabelOverrides(): Record<string, LabelOverride> {
  try {
    const r = localStorage.getItem(LABEL_OVERRIDES_KEY); // allowed: TODO(role-customization-backend) — needs schema before migration
    if (r) return JSON.parse(r);
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return {};
}
function saveLabelOverrides(ov: Record<string, LabelOverride>) {
  localStorage.setItem(LABEL_OVERRIDES_KEY, JSON.stringify(ov)); // allowed: TODO(role-customization-backend) — needs schema before migration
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

function serialize(allPerms: Record<string, PermMap>, allRoles: RoleDef[]) {
  return allRoles
    .filter((r) => !r.locked)
    .map((role) => {
      const rolePerms = allPerms[role.id];
      const missingRoutePerm = {
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
      };

      return {
        roleName: role.id,
        menuAccess: ALL_MENU_ITEMS.map((item) => {
          const pm =
            rolePerms?.[item.route] ??
            (rolePerms ? missingRoutePerm : buildDefault(role.id)[item.route]);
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
            ? "bg-[#f1f5f9] border-[#e2e8f0] cursor-not-allowed opacity-50"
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

// ─── ErrorBoundary for PermMatrix ──────────────────────────────────
// PermMatrix renders a large permission grid driven by SIDEBAR_GROUPS
// + ACTIONS. Subtle config drift (e.g. a new sidebar group whose icon
// hasn't been registered yet) can produce "Element type is invalid:
// ... but got: undefined" — an unrecoverable React error that crashes
// the entire /user-settings page. This boundary catches that, logs the
// real stack to the console, and renders a fallback so the rest of the
// page (Users tab, etc.) stays usable.
interface PermMatrixBoundaryState {
  error: Error | null;
}
class PermMatrixBoundary extends Component<
  { children: ReactNode; isLo: boolean },
  PermMatrixBoundaryState
> {
  state: PermMatrixBoundaryState = { error: null };
  static getDerivedStateFromError(error: Error): PermMatrixBoundaryState {
    return { error };
  }
  componentDidCatch(error: Error, info: { componentStack?: string }) {
    // eslint-disable-next-line no-console
    console.error(
      "[PermMatrixBoundary] PermMatrix render failed:",
      error,
      info?.componentStack,
    );
  }
  render() {
    if (this.state.error) {
      const { isLo } = this.props;
      return (
        <div className="rounded-xl border border-[#fee2e2] bg-[#fef2f2] p-5 text-center">
          <p className="text-sm font-bold text-[#b91c1c] mb-1">
            {isLo
              ? "ບໍ່ສາມາດໂຫລດຕາຕະລາງສິດໄດ້"
              : "Permission matrix failed to render"}
          </p>
          <p className="text-xs text-[#7f1d1d] mb-3">
            {this.state.error.message}
          </p>
          <p className="text-[11px] text-[#94a3b8] mb-3">
            {isLo
              ? "ກະລຸນາເບິ່ງ Console ໃນ Browser DevTools ສຳລັບ stack trace ເຕັມ"
              : "Check the browser DevTools console for the full stack trace."}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="px-3 py-1.5 rounded-lg bg-[#dc2626] text-white text-xs font-semibold hover:bg-[#b91c1c] transition-colors"
          >
            {isLo ? "ລອງໃໝ່" : "Retry"}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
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
}: {
  perms: PermMap;
  isLocked: boolean;
  isLo: boolean;
  onSetPerm: (route: string, action: ActionKey, val: boolean) => void;
  onToggleRow: (route: string) => void;
  onToggleGroup: (gid: string) => void;
  openGroups: Record<string, boolean>;
  onOpenGroup: (gid: string) => void;
}) {
  // Diagnostic — log which referenced icons / data sources are
  // undefined the first time PermMatrix mounts. Lets the dev console
  // pinpoint the "Element type is invalid" culprit. Runs only in dev.
  if (typeof window !== "undefined" && !(window as any).__permMatrixDiag) {
    (window as any).__permMatrixDiag = true;
    const diag = {
      TCheck: typeof TCheck,
      EyeIcon: typeof EyeIcon,
      PlusCircleIcon: typeof PlusCircleIcon,
      PencilIcon: typeof PencilIcon,
      Trash2Icon: typeof Trash2Icon,
      ZapIcon: typeof ZapIcon,
      PackageIcon: typeof PackageIcon,
      ChevronUpIcon: typeof ChevronUpIcon,
      ChevronDownIcon: typeof ChevronDownIcon,
      SIDEBAR_GROUPS: Array.isArray(SIDEBAR_GROUPS) ? SIDEBAR_GROUPS.length : "NOT_ARRAY",
      ACTIONS: Array.isArray(ACTIONS) ? ACTIONS.length : "NOT_ARRAY",
      SPECIAL_ROUTES_isSet: SPECIAL_ROUTES instanceof Set,
      groupsWithoutIcon: Array.isArray(SIDEBAR_GROUPS)
        ? SIDEBAR_GROUPS.filter((g) => !g.icon).map((g) => g.id)
        : "N/A",
      actionsWithoutIcon: Array.isArray(ACTIONS)
        ? ACTIONS.filter((a) => !a.icon).map((a) => a.key)
        : "N/A",
    };
    // eslint-disable-next-line no-console
    console.log("[PermMatrix diag]", diag);
  }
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
    const grp = SIDEBAR_GROUPS.find((g) => g.id === gid);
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
          {ACTIONS.map((a) => {
            // Defensive: fall back to a generic icon if an ACTIONS
            // entry somehow loses its icon ref (HMR boundary edge case
            // or partial module re-eval). Avoids the "Element type is
            // invalid: ... but got: undefined" crash.
            const AIcon = a.icon || EyeIcon;
            return (
              <div key={a.key} className="flex flex-col items-center gap-0.5">
                <AIcon className={`w-3 h-3 ${a.color}`} />
                <span className="text-[8px] text-[#94a3b8] ">
                  {isLo ? a.labelLo : a.labelEn}
                </span>
              </div>
            );
          })}
          <span className="text-[8px] text-center text-[#94a3b8] font-semibold self-center">
            All
          </span>
        </div>
      </div>

      {/* ── Groups ── */}
      <div className="flex flex-col gap-2">
        {SIDEBAR_GROUPS.map((grp) => {
          // Defensive fallback — if moduleConfig grows a new group id
          // before GROUP_ICONS gets the matching entry, render a neutral
          // icon instead of throwing "Element type is invalid: ... but
          // got: undefined" deep inside the matrix render.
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
                    {formatNumber(grp.items.length)}
                  </span>
                </div>
                {/* Select-all for group */}
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isLocked) onToggleGroup(grp.id);
                  }}
                >
                  <span
                    className="text-[9px] hidden sm:inline"
                    style={{ color: grp.badge.text + "cc" }}
                  >
                    {isLo ? "ທັງໝົດ" : "All"}
                  </span>
                  <TCheck
                    state={grpSt(grp.id)}
                    onChange={() => onToggleGroup(grp.id)}
                    disabled={isLocked}
                  />
                </div>
                {isOpen ? (
                  ChevronUpIcon ? (
                    <ChevronUpIcon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: grp.badge.text + "99" }}
                    />
                  ) : (
                    <span>▲</span>
                  )
                ) : ChevronDownIcon ? (
                  <ChevronDownIcon
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: grp.badge.text + "99" }}
                  />
                ) : (
                  <span>▼</span>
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
                                {ZapIcon ? (
                                  <ZapIcon className="w-1.5 h-1.5" />
                                ) : null}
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

      {roleId === "super_admin" && (
        <div className="flex items-start gap-2 mb-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
          <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
          <p className="text-[10px] text-amber-800 ">
            {isLo
              ? "Super Admin ເຂົ້າໄດ້ທຸກ Module. ຈຳກັດຈຳນວນໃຫ້ໜ້ອຍ."
              : "Super Admin has full access. Minimize this role count."}
          </p>
        </div>
      )}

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
            const color = avColor(user.role, idx);
            const busy = movingId === (user.id ?? user.email);
            return (
              <div
                key={user.email}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#f1f5f9] dark:border-[#2d3348] bg-white dark:bg-[#131629]"
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                  style={{ background: color }}
                >
                  {getInitials(user.name)}
                </div>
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
                  disabled={busy || roleId === "super_admin"}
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
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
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
                    const color = avColor(user.role, idx);
                    const busy = movingId === (user.id ?? user.email);
                    return (
                      <div
                        key={user.email}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d35]"
                      >
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                          style={{ background: color }}
                        >
                          {getInitials(user.name)}
                        </div>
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
  const [color, setColor] = useState(initial?.color ?? CUSTOM_ROLE_COLORS[0]);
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
      className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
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
              {CUSTOM_ROLE_COLORS.map((c) => (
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
      className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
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
                  ? `ມີ ${formatNumber(userCount)} User ຢູ່ໃນ Role ນີ້. ກະລຸນາຍ້າຍພວກເຂົາອອກກ່ອນລຶບ.`
                  : `${formatNumber(userCount)} user(s) are still assigned to this role. Move them out before deleting it.`}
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
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rightTab, setRightTab] = useState<RightTab>("permissions");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // ── Custom roles state ──
  const [customRoles, setCustomRoles] = useState<RoleDef[]>([]);
  const [hiddenBuiltInIds, setHiddenBuiltInIds] = useState<string[]>([]);
  const [labelOverrides, setLabelOverrides] = useState<
    Record<string, LabelOverride>
  >({});
  const [storedRoleRows, setStoredRoleRows] = useState<StoredRoleRow[]>([]);
  const [deletedRoleIds, setDeletedRoleIds] = useState<string[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDef | null>(null);
  const [deleteConfirmRole, setDeleteConfirmRole] = useState<RoleDef | null>(
    null,
  );

  // ── Merged roles: built-in (filtered + labels applied) + custom ──
  const mergedRoles = useMemo<RoleDef[]>(() => {
    const builtInIds = new Set(BUILT_IN_ROLES.map((role) => role.id));
    const storedCustomRoleMap = new Map<string, RoleDef>();
    for (const [index, row] of storedRoleRows.entries()) {
      if (!row?.roleName || builtInIds.has(row.roleName)) continue;
      storedCustomRoleMap.set(row.roleName, {
        id: row.roleName,
        labelLo: row.displayNameLao || row.roleName,
        labelEn: row.displayNameEn || row.displayNameLao || row.roleName,
        icon: UsersRoundIcon,
        color: CUSTOM_ROLE_COLORS[index % CUSTOM_ROLE_COLORS.length],
        isCustom: true,
      });
    }
    const builtIn = BUILT_IN_ROLES.filter(
      (r) => !hiddenBuiltInIds.includes(r.id),
    ).map((r) => {
      const stored = storedRoleRows.find((row) => row.roleName === r.id);
      const ov = labelOverrides[r.id];
      return ov
        ? {
            ...r,
            labelLo: ov.labelLo,
            labelEn: ov.labelEn,
            color: ov.color,
            description: ov.description,
          }
        : stored
          ? {
              ...r,
              labelLo: stored.displayNameLao || r.labelLo,
              labelEn:
                stored.displayNameEn || stored.displayNameLao || r.labelEn,
            }
          : r;
    });
    for (const role of customRoles) {
      storedCustomRoleMap.set(role.id, {
        ...storedCustomRoleMap.get(role.id),
        ...role,
        icon: role.icon ?? UsersRoundIcon,
        isCustom: true,
      });
    }
    return [...builtIn, ...Array.from(storedCustomRoleMap.values())];
  }, [customRoles, hiddenBuiltInIds, labelOverrides, storedRoleRows]);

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

  // ── Load stored perms + custom roles + overrides ──
  useEffect(() => {
    let cancelled = false;
    const hydrateFromLocalStores = () => {
      const storedRows = loadStoredRoleRows();
      const stored = loadStored();
      const hidden = loadHiddenRoleIds();
      const overrides = loadLabelOverrides();
      const cr = loadCustomRoles().map((r) => ({ ...r, icon: UsersRoundIcon }));
      const init: Record<string, PermMap> = {};
      const builtInIds = new Set(BUILT_IN_ROLES.map((role) => role.id));
      for (const r of BUILT_IN_ROLES)
        init[r.id] = stored[r.id] ?? buildDefault(r.id);
      for (const row of storedRows) {
        if (!row?.roleName || builtInIds.has(row.roleName)) continue;
        init[row.roleName] = stored[row.roleName] ?? buildCustomDefault();
      }
      for (const r of cr) init[r.id] = stored[r.id] ?? buildCustomDefault();
      setHiddenBuiltInIds(hidden);
      setLabelOverrides(overrides);
      setStoredRoleRows(storedRows);
      setCustomRoles(cr);
      setAllPerms(init);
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
    const syncStoredRoles = () => setStoredRoleRows(loadStoredRoleRows());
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
      setIsDirty(true);
    },
    [effectiveSelectedRole],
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
      setIsDirty(true);
    },
    [effectiveSelectedRole],
  );

  const toggleGroup = useCallback(
    (gid: string) => {
      setAllPerms((prev) => {
        const rp = {
          ...(prev[effectiveSelectedRole] ??
            buildDefault(effectiveSelectedRole)),
        };
        const grp = SIDEBAR_GROUPS.find((g) => g.id === gid);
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
      setIsDirty(true);
    },
    [effectiveSelectedRole],
  );

  // ── Save permissions ──
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const data = serialize(allPerms, mergedRoles);
      saveRolePermissionsCache(data);

      // 1. Write blob to system_config for fast cache reads. This is a
      // best-effort cache; failure is non-fatal because step 2 below writes
      // the authoritative DB rows. Log so devs can see if the cache write
      // starts failing in production.
      await fetch("/api/system-config/role_permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      }).catch((err) => {
        console.error(
          "[AccessManagement] role_permissions cache write failed:",
          err,
        );
      });

      // 2. Upsert each role into the role_permissions table (proper DB rows)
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
                isSystem: !roleDef?.isCustom,
              }),
              credentials: "include",
            },
          );
        }),
      );

      const roleDeletes = await Promise.allSettled(
        deletedRoleIds.map((roleId) =>
          fetch(`/api/role-permissions/${encodeURIComponent(roleId)}`, {
            method: "DELETE",
            credentials: "include",
          }),
        ),
      );

      await forceConfigSync();
      setIsDirty(false);
      setDeletedRoleIds([]);
      let dbWriteFailed = false;
      let usedFallback = false;
      for (const result of roleUpserts) {
        if (result.status !== "fulfilled") {
          dbWriteFailed = true;
          continue;
        }
        if (!result.value.ok) {
          dbWriteFailed = true;
          continue;
        }
        try {
          const body = await result.value.clone().json();
          if (body?.fallback === true) usedFallback = true;
        } catch {
          // Ignore non-JSON responses; ok status is enough for success path.
        }
      }
      for (const result of roleDeletes) {
        if (result.status !== "fulfilled") {
          dbWriteFailed = true;
          continue;
        }
        if (!result.value.ok) dbWriteFailed = true;
      }

      if (dbWriteFailed) {
        toast({
          title: isLo ? "ບັນທຶກບາງສ່ວນສຳເລັດ" : "Partially saved",
          description: isLo
            ? "ບັນທຶກໄດ້ແຕ່ບາງ role ອາດບໍ່ຖືກຂຽນລົງ DB"
            : "Some role permission rows were not written to DB",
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
  }, [allPerms, deletedRoleIds, mergedRoles, toast, isLo]);

  // ── Create role ──
  const handleCreateRole = async (
    name: string,
    description: string,
    color: string,
  ) => {
    const id = slugify(name);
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
    const newRole: RoleDef = {
      id,
      labelLo: name,
      labelEn: name,
      icon: UsersRoundIcon,
      color,
      isCustom: true,
      description,
    };

    // Optimistic local update so the UI reacts instantly.
    const newCustom = [...customRoles, newRole];
    setCustomRoles(newCustom);
    saveCustomRoles(newCustom);
    setAllPerms((prev) => ({ ...prev, [id]: buildCustomDefault() }));

    // Immediately persist to DB so the role exists on the server too —
    // no separate "Save" press required.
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
            isSystem: false,
          }),
          credentials: "include",
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // Mirror the server row into local stored state so subsequent
      // edits/deletes find it via existingStoredRow.
      const nextStoredRows = [
        ...storedRoleRows,
        {
          id: 0,
          roleName: id,
          displayNameLao: name,
          displayNameEn: name,
          moduleAccess: [] as any[],
          menuAccess: [] as any[],
          isSystem: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as any,
      ];
      setStoredRoleRows(nextStoredRows);
      saveStoredRoleRows(nextStoredRows);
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
      // Roll back optimistic local insert.
      setCustomRoles(customRoles);
      saveCustomRoles(customRoles);
      setAllPerms((prev) => {
        const n = { ...prev };
        delete n[id];
        return n;
      });
      toast({
        variant: "error",
        title: isLo ? "ສ້າງ Role ບໍ່ສຳເລັດ" : "Failed to create role",
        description: err?.message || "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້",
      });
    }
  };

  // ── Edit role (supports both built-in and custom) ──
  const handleEditRole = async (
    name: string,
    description: string,
    color: string,
  ) => {
    if (!editingRole) return;
    const roleId = editingRole.id;
    const isBuiltIn = BUILT_IN_ROLES.some((r) => r.id === editingRole.id);
    const existingStoredRow =
      storedRoleRows.find((row) => row.roleName === roleId) ?? null;

    if (isBuiltIn) {
      const newOverrides = {
        ...labelOverrides,
        [roleId]: { labelLo: name, labelEn: name, color, description },
      };
      setLabelOverrides(newOverrides);
      saveLabelOverrides(newOverrides);
    } else {
      const updated = customRoles.map((r) =>
        r.id === roleId
          ? { ...r, labelLo: name, labelEn: name, description, color }
          : r,
      );
      setCustomRoles(updated);
      saveCustomRoles(updated);
    }

    try {
      // Always upsert to the DB — whether the role already had a stored
      // row or not. The PUT endpoint is idempotent and supports both
      // create-from-edit and update-existing.
      const nextStoredRows = existingStoredRow
        ? storedRoleRows.map((row) =>
            row.roleName === roleId
              ? {
                  ...row,
                  displayNameLao: name,
                  displayNameEn: name,
                }
              : row,
          )
        : [
            ...storedRoleRows,
            {
              id: 0,
              roleName: roleId,
              displayNameLao: name,
              displayNameEn: name,
              moduleAccess: [] as any[],
              menuAccess: [] as any[],
              isSystem: isBuiltIn,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as any,
          ];
      setStoredRoleRows(nextStoredRows);
      saveStoredRoleRows(nextStoredRows);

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
            isSystem: isBuiltIn,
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
      setIsDirty(true);
      setEditingRole(null);
      toast({
        title: isLo ? "ບັນທຶກບໍ່ຄົບ" : "Saved locally only",
        description: isLo
          ? `"${name}" ບັນທຶກໃນເຄື່ອງແລ້ວ — Server ບໍ່ຕອບ. ກົດ Save ເພື່ອລອງໃໝ່`
          : `"${name}" updated locally — server unreachable. Press Save to retry`,
        variant: "error",
      });
      void err;
    }
  };

  // ── Delete role (supports only custom roles; Super Admin is permanently protected) ──
  const handleDeleteRole = async () => {
    if (!deleteConfirmRole) return;

    if (deleteConfirmRole.id === "super_admin") {
      toast({
        title: isLo ? "ບໍ່ສາມາດດຳເນີນການ" : "Action Not Allowed",
        description: isLo
          ? "ບໍ່ສາມາດລຶບສິດ Super Admin ໄດ້ — ສິດນີ້ຖືກປ້ອງກັນໂດຍລະບົບຖາວອນ"
          : "Super Admin role cannot be deleted — it is permanently protected by the system",
        variant: "destructive",
      });
      setDeleteConfirmRole(null);
      return;
    }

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
    const isBuiltIn = !deleteConfirmRole.isCustom;
    const target = deleteConfirmRole;

    // Snapshot current state so we can roll back on server failure.
    const prevCustomRoles = customRoles;
    const prevHiddenIds = hiddenBuiltInIds;
    const prevAllPerms = allPerms;
    const prevStoredRows = storedRoleRows;

    // Optimistic local update — immediate visual feedback.
    //
    // ⚠️  mergedRoles is computed from BOTH `customRoles` AND
    // `storedRoleRows`. Removing the role only from `customRoles` is
    // not enough — the row in `storedRoleRows` still feeds the merged
    // list, so the role keeps appearing. We drop it from both stores
    // here so the UI reacts instantly; if the DELETE call fails we
    // restore both from the snapshots above.
    if (isBuiltIn) {
      const updatedHidden = hiddenBuiltInIds.includes(target.id)
        ? hiddenBuiltInIds
        : [...hiddenBuiltInIds, target.id];
      setHiddenBuiltInIds(updatedHidden);
      saveHiddenRoleIds(updatedHidden);
    } else {
      const updated = customRoles.filter((r) => r.id !== target.id);
      setCustomRoles(updated);
      saveCustomRoles(updated);
      const nextStored = storedRoleRows.filter((r) => r.roleName !== target.id);
      setStoredRoleRows(nextStored);
      saveStoredRoleRows(nextStored);
      setDeletedRoleIds((prev) =>
        prev.includes(target.id) ? prev : [...prev, target.id],
      );
    }
    setAllPerms((prev) => {
      const n = { ...prev };
      delete n[target.id];
      return n;
    });
    if (selectedRole === target.id) setSelectedRole("super_admin");
    setDeleteConfirmRole(null);

    // For CUSTOM roles, immediately fire DELETE on the server. Built-in
    // roles can't be deleted server-side (the API blocks it), so we
    // only hide them locally — no fetch needed.
    if (!isBuiltIn) {
      try {
        const response = await fetch(
          `/api/role-permissions/${encodeURIComponent(target.id)}`,
          { method: "DELETE", credentials: "include" },
        );
        // 404 means the role was never persisted — counts as success
        // for our purposes (it's gone now).
        if (!response.ok && response.status !== 404) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body?.error || `HTTP ${response.status}`);
        }
        // storedRoleRows was already pruned in the optimistic phase —
        // just refresh the perms cache so guards see the change.
        await forceConfigSync();
        toast({
          variant: "error",
          title: isLo ? "ລຶບ Role ສຳເລັດ" : "Role deleted",
          description: isLo
            ? `"${target.labelLo}" ຖືກລຶບອອກຈາກ Database ແລ້ວ`
            : `"${target.labelEn}" deleted from Database`,
        });
        return;
      } catch (err: any) {
        // Roll back optimistic state.
        setCustomRoles(prevCustomRoles);
        saveCustomRoles(prevCustomRoles);
        setStoredRoleRows(prevStoredRows);
        saveStoredRoleRows(prevStoredRows);
        setAllPerms(prevAllPerms);
        setDeletedRoleIds((prev) => prev.filter((id) => id !== target.id));
        toast({
          variant: "error",
          title: isLo ? "ລຶບ Role ບໍ່ສຳເລັດ" : "Failed to delete role",
          description:
            err?.message ||
            (isLo ? "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້" : "Server unreachable"),
        });
        return;
      }
    }

    // Built-in path: success toast for the local hide.
    void prevHiddenIds;
    setIsDirty(true);
    toast({
      variant: "error",
      title: isLo ? "ລຶບ Role ສຳເລັດ" : "Role deleted",
      description: isLo
        ? `"${target.labelLo}" ຖືກລຶບອອກຈາກລະບົບແລ້ວ`
        : `"${target.labelEn}" has been removed`,
    });
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3 min-h-0">
      {/* ── Breadcrumb ── */}
      <div className="flex items-center gap-1 text-[14px] ">
        <span className="text-[#94a3b8]">
          {isLo ? "ຕັ້ງຄ່າລະບົບ" : "System Settings"}
        </span>
        <span className="text-[#1e293b] dark:text-white font-semibold mx-1">
          {">"}
        </span>
        <span className="text-[#94a3b8]">
          {isLo ? "ຈັດການສິດເຂົ້າໃຊ້ງານ" : "Access Management"}
        </span>
        <span className="text-[#1e293b] dark:text-white font-semibold mx-1">
          {">"}
        </span>
        <span className="text-[#1e293b] dark:text-white font-semibold">
          {isLo ? "ບົດບາດ ແລະ ສິດ" : "Roles & Permissions"}
        </span>
      </div>

      {/* ── Main Two-Panel Layout ── */}
      <div className="flex gap-3 min-h-0">
        {/* ─── Left: Role List ─── */}
        <div className="w-[210px] shrink-0 flex flex-col gap-2">
          {/* Create button */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border-2 border-dashed border-[#4f46e5]/40 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#4f46e5]/5 hover:border-[#4f46e5] transition-all "
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {isLo ? "+ ສ້າງບົດບາດໃໝ່" : "+ Create New Role"}
          </button>

          <p className="text-[10px] font-bold text-[#94a3b8] uppercase tracking-wide px-0.5  mt-0.5">
            {isLo ? "ບົດບາດທັງໝົດ" : "All Roles"} ({formatNumber(mergedRoles.length)})
          </p>

          <div
            className="flex flex-col gap-1 overflow-y-auto"
            style={{ maxHeight: "calc(100vh - 320px)" }}
          >
            {mergedRoles.map((role) => {
              const Icon = role.icon ?? UsersRoundIcon;
              const isSelected = effectiveSelectedRole === role.id;
              const isCurrentSessionRole = currentSessionRoleId === role.id;
              const count = roleCounts[role.id] ?? 0;
              const canEdit = !role.locked;
              const canDelete = !role.locked;

              return (
                <div key={role.id} className="group relative">
                  <button
                    onClick={() => setSelectedRole(role.id)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all duration-150
                      ${isSelected ? "border-current shadow-sm" : "border-transparent hover:border-[#e2e8f0] dark:hover:border-[#2d3348] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#131629]"}`}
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
                        {role.locked && (
                          <LockIcon className="w-2 h-2 text-amber-500" />
                        )}
                        {role.isCustom && (
                          <span className="text-[7px] px-1 rounded-full bg-indigo-100 text-indigo-600 font-semibold">
                            Custom
                          </span>
                        )}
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
                    {isSelected && !canEdit && (
                      <LockIcon className="w-3 h-3 shrink-0 text-amber-400" />
                    )}
                    {isSelected && canEdit && (
                      <ChevronRightIcon
                        className="w-3 h-3 shrink-0"
                        style={{ color: role.color }}
                      />
                    )}
                  </button>

                  {/* Edit / Delete actions — show on hover */}
                  {(canEdit || canDelete) && (
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      {canEdit && (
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
                      )}
                      {canDelete && (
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
                      )}
                    </div>
                  )}

                  {/* Protection badge — Super Admin is permanently locked from edit and delete */}
                  {role.id === "super_admin" && (
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <div
                        className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200"
                        title={
                          isLo
                            ? "Super Admin ຖືກປ້ອງກັນຖາວອນ — ຫ້າມລຶບ ແລະ ຫ້າມແກ້ໄຂ"
                            : "Super Admin is permanently protected — cannot be deleted or edited"
                        }
                      >
                        <ShieldCheckIcon className="w-2.5 h-2.5 text-indigo-500" />
                        <span className="text-[8px] text-indigo-600 font-semibold">
                          {isLo ? "ປ້ອງກັນຖາວອນ" : "Protected"}
                        </span>
                      </div>
                    </div>
                  )}
                  {/* Lock badge for other locked built-in roles */}
                  {role.locked && role.id !== "super_admin" && (
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                        <LockIcon className="w-2.5 h-2.5 text-amber-500" />
                        <span className="text-[8px] text-amber-600 font-semibold">
                          {isLo ? "ລ໊ອກ" : "Locked"}
                        </span>
                      </div>
                    </div>
                  )}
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
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#4f46e5] border border-[#c7d2fe] bg-white/60 hover:bg-white dark:bg-[#1a1d2e] transition-all "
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
                    setIsDirty(true);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] text-[#64748b] border border-[#e2e8f0] bg-white/60 hover:bg-white dark:bg-[#1a1d2e] transition-all "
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

          {isLocked && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
              <LockIcon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <p className="text-[11px] text-amber-800 ">
                {isLo
                  ? "Super Admin ມີສິດເຕັມ — ຫ້າມແກ້ໄຂ ຫຼື ລຶບ"
                  : "Super Admin has full access — editing and deletion are permanently locked"}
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
                  ${rightTab === tab ? "bg-white dark:bg-[#131629] text-[#4f46e5] shadow-sm" : "text-[#64748b] hover:text-[#1e293b]"}`}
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
                    {formatNumber(roleCounts[effectiveSelectedRole] ?? 0)}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {rightTab === "permissions" ? (
            <div
              className="overflow-y-auto"
              style={{ maxHeight: "calc(100vh - 440px)", minHeight: 200 }}
            >
              <PermMatrixBoundary isLo={isLo}>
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
                />
              </PermMatrixBoundary>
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
