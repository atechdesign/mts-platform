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
  ChevronLeftIcon,
  MoreVerticalIcon,
  LayoutGridIcon,
  ZapIcon,
  LockIcon,
  UnlockIcon,
  MonitorIcon,
  SmartphoneIcon,
  PenLineIcon,
} from "lucide-react";
import {
  SignatureEnrollment,
  type SignatureValue,
} from "@/components/signature/SignatureEnrollment";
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
} from "@/lib/moduleConfig";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { Link, useLocation, useSearchParams } from "wouter";
import { useTabParam } from "@/hooks/useTabParam";
import {
  USER_SETTINGS_TABS,
  buildUserSettingsHref,
  normalizeUserSettingsRoleScope,
  normalizeUserSettingsUserGroup,
  setUserSettingsQuery,
  type UserSettingsRoleScope,
  type UserSettingsTab,
  type UserSettingsUserGroup,
} from "@/lib/userSettingsDeepLinks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { apiRequest } from "@/lib/queryClient";
import { notifyUserApproved, notifyUserRejected } from "@/lib/notifications";
import { AccessManagementPanel } from "@/components/AccessManagementPanel";
import { CompanyMenuAccessPanel } from "@/components/CompanyMenuAccessPanel";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { useQuickLogin } from "@/lib/useQuickLogin";
import { normalizeSearchText } from "@/lib/searchText";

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
  /** Short label for the device used at the most recent successful
   * login — e.g. "Chrome on Windows". Null until the user has logged
   * in since the column was added on the API side. */
  lastLoginDevice?: string | null;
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
  createdAt?: string;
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
      label: "ຜູ້ດູແລລະບົບ",
      labelEn: "Super Admin",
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
type UserGroupKey = UserSettingsUserGroup;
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
  /** role_permissions.color — drives the role chip's background/text when
   *  set (Access Control's role-color picker). Falls back to the built-in
   *  className palette in getRoleBadge when absent. */
  color?: string | null;
}

interface RolePermissionRow {
  id?: string | number;
  roleName: string;
  displayNameLao?: string;
  displayNameEn?: string;
  menuAccess?: MenuAccess[];
  isSystem?: boolean;
  color?: string | null;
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
    id: "wim_officer",
    labelLo: "ພະນັກງານ WIM",
    labelEn: "WIM Officer",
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

type SettingsTab = UserSettingsTab;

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

/* ─── Login activity helpers ────────────────────────────────────────
 * Format a last-login ISO timestamp + device label into the bits the
 * table renders: a relative time, an "is the user currently logged
 * in" flag (proxied via "last seen within 15 min"), and a device
 * icon (Smartphone for mobile, Monitor for desktop). */

const ONLINE_WINDOW_MS = 15 * 60 * 1000;

function formatRelativeTime(isoOrDate: string, isLo: boolean): string {
  const t = Date.parse(isoOrDate);
  if (!Number.isFinite(t)) return isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data";
  const diff = Date.now() - t;
  if (diff < 0) return isLo ? "ບໍ່ດົນມານີ້" : "moments ago";
  const sec = Math.round(diff / 1000);
  if (sec < 60) return isLo ? `${sec} ວິນາທີຜ່ານມາ` : `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return isLo ? `${min} ນາທີຜ່ານມາ` : `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return isLo ? `${hr} ຊົ່ວໂມງຜ່ານມາ` : `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return isLo ? `${day} ມື້ຜ່ານມາ` : `${day}d ago`;
  // Fall back to absolute date for older logins
  const d = new Date(t);
  return d.toLocaleDateString(isLo ? "lo-LA" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function isCurrentlyOnline(isoOrDate: string): boolean {
  const t = Date.parse(isoOrDate);
  if (!Number.isFinite(t)) return false;
  return Date.now() - t < ONLINE_WINDOW_MS;
}

function getDeviceIcon(device: string | null | undefined) {
  if (!device) return MonitorIcon;
  if (/iPhone|iPad|iPod|Android|iOS|Mobile/i.test(device)) return SmartphoneIcon;
  return MonitorIcon;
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
      color: row.color ?? base?.color ?? null,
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
    // Last-login fields plumbed through from /api/users/system-users.
    // The API now updates last_login + last_login_device on each
    // /auth/login — see auth.ts. Old rows without a device label
    // surface as null and render as "ບໍ່ມີຂໍ້ມູນ".
    lastLogin: u.last_login || u.lastLogin || "-",
    lastLoginDevice:
      u.last_login_device || u.lastLoginDevice || null,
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
    createdAt: u.created_at
      ? new Date(u.created_at).toISOString()
      : undefined,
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
  const [searchParams, setSearchParams] = useSearchParams();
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

  const searchParamsKey = searchParams.toString();
  const activeCategory = normalizeUserSettingsUserGroup(
    searchParams.get("group"),
  );
  const roleScope = normalizeUserSettingsRoleScope(searchParams.get("scope"));

  const updateUserSettingsQuery = useCallback(
    (
      update: {
        tab?: SettingsTab;
        group?: UserGroupKey;
        scope?: UserSettingsRoleScope;
      },
      options?: { replace?: boolean },
    ) => {
      setSearchParams(setUserSettingsQuery(searchParams, update), options);
    },
    [searchParams, setSearchParams],
  );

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
  const [activeTab] = useTabParam<SettingsTab>(USER_SETTINGS_TABS);
  useEffect(() => {
    const next = setUserSettingsQuery(searchParams, { tab: activeTab });
    if (next.toString() !== searchParamsKey) {
      setSearchParams(next, { replace: true });
    }
  }, [activeTab, searchParams, searchParamsKey, setSearchParams]);

  // Count of roles shown for the current scope (reported by AccessManagementPanel)
  // so the card header badge matches the role list.
  const [permRoleCount, setPermRoleCount] = useState(0);
  // Within the Company-Portal permissions scope, which view is shown:
  // "roles" = create/edit portal RBAC roles (AccessManagementPanel, roleScope=portal)
  // "menus" = per-company / all-companies menu defaults (CompanyMenuAccessPanel).
  const [portalPermView, setPortalPermView] = useState<"roles" | "menus">(
    "roles",
  );
  const [approvalFilter, setApprovalFilter] = useState<ApprovalStatus | "all">(
    "all",
  );
  const [users, setUsers] = useState<UserRecord[]>(initialUsers);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [rolePermissions, setRolePermissions] = useState<RolePermission[]>(
    initialRolePermissions,
  );
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>(
    BUILT_IN_ROLE_OPTIONS,
  );
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const handleUserGroupChange = useCallback(
    (group: UserGroupKey) => {
      updateUserSettingsQuery({ tab: "users", group });
      setSearch("");
    },
    [updateUserSettingsQuery],
  );
  const handleRoleScopeChange = useCallback(
    (scope: UserSettingsRoleScope) => {
      updateUserSettingsQuery({ tab: "permissions", scope });
    },
    [updateUserSettingsQuery],
  );
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  // Per-row actions kebab menu (single shared dropdown anchored to the clicked button)
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const actionMenuAnchorRef = useRef<HTMLButtonElement | null>(null);
  // Quick role-change dropdown (anchored to the clicked role badge)
  const quickRoleAnchorRef = useRef<HTMLElement | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [formUser, setFormUser] = useState<
    Partial<UserRecord & { password: string }>
  >({});
  // Signature/stamp captured in the CREATE form. A new user has no id yet, so
  // the SignatureEnrollment can't self-save — we hold the value here and PUT it
  // to /api/system-users/:id/signature right after the account is created.
  const [sigDraft, setSigDraft] = useState<SignatureValue>({
    signatureImage: null,
    signatureKind: null,
    stampImage: null,
  });
  // Company directory — used to link a "Company" user account to a specific
  // company (so the account is created on behalf of that company).
  const [companyList, setCompanyList] = useState<
    { id: number; name: string }[]
  >([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Full company list as a bare array (cached); `?pageSize=500` would be
        // clamped to 100 by the API and drop most companies.
        const res = await fetch("/api/companies", {
          credentials: "include",
        });
        if (!res.ok) return;
        const json = await res.json();
        const arr = Array.isArray(json) ? json : (json.data ?? []);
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
        updateUserSettingsQuery({ tab });
        setSearch("");
        setShowForm(false);
        setEditingId(null);
        setDeleteConfirmId(null);
      }
    };
    window.addEventListener("user-settings-tab", handleTabEvent);
    return () =>
      window.removeEventListener("user-settings-tab", handleTabEvent);
  }, [updateUserSettingsQuery]);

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
        if (data && Array.isArray(data) && data.length > 0) {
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
    setSigDraft({ signatureImage: null, signatureKind: null, stampImage: null });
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
    // Don't auto-default if the user already picked a role manually
    // AND that role still matches the scope of the selected category.
    // If they switched the category and the previously-chosen role no
    // longer fits the new scope, blow it away so the auto-default
    // re-picks a valid one.
    const isPortalRoleId = (id: string) =>
      /company|portal|operator/i.test(id);
    const isCompanyCategory = (c: string | undefined) =>
      c === "mining" || c === "transport" || c === "checkpoint";
    const cat = formUser.category || defaultCategoryForGroup(activeCategory);
    const wantPortal = isCompanyCategory(cat);
    if (formUser.role) {
      const stillValid = wantPortal
        ? isPortalRoleId(formUser.role)
        : !isPortalRoleId(formUser.role);
      if (stillValid) return;
    }
    const applicable = availableRoles.filter(
      (r) =>
        // Scope filter — same as the dropdown's filter logic.
        (wantPortal ? isPortalRoleId(r.id) : !isPortalRoleId(r.id)) &&
        (!r.categories ||
          r.categories.length === 0 ||
          r.categories.includes(cat as UserCategory)),
    );
    setFormUser((p) => ({
      ...p,
      role: applicable.length > 0 ? applicable[0].id : "",
    }));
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
        // Prepend so the freshly-created user shows first in the list
        // instead of at the bottom.
        setUsers((prev) => [mapSystemUserToRecord(created), ...prev]);
        // Persist the signature/stamp captured in the create form onto the
        // freshly-created user. Non-fatal: the account already exists, so a
        // signature failure only warns and the admin can re-add it via edit.
        if (sigDraft.signatureImage && created?.id != null) {
          try {
            await apiRequest(
              "PUT",
              `/api/system-users/${created.id}/signature`,
              {
                signatureImage: sigDraft.signatureImage,
                signatureKind: sigDraft.signatureKind ?? "upload",
                stampImage: sigDraft.stampImage ?? undefined,
              },
            );
          } catch (err) {
            console.warn("[signature save after create failed]", err);
            toast({
              title: isLo
                ? "ສ້າງຜູ້ໃຊ້ສຳເລັດ ແຕ່ບັນທຶກລາຍເຊັນບໍ່ສຳເລັດ"
                : "User created, but saving the signature failed",
              description: isLo
                ? "ສາມາດເພີ່ມລາຍເຊັນພາຍຫຼັງໄດ້ຜ່ານໜ້າແກ້ໄຂຜູ້ໃຊ້."
                : "You can add the signature later from the edit-user screen.",
              variant: "destructive",
            });
          }
        }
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
    sigDraft,
    isLo,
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
    const counts: Record<UserGroupKey, number> = {
      admin: 0,
      government: 0,
      company: 0,
    };
    USER_GROUPS.forEach((g) => {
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
        const cats = categoriesForGroup(activeCategory);
        if (!cats.includes(u.category)) return false;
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
      }).sort(
        (a, b) =>
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime(),
      ),
    [users, search, activeCategory, approvalFilter, availableRoles],
  );

  // ── Pagination (matches CompanyManagementPage) ─────────────────────────────
  const USERS_PER_PAGE = 10;
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState<number>(0);
  const [showUserPageSizeMenu, setShowUserPageSizeMenu] = useState(false);
  const userPageSizeRef = useRef<HTMLDivElement>(null);
  const usersShowAll = userPageSize === 0;
  const usersTotalPages = usersShowAll
    ? 1
    : Math.max(1, Math.ceil(filteredUsers.length / userPageSize));
  useEffect(() => {
    if (userPage > usersTotalPages) setUserPage(usersTotalPages);
  }, [userPage, usersTotalPages]);
  useEffect(() => {
    setUserPage(1);
  }, [search, activeCategory, approvalFilter]);
  const paginatedUsers = usersShowAll
    ? filteredUsers
    : filteredUsers.slice((userPage - 1) * userPageSize, userPage * userPageSize);
  const handleUserPageChange = useCallback(
    (page: number) => {
      if (page >= 1 && page <= usersTotalPages) setUserPage(page);
    },
    [usersTotalPages],
  );
  const userPageNumbers = useMemo<(number | string)[]>(() => {
    const pages: (number | string)[] = [];
    if (usersTotalPages <= 7) {
      for (let i = 1; i <= usersTotalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (userPage > 3) pages.push("...");
      for (
        let i = Math.max(2, userPage - 1);
        i <= Math.min(usersTotalPages - 1, userPage + 1);
        i++
      )
        pages.push(i);
      if (userPage < usersTotalPages - 2) pages.push("...");
      pages.push(usersTotalPages);
    }
    return pages;
  }, [usersTotalPages, userPage]);

  // ── Bulk selection (matches CompanyManagementPage UX) ──────────────────────
  const userBulkSel = useBulkSelection<string>();
  const visibleUserIds = useMemo(
    () => paginatedUsers.map((u) => u.id),
    [paginatedUsers],
  );
  const allVisibleUsersSelected = userBulkSel.allSelectedAmong(visibleUserIds);
  const someVisibleUsersSelected = userBulkSel.someSelectedAmong(visibleUserIds);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);
  const handleBulkDeleteUsers = useCallback(async () => {
    // Super Admin accounts are protected — drop them from the batch.
    const ids = Array.from(userBulkSel.selected).filter((id) => {
      const u = users.find((x) => x.id === id);
      return u && normalizeRoleId(u.role, availableRoles) !== "super_admin";
    });
    if (ids.length === 0) {
      toast({
        title: "ບໍ່ສາມາດລຶບ",
        description: "Super Admin ບໍ່ສາມາດລຶບໄດ້",
        variant: "destructive",
      });
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    let ok = 0;
    for (const id of ids) {
      try {
        await apiRequest("DELETE", `/api/system-users/${id}`);
        ok++;
      } catch (err) {
        console.error("Bulk delete failed for", id, err);
      }
    }
    setUsers((prev) => prev.filter((u) => !ids.includes(u.id)));
    userBulkSel.clear();
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    toast({
      variant: "error",
      title: "ລຶບສຳເລັດ",
      description: `ລຶບ ${ok} ຜູ້ໃຊ້ແລ້ວ`,
    });
  }, [userBulkSel, users, availableRoles, toast]);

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
      return "bg-[#f1f5f9] text-[#334155] dark:text-[#cbd5e1] dark:bg-[#1a1d2e] dark:text-[#94a3b8]";
    },
    [availableRoles],
  );

  // The role's saved color (Access Control's role-color picker) — when set,
  // wins over getRoleBadge's hardcoded className palette so every role chip
  // (this tab + Access Control) reflects the same color consistently.
  const roleChipColor = useCallback(
    (role: string): string | null => {
      const roleId = normalizeRoleId(role, availableRoles);
      const opt = availableRoles.find((r) => r.id === roleId);
      return opt?.color || null;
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
          "bg-[#f1f5f9] text-[#334155] dark:text-[#cbd5e1] border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:text-[#94a3b8] dark:border-[#2d3348]",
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
          <Link to="/" data-testid="link-home">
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
          {activeTab === "users" && (
            <Button
              data-testid="btn-add-toolbar"
              onClick={handleAdd}
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl text-[13px] h-9 px-4 gap-1.5 shrink-0"
            >
              <PlusIcon className="w-4 h-4" />
              <span className="hidden sm:inline">ເພີ່ມຜູ້ໃຊ້</span>
            </Button>
          )}
        </div>

        {/* Role scope tabs pinned INSIDE the sticky toolbar — Internal vs
            Company Portal (WIM control-center pill style). Stays fixed with the
            header on scroll. */}
        {activeTab === "permissions" && (
          <div className="flex items-center gap-1 mt-3 p-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl w-fit overflow-x-auto">
            {(
              [
                {
                  key: "internal" as const,
                  lo: "ສິດທິພາຍໃນ",
                  en: "Internal Roles",
                  Icon: ShieldCheckIcon,
                },
                {
                  key: "portal" as const,
                  lo: "ສິດທິ Portal ບໍລິສັດ",
                  en: "Company Portal Roles",
                  Icon: BuildingIcon,
                },
              ]
            ).map((t) => (
              <button
                key={t.key}
                data-href={buildUserSettingsHref({
                  tab: "permissions",
                  scope: t.key,
                })}
                onClick={() => handleRoleScopeChange(t.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                  roleScope === t.key
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                }`}
              >
                <t.Icon
                  className={`w-4 h-4 shrink-0 ${
                    roleScope === t.key ? "text-white" : ""
                  }`}
                />
                <span>{isLo ? t.lo : t.en}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="px-4 sm:px-6 py-6">
        {activeTab === "users" && (
          <div className="mb-4">
            <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-x-auto">
              {USER_GROUPS.map((grp) => {
                const GrpIcon = grp.icon;
                const isActive = activeCategory === grp.key;
                const count = categoryCounts[grp.key] || 0;
                return (
                  <button
                    key={grp.key}
                    data-testid={`cat-${grp.key}`}
                    data-href={buildUserSettingsHref({
                      tab: "users",
                      group: grp.key,
                    })}
                    onClick={() => {
                      handleUserGroupChange(grp.key);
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
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {activeTab === "users" ? (
              <div className="relative w-full sm:w-[280px]">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  data-testid="input-search"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#0f1120] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all"
                  placeholder={isLo ? "ຄົ້ນຫາຜູ້ໃຊ້..." : "Search users..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            ) : roleScope === "portal" ? (
              // Portal scope has two sub-views: RBAC roles vs per-company menus.
              <div className="flex items-center gap-1 p-1 bg-[#f8fafc] dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl w-fit overflow-x-auto">
                {(
                  [
                    {
                      key: "roles" as const,
                      lo: "ບົດບາດ Portal",
                      en: "Portal Roles",
                      Icon: ShieldCheckIcon,
                    },
                    {
                      key: "menus" as const,
                      lo: "ເມນູຕາມບໍລິສັດ",
                      en: "Per-company Menus",
                      Icon: BuildingIcon,
                    },
                  ]
                ).map((v) => (
                  <button
                    key={v.key}
                    onClick={() => setPortalPermView(v.key)}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                      portalPermView === v.key
                        ? "bg-[#4f46e5] text-white"
                        : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#eef2ff] dark:hover:bg-[#2d3348]"
                    }`}
                  >
                    <v.Icon className="w-4 h-4 shrink-0" />
                    <span>{isLo ? v.lo : v.en}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white">
                  {isLo ? "ສິດທິພາຍໃນ" : "Internal Roles"}
                </h2>
                <Badge variant="outline" className="text-[11px]">
                  {formatNumber(permRoleCount)} ບົດບາດ
                </Badge>
              </div>
            )}
          </div>

          {activeTab === "users" && (
            <>
            <div className="overflow-x-auto">
              {userBulkSel.count > 0 && (
                <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {showBulkDeleteConfirm ? (
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200">
                      <span className="text-sm font-semibold text-[#dc2626]">
                        {isLo
                          ? `ຢືນຢັນລຶບ ${userBulkSel.count} ຜູ້ໃຊ້ທີ່ເລືອກ?`
                          : `Delete ${userBulkSel.count} selected users?`}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          className="h-9 px-3 rounded-lg text-xs"
                          onClick={() => setShowBulkDeleteConfirm(false)}
                          disabled={bulkDeleteBusy}
                        >
                          {isLo ? "ຍົກເລີກ" : "Cancel"}
                        </Button>
                        <Button
                          className="h-9 px-3 rounded-lg text-xs bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                          onClick={handleBulkDeleteUsers}
                          disabled={bulkDeleteBusy}
                        >
                          {bulkDeleteBusy
                            ? "..."
                            : isLo
                              ? "ຢືນຢັນລຶບ"
                              : "Confirm delete"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <BulkActionBar
                      count={userBulkSel.count}
                      itemLabelLao="ຜູ້ໃຊ້"
                      itemLabelEn="users"
                      onCancel={() => userBulkSel.clear()}
                      onDelete={() => setShowBulkDeleteConfirm(true)}
                      busyDelete={bulkDeleteBusy}
                    />
                  )}
                </div>
              )}
              <table className="w-full text-xs " data-summary-ignore="true">
                <thead>
                  <tr className="border-t border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f1120]">
                    <th className="py-3 px-4 text-left border-r border-[#e2e8f0] dark:border-[#2d3348]" style={{ width: "40px" }}>
                      <BulkCheckbox
                        checked={allVisibleUsersSelected}
                        indeterminate={someVisibleUsersSelected}
                        onChange={(checked) => {
                          if (checked) userBulkSel.selectMany(visibleUserIds);
                          else userBulkSel.deselectMany(visibleUserIds);
                        }}
                        ariaLabel="Select all visible users"
                      />
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      #
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ຊື່ ແລະ ນາມສະກຸນ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap hidden sm:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ປະເພດ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap hidden sm:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ອີເມວ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ບົດບາດ
                      <span className="ml-1 text-[10px] font-normal text-[#a5b4fc] hidden sm:inline">(ກົດ badge ເພື່ອປ່ຽນ)</span>
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap hidden lg:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ພະນັກງານ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap hidden md:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ການເຂົ້າສູ່ລະບົບ
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                      ສະຖານະ
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap sticky right-0 bg-[#f8fafc] dark:bg-[#0f1120] border-l border-[#e2e8f0] dark:border-[#2d3348]">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="text-center py-12 text-[#94a3b8]"
                      >
                        ບໍ່ພົບຂໍ້ມູນ
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((u, i) => {
                      const catInfo = USER_CATEGORIES.find(
                        (c) => c.key === u.category,
                      );
                      const CatIcon = catInfo?.icon || UsersIcon;
                      return (
                        <tr
                          key={u.id}
                          data-testid={`row-user-${u.id}`}
                          className={`border-b border-[#e2e8f0] dark:border-[#2d3348] transition-colors cursor-default ${
                            userBulkSel.isSelected(u.id)
                              ? "bg-[#eef2ff] hover:bg-[#e0e7ff] dark:bg-[#1e2245]"
                              : u.approvalStatus === "pending"
                                ? "bg-[#fffbeb]/50 dark:bg-[#451a03]/10 hover:bg-[#fef3c7] dark:hover:bg-[#451a03]/20"
                                : "hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                          }`}
                        >
                          <td className="py-3 px-4 border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            <BulkCheckbox
                              checked={userBulkSel.isSelected(u.id)}
                              onChange={() => userBulkSel.toggle(u.id)}
                              ariaLabel={`Select ${u.name}`}
                            />
                          </td>
                          <td className="py-3 px-4 text-[#64748b] whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            {usersShowAll
                              ? i + 1
                              : (userPage - 1) * userPageSize + i + 1}
                          </td>
                          <td className="py-3 px-4 border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            <div className="flex items-center gap-3 whitespace-nowrap">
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
                                <div className="font-medium text-[#1e293b] dark:text-[#e2e8f0] whitespace-nowrap">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-[#94a3b8] whitespace-nowrap">
                                  {u.companyName || u.phone}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            <Badge
                              className={`text-[10px] font-medium gap-1 whitespace-nowrap ${catInfo?.badgeBg || "bg-[#f1f5f9] text-[#64748b]"}`}
                            >
                              <CatIcon className="w-3 h-3" />
                              {catInfo?.label || ""}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            {u.email}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            <Badge
                              className={`text-[11px] font-semibold cursor-pointer hover:opacity-80 transition-opacity whitespace-nowrap ${getRoleBadge(u.role)} ${quickAssignRoleUserId === u.id ? "ring-2 ring-[#4f46e5]/40" : ""}`}
                              style={
                                roleChipColor(u.role)
                                  ? {
                                      backgroundColor: `${roleChipColor(u.role)}22`,
                                      color: roleChipColor(u.role) as string,
                                    }
                                  : undefined
                              }
                              onClick={(e) => {
                                quickRoleAnchorRef.current =
                                  e.currentTarget as unknown as HTMLElement;
                                setQuickAssignRoleUserId((prev) =>
                                  prev === u.id ? null : u.id,
                                );
                              }}
                              title="ກົດເພື່ອປ່ຽນ Role"
                            >
                              {getRoleDisplayName(
                                u.role,
                                availableRoles,
                                language !== "lo",
                              )}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 hidden lg:table-cell whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            {u.staffName ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#dbeafe] dark:bg-[#1e3a5f]/40 text-[#1d4ed8] dark:text-[#60a5fa] font-medium whitespace-nowrap">
                                {u.staffName}
                                {u.staffCode && (
                                  <span className="opacity-70">· {u.staffCode}</span>
                                )}
                              </span>
                            ) : u.employeeName ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#dcfce7] dark:bg-[#14532d]/40 text-[#15803d] dark:text-[#4ade80] font-medium whitespace-nowrap">
                                {u.employeeName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          {/* ── ການເຂົ້າສູ່ລະບົບ ──
                              Top line: green "ກຳລັງເຂົ້າໃຊ້" pill if the
                              user logged in within the last 15min; else
                              relative time. Bottom line: device/browser
                              icon + label (e.g. Chrome on macOS). Rows
                              with no login data show "ບໍ່ມີຂໍ້ມູນ". */}
                          <td className="py-3 px-4 hidden md:table-cell border-r border-[#e2e8f0] dark:border-[#2d3348]">
                            {u.lastLogin && u.lastLogin !== "-" ? (
                              <div className="flex flex-col gap-1 leading-tight">
                                {isCurrentlyOnline(u.lastLogin) ? (
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#15803d]">
                                    <span className="relative flex w-2 h-2">
                                      <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                                      <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-500" />
                                    </span>
                                    {isLo ? "ກຳລັງເຂົ້າໃຊ້" : "Online now"}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                                    <ClockIcon className="w-3 h-3 text-[#94a3b8]" />
                                    {formatRelativeTime(u.lastLogin, isLo)}
                                  </span>
                                )}
                                {u.lastLoginDevice ? (
                                  <span
                                    className="inline-flex items-center gap-1.5 text-[10px] text-[#64748b] dark:text-[#94a3b8]"
                                    title={u.lastLoginDevice}
                                  >
                                    {(() => {
                                      const Icon = getDeviceIcon(
                                        u.lastLoginDevice,
                                      );
                                      return (
                                        <Icon className="w-3 h-3 text-[#94a3b8]" />
                                      );
                                    })()}
                                    <span className="truncate max-w-[140px]">
                                      {u.lastLoginDevice}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-[#cbd5e1]">
                                    {isLo ? "ບໍ່ມີຂໍ້ມູນອຸປະກອນ" : "No device data"}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#cbd5e1]">
                                {isLo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap border-r border-[#e2e8f0] dark:border-[#2d3348]">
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
                          <td className="py-3 px-4 text-right sticky right-0 bg-white dark:bg-[#161929] border-l border-[#e2e8f0] dark:border-[#2d3348]">
                            <button
                              type="button"
                              data-testid={`btn-actions-${u.id}`}
                              onClick={(e) => {
                                actionMenuAnchorRef.current = e.currentTarget;
                                setOpenActionMenuId((prev) =>
                                  prev === u.id ? null : u.id,
                                );
                              }}
                              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5]/40 hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#64748b] transition-colors"
                              title={isLo ? "ຈັດການ" : "Actions"}
                            >
                              <MoreVerticalIcon className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {/* Pagination footer — cloned from CompanyManagementPage */}
            <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div ref={userPageSizeRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowUserPageSizeMenu((v) => !v)}
                    className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                    data-testid="button-user-page-size"
                    aria-haspopup="listbox"
                    aria-expanded={showUserPageSizeMenu}
                  >
                    <span>
                      {userPageSize === 0 ? "ທັງໝົດ" : `${formatNumber(userPageSize)} ລາຍການ`}
                    </span>
                    <ChevronDownIcon
                      className={`size-3.5 text-[#94a3b8] transition-transform ${
                        showUserPageSizeMenu ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnchoredDropdown
                    open={showUserPageSizeMenu}
                    anchorRef={userPageSizeRef}
                    onClose={() => setShowUserPageSizeMenu(false)}
                    placement="up"
                    width={148}
                  >
                    <div
                      className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                      role="listbox"
                    >
                      {[10, 30, 50, 0].map((size) => {
                        const label =
                          size === 0 ? "ທັງໝົດ" : `${formatNumber(size)} ລາຍການ`;
                        const active = userPageSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setUserPageSize(size);
                              setUserPage(1);
                              setShowUserPageSizeMenu(false);
                            }}
                            className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${
                              active
                                ? "bg-[#eef2ff] text-[#4f46e5] font-semibold"
                                : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f1120]"
                            }`}
                          >
                            <span>{label}</span>
                            {active && (
                              <CheckIcon className="size-3.5 text-[#4f46e5]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </AnchoredDropdown>
                </div>
                <span className="text-sm text-[#64748b]">
                  ສະແດງ{" "}
                  {filteredUsers.length === 0
                    ? 0
                    : usersShowAll
                      ? 1
                      : (userPage - 1) * userPageSize + 1}{" "}
                  -{" "}
                  {usersShowAll
                    ? filteredUsers.length
                    : Math.min(userPage * userPageSize, filteredUsers.length)}{" "}
                  ຈາກ {filteredUsers.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                  onClick={() => handleUserPageChange(userPage - 1)}
                  disabled={userPage === 1}
                  data-testid="button-user-prev-page"
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                {userPageNumbers.map((page, i) =>
                  typeof page === "string" ? (
                    <span
                      key={`udots-${i}`}
                      className="px-1 text-[#94a3b8] text-xs"
                    >
                      ...
                    </span>
                  ) : (
                    <Button
                      key={page}
                      variant={page === userPage ? "default" : "outline"}
                      size="icon"
                      className={`size-8 rounded-lg text-xs ${
                        page === userPage
                          ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
                          : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                      }`}
                      onClick={() => handleUserPageChange(page)}
                      data-testid={`button-user-page-${page}`}
                    >
                      {page}
                    </Button>
                  ),
                )}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                  onClick={() => handleUserPageChange(userPage + 1)}
                  disabled={userPage === usersTotalPages || usersTotalPages === 0}
                  data-testid="button-user-next-page"
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
            <AnchoredDropdown
              open={openActionMenuId !== null}
              anchorRef={actionMenuAnchorRef}
              onClose={() => setOpenActionMenuId(null)}
              align="right"
              width={210}
            >
              {(() => {
                const u = users.find((x) => x.id === openActionMenuId);
                if (!u) return null;
                const isSuper =
                  normalizeRoleId(u.role, availableRoles) === "super_admin";
                const inQuick = isQuickLoginMember(u.email);
                const close = () => setOpenActionMenuId(null);
                const itemCls =
                  "w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#334155] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f1120] transition-colors";
                return (
                  <div
                    className="w-[210px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                    role="menu"
                    data-testid="user-actions-menu"
                  >
                    {u.approvalStatus === "pending" && (
                      <>
                        <button
                          className={itemCls}
                          onClick={() => {
                            handleApproveUser(u.id);
                            close();
                          }}
                        >
                          <CheckCircle2Icon className="w-4 h-4 text-emerald-600" />
                          {isLo ? "ອະນຸມັດ" : "Approve"}
                        </button>
                        <button
                          className={itemCls}
                          onClick={() => {
                            handleRejectUser(u.id);
                            close();
                          }}
                        >
                          <XCircleIcon className="w-4 h-4 text-red-500" />
                          {isLo ? "ປະຕິເສດ" : "Reject"}
                        </button>
                        <div className="h-px bg-[#f1f5f9] dark:bg-[#1e2235] my-1" />
                      </>
                    )}
                    <button
                      className={itemCls}
                      onClick={() => {
                        handleEditUser(u.id);
                        close();
                      }}
                    >
                      <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                      {isLo ? "ແກ້ໄຂ" : "Edit"}
                    </button>
                    <button
                      className={itemCls}
                      onClick={() => {
                        handleEditUser(u.id, true);
                        close();
                      }}
                    >
                      <KeyIcon className="w-4 h-4 text-[#7c3aed]" />
                      {isLo ? "ສິດ Module" : "Module access"}
                    </button>
                    <button
                      className={itemCls}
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
                          setQlPwdTarget(u);
                          setQlPwdDraft("");
                          setQlPwdShow(false);
                          setQlPwdError(null);
                        }
                        close();
                      }}
                    >
                      <ZapIcon
                        className={`w-4 h-4 ${inQuick ? "text-[#d97706] fill-[#fbbf24]" : "text-[#94a3b8]"}`}
                      />
                      {inQuick
                        ? isLo
                          ? "ຍົກອອກ Quick Login"
                          : "Remove Quick Login"
                        : isLo
                          ? "ເພີ່ມ Quick Login"
                          : "Add Quick Login"}
                    </button>
                    {!isSuper && (
                      <>
                        <div className="h-px bg-[#f1f5f9] dark:bg-[#1e2235] my-1" />
                        <button
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#dc2626] hover:bg-[#fef2f2] dark:hover:bg-[#3b0f0f]/30 transition-colors"
                          onClick={() => {
                            handleDeleteUser(u.id);
                            close();
                          }}
                        >
                          <Trash2Icon className="w-4 h-4" />
                          {isLo ? "ລຶບຜູ້ໃຊ້" : "Delete user"}
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}
            </AnchoredDropdown>
            {/* Quick role-change dropdown (replaces the native <select>) */}
            <AnchoredDropdown
              open={quickAssignRoleUserId !== null}
              anchorRef={quickRoleAnchorRef}
              onClose={() => {
                if (!quickAssignSavingRef.current)
                  setQuickAssignRoleUserId(null);
              }}
              align="left"
              width={260}
            >
              {(() => {
                const u = users.find((x) => x.id === quickAssignRoleUserId);
                const currentRoleId = u
                  ? normalizeRoleId(u.role, availableRoles) || u.role
                  : "";
                return (
                  <div
                    className="w-[260px] max-h-[320px] overflow-y-auto bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                    role="listbox"
                    data-testid="quick-role-menu"
                  >
                    {availableRoles.map((role) => {
                      const active = role.id === currentRoleId;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          disabled={quickAssignSaving}
                          onClick={() => {
                            if (quickAssignRoleUserId)
                              handleQuickRoleAssign(
                                quickAssignRoleUserId,
                                role.id,
                              );
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors disabled:opacity-50 ${
                            active
                              ? "bg-[#eeedff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] font-semibold"
                              : "text-[#334155] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f1120]"
                          }`}
                        >
                          <span className="truncate">{role.labelLo}</span>
                          {active && (
                            <CheckIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </AnchoredDropdown>
            </>
          )}

          {/* Portal scope → "Per-company Menus" sub-view: all-companies default
              + per-company override manager (system_config + companies.menu_access). */}
          {activeTab === "permissions" &&
            roleScope === "portal" &&
            portalPermView === "menus" && (
              <div className="p-4">
                <CompanyMenuAccessPanel />
              </div>
            )}

          {/* Role-permission matrix. Shown for the Internal scope and for the
              Company-Portal "Portal Roles" sub-view. Portal roles created here
              (portal_custom_*) are folded into the portal's menu resolution
              server-side (GET /api/portal/my-menu-access), so a company user's
              custom role can hide/show portal menus. */}
          {activeTab === "permissions" &&
            (roleScope !== "portal" || portalPermView === "roles") && (
            <div className="p-4">
              <AccessManagementPanel
                allUsers={users.map((u) => ({
                  id: u.id,
                  name: u.name,
                  role: u.role,
                  email: u.email,
                  status: u.status,
                  department: u.department,
                  profileImage: u.profileImage,
                }))}
                loadingUsers={!usersLoaded}
                roleScope={roleScope}
                onRoleScopeChange={handleRoleScopeChange}
                onDisplayedRolesCountChange={setPermRoleCount}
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
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[10000] bg-white dark:bg-[#161929] rounded-2xl w-[95vw] max-w-[640px] max-h-[90vh] overflow-y-auto p-6"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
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
                <div className="sm:col-span-2 flex items-center gap-5">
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
                      <div className="mb-4 p-4 bg-[#f0f9ff] dark:bg-[#0c1a2e] rounded-xl border border-[#bae6fd] dark:border-[#1e3a5f]">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-5 h-5 rounded-md bg-[#0ea5e9] flex items-center justify-center shrink-0">
                            <BuildingIcon className="w-3 h-3 text-white" />
                          </div>
                          <label className="text-[12px] font-semibold text-[#0369a1] dark:text-[#38bdf8]">
                            {isLo ? "ເລືອກບໍລິສັດ" : "Select Company"}{" "}
                            <span className="font-normal text-[#94a3b8]">*</span>
                          </label>
                        </div>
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
                        <p className="text-[11px] text-[#0369a1] dark:text-[#38bdf8] mt-1.5">
                          {isLo
                            ? "ສ້າງບັນຊີໃຫ້ບໍລິສັດທີ່ເລືອກ"
                            : "Creates an account on behalf of the selected company"}
                        </p>
                      </div>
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
                    // ── Role scope rules ──
                    // company-side categories (mining / transport /
                    //   checkpoint) → only Portal roles (tab
                    //   ສິດທິ Portal ບໍລິສັດ) → role ids matching
                    //   /company|portal|operator/i
                    // admin / government → only Internal roles (tab
                    //   ສິດທິພາຍໃນ) → role ids NOT matching that
                    //   pattern
                    // Matches the scope split used by
                    // AccessManagementPanel so the dropdown stays in
                    // sync with the permissions UI.
                    const isPortalRoleId = (id: string) =>
                      /company|portal|operator/i.test(id);
                    const isCompanyCategory = (c: string | undefined) =>
                      c === "mining" ||
                      c === "transport" ||
                      c === "checkpoint";
                    const effectiveCat =
                      formUser.category ||
                      defaultCategoryForGroup(activeCategory);
                    const scopeFiltered = effectiveCat
                      ? availableRoles.filter((r) =>
                          isCompanyCategory(effectiveCat)
                            ? isPortalRoleId(r.id)
                            : !isPortalRoleId(r.id),
                        )
                      : availableRoles;
                    // Honour any explicit per-role category whitelist
                    // (used by some legacy custom roles) — empty means
                    // "no restriction", apply scope filter only.
                    const applicableRoles = effectiveCat
                      ? scopeFiltered.filter(
                          (r) =>
                            !r.categories ||
                            r.categories.length === 0 ||
                            r.categories.includes(effectiveCat as UserCategory),
                        )
                      : scopeFiltered;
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
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <div>
                    <label className={labelClass}>ສະຖານະ</label>
                    <div className="w-full flex items-center justify-between gap-2 py-2">
                      <span className="text-sm text-[#64748b] dark:text-[#94a3b8] truncate">
                        {(formUser.status ?? "active") === "active"
                          ? (isLo ? "ເປີດນຳໃຊ້ (Active)" : "Active")
                          : (isLo ? "ປິດນຳໃຊ້ (Inactive)" : "Inactive")}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={(formUser.status ?? "active") === "active"}
                        data-testid="toggle-user-status"
                        onClick={() =>
                          setFormUser((p) => ({
                            ...p,
                            status:
                              (p.status ?? "active") === "active" ? "inactive" : "active",
                          }))
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          (formUser.status ?? "active") === "active"
                            ? "bg-[#4f46e5]"
                            : "bg-[#cbd5e1] dark:bg-[#2d3348]"
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#1a1d2e] shadow transition-transform ${
                            (formUser.status ?? "active") === "active"
                              ? "translate-x-[22px]"
                              : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Signature & stamp (for workflow approvers) ──
                 Stored on this user's account and applied automatically when
                 they OTP-approve documents. Shown for both create and edit:
                 - edit  → self-saving via SignatureEnrollment's own button.
                 - create → draft mode (controlled); persisted by handleSaveUser
                            after the account exists (it needs the new id). */}
              <div className="mt-6 border-t border-[#e2e8f0] dark:border-[#2d3348] pt-5">
                <div className="flex items-center gap-2 mb-1">
                  <PenLineIcon className="w-4 h-4 text-[#4f46e5]" />
                  <h4 className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                    {isLo ? "ລາຍເຊັນ & ຕາປະທັບ" : "Signature & Stamp"}
                  </h4>
                </div>
                <p className="text-[11px] text-[#94a3b8] mb-3">
                  {editingId
                    ? isLo
                      ? "ໃຊ້ຕອນຜູ້ໃຊ້ນີ້ອະນຸມັດເອກະສານ (ບັນທຶກແຍກຕ່າງຫາກ). OTP ຈະຖືກສົ່ງໄປເບີໂທ/ອີເມລຂ້າງເທິງ."
                      : "Applied when this user OTP-approves documents (saved separately). OTP is sent to the phone/email above."
                    : isLo
                      ? "ໃຊ້ຕອນຜູ້ໃຊ້ນີ້ອະນຸມັດເອກະສານ. ຈະຖືກບັນທຶກພ້ອມກັບການສ້າງຜູ້ໃຊ້."
                      : "Applied when this user OTP-approves documents. Saved together with the new account."}
                </p>
                {editingId ? (
                  <SignatureEnrollment target={{ userId: editingId }} />
                ) : (
                  <SignatureEnrollment
                    target="draft"
                    value={sigDraft}
                    onChange={setSigDraft}
                  />
                )}
              </div>

              <div className="flex justify-between items-center mt-5">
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
