import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { formatCertRef } from "@/lib/formatCertRef";
import { formatNumber } from "@/lib/utils";
import {
  CalculatorIcon,
  BuildingIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  SearchIcon,
  FilterIcon,
  EyeIcon,
  AlertTriangleIcon,
  BellIcon,
  DownloadIcon,
  PlusIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  UploadIcon,
  SlidersHorizontalIcon,
  XIcon,
  PencilIcon,
  Trash2Icon,
  TrendingUpIcon,
  TrendingDownIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  UserIcon,
  FileSpreadsheetIcon,
  CheckCircle2Icon,
  CircleDotIcon,
  CircleIcon,
  ArrowRightIcon,
  MoreVerticalIcon,
  FileTextIcon,
  CalendarIcon,
  LayoutDashboardIcon,
} from "lucide-react";
import { DropdownFilter } from "@/components/DropdownFilter";
import {
  DateRangeFilter,
  computePreset,
  type DateRange,
} from "@/components/DateRangeFilter";
import { useReadStatus } from "@/lib/useReadStatus";
import { usePersistentColVis } from "@/lib/usePersistentColVis";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { Link, useLocation } from "wouter";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getSavedCalculations,
  saveCalculation,
  deleteCalculation,
  updateCalculation,
  getCalculationById,
  generateCalculationId,
  cancelCalculation,
} from "@/lib/calculationStore";
import type { SavedCalculation } from "@/lib/calculationStore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { useLanguage } from "@/lib/useLanguage";
import { useMinerals } from "@/hooks/useMasterDataCategory";
import { normalizeSearchText } from "@/lib/searchText";
import { formatLaoDate } from "@/lib/datetime";
import {
  DEFAULT_MARKET_PRICES,
  MINERAL_LAO_TO_VALUE,
  calculateResourceFormula,
  getMineralLabel,
} from "@/lib/resourceFormula";

/* ─── Mineral chip dot color ─────────────────────────────────────────────
   Same lookup as QuotaManagementPage so the same mineral renders with
   the same dot colour everywhere. Forgiving on Lao/English spelling
   variants — fall back to neutral grey for unknowns. */
function mineralDotColor(name: string): string {
  const n = String(name || "").toLowerCase();
  if (n.includes("ຄຳ") || n.includes("gold")) return "bg-[#f59e0b]";
  if (n.includes("ທອງ") || n.includes("copper")) return "bg-[#3b82f6]";
  if (n.includes("ເຫຼັກ") || n.includes("iron")) return "bg-[#8b5cf6]";
  if (n.includes("ເງິນ") || n.includes("silver")) return "bg-[#64748b]";
  if (n.includes("ຖ່ານ") || n.includes("coal")) return "bg-[#374151]";
  if (n.includes("ດີບຸກ") || n.includes("tin")) return "bg-[#64748b]";
  if (n.includes("ສັງກະສີ") || n.includes("zinc")) return "bg-[#a855f7]";
  if (n.includes("ໂປຕັສ") || n.includes("potash")) return "bg-[#eab308]";
  if (n.includes("ບົ່ນ") || n.includes("ບົ່່ນ")) return "bg-[#06b6d4]";
  if (n.includes("ດຳ") || n.includes("black")) return "bg-[#f59e0b]";
  if (n.includes("ເພັດ") || n.includes("diamond")) return "bg-[#64748b]";
  if (n.includes("ເຫຼື້ອມ") || n.includes("ເຫຼືອມ"))
    return "bg-[#8b5cf6]";
  if (n.includes("ບື່ນ") || n.includes("ບື່່ນ")) return "bg-[#6366f1]";
  return "bg-[#94a3b8]";
}

/* ─── Last-updated formatter ────────────────────────────────────────────────
   Same shape as the formatter in QuotaManagementPage so columns line up
   visually across the app. Returns "DD/MM/YYYY HH:MM" or "—" when the
   input can't be parsed. */
function formatLastUpdated(value: unknown): string {
  if (!value) return "—";
  const d = new Date(value as string | number | Date);
  if (isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

// Quote/escape a CSV cell so values containing a comma (e.g. the
// thousands-grouped quantity "1,234 ໂຕນ"), quote, or newline no longer
// split into extra columns and shift every later column.
function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/* ─── Workflow Data ─────────────────────────────────────────────────────── */

interface ApprovalStep {
  id: string;
  name: string;
  fromDept: string;
  toAction: string;
  approver: string;
  role: string;
  type: string;
  deadlineHours: number;
  approverUsers?: { name?: string; positionName?: string }[];
}
interface ApprovalWorkflow {
  id: string;
  name: string;
  module: string;
  status: string;
  steps: ApprovalStep[];
}

// Static default — used only when the live `/api/approval-workflows` query
// has no matching workflow (initial load, offline, or no admin-configured
// workflow exists for resource_calculation yet).
const RC_DEFAULT_STEPS: ApprovalStep[] = [
  {
    id: "rc_s1",
    name: "ສົ່ງຂໍ້ມູນເຂົ້າລະບົບ",
    fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
    toAction: "ສົ່ງຂໍ້ມູນເຂົ້າລະບົບ",
    approver: "ຕາງໜ້າບໍລິສັດ",
    role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    type: "review",
    deadlineHours: 24,
  },
  {
    id: "rc_s2",
    name: "ຮັບ ແລະ ບັນທຶກໜັງສື",
    fromDept: "ຂາເຂົ້າ-ຂາອອກ ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    toAction: "ຮັບ ແລະ ບັນທຶກໜັງສື",
    approver: "ນ. ດາວວັນ ສຸດທິວົງ",
    role: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
    type: "review",
    deadlineHours: 8,
  },
  {
    id: "rc_s3",
    name: "ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ",
    fromDept: "ພະແນກສຳປະທານ ແລະ ຄຸ້ມຄອງສັນຍາ",
    toAction: "ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ",
    approver: "ທ. ສົມພອນ ພົມມາ",
    role: "ຫົວໜ້າພະແນກ",
    type: "review",
    deadlineHours: 24,
  },
  {
    id: "rc_s4",
    name: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
    fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    toAction: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    deadlineHours: 16,
  },
  {
    id: "rc_s5",
    name: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ",
    fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    toAction: "ອອກໃບຢັ້ງຢືນ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    deadlineHours: 8,
  },
];

function getWfRcSteps(): ApprovalStep[] {
  // Last-resort static fallback. Prefer the API-backed `liveRcSteps` memo
  // below — this only runs when the query has no matching workflow.
  return RC_DEFAULT_STEPS;
}



type CalcStatus =
  | "draft"
  | "pending"
  | "pending_director"
  | "pending_payment"
  | "pending_commitment_approval"
  | "pending_permit"
  | "approved"
  | "rejected";

function getWfCurrentStep(status: string): number {
  if (status === "draft") return 1;
  if (status === "pending") return 2;
  if (status === "pending_director") return 3;
  if (status === "pending_payment") return 4;
  if (status === "pending_commitment_approval") return 5;
  if (status === "pending_permit") return 6;
  if (status === "approved") return 7;
  if (status === "rejected") return -1;
  return 2;
}

/**
 * Derive the per-row step counter from the calc's actual workflowSteps —
 * not from STATUS_CFG, which assumes a fixed 5-step shape that doesn't hold
 * when admins customize the workflow at /approval-workflow (the modal
 * stepper already reads `liveRcSteps.length` for the same reason).
 */
function getRowStepProgress(row: {
  status: string;
  workflowSteps?: Array<{ statusType?: string }>;
  currentStepIndex?: number;
}): { current: number; total: number } | null {
  const steps = row.workflowSteps;
  if (!steps || steps.length === 0) return null;
  const total = steps.length;
  if (row.status === "rejected" || row.status === "cancelled") return null;
  if (row.status === "approved") return { current: total, total };
  const idx =
    typeof row.currentStepIndex === "number" && row.currentStepIndex >= 0
      ? row.currentStepIndex
      : steps.findIndex(
        (s) => s.statusType === "pending" || s.statusType === "active",
      );
  if (idx < 0) return null;
  return { current: Math.min(idx + 1, total), total };
}

function hasDocument(status: string): boolean {
  return [
    "pending_director",
    "pending_payment",
    "pending_commitment_approval",
    "pending_permit",
    "approved",
  ].includes(status);
}

/* ─── Status Config ─────────────────────────────────────────────────────── */
const STATUS_CFG: Record<string, { lo: string; cls: string }> = {
  draft: { lo: "ຮ່າງ", cls: "bg-[#f1f5f9] text-[#64748b]" },
  // Entry state of the movement flow — auto-created by the quality-control
  // trigger, waiting for the calculator (ຜູ້ຄິດໄລ່) to confirm.
  awaiting_calculation: {
    lo: "ລໍຖ້າຄິດໄລ່",
    cls: "bg-[#f0e6ff] text-[#7c3aed]",
  },
  pending: { lo: "ລໍຖ້າ ຫົວໜ້າພະແນກ", cls: "bg-[#fff3e1] text-[#f90]" },
  pending_director: {
    lo: "ລໍຖ້າ ຫົວໜ້າກົມ",
    cls: "bg-[#fdf4ff] text-[#9333ea]",
  },
  pending_payment: {
    lo: "ລໍຖ້າຈ່າຍ TaxRIS",
    cls: "bg-[#eff6ff] text-[#3b82f6]",
  },
  pending_commitment_approval: {
    lo: "ລໍຖ້າອອກໃບມອບພັນທະ",
    cls: "bg-[#fff7ed] text-[#d97706]",
  },
  pending_permit: {
    lo: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍ",
    cls: "bg-[#f5f3ff] text-[#4f46e5]",
  },
  approved: { lo: "ສຳເລັດ", cls: "bg-[#eefff5] text-[#00c853]" },
  rejected: { lo: "ປະຕິເສດ", cls: "bg-[#fef2f2] text-[#fc4242]" },
  cancelled: { lo: "ຍົກເລີກ", cls: "bg-[#faf5ff] text-[#9333ea]" },
};

/* Status-card config for the resource-calculation summary row.
 *   - label / valueColor / iconBg / iconColor / icon — pure presentation
 *   - The actual `value` is filled in at render time from the status counts
 *     derived from the live data list.
 */
const summaryWidgets = [
  {
    key: "total",
    label: "ລາຍການຕິດຕາມທັງໝົດ",
    valueColor: "text-[#4f46e5]",
    iconBg: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
    icon: BuildingIcon,
  },
  {
    key: "draft",
    label: "ຮ່າງ",
    valueColor: "text-[#64748b]",
    iconBg: "bg-[#f1f5f9]",
    iconColor: "text-[#64748b]",
    icon: FileTextIcon,
  },
  {
    key: "pendingReview",
    label: "ລໍຖ້າອະນຸມັດ",
    valueColor: "text-[#d97706]",
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    icon: ClockIcon,
  },
  {
    key: "issuedDoc",
    label: "ອອກໜັງສືຄິດໄລ່ແລ້ວ",
    valueColor: "text-[#16a34a]",
    iconBg: "bg-[#dcfce7]",
    iconColor: "text-[#16a34a]",
    icon: CheckCircleIcon,
  },
  {
    key: "awaitingPayment",
    label: "ລໍຖ້າຈ່າຍເງິນ",
    valueColor: "text-[#d97706]",
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    icon: ClockIcon,
  },
  {
    key: "certIssued",
    label: "ອອກໃບຢັ້ງຢືນແລ້ວ",
    valueColor: "text-[#16a34a]",
    iconBg: "bg-[#dcfce7]",
    iconColor: "text-[#16a34a]",
    icon: CheckCircleIcon,
  },
  {
    key: "rejected",
    label: "ປະຕິເສດ",
    valueColor: "text-[#dc2626]",
    iconBg: "bg-[#fee2e2]",
    iconColor: "text-[#dc2626]",
    icon: XCircleIcon,
  },
] as const;


const mineralLabelMap: Record<
  string,
  { mineralType: string; mineralLabel: string }
> = Object.fromEntries(
  Object.entries(MINERAL_LAO_TO_VALUE).map(([name, value]) => [
    name.toLowerCase(),
    { mineralType: value, mineralLabel: getMineralLabel(value) || name },
  ]),
);

const defaultMarketPrices = DEFAULT_MARKET_PRICES;

export const ResourceCalculationPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { label: mineralLabel } = useMinerals();
  const [showOverdueDetails, setShowOverdueDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [aiOpen, setAiOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [selectedWfCalcId, setSelectedWfCalcId] =
    useState<string>("#MTS-10001");
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [filterMineral, setFilterMineral] = useState("");
  // ── Date range filter ──
  //   Migrated from the simple year-string DropdownFilter to the
  //   shared DateRangeFilter overlay used on /?module=overview. Default
  //   is "all_time" so the page lands with the filter idle (button
  //   reads ວັນທີ / Date), and rows aren't pre-filtered by date.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("all_time"),
  );
  const [filterStatus, setFilterStatus] = useState("");
  // Inline filter panel toggle — mirrors CompanyManagementPage.
  // Wraps the 3 filter dropdowns (status/mineral/year) behind a
  // collapsible button so the toolbar stays clean.
  const [showFilters, setShowFilters] = useState(false);
  // Track-and-assign — selected assignee narrows the table to rows
  // whose currently-pending workflow step is owned by that user.
  // Cleared by re-clicking the same row in the dropdown or by the
  // explicit "clear filter" pill above the table.
  const [filterAssignee, setFilterAssignee] = useState<string | null>(null);

  // System users (for resolving workflow step approverUserId -> name +
  // photo in the track-and-assign dropdown). Fetched once on mount.
  const [systemUsersList, setSystemUsersList] = useState<
    Array<{
      id?: string | number;
      email?: string;
      name?: string;
      profileImage?: string;
    }>
  >([]);
  useEffect(() => {
    fetch("/api/system-users", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!Array.isArray(data)) {
          setSystemUsersList([]);
          return;
        }
        setSystemUsersList(
          data.map((u) => ({
            id: u.id,
            email: u.email,
            name: u.name,
            profileImage: u.profile_image || u.profileImage || undefined,
          })),
        );
      })
      .catch(() => setSystemUsersList([]));
  }, []);
  // Column-settings popover (mirrors the pattern used on /quota-management)
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  // Page-size — Company Management contract supports 0 (ສະແດງທັງໝົດ).
  const [pageSize, setPageSize] = useState<number>(10);
  // Bulk-action state. Selection lives for the session only.
  const bulkSel = useBulkSelection<string>();
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [, navigate] = useLocation();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    company: string;
  } | null>(null);
  // Cancel modal — mirrors the detail page's cancel flow so the row
  // action menu can drive the same workflow gating + audit trail.
  const [cancelTarget, setCancelTarget] = useState<{
    id: string;
    company: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState<string>("");
  const [isCancellingRow, setIsCancellingRow] = useState(false);

  // canEditOrCancelByStep — mirrors the detail page predicate. A row
  // qualifies only when it has saved data, isn't already closed, and
  // is still on workflow step ≤ 1 (i.e. pendingStepIndex ≤ 1).
  const canEditOrCancelRow = useCallback(
    (row: { isSaved?: boolean; status: string; currentStepIndex?: number }) => {
      if (!row.isSaved) return false;
      if (
        row.status === "rejected" ||
        row.status === "cancelled" ||
        row.status === "approved"
      )
        return false;
      const idx =
        typeof row.currentStepIndex === "number" ? row.currentStepIndex : -1;
      if (idx < 0) return false;
      return idx <= 1;
    },
    [],
  );
  const canDeleteRow = useCallback(
    (row: { isSaved?: boolean; status: string }) =>
      Boolean(row.isSaved) && row.status === "draft",
    [],
  );

  // Cancel handler — wires the row action to the same cancelCalculation
  // mutation used by the detail page. Refreshes the local list so the
  // status pill flips to "cancelled" without a page reload.
  const handleCancelRow = useCallback(async () => {
    if (!cancelTarget) return;
    setIsCancellingRow(true);
    try {
      const updated = await cancelCalculation(cancelTarget.id, cancelReason);
      if (updated) {
        // Saved list comes from useQuery; invalidate to refetch the
        // status-pill change rather than mutating a non-existent setter.
        qClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        toast({
          variant: "success",
          title: "ຍົກເລີກສຳເລັດ",
          description: `ຄຳຮ້ອງ ${cancelTarget.id} ຖືກຍົກເລີກແລ້ວ`,
        });
        setCancelTarget(null);
        setCancelReason("");
      } else {
        toast({
          title: "ຍົກເລີກບໍ່ສຳເລັດ",
          description: "ບໍ່ສາມາດຍົກເລີກໄດ້ ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
      }
    } finally {
      setIsCancellingRow(false);
    }
  }, [cancelTarget, cancelReason, toast]);
  const [colVis2, setColVis2] = usePersistentColVis(
    "mts_resource_calc_cols_v1",
    {
      mineral: true,
      quantity: true,
      rate: true,
      status: true,
      contractNumber: true,
      contractDate: true,
      createdAt: true,
      lastUpdated: true,
    },
  );
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null);
  // Anchor coords for the row action dropdown. We portal the menu to
  // document.body and position it with `fixed` from these coords so it
  // escapes the table's overflow-hidden / overflow-x-auto clipping
  // (which otherwise hides the dropdown on the last row).
  const [menuAnchor, setMenuAnchor] = useState<{
    top: number;
    right: number;
  } | null>(null);


  type SalesBridge = {
    declarationId: string;
    mineral: string;
    mineralEn: string;
    qty: number;
    pricePerTon: number;
    royalty: number;
    taxValue: number;
    concession: string;
    date: string;
    ts: number;
  };
  const [salesBridgeData, setSalesBridgeData] = useState<SalesBridge | null>(
    () => {
      try {
        const raw = localStorage.getItem("mts_sales_to_calc_bridge"); // allowed: ephemeral cross-page bridge — cleared on read
        return raw ? (JSON.parse(raw) as SalesBridge) : null;
      } catch {
        return null;
      }
    },
  );
  const [salesPullDismissed, setSalesPullDismissed] = useState(false);




  useEffect(() => {
    if (!openMenuRowId) return;
    const closeMenu = () => {
      setOpenMenuRowId(null);
      setMenuAnchor(null);
    };
    document.addEventListener("mousedown", closeMenu);
    // Close on scroll/resize too — the anchor coords go stale otherwise
    // and the dropdown would float disconnected from its trigger.
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, [openMenuRowId]);

  const qClient = useQueryClient();

  // Live approval-workflow definitions. Same query key as the
  // /approval-workflow page so both views share React Query's cache —
  // admin edits there invalidate the cache and instantly refresh the
  // Workflow popup here.
  const { data: liveWorkflows = [] } = useQuery<ApprovalWorkflow[]>({
    queryKey: ["/api/approval-workflows"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/approval-workflows", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      } catch {
        return [];
      }
    },
    staleTime: 30_000,
  });
  const liveRcSteps: ApprovalStep[] = useMemo(() => {
    const wf = liveWorkflows.find(
      (w: any) =>
        (w?.id === "wf_rc" ||
          w?.module === "resource_calculation" ||
          w?.moduleId === "resource_calculation") &&
        w?.status !== "inactive" &&
        w?.isActive !== false,
    );
    if (wf && Array.isArray(wf.steps) && wf.steps.length > 0) return wf.steps;
    return getWfRcSteps();
  }, [liveWorkflows]);

  // Track read/unread state for the calculation rows (via useReadStatus).
  // The id list is wired further below once paginatedData is available.
  const calcReadStatus = useReadStatus("calculations");

  const { data: savedCalculations = [] } = useQuery<SavedCalculation[]>({
    queryKey: ["/api/calculations"],
  });

  // Count any active filter — mineral, status, and a non-default
  // date range (anything other than the all_time preset).
  const activeFilterCount =
    [filterMineral, filterStatus].filter(Boolean).length +
    (dateRange.preset !== "all_time" ? 1 : 0);

  const parseNum = (val: unknown, fallback?: number): number => {
    if (val == null || val === "") return fallback ?? NaN;
    const cleaned = String(val).replace(/[,\s]/g, "");
    const num = Number(cleaned);
    return isNaN(num) ? (fallback ?? NaN) : num;
  };

  const handleImportExcel = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onerror = () => {
        toast({
          title: "ເກີດຂໍ້ຜິດພາດ",
          description: "ບໍ່ສາມາດອ່ານໄຟລ໌ໄດ້",
          variant: "destructive",
        });
      };
      reader.onload = async (evt) => {
        try {
          const buffer = evt.target?.result as ArrayBuffer;
          const { default: ExcelJS } = await import("exceljs");
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(buffer);
          const ws = workbook.worksheets[0];
          const headers: string[] = [];
          const rows: Record<string, unknown>[] = [];
          ws.eachRow((row, rowNumber) => {
            if (rowNumber === 1) {
              (row.values as any[]).slice(1).forEach((v: any) => headers.push(String(v ?? "")));
            } else {
              const obj: Record<string, unknown> = {};
              (row.values as any[]).slice(1).forEach((v: any, i: number) => {
                if (headers[i] !== undefined) obj[headers[i]] = v ?? null;
              });
              rows.push(obj);
            }
          });

          if (rows.length === 0) {
            toast({
              title: "ບໍ່ພົບຂໍ້ມູນ",
              description: "ໄຟລ໌ Excel ບໍ່ມີຂໍ້ມູນ",
              variant: "destructive",
            });
            return;
          }

          let importedCount = 0;
          let skippedCount = 0;
          const importQueue: SavedCalculation[] = [];

          for (const row of rows) {
            const company = String(
              row["ຊື່ບໍລິສັດ"] || row["company"] || row["Company"] || "",
            ).trim();
            const companyTin = String(
              row["TIN"] || row["tin"] || row["ລະຫັດບໍລິສັດ"] || "",
            ).trim();
            const mineralRaw = String(
              row["ປະເພດແຮ່ທາດ"] || row["mineral"] || row["Mineral"] || "",
            )
              .trim()
              .toLowerCase();
            const quantity = parseNum(
              row["ປະລິມານ"] || row["quantity"] || row["Quantity"],
            );
            const moisture = parseNum(
              row["ຄວາມຊຸ່ມ"] || row["moisture"] || row["Moisture"],
              0,
            );
            const quality = parseNum(
              row["ຄຸນນະພາບ"] || row["quality"] || row["Quality"],
              100,
            );
            const contractNumber = String(
              row["ສັນຍາເລກທີ"] || row["contract"] || row["Contract"] || "",
            ).trim();

            if (!company || isNaN(quantity) || quantity <= 0) {
              skippedCount++;
              continue;
            }

            const mineralInfo = mineralLabelMap[mineralRaw] ||
              mineralLabelMap[mineralRaw.toLowerCase()] || {
              mineralType: "gold",
              mineralLabel: mineralRaw || "ທອງຄຳ",
            };
            const price =
              defaultMarketPrices[mineralInfo.mineralType] || 2325.5;
            const formula = calculateResourceFormula({
              mineralType: mineralInfo.mineralType,
              marketPrice: price,
              quality,
              moisture,
              quantity,
            });
            const totalValue = formula.salesValue;

            const today = new Date();
            const dueDate = new Date(today);
            dueDate.setDate(dueDate.getDate() + 30);
            const dueDateStr = `${String(dueDate.getDate()).padStart(2, "0")}/${String(dueDate.getMonth() + 1).padStart(2, "0")}/${dueDate.getFullYear()}`;

            const unitPrice = formula.unitPrice;
            const salesValue = formula.salesValue;
            const ratePercent = formula.rate;
            const resourceFee = formula.resourceFee;

            const calc: SavedCalculation = {
              id: generateCalculationId(),
              company,
              companyTin: companyTin || "XXXXXXXXX",
              companyAddress: "",
              companyPhone: "",
              companyNameEn: "",
              mineral: mineralInfo.mineralLabel,
              quantity: `${quantity.toLocaleString()} ໂຕນ`,
              totalValue: `$${totalValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              grandTotalNumeric: resourceFee,
              dueDate: dueDateStr,
              status: "pending",
              statusLabel: "ລໍຖ້າອະນຸມັດ",
              risk: "ປານກາງ",
              riskColor: "text-[#f59e0b]",
              riskBg: "bg-[#fffbeb]",
              riskBorder: "border-[#fde68a]",
              riskDot: "bg-[#f59e0b]",
              createdAt: today.toISOString(),
              documentNumber: String(Math.floor(1000 + Math.random() * 9000)),
              items: [
                {
                  mineralType: mineralInfo.mineralType,
                  mineralLabel: mineralInfo.mineralLabel,
                  quantity: String(quantity),
                  moisture: String(moisture),
                  quality: String(quality),
                  marketPrice: String(price),
                  contractNumber: contractNumber || "-",
                  date: `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`,
                  totalValue: resourceFee,
                  unitPrice,
                  salesValue,
                  rate: ratePercent,
                },
              ],
            };

            importQueue.push(calc);
            importedCount++;
          }

          if (importedCount > 0) {
            Promise.all(importQueue.map((c) => saveCalculation(c))).then(() => {
              qClient.invalidateQueries({ queryKey: ["/api/calculations"] });
            });
            const skippedMsg =
              skippedCount > 0 ? `(ຂ້າມ ${skippedCount} ແຖວທີ່ບໍ່ຖືກຕ້ອງ)` : "";
            toast({
              variant: "success",
              title: "ນຳເຂົ້າສຳເລັດ",
              description: `ນຳເຂົ້າ ${formatNumber(importedCount)} ລາຍການຈາກ Excel ສຳເລັດແລ້ວ${skippedMsg}`,
            });
          } else {
            toast({
              title: "ບໍ່ພົບຂໍ້ມູນທີ່ຖືກຕ້ອງ",
              description: `ກະລຸນາກວດສອບຮູບແບບຂໍ້ມູນໃນ Excel (ຂ້າມ ${skippedCount} ແຖວ)`,
              variant: "destructive",
            });
          }
        } catch (err) {
          toast({
            title: "ເກີດຂໍ້ຜິດພາດ",
            description: "ບໍ່ສາມາດອ່ານໄຟລ໌ Excel ໄດ້",
            variant: "destructive",
          });
        }
      };
      reader.readAsArrayBuffer(file);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [toast, qClient],
  );

  const allTableData = useMemo(() => {
    const sorted = [...savedCalculations].sort((a, b) => {
      const aTs = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTs = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (bTs !== aTs) return bTs - aTs;
      // Tiebreaker: document_number sequence is monotonically issued per year,
      // so newer records have a higher leading number. Falls through to 0 for
      // drafts without a document number, putting them at the bottom of their
      // day group.
      const aSeq = parseInt(String(a.documentNumber || "").split("/")[0], 10) || 0;
      const bSeq = parseInt(String(b.documentNumber || "").split("/")[0], 10) || 0;
      return bSeq - aSeq;
    });
    return sorted.map((calc) => {
      const itemRate = calc.items?.[0]?.rate ?? 0;
      const calcTotalFee =
        Number(calc.grandTotalNumeric) ||
        calc.items?.reduce(
          (s: number, i: any) => s + (Number(i.totalValue) || 0),
          0,
        ) ||
        0;
      // Multi-mineral calcs used to bake "+N more" into calc.mineral
      // itself. We now keep that field clean (single label) and append
      // the count hint only for display in this list view.
      const extraItemCount = Math.max(0, (calc.items?.length || 1) - 1);
      const displayMineral =
        extraItemCount > 0 && calc.mineral
          ? `${calc.mineral} +${extraItemCount}`
          : calc.mineral;
      return {
        id: calc.id,
        company: calc.company,
        companyTin: calc.companyTin || "",
        mineral: displayMineral,
        quantity: calc.quantity,
        unitPrice: calc.items?.[0]?.unitPrice ?? 0,
        salesValue: calc.items?.[0]?.salesValue ?? 0,
        rate: itemRate,
        totalFee: calcTotalFee,
        dueDate: calc.dueDate,
        status: calc.status,
        statusLabel: calc.statusLabel,
        risk: calc.risk,
        riskColor: calc.riskColor,
        riskBg: calc.riskBg,
        riskBorder: calc.riskBorder,
        riskDot: calc.riskDot,
        createdAt: calc.createdAt ?? "",
        documentNumber: calc.documentNumber ?? "",
        contractNumber: calc.items?.[0]?.contractNumber ?? "",
        contractDate: calc.items?.[0]?.date ?? "",
        submittedByName: calc.submittedByName ?? "",
        province: "",
        isSaved: true,
        workflowSteps: calc.workflowSteps,
        currentStepIndex: calc.currentStepIndex,
        certDocNumber: calc.certDocNumber,
        letterDocNumber: calc.letterDocNumber,
        taxrisTrackingNumber: calc.taxrisTrackingNumber,
      };
    });
  }, [savedCalculations]);

  const overdueItems = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return allTableData
      .filter((row) => {
        if (row.status === "approved" || row.status === "cancelled" || row.status === "rejected" || row.status === "draft") return false;
        if (!row.dueDate) return false;

        const [day, month, year] = String(row.dueDate).split("/");
        if (!day || !month || !year) return false;
        const dDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        return dDate < today;
      })
      .map((row) => {
        const [day, month, year] = String(row.dueDate).split("/");
        const dDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        const diffTime = today.getTime() - dDate.getTime();
        const daysOverdue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return {
          id: row.id,
          company: row.company,
          mineral: row.mineral,
          amount: `$${Number(row.totalFee || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          amountRaw: Number(row.totalFee || 0),
          dueDate: row.dueDate,
          daysOverdue,
          status: "ຄ້າງຊຳລະ",
          rate: `${row.rate}%`,
          tin: row.companyTin,
        };
      });
  }, [allTableData]);

  // Helper — for a given table row, return the set of userIds that
  // currently own it (i.e. the approvers on the pending workflow step).
  // Closed rows return an empty set so they don't inflate workload.
  const getPendingAssigneeIds = useCallback((row: typeof allTableData[number]): string[] => {
    const closed =
      row.status === "approved" ||
      row.status === "cancelled" ||
      row.status === "rejected" ||
      row.status === "draft";
    if (closed) return [];
    const steps = (row.workflowSteps ?? []) as Array<{
      approverUserId?: string;
      approverUserIds?: string[];
    }>;
    const idx = typeof row.currentStepIndex === "number" ? row.currentStepIndex : 0;
    const step = steps[idx];
    if (!step) return [];
    if (step.approverUserIds && step.approverUserIds.length > 0) {
      return step.approverUserIds.filter((id): id is string => Boolean(id));
    }
    return step.approverUserId ? [step.approverUserId] : [];
  }, []);

  // Helper — is this row past its dueDate? Same rule as overdueItems
  // above, lifted into a predicate so we can mark per-staff overdue.
  const isRowOverdue = useCallback((row: typeof allTableData[number]): boolean => {
    if (
      row.status === "approved" ||
      row.status === "cancelled" ||
      row.status === "rejected" ||
      row.status === "draft"
    )
      return false;
    if (!row.dueDate) return false;
    const [day, month, year] = String(row.dueDate).split("/");
    if (!day || !month || !year) return false;
    const dDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return dDate < t;
  }, []);

  // Staff workload — userId -> { name, photo, pending, overdue }.
  // Pending counts each row once per assignee, overdue is a subset.
  const staffLoad = useMemo(() => {
    type LoadEntry = {
      userId: string;
      name: string;
      email: string;
      profileImage?: string;
      pending: number;
      overdue: number;
    };
    const usersById = new Map<string, (typeof systemUsersList)[number]>();
    for (const u of systemUsersList) {
      const idStr = u.id != null ? String(u.id) : "";
      if (idStr) usersById.set(idStr, u);
    }
    const map = new Map<string, LoadEntry>();
    for (const row of allTableData) {
      const assignees = getPendingAssigneeIds(row);
      if (assignees.length === 0) continue;
      const overdue = isRowOverdue(row);
      for (const uid of assignees) {
        const existing = map.get(uid);
        if (existing) {
          existing.pending += 1;
          if (overdue) existing.overdue += 1;
        } else {
          const u = usersById.get(uid);
          map.set(uid, {
            userId: uid,
            name: u?.name || u?.email || uid,
            email: u?.email || "",
            profileImage: u?.profileImage,
            pending: 1,
            overdue: overdue ? 1 : 0,
          });
        }
      }
    }
    // Sort descending by overdue, then pending — most urgent on top.
    return Array.from(map.values()).sort((a, b) => {
      if (b.overdue !== a.overdue) return b.overdue - a.overdue;
      return b.pending - a.pending;
    });
  }, [allTableData, systemUsersList, getPendingAssigneeIds, isRowOverdue]);

  const totalOverdueStaff = useMemo(
    () => staffLoad.filter((s) => s.overdue > 0).length,
    [staffLoad],
  );

  const totalOverdueAmount = useMemo(() => {
    return overdueItems.reduce((sum, item) => sum + item.amountRaw, 0);
  }, [overdueItems]);

  const totalCount = allTableData.length;
  // ລໍຖ້າອະນຸມັດ — ບໍ່ທັນຜ່ານຫົວໜ້າກົມ.
  const pendingReviewCount = allTableData.filter((r) =>
    ["pending", "pending_director"].includes(r.status),
  ).length;
  // ອອກໜັງສືຄິດໄລ່ແລ້ວ — ຫົວໜ້າກົມເຊັນແລ້ວ; ຈາກ pending_payment ຫາ approved.
  const issuedDocCount = allTableData.filter((r) =>
    [
      "pending_payment",
      "pending_commitment_approval",
      "pending_permit",
      "approved",
    ].includes(r.status),
  ).length;
  // ລໍຖ້າຈ່າຍເງິນ — pending_payment ຢ່າງດຽວ.
  const awaitingPaymentCount = allTableData.filter(
    (r) => r.status === "pending_payment",
  ).length;
  // ອອກໃບຢັ້ງຢືນແລ້ວ — workflow ສຳເລັດ.
  const certIssuedCount = allTableData.filter(
    (r) => r.status === "approved",
  ).length;
  const rejectedCount = allTableData.filter((r) =>
    ["rejected", "cancelled"].includes(r.status),
  ).length;
  // ຮ່າງ ຍັງຖືກໃຊ້ຢູ່ໃນ filter / table chrome ອື່ນ.
  const draftCount = allTableData.filter((r) => r.status === "draft").length;
  // ສຳລັບ filter dropdown ທີ່ໃຊ້ pendingCount ເກົ່າ — ຮັກສາໄວ້ເພື່ອບໍ່ໃຫ້ບ່ອນອື່ນແຕກ.
  const pendingCount =
    pendingReviewCount + issuedDocCount; // ທຸກ status ທີ່ຍັງ in-flight
  void pendingCount;
  // AI-checker flagged rows: the SINGLE source of truth for the AI badge,
  // header pill, and stat card so the count always equals the rows the
  // dropdown body actually lists (previously the badge used the wider
  // pendingCount while the body listed only pending/draft → they diverged).
  const aiFlaggedRows = useMemo(
    () =>
      allTableData.filter(
        (r) => r.status === "pending" || r.status === "draft",
      ),
    [allTableData],
  );
  // ປ້ອງກັນ unused-warning — ບ່ອນອື່ນຍັງອ້າງ approvedCount ຢູ່.
  const approvedCount = certIssuedCount;
  void approvedCount;

  const totalFeeAmount = useMemo(() => {
    return allTableData.reduce(
      (sum, row) => sum + (Number(row.totalFee) || 0),
      0,
    );
  }, [allTableData]);

  const widgetCounts: Record<(typeof summaryWidgets)[number]["key"], number> = {
    total: totalCount,
    draft: draftCount,
    pendingReview: pendingReviewCount,
    issuedDoc: issuedDocCount,
    awaitingPayment: awaitingPaymentCount,
    certIssued: certIssuedCount,
    rejected: rejectedCount,
  };
  const dynamicWidgets = summaryWidgets.map((w) => ({
    ...w,
    value: formatNumber(widgetCounts[w.key]),
  }));

  const uniqueMinerals = useMemo(() => {
    const set = new Set(allTableData.map((r) => r.mineral));
    return Array.from(set).sort();
  }, [allTableData]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterMineral, dateRange, filterStatus, filterAssignee]);

  // Close the column-settings popover when the user clicks outside.
  useEffect(() => {
    if (!showColSet) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        colSetRef.current &&
        !colSetRef.current.contains(e.target as Node)
      ) {
        setShowColSet(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [showColSet]);

  const filteredTableData = useMemo(() => {
    return allTableData.filter((row) => {
      if (searchQuery.trim()) {
        const q = normalizeSearchText(searchQuery.trim());
        if (
          !normalizeSearchText(row.company).includes(q) &&
          !normalizeSearchText(row.id).includes(q) &&
          !normalizeSearchText(row.mineral).includes(q)
        )
          return false;
      }
      if (filterMineral && row.mineral !== filterMineral) return false;
      // Date range filter — compares row.dueDate (string) against the
      // dateRange.start/end window. all_time / no-range = pass-through.
      // row.dueDate is DD/MM/YYYY (see overdueItems/isRowOverdue) — must NOT
      // be parsed with `new Date(str)`, which assumes MM/DD/YYYY and yields
      // Invalid Date for day>12 (silently dropping rows).
      if (dateRange.start && dateRange.end && row.dueDate) {
        const [day, month, year] = String(row.dueDate).split("/");
        if (!day || !month || !year) return false;
        const d = new Date(
          parseInt(year, 10),
          parseInt(month, 10) - 1,
          parseInt(day, 10),
        );
        if (!Number.isFinite(d.getTime())) return false;
        if (d < dateRange.start || d > dateRange.end) return false;
      }
      if (filterStatus && row.status !== filterStatus) return false;
      if (filterAssignee) {
        const assignees = getPendingAssigneeIds(row);
        if (!assignees.includes(filterAssignee)) return false;
      }
      return true;
    });
  }, [
    allTableData,
    searchQuery,
    filterMineral,
    dateRange,
    filterStatus,
    filterAssignee,
    getPendingAssigneeIds,
  ]);

  const totalItems = filteredTableData.length;
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = isShowAll ? 0 : (safeCurrentPage - 1) * pageSize;
  const paginatedData = isShowAll
    ? filteredTableData
    : filteredTableData.slice(startIndex, startIndex + pageSize);
  // IDs visible on the current page — drives the header tri-state.
  const visibleIds = paginatedData.map((r) => r.id);
  const allVisibleSelected = bulkSel.allSelectedAmong(visibleIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(visibleIds);

  /* ─── Bulk-action handlers ───────────────────────────────────
   * Mirror Company Management semantics: each handler reads the
   * selected IDs, performs its work, then clears the selection so
   * the toolbar swaps back to the search row. Toasts use the
   * variant-aware "success" / "error" treatments. */
  const handleBulkMarkRead = useCallback(() => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!calcReadStatus.isRead(id)) {
        calcReadStatus.markRead(id);
        n += 1;
      }
    }
    bulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${formatNumber(n)} / ${formatNumber(ids.length)} ລາຍການ`,
    });
  }, [bulkSel, calcReadStatus, toast]);

  const handleBulkDownload = useCallback(() => {
    const ids = bulkSel.selected;
    const rows = filteredTableData.filter((r) => ids.has(r.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ລະຫັດຄຳຮ້ອງ",
      "ຊື່ບໍລິສັດ",
      "TIN",
      "ປະເພດແຮ່ທາດ",
      "ປະລິມານ",
      "ອັດຕາ",
      "ຄ່າຊັບພະຍາກອນ",
      "ສະຖານະ",
      "ອັບເດດຫຼ້າສຸດ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.id,
            r.company || "",
            r.companyTin || "",
            r.mineral || "",
            r.quantity || "",
            r.rate ? `${r.rate}%` : "",
            r.totalFee || "",
            r.statusLabel || "",
            formatLastUpdated(r.createdAt),
          ]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resource_calculations_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "ດາວໂຫຼດສຳເລັດ",
      description: `${formatNumber(rows.length)} ລາຍການ`,
    });
  }, [bulkSel.selected, filteredTableData, toast]);

  const handleBulkDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    const rowsById = new Map(allTableData.map((row) => [row.id, row]));
    const deletableIds = ids.filter((id) => {
      const row = rowsById.get(id);
      return row ? canDeleteRow(row) : false;
    });
    const skipped = ids.length - deletableIds.length;

    if (deletableIds.length === 0) {
      setShowBulkDeleteConfirm(false);
      toast({
        title: "ລຶບໄດ້ສະເພາະຮ່າງ",
        description: "ລາຍການທີ່ຜ່ານ workflow ແລ້ວໃຫ້ໃຊ້ການຍົກເລີກແທນ",
        variant: "destructive",
      });
      return;
    }

    setBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    for (const id of deletableIds) {
      try {
        const success = await deleteCalculation(id);
        if (success) ok += 1;
        else fail += 1;
      } catch {
        fail += 1;
      }
    }
    qClient.invalidateQueries({ queryKey: ["/api/calculations"] });
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    bulkSel.clear();
    if (fail === 0) {
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description:
          skipped > 0
            ? `${formatNumber(ok)} ລາຍການ · ຂ້າມ ${formatNumber(skipped)} ລາຍການທີ່ບໍ່ແມ່ນຮ່າງ`
            : `${formatNumber(ok)} ລາຍການ`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດບາງລາຍການ",
        description: `ສຳເລັດ ${ok} / ລົ້ມເຫຼວ ${fail}${skipped > 0 ? ` / ຂ້າມ ${skipped}` : ""}`,
      });
    }
  }, [allTableData, bulkSel, canDeleteRow, qClient, toast]);

  const getPageNumbers = () => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safeCurrentPage > 3) pages.push("...");
      const start = Math.max(2, safeCurrentPage - 1);
      const end = Math.min(totalPages - 1, safeCurrentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safeCurrentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="pt-[64px] flex-1 min-w-0 w-full bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full min-w-0 bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8] "
          data-testid="breadcrumb-resource-calc"
        >
          <span>{isLo ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isLo ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement Tracking"}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white "
              data-testid="text-page-title"
            >
              {isLo ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement Tracking"}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
              {isLo
                ? "ຕິດຕາມຄຳຮ້ອງ, ການຊຳລະ TaxRIS, ໃບອະນຸຍາດ ແລະ ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍຕາມ workflow"
                : "Track movement requests, TaxRIS payment, permits, and movement certificates by workflow"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* ── 1. AI ກວດສອບ ── */}
            <div className="relative">
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setWorkflowOpen(false);
                  setTrackOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>AI ກວດສອບ</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                  {aiFlaggedRows.length}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute left-0 top-full mt-2 w-[460px] max-w-[90vw] z-30 shadow-2xl bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between border-b border-[#c7d2fe] dark:border-[#312e5f]/40 dark:border-[#3730a3]/40">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                        <BotIcon className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                        AI ວິເຄາະການເຄື່ອນຍ້າຍ
                      </span>
                      <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                        ອັດຕະໂນມັດ
                      </span>
                      {aiFlaggedRows.length > 0 && (
                        <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] ">
                          {formatNumber(aiFlaggedRows.length)} ລາຍການ
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="px-4 pt-3 pb-2 grid grid-cols-3 gap-2">
                    {[
                      {
                        label: "ທັງໝົດ",
                        value: totalCount,
                        color: "text-[#4f46e5]",
                      },
                      {
                        label: "ລໍຖ້າອະນຸມັດ",
                        value: aiFlaggedRows.length,
                        color: "text-[#f59e0b]",
                      },
                      {
                        label: "ອະນຸມັດແລ້ວ",
                        value: approvedCount,
                        color: "text-[#16a34a]",
                      },
                    ].map((s, i) => (
                      <div
                        key={i}
                        className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50"
                      >
                        <p className="text-[10px] text-[#94a3b8] uppercase ">
                          {s.label}
                        </p>
                        <p className={`text-sm font-bold ${s.color}  mt-1`}>
                          {formatNumber(s.value)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 pb-4 space-y-1.5 max-h-[260px] overflow-y-auto">
                    {aiFlaggedRows.length === 0 ? (
                      <div className="py-6 text-center">
                        <CheckCircleIcon className="w-8 h-8 text-[#16a34a] mx-auto mb-2" />
                        <p className="text-sm font-medium text-[#16a34a] ">
                          ບໍ່ມີບັນຫາ — ທຸກລາຍການປົກກະຕິ
                        </p>
                      </div>
                    ) : (
                      aiFlaggedRows.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-start gap-2.5 p-2.5 rounded-lg border bg-[#fffbeb] dark:bg-[#2a1f04] border-[#fde68a]/50"
                          >
                            <AlertTriangleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#f59e0b]" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate ">
                                {item.company}
                              </p>
                              <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
                                {item.id} · {item.mineral}
                              </p>
                            </div>
                            <span className="flex-shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 ">
                              {item.status === "pending"
                                ? "ລໍຖ້າອະນຸມັດ"
                                : "ຮ່າງ"}
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ── 2. Workflow ── */}
            <div className="relative">
              <button
                data-testid="btn-workflow"
                onClick={() => {
                  setWorkflowOpen((v) => !v);
                  setAiOpen(false);
                  setTrackOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${workflowOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white"}`}
              >
                <GitBranchIcon className="w-4 h-4" />
                <span>Workflow</span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${workflowOpen ? "rotate-180" : ""}`}
                />
              </button>
              {workflowOpen &&
                (() => {
                  const selectedDoc =
                    allTableData.find((r) => r.id === selectedWfCalcId) ??
                    allTableData[0];
                  const lang = language === "lo";

                  if (!selectedDoc) {
                    return (
                      <div className="absolute left-0 top-full mt-2 w-[420px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                        <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348]">
                          <span className="font-bold text-sm text-[#1e293b] dark:text-white">
                            {lang ? "Workflow — ການເຄື່ອນຍ້າຍ" : "Mineral Movement Workflow"}
                          </span>
                          <button
                            onClick={() => setWorkflowOpen(false)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] transition-colors"
                          >
                            <XIcon className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="px-4 py-8 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                          {lang ? "ບໍ່ມີຄຳຮ້ອງສຳລັບສະແດງ Workflow" : "No movement requests to show in the workflow."}
                        </div>
                      </div>
                    );
                  }

                  // Prefer the calc's own workflow snapshot — that's the
                  // source of truth for which step is actually pending and
                  // who's assigned. Fall back to the DB definition only when
                  // the calc has no snapshot yet (legacy/empty data).
                  const snapshot = selectedDoc.workflowSteps;
                  const useSnapshot =
                    Array.isArray(snapshot) && snapshot.length > 0;
                  const totalSteps = useSnapshot
                    ? snapshot.length
                    : liveRcSteps.length;

                  const fallbackCurrent = getWfCurrentStep(selectedDoc.status);
                  const completedCount = useSnapshot
                    ? snapshot.filter((s) => s.statusType === "completed").length
                    : fallbackCurrent === -1
                      ? 0
                      : Math.min(fallbackCurrent - 1, totalSteps);
                  const snapshotPendingIdx = useSnapshot
                    ? typeof selectedDoc.currentStepIndex === "number" &&
                      selectedDoc.currentStepIndex >= 0
                      ? selectedDoc.currentStepIndex
                      : snapshot.findIndex(
                        (s) =>
                          s.statusType === "pending" ||
                          s.statusType === "active",
                      )
                    : -1;
                  const currentStepNum = useSnapshot
                    ? snapshotPendingIdx >= 0
                      ? Math.min(snapshotPendingIdx + 1, totalSteps)
                      : selectedDoc.status === "approved"
                        ? totalSteps
                        : -1
                    : fallbackCurrent;
                  const progressPct =
                    totalSteps === 0 || selectedDoc.status === "rejected"
                      ? 0
                      : selectedDoc.status === "approved"
                        ? 100
                        : Math.round((completedCount / totalSteps) * 100);

                  const stepPersons = useSnapshot
                    ? snapshot.map((s) => {
                      const multiNames =
                        s.approverUsers && s.approverUsers.length > 0
                          ? s.approverUsers
                            .map((u) => u?.name)
                            .filter((n): n is string => Boolean(n))
                            .join(" / ")
                          : "";
                      const isApi = s.stepType === "api";
                      return {
                        stepName: s.action,
                        fromDept: s.role,
                        toAction: s.action,
                        officer: isApi
                          ? "ລະບົບອັດຕະໂນມັດ"
                          : multiNames || s.name || "",
                        role: s.role,
                        comment: isApi
                          ? '"POST /api/v1/payment-notify"'
                          : s.comment ?? "",
                        isApiStep: isApi,
                        deadlineHours: 0,
                        _statusType: s.statusType,
                      };
                    })
                    : liveRcSteps.map((s) => {
                      const multiNames =
                        s.approverUsers && s.approverUsers.length > 0
                          ? s.approverUsers
                            .map((u) => u?.name)
                            .filter((n): n is string => Boolean(n))
                            .join(" / ")
                          : "";
                      return {
                        stepName: s.name,
                        fromDept: s.fromDept,
                        toAction: s.toAction,
                        officer:
                          s.type === "auto"
                            ? "ລະບົບອັດຕະໂນມັດ"
                            : multiNames || s.approver,
                        role: s.role,
                        comment:
                          s.type === "auto"
                            ? '"POST /api/v1/payment-notify"'
                            : "",
                        isApiStep: s.type === "auto",
                        deadlineHours: s.deadlineHours,
                        _statusType: undefined as string | undefined,
                      };
                    });
                  return (
                    <div className="absolute left-0 top-full mt-2 w-[500px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                      {/* Header */}
                      <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-r from-[#eef2ff] to-white dark:from-[#1e1b4b]/30 dark:to-[#1a1d2e]">
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#6d63eb] rounded-lg">
                            <GitBranchIcon className="w-4 h-4 text-white" />
                          </div>
                          <span className="font-bold text-sm text-[#1e293b] dark:text-white ">
                            {lang
                              ? "ຂັ້ນຕອນ Workflow — ການເຄື່ອນຍ້າຍ"
                              : "Mineral Movement Workflow"}
                          </span>
                          <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                            Live
                          </span>
                        </div>
                        <button
                          onClick={() => setWorkflowOpen(false)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] transition-colors"
                        >
                          <XIcon className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="overflow-y-auto max-h-[72vh] p-4 flex flex-col gap-4">
                        {/* Document selector */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide ">
                            {lang ? "ເລືອກຄຳຮ້ອງ" : "Select Request"}
                          </label>
                          <div className="relative">
                            <select
                              value={selectedWfCalcId}
                              onChange={(e) =>
                                setSelectedWfCalcId(e.target.value)
                              }
                              className="w-full appearance-none pl-3 pr-7 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs  focus:outline-none focus:border-[#4f46e5]"
                            >
                              {allTableData.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.id} — {r.mineral}
                                </option>
                              ))}
                            </select>
                            <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                          </div>
                        </div>

                        {/* Doc info card */}
                        <div className="bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                              <p className="font-bold text-[#1e293b] dark:text-white text-sm  line-clamp-1">
                                {selectedDoc.company}
                              </p>
                              <p className="text-[11px] text-[#64748b] mt-0.5 ">
                                {selectedDoc.mineral}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-[11px] font-bold shrink-0 ">
                              {selectedDoc.id}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden mb-1.5">
                            <div
                              className="h-full rounded-full bg-[#4f46e5] transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-[#64748b] ">
                              {lang ? "ຂັ້ນຕອນ" : "Step"}{" "}
                              {currentStepNum === -1
                                ? "—"
                                : currentStepNum}
                              /{totalSteps}
                            </span>
                            <span className="text-[11px] font-bold text-[#4f46e5]">
                              {progressPct}%
                            </span>
                          </div>
                          {selectedDoc.status === "rejected" && (
                            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#dc2626] ">
                              <span className="w-2 h-2 rounded-full bg-[#dc2626] shrink-0" />
                              <span>{lang ? "ຖືກປະຕິເສດ" : "Rejected"}</span>
                            </div>
                          )}
                        </div>

                        {/* Timeline */}
                        <div className="flex flex-col">
                          {stepPersons.map((p, idx) => {
                            const stepNum = idx + 1;
                            const snapPending =
                              p._statusType === "pending" ||
                              p._statusType === "active";
                            const isDone = useSnapshot
                              ? p._statusType === "completed"
                              : fallbackCurrent > stepNum ||
                              selectedDoc.status === "approved";
                            const isRejected = useSnapshot
                              ? selectedDoc.status === "rejected" && snapPending
                              : selectedDoc.status === "rejected" &&
                              fallbackCurrent === stepNum;
                            const isActive = useSnapshot
                              ? !isRejected && snapPending
                              : fallbackCurrent === stepNum &&
                              selectedDoc.status !== "rejected" &&
                              selectedDoc.status !== "approved";
                            const isPending = !isDone && !isActive && !isRejected;
                            const isLast = idx === stepPersons.length - 1;
                            return (
                              <div key={idx} className="flex gap-3">
                                <div className="flex flex-col items-center">
                                  <div
                                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 ${isRejected ? "border-[#dc2626] bg-[#fef2f2]" : isDone ? "border-[#059669] bg-[#dcfce7]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                  >
                                    {isRejected && (
                                      <XIcon className="w-4 h-4 text-[#dc2626]" />
                                    )}
                                    {!isRejected && isDone && (
                                      <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                                    )}
                                    {!isRejected && isActive && (
                                      <CircleDotIcon className="w-4 h-4 text-[#4f46e5]" />
                                    )}
                                    {!isRejected && isPending && (
                                      <CircleIcon className="w-4 h-4 text-[#cbd5e1]" />
                                    )}
                                  </div>
                                  {!isLast && (
                                    <div
                                      className={`w-0.5 flex-1 min-h-[24px] mt-1 ${isDone ? "bg-[#059669]/30" : isActive ? "bg-[#4f46e5]/30" : "bg-[#e2e8f0]"}`}
                                    />
                                  )}
                                </div>
                                <div
                                  className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isRejected ? "border-[#fecaca] bg-[#fef2f2]" : isDone ? "border-[#bbf7d0] bg-[#f0fdf4]" : isActive ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
                                >
                                  <p
                                    className={`text-[12px] font-bold mb-1  ${isRejected ? "text-[#dc2626]" : isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#1e293b] dark:text-white"}`}
                                  >
                                    {p.stepName}
                                  </p>
                                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                    <span className="text-[11px] text-[#64748b] ">
                                      {p.fromDept}
                                    </span>
                                    <ArrowRightIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                                    <span
                                      className={`text-[11px] font-semibold  ${isRejected ? "text-[#dc2626]" : isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                    >
                                      {p.toAction}
                                    </span>
                                  </div>
                                  {p.officer && (
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <div
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${isDone ? "bg-[#dcfce7]" : isActive ? "bg-[#eef2ff]" : "bg-[#f1f5f9]"}`}
                                      >
                                        <UserIcon
                                          className={`w-3 h-3 ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                        />
                                      </div>
                                      <span className="text-[11px] text-[#475569] ">
                                        {p.officer}
                                      </span>
                                      <span className="text-[10px] text-[#cbd5e1]">
                                        —
                                      </span>
                                      <span className="text-[10px] text-[#94a3b8] ">
                                        {p.role}
                                      </span>
                                    </div>
                                  )}
                                  {p.isApiStep && (
                                    <div className="flex items-center gap-1.5 mb-1.5">
                                      <span className="flex items-center gap-1 text-[10px] bg-[#eff6ff] text-[#3b82f6] px-2 py-0.5 rounded-full ">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] inline-block" />
                                        POST /api/v1/payment-notify
                                      </span>
                                    </div>
                                  )}
                                  {p.comment && !p.isApiStep && (
                                    <p className="text-[10px] text-[#64748b] italic mb-1.5 ">
                                      {p.comment}
                                    </p>
                                  )}
                                  <div className="flex items-center mt-1">
                                    {isRejected && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold ">
                                        {lang ? "ປະຕິເສດ" : "Rejected"}
                                      </span>
                                    )}
                                    {!isRejected && isDone && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#059669] text-[10px] font-bold ">
                                        {lang ? "ສຳເລັດ" : "Done"}
                                      </span>
                                    )}
                                    {isActive && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-bold ">
                                        {lang ? "ກຳລັງດໍາເນີນ" : "In Progress"}
                                      </span>
                                    )}
                                    {isPending && !isRejected && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#94a3b8] text-[10px] ">
                                        {lang ? "ລໍຖ້າ" : "Pending"}
                                      </span>
                                    )}
                                    <span className="ml-auto text-[10px] text-[#94a3b8] ">
                                      ຂັ້ນຕອນ {stepNum}/{totalSteps}
                                      {p.deadlineHours > 0 && (
                                        <span className="ml-1 text-[#cbd5e1]">
                                          · {p.deadlineHours}h
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Footer */}
                      <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#94a3b8] ">
                          <ClockIcon className="w-3.5 h-3.5" />
                          <span>
                            {lang ? "ອັບເດດ Real-time" : "Real-time updates"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            to="/quota-management"
                            onClick={() => setWorkflowOpen(false)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f0fdf4] hover:bg-[#dcfce7] border border-[#22c55e]/30 text-[#16a34a] text-[11px] font-semibold transition-colors "
                          >
                            <LayoutDashboardIcon className="w-3.5 h-3.5" />
                            {lang ? "ດູໂຄຕ້າ" : "View Quota"}
                          </Link>
                          <button
                            onClick={() => setWorkflowOpen(false)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[11px] font-semibold transition-colors "
                          >
                            {lang ? "ປິດ" : "Close"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* ── 3. ຕິດຕາມ & ມອບໝາຍ — staff workload quick-monitor ── */}
            <div className="relative">
              <button
                data-testid="btn-track-assign"
                onClick={() => {
                  setTrackOpen((v) => !v);
                  setAiOpen(false);
                  setWorkflowOpen(false);
                  setIssueOpen(false);
                }}
                className={`relative flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : filterAssignee ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#1e293b] dark:text-white"}`}
              >
                <ClipboardCheckIcon className="w-4 h-4" />
                <span>ຕິດຕາມ & ມອບໝາຍ</span>
                {/* Overdue badge — red dot with count if any staff has
                    overdue rows. Lets the admin see at a glance that
                    someone needs nudging without opening the dropdown. */}
                {totalOverdueStaff > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#dc2626] text-white text-[10px] font-bold flex items-center justify-center shadow-sm"
                    data-testid="badge-track-overdue"
                    title={`${totalOverdueStaff} staff have overdue items`}
                  >
                    {formatNumber(totalOverdueStaff)}
                  </span>
                )}
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trackOpen && (
                <div className="absolute right-0 top-full mt-2 w-[380px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-30 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClipboardCheckIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
                      <span className="font-semibold text-sm text-[#1e293b] dark:text-white truncate">
                        ພະນັກງານ & ວຽກຄ້າງ
                      </span>
                      <span className="text-[10px] text-[#94a3b8] tabular-nums shrink-0">
                        ({staffLoad.length})
                      </span>
                    </div>
                    <button
                      onClick={() => setTrackOpen(false)}
                      className="text-[#94a3b8] hover:text-[#64748b]"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                  {/* Clear-filter pill — surface when an assignee filter
                      is active so the user can drop it without hunting
                      through the table chrome. */}
                  {filterAssignee && (
                    <div className="px-4 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#fef3c7] dark:bg-[#3a2f0a] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#92400e] dark:text-[#fcd34d] font-medium truncate">
                        ກຳລັງກອງ:{" "}
                        {staffLoad.find((s) => s.userId === filterAssignee)
                          ?.name ?? filterAssignee}
                      </span>
                      <button
                        onClick={() => setFilterAssignee(null)}
                        className="text-[11px] font-semibold text-[#92400e] dark:text-[#fcd34d] hover:underline shrink-0"
                        data-testid="btn-clear-assignee-filter"
                      >
                        ລ້າງຕົວກອງ
                      </button>
                    </div>
                  )}
                  <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] max-h-[360px] overflow-y-auto">
                    {staffLoad.length === 0 && (
                      <div className="px-4 py-8 text-center">
                        <p className="text-xs text-[#94a3b8]">
                          ບໍ່ມີວຽກຄ້າງ
                        </p>
                      </div>
                    )}
                    {staffLoad.map((staff) => {
                      const isActive = filterAssignee === staff.userId;
                      const initials =
                        (staff.name || staff.email || "?")
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join("")
                          .toUpperCase() || "?";
                      return (
                        <button
                          key={staff.userId}
                          type="button"
                          onClick={() => {
                            setFilterAssignee(isActive ? null : staff.userId);
                            setTrackOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors ${isActive ? "bg-[#eef2ff] dark:bg-[#312e5f]" : "hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"}`}
                          data-testid={`row-staff-${staff.userId}`}
                        >
                          <div className="w-9 h-9 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center shrink-0 overflow-hidden">
                            {staff.profileImage ? (
                              <img
                                src={staff.profileImage}
                                alt={staff.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-[11px] font-bold text-[#4f46e5]">
                                {initials}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[#1e293b] dark:text-white truncate">
                              {staff.name}
                            </p>
                            <p className="text-[10px] text-[#94a3b8] truncate">
                              {staff.email || staff.userId}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className="min-w-[28px] h-6 px-2 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[10px] font-bold flex items-center justify-center"
                              title="ວຽກຄ້າງ"
                            >
                              {staff.pending}
                            </span>
                            {staff.overdue > 0 && (
                              <span
                                className="min-w-[28px] h-6 px-2 rounded-full bg-[#fee2e2] dark:bg-[#7f1d1d] text-[#dc2626] dark:text-[#fecaca] text-[10px] font-bold flex items-center justify-center"
                                title="ເກີນກຳນົດ"
                              >
                                ⚠ {staff.overdue}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* ── 6. ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍ (CTA) ── */}
            <Link to="/resource-calculation/create">
              <Button
                className="h-9 gap-2 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm  shadow-sm"
                data-testid="button-create-calculation"
              >
                <PlusIcon className="w-4 h-4" />
                <span>
                  ສ້າງຄຳຮ້ອງ
                  <span className="hidden sm:inline">
                    {" "}
                    ເຄື່ອນຍ້າຍແຮ່ທາດ
                  </span>
                </span>
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-3 sm:p-6">
        {/* Cross-module workflow stepper */}
        {/* <WorkflowStepper activeStep="royalty" /> */}

        {/* Sales pull banner — when mts_sales_to_calc_bridge is populated */}
        {salesBridgeData && !salesPullDismissed && (
          <div className="flex items-start gap-3 bg-[#eef2ff] dark:bg-[#1e2055]/40 border border-[#c7d2fe] dark:border-[#3730a3]/50 rounded-xl px-4 py-3">
            <ArrowRightIcon className="size-5 text-[#4f46e5] mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#4f46e5] ">
                {language === "lo"
                  ? "ດຶງຂໍ້ມູນຈາກ Sales Declaration"
                  : "Pull from Sales Declaration"}
              </p>
              <p className="text-xs text-[#4338ca]  mt-0.5">
                {language === "lo"
                  ? `ມີຂໍ້ມູນ Sales ${salesBridgeData.declarationId} — ${salesBridgeData.mineral} ${salesBridgeData.qty.toLocaleString()}T — ສາມາດໂຫຼດໃສ່ຄຳຮ້ອງເຄື່ອນຍ້າຍໃໝ່`
                  : `Sales ${salesBridgeData.declarationId} — ${salesBridgeData.mineralEn} ${salesBridgeData.qty.toLocaleString()}T — ready to load into a new movement request`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  try {
                    if (salesBridgeData) {
                      localStorage.setItem( // allowed: ephemeral cross-page bridge — cleared on read
                        "mts_calc_prefill",
                        JSON.stringify({
                          mineral: salesBridgeData.mineral,
                          mineralEn: salesBridgeData.mineralEn,
                          qty: salesBridgeData.qty,
                          pricePerTon: salesBridgeData.pricePerTon,
                          royalty: salesBridgeData.royalty,
                          taxValue: salesBridgeData.taxValue,
                          salesRef: salesBridgeData.declarationId,
                          concession: salesBridgeData.concession,
                        }),
                      );
                    }
                    localStorage.removeItem("mts_sales_to_calc_bridge"); // allowed: ephemeral cross-page bridge — cleared on read
                  } catch (err) {
                    console.error("Failed to sync sales calc ref", err);
                  }
                  setSalesBridgeData(null);
                  toast({
                    variant: "success",
                    title:
                      language === "lo"
                        ? "ດຶງຂໍ້ມູນ Sales ສຳເລັດ"
                        : "Sales data loaded",
                    description:
                      language === "lo"
                        ? "ກ່ອງຟອມໃໝ່ຈະໃຊ້ຂໍ້ມູນນີ້"
                        : "New calculation form is prefilled",
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold  transition-colors"
              >
                {language === "lo" ? "ສົ່ງເພື່ອສ້າງຄຳຮ້ອງ" : "Load Request"}
              </button>
              <button
                onClick={() => setSalesPullDismissed(true)}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#c7d2fe] text-[#4f46e5] transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 w-full">
          {dynamicWidgets.map((widget) => (
            <div
              key={widget.key}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 flex flex-col gap-2"
              data-testid={`widget-${widget.key}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[13px] text-[#475569] leading-tight">
                  {widget.label}
                </p>
                <div
                  className={`${widget.iconBg} flex items-center justify-center rounded-lg size-8 shrink-0`}
                >
                  <widget.icon className={`size-4 ${widget.iconColor}`} />
                </div>
              </div>
              <p
                className={`${widget.valueColor} text-3xl font-extrabold leading-none tabular-nums`}
              >
                {widget.value}
              </p>
            </div>
          ))}
        </div>

        {overdueItems.length > 0 && (
          <div className="flex flex-col items-start w-full">
            <div className="bg-[#fef2f2] border border-[#fee2e2] flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 rounded-xl w-full gap-3">
              <div className="flex gap-3 sm:gap-4 items-start sm:items-center">
                <div className="bg-[#fee2e2] flex items-center justify-center rounded-full size-10 sm:size-12 shrink-0">
                  <AlertTriangleIcon className="size-4 sm:size-5 text-[#dc2626]" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <p className="font-bold text-[#dc2626] text-sm sm:text-base leading-5">
                    ພົບລາຍການຄ້າງຊຳລະເກີນກຳນົດ
                  </p>
                  <p className="text-xs sm:text-sm text-[rgba(185,28,28,0.85)] leading-5">
                    ມີທັງໝົດ{" "}
                    <span className="font-bold">
                      {formatNumber(overdueItems.length)} ລາຍການ
                    </span>{" "}
                    ທີ່ຍັງບໍ່ທັນໄດ້ຮັບການຊຳລະຕາມກຳນົດທີ່ກຳນົດໄວ້.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
                <Button
                  variant="outline"
                  className="h-9 sm:h-10 gap-1.5 px-4 rounded-xl border-[#4f46e5]/40 bg-white dark:bg-[#1a1d2e] text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] text-xs sm:text-sm"
                  onClick={() => setShowOverdueDetails(!showOverdueDetails)}
                  data-testid="button-toggle-overdue"
                >
                  {showOverdueDetails ? (
                    <ChevronUpIcon className="size-4 sm:size-5" />
                  ) : (
                    <EyeIcon className="size-4 sm:size-5" />
                  )}
                  <span>
                    {showOverdueDetails ? "ປິດລາຍລະອຽດ" : "ເບິ່ງລາຍລະອຽດ"}
                  </span>
                </Button>
                <Button className="h-9 sm:h-10 gap-2 px-4 sm:px-6 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-[0px_4px_6px_-1px_rgba(220,38,38,0.25),0px_2px_4px_-2px_rgba(220,38,38,0.18)]">
                  <BellIcon className="size-4 text-white" />
                  <span className="font-bold text-xs sm:text-sm leading-5">
                    ສົ່ງການແຈ້ງເຕືອນທັງໝົດ
                  </span>
                </Button>
              </div>
            </div>

            {showOverdueDetails && (
              <div
                className="bg-white dark:bg-[#1a1d2e] border border-[#fee2e2] rounded-xl w-full overflow-hidden mt-3"
                data-testid="overdue-details-panel"
              >
                <div className="px-3 sm:px-6 py-4 border-b border-[#fee2e2] bg-[#fef2f2]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className=" font-bold text-[#dc2626] text-sm sm:text-base">
                      ລາຍການຄ້າງຊຳລະທັງໝົດ
                    </h3>
                    <p className=" text-xs text-[#64748b] mt-0.5">
                      {formatNumber(overdueItems.length)} ລາຍການ | ລວມຍອດຄ້າງຊຳລະ:{" "}
                      <span className="font-bold text-[#dc2626]">
                        $
                        {totalOverdueAmount.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="hidden sm:block w-full overflow-x-auto">
                  <table
                    className="w-full"
                    style={{ minWidth: "700px" }}
                    data-summary-ignore
                  >
                    <thead>
                      <tr className="border-b border-[#fee2e2] bg-[#fef2f2]/30">
                        <th className="px-4 py-3 text-left">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ລະຫັດ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-left">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ຊື່ບໍລິສັດ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-left">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ປະເພດແຮ່ທາດ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-center">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ອັດຕາ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ຍອດຄ້າງຊຳລະ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-center">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ວັນທີຄົບກຳນົດ
                          </span>
                        </th>
                        <th className="px-4 py-3 text-center">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ຄ້າງ (ມື້)
                          </span>
                        </th>
                        <th className="px-4 py-3 text-center">
                          <span className=" font-normal text-xs text-[#64748b]">
                            ສະຖານະ
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {overdueItems
                        .map((item, index) => (
                          <tr
                            key={item.id}
                            className="border-b border-[#fee2e2]/60 hover:bg-[#fef2f2]/30 transition-colors"
                            data-testid={`row-overdue-${item.id}`}
                          >
                            <td className="px-4 py-3">
                              <span className=" text-xs text-[#dc2626] font-medium">
                                {item.id}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <CompanyAvatar
                                  src={null}
                                  name={item.company}
                                  size={32}
                                />
                                <span className=" text-xs text-[#202020] line-clamp-2">
                                  {item.company}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className=" text-xs text-[#475569]">
                                {item.mineral}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <Badge className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626]  text-xs px-2 py-0.5 rounded-md">
                                {item.rate}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className=" text-sm text-[#dc2626] font-bold">
                                {formatNumber(item.amount)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className=" text-xs text-[#475569]">
                                {item.dueDate}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <Badge
                                className={`px-2 py-0.5 rounded-lg  text-xs font-bold ${item.daysOverdue > 30 ? "bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626]" : "bg-[#fff3e1] hover:bg-[#fff3e1] text-[#f59e0b]"}`}
                              >
                                {item.daysOverdue} ມື້
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <Badge className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626] px-2.5 py-0.5 rounded-lg  text-xs font-normal">
                                {item.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                <div className="sm:hidden flex flex-col divide-y divide-[#fee2e2]/60">
                  {overdueItems.map((item) => (
                    <div
                      key={item.id}
                      className="px-4 py-3 hover:bg-[#fef2f2]/30"
                      data-testid={`card-overdue-${item.id}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className=" text-xs text-[#dc2626] font-medium">
                              {item.id}
                            </span>
                            <Badge
                              className={`px-1.5 py-0 rounded text-[10px] font-bold ${item.daysOverdue > 30 ? "bg-[#fef2f2] hover:bg-[#fef2f2] text-[#dc2626]" : "bg-[#fff3e1] hover:bg-[#fff3e1] text-[#f59e0b]"}`}
                            >
                              {item.daysOverdue} ມື້
                            </Badge>
                          </div>
                          <p className=" text-xs text-[#202020] font-medium mt-1 truncate">
                            {item.company}
                          </p>
                          <p className=" text-[11px] text-[#64748b] mt-0.5">
                            {item.mineral}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className=" text-sm text-[#dc2626] font-bold">
                            {formatNumber(item.amount)}
                          </p>
                          <p className=" text-[10px] text-[#94a3b8] mt-0.5">
                            ຄົບກຳນົດ: {item.dueDate}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="px-3 sm:px-6 py-3 border-t border-[#fee2e2] bg-[#fef2f2]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className=" text-xs text-[#64748b]">
                    ສະແດງ {formatNumber(overdueItems.length)} ລາຍການ
                  </span>
                  <div className="flex items-center gap-2">
                    <span className=" text-sm text-[#64748b]">ລວມຍອດ:</span>
                    <span className=" text-lg text-[#dc2626] font-bold">
                      $
                      {totalOverdueAmount.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl w-full overflow-hidden">
          <div className="px-3 sm:px-6 py-3">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ລາຍການ"
                itemLabelEn="items"
                onCancel={() => bulkSel.clear()}
                onMarkRead={handleBulkMarkRead}
                onDownload={handleBulkDownload}
                onDelete={() => setShowBulkDeleteConfirm(true)}
                busyDelete={bulkDeleteBusy}
              />
            ) : (
              <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="relative flex-1 min-w-[160px] max-w-full sm:max-w-[260px]">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-[18px] text-[#94a3b8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isLo ? "ຄົ້ນຫາ" : "Search"}
                    className="w-full bg-white dark:bg-[#1a1d2e] rounded-lg pl-9 pr-3 py-2 h-10  text-sm text-[#202020] leading-[1.43] placeholder:text-[#94a3b8] outline-none border border-[#e2e8f0] dark:border-[#2d3348] focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all"
                    data-testid="input-search-company"
                  />
                </div>

                {/* ── Filter button ──
                    Wraps the 3 dropdowns (status / mineral / date)
                    behind a collapsible panel, matching the company-
                    management pattern. Count badge surfaces when any
                    filter is active. */}
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`inline-flex items-center gap-1 h-10 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                    activeFilterCount > 0 || showFilters
                      ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                  }`}
                  data-testid="btn-filters"
                  title={isLo ? "ຕົວກອງ" : "Filters"}
                >
                  <FilterIcon className="size-3.5 shrink-0" />
                  <span className="text-xs hidden sm:inline whitespace-nowrap">
                    {isLo ? "ຕົວກອງ" : "Filters"}
                  </span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                      {activeFilterCount}
                    </span>
                  )}
                  <ChevronDownIcon
                    className={`size-3 transition-transform duration-200 ${
                      showFilters ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Assignee filter chip — only when an assignee is
                  selected from the track-and-assign dropdown. Visible
                  in the toolbar even when the dropdown is closed so
                  the user always knows the table is narrowed. */}
                {filterAssignee && (
                  <div
                    className="h-9 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] border border-[#c7d2fe] dark:border-[#3730a3] text-[#4f46e5] text-xs font-semibold"
                    data-testid="chip-active-assignee"
                  >
                    <UserIcon className="size-3.5" />
                    <span className="truncate max-w-[160px]">
                      {staffLoad.find((s) => s.userId === filterAssignee)?.name ||
                        filterAssignee}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFilterAssignee(null)}
                      className="hover:bg-[#c7d2fe] dark:hover:bg-[#3730a3] rounded p-0.5"
                      aria-label={isLo ? "ລ້າງຕົວກອງ" : "Clear assignee"}
                      data-testid="btn-clear-assignee-chip"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  </div>
                )}

                <div className="hidden sm:block flex-1" />

                {/* Column-settings popover — same pattern used on
                 /quota-management's annual-quota tab. */}
                <div className="relative" ref={colSetRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                    onClick={() => setShowColSet((p) => !p)}
                    data-testid="button-column-settings"
                  >
                    <SlidersHorizontalIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                    </span>
                  </Button>
                  {showColSet && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                      <div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                          {isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                        </p>
                        <p className="text-[11px] text-[#94a3b8] mt-0.5">
                          {isLo
                            ? "ເປີດ/ປິດຖັນທີ່ຕ້ອງການ"
                            : "Toggle column visibility"}
                        </p>
                      </div>
                      <div className="py-1 max-h-72 overflow-y-auto">
                        {([
                          ["contractNumber", "ເລກທີ່ຫນັງສືແຈ້ງຈຳໜ່າຍ"],
                          ["contractDate", "ລົງວັນທີ"],
                          ["createdAt", "ວັນເວລາທີ່ສ້າງ"],
                          ["mineral", "ປະເພດແຮ່ທາດ"],
                          ["quantity", "ປະລິມານ"],
                          ["rate", "ອັດຕາ"],
                          ["status", "ສະຖານະ"],
                          ["lastUpdated", "ອັບເດດຫຼ້າສຸດ"],
                        ] as const).map(([key, label]) => (
                          <button
                            key={key}
                            onClick={() =>
                              setColVis2((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                            className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                          >
                            <span className="text-sm text-[#1e293b] dark:text-white">
                              {label}
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center ${colVis2[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db] dark:border-[#4b5563]"}`}
                            >
                              {colVis2[key] && (
                                <span className="text-white text-[10px] font-bold">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  variant="outline"
                  className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                  data-testid="button-download-csv"
                  onClick={async () => {
                    const exportRows = filteredTableData.map((row, idx) => {
                      const certParts: string[] = [];
                      if (row.contractNumber) certParts.push(`SAL: ${row.contractNumber}`);
                      if (row.letterDocNumber) certParts.push(`CAL: ${row.letterDocNumber}`);
                      if (row.taxrisTrackingNumber) certParts.push(`TRX: ${row.taxrisTrackingNumber}`);
                      if (row.certDocNumber) certParts.push(`OBL: ${formatCertRef(row.certDocNumber)}`);
                      return ({
                        ລຳດັບ: idx + 1,
                        ລະຫັດຄຳຮ້ອງ: row.id,
                        ໃບຢັ້ງຢືນ: certParts.join(" | "),
                        ຊື່ບໍລິສັດ: row.company,
                        TIN: row.companyTin,
                        ປະເພດແຮ່ທາດ: row.mineral,
                        ປະລິມານ: row.quantity,
                        "ອັດຕາ (%)": row.rate ? `${row.rate}%` : "",
                        "ຄ່າຊັບພະຍາກອນ ($)": row.totalFee || "",
                        ສະຖານະ: row.statusLabel,
                        "ອັບເດດຫຼ້າສຸດ": formatLastUpdated(row.createdAt),
                        ແຂວງ: row.province,
                      });
                    });
                    const colWidths = [8, 10, 16, 40, 16, 25, 18, 10, 18, 16, 22, 18];
                    const { default: ExcelJS } = await import("exceljs");
                    const workbook = new ExcelJS.Workbook();
                    const ws = workbook.addWorksheet("ຕິດຕາມການເຄື່ອນຍ້າຍ");
                    const headers = Object.keys(exportRows[0] || {});
                    ws.columns = headers.map((h, i) => ({ header: h, key: h, width: colWidths[i] || 15 }));
                    ws.addRows(exportRows);
                    const buffer = await workbook.xlsx.writeBuffer();
                    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `MTS_ຕິດຕາມການເຄື່ອນຍ້າຍ_${new Date().toISOString().slice(0, 10)}.xlsx`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <DownloadIcon className="size-4" />
                  <span className="">ດາວໂຫຼດ</span>
                </Button>
              </div>
              {/* ── Inline filter panel (sibling of the toolbar row) ──
                  grid-rows 0fr↔1fr animation. Holds the 3 dropdowns
                  (status/mineral/year) + a Clear-all link. */}
              <div
                className={`grid transition-all duration-300 ease-out ${
                  showFilters
                    ? "grid-rows-[1fr] opacity-100 mt-3"
                    : "grid-rows-[0fr] opacity-0 mt-0"
                }`}
                aria-hidden={!showFilters}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="min-w-[150px]">
                      <SearchableDropdown
                        options={[
                          { value: "", label: isLo ? "ທຸກສະຖານະ" : "All status" },
                          { value: "draft", label: "ຮ່າງ" },
                          { value: "awaiting_calculation", label: "ລໍຖ້າຄິດໄລ່" },
                          { value: "pending", label: "ລໍຖ້າອະນຸມັດ" },
                          { value: "pending_director", label: "ລໍຖ້າ ຫົວໜ້າກົມ" },
                          { value: "pending_payment", label: "ລໍຖ້າຈ່າຍ TaxRIS" },
                          {
                            value: "pending_commitment_approval",
                            label: "ລໍຖ້າອອກໃບມອບພັນທະ",
                          },
                          {
                            value: "pending_permit",
                            label: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍ",
                          },
                          { value: "approved", label: "ອະນຸມັດແລ້ວ" },
                          { value: "rejected", label: "ປະຕິເສດ" },
                          { value: "cancelled", label: "ຍົກເລີກ" },
                        ]}
                        value={filterStatus}
                        onChange={setFilterStatus}
                        data-testid="select-filter-status"
                      />
                    </div>
                    <div className="min-w-[170px]">
                      <SearchableDropdown
                        options={[
                          {
                            value: "",
                            label: isLo
                              ? "ທຸກປະເພດແຮ່ທາດ"
                              : "All minerals",
                          },
                          ...uniqueMinerals.map((m) => ({ value: m, label: m })),
                        ]}
                        value={filterMineral}
                        onChange={setFilterMineral}
                        data-testid="select-filter-mineral"
                      />
                    </div>
                    {/* ── DateRangeFilter (filter panel slot 3) ──
                        Lives inside the collapsible panel next to the
                        mineral dropdown so the filter row stays one
                        coherent group. The trigger reads ວັນທີ while
                        idle (preset = all_time), and clicking opens
                        the preset grid + custom calendar overlay
                        (same component /?module=overview uses). */}
                    <DateRangeFilter
                      value={dateRange}
                      onChange={setDateRange}
                      lo={isLo}
                      size="md"
                      idleLabel={{ lo: "ວັນທີ", en: "Date" }}
                      data-testid="filter-date-range"
                    />
                    {activeFilterCount > 0 && (
                      <button
                        onClick={() => {
                          setFilterMineral("");
                          setDateRange(computePreset("all_time"));
                          setFilterStatus("");
                        }}
                        className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                        data-testid="button-clear-filters"
                      >
                        {isLo ? "ລ້າງທັງໝົດ" : "Clear all"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              </div>
            )}

            {/* The collapsible filter panel was removed — the three
               filters (status, mineral, date) are now inline next to
               the search input. */}
          </div>

          <div className="hidden sm:block relative">
            <div className="w-full overflow-x-auto scroll-fade-right">
            <table
              className="w-full min-w-[1100px]"
              data-summary-ignore
            >
              <thead>
                {/* divide-x adds 1px vertical column dividers across the
                    header. whitespace-nowrap stops the multi-syllable
                    Lao labels from wrapping. The trailing Action <th>
                    is split out below so it can be sticky right. */}
                <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] whitespace-nowrap">
                  <th className="px-3 py-3 text-left w-[44px] sticky left-0 z-[2] bg-[#f8fafc] dark:bg-[#0f111a]">
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(c) =>
                        c
                          ? bulkSel.selectMany(visibleIds)
                          : bulkSel.deselectMany(visibleIds)
                      }
                      ariaLabel="ເລືອກທຸກລາຍການທີ່ສະແດງ"
                      stopRowPropagation={false}
                    />
                  </th>
                  <th className="px-4 py-3 text-left w-10 sticky left-[44px] z-[2] bg-[#f8fafc] dark:bg-[#0f111a]">
                    <span className="font-normal text-xs text-[#64748b]">
                      ລຳດັບ
                    </span>
                  </th>
                  <th className="px-4 py-3 text-left sticky left-[84px] z-[2] bg-[#f8fafc] dark:bg-[#0f111a] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                    <span className="font-normal text-xs text-[#64748b]">
                      ລະຫັດຄຳຮ້ອງ
                    </span>
                  </th>
                  {colVis2.contractNumber && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ເລກທີ່ຫນັງສືແຈ້ງຈຳໜ່າຍ
                      </span>
                    </th>
                  )}
                  {colVis2.contractDate && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ວັນທີ
                      </span>
                    </th>
                  )}
                  <th className="px-4 py-3 text-left w-[200px]">
                    <span className="font-normal text-xs text-[#64748b]">
                      ໃບຢັ້ງຢືນ
                    </span>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <span className="font-normal text-xs text-[#64748b]">
                      ຊື່ບໍລິສັດ
                    </span>
                  </th>
                  {colVis2.mineral && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ປະເພດແຮ່ທາດ
                      </span>
                    </th>
                  )}
                  {colVis2.quantity && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ປະລິມານ
                      </span>
                    </th>
                  )}
                  {colVis2.rate && (
                    <th className="px-4 py-3 text-center">
                      <span className="font-normal text-xs text-[#64748b]">
                        ອັດຕາ
                      </span>
                    </th>
                  )}
                  <th className="px-4 py-3 text-right">
                    <span className="font-normal text-xs text-[#64748b]">
                      ຄ່າຊັບພະຍາກອນ
                    </span>
                  </th>
                  {colVis2.status && (
                    <th className="px-4 py-3 text-center">
                      <span className="font-normal text-xs text-[#64748b]">
                        ສະຖານະ
                      </span>
                    </th>
                  )}
                  {colVis2.createdAt && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ວັນເວລາທີ່ສ້າງ
                      </span>
                    </th>
                  )}
                  {colVis2.lastUpdated && (
                    <th className="px-4 py-3 text-left">
                      <span className="font-normal text-xs text-[#64748b]">
                        ອັບເດດຫຼ້າສຸດ
                      </span>
                    </th>
                  )}
                  {/* Sticky-right Action column — header carries an inset
                      1px shadow on the left to mirror divide-x while
                      still being pinned. */}
                  <th className="sticky right-0 z-[2] px-4 py-3 text-center w-20 bg-[#f8fafc] dark:bg-[#0f111a] shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                    <span className="font-normal text-xs text-[#64748b]">
                      ຈັດການ
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedData
                  .map((row, index) => {
                    const isUnread = !calcReadStatus.isRead(row.id);
                    const isRowSelected = bulkSel.isSelected(row.id);
                    return (
                      <tr
                        key={row.id}
                        className={`border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap transition-colors cursor-pointer ${isRowSelected
                            ? "bg-[#eef2ff]/60 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                            : isUnread
                              ? "bg-[#fffbeb] hover:bg-[#fef3c7]"
                              : "bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                          }`}
                        data-testid={`row-calc-${index}`}
                        onClick={() => {
                          if (isUnread) calcReadStatus.markRead(row.id);
                          navigate(
                            `/resource-calculation/${row.id.replace("#", "")}`,
                          );
                        }}
                      >
                        <td className="px-3 py-3 align-middle sticky left-0 z-[1] bg-inherit">
                          <BulkCheckbox
                            checked={isRowSelected}
                            onChange={() => bulkSel.toggle(row.id)}
                            ariaLabel="ເລືອກລາຍການນີ້"
                          />
                        </td>
                        <td className="px-4 py-3 text-[#94a3b8] text-xs sticky left-[44px] z-[1] bg-inherit">
                          <div className="flex items-center gap-2">
                            {isUnread && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                                NEW
                              </span>
                            )}
                            <span>{startIndex + index + 1}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 sticky left-[84px] z-[1] bg-inherit shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)]">
                          <span className=" text-sm text-[#4f46e5] leading-[1.43]">
                            {row.id}
                          </span>
                        </td>
                        {colVis2.contractNumber && (
                          <td className="px-4 py-3">
                            <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-mono">
                              {row.contractNumber || "—"}
                            </span>
                          </td>
                        )}
                        {colVis2.contractDate && (
                          <td className="px-4 py-3">
                            <span className=" text-xs text-[#475569] dark:text-[#94a3b8]">
                              {row.contractDate || "—"}
                            </span>
                          </td>
                        )}
                        <td className="px-4 py-3">
                          {(() => {
                            const issuedNumbers: { label: string; value: string }[] = [];
                            if (row.contractNumber) {
                              issuedNumbers.push({ label: "SAL", value: row.contractNumber });
                            }
                            if (row.letterDocNumber) {
                              issuedNumbers.push({ label: "CAL", value: row.letterDocNumber });
                            }
                            if (row.taxrisTrackingNumber) {
                              issuedNumbers.push({ label: "TRX", value: row.taxrisTrackingNumber });
                            }
                            if (row.certDocNumber) {
                              issuedNumbers.push({ label: "OBL", value: formatCertRef(row.certDocNumber) });
                            }
                            if (issuedNumbers.length === 0) {
                              return (
                                <span className="text-xs text-[#94a3b8]">—</span>
                              );
                            }
                            return (
                              <div className="flex flex-col gap-0.5 items-start">
                                {issuedNumbers.map((doc) => (
                                  <span
                                    key={doc.label}
                                    data-testid={`text-cert-${doc.label.toLowerCase()}-${index}`}
                                    className="inline-flex items-center gap-1 text-[10px] text-[#475569] whitespace-nowrap"
                                    title={`${doc.label}: ${doc.value}`}
                                  >
                                    <span className="text-[9px] font-semibold text-[#4f46e5] bg-[#eef2ff] px-1 rounded-sm">
                                      {doc.label}
                                    </span>
                                    <span className="font-mono">{doc.value}</span>
                                  </span>
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 max-w-[260px]">
                          <div className="flex items-center gap-2">
                            <CompanyAvatar
                              src={null}
                              name={row.company}
                              size={32}
                              className="flex-shrink-0"
                            />
                            {/* min-w-0 + truncate on each child line lets
                                the cell honor the row-wide whitespace-
                                nowrap rule while still keeping the
                                avatar + name + TIN stack tidy when the
                                company name overflows. */}
                            <div className="min-w-0 flex flex-col">
                              <span
                                className="text-xs text-[#202020] truncate"
                                title={row.company}
                              >
                                {row.company}
                              </span>
                              {row.companyTin && (
                                <span className="text-[10px] text-[#94a3b8] font-mono truncate mt-0.5">
                                  TIN: {row.companyTin}
                                </span>
                              )}
                              {row.submittedByName && (
                                <span className="flex items-center gap-1 text-[10px] text-[#64748b] mt-0.5 truncate">
                                  <UserIcon className="size-2.5 shrink-0" />
                                  {row.submittedByName}
                                  {row.createdAt ? ` · ${formatLaoDate(row.createdAt)}` : ""}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        {colVis2.mineral && (
                          <td className="px-4 py-3">
                            {(() => {
                              // Mineral chip — splits a "+N" suffix off
                              // (multi-mineral row indicator) so the dot
                              // colour stays tied to the primary mineral.
                              const raw = String(row.mineral || "").trim();
                              const m = raw.match(/^(.*?)\s*(\+\d+)\s*$/);
                              const primary = (m ? m[1] : raw).trim();
                              const extra = m ? m[2] : "";
                              return (
                                <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:border-[#2d3348]">
                                  <span
                                    className={`size-1.5 rounded-full shrink-0 ${mineralDotColor(primary)}`}
                                  />
                                  <span className="text-xs text-[#202020] dark:text-[#e2e8f0]">
                                    {primary || "—"}
                                  </span>
                                  {extra && (
                                    <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] ml-0.5">
                                      {extra}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        )}
                        {colVis2.quantity && (
                          <td className="px-4 py-3">
                            <span className=" text-xs text-[#475569]">
                              {formatNumber(row.quantity)}
                            </span>
                          </td>
                        )}
                        {colVis2.rate && (
                          <td className="px-4 py-3 text-center">
                            {row.rate ? (
                              <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]  text-xs px-2 py-0.5 rounded-md">
                                {row.rate}%
                              </Badge>
                            ) : (
                              <span className=" text-xs text-[#94a3b8]">—</span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right">
                          {row.totalFee ? (
                            <span className=" text-xs font-semibold text-[#059669]">
                              $
                              {row.totalFee.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          ) : (
                            <span className=" text-xs text-[#94a3b8]">—</span>
                          )}
                        </td>
                        {colVis2.status && (
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-center gap-0.5">
                              <Badge
                                className={`px-2 py-0.5 rounded-lg font-normal text-xs whitespace-nowrap ${STATUS_CFG[row.status]?.cls || "bg-[#f1f5f9] text-[#64748b]"}`}
                              >
                                {row.statusLabel || STATUS_CFG[row.status]?.lo}
                              </Badge>
                              {(() => {
                                const progress = getRowStepProgress(row);
                                return progress ? (
                                  <span className="text-[10px] text-[#94a3b8] ">
                                    ຂັ້ນ {progress.current}/{progress.total}
                                  </span>
                                ) : null;
                              })()}
                            </div>
                          </td>
                        )}
                        {colVis2.createdAt && (
                          <td className="px-4 py-3">
                            <span className=" text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                              {(() => {
                                if (!row.createdAt) return "—";
                                const d = new Date(row.createdAt);
                                if (isNaN(d.getTime())) return row.createdAt;
                                return d.toLocaleString("en-GB", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });
                              })()}
                            </span>
                          </td>
                        )}
                        {colVis2.lastUpdated && (
                          <td className="px-4 py-3">
                            <span className="text-xs text-[#475569] dark:text-[#94a3b8] whitespace-nowrap">
                              {/* No dedicated updatedAt yet — fall back to
                               createdAt. Workflow steps don't aggregate
                               into a single "last touched" time on the
                               row, so this stays as the closest proxy. */}
                              {formatLastUpdated(row.createdAt)}
                            </span>
                          </td>
                        )}
                        <td
                          className="sticky right-0 z-[1] px-4 py-3 bg-inherit shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-center items-center gap-1.5 relative">
                            <button
                              data-testid={`button-row-menu-${index}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (openMenuRowId === row.id) {
                                  setOpenMenuRowId(null);
                                  setMenuAnchor(null);
                                  return;
                                }
                                const r = (e.currentTarget as HTMLElement)
                                  .getBoundingClientRect();
                                setMenuAnchor({
                                  top: r.bottom + 4,
                                  right: window.innerWidth - r.right,
                                });
                                setOpenMenuRowId(row.id);
                              }}
                              className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                            >
                              <MoreVerticalIcon className="w-4 h-4" />
                            </button>
                            {openMenuRowId === row.id &&
                              menuAnchor &&
                              createPortal(
                                <div
                                  style={{
                                    position: "fixed",
                                    top: menuAnchor.top,
                                    right: menuAnchor.right,
                                    zIndex: 1100,
                                  }}
                                  className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg overflow-hidden min-w-[130px]"
                                  onClick={(e) => e.stopPropagation()}
                                  onMouseDown={(e) => e.stopPropagation()}
                                >
                                  {row.isSaved && row.status === "draft" && (
                                    <button
                                      data-testid={`button-edit-calc-${index}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuRowId(null);
                                        navigate(
                                          `/resource-calculation/create?edit=${encodeURIComponent(row.id)}`,
                                        );
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#1e293b] dark:text-white hover:bg-[#f1f5f9] dark:hover:bg-[#232640] "
                                    >
                                      <PencilIcon className="w-3.5 h-3.5 text-[#64748b]" />
                                      ແກ້ໄຂ
                                    </button>
                                  )}
                                  {hasDocument(row.status) && (
                                    <button
                                      data-testid={`button-view-document-${index}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuRowId(null);
                                        window.open(
                                          `/resource-calculation/${row.id.replace("#", "")}/document`,
                                          "_blank",
                                        );
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#059669] hover:bg-[#f0fdf4] dark:hover:bg-[#064e3b]/20 "
                                    >
                                      <FileTextIcon className="w-3.5 h-3.5" />
                                      ເບິ່ງເອກະສານ
                                    </button>
                                  )}
                                  {canDeleteRow(row) && (
                                    <button
                                      data-testid={`button-delete-calc-${index}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuRowId(null);
                                        setMenuAnchor(null);
                                        setDeleteTarget({
                                          id: row.id,
                                          company: row.company,
                                        });
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-[#450a0a]/20 "
                                    >
                                      <Trash2Icon className="w-3.5 h-3.5" />
                                      ລຶບ
                                    </button>
                                  )}
                                </div>,
                                document.body,
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-white dark:from-[#1a1d2e] to-transparent"
            />
          </div>

          <div className="sm:hidden flex flex-col divide-y divide-[#e2e8f0]">
            {paginatedData.map((row, index) => (
              <div
                key={index}
                className="px-3 py-3 hover:bg-[#f8faff] transition-colors"
                data-testid={`card-calc-mobile-${index}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className=" text-xs text-[#4f46e5] font-medium">
                        {row.id}
                      </span>
                      <Badge
                        className={`px-2 py-0.5 rounded-md  font-normal text-[10px] whitespace-nowrap ${STATUS_CFG[row.status]?.cls || "bg-[#f1f5f9] text-[#64748b]"}`}
                      >
                        {row.statusLabel || STATUS_CFG[row.status]?.lo}
                      </Badge>
                      {row.rate ? (
                        <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5]  text-[10px] px-1.5 py-0 rounded">
                          {row.rate}%
                        </Badge>
                      ) : null}
                    </div>
                    <p className=" text-xs text-[#202020] font-medium mt-1 line-clamp-2">
                      {row.company}
                    </p>
                    {row.companyTin && (
                      <p className=" text-[10px] text-[#94a3b8] mt-0.5">
                        TIN: {row.companyTin}
                      </p>
                    )}
                    {row.submittedByName && (
                      <p className="flex items-center gap-1 text-[10px] text-[#64748b] mt-0.5 ">
                        <UserIcon className="size-2.5 shrink-0" />
                        {row.submittedByName}
                        {row.createdAt ? ` · ${formatLaoDate(row.createdAt)}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {row.totalFee ? (
                      <p className=" text-sm text-[#059669] font-bold">
                        $
                        {row.totalFee.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    ) : (
                      <p className=" text-xs text-[#94a3b8]">—</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#64748b]  mb-2">
                  <span>{row.mineral}</span>
                  <span className="text-[#d1d5db]">|</span>
                  <span>{formatNumber(row.quantity)}</span>
                  <span className="text-[#d1d5db]">|</span>
                  <span>{formatLastUpdated(row.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/resource-calculation/${row.id.replace("#", "")}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1 px-2.5 rounded-lg border-[#deddff] text-[#4f46e5] text-xs"
                      data-testid={`button-view-detail-m-${index}`}
                    >
                      <EyeIcon className="size-3.5" />
                      ເບິ່ງ
                    </Button>
                  </Link>

                  {row.isSaved && row.status === "draft" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg border-[#deddff] text-[#f59e0b]"
                        onClick={() =>
                          navigate(
                            `/resource-calculation/create?edit=${encodeURIComponent(row.id)}`,
                          )
                        }
                        data-testid={`button-edit-m-${index}`}
                      >
                        <PencilIcon className="size-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg border-[#fecaca] text-[#dc2626]"
                        onClick={() =>
                          setDeleteTarget({ id: row.id, company: row.company })
                        }
                        data-testid={`button-delete-m-${index}`}
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            className="px-3 sm:px-6 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3"
            data-testid="pagination-footer"
          >
            <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
              <div className="hidden sm:block">
                <SearchableDropdown
                  options={[
                    { value: "10", label: "10 ລາຍການ" },
                    { value: "30", label: "30 ລາຍການ" },
                    { value: "50", label: "50 ລາຍການ" },
                    { value: "0", label: "ທັງໝົດ" },
                  ]}
                  value={String(pageSize)}
                  onChange={(val) => {
                    setPageSize(Number(val));
                    setCurrentPage(1);
                  }}
                  data-testid="select-page-size"
                />
              </div>
              <span className=" text-xs sm:text-sm text-[#64748b] whitespace-nowrap">
                ສະແດງ{" "}
                {formatNumber(totalItems === 0 ? 0 : isShowAll ? 1 : startIndex + 1)} -{" "}
                {formatNumber(isShowAll
                  ? totalItems
                  : Math.min(startIndex + pageSize, totalItems))}{" "}
                ຈາກ {formatNumber(totalItems)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                data-testid="button-page-prev"
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              {getPageNumbers().map((page, i) =>
                page === "..." ? (
                  <span
                    key={`dots-${i}`}
                    className="w-7 h-8 sm:w-9 sm:h-9 flex items-center justify-center  text-xs sm:text-sm text-[#64748b]"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page as number)}
                    className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg  text-xs sm:text-sm transition-colors ${safeCurrentPage === page
                        ? "bg-[#4f46e5] text-white"
                        : "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      }`}
                    data-testid={`button-page-${page}`}
                  >
                    {page}
                  </button>
                ),
              )}
              <button
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safeCurrentPage >= totalPages}
                className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                data-testid="button-page-next"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>


      {deleteTarget && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
          onClick={() => setDeleteTarget(null)}
          data-testid="dialog-delete-calc-overlay"
        >
          <div
            className="bg-white dark:bg-[#1e2030] rounded-2xl w-full max-w-md mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
            data-testid="dialog-delete-calc"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-[#fef2f2] flex items-center justify-center">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <h3 className=" font-semibold text-lg text-[#202020] dark:text-white">
                ລຶບຄຳຮ້ອງເຄື່ອນຍ້າຍ
              </h3>
            </div>
            <p className=" text-sm text-[#64748b] dark:text-[#94a3b8] mb-1">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບລາຍການນີ້?
            </p>
            <p className=" text-sm text-[#202020] dark:text-white mb-6">
              <span className="font-medium">{deleteTarget.id}</span> —{" "}
              {deleteTarget.company}
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] "
                onClick={() => setDeleteTarget(null)}
                data-testid="button-cancel-delete-calc"
              >
                ຍົກເລີກ
              </Button>
              <Button
                className="h-10 px-5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white "
                onClick={async () => {
                  const ok = await deleteCalculation(deleteTarget.id);
                  if (ok) {
                    toast({
                      variant: "success",
                      title: "ລຶບສຳເລັດ",
                      description: `ລາຍການ ${deleteTarget.id} ຖືກລຶບແລ້ວ`,
                    });
                    qClient.invalidateQueries({
                      queryKey: ["/api/calculations"],
                    });
                  } else {
                    toast({
                      title: "ເກີດຂໍ້ຜິດພາດ",
                      description: "ບໍ່ພົບລາຍການທີ່ຕ້ອງການລຶບ",
                      variant: "destructive",
                    });
                  }
                  setDeleteTarget(null);
                }}
                data-testid="button-confirm-delete-calc"
              >
                ລຶບ
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm — used by the BulkActionBar Delete button. */}
      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#1e2235] w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="size-10 shrink-0 rounded-full bg-[#fef2f2] flex items-center justify-center">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold text-[#1e293b] dark:text-white text-base">
                  ຢືນຢັນການລຶບ
                </h2>
                <p className="text-sm text-[#64748b] mt-1">
                  ກຳລັງຈະລຶບ {formatNumber(bulkSel.count)} ລາຍການ. ການລຶບນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
                disabled={bulkDeleteBusy}
                className="h-9 px-4 rounded-lg"
              >
                ຍົກເລີກ
              </Button>
              <Button
                onClick={() => void handleBulkDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white gap-1.5"
              >
                <Trash2Icon className="size-4" />
                <span>
                  {bulkDeleteBusy
                    ? "ກຳລັງລຶບ..."
                    : `ລຶບ ${formatNumber(bulkSel.count)} ລາຍການ`}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
