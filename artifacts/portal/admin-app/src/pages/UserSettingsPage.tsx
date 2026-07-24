import {
  SearchIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  CheckIcon,
  UsersIcon,
  ShieldIcon,
  KeyIcon,
  EyeIcon,
  EyeOffIcon,
  SaveIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  CameraIcon,
  UserIcon,
  BuildingIcon,
  FactoryIcon,
  TruckIcon,
  ShieldCheckIcon,
  ClockIcon,
  CheckCircle2Icon,
  XCircleIcon,
  FilterIcon,
  CrownIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  ZapIcon,
  LockIcon,
  UnlockIcon,
  PenLineIcon,
} from "lucide-react";
import {
  ALL_MENU_ITEMS,
  MODULE_IDS,
  SIDEBAR_MODULE_IDS,
  MODULE_DISPLAY_NAMES,
  STORAGE_KEY,
  EVENT_NAME,
  type MenuAccess,
  type ModuleId,
  saveRolePermissionsCache,
  saveModuleConfig,
  dispatchModuleConfigChanged,
  ROLE_LABEL_TO_ID,
} from "@admin/lib/moduleConfig";
import { fetchAllPages } from "@admin/lib/companyCompliance";
import { useLanguage } from "@admin/lib/useLanguage";
import { Link, useLocation } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { useTabParam } from "@admin/hooks/useTabParam";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useToast } from "@admin/hooks/use-toast";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { apiRequest } from "@admin/lib/queryClient";
import { notifyUserApproved, notifyUserRejected } from "@admin/lib/notifications";
import { AccessManagementPanel } from "@admin/components/AccessManagementPanel";
import { SignatureEnrollment } from "@admin/components/signature/SignatureEnrollment";
import { useQuickLogin } from "@admin/lib/useQuickLogin";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

type UserCategory =
  | "government"
  | "mining"
  | "transport"
  | "checkpoint"
  | "admin";
type ApprovalStatus = "pending" | "approved" | "rejected";

interface UserMenuAccess {
  route: string;
  canView: boolean;
  canEdit: boolean;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  phone: string;
  status: "active" | "inactive";
  lastLogin: string;
  profileImage?: string;
  staffId?: string;
  staffName?: string;
  staffCode?: string;
  employeeId?: number;
  employeeName?: string;
  category: UserCategory;
  approvalStatus: ApprovalStatus;
  companyName?: string;
  registeredAt?: string;
  userMenuAccess?: UserMenuAccess[];
}

interface HrEmployee {
  id: number;
  emp_code: string;
  first_name: string;
  last_name: string;
  department?: string;
  position?: string;
  status?: string;
}

const USER_CATEGORIES: {
  key: UserCategory;
  label: string;
  labelEn: string;
  icon: typeof BuildingIcon;
  color: string;
  bgColor: string;
  badgeBg: string;
}[] = [
    {
      key: "admin",
      label: "ການຕັ້ງຄ່າ",
      labelEn: "Settings",
      icon: CrownIcon,
      color: "text-[#7c3aed]",
      bgColor: "bg-[#f5f3ff] dark:bg-[#7c3aed]/20",
      badgeBg: "bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white",
    },
    {
      key: "government",
      label: "ລັດຖະບານ",
      labelEn: "Government",
      icon: BuildingIcon,
      color: "text-[#4f46e5]",
      bgColor: "bg-[#eef2ff] dark:bg-[#4f46e5]/20",
      badgeBg:
        "bg-[#eef2ff] text-[#4f46e5] dark:bg-[#312e5f] dark:text-[#a5b4fc]",
    },
    {
      key: "mining",
      label: "ບໍລິສັດ",
      labelEn: "Mining Company",
      icon: FactoryIcon,
      color: "text-[#d97706]",
      bgColor: "bg-[#fef3c7] dark:bg-[#d97706]/20",
      badgeBg:
        "bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]",
    },
    {
      key: "transport",
      label: "ບໍລິສັດຂົນສົ່ງ",
      labelEn: "Transport Company",
      icon: TruckIcon,
      color: "text-[#0891b2]",
      bgColor: "bg-[#e0f2fe] dark:bg-[#0891b2]/20",
      badgeBg:
        "bg-[#e0f2fe] text-[#0e7490] dark:bg-[#164e63] dark:text-[#67e8f9]",
    },
    {
      key: "checkpoint",
      label: "ດ່ານກວດກາ",
      labelEn: "Checkpoint / Customs",
      icon: ShieldCheckIcon,
      color: "text-[#059669]",
      bgColor: "bg-[#d1fae5] dark:bg-[#059669]/20",
      badgeBg:
        "bg-[#d1fae5] text-[#065f46] dark:bg-[#064e3b] dark:text-[#6ee7b7]",
    },
  ];

/**
 * High-level user groups shown as the tab strip. Each group maps onto
 * one or more of the underlying `category` values:
 *   ຜູ້ດູແລລະບົບ → admin
 *   ລັດຖະບານ     → government + checkpoint
 *   ບໍລິສັດ       → mining + transport
 * An empty `categories` array means "show everything" (the All tab).
 */
type UserGroupKey = "all" | "admin" | "government" | "company";
const USER_GROUPS: {
  key: UserGroupKey;
  label: string;
  labelEn: string;
  icon: typeof BuildingIcon;
  color: string;
  categories: UserCategory[];
}[] = [
  {
    key: "admin",
    label: "ຜູ້ດູແລລະບົບ",
    labelEn: "System Admin",
    icon: CrownIcon,
    color: "text-[#7c3aed]",
    categories: ["admin"],
  },
  {
    key: "government",
    label: "ລັດຖະບານ",
    labelEn: "Government",
    icon: BuildingIcon,
    color: "text-[#4f46e5]",
    categories: ["government", "checkpoint"],
  },
  {
    key: "company",
    label: "ບໍລິສັດ",
    labelEn: "Company",
    icon: FactoryIcon,
    color: "text-[#d97706]",
    categories: ["mining", "transport"],
  },
];

function categoriesForGroup(key: UserGroupKey): UserCategory[] {
  return USER_GROUPS.find((g) => g.key === key)?.categories ?? [];
}

/**
 * When the user clicks "Add" while a group tab is active, pre-select a
 * sensible default category for the create form.
 */
function defaultCategoryForGroup(key: UserGroupKey): UserCategory | "" {
  switch (key) {
    case "admin":
      return "admin";
    case "government":
      return "government";
    case "company":
      return "mining";
    default:
      return "";
  }
}

interface OrgStaff {
  id: string;
  nameLao: string;
  nameEn?: string;
  code?: string;
  email?: string;
  phone?: string;
  positionId?: string;
  orgDepartmentId?: string;
  orgMinistryId?: string;
  status: "active" | "inactive";
  /** Optional uploaded profile photo URL set in Staff Management. */
  photo?: string;
}

interface OrgDepartment {
  id: string;
  ministryId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}

interface OrgPosition {
  id: string;
  nameLao: string;
  nameEn: string;
  level: number;
  status: "active" | "inactive";
}

interface OrgData {
  staff: OrgStaff[];
  departments: OrgDepartment[];
  positions: OrgPosition[];
}

async function fetchOrgStaffData(): Promise<OrgData> {
  try {
    const res = await fetch("/api/organization", { credentials: "include" });
    if (res.ok) {
      const data = await res.json();
      return {
        staff: data.staff || [],
        departments: data.departments || [],
        positions: data.positions || [],
      };
    }
  } catch (err) { console.warn("[Ignored Error]", err); }
  return { staff: [], departments: [], positions: [] };
}

interface Permission {
  key: string;
  labelLao: string;
  labelEn: string;
  description: string;
}

interface RolePermission {
  id: string;
  roleName: string;
  permissions: string[];
  menuAccess: MenuAccess[];
  status: "active" | "inactive";
  isCustom?: boolean;
}

interface RoleOption {
  id: string;
  labelLo: string;
  labelEn: string;
  isSystem?: boolean;
  /**
   * Which user categories this role can apply to. Used to filter the
   * role dropdown when creating/editing a user so the picker only shows
   * roles that make sense for the user's category (e.g. an
   * `asset_director` role can't be assigned to a `mining` company
   * user). Omit to allow all categories (backwards compatibility).
   */
  categories?: UserCategory[];
}

interface RolePermissionRow {
  id?: string | number;
  roleName: string;
  displayNameLao?: string;
  displayNameEn?: string;
  menuAccess?: MenuAccess[];
  isSystem?: boolean;
}

/**
 * Built-in role catalog. Each role is tagged with the categories it
 * applies to, so the form's role picker can filter intelligently based
 * on the user's category.
 *
 * Conceptual mapping (matches the 3 user-group concept):
 *   admin               → Super Admin
 *   government + checkpoint → Government
 *   mining + transport  → Company
 */
const BUILT_IN_ROLE_OPTIONS: RoleOption[] = [
  // ── Super Admin ────────────────────────────────────────────────
  {
    id: "super_admin",
    labelLo: "Super Admin",
    labelEn: "Super Admin",
    isSystem: true,
    categories: ["admin"],
  },
  {
    id: "admin",
    labelLo: "Admin ຜູ້ບໍລິຫານລະບົບ",
    labelEn: "System Admin",
    isSystem: true,
    categories: ["admin"],
  },
  // ── Government (department directors + officers) ──────────────
  {
    id: "asset_director",
    labelLo: "ຫົວໜ້າກົມຊັບສິນ",
    labelEn: "Asset Director",
    isSystem: true,
    categories: ["government"],
  },
  {
    id: "tax_director",
    labelLo: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
    labelEn: "Tax Director",
    isSystem: true,
    categories: ["government"],
  },
  {
    id: "geology_director",
    labelLo: "ຫົວໜ້າກົມທໍລະນີສາດ",
    labelEn: "Geology Director",
    isSystem: true,
    categories: ["government"],
  },
  {
    id: "manager",
    labelLo: "Manager ຜູ້ຈັດການ",
    labelEn: "Manager",
    isSystem: true,
    categories: ["government", "checkpoint"],
  },
  {
    id: "gov_officer",
    labelLo: "ພະນັກງານລັດຖະບານ",
    labelEn: "Government Officer",
    isSystem: true,
    categories: ["government", "checkpoint"],
  },
  {
    id: "officer",
    labelLo: "Officer ພະນັກງານ",
    labelEn: "Officer",
    isSystem: true,
    categories: ["government", "checkpoint"],
  },
  {
    id: "gov",
    labelLo: "ລັດຖະບານ (ທົ່ວໄປ)",
    labelEn: "Government (General)",
    isSystem: true,
    categories: ["government", "checkpoint"],
  },
  // ── Company (mining + transport companies on the portal) ──────
  {
    id: "company_admin",
    labelLo: "ຜູ້ບໍລິຫານບໍລິສັດ",
    labelEn: "Company Admin",
    isSystem: true,
    categories: ["mining", "transport"],
  },
  {
    id: "company_operator",
    labelLo: "ພະນັກງານປະຕິບັດງານ",
    labelEn: "Company Operator",
    isSystem: true,
    categories: ["mining", "transport"],
  },
  {
    id: "company_user",
    labelLo: "ຜູ້ໃຊ້ຂອງບໍລິສັດ",
    labelEn: "Company User",
    isSystem: true,
    categories: ["mining", "transport"],
  },
  // ── Read-only (any category) ──────────────────────────────────
  {
    id: "viewer",
    labelLo: "Viewer ຜູ້ເບິ່ງ",
    labelEn: "Viewer",
    isSystem: true,
    // Read-only role — usable across all categories.
  },
];

type SettingsTab = "users" | "permissions";

const generateId = () =>
  `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

type PermField =
  | "canView"
  | "canCreate"
  | "canEdit"
  | "canDelete"
  | "canApprove"
  | "canExport";
type BtnField =
  | "btnAI"
  | "btnWorkflow"
  | "btnTracking"
  | "btnIssueLog"
  | "btnImport"
  | "btnCreate";

const PERM_FIELDS: Array<{
  key: PermField;
  label: string;
  labelEn: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  darkBgColor: string;
}> = [
    {
      key: "canView",
      label: "ເບິ່ງ",
      labelEn: "View",
      color: "bg-[#4f46e5]",
      bgColor: "bg-[#eef2ff]",
      borderColor: "border-[#4f46e5]/40",
      textColor: "text-[#4f46e5]",
      darkBgColor: "dark:bg-[#312e5f]",
    },
    {
      key: "canCreate",
      label: "ສ້າງ",
      labelEn: "Create",
      color: "bg-[#10b981]",
      bgColor: "bg-[#d1fae5]",
      borderColor: "border-[#10b981]/40",
      textColor: "text-[#065f46]",
      darkBgColor: "dark:bg-[#064e3b]",
    },
    {
      key: "canEdit",
      label: "ແກ້ໄຂ",
      labelEn: "Edit",
      color: "bg-[#d97706]",
      bgColor: "bg-[#fef3c7]",
      borderColor: "border-[#d97706]/40",
      textColor: "text-[#92400e]",
      darkBgColor: "dark:bg-[#451a03]",
    },
    {
      key: "canDelete",
      label: "ລຶບ",
      labelEn: "Delete",
      color: "bg-[#dc2626]",
      bgColor: "bg-[#fee2e2]",
      borderColor: "border-[#dc2626]/40",
      textColor: "text-[#991b1b]",
      darkBgColor: "dark:bg-[#450a0a]",
    },
    {
      key: "canApprove",
      label: "ອະນຸມັດ",
      labelEn: "Approve",
      color: "bg-[#7c3aed]",
      bgColor: "bg-[#f5f3ff]",
      borderColor: "border-[#7c3aed]/40",
      textColor: "text-[#5b21b6]",
      darkBgColor: "dark:bg-[#3b0764]",
    },
    {
      key: "canExport",
      label: "ສົ່ງອອກ",
      labelEn: "Export",
      color: "bg-[#0891b2]",
      bgColor: "bg-[#e0f2fe]",
      borderColor: "border-[#0891b2]/40",
      textColor: "text-[#0e7490]",
      darkBgColor: "dark:bg-[#164e63]",
    },
  ];

const BTN_FIELDS: Array<{
  key: BtnField;
  label: string;
  labelEn: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  darkBgColor: string;
}> = [
    {
      key: "btnAI",
      label: "AI ກວດສອບ",
      labelEn: "AI Check",
      color: "bg-[#7c3aed]",
      bgColor: "bg-[#f5f3ff]",
      borderColor: "border-[#7c3aed]/40",
      textColor: "text-[#5b21b6]",
      darkBgColor: "dark:bg-[#3b0764]",
    },
    {
      key: "btnWorkflow",
      label: "Workflow",
      labelEn: "Workflow",
      color: "bg-[#0891b2]",
      bgColor: "bg-[#e0f2fe]",
      borderColor: "border-[#0891b2]/40",
      textColor: "text-[#0e7490]",
      darkBgColor: "dark:bg-[#164e63]",
    },
    {
      key: "btnTracking",
      label: "ຕິດຕາມ & ມອບໝາຍ",
      labelEn: "Track & Assign",
      color: "bg-[#d97706]",
      bgColor: "bg-[#fef3c7]",
      borderColor: "border-[#d97706]/40",
      textColor: "text-[#92400e]",
      darkBgColor: "dark:bg-[#451a03]",
    },
    {
      key: "btnIssueLog",
      label: "Issue Log",
      labelEn: "Issue Log",
      color: "bg-[#dc2626]",
      bgColor: "bg-[#fee2e2]",
      borderColor: "border-[#dc2626]/40",
      textColor: "text-[#991b1b]",
      darkBgColor: "dark:bg-[#450a0a]",
    },
    {
      key: "btnImport",
      label: "ນຳເຂົ້າ",
      labelEn: "Import",
      color: "bg-[#059669]",
      bgColor: "bg-[#d1fae5]",
      borderColor: "border-[#059669]/40",
      textColor: "text-[#065f46]",
      darkBgColor: "dark:bg-[#064e3b]",
    },
    {
      key: "btnCreate",
      label: "ສ້າງ",
      labelEn: "Create Button",
      color: "bg-[#10b981]",
      bgColor: "bg-[#d1fae5]",
      borderColor: "border-[#10b981]/40",
      textColor: "text-[#065f46]",
      darkBgColor: "dark:bg-[#064e3b]",
    },
  ];

const SIMPLE_PERM_FIELDS: Array<{
  key: string;
  labelLo: string;
  labelEn: string;
  icon: string;
  applies: PermField[];
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  darkBgColor: string;
}> = [
    {
      key: "view",
      labelLo: "ເບິ່ງ",
      labelEn: "View",
      icon: "👁️",
      applies: ["canView"],
      color: "bg-[#4f46e5]",
      bgColor: "bg-[#eef2ff]",
      borderColor: "border-[#4f46e5]/40",
      textColor: "text-[#4f46e5]",
      darkBgColor: "dark:bg-[#312e5f]",
    },
    {
      key: "createEdit",
      labelLo: "ສ້າງ/ແກ້ໄຂ",
      labelEn: "Create & Edit",
      icon: "📝",
      applies: ["canCreate", "canEdit"],
      color: "bg-[#10b981]",
      bgColor: "bg-[#d1fae5]",
      borderColor: "border-[#10b981]/40",
      textColor: "text-[#065f46]",
      darkBgColor: "dark:bg-[#064e3b]",
    },
    {
      key: "delete",
      labelLo: "ລຶບ",
      labelEn: "Delete",
      icon: "🗑️",
      applies: ["canDelete"],
      color: "bg-[#dc2626]",
      bgColor: "bg-[#fee2e2]",
      borderColor: "border-[#dc2626]/40",
      textColor: "text-[#991b1b]",
      darkBgColor: "dark:bg-[#450a0a]",
    },
    {
      key: "approve",
      labelLo: "ອະນຸມັດ",
      labelEn: "Approve",
      icon: "✅",
      applies: ["canApprove"],
      color: "bg-[#7c3aed]",
      bgColor: "bg-[#f5f3ff]",
      borderColor: "border-[#7c3aed]/40",
      textColor: "text-[#5b21b6]",
      darkBgColor: "dark:bg-[#3b0764]",
    },
  ];

const PERM_CATEGORY_GROUPS: Array<{
  id: string;
  icon: string;
  labelLo: string;
  labelEn: string;
  moduleIds: string[];
  headerColor: string;
  borderColor: string;
  badgeColor: string;
}> = [
    {
      id: "cat_overview",
      icon: "📊",
      labelLo: "ໝວດພາບລວມລະບົບ",
      labelEn: "System Overview",
      moduleIds: ["dashboard"],
      headerColor: "bg-[#eef2ff] dark:bg-[#312e5f]",
      borderColor: "border-[#4f46e5]/20",
      badgeColor: "bg-[#4f46e5] text-white",
    },
    {
      id: "cat_company",
      icon: "🏭",
      labelLo: "ໝວດບໍລິສັດ ແລະ ສຳປະທານ",
      labelEn: "Companies & Concessions",
      moduleIds: ["company_concession"],
      headerColor: "bg-[#f0fdf4] dark:bg-[#052e16]",
      borderColor: "border-[#10b981]/20",
      badgeColor: "bg-[#10b981] text-white",
    },
    {
      id: "cat_quota",
      icon: "📋",
      labelLo: "ໝວດໂຄຕ້າ ແລະ ຊັບພະຍາກອນ",
      labelEn: "Quota & Resources",
      moduleIds: ["quota_permit"],
      headerColor: "bg-[#fefce8] dark:bg-[#422006]",
      borderColor: "border-[#ca8a04]/20",
      badgeColor: "bg-[#ca8a04] text-white",
    },
    {
      id: "cat_state_rev",
      icon: "💰",
      labelLo: "ໝວດລາຍຮັບພາກລັດ",
      labelEn: "State Revenue",
      moduleIds: [
        "rev_tax",
        "rev_royalty",
        "rev_resource",
        "rev_fees",
        "rev_concession_fee",
        "rev_fines",
      ],
      headerColor: "bg-[#fff7ed] dark:bg-[#431407]",
      borderColor: "border-[#ea580c]/20",
      badgeColor: "bg-[#ea580c] text-white",
    },
    {
      id: "cat_logistics",
      icon: "🚛",
      labelLo: "ໝວດໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ",
      labelEn: "Logistics & Transport",
      moduleIds: ["production", "logistics"],
      headerColor: "bg-[#fdf4ff] dark:bg-[#2d1b4e]",
      borderColor: "border-[#f97316]/20",
      badgeColor: "bg-[#f97316] text-white",
    },
    {
      id: "cat_admin",
      icon: "👥",
      labelLo: "ໝວດບໍລິຫານພາຍໃນ",
      labelEn: "Internal Administration",
      moduleIds: ["internal_admin"],
      headerColor: "bg-[#f0f9ff] dark:bg-[#0c2347]",
      borderColor: "border-[#0891b2]/20",
      badgeColor: "bg-[#0891b2] text-white",
    },
    {
      id: "cat_analytics",
      icon: "📈",
      labelLo: "ໝວດລາຍງານ ແລະ ວິເຄາະ",
      labelEn: "Analytics & Reports",
      moduleIds: ["analytics", "data_integration"],
      headerColor: "bg-[#fdf4ff] dark:bg-[#2d1b4e]",
      borderColor: "border-[#7c3aed]/20",
      badgeColor: "bg-[#7c3aed] text-white",
    },
  ];

function defaultMenuAccess(allView: boolean, allOthers: boolean): MenuAccess[] {
  return ALL_MENU_ITEMS.map((mi) => ({
    route: mi.route,
    canView: allView,
    canCreate: allOthers,
    canEdit: allOthers,
    canDelete: allOthers,
    canApprove: allOthers,
    canExport: allOthers,
    btnAI: allOthers,
    btnWorkflow: allOthers,
    btnTracking: allOthers,
    btnIssueLog: allOthers,
    btnImport: allOthers,
    btnCreate: allOthers,
  }));
}

function applyPermToggle(ma: MenuAccess, field: PermField): MenuAccess {
  if (field === "canView") {
    const nv = !ma.canView;
    if (!nv)
      return {
        ...ma,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
        canExport: false,
      };
    return { ...ma, canView: true };
  }
  const newVal = !(ma[field] ?? false);
  return { ...ma, [field]: newVal, canView: newVal ? true : ma.canView };
}

function applyBulkPermToggle(
  ma: MenuAccess,
  field: PermField,
  value: boolean,
): MenuAccess {
  if (field === "canView") {
    if (!value)
      return {
        ...ma,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
        canExport: false,
      };
    return { ...ma, canView: true };
  }
  return { ...ma, [field]: value, canView: value ? true : ma.canView };
}

const allPermissions: Permission[] = [
  {
    key: "dashboard_view",
    labelLao: "ເບິ່ງໜ້າ Dashboard",
    labelEn: "View Dashboard",
    description: "ເຂົ້າເຖິງໜ້າ Dashboard ຫຼັກ",
  },
  {
    key: "overview_view",
    labelLao: "ເບິ່ງພາບລວມ",
    labelEn: "View Overview",
    description: "ເຂົ້າເຖິງໜ້າພາບລວມ ສະຖິຕິ ແລະ ກຣາຟ",
  },
  {
    key: "calculation_view",
    labelLao: "ເບິ່ງການຄິດໄລ່",
    labelEn: "View Calculations",
    description: "ເບິ່ງລາຍການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  },
  {
    key: "calculation_create",
    labelLao: "ສ້າງການຄິດໄລ່",
    labelEn: "Create Calculation",
    description: "ສ້າງການຄິດໄລ່ຄ່າຊັບພະຍາກອນໃໝ່",
  },
  {
    key: "calculation_edit",
    labelLao: "ແກ້ໄຂການຄິດໄລ່",
    labelEn: "Edit Calculation",
    description: "ແກ້ໄຂການຄິດໄລ່ທີ່ມີຢູ່ແລ້ວ",
  },
  {
    key: "calculation_delete",
    labelLao: "ລຶບການຄິດໄລ່",
    labelEn: "Delete Calculation",
    description: "ລຶບການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  },
  {
    key: "calculation_approve",
    labelLao: "ອະນຸມັດການຄິດໄລ່",
    labelEn: "Approve Calculation",
    description: "ອະນຸມັດ ຫຼື ປະຕິເສດການຄິດໄລ່",
  },
  {
    key: "company_view",
    labelLao: "ເບິ່ງບໍລິສັດ",
    labelEn: "View Companies",
    description: "ເບິ່ງຂໍ້ມູນບໍລິສັດທັງໝົດ",
  },
  {
    key: "company_manage",
    labelLao: "ຈັດການບໍລິສັດ",
    labelEn: "Manage Companies",
    description: "ເພີ່ມ, ແກ້ໄຂ ແລະ ລຶບບໍລິສັດ",
  },
  {
    key: "document_view",
    labelLao: "ເບິ່ງເອກະສານ",
    labelEn: "View Documents",
    description: "ເບິ່ງ ແລະ ພິມເອກະສານ",
  },
  {
    key: "document_export",
    labelLao: "ສົ່ງອອກເອກະສານ",
    labelEn: "Export Documents",
    description: "ສົ່ງອອກເອກະສານເປັນ PDF",
  },
  {
    key: "master_data",
    labelLao: "ຈັດການ Master Data",
    labelEn: "Manage Master Data",
    description: "ຈັດການຂໍ້ມູນຫຼັກຂອງລະບົບ",
  },
  {
    key: "organization_manage",
    labelLao: "ຈັດການອົງກອນ",
    labelEn: "Manage Organization",
    description: "ຈັດການກະຊວງ, ກົມ, ພະແນກ, ພາກສ່ວນ",
  },
  {
    key: "user_manage",
    labelLao: "ຈັດການຜູ້ໃຊ້",
    labelEn: "Manage Users",
    description: "ເພີ່ມ, ແກ້ໄຂ ແລະ ລຶບຜູ້ໃຊ້ລະບົບ",
  },
  {
    key: "permission_manage",
    labelLao: "ຈັດການສິດ",
    labelEn: "Manage Permissions",
    description: "ຕັ້ງຄ່າສິດເຂົ້າໃຊ້ງານລະບົບ",
  },
  {
    key: "workflow_manage",
    labelLao: "ຈັດການ Workflow",
    labelEn: "Manage Workflow",
    description: "ຈັດການ Approval Workflow",
  },
  {
    key: "report_view",
    labelLao: "ເບິ່ງລາຍງານ",
    labelEn: "View Reports",
    description: "ເບິ່ງລາຍງານສະຫຼຸບ",
  },
  {
    key: "report_export",
    labelLao: "ສົ່ງອອກລາຍງານ",
    labelEn: "Export Reports",
    description: "ສົ່ງອອກລາຍງານ Excel/PDF",
  },
  {
    key: "module_manage",
    labelLao: "ຈັດການ Module",
    labelEn: "Manage Modules",
    description: "ເປີດ/ປິດ Module ໃນລະບົບ",
  },
  {
    key: "system_config",
    labelLao: "ຕັ້ງຄ່າລະບົບ",
    labelEn: "System Configuration",
    description: "ຕັ້ງຄ່າ Logo, ຊື່ລະບົບ ແລະ ຂໍ້ມູນທົ່ວໄປ",
  },
  {
    key: "audit_log_view",
    labelLao: "ເບິ່ງ Audit Log",
    labelEn: "View Audit Logs",
    description: "ເບິ່ງປະຫວັດການໃຊ້ງານ ແລະ ການປ່ຽນແປງ",
  },
  {
    key: "data_backup",
    labelLao: "ສຳຮອງ/ກູ້ຄືນຂໍ້ມູນ",
    labelEn: "Backup & Restore",
    description: "ສຳຮອງ ແລະ ກູ້ຄືນຂໍ້ມູນລະບົບ",
  },
  {
    key: "notification_manage",
    labelLao: "ຈັດການການແຈ້ງເຕືອນ",
    labelEn: "Manage Notifications",
    description: "ຕັ້ງຄ່າ ແລະ ສົ່ງການແຈ້ງເຕືອນ",
  },
  {
    key: "laofida_manage",
    labelLao: "ຈັດການ LaoFIDA",
    labelEn: "Manage LaoFIDA Sync",
    description: "ຕັ້ງຄ່າ ແລະ Sync ຂໍ້ມູນ LaoFIDA",
  },
  {
    key: "concession_manage",
    labelLao: "ຈັດການສຳປະທານ",
    labelEn: "Manage Concessions",
    description: "ຈັດການຂໍ້ມູນໂຄງການສຳປະທານ",
  },
  {
    key: "checkpoint_manage",
    labelLao: "ຈັດການດ່ານ",
    labelEn: "Manage Checkpoints",
    description: "ຈັດການດ່ານກວດກາ ແລະ ສິດຜູ້ໃຊ້ດ່ານ",
  },
];

const initialUsers: UserRecord[] = [
  {
    id: "usr_1",
    name: "ບຸນມີ ດວງດີ",
    email: "bounmi@mof.gov.la",
    role: "ວິຊາການ",
    department: "ພະແນກຄິດໄລ່ຊັບພະຍາກອນ",
    phone: "020 55 123 456",
    status: "active",
    lastLogin: "2026-03-04",
    category: "government",
    approvalStatus: "approved",
  },
  {
    id: "usr_2",
    name: "ຄຳສະຫວັນ",
    email: "khamsavan@mof.gov.la",
    role: "ຫົວໜ້າພະແນກ",
    department: "ພະແນກຄຸ້ມຄອງແຮ່ທາດ",
    phone: "020 55 789 012",
    status: "active",
    lastLogin: "2026-03-03",
    category: "government",
    approvalStatus: "approved",
  },
  {
    id: "usr_3",
    name: "ສົມພອນ ແກ້ວມະນີ",
    email: "somphon@mof.gov.la",
    role: "ຫົວໜ້າກົມ",
    department: "ກົມຄຸ້ມຄອງລາຍຮັບ",
    phone: "020 55 345 678",
    status: "active",
    lastLogin: "2026-03-04",
    category: "government",
    approvalStatus: "approved",
  },
  {
    id: "usr_4",
    name: "ທ່ານ ວິລະພົນ ສີສະຫວາດ",
    email: "admin@mts.com",
    role: "Super Admin",
    department: "ກະຊວງການເງິນ",
    phone: "020 55 000 001",
    status: "active",
    lastLogin: "2026-03-04",
    category: "admin",
    approvalStatus: "approved",
  },
  {
    id: "usr_5",
    name: "ນາງ ສຸກສະຫວັນ",
    email: "souksavan@mof.gov.la",
    role: "ວິຊາການ",
    department: "ພະແນກຄິດໄລ່ຊັບພະຍາກອນ",
    phone: "020 55 222 333",
    status: "inactive",
    lastLogin: "2026-02-15",
    category: "government",
    approvalStatus: "approved",
  },
  {
    id: "usr_6",
    name: "ບໍລິສັດ ລາວທອງ ຈຳກັດ",
    email: "info@laothong.la",
    role: "ບໍລິສັດ",
    department: "ຝ່າຍບໍລິຫານ",
    phone: "021 255 789",
    status: "active",
    lastLogin: "2026-03-04",
    category: "mining",
    approvalStatus: "approved",
    companyName: "ບໍລິສັດ ລາວທອງ ຈຳກັດ",
  },
  {
    id: "usr_7",
    name: "ທ. ສົມສະຫວັນ ພົມມະວົງ",
    email: "somsavan@phoubia.la",
    role: "ບໍລິສັດ",
    department: "ຝ່າຍຜະລິດ",
    phone: "020 77 456 789",
    status: "active",
    lastLogin: "2026-03-02",
    category: "mining",
    approvalStatus: "approved",
    companyName: "ບໍລິສັດ ພູເບັ້ຍ ມາຍນິງ",
  },
  {
    id: "usr_8",
    name: "ນ. ວັນນາ ສີສົມບັດ",
    email: "vanna@miningtrans.la",
    role: "ບໍລິສັດ",
    department: "ຝ່າຍຂົນສົ່ງ",
    phone: "020 99 123 456",
    status: "active",
    lastLogin: "2026-03-03",
    category: "transport",
    approvalStatus: "approved",
    companyName: "ບໍລິສັດ ຂົນສົ່ງແຮ່ທາດລາວ",
  },
  {
    id: "usr_9",
    name: "ທ. ຄຳພອນ ແສງສະຫວ່າງ",
    email: "khamphon@customs.gov.la",
    role: "ເຈົ້າໜ້າທີ່ດ່ານ",
    department: "ດ່ານກວດກາ ລາວ-ຫວຽດນາມ",
    phone: "020 55 888 999",
    status: "active",
    lastLogin: "2026-03-04",
    category: "checkpoint",
    approvalStatus: "approved",
    companyName: "",
  },
  {
    id: "usr_10",
    name: "ບໍລິສັດ ຄຳຄູນ ມາຍນິງ",
    email: "register@khamkhoun.la",
    role: "ບໍລິສັດ",
    department: "ຝ່າຍບໍລິຫານ",
    phone: "021 888 555",
    status: "inactive",
    lastLogin: "-",
    category: "mining",
    approvalStatus: "pending",
    companyName: "ບໍລິສັດ ຄຳຄູນ ມາຍນິງ",
    registeredAt: "2026-03-05",
  },
  {
    id: "usr_11",
    name: "ທ. ບຸນເລີດ ພິລາວົງ",
    email: "bounlerd@transport.la",
    role: "ບໍລິສັດ",
    department: "ຝ່າຍຂົນສົ່ງ",
    phone: "020 77 111 222",
    status: "inactive",
    lastLogin: "-",
    category: "transport",
    approvalStatus: "pending",
    companyName: "ບໍລິສັດ ຂົນສົ່ງລາວ ຈຳກັດ",
    registeredAt: "2026-03-04",
  },
];

const initialRolePermissions: RolePermission[] = [
  {
    id: "rp_1",
    roleName: "Super Admin",
    status: "active",
    permissions: allPermissions.map((p) => p.key),
    menuAccess: defaultMenuAccess(true, true),
  },
  {
    id: "rp_2",
    roleName: "ຫົວໜ້າກົມ",
    status: "active",
    permissions: [
      "dashboard_view",
      "overview_view",
      "calculation_view",
      "calculation_create",
      "calculation_edit",
      "calculation_delete",
      "calculation_approve",
      "company_view",
      "company_manage",
      "document_view",
      "document_export",
      "report_view",
      "report_export",
    ],
    menuAccess: defaultMenuAccess(true, true),
  },
  {
    id: "rp_3",
    roleName: "ຫົວໜ້າພະແນກ",
    status: "active",
    permissions: [
      "dashboard_view",
      "overview_view",
      "calculation_view",
      "calculation_create",
      "calculation_edit",
      "calculation_approve",
      "company_view",
      "document_view",
      "document_export",
      "report_view",
    ],
    menuAccess: defaultMenuAccess(true, false),
  },
  {
    id: "rp_4",
    roleName: "ວິຊາການ",
    status: "active",
    permissions: [
      "dashboard_view",
      "calculation_view",
      "calculation_create",
      "calculation_edit",
      "company_view",
      "document_view",
    ],
    menuAccess: defaultMenuAccess(true, false),
  },
];

function normalizeRoleId(roleValue: string, roles: RoleOption[]): string {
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

function getRoleOption(roleValue: string, roles: RoleOption[]): RoleOption | null {
  const roleId = normalizeRoleId(roleValue, roles);
  return roles.find((role) => role.id === roleId) ?? null;
}

function getRoleDisplayName(
  roleValue: string,
  roles: RoleOption[],
  useEnglish = false,
): string {
  const role = getRoleOption(roleValue, roles);
  if (role) return useEnglish ? role.labelEn : role.labelLo;
  return roleValue;
}

function buildRoleOptions(rows: RolePermissionRow[]): RoleOption[] {
  const merged = new Map<string, RoleOption>(
    BUILT_IN_ROLE_OPTIONS.map((role) => [role.id, role]),
  );

  for (const row of rows) {
    if (!row?.roleName) continue;
    const normalizedId = normalizeRoleId(row.roleName, BUILT_IN_ROLE_OPTIONS);
    const base = merged.get(normalizedId);
    const labelLo =
      row.displayNameLao || base?.labelLo || row.roleName || normalizedId;
    const labelEn =
      row.displayNameEn || base?.labelEn || row.displayNameLao || labelLo;
    merged.set(normalizedId, {
      id: normalizedId,
      labelLo,
      labelEn,
      isSystem: row.isSystem ?? base?.isSystem ?? false,
    });
  }

  return Array.from(merged.values());
}

function mapRoleRowsToPermissions(rows: RolePermissionRow[]): RolePermission[] {
  return rows.map((row) => ({
    id: String(row.id ?? row.roleName),
    roleName:
      row.displayNameLao ||
      getRoleDisplayName(row.roleName, BUILT_IN_ROLE_OPTIONS) ||
      row.roleName,
    permissions: [],
    menuAccess: Array.isArray(row.menuAccess) ? row.menuAccess : [],
    status: "active",
    isCustom: row.isSystem === false,
  }));
}

function mapSystemUserToRecord(u: any): UserRecord {
  return {
    id: String(u.id),
    name: u.name || "",
    email: u.email || "",
    role: u.role || "",
    department: u.department || "",
    phone: u.phone || "",
    status: u.status === "inactive" ? "inactive" : "active",
    lastLogin: "-",
    // ✱ Critical: persist profile_image / profileImage from the API row.
    // Without this the photo round-trips through state and gets nulled
    // on the next save (the form reads the stale record back into
    // formUser, then the empty profileImage replays to PATCH).
    profileImage: u.profile_image || u.profileImage || undefined,
    staffId: u.staff_id || u.staffId || undefined,
    staffName: u.staff_name || u.staffName || undefined,
    staffCode: u.staff_code || u.staffCode || undefined,
    employeeId: u.employee_id || u.employeeId || undefined,
    employeeName: u.employee_name || u.employeeName || undefined,
    category: (u.category || "government") as UserCategory,
    approvalStatus: (u.approval_status || u.approvalStatus || "approved") as ApprovalStatus,
    companyName: u.company_name || u.companyName || "",
    userMenuAccess: Array.isArray(u.user_menu_access ?? u.userMenuAccess)
      ? (u.user_menu_access ?? u.userMenuAccess)
      : undefined,
  };
}

function hydrateRolePermissions(data: RolePermission[]): RolePermission[] {
  return data.map((rp) => {
    const isSuperAdmin = rp.roleName === "Super Admin";
    const defaultOthers = isSuperAdmin;
    return {
      ...rp,
      menuAccess:
        rp.menuAccess && rp.menuAccess.length > 0
          ? ALL_MENU_ITEMS.map((mi) => {
            const existing = rp.menuAccess.find(
              (ma) => ma.route === mi.route,
            );
            if (!existing)
              return {
                route: mi.route,
                canView: defaultOthers,
                canCreate: defaultOthers,
                canEdit: defaultOthers,
                canDelete: defaultOthers,
                canApprove: defaultOthers,
                canExport: defaultOthers,
              };
            return {
              route: existing.route,
              canView: existing.canView ?? true,
              canCreate:
                existing.canCreate ?? existing.canEdit ?? defaultOthers,
              canEdit: existing.canEdit ?? defaultOthers,
              canDelete: existing.canDelete ?? defaultOthers,
              canApprove: existing.canApprove ?? defaultOthers,
              canExport: existing.canExport ?? defaultOthers,
            };
          })
          : defaultMenuAccess(true, defaultOthers),
    };
  });
}

export function UserSettingsPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const {
    isMember: isQuickLoginMember,
    add: addQuickLogin,
    remove: removeQuickLogin,
    setPassword: setQuickLoginPassword,
  } = useQuickLogin();

  // Password capture for adding a user to Quick Login from this row's toggle.
  const [qlPwdTarget, setQlPwdTarget] = useState<UserRecord | null>(null);
  const [qlPwdDraft, setQlPwdDraft] = useState("");
  const [qlPwdShow, setQlPwdShow] = useState(false);
  const [qlPwdError, setQlPwdError] = useState<string | null>(null);
  const [qlPwdBusy, setQlPwdBusy] = useState(false);

  const closeQuickLoginPwdModal = () => {
    setQlPwdTarget(null);
    setQlPwdDraft("");
    setQlPwdShow(false);
    setQlPwdError(null);
  };

  const verifyQuickLoginPwdAndAdd = async () => {
    if (!qlPwdTarget) return;
    if (!qlPwdDraft) {
      setQlPwdError(
        language === "lo" ? "ກະລຸນາປ້ອນລະຫັດຜ່ານ" : "Please enter a password",
      );
      return;
    }
    setQlPwdBusy(true);
    setQlPwdError(null);
    try {
      const res = await fetch("/api/auth/login", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: qlPwdTarget.email,
          password: qlPwdDraft,
        }),
      });
      const data = res.ok ? await res.json().catch(() => null) : null;
      if (!res.ok || !data?.success) {
        setQlPwdError(
          language === "lo" ? "ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ" : "Incorrect password",
        );
        return;
      }
      addQuickLogin({
        id: qlPwdTarget.id,
        email: qlPwdTarget.email,
        name: qlPwdTarget.name,
        role: qlPwdTarget.role,
        profileImage: qlPwdTarget.profileImage,
      });
      // Persist the verified password in the encrypted store so the tile
      // can auto-login without prompting. The add call may not have
      // finished hitting the API yet, but the password mutation only
      // needs the email — it resolves the row server-side.
      try {
        await setQuickLoginPassword(qlPwdTarget.email, qlPwdDraft);
      } catch (e) {
        console.warn("[Quick Login] password save failed", e);
      }
      toast({
        variant: "success",
        title:
          language === "lo"
            ? "ເພີ່ມເຂົ້າ Quick Login"
            : "Added to Quick Login",
        description: qlPwdTarget.name,
      });
      closeQuickLoginPwdModal();
    } catch {
      setQlPwdError(
        language === "lo" ? "ເກີດຂໍ້ຜິດພາດ" : "Something went wrong",
      );
    } finally {
      setQlPwdBusy(false);
    }
  };

  // Active tab driven by `?tab=<users|permissions>` (deep-linkable +
  // Back/Forward). Replaces the old lazy-init + location effect.
  const [activeTab, setActiveTab] = useTabParam<SettingsTab>(
    ["users", "permissions"] as const,
  );
  // Tab selection now holds a high-level group key, not a raw category.
  // Only 3 groups remain (admin / government / company) — default to
  // the first one since the "all" tab was removed.
  const [activeCategory, setActiveCategory] =
    useState<UserGroupKey>("admin");
  const [approvalFilter, setApprovalFilter] = useState<ApprovalStatus | "all">(
    "all",
  );
  // Start empty and fill from /api/system-users (see effect below). Was seeded
  // with the hardcoded `initialUsers` demo accounts.
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [rolePermissions, setRolePermissions] = useState<RolePermission[]>(
    initialRolePermissions,
  );
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>(
    BUILT_IN_ROLE_OPTIONS,
  );
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formUser, setFormUser] = useState<
    Partial<UserRecord & { password: string }>
  >({});
  // Company directory — used to link a "Company" user account to a specific
  // company (so the account is created on behalf of that company).
  const [companyList, setCompanyList] = useState<
    { id: number; name: string }[]
  >([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // API caps pageSize at 100 — page through so the picker lists every company.
        const arr = await fetchAllPages<any>("/api/companies");
        if (cancelled) return;
        setCompanyList(
          arr
            .map((c: any) => ({
              id: c.id,
              name: c.nameLao || c.name_lao || c.nameEnglish || "",
            }))
            .filter((c: { name: string }) => c.name.trim() !== ""),
        );
      } catch {
        /* ignore — company picker just shows empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const [formRole, setFormRole] = useState<Partial<RolePermission>>({});
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);
  const [editingMenuAccess, setEditingMenuAccess] = useState<MenuAccess[]>(
    defaultMenuAccess(true, true),
  );
  const [expandedModulesInForm, setExpandedModulesInForm] = useState<
    Set<string>
  >(new Set());
  const [formUserMenuAccess, setFormUserMenuAccess] = useState<
    UserMenuAccess[]
  >([]);
  const [expandedUserModules, setExpandedUserModules] = useState<Set<string>>(
    new Set(),
  );
  const [showUserPermSection, setShowUserPermSection] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [quickAssignRoleUserId, setQuickAssignRoleUserId] = useState<string | null>(null);
  const [quickAssignSaving, setQuickAssignSaving] = useState(false);
  const quickAssignSavingRef = useRef(false);
  const [hrEmployees, setHrEmployees] = useState<HrEmployee[]>([]);

  const handleQuickRoleAssign = useCallback(
    async (userId: string, newRole: string) => {
      if (!newRole) return;
      quickAssignSavingRef.current = true;
      setQuickAssignSaving(true);
      try {
        const res = await fetch(`/api/system-users/${userId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ role: newRole }),
        });
        if (res.ok) {
          setUsers((prev) =>
            prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)),
          );
          toast({
            variant: "success",
            title: "ປ່ຽນ Role ສຳເລັດ",
            description: `ກຳນົດ Role ໃໝ່ສຳເລັດ`,
          });
        } else {
          const err = await res.json().catch(() => ({}));
          toast({
            title: "ບໍ່ສຳເລັດ",
            description: err.error || "ປ່ຽນ Role ບໍ່ສຳເລັດ",
            variant: "destructive",
          });
        }
      } catch {
        toast({ title: "ຜິດພາດ", variant: "destructive" });
      } finally {
        quickAssignSavingRef.current = false;
        setQuickAssignSaving(false);
        setQuickAssignRoleUserId(null);
      }
    },
    [toast],
  );

  const [expandedModulesInline, setExpandedModulesInline] = useState<
    Set<string>
  >(new Set(SIDEBAR_MODULE_IDS as unknown as string[]));
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(PERM_CATEGORY_GROUPS.map((c) => c.id)),
  );
  const [inlinePermTab, setInlinePermTab] = useState<"module" | "action">(
    "module",
  );
  const [moduleEnabled, setModuleEnabled] = useState<Record<string, boolean>>(
    () => {
      const result: Record<string, boolean> = {};
      MODULE_IDS.forEach((id) => {
        result[id] = true;
      });
      try {
        const saved = localStorage.getItem(STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
        if (saved) {
          const arr = JSON.parse(saved);
          if (Array.isArray(arr))
            arr.forEach((m: any) => {
              if (m.id && typeof m.enabled === "boolean")
                result[m.id] = m.enabled;
            });
        }
      } catch (err) { console.warn("[Ignored Error]", err); }
      return result;
    },
  );
  useEffect(() => {
    const syncHandler = () => {
      setModuleEnabled(() => {
        const r: Record<string, boolean> = {};
        MODULE_IDS.forEach((id) => {
          r[id] = true;
        });
        try {
          const s = localStorage.getItem(STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
          if (s) {
            const a = JSON.parse(s);
            if (Array.isArray(a))
              a.forEach((m: any) => {
                if (m.id && typeof m.enabled === "boolean") r[m.id] = m.enabled;
              });
          }
        } catch (err) { console.warn("[Ignored Error]", err); }
        return r;
      });
    };
    window.addEventListener(EVENT_NAME, syncHandler);
    window.addEventListener("storage", syncHandler);
    return () => {
      window.removeEventListener(EVENT_NAME, syncHandler);
      window.removeEventListener("storage", syncHandler);
    };
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickAvatarInputRef = useRef<HTMLInputElement>(null);
  const [quickAvatarUserId, setQuickAvatarUserId] = useState<string | null>(
    null,
  );

  const handleQuickAvatarClick = useCallback((userId: string) => {
    setQuickAvatarUserId(userId);
    setTimeout(() => quickAvatarInputRef.current?.click(), 0);
  }, []);

  const handleQuickAvatarChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !quickAvatarUserId) return;
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "ໄຟລ໌ໃຫຍ່ເກີນໄປ",
          description: "ຂະໜາດຮູບພາບຕ້ອງບໍ່ເກີນ 2MB",
          variant: "destructive",
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement("canvas");
          const maxSize = 200;
          let w = img.width;
          let h = img.height;
          if (w > maxSize || h > maxSize) {
            if (w > h) {
              h = Math.round((h * maxSize) / w);
              w = maxSize;
            } else {
              w = Math.round((w * maxSize) / h);
              h = maxSize;
            }
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          const uid = quickAvatarUserId;
          const changedUser = users.find((u) => u.id === uid);
          setUsers((prev) =>
            prev.map((u) =>
              u.id === uid ? { ...u, profileImage: dataUrl } : u,
            ),
          );
          try {
            await apiRequest("PATCH", `/api/system-users/${uid}`, {
              profileImage: dataUrl,
            });
          } catch (err) { console.warn("[Ignored Error]", err); }
          if (changedUser) {
            window.dispatchEvent(
              new CustomEvent("user-avatar-changed", {
                detail: { email: changedUser.email, profileImage: dataUrl },
              }),
            );
          }
          toast({ variant: "success", title: "ອັບເດດຮູບສຳເລັດ" });
          setQuickAvatarUserId(null);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
      if (quickAvatarInputRef.current) quickAvatarInputRef.current.value = "";
    },
    [quickAvatarUserId, toast, users],
  );

  const [orgData, setOrgData] = useState<OrgData>({
    staff: [],
    departments: [],
    positions: [],
  });

  useEffect(() => {
    const handleTabEvent = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (tab === "users" || tab === "permissions") {
        setActiveTab(tab);
        setSearch("");
        setShowForm(false);
        setEditingId(null);
        setDeleteConfirmId(null);
      }
    };
    window.addEventListener("user-settings-tab", handleTabEvent);
    return () =>
      window.removeEventListener("user-settings-tab", handleTabEvent);
  }, []);

  useEffect(() => {
    fetchOrgStaffData().then(setOrgData);
  }, []);

  useEffect(() => {
    if (showForm && activeTab === "users") {
      fetchOrgStaffData().then(setOrgData);
      fetch("/api/hr-employees", { credentials: "include" })
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setHrEmployees(data);
        })
        .catch(() => { });
    }
  }, [showForm, activeTab]);

  const activeStaff = useMemo(
    () => orgData.staff.filter((s) => s.status === "active"),
    [orgData.staff],
  );

  const getDepartmentName = useCallback(
    (depId: string) => {
      const dep = orgData.departments.find((d) => d.id === depId);
      return dep ? dep.nameLao : "";
    },
    [orgData.departments],
  );

  const getPositionName = useCallback(
    (posId: string) => {
      const pos = orgData.positions.find((p) => p.id === posId);
      return pos ? pos.nameLao : "";
    },
    [orgData.positions],
  );

  const handleStaffSelect = useCallback(
    (staffId: string) => {
      if (!staffId) {
        setFormUser((p) => ({
          ...p,
          staffId: undefined,
          name: "",
          email: "",
          phone: "",
          department: "",
        }));
        return;
      }
      const staff = orgData.staff.find((s) => s.id === staffId);
      if (staff) {
        const deptName = getDepartmentName(staff.orgDepartmentId || "");
        setFormUser((p) => ({
          ...p,
          staffId: staff.id,
          name: staff.nameLao,
          email: staff.email || p.email,
          phone: staff.phone || p.phone,
          department: deptName || p.department,
          // Pull the staff's profile photo into the user record.
          // Priority: staff.photo (when present) > whatever the form
          // already had. This means picking a staff member always
          // syncs their photo across — admins still get the upload
          // control to override afterwards.
          profileImage: staff.photo || p.profileImage || undefined,
        }));
      }
    },
    [orgData.staff, getDepartmentName],
  );

  const handleHrEmployeeSelect = useCallback(
    (empIdStr: string) => {
      if (!empIdStr) {
        setFormUser((p) => ({ ...p, employeeId: undefined, employeeName: undefined }));
        return;
      }
      const emp = hrEmployees.find((e) => String(e.id) === empIdStr);
      if (emp) {
        const fullName = `${emp.first_name} ${emp.last_name}`;
        setFormUser((p) => ({
          ...p,
          employeeId: emp.id,
          employeeName: fullName,
          name: p.name || fullName,
          department: p.department || emp.department || "",
        }));
      }
    },
    [hrEmployees],
  );

  const handleProfileImageChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!file.type.startsWith("image/")) {
        toast({
          title: "ຜິດພາດ",
          description: "ກະລຸນາເລືອກໄຟລ໌ຮູບພາບເທົ່ານັ້ນ",
          variant: "destructive",
        });
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "ໄຟລ໌ໃຫຍ່ເກີນໄປ",
          description: "ຂະໜາດຮູບພາບຕ້ອງບໍ່ເກີນ 2MB",
          variant: "destructive",
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const maxSize = 200;
          let w = img.width;
          let h = img.height;
          if (w > maxSize || h > maxSize) {
            if (w > h) {
              h = Math.round((h * maxSize) / w);
              w = maxSize;
            } else {
              w = Math.round((w * maxSize) / h);
              h = maxSize;
            }
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          setFormUser((p) => ({ ...p, profileImage: dataUrl }));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    },
    [toast],
  );

  const removeProfileImage = useCallback(() => {
    setFormUser((p) => ({ ...p, profileImage: undefined }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  useEffect(() => {
    // Route-level access is enforced by <RoutePermissionGuard /> in App.tsx,
    // which honors per-role menu permissions. Here we only redirect when
    // there is no auth at all.
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (!stored) navigate("/");
    } catch {
      navigate("/");
    }
  }, [navigate]);

  useEffect(() => {
    fetch("/api/system-users", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        // Always reflect the real /api/system-users result (incl. empty).
        // Previously only replaced the seeded `initialUsers` when the API was
        // non-empty, so an empty backend showed fake seed accounts.
        if (data && Array.isArray(data)) {
          setUsers(data.map(mapSystemUserToRecord));
        }
        setUsersLoaded(true);
      })
      .catch((err) => {
        console.error("Failed to fetch system users", err);
        setUsersLoaded(true);
      });
  }, []);

  const loadAvailableRoles = useCallback(async () => {
    setRolesLoaded(false);
    try {
      const tableRes = await fetch("/api/role-permissions", {
        credentials: "include",
      });
      if (tableRes.ok) {
        const rows = (await tableRes.json()) as RolePermissionRow[];
        if (Array.isArray(rows) && rows.length > 0) {
          setAvailableRoles(buildRoleOptions(rows));
          setRolePermissions(mapRoleRowsToPermissions(rows));
          setRolesLoaded(true);
          return;
        }
      }

      const configRes = await fetch("/api/system-config/role_permissions", {
        credentials: "include",
      });
      if (configRes.ok) {
        const configData = await configRes.json();
        if (Array.isArray(configData) && configData.length > 0) {
          setAvailableRoles(
            buildRoleOptions(
              configData.map((row: any) => ({
                roleName: String(row.roleName || ""),
                displayNameLao: row.displayNameLao,
                displayNameEn: row.displayNameEn,
                menuAccess: row.menuAccess,
                isSystem: row.isSystem,
              })),
            ),
          );
          setRolePermissions(hydrateRolePermissions(configData));
          setRolesLoaded(true);
          return;
        }
      }

      setAvailableRoles(BUILT_IN_ROLE_OPTIONS);
      setRolePermissions(initialRolePermissions);
      fetch("/api/system-config/role_permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initialRolePermissions),
        credentials: "include",
      }).catch((err) => console.error("Failed to initialize permissions", err));
    } catch (err) {
      console.error("Failed to fetch role permissions", err);
      setAvailableRoles(BUILT_IN_ROLE_OPTIONS);
      setRolePermissions(initialRolePermissions);
    } finally {
      setRolesLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadAvailableRoles();
  }, [loadAvailableRoles]);

  useEffect(() => {
    const syncRoles = () => {
      loadAvailableRoles().catch((err) =>
        console.error("Failed to refresh role permissions", err),
      );
    };
    window.addEventListener(EVENT_NAME, syncRoles);
    return () => window.removeEventListener(EVENT_NAME, syncRoles);
  }, [loadAvailableRoles]);

  const saveRolesToApi = useCallback(
    (roles: RolePermission[]) => {
      const normalizedRoles = roles.map((role) => {
        const roleId = normalizeRoleId(role.roleName, availableRoles);
        const roleOption = getRoleOption(role.roleName, availableRoles);
        return {
          roleName: roleId,
          displayNameLao: roleOption?.labelLo || role.roleName,
          displayNameEn:
            roleOption?.labelEn || roleOption?.labelLo || role.roleName,
          moduleAccess: [],
          menuAccess: role.menuAccess,
          isSystem: !role.isCustom,
        };
      });

      fetch("/api/system-config/role_permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalizedRoles),
        credentials: "include",
      }).catch((err) => console.error("Failed to save roles to api", err));

      Promise.allSettled(
        normalizedRoles.map((role) =>
          fetch(`/api/role-permissions/${encodeURIComponent(role.roleName)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(role),
            credentials: "include",
          }),
        ),
      ).catch((err) =>
        console.error("Failed to sync role permissions table", err),
      );

      saveRolePermissionsCache(normalizedRoles);
    },
    [availableRoles],
  );

  const resetForm = useCallback(() => {
    setShowForm(false);
    setEditingId(null);
    setFormUser({});
    setFormRole({});
    setEditingPermissions([]);
    setEditingMenuAccess(defaultMenuAccess(true, true));
    setExpandedModulesInForm(new Set());
    setFormUserMenuAccess([]);
    setExpandedUserModules(new Set());
    setShowUserPermSection(false);
    setShowPassword(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const handleAdd = useCallback(() => {
    resetForm();
    if (activeTab === "permissions") {
      setEditingPermissions([]);
      setEditingMenuAccess(defaultMenuAccess(true, true));
    }
    setShowForm(true);
  }, [resetForm, activeTab]);

  // Auto-select a default role when the CREATE form is open and no role is
  // chosen yet. The "Role" field is required — leaving it on the placeholder
  // silently blocks Save (validation toast, no POST), which looks like "can't
  // create". Defaulting to the first role applicable to the selected user-type
  // removes that dead-end; the user can still change it.
  useEffect(() => {
    if (!showForm || editingId) return;
    if (formUser.role) return;
    const cat = formUser.category || defaultCategoryForGroup(activeCategory);
    const applicable = availableRoles.filter(
      (r) =>
        !r.categories ||
        r.categories.length === 0 ||
        r.categories.includes(cat as UserCategory),
    );
    if (applicable.length > 0) {
      setFormUser((p) => ({ ...p, role: applicable[0].id }));
    }
  }, [
    showForm,
    editingId,
    formUser.role,
    formUser.category,
    availableRoles,
    activeCategory,
  ]);

  const handleEditUser = useCallback(
    (id: string, openPerms = false) => {
      const item = users.find((u) => u.id === id);
      if (item) {
        setEditingId(id);
        setFormUser({
          ...item,
          role: normalizeRoleId(item.role, availableRoles),
        });
        const existingAccess: UserMenuAccess[] = Array.isArray(
          item.userMenuAccess,
        )
          ? item.userMenuAccess
          : [];
        const hydrated: UserMenuAccess[] = ALL_MENU_ITEMS.map((mi) => {
          const ex = existingAccess.find((a) => a.route === mi.route);
          return ex ?? { route: mi.route, canView: true, canEdit: false };
        });
        setFormUserMenuAccess(hydrated);
        if (openPerms) setShowUserPermSection(true);
        setShowForm(true);
      }
    },
    [availableRoles, users],
  );

  const handleEditRole = useCallback(
    (id: string) => {
      const item = rolePermissions.find((r) => r.id === id);
      if (item) {
        const isSuperAdmin = item.roleName === "Super Admin";
        const defaultEdit = isSuperAdmin;
        setEditingId(id);
        setFormRole({ ...item });
        setEditingPermissions([...item.permissions]);
        setEditingMenuAccess(
          item.menuAccess && item.menuAccess.length > 0
            ? ALL_MENU_ITEMS.map((mi) => {
              const existing = item.menuAccess.find(
                (ma) => ma.route === mi.route,
              );
              return existing
                ? { ...existing }
                : {
                  route: mi.route,
                  canView: defaultEdit,
                  canCreate: defaultEdit,
                  canEdit: defaultEdit,
                  canDelete: false,
                  canApprove: false,
                  canExport: false,
                };
            })
            : defaultMenuAccess(true, defaultEdit),
        );
        setShowForm(true);
      }
    },
    [rolePermissions],
  );

  const handleDeleteUser = useCallback(
    async (id: string) => {
      const user = users.find((u) => u.id === id);
      if (user && normalizeRoleId(user.role, availableRoles) === "super_admin") {
        toast({
          title: "ບໍ່ສາມາດລຶບ",
          description: "ບໍ່ສາມາດລຶບ Super Admin ໄດ້",
          variant: "destructive",
        });
        return;
      }
      try {
        await apiRequest("DELETE", `/api/system-users/${id}`);
        setUsers((prev) => prev.filter((u) => u.id !== id));
        setDeleteConfirmId(null);
        toast({ variant: "error", title: "ລຶບສຳເລັດ", description: "ຜູ້ໃຊ້ໄດ້ຖືກລຶບແລ້ວ" });
      } catch (err) {
        console.error("Failed to delete user", err);
        toast({
          title: "ຜິດພາດ",
          description: "ບໍ່ສາມາດລຶບຜູ້ໃຊ້ໄດ້",
          variant: "destructive",
        });
      }
    },
    [availableRoles, users, toast],
  );

  const handleDeleteRole = useCallback(
    (id: string) => {
      const role = rolePermissions.find((r) => r.id === id);
      if (role?.roleName === "Super Admin") {
        toast({
          title: "ບໍ່ສາມາດລຶບ",
          description: "ບໍ່ສາມາດລຶບບົດບາດ Super Admin ໄດ້",
          variant: "destructive",
        });
        return;
      }
      setRolePermissions((prev) => {
        const updated = prev.filter((r) => r.id !== id);
        saveRolesToApi(updated);
        return updated;
      });
      setDeleteConfirmId(null);
      toast({ variant: "error", title: "ລຶບສຳເລັດ", description: "ບົດບາດໄດ້ຖືກລຶບແລ້ວ" });
    },
    [rolePermissions, toast, saveRolesToApi],
  );

  const handleSaveUser = useCallback(async () => {
    const effectiveCategory =
      formUser.category || defaultCategoryForGroup(activeCategory);
    const normalizedRoleId = formUser.role
      ? normalizeRoleId(formUser.role, availableRoles)
      : "";
    if (
      !formUser.name ||
      !formUser.email ||
      !normalizedRoleId ||
      !effectiveCategory
    ) {
      toast({
        title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
        description: "ປະເພດຜູ້ໃຊ້, ຊື່, ອີເມວ ແລະ ບົດບາດ ຈຳເປັນ",
        variant: "destructive",
      });
      return;
    }
    // A "Company" user must be linked to a specific company.
    const isCompanyTypeUser =
      effectiveCategory === "mining" || effectiveCategory === "transport";
    if (isCompanyTypeUser && !(formUser.companyName || "").trim()) {
      toast({
        title: "ກະລຸນາເລືອກບໍລິສັດ",
        description: "ຜູ້ໃຊ້ປະເພດ ບໍລິສັດ ຕ້ອງເລືອກບໍລິສັດກ່ອນ",
        variant: "destructive",
      });
      return;
    }
    if (!editingId && !(formUser.password && formUser.password.trim())) {
      toast({
        title: "ກະລຸນາປ້ອນລະຫັດຜ່ານ",
        description: "ການສ້າງຜູ້ໃຊ້ໃໝ່ຕ້ອງກຳນົດລະຫັດຜ່ານ",
        variant: "destructive",
      });
      return;
    }

    const apiData: Record<string, any> = {
      name: formUser.name!,
      email: formUser.email!,
      role: normalizedRoleId,
      department: formUser.department || "",
      phone: formUser.phone || "",
      status: formUser.status || "active",
      staffId: formUser.staffId || null,
      employeeId: formUser.employeeId || null,
      category: (formUser.category ||
        defaultCategoryForGroup(activeCategory) ||
        "government") as string,
      approvalStatus: formUser.approvalStatus || "approved",
      companyName: formUser.companyName || "",
      profileImage: formUser.profileImage || null,
      userMenuAccess: formUserMenuAccess.length > 0 ? formUserMenuAccess : null,
      ...(formUser.password && formUser.password.trim()
        ? { password: formUser.password.trim() }
        : {}),
    };

    try {
      if (editingId) {
        const res = await apiRequest(
          "PATCH",
          `/api/system-users/${editingId}`,
          apiData,
        );
        const updated = await res.json();
        setUsers((prev) =>
          prev.map((u) =>
            u.id === editingId ? mapSystemUserToRecord(updated) : u,
          ),
        );
        try {
          const authData = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
          if (authData) {
            const auth = JSON.parse(authData);
            const editedUserRecord = users.find((u) => u.id === editingId);
            if (editedUserRecord && editedUserRecord.email === auth.email) {
              localStorage.setItem( // allowed: auth session state — must be local
                "mts_auth",
                JSON.stringify({
                  ...auth,
                  name: formUser.name,
                  role: getRoleDisplayName(normalizedRoleId, availableRoles),
                  roleKey: normalizedRoleId,
                  email: formUser.email,
                }),
              );
            }
          }
        } catch (err) { console.warn("[Ignored Error]", err); }
      } else {
        const res = await apiRequest("POST", "/api/system-users", apiData);
        const created = await res.json();
        setUsers((prev) => [...prev, mapSystemUserToRecord(created)]);
      }
    } catch (err) {
      toast({
        title: "ຜິດພາດ",
        description:
          err instanceof Error && err.message.includes("409")
            ? "ອີເມວນີ້ຖືກໃຊ້ແລ້ວ"
            : "ບໍ່ສາມາດບັນທຶກຂໍ້ມູນໄດ້",
        variant: "destructive",
      });
      return;
    }

    resetForm();
    if (editingId) {
      toast({ variant: "success", title: "ແກ້ໄຂສຳເລັດ" });
    } else {
      toast({ variant: "success", title: "ເພີ່ມສຳເລັດ" });
    }
  }, [
    editingId,
    formUser,
    formUserMenuAccess,
    toast,
    resetForm,
    users,
    activeCategory,
    availableRoles,
  ]);

  const handleSaveRole = useCallback(() => {
    if (!formRole.roleName) {
      toast({
        title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
        description: "ຊື່ບົດບາດ ຈຳເປັນ",
        variant: "destructive",
      });
      return;
    }
    let newRoles: RolePermission[];
    setRolePermissions((prev) => {
      if (editingId) {
        newRoles = prev.map((r) =>
          r.id === editingId
            ? ({
              ...r,
              roleName: formRole.roleName!,
              permissions: editingPermissions,
              menuAccess: editingMenuAccess,
              status: formRole.status || "active",
            } as RolePermission)
            : r,
        );
      } else {
        newRoles = [
          ...prev,
          {
            id: generateId(),
            roleName: formRole.roleName!,
            permissions: editingPermissions,
            menuAccess: editingMenuAccess,
            status: "active",
            isCustom: true,
          },
        ];
      }
      saveRolesToApi(newRoles);
      return newRoles;
    });
    resetForm();
    toast({ variant: "success", title: editingId ? "ແກ້ໄຂສຳເລັດ" : "ເພີ່ມສຳເລັດ" });
  }, [
    editingId,
    formRole,
    editingPermissions,
    editingMenuAccess,
    toast,
    resetForm,
    saveRolesToApi,
  ]);

  const toggleMenuAccess = useCallback((route: string, field: PermField) => {
    setEditingMenuAccess((prev) =>
      prev.map((ma) => (ma.route !== route ? ma : applyPermToggle(ma, field))),
    );
  }, []);

  const toggleModuleMenuAccess = useCallback(
    (moduleId: string, field: PermField, value: boolean) => {
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setEditingMenuAccess((prev) =>
        prev.map((ma) =>
          !routes.includes(ma.route)
            ? ma
            : applyBulkPermToggle(ma, field, value),
        ),
      );
    },
    [],
  );

  const toggleFormModule = useCallback((moduleId: string) => {
    setExpandedModulesInForm((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }, []);

  const handleApproveUser = useCallback(
    (id: string) => {
      const user = users.find((u) => u.id === id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
              ...u,
              approvalStatus: "approved" as ApprovalStatus,
              status: "active",
            }
            : u,
        ),
      );
      apiRequest("PATCH", `/api/system-users/${id}`, {
        approvalStatus: "approved",
        status: "active",
      }).catch((err) => console.error("Failed to approve user", err));
      toast({ variant: "success", title: "ອະນຸມັດສຳເລັດ", description: "ຜູ້ໃຊ້ໄດ້ຖືກອະນຸມັດແລ້ວ" });
      try {
        const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
        if (user)
          notifyUserApproved(user.name, user.email, auth.name || "Admin");
      } catch (err) { console.warn("[Ignored Error]", err); }
    },
    [toast, users],
  );

  const handleRejectUser = useCallback(
    (id: string) => {
      const user = users.find((u) => u.id === id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
              ...u,
              approvalStatus: "rejected" as ApprovalStatus,
              status: "inactive",
            }
            : u,
        ),
      );
      apiRequest("PATCH", `/api/system-users/${id}`, {
        approvalStatus: "rejected",
        status: "inactive",
      }).catch((err) => console.error("Failed to reject user", err));
      toast({ variant: "error", title: "ປະຕິເສດແລ້ວ", description: "ການລົງທະບຽນຖືກປະຕິເສດ" });
      try {
        const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
        if (user)
          notifyUserRejected(user.name, user.email, auth.name || "Admin");
      } catch (err) { console.warn("[Ignored Error]", err); }
    },
    [toast, users],
  );

  const pendingCount = useMemo(
    () => users.filter((u) => u.approvalStatus === "pending").length,
    [users],
  );

  // Counts per high-level group (admin / government / company), not per
  // raw category — government rolls up government+checkpoint, company
  // rolls up mining+transport.
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: users.length };
    USER_GROUPS.forEach((g) => {
      if (g.key === "all") return;
      counts[g.key] = users.filter((u) =>
        g.categories.includes(u.category),
      ).length;
    });
    return counts;
  }, [users]);

  const togglePermission = useCallback((key: string) => {
    setEditingPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  }, []);

  const selectAllPermissions = useCallback(() => {
    setEditingPermissions(allPermissions.map((p) => p.key));
  }, []);

  const clearAllPermissions = useCallback(() => {
    setEditingPermissions([]);
  }, []);

  const selectedRole = useMemo(() => {
    if (selectedRoleId)
      return rolePermissions.find((r) => r.id === selectedRoleId) || null;
    return rolePermissions[0] || null;
  }, [selectedRoleId, rolePermissions]);

  useEffect(() => {
    if (rolePermissions.length > 0) {
      if (
        !selectedRoleId ||
        !rolePermissions.find((r) => r.id === selectedRoleId)
      ) {
        setSelectedRoleId(rolePermissions[0].id);
      }
    }
  }, [rolePermissions, selectedRoleId]);

  const inlineToggleMenuAccess = useCallback(
    (roleId: string, route: string, field: PermField) => {
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) => (ma.route !== route ? ma : applyPermToggle(ma, field)),
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineToggleModuleMenuAccess = useCallback(
    (roleId: string, moduleId: string, field: PermField, value: boolean) => {
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) =>
              !routes.includes(ma.route)
                ? ma
                : applyBulkPermToggle(ma, field, value),
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineToggleBtnAccess = useCallback(
    (roleId: string, route: string, field: BtnField) => {
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) =>
              ma.route !== route
                ? ma
                : { ...ma, [field]: !(ma[field] ?? true) },
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineToggleBtnModuleAccess = useCallback(
    (roleId: string, moduleId: string, field: BtnField, value: boolean) => {
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) =>
              !routes.includes(ma.route) ? ma : { ...ma, [field]: value },
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const toggleExpandedCategory = useCallback((catId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  }, []);

  const inlineToggleCategoryMenuAccess = useCallback(
    (roleId: string, catId: string, value: boolean) => {
      const cat = PERM_CATEGORY_GROUPS.find((c) => c.id === catId);
      if (!cat) return;
      const routes = cat.moduleIds.flatMap((mid) =>
        ALL_MENU_ITEMS.filter((mi) => mi.moduleId === mid).map(
          (mi) => mi.route,
        ),
      );
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) => {
              if (!routes.includes(ma.route)) return ma;
              return {
                ...ma,
                canView: value,
                canCreate: value,
                canEdit: value,
                canDelete: value,
                canApprove: value,
                canExport: value,
              };
            },
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineToggleModuleSimplePerms = useCallback(
    (roleId: string, moduleId: string, spKey: string, value: boolean) => {
      const sp = SIMPLE_PERM_FIELDS.find((f) => f.key === spKey);
      if (!sp) return;
      const routes = ALL_MENU_ITEMS.filter(
        (mi) => mi.moduleId === moduleId,
      ).map((mi) => mi.route);
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const newAccess = (r.menuAccess || defaultMenuAccess(true, true)).map(
            (ma) => {
              if (!routes.includes(ma.route)) return ma;
              const patch: Partial<MenuAccess> = {};
              sp.applies.forEach((f) => {
                patch[f] = value;
              });
              if (value && sp.applies.some((f) => f !== "canView"))
                patch.canView = true;
              return { ...ma, ...patch };
            },
          );
          return { ...r, menuAccess: newAccess };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineTogglePermission = useCallback(
    (roleId: string, permKey: string) => {
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          const has = r.permissions.includes(permKey);
          return {
            ...r,
            permissions: has
              ? r.permissions.filter((p) => p !== permKey)
              : [...r.permissions, permKey],
          };
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const inlineToggleAllPermsInCategory = useCallback(
    (roleId: string, permKeys: string[], value: boolean) => {
      setRolePermissions((prev) => {
        const updated = prev.map((r) => {
          if (r.id !== roleId) return r;
          if (value) {
            const newPerms = Array.from(
              new Set([...r.permissions, ...permKeys]),
            );
            return { ...r, permissions: newPerms };
          } else {
            return {
              ...r,
              permissions: r.permissions.filter((p) => !permKeys.includes(p)),
            };
          }
        });
        saveRolesToApi(updated);
        return updated;
      });
    },
    [saveRolesToApi],
  );

  const toggleInlineModule = useCallback((moduleId: string) => {
    setExpandedModulesInline((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }, []);

  const toggleModuleEnabled = useCallback((moduleId: string) => {
    setModuleEnabled((prev) => {
      const newState = { ...prev, [moduleId]: !prev[moduleId] };
      let existingModules: any[] = [];
      try {
        const s = localStorage.getItem(STORAGE_KEY); // allowed: module/menu config — write-through cache synced from /api/system-config
        if (s) existingModules = JSON.parse(s);
      } catch (err) { console.warn("[Ignored Error]", err); }
      const modules = MODULE_IDS.map((id) => {
        const existing = existingModules.find((m: any) => m.id === id);
        return {
          id,
          enabled: newState[id] !== false,
          roles: existing?.roles || [],
        };
      });
      saveModuleConfig(modules);
      return newState;
    });
  }, []);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        if (activeCategory !== "all") {
          const cats = categoriesForGroup(activeCategory);
          if (!cats.includes(u.category)) return false;
        }
        if (approvalFilter !== "all" && u.approvalStatus !== approvalFilter)
          return false;
        if (!search) return true;
        const roleLabel = getRoleDisplayName(u.role, availableRoles);
        const searchLower = normalizeSearchText(search);
        return (
          u.name.includes(search) ||
          normalizeSearchText(u.email).includes(searchLower) ||
          normalizeSearchText(roleLabel).includes(searchLower) ||
          normalizeSearchText(u.role).includes(searchLower) ||
          u.department.includes(search) ||
          (u.companyName || "").includes(search)
        );
      }),
    [users, search, activeCategory, approvalFilter, availableRoles],
  );

  const filteredRoles = useMemo(
    () =>
      rolePermissions.filter(
        (r) =>
          r.roleName.includes(search) ||
          normalizeSearchText(r.roleName).includes(normalizeSearchText(search)),
      ),
    [rolePermissions, search],
  );

  const getRoleBadge = useCallback(
    (role: string) => {
      const roleId = normalizeRoleId(role, availableRoles);
      if (roleId === "super_admin")
        return "bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white";
      if (roleId === "tax_director" || roleId === "asset_director")
        return "bg-[#dbeafe] text-[#1e40af] dark:bg-[#1e3a5f] dark:text-[#93c5fd]";
      if (roleId === "manager")
        return "bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d]";
      if (roleId === "gov")
        return "bg-[#eef2ff] text-[#4338ca] dark:bg-[#312e5f] dark:text-[#c7d2fe]";
      if (roleId === "company_user")
        return "bg-[#d1fae5] text-[#065f46] dark:bg-[#064e3b] dark:text-[#6ee7b7]";
      return "bg-[#f1f5f9] text-[#334155] dark:bg-[#1a1d2e] dark:text-[#94a3b8]";
    },
    [availableRoles],
  );

  const roleNames = useMemo(
    () => rolePermissions.map((r) => r.roleName),
    [rolePermissions],
  );

  const inputClass =
    "w-full px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all";
  const labelClass =
    "block text-[13px] font-medium text-[#334155] dark:text-[#94a3b8] mb-1.5 ";
  const selectClass =
    "w-full px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all appearance-none";

  const ROLE_PRESETS = useMemo(
    () => [
      {
        label: "Super Admin",
        labelEn: "Full Access",
        color:
          "bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white border-transparent",
        keys: allPermissions.map((p) => p.key),
      },
      {
        label: "ຫົວໜ້າກົມ",
        labelEn: "Head of Dept",
        color:
          "bg-[#dbeafe] text-[#1e40af] border-[#bfdbfe] dark:bg-[#1e3a5f] dark:text-[#93c5fd] dark:border-[#1e3a5f]",
        keys: [
          "dashboard_view",
          "overview_view",
          "calculation_view",
          "calculation_create",
          "calculation_edit",
          "calculation_delete",
          "calculation_approve",
          "company_view",
          "company_manage",
          "document_view",
          "document_export",
          "report_view",
          "report_export",
          "concession_manage",
        ],
      },
      {
        label: "ຫົວໜ້າພະແນກ",
        labelEn: "Dept Manager",
        color:
          "bg-[#fef3c7] text-[#92400e] border-[#fde68a] dark:bg-[#451a03] dark:text-[#fcd34d] dark:border-[#451a03]",
        keys: [
          "dashboard_view",
          "overview_view",
          "calculation_view",
          "calculation_create",
          "calculation_edit",
          "calculation_approve",
          "company_view",
          "document_view",
          "document_export",
          "report_view",
        ],
      },
      {
        label: "ວິຊາການ",
        labelEn: "Staff",
        color:
          "bg-[#f1f5f9] text-[#334155] border-[#e2e8f0] dark:bg-[#1a1d2e] dark:text-[#94a3b8] dark:border-[#2d3348]",
        keys: [
          "dashboard_view",
          "calculation_view",
          "calculation_create",
          "calculation_edit",
          "company_view",
          "document_view",
        ],
      },
      {
        label: "ບໍລິສັດ",
        labelEn: "Company User",
        color:
          "bg-[#d1fae5] text-[#065f46] border-[#6ee7b7] dark:bg-[#064e3b] dark:text-[#6ee7b7] dark:border-[#064e3b]",
        keys: [
          "dashboard_view",
          "calculation_view",
          "company_view",
          "document_view",
        ],
      },
    ],
    [],
  );

  const permissionCategories = useMemo(() => {
    const cats: {
      label: string;
      labelEn: string;
      icon: string;
      color: string;
      perms: Permission[];
    }[] = [
        {
          label: "ພາບລວມ",
          labelEn: "Overview",
          icon: "📊",
          color: "text-[#4f46e5]",
          perms: allPermissions.filter((p) =>
            ["dashboard_view", "overview_view"].includes(p.key),
          ),
        },
        {
          label: "ການຄິດໄລ່",
          labelEn: "Calculations",
          icon: "🧮",
          color: "text-[#059669]",
          perms: allPermissions.filter((p) => p.key.startsWith("calculation_")),
        },
        {
          label: "ບໍລິສັດ & ສຳປະທານ",
          labelEn: "Companies & Concessions",
          icon: "🏢",
          color: "text-[#d97706]",
          perms: allPermissions.filter(
            (p) => p.key.startsWith("company_") || p.key === "concession_manage",
          ),
        },
        {
          label: "ເອກະສານ",
          labelEn: "Documents",
          icon: "📄",
          color: "text-[#0284c7]",
          perms: allPermissions.filter((p) => p.key.startsWith("document_")),
        },
        {
          label: "ລາຍງານ",
          labelEn: "Reports",
          icon: "📈",
          color: "text-[#7c3aed]",
          perms: allPermissions.filter((p) => p.key.startsWith("report_")),
        },
        {
          label: "ການຄຸ້ມຄອງຜູ້ໃຊ້",
          labelEn: "User Management",
          icon: "👥",
          color: "text-[#dc2626]",
          perms: allPermissions.filter((p) =>
            ["user_manage", "permission_manage", "checkpoint_manage"].includes(
              p.key,
            ),
          ),
        },
        {
          label: "ການຕັ້ງຄ່າລະບົບ",
          labelEn: "System Config (Super Admin)",
          icon: "⚙️",
          color: "text-[#475569]",
          perms: allPermissions.filter((p) =>
            [
              "master_data",
              "organization_manage",
              "workflow_manage",
              "module_manage",
              "system_config",
              "audit_log_view",
              "data_backup",
              "notification_manage",
              "laofida_manage",
            ].includes(p.key),
          ),
        },
      ];
    return cats;
  }, []);

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0f1120] pt-[64px] ">
      <input
        ref={quickAvatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleQuickAvatarChange}
        data-testid="input-quick-avatar-file-global"
      />
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0f1120]/95 px-4 sm:px-6 pt-[18px] pb-4">
        <div className="flex items-center gap-2 text-[12px] text-[#94a3b8] mb-2">
          <Link to={adminHomeUrl()} data-testid="link-home">
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              ໜ້າຫຼັກ
            </span>
          </Link>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            ຕັ້ງຄ່າຜູ້ໃຊ້
          </span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5]">
            {activeTab === "users"
              ? "ຜູ້ໃຊ້ລະບົບ"
              : "ການຄວບຄຸມສິດ (Access Control)"}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1
              className="text-[22px] sm:text-[26px] font-bold text-[#1e293b] dark:text-white leading-tight"
              data-testid="text-page-title"
            >
              {activeTab === "users" ? "ຜູ້ໃຊ້ລະບົບ" : "ການຄວບຄຸມສິດ"}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {activeTab === "users"
                ? "System Users Management"
                : "Access Control — Menu, Module & Action Permissions"}
            </p>
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 py-6">
        {activeTab === "users" && (
          <div className="mb-4">
            <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-x-auto">
              {USER_GROUPS.map((grp) => {
                const GrpIcon = grp.icon;
                const isActive = activeCategory === grp.key;
                const count =
                  grp.key === "all"
                    ? categoryCounts.all
                    : categoryCounts[grp.key] || 0;
                return (
                  <button
                    key={grp.key}
                    data-testid={`cat-${grp.key}`}
                    onClick={() => {
                      setActiveCategory(grp.key);
                      setSearch("");
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${isActive
                        ? "bg-[#4f46e5] text-white "
                        : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                      }`}
                  >
                    <GrpIcon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : grp.color}`}
                    />
                    <span>{grp.label}</span>
                    <span
                      className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${isActive ? "bg-white/20 text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"}`}
                    >
                      {formatNumber(count)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-[#161929] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white">
                {activeTab === "users"
                  ? "ຈັດການຜູ້ໃຊ້ລະບົບ"
                  : "ການຄວບຄຸມສິດ (Access Control)"}
              </h2>
              <Badge variant="outline" className="text-[11px]">
                {activeTab === "users"
                  ? `${formatNumber(users.length)} ຄົນ`
                  : `${availableRoles.length} ບົດບາດ`}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {activeTab === "users" && (
                <div className="relative flex-1 sm:w-[260px]">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    data-testid="input-search"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#0f1120] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all"
                    placeholder={isLo ? "ຄົ້ນຫາຜູ້ໃຊ້..." : "Search users..."}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              )}
              {activeTab === "users" && (
                <Button
                  data-testid="btn-add"
                  onClick={handleAdd}
                  className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl text-[13px] h-9 px-4 gap-1.5"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {activeTab === "users" ? "ເພີ່ມຜູ້ໃຊ້" : "ເພີ່ມບົດບາດ"}
                  </span>
                </Button>
              )}
            </div>
          </div>

          {activeTab === "users" && (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] ">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      #
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      ຊື່ ແລະ ນາມສະກຸນ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                      ປະເພດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                      ອີເມວ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      ບົດບາດ
                      <span className="ml-1 text-[10px] font-normal text-[#a5b4fc] hidden sm:inline">(ກົດ badge ເພື່ອປ່ຽນ)</span>
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden md:table-cell">
                      ໜ່ວຍງານ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                      ພະນັກງານ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      ສະຖານະ
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="text-center py-12 text-[#94a3b8]"
                      >
                        ບໍ່ພົບຂໍ້ມູນ
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u, i) => {
                      const catInfo = USER_CATEGORIES.find(
                        (c) => c.key === u.category,
                      );
                      const CatIcon = catInfo?.icon || UsersIcon;
                      return (
                        <tr
                          key={u.id}
                          data-testid={`row-user-${u.id}`}
                          className={`border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors ${u.approvalStatus === "pending" ? "bg-[#fffbeb]/50 dark:bg-[#451a03]/10" : ""}`}
                        >
                          <td className="py-3 px-4 text-[#64748b]">{i + 1}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="relative group shrink-0 cursor-pointer"
                                onClick={() => handleQuickAvatarClick(u.id)}
                                title="ກົດເພື່ອປ່ຽນຮູບ"
                                data-testid={`avatar-click-${u.id}`}
                              >
                                {u.profileImage ? (
                                  <img
                                    src={u.profileImage}
                                    alt={u.name}
                                    className="w-8 h-8 rounded-full object-cover border border-[#e2e8f0] dark:border-[#2d3348]"
                                    data-testid={`img-profile-${u.id}`}
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center">
                                    <span className="text-white text-[11px] font-bold">
                                      {u.name.charAt(0)}
                                    </span>
                                  </div>
                                )}
                                <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <CameraIcon className="w-3.5 h-3.5 text-white" />
                                </div>
                              </div>
                              <div>
                                <div className="font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-[#94a3b8]">
                                  {u.companyName || u.phone}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell">
                            <Badge
                              className={`text-[10px] font-medium gap-1 ${catInfo?.badgeBg || "bg-[#f1f5f9] text-[#64748b]"}`}
                            >
                              <CatIcon className="w-3 h-3" />
                              {catInfo?.label || ""}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                            {u.email}
                          </td>
                          <td className="py-3 px-4">
                            {quickAssignRoleUserId === u.id ? (
                              <div className="flex items-center gap-1">
                                <select
                                  autoFocus
                                  disabled={quickAssignSaving}
                                  className="text-[11px] border border-[#c7d2fe] rounded-md px-1.5 py-1 bg-white dark:bg-[#1e2235] dark:border-[#3b3f6e] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]"
                                  defaultValue={
                                    normalizeRoleId(u.role, availableRoles) || u.role
                                  }
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      handleQuickRoleAssign(u.id, e.target.value);
                                    }
                                  }}
                                  onBlur={() => {
                                    if (!quickAssignSavingRef.current) setQuickAssignRoleUserId(null);
                                  }}
                                >
                                  <option value="">-- ເລືອກ --</option>
                                  {availableRoles.map((role) => (
                                    <option key={role.id} value={role.id}>
                                      {role.labelLo}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  className="text-[#94a3b8] hover:text-[#64748b] ml-1"
                                  onClick={() => setQuickAssignRoleUserId(null)}
                                  title="ຍົກເລີກ"
                                >
                                  <XIcon className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <Badge
                                className={`text-[11px] font-semibold cursor-pointer hover:opacity-80 transition-opacity ${getRoleBadge(u.role)}`}
                                onClick={() => setQuickAssignRoleUserId(u.id)}
                                title="ກົດເພື່ອປ່ຽນ Role"
                              >
                                {getRoleDisplayName(
                                  u.role,
                                  availableRoles,
                                  language !== "lo",
                                )}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#64748b] hidden md:table-cell">
                            {u.department}
                          </td>
                          <td className="py-3 px-4 hidden lg:table-cell">
                            {u.staffName ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#dbeafe] dark:bg-[#1e3a5f]/40 text-[#1d4ed8] dark:text-[#60a5fa] font-medium">
                                {u.staffName}
                                {u.staffCode && (
                                  <span className="opacity-70">· {u.staffCode}</span>
                                )}
                              </span>
                            ) : u.employeeName ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#dcfce7] dark:bg-[#14532d]/40 text-[#15803d] dark:text-[#4ade80] font-medium">
                                {u.employeeName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-1">
                              {u.approvalStatus === "pending" ? (
                                <Badge className="text-[10px] bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fcd34d] gap-1">
                                  <ClockIcon className="w-3 h-3" />
                                  ລໍຖ້າອະນຸມັດ
                                </Badge>
                              ) : u.approvalStatus === "rejected" ? (
                                <Badge className="text-[10px] bg-[#fee2e2] text-[#991b1b] dark:bg-[#450a0a] dark:text-[#fca5a5] gap-1">
                                  <XCircleIcon className="w-3 h-3" />
                                  ປະຕິເສດ
                                </Badge>
                              ) : (
                                <Badge
                                  className={`text-[10px] ${u.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                                >
                                  {u.status === "active" ? "ເປີດ" : "ປິດ"}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {u.approvalStatus === "pending" && (
                                <>
                                  <Button
                                    data-testid={`btn-approve-${u.id}`}
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                                    onClick={() => handleApproveUser(u.id)}
                                    title="ອະນຸມັດ"
                                  >
                                    <CheckCircle2Icon className="w-4 h-4 text-emerald-600" />
                                  </Button>
                                  <Button
                                    data-testid={`btn-reject-${u.id}`}
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                    onClick={() => handleRejectUser(u.id)}
                                    title="ປະຕິເສດ"
                                  >
                                    <XCircleIcon className="w-4 h-4 text-red-500" />
                                  </Button>
                                </>
                              )}
                              <Button
                                data-testid={`btn-perm-user-${u.id}`}
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                                onClick={() => handleEditUser(u.id, true)}
                                title="ຕັ້ງຄ່າສິດ Module"
                              >
                                <KeyIcon className="w-4 h-4 text-[#7c3aed]" />
                              </Button>
                              {(() => {
                                const inQuick = isQuickLoginMember(u.email);
                                return (
                                  <Button
                                    data-testid={`btn-quick-login-${u.id}`}
                                    variant="ghost"
                                    size="icon"
                                    className={`h-8 w-8 rounded-lg ${inQuick
                                        ? "bg-[#fef3c7] hover:bg-[#fde68a]"
                                        : "hover:bg-[#fef3c7]"
                                      }`}
                                    onClick={() => {
                                      if (inQuick) {
                                        removeQuickLogin(u.email);
                                        toast({
                                          variant: "error",
                                          title:
                                            language === "lo"
                                              ? "ຍົກອອກຈາກ Quick Login"
                                              : "Removed from Quick Login",
                                          description: u.name,
                                        });
                                      } else {
                                        // Open password capture modal —
                                        // password is required so the Login
                                        // tile can auto-login on click.
                                        setQlPwdTarget(u);
                                        setQlPwdDraft("");
                                        setQlPwdShow(false);
                                        setQlPwdError(null);
                                      }
                                    }}
                                    title={
                                      inQuick
                                        ? language === "lo"
                                          ? "ຍົກອອກຈາກ Quick Login"
                                          : "Remove from Quick Login"
                                        : language === "lo"
                                          ? "ເພີ່ມເຂົ້າ Quick Login"
                                          : "Add to Quick Login"
                                    }
                                  >
                                    <ZapIcon
                                      className={`w-4 h-4 ${inQuick
                                          ? "text-[#d97706] fill-[#fbbf24]"
                                          : "text-[#94a3b8]"
                                        }`}
                                    />
                                  </Button>
                                );
                              })()}
                              <Button
                                data-testid={`btn-edit-user-${u.id}`}
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                                onClick={() => handleEditUser(u.id)}
                              >
                                <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                              </Button>
                              {normalizeRoleId(u.role, availableRoles) !==
                                "super_admin" &&
                                (deleteConfirmId === u.id ? (
                                  <div className="flex gap-1">
                                    <Button
                                      data-testid={`btn-confirm-delete-${u.id}`}
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                      onClick={() => handleDeleteUser(u.id)}
                                    >
                                      <CheckIcon className="w-4 h-4 text-red-600" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 rounded-lg"
                                      onClick={() => setDeleteConfirmId(null)}
                                    >
                                      <XIcon className="w-4 h-4" />
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    data-testid={`btn-delete-user-${u.id}`}
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                    onClick={() => setDeleteConfirmId(u.id)}
                                  >
                                    <Trash2Icon className="w-4 h-4 text-red-500" />
                                  </Button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "permissions" && (
            <div className="p-4">
              <AccessManagementPanel
                allUsers={users.map((u) => ({
                  id: u.id,
                  name: u.name,
                  role: u.role,
                  email: u.email,
                  status: u.status,
                  department: u.department,
                }))}
                loadingUsers={!usersLoaded}
                onUsersReload={() => {
                  setUsersLoaded(false);
                  fetch("/api/system-users", { credentials: "include" })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((data) => {
                      if (data && Array.isArray(data))
                        setUsers(data.map(mapSystemUserToRecord));
                      setUsersLoaded(true);
                    })
                    .catch((err) => {
                      console.error("Failed to refresh users", err);
                      setUsersLoaded(true);
                    });
                }}
              />
            </div>
          )}
        </div>

        {showForm && activeTab === "users" && (
          <>
            <div
              className="fixed inset-0 bg-black/40 z-[9999]"
              onClick={resetForm}
            />
            <div
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white dark:bg-[#161929] rounded-2xl w-[95vw] max-w-[640px] max-h-[90vh] overflow-y-auto p-6"
              data-testid="modal-user-form"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[17px] font-bold text-[#1e293b] dark:text-white">
                  {editingId ? "ແກ້ໄຂຜູ້ໃຊ້" : "ເພີ່ມຜູ້ໃຊ້ໃໝ່"}
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-lg"
                  onClick={resetForm}
                  data-testid="btn-close-form"
                >
                  <XIcon className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center gap-5 mb-5 pb-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#e2e8f0] dark:border-[#2d3348] bg-[#f1f5f9] dark:bg-[#1a1d2e] flex items-center justify-center">
                    {formUser.profileImage ? (
                      <img
                        src={formUser.profileImage}
                        alt="Profile"
                        className="w-full h-full object-cover"
                        data-testid="img-profile-preview"
                      />
                    ) : (
                      <UserIcon className="w-8 h-8 text-[#94a3b8]" />
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="btn-upload-profile"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white flex items-center justify-center transition-colors"
                  >
                    <CameraIcon className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfileImageChange}
                    data-testid="input-profile-file"
                  />
                </div>
                <div>
                  <p className="text-[14px] font-medium text-[#1e293b] dark:text-white">
                    ຮູບ Profile
                  </p>
                  <p className="text-[12px] text-[#94a3b8] mt-0.5">
                    ຮອງຮັບ JPG, PNG ຂະໜາດບໍ່ເກີນ 2MB
                  </p>
                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      data-testid="btn-choose-profile"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[12px] text-[#4f46e5] hover:underline font-medium"
                    >
                      ເລືອກຮູບ
                    </button>
                    {formUser.profileImage && (
                      <>
                        <span className="text-[#e2e8f0]">|</span>
                        <button
                          type="button"
                          data-testid="btn-remove-profile"
                          onClick={removeProfileImage}
                          className="text-[12px] text-[#dc2626] hover:underline font-medium"
                        >
                          ລຶບຮູບ
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>ປະເພດຜູ້ໃຊ້ *</label>
                  <SearchableDropdown
                    data-testid="select-user-category"
                    searchable={false}
                    value={(() => {
                      const cat =
                        formUser.category ||
                        defaultCategoryForGroup(activeCategory);
                      if (cat === "admin") return "admin";
                      if (cat === "government" || cat === "checkpoint")
                        return "government";
                      if (cat === "mining" || cat === "transport")
                        return "company";
                      return "";
                    })()}
                    onChange={(val) =>
                      setFormUser((p) => {
                        // Map the 3 high-level types back to a stored
                        // UserCategory ("company" → mining by default).
                        const nextCat: UserCategory =
                          val === "admin"
                            ? "admin"
                            : val === "government"
                              ? "government"
                              : "mining";
                        // Drop a role that isn't valid for the new category.
                        const currentRoleOpt = availableRoles.find(
                          (r) => r.id === p.role,
                        );
                        const roleStillValid =
                          !currentRoleOpt ||
                          !currentRoleOpt.categories ||
                          currentRoleOpt.categories.includes(nextCat);
                        return {
                          ...p,
                          category: nextCat,
                          role: roleStillValid ? p.role : "",
                          // Clear the linked company when leaving Company type.
                          companyName:
                            val === "company" ? p.companyName : "",
                        };
                      })
                    }
                    placeholder={isLo ? "-- ເລືອກປະເພດ --" : "-- Select Type --"}
                    options={[
                      { value: "admin", label: "Super Admin" },
                      {
                        value: "government",
                        label: isLo ? "ລັດຖະບານ (Government)" : "Government",
                      },
                      {
                        value: "company",
                        label: isLo ? "ບໍລິສັດ (Company)" : "Company",
                      },
                    ]}
                  />
                </div>
                {/* Linked employee — Government users only (optional) */}
                {(() => {
                  const effCat =
                    formUser.category || defaultCategoryForGroup(activeCategory);
                  if (effCat !== "government") return null;
                  return (
                    <div className="sm:col-span-2">
              <div className="mb-4 p-4 bg-[#f0f9ff] dark:bg-[#0c1a2e] rounded-xl border border-[#bae6fd] dark:border-[#1e3a5f]">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-5 h-5 rounded-md bg-[#0ea5e9] flex items-center justify-center shrink-0">
                    <UserIcon className="w-3 h-3 text-white" />
                  </div>
                  <label className="text-[12px] font-semibold text-[#0369a1] dark:text-[#38bdf8]">
                    ເຊື່ອມໂຍງພະນັກງານ{" "}
                    <span className="font-normal text-[#94a3b8]">
                      (ບໍ່ບັງຄັບ)
                    </span>
                  </label>
                </div>
                <SearchableDropdown
                  data-testid="select-staff"
                  value={formUser.staffId || ""}
                  onChange={(val) => handleStaffSelect(val)}
                  placeholder={
                    activeStaff.length > 0
                      ? "-- ຄົ້ນຫາ ແລະ ເລືອກພະນັກງານ --"
                      : "-- ບໍ່ມີຂໍ້ມູນພະນັກງານ (ໄປເພີ່ມທີ່ /staff-management) --"
                  }
                  options={[
                    { value: "", label: "-- ບໍ່ເຊື່ອມໂຍງ --" },
                    ...activeStaff.map((s) => {
                      const posName = getPositionName(s.positionId || "");
                      const depName = getDepartmentName(s.orgDepartmentId || "");
                      return {
                        value: s.id,
                        label: `${s.nameLao}${s.code ? ` (${s.code})` : ""}${posName ? ` · ${posName}` : ""}${depName ? ` — ${depName}` : ""}`,
                      };
                    }),
                  ]}
                />
                {formUser.staffId &&
                  !activeStaff.find((s) => s.id === formUser.staffId) && (
                    <p className="text-[11px] text-[#f59e0b] mt-1.5">
                      ⚠ ພະນັກງານທີ່ເຊື່ອມໂຍງກ່ອນໜ້ານີ້ບໍ່ມີຢູ່ ຫຼື ຖືກປິດນຳໃຊ້
                    </p>
                  )}
                {activeStaff.length > 0 && (
                  <p className="text-[11px] text-[#0369a1] dark:text-[#38bdf8] mt-1.5">
                    ເລືອກພະນັກງານ ລະບົບຈະຕື່ມຊື່, ອີເມວ, ໂທ ແລະ ພະແນກ ອັດຕະໂນມັດ
                  </p>
                )}
              </div>
                    </div>
                  );
                })()}
                {/* Company picker — only for the Company user type. Links
                    the new account to a specific company. */}
                {(() => {
                  const cat =
                    formUser.category ||
                    defaultCategoryForGroup(activeCategory);
                  const isCompanyType =
                    cat === "mining" || cat === "transport";
                  if (!isCompanyType) return null;
                  return (
                    <div className="sm:col-span-2">
                      <label className={labelClass}>
                        {isLo ? "ເລືອກບໍລິສັດ *" : "Select Company *"}
                      </label>
                      <SearchableDropdown
                        data-testid="select-user-company"
                        value={formUser.companyName || ""}
                        onChange={(val) =>
                          setFormUser((p) => ({ ...p, companyName: val }))
                        }
                        placeholder={
                          isLo ? "-- ເລືອກບໍລິສັດ --" : "-- Select Company --"
                        }
                        options={companyList.map((c) => ({
                          value: c.name,
                          label: c.name,
                        }))}
                      />
                      <p className="mt-1 text-[11px] text-[#94a3b8]">
                        {isLo
                          ? "ສ້າງບັນຊີໃຫ້ບໍລິສັດທີ່ເລືອກ"
                          : "Creates an account on behalf of the selected company"}
                      </p>
                    </div>
                  );
                })()}
                <div>
                  <label className={labelClass}>ຊື່ ແລະ ນາມສະກຸນ *</label>
                  <input
                    data-testid="input-user-name"
                    className={inputClass}
                    value={formUser.name || ""}
                    onChange={(e) =>
                      setFormUser((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder={isLo ? "ບຸນມີ ດວງດີ" : "Full name"}
                  />
                </div>
                <div>
                  <label className={labelClass}>ອີເມວ *</label>
                  <input
                    data-testid="input-user-email"
                    className={inputClass}
                    type="email"
                    value={formUser.email || ""}
                    onChange={(e) =>
                      setFormUser((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="name@mof.gov.la"
                  />
                </div>
                <div>
                  <label className={labelClass}>ເບີໂທ</label>
                  <input
                    data-testid="input-user-phone"
                    className={inputClass}
                    value={formUser.phone || ""}
                    onChange={(e) =>
                      setFormUser((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="020 xxxx xxxx"
                  />
                </div>
                <div>
                  {(() => {
                    // Roles applicable to the currently-selected user
                    // category. Roles with no `categories` field are
                    // treated as universally applicable (read-only
                    // Viewer, custom roles imported from the API).
                    const effectiveCat =
                      formUser.category ||
                      defaultCategoryForGroup(activeCategory);
                    const applicableRoles = effectiveCat
                      ? availableRoles.filter(
                          (r) =>
                            !r.categories ||
                            r.categories.length === 0 ||
                            r.categories.includes(effectiveCat as UserCategory),
                        )
                      : availableRoles;
                    return (
                      <>
                        <label className={labelClass}>
                          ບົດບາດ *{" "}
                          <span className="text-[#94a3b8] font-normal">
                            ({applicableRoles.length} /{" "}
                            {availableRoles.length} ບົດບາດ)
                          </span>
                        </label>
                        <SearchableDropdown
                          data-testid="select-user-role"
                          value={formUser.role || ""}
                          onChange={(val) =>
                            setFormUser((p) => ({ ...p, role: val }))
                          }
                          placeholder={
                            isLo ? "-- ເລືອກບົດບາດ --" : "-- Select Role --"
                          }
                          options={applicableRoles.map((role) => ({
                            value: role.id,
                            label:
                              role.labelEn && role.labelEn !== role.labelLo
                                ? `${role.labelLo} (${role.labelEn})`
                                : role.labelLo,
                          }))}
                        />
                        {formUser.role && (
                          <p className="text-[11px] text-[#4f46e5] dark:text-[#a5b4fc] mt-1">
                            ✓ ສິດຂອງ role ນີ້ຖືກກຳນົດໃນໜ້າຈັດການ Role
                          </p>
                        )}
                        {effectiveCat &&
                          applicableRoles.length <
                            availableRoles.length && (
                            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1">
                              ສະແດງສະເພາະ role ທີ່ໃຊ້ໄດ້ກັບປະເພດຜູ້ໃຊ້ນີ້
                            </p>
                          )}
                      </>
                    );
                  })()}
                </div>
                <div>
                  <label className={labelClass}>ສະຖານະ</label>
                  <SearchableDropdown
                    data-testid="select-user-status"
                    value={formUser.status || "active"}
                    onChange={(val) =>
                      setFormUser((p) => ({
                        ...p,
                        status: val as "active" | "inactive",
                      }))
                    }
                    options={[
                      { value: "active", label: "✓ ເປີດນຳໃຊ້ (Active)" },
                      { value: "inactive", label: "✗ ປິດນຳໃຊ້ (Inactive)" },
                    ]}
                  />
                </div>
                <div>
                  <label className={labelClass}>ພະແນກ / ໜ່ວຍງານ</label>
                  <input
                    data-testid="input-user-department"
                    className={inputClass}
                    value={formUser.department || ""}
                    onChange={(e) =>
                      setFormUser((p) => ({ ...p, department: e.target.value }))
                    }
                    placeholder={isLo ? "ພະແນກຄິດໄລ່ຊັບພະຍາກອນ" : "Department"}
                  />
                </div>
                {(() => {
                  const effCat =
                    formUser.category ||
                    defaultCategoryForGroup(activeCategory);
                  // Company (mining/transport) now uses the company picker
                  // above; only checkpoint keeps this free-text "ຊື່ດ່ານ".
                  return effCat === "checkpoint";
                })() && (
                    <div>
                      <label className={labelClass}>
                        {(formUser.category || defaultCategoryForGroup(activeCategory)) === "checkpoint"
                          ? "ຊື່ດ່ານ"
                          : "ຊື່ບໍລິສັດ"}
                      </label>
                      <input
                        data-testid="input-company-name"
                        className={inputClass}
                        value={formUser.companyName || ""}
                        onChange={(e) =>
                          setFormUser((p) => ({
                            ...p,
                            companyName: e.target.value,
                          }))
                        }
                        placeholder={
                          (formUser.category || defaultCategoryForGroup(activeCategory)) === "checkpoint"
                            ? "ດ່ານກວດກາ..."
                            : "ຊື່ບໍລິສັດ..."
                        }
                      />
                    </div>
                  )}
                <div>
                  <label className={labelClass}>
                    {editingId
                      ? "ລະຫັດຜ່ານໃໝ່ (ປ່ອຍຫວ່າງຖ້າບໍ່ປ່ຽນ)"
                      : "ລະຫັດຜ່ານ"}
                  </label>
                  <div className="relative">
                    <input
                      data-testid="input-user-password"
                      className={inputClass}
                      type={showPassword ? "text" : "password"}
                      value={formUser.password || ""}
                      onChange={(e) =>
                        setFormUser((p) => ({ ...p, password: e.target.value }))
                      }
                      placeholder={
                        editingId ? "ປ້ອນລະຫັດຜ່ານໃໝ່..." : "ລະຫັດຜ່ານ"
                      }
                    />
                    <button
                      type="button"
                      data-testid="btn-toggle-password"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#4f46e5]"
                      onClick={() => setShowPassword((p) => !p)}
                    >
                      {showPassword ? (
                        <EyeOffIcon className="w-4 h-4" />
                      ) : (
                        <EyeIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              {editingId && (
                <div className="mt-6 border-t border-[#e2e8f0] dark:border-[#2d3348] pt-5">
                  <div className="flex items-center gap-2 mb-1">
                    <PenLineIcon className="w-4 h-4 text-[#4f46e5]" />
                    <h4 className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                      {isLo ? "ລາຍເຊັນ & ຕາປະທັບ" : "Signature & Stamp"}
                    </h4>
                  </div>
                  <p className="text-[11px] text-[#94a3b8] mb-3">
                    {isLo
                      ? "ໃຊ້ຕອນຜູ້ໃຊ້ນີ້ອະນຸມັດເອກະສານ (ບັນທຶກແຍກຕ່າງຫາກ). OTP ຈະຖືກສົ່ງໄປເບີໂທ/ອີເມວຂ້າງເທິງ."
                      : "Applied when this user OTP-approves documents (saved separately). OTP is sent to the phone/email above."}
                  </p>
                  <SignatureEnrollment target={{ userId: editingId }} />
                </div>
              )}
              <div className="mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                <button
                  type="button"
                  onClick={() => setShowUserPermSection((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#f8f9fc] dark:bg-[#0f1120] border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5]/40 transition-colors"
                  data-testid="btn-toggle-user-perm-section"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center">
                      <KeyIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                    </div>
                    <div className="text-left">
                      <p className="text-[13px] font-semibold text-[#1e293b] dark:text-white">
                        ສິດ Module ສ່ວນຕົວ
                      </p>
                      <p className="text-[11px] text-[#94a3b8]">
                        ກຳນົດ canView / canEdit ແຕ່ລະເມນູສຳລັບຜູ້ໃຊ້ນີ້
                      </p>
                    </div>
                  </div>
                  {showUserPermSection ? (
                    <ChevronDownIcon className="w-4 h-4 text-[#94a3b8]" />
                  ) : (
                    <ChevronRightIcon className="w-4 h-4 text-[#94a3b8]" />
                  )}
                </button>

                {showUserPermSection && (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        ສິດຂ້າງລຸ່ມນີ້ Override ສິດຂອງ Role ທີ່ຜູ້ໃຊ້ຖືຢູ່
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setFormUserMenuAccess((prev) =>
                              prev.map((a) => ({
                                ...a,
                                canView: true,
                                canEdit: true,
                              })),
                            )
                          }
                          className="text-[11px] text-[#4f46e5] hover:underline font-medium"
                        >
                          ເປີດທັງໝົດ
                        </button>
                        <span className="text-[#e2e8f0]">|</span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormUserMenuAccess((prev) =>
                              prev.map((a) => ({
                                ...a,
                                canView: false,
                                canEdit: false,
                              })),
                            )
                          }
                          className="text-[11px] text-[#dc2626] hover:underline font-medium"
                        >
                          ປິດທັງໝົດ
                        </button>
                      </div>
                    </div>
                    {SIDEBAR_MODULE_IDS.map((moduleId) => {
                      const moduleItems = ALL_MENU_ITEMS.filter(
                        (mi) => mi.moduleId === moduleId,
                      );
                      if (moduleItems.length === 0) return null;
                      const displayName =
                        MODULE_DISPLAY_NAMES[moduleId as ModuleId];
                      const isExpanded = expandedUserModules.has(moduleId);
                      const isModuleGloballyDisabled =
                        moduleEnabled[moduleId as string] === false;
                      const viewCount = moduleItems.filter(
                        (mi) =>
                          formUserMenuAccess.find((a) => a.route === mi.route)
                            ?.canView,
                      ).length;
                      const editCount = moduleItems.filter(
                        (mi) =>
                          formUserMenuAccess.find((a) => a.route === mi.route)
                            ?.canEdit,
                      ).length;
                      const allView = viewCount === moduleItems.length;
                      const allEdit = editCount === moduleItems.length;
                      return (
                        <div
                          key={moduleId}
                          className={`bg-[#f8f9fc] dark:bg-[#0f1120] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden${isModuleGloballyDisabled ? " opacity-50 pointer-events-none" : ""}`}
                        >
                          <div className="flex items-center gap-2 px-3 py-2.5 bg-[#f1f5f9] dark:bg-[#1a1d2e]">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedUserModules((prev) => {
                                  const s = new Set(prev);
                                  s.has(moduleId)
                                    ? s.delete(moduleId)
                                    : s.add(moduleId);
                                  return s;
                                })
                              }
                              className="shrink-0"
                            >
                              {isExpanded ? (
                                <ChevronDownIcon className="w-4 h-4 text-[#94a3b8]" />
                              ) : (
                                <ChevronRightIcon className="w-4 h-4 text-[#94a3b8]" />
                              )}
                            </button>
                            <span className="text-[12px] font-bold text-[#334155] dark:text-[#e2e8f0] flex-1 min-w-0 truncate">
                              {language === "lo"
                                ? displayName.lo
                                : displayName.en}
                            </span>
                            <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] text-[#4f46e5] text-[9px] px-1.5 py-0 shrink-0">
                              {formatNumber(viewCount)}/{moduleItems.length}
                            </Badge>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setFormUserMenuAccess((prev) =>
                                    prev.map((a) =>
                                      moduleItems.find(
                                        (mi) => mi.route === a.route,
                                      )
                                        ? { ...a, canView: !allView }
                                        : a,
                                    ),
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition-colors ${allView ? "bg-[#eef2ff] text-[#4f46e5] border-[#4f46e5]/40 dark:bg-[#312e5f]" : "bg-white dark:bg-[#161929] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"}`}
                              >
                                ເບິ່ງ
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setFormUserMenuAccess((prev) =>
                                    prev.map((a) =>
                                      moduleItems.find(
                                        (mi) => mi.route === a.route,
                                      )
                                        ? {
                                          ...a,
                                          canEdit: !allEdit,
                                          canView: !allEdit
                                            ? true
                                            : a.canView,
                                        }
                                        : a,
                                    ),
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border transition-colors ${allEdit ? "bg-[#fef3c7] text-[#92400e] border-[#d97706]/40 dark:bg-[#451a03]" : "bg-white dark:bg-[#161929] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"}`}
                              >
                                ແກ້ໄຂ
                              </button>
                            </div>
                          </div>
                          {isExpanded && (
                            <div className="divide-y divide-[#e2e8f0] dark:divide-[#2d3348]">
                              {moduleItems.map((mi) => {
                                const access = formUserMenuAccess.find(
                                  (a) => a.route === mi.route,
                                );
                                const canView = access?.canView ?? true;
                                const canEdit = access?.canEdit ?? false;
                                return (
                                  <div
                                    key={mi.route}
                                    className="flex items-center gap-3 px-3 py-2 hover:bg-white/60 dark:hover:bg-[#161929]/60 transition-colors"
                                  >
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[12px] font-medium text-[#334155] dark:text-[#e2e8f0] truncate">
                                        {language === "lo"
                                          ? mi.nameLao
                                          : mi.nameEn}
                                      </p>
                                      <p className="text-[10px] text-[#94a3b8] truncate">
                                        {mi.route}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFormUserMenuAccess((prev) =>
                                            prev.map((a) =>
                                              a.route === mi.route
                                                ? {
                                                  ...a,
                                                  canView: !a.canView,
                                                  canEdit: a.canView
                                                    ? false
                                                    : a.canEdit,
                                                }
                                                : a,
                                            ),
                                          )
                                        }
                                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${canView ? "bg-[#eef2ff] text-[#4f46e5] border-[#4f46e5]/30 dark:bg-[#312e5f]" : "bg-white dark:bg-[#161929] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348] opacity-50"}`}
                                      >
                                        <span
                                          className={`w-3 h-3 rounded-sm flex items-center justify-center ${canView ? "bg-[#4f46e5]" : "border border-[#94a3b8]"}`}
                                        >
                                          {canView && (
                                            <CheckIcon className="w-2 h-2 text-white" />
                                          )}
                                        </span>
                                        ເບິ່ງ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFormUserMenuAccess((prev) =>
                                            prev.map((a) =>
                                              a.route === mi.route
                                                ? {
                                                  ...a,
                                                  canEdit: !a.canEdit,
                                                  canView: !a.canEdit
                                                    ? true
                                                    : a.canView,
                                                }
                                                : a,
                                            ),
                                          )
                                        }
                                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${canEdit ? "bg-[#fef3c7] text-[#92400e] border-[#d97706]/30 dark:bg-[#451a03]" : "bg-white dark:bg-[#161929] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348] opacity-50"}`}
                                      >
                                        <span
                                          className={`w-3 h-3 rounded-sm flex items-center justify-center ${canEdit ? "bg-[#d97706]" : "border border-[#94a3b8]"}`}
                                        >
                                          {canEdit && (
                                            <CheckIcon className="w-2 h-2 text-white" />
                                          )}
                                        </span>
                                        ແກ້ໄຂ
                                      </button>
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
                )}
              </div>

              <div className="flex justify-between items-center mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-[11px] text-[#94a3b8]">* ຂໍ້ມູນຈຳເປັນ</p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="rounded-xl text-[13px] h-9 px-4"
                    onClick={resetForm}
                    data-testid="btn-cancel-form"
                  >
                    ຍົກເລີກ
                  </Button>
                  <Button
                    className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl text-[13px] h-9 px-5 gap-1.5"
                    onClick={handleSaveUser}
                    data-testid="btn-save-form"
                  >
                    <CheckIcon className="w-4 h-4" />
                    {editingId ? "ບັນທຶກການແກ້ໄຂ" : "ສ້າງຜູ້ໃຊ້"}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quick Login password capture modal — opens when user toggles a row
          ON. Verifies the password against /api/auth/login before storing,
          so the Login page tile can auto-sign-in without re-prompting. */}
      {qlPwdTarget && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[10000] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => {
            if (!qlPwdBusy) closeQuickLoginPwdModal();
          }}
        >
          <div
            className="bg-white dark:bg-[#161929] rounded-2xl w-full max-w-sm shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-3">
                <div className="bg-[#eef2ff] dark:bg-[#312e5f] rounded-xl p-2.5">
                  <LockIcon className="w-5 h-5 text-[#4f46e5]" />
                </div>
                <h3 className="font-bold text-[#202020] dark:text-white text-lg">
                  {language === "lo"
                    ? "ຢືນຢັນລະຫັດຜ່ານ"
                    : "Confirm password"}
                </h3>
              </div>
              <button
                onClick={() => !qlPwdBusy && closeQuickLoginPwdModal()}
                className="p-2 rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e]"
              >
                <XIcon className="w-5 h-5 text-[#64748b]" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#f8fafc] dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shrink-0">
                  {qlPwdTarget.profileImage ? (
                    <img
                      src={qlPwdTarget.profileImage}
                      alt={qlPwdTarget.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-white text-sm font-bold">
                      {qlPwdTarget.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white truncate">
                    {qlPwdTarget.name}
                  </p>
                  <p className="text-[11px] text-[#64748b] truncate">
                    {qlPwdTarget.email}
                  </p>
                </div>
              </div>
              <div className="relative">
                <input
                  type={qlPwdShow ? "text" : "password"}
                  autoFocus
                  value={qlPwdDraft}
                  onChange={(e) => {
                    setQlPwdDraft(e.target.value);
                    setQlPwdError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void verifyQuickLoginPwdAndAdd();
                  }}
                  placeholder={
                    language === "lo" ? "ປ້ອນລະຫັດຜ່ານ" : "Enter password"
                  }
                  className="w-full h-11 px-3 pr-11 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                  data-testid="input-quick-login-password"
                />
                <button
                  type="button"
                  onClick={() => setQlPwdShow((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#64748b]"
                >
                  {qlPwdShow ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
              {qlPwdError && (
                <p className="text-[12px] text-[#dc2626]">{qlPwdError}</p>
              )}
              <p className="text-[11px] text-[#94a3b8] leading-relaxed">
                {language === "lo"
                  ? "ລະຫັດຜ່ານຈະຖືກບັນທຶກໄວ້ໃນເຄື່ອງເພື່ອໃຊ້ສຳລັບ Quick Login. ແນະນຳໃຫ້ຕັ້ງ PIN ຫຼັງຈາກນັ້ນເພື່ອປົກປ້ອງ."
                  : "The password is stored locally on this device for one-click sign-in. Set a PIN afterward for protection."}
              </p>
            </div>
            <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <Button
                variant="outline"
                disabled={qlPwdBusy}
                onClick={closeQuickLoginPwdModal}
                className="h-9 px-4 rounded-lg"
              >
                {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                onClick={() => void verifyQuickLoginPwdAndAdd()}
                disabled={qlPwdBusy || !qlPwdDraft}
                className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                data-testid="btn-confirm-quick-login-password"
              >
                {qlPwdBusy
                  ? language === "lo"
                    ? "ກຳລັງກວດສອບ..."
                    : "Verifying..."
                  : language === "lo"
                    ? "ຢືນຢັນ ແລະ ເພີ່ມ"
                    : "Confirm & add"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
