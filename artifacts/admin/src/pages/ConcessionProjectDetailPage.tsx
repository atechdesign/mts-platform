import { useState, useMemo } from "react";
import { useRoute, useLocation } from "wouter";
import {
  MapContainer,
  TileLayer,
  Polygon as LeafletPolygon,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useTabParam } from "@/hooks/useTabParam";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { formatLaoDate } from "@/lib/datetime";
import { formatNumber } from "@/lib/utils";
import { useBcelRate } from "@/hooks/useBcelRate";
import {
  fmtLAKFull,
  fmtLAKShort,
  fmtUSDFull,
  usdToLak,
} from "@/lib/currencyFormat";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import {
  NoticeFormModal,
  type NoticeFormState,
} from "@/components/NoticeFormModal";
import type { BillingNoticeDraftPayload } from "@/lib/billingNoticeStore";
import {
  formatOfficialDocumentNumber,
  extractDocumentSequence,
} from "@/lib/documentNumber";
import {
  ArrowLeftIcon,
  FileTextIcon,
  FileSignatureIcon,
  LayoutDashboardIcon,
  ActivityIcon,
  MapIcon,
  MapPinIcon,
  PackageIcon,
  TruckIcon,
  GaugeIcon,
  CoinsIcon,
  ShieldAlertIcon,
  CameraIcon,
  ScaleIcon,
  ExternalLinkIcon,
  WalletIcon,
  DollarSignIcon,
  UploadIcon,
  CheckCircle2Icon,
  InfoIcon,
  ClockIcon,
  EyeIcon,
  DownloadIcon,
  BuildingIcon,
  AlertTriangleIcon,
  CalendarIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  PlusIcon,
} from "lucide-react";

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  home: { lo: "ໜ້າຫຼັກ", en: "Home" },
  group: { lo: "ໂຄງການສຳປະທານ", en: "Concession Projects" },
  breadDetail: {
    lo: "ລາຍລະອຽດໂຄງການສຳປະທານ",
    en: "Concession Project Details",
  },
  notFound: {
    lo: "ບໍ່ພົບໂຄງການ",
    en: "Project not found",
  },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading..." },
  back: { lo: "ກັບຄືນ", en: "Back" },
  // Toolbar actions
  btnEdit: { lo: "ແກ້ໄຂຂໍ້ມູນໂຄງການ", en: "Edit Project" },
  btnDelete: { lo: "ລຶບໂຄງການ", en: "Delete Project" },
  confirmDeleteTitle: {
    lo: "ຢືນຢັນການລຶບໂຄງການ",
    en: "Confirm delete project",
  },
  confirmDeleteQ: {
    lo: "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບໂຄງການນີ້",
    en: "Are you sure you want to delete this project",
  },
  confirmDeleteIrreversible: {
    lo: "ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້ — ຂໍ້ມູນທີ່ກ່ຽວຂ້ອງທັງໝົດຈະຖືກລຶບ",
    en: "This action cannot be undone — all related records will be removed",
  },
  confirmCancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  confirmDeleteAction: { lo: "ລຶບໂຄງການ", en: "Delete project" },
  deletingMsg: { lo: "ກຳລັງລຶບ...", en: "Deleting..." },
  deletedOk: { lo: "ລຶບໂຄງການສຳເລັດ", en: "Project deleted" },
  deletedFail: { lo: "ລຶບບໍ່ສຳເລັດ", en: "Delete failed" },
  parentCompany: { lo: "ບໍລິສັດແມ່", en: "Parent Company" },
  viewCompany: { lo: "ເບິ່ງໜ້າບໍລິສັດ", en: "View company" },
  // 6-tab Project Command Center
  tabOverview: { lo: "ພາບລວມຂອງໂຄງການ", en: "Project Overview" },
  tabPermits: { lo: "ໃບອະນຸຍາດ", en: "Permits & Legal" },
  tabStockBalance: { lo: "ຍອດຄົງເຫຼືອແຮ່", en: "Stock Balance" },
  tabProduction: { lo: "ການຜະລິດ", en: "Production" },
  tabFinanceTax: { lo: "ການເງິນ/ພາສີ", en: "Finance & Tax" },
  tabGis: { lo: "ແຜນທີ່ ແລະ ພື້ນທີ່", en: "Map & GIS" },
  // Legacy keys kept for callers that may still reference them
  tabLicenses: { lo: "ໃບອະນຸຍາດ", en: "Licenses" },
  tabContracts: { lo: "ສັນຍາ", en: "Contracts" },
  tabFinancials: { lo: "ການເງິນ", en: "Financials" },
  tabOperations: { lo: "ການປະຕິບັດງານ", en: "Operations" },
  // Stock Balance tab
  stockTotalVerified: { lo: "ສະຕັອກກວດສອບແລ້ວ", en: "Total Stock (Verified)" },
  stockInTransit: { lo: "ກຳລັງເຄື່ອນຍ້າຍ", en: "In-Transit" },
  stockQuotaBalance: { lo: "ໂຄຕາທີ່ຍັງເຫລືອ", en: "Quota Balance" },
  stockAvailable: { lo: "ພ້ອມຈຳໜ່າຍ", en: "Available for Distribution" },
  stockDesc: {
    lo: "ດຶງຂໍ້ມູນຈາກບັນຊີແຮ່ທາດກາງ ສະເພາະໂຄງການນີ້",
    en: "Pulled from the central Mineral Ledger, scoped to this project",
  },
  openLedger: { lo: "ເບິ່ງລາຍການທັງໝົດໃນ Ledger", en: "View full ledger entries" },
  byMineralTitle: { lo: "ຈຳແນກຕາມປະເພດແຮ່", en: "By mineral type" },
  // Production tab
  productionDesc: {
    lo: "ຕິດຕາມແຜນການຂຸດ ທຽບກັບການຂຸດຈິງ ແລະ ປະສິດທິພາບລາຍເດືອນ",
    en: "Track planned vs actual extraction and monthly efficiency",
  },
  planVsActual: { lo: "ແຜນ vs ຈິງ", en: "Plan vs Actual" },
  droneSurvey: { lo: "ການສຳຫລວດດ້ວຍ Drone", en: "Drone Survey" },
  monthlyEfficiency: { lo: "ປະສິດທິພາບລາຍເດືອນ", en: "Monthly Efficiency" },
  // GIS tab
  gisDesc: {
    lo: "ຂອບເຂດສຳປະທານ, ຈຸດຕິດຕັ້ງ WIM ແລະ CCTV",
    en: "Concession boundary, WIM and CCTV locations",
  },
  boundaryMap: { lo: "ແຜນທີ່ຂອບເຂດສຳປະທານ", en: "Boundary Map" },
  wimPoints: { lo: "ຈຸດຕິດຕັ້ງ WIM", en: "WIM Stations" },
  cctvPoints: { lo: "ຈຸດຕິດຕັ້ງ CCTV", en: "CCTV Locations" },
  // Financials tab
  finDesc: {
    lo: "ສະຫຼຸບ ແລະ ຕິດຕາມຄ່າທຳນຽມຂອງໂຄງການ (ຄ່າສຳປະທານ, ຄ່າຮ່ວງທຶນ, ຄ່າປິດບໍ່)",
    en: "Summary and tracking of project fees (concession, fund, closure)",
  },
  finTotalDue: { lo: "ຍອດທີ່ຕ້ອງຊຳລະ", en: "Total Due" },
  finTotalPaid: { lo: "ຍອດທີ່ຊຳລະແລ້ວ", en: "Total Paid" },
  finStatusTitle: { lo: "ສະຖານະການຊຳລະ", en: "Payment Status" },
  finOutstanding: { lo: "ຄ້າງຊຳລະ", en: "Outstanding" },
  finFullyPaid: { lo: "ຈ່າຍຄົບແລ້ວ", en: "Fully Paid" },
  feeConcession: { lo: "ຄ່າສຳປະທານ", en: "Concession Fee" },
  feeFund: { lo: "ຄ່າຮ່ວງທຶນ", en: "Fund Fee" },
  feeClosure: { lo: "ຄ່າປິດບໍ່", en: "Closure Fund" },
  colFeeType: { lo: "ປະເພດຄ່າທຳນຽມ", en: "Fee Type" },
  colAmount: { lo: "ຈຳນວນເງິນ", en: "Amount" },
  colDueDate: { lo: "ວັນທີຕ້ອງຊຳລະ", en: "Due Date" },
  colPayStatus: { lo: "ສະຖານະ", en: "Status" },
  colAction: { lo: "ຄຳສັ່ງ", en: "Action" },
  payUnpaid: { lo: "ຍັງບໍ່ຈ່າຍ", en: "Unpaid" },
  payPaid: { lo: "ຈ່າຍແລ້ວ", en: "Paid" },
  uploadProof: { lo: "ອັບໂຫຼດຫຼັກຖານການໂອນ", en: "Upload proof" },
  // Overview fields
  location: { lo: "ທີ່ຕັ້ງໂຄງການ", en: "Project Location" },
  activity: { lo: "ກິດຈະການ", en: "Activity" },
  minerals: { lo: "ປະເພດແຮ່ທາດ", en: "Minerals" },
  area: { lo: "ເນື້ອທີ່ສຳປະທານ (ha)", en: "Concession Area (ha)" },
  projectValue: { lo: "ມູນຄ່າໂຄງການ", en: "Project Value" },
  contractPeriod: { lo: "ໄລຍະສັນຍາ", en: "Contract Period" },
  contractStart: { lo: "ວັນທີສັນຍາ", en: "Contract Start" },
  licenseNo: { lo: "ເລກໃບອະນຸຍາດ", en: "License No." },
  status: { lo: "ສະຖານະໂຄງການ", en: "Project Status" },
  tin: { lo: "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)", en: "Tax ID (TIN)" },
  businessType: { lo: "ປະເພດວິສາຫະກິດ", en: "Enterprise Type" },
  // Tab placeholders
  licensesEmpty: {
    lo: "ລາຍການໃບອະນຸຍາດທີ່ຜູກກັບໂຄງການນີ້",
    en: "Licenses linked to this project",
  },
  contractsEmpty: {
    lo: "ໄຟລ໌ສັນຍາ ແລະ ເອກະສານທີ່ກ່ຽວຂ້ອງ",
    en: "Contract files and related documents",
  },
  operationsDesc: {
    lo: "ລິ້ງໄປສູ່ການບັນທຶກການຜະລິດ ແລະ ການຈຳໜ່າຍຂອງໂຄງການ",
    en: "Links to this project's production and sales records",
  },
  openProduction: { lo: "ຕິດຕາມການຜະລິດ", en: "Production Monitoring" },
  openSales: { lo: "ການແຈ້ງຈຳໜ່າຍ", en: "Sales Declaration" },
  openDocuments: { lo: "ເອກະສານໂຄງການ", en: "Project Documents" },
  comingSoon: {
    lo: "ຂໍ້ມູນຈະເຊື່ອມຕໍ່ໃນ stage ຕໍ່ໄປ",
    en: "Content will be wired in a later stage",
  },
};

// 6-tab Project Command Center. Each tab serves a distinct governance role:
//   overview      — basic info + status ribbon + investment summary
//   permits       — permits, contracts, EIA & legal documents (was licenses+contracts)
//   stock-balance — Mineral Ledger KPIs scoped to this project
//   production    — plan vs actual extraction, drone survey, monthly efficiency
//   finance-tax   — royalty, tax, payment history (was financials)
//   gis           — boundary map, WIM stations, CCTV locations
type TabKey =
  | "overview"
  | "permits"
  | "stock-balance"
  | "production"
  | "finance-tax"
  | "gis";

const TABS: { key: TabKey; label: { lo: string; en: string }; icon: any }[] = [
  { key: "overview", label: lb.tabOverview, icon: LayoutDashboardIcon },
  { key: "permits", label: lb.tabPermits, icon: FileTextIcon },
  { key: "stock-balance", label: lb.tabStockBalance, icon: PackageIcon },
  { key: "production", label: lb.tabProduction, icon: ActivityIcon },
  { key: "finance-tax", label: lb.tabFinanceTax, icon: WalletIcon },
  { key: "gis", label: lb.tabGis, icon: MapIcon },
];
// URL slugs for the `?tab=` query param (default first). Keys match TabKey.
const TAB_SLUGS = [
  "overview",
  "permits",
  "stock-balance",
  "production",
  "finance-tax",
  "gis",
] as const;

// ── Project status — mirrors the list page (ConcessionProjectPage) so the
// chip label + colours are identical across both screens.
// The "ລໍຖ້າອະນຸມັດ" (Pending Approval) bucket was removed: every
// project in the system has been approved, so each row is either
// active, expired, suspended, or closed. Resolution order:
//   1. Explicit closed/suspended flags (human-set lifecycle decisions)
//   2. Contract-expiry date → ໝົດອາຍຸ if in the past
//   3. Default → ດຳເນີນການຢູ່
// A stale `status: "pending"` value on the DB row is ignored — dates
// are the source of truth, matching the list page's behaviour. ─────────
const PROJECT_STATUSES = [
  "ດຳເນີນການຢູ່",
  "ໝົດອາຍຸ",
  "ພັກການຊົ່ວຄາວ",
  "ປິດໂຄງການ",
] as const;
type ProjectStatus = (typeof PROJECT_STATUSES)[number];
const PROJECT_STATUS_STYLE: Record<
  ProjectStatus,
  { bg: string; color: string; border: string; dot: string }
> = {
  ດຳເນີນການຢູ່: {
    bg: "bg-[#f0fdf4]",
    color: "text-[#16a34a]",
    border: "border-[#bbf7d0]",
    dot: "bg-[#16a34a]",
  },
  ໝົດອາຍຸ: {
    bg: "bg-[#fef2f2]",
    color: "text-[#dc2626]",
    border: "border-[#fecaca]",
    dot: "bg-[#dc2626]",
  },
  ພັກການຊົ່ວຄາວ: {
    bg: "bg-[#fff7ed]",
    color: "text-[#ea580c]",
    border: "border-[#fed7aa]",
    dot: "bg-[#ea580c]",
  },
  ປິດໂຄງການ: {
    bg: "bg-[#f1f5f9]",
    color: "text-[#475569]",
    border: "border-[#cbd5e1]",
    dot: "bg-[#475569]",
  },
};
function getProjectStatus(c: any): ProjectStatus {
  const explicit = String(
    c?.projectStatus || c?.lifecycle || c?.status || c?.gisStatus || "",
  )
    .trim()
    .toLowerCase();
  if (explicit === "closed" || explicit === "ປິດໂຄງການ" || c?.closed === true)
    return "ປິດໂຄງການ";
  if (
    explicit === "suspended" ||
    explicit === "ພັກການຊົ່ວຄາວ" ||
    c?.suspended === true
  )
    return "ພັກການຊົ່ວຄາວ";

  // Dates decide active vs expired. Tolerant of multiple field-name
  // conventions because some data paths normalise (signDate →
  // contractDate, endDate → contractExpiry) and others don't.
  const expRaw =
    c?.contractExpiry || c?.endDate || c?.contractEnd || c?.expiryDate;
  const expiry = expRaw ? new Date(expRaw) : null;
  if (expiry && !isNaN(expiry.getTime()) && expiry.getTime() < Date.now())
    return "ໝົດອາຍຸ";
  // No expiry or expiry in the future → currently active. The legacy
  // pending bucket no longer exists.
  return "ດຳເນີນການຢູ່";
}

// ── Activity / stage chip — mirrors the list page (ConcessionProjectPage)
// so the activity pill looks identical (colour + icon) on both screens. ──
const STAGE_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; darkText: string }
> = {
  ຊອກຄົ້ນ: {
    color: "text-[#0284c7]",
    bg: "bg-[#e0f2fe] dark:bg-[#0c2a3e]",
    border: "border-[#bae6fd]",
    darkText: "dark:text-[#38bdf8]",
  },
  ສຳຫຼວດ: {
    color: "text-[#0891b2]",
    bg: "bg-[#cffafe] dark:bg-[#082e35]",
    border: "border-[#a5f3fc]",
    darkText: "dark:text-[#22d3ee]",
  },
  ວິພາກ: {
    color: "text-[#7c3aed]",
    bg: "bg-[#ede9fe] dark:bg-[#2e1a4e]",
    border: "border-[#ddd6fe]",
    darkText: "dark:text-[#a78bfa]",
  },
  ກໍ່ສ້າງ: {
    color: "text-[#ea580c]",
    bg: "bg-[#fff7ed] dark:bg-[#3d1a00]",
    border: "border-[#fed7aa]",
    darkText: "dark:text-[#fb923c]",
  },
  ຂຸດຄົ້ນ: {
    color: "text-[#059669]",
    bg: "bg-[#d1fae5] dark:bg-[#052e16]",
    border: "border-[#a7f3d0]",
    darkText: "dark:text-[#34d399]",
  },
};
const STAGE_ICON: Record<string, string> = {
  ຊອກຄົ້ນ: "🔍",
  ສຳຫຼວດ: "📡",
  ວິພາກ: "📋",
  ກໍ່ສ້າງ: "🏗",
  ຂຸດຄົ້ນ: "⛏",
};
function normalizeProjectStage(value?: string | null): string {
  const compact = String(value ?? "")
    .replace(/​/g, "")
    .replace(/\s+/g, "")
    .trim();
  if (!compact) return "";
  if (compact === "ຊອກຄົ້ນ") return "ຊອກຄົ້ນ";
  if (compact === "ສຳຫຼວດ" || compact === "ສໍາຫຼວດ") return "ສຳຫຼວດ";
  if (compact === "ວິພາກ") return "ວິພາກ";
  if (compact === "ກໍ່ສ້າງ") return "ກໍ່ສ້າງ";
  if (compact === "ຂຸດຄົ້ນ") return "ຂຸດຄົ້ນ";
  return String(value ?? "")
    .replace(/​/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function getProjectStage(c: any): string {
  try {
    const synced = JSON.parse(
      localStorage.getItem("mts_project_stages") || "{}",
    );
    const s = normalizeProjectStage(synced[String(c?.id)]);
    if (s) return s;
  } catch {
    /* ignore */
  }
  return normalizeProjectStage(c?.activity || c?.stage) || "ສຳຫຼວດ";
}

export default function ConcessionProjectDetailPage() {
  const [, params] = useRoute("/concession-project/:id");
  const [, navigate] = useLocation();
  const { language } = useLanguage();
  const lang = language as Lang;
  // Live USD→LAK rate. project_value is stored in the project's own currency
  // (mostly USD) while real payments are LAK, so the finance-tax tab converts
  // expected amounts to LAK for an apples-to-apples view (USD shown secondary).
  const USD_TO_LAK = useBcelRate();
  const id = params?.id;
  const [tab, setTab] = useTabParam(TAB_SLUGS);

  // Fetch THIS project directly by id rather than scanning the paginated
  // list. The list endpoint caps pageSize at 100 server-side (it silently
  // ignores the ?pageSize=500 we used to send), and every row shares the same
  // created_at — so the unstable `ORDER BY created_at DESC` can push a project
  // past row 100. That made a project vanish from this page after an edit
  // (e.g. redrawing the polygon) reshuffled its physical heap position out of
  // the first 100. Fetching by id is order- and pagination-independent.
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/concession-projects", "detail", id],
    enabled: !!id,
    queryFn: async () => {
      const res = await fetch(`/api/concession-projects/${id}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load concession project");
      return res.json();
    },
  });

  // getById returns the flat row wrapped as { success, data } — unwrap it,
  // tolerating a bare-row shape too.
  const project = data ? (data.data ?? data) : undefined;

  // The concession_projects table has no dedicated name column, so we
  // resolve a readable "concession project name": first any explicit name
  // field if present, then the description, otherwise compose one from
  // activity + mineral type (+ province), falling back to "#id".
  const projectName = (() => {
    // No project-name column exists on `concession_projects`; the company
    // name is the canonical title (matches the list view's fallback).
    const name =
      project?.companyName ||
      project?.nameLao ||
      project?.concessionName ||
      project?.projectName ||
      project?.name;
    if (name && String(name).trim()) return String(name).trim();
    return id ? `ໂຄງການ #${id}` : "—";
  })();
  const companyName = project?.companyName || project?.nameLao || "—";
  const minerals = Array.isArray(project?.minerals)
    ? project.minerals.filter(Boolean).join(", ")
    : project?.minerals || project?.mineral || "—";

  // ── Billing-notice create flow (ຄ່າສຳປະທານ / ຄ່າຮ່ວງທຶນ) ──────────────
  // Ported from the list page's Billing tab so officers can issue a fee
  // notice directly from the project's Financials tab. Reuses the shared
  // NoticeFormModal + the same /api/notifications/billing-notices endpoint.
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [noticeFormTarget, setNoticeFormTarget] =
    useState<NoticeFormState | null>(null);

  // ── Delete confirmation + mutation ─────────────────────────────────
  // The "concession project" record lives in the companies table (same
  // shape as the list page's bulk delete which posts to /api/companies/:id).
  // We keep the same endpoint so the delete cascade behaviour stays
  // consistent with the bulk action.
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!project?.id) throw new Error("Missing project id");
      const res = await fetch(`/api/companies/${project.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `${res.status} ${res.statusText}`);
      }
      return res.json().catch(() => ({}));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/concession-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({ variant: "success", title: t(lb.deletedOk, lang) });
      setShowDeleteConfirm(false);
      navigate("/concession-project");
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: t(lb.deletedFail, lang),
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  // ── Approval workflow (ADR 0005 / Phase 2) ─────────────────────────
  // Government approver decides on a submitted project. The backend enforces
  // business-verification + mineral + polygon preconditions and 409s with a
  // reason when they're not met.
  const reviewMutation = useMutation({
    mutationFn: async (vars: {
      decision: "approve" | "reject";
      comment?: string;
    }) => {
      if (!project?.id) throw new Error("Missing project id");
      const res = await fetch(
        `/api/concession-projects/${project.id}/review`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(vars),
        },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || body?.error || `${res.status}`);
      }
      return res.json().catch(() => ({}));
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["/api/concession-projects"] });
      toast({
        variant: vars.decision === "approve" ? "success" : "destructive",
        title:
          vars.decision === "approve"
            ? lang === "lo"
              ? "ອະນຸມັດໂຄງການສຳເລັດ"
              : "Project approved"
            : lang === "lo"
              ? "ປະຕິເສດໂຄງການແລ້ວ"
              : "Project rejected",
      });
    },
    onError: (e: unknown) => {
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ດຳເນີນການບໍ່ສຳເລັດ" : "Action failed",
        description: e instanceof Error ? e.message : String(e),
      });
    },
  });

  const { data: billingNoticeRows = [] } = useQuery<any[]>({
    queryKey: ["/api/notifications/billing-notices"],
    queryFn: async () => {
      const res = await fetch("/api/notifications/billing-notices", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load billing notices");
      return res.json();
    },
  });

  // ── Overview-tab data: the company record (investment fields live on
  // `companies`, not on the thinner `concession_projects` row), its
  // stockpiles (mineral storage yards), and related documents. ──────────
  const projCompanyId = project?.companyId;
  const projTin = project?.tin;
  const { data: companyRec = null } = useQuery<any>({
    queryKey: ["/api/companies", "cp-detail", projCompanyId, projTin],
    enabled: !!project,
    queryFn: async () => {
      if (projCompanyId) {
        const res = await fetch(`/api/companies/${projCompanyId}`, {
          credentials: "include",
        });
        if (res.ok) {
          const j = await res.json();
          const rec = j?.data ?? j;
          if (rec && (rec.id || rec.nameLao)) return rec;
        }
      }
      if (projTin) {
        // Targeted server-side search by TIN — avoids fetching the whole
        // company list. `?pageSize=1000` used to clamp to the 100 newest
        // companies and .find(by tin) missed almost every bulk-imported one;
        // a TIN-scoped search returns just the matches (mirrors the portal
        // twin of this page).
        const res = await fetch(
          `/api/companies?search=${encodeURIComponent(String(projTin))}&pageSize=100`,
          { credentials: "include" },
        );
        if (res.ok) {
          const j = await res.json();
          const arr = Array.isArray(j) ? j : (j?.data ?? j?.items ?? []);
          return (
            arr.find((x: any) => String(x.tin) === String(projTin)) ?? null
          );
        }
      }
      return null;
    },
  });

  // ── Real concession-fee payments — reconciled into the finance-tax tab's
  // ຄ່າສຳປະທານ section (same data source as the /concession-fee page). The
  // gov_revenue_concession_fees table is keyed by TIN only (no project_id),
  // so for a company that holds >1 concession project these payments reflect
  // the whole TIN, not a single project. The backend already filters by tin.
  const { data: concessionFeePayments = [] } = useQuery<any[]>({
    queryKey: ["/api/gov-revenue/concession-fees", "cp-detail", projTin],
    enabled: !!projTin,
    queryFn: async () => {
      const q = new URLSearchParams({ tin: String(projTin), limit: "500" });
      const res = await fetch(`/api/gov-revenue/concession-fees?${q}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
  });

  // Aggregate the TIN's concession payments by year so each per-year fee row
  // can be marked paid + annotated with the actual amount / date / barcode.
  const concessionPaidByYear = useMemo(() => {
    const m = new Map<
      number,
      { amount: number; latestDate: string; barcode?: string; ref?: string; count: number }
    >();
    for (const p of concessionFeePayments as any[]) {
      const y = Number(p?.year);
      if (!Number.isFinite(y)) continue;
      const cur =
        m.get(y) ?? { amount: 0, latestDate: "", count: 0 };
      cur.amount += Number(p?.amount || 0);
      cur.count += 1;
      const d = String(p?.paymentDate || "");
      if (d > cur.latestDate) cur.latestDate = d;
      if (!cur.barcode && p?.barcode) cur.barcode = p.barcode;
      if (!cur.ref && (p?.paymentRef || p?.detail))
        cur.ref = p.paymentRef || p.detail;
      m.set(y, cur);
    }
    return m;
  }, [concessionFeePayments]);

  // Whole-TIN concession totals — used for the no-contract-dates fallback row.
  const concessionPaidSummary = useMemo(() => {
    let amount = 0;
    let latestDate = "";
    for (const p of concessionFeePayments as any[]) {
      amount += Number(p?.amount || 0);
      const d = String(p?.paymentDate || "");
      if (d > latestDate) latestDate = d;
    }
    return { amount, latestDate, count: (concessionFeePayments as any[]).length };
  }, [concessionFeePayments]);

  const { data: allStockpiles = [] } = useQuery<any[]>({
    queryKey: ["/api/stockpiles"],
    queryFn: async () => {
      const res = await fetch("/api/stockpiles", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
  });
  const companyStockpiles = useMemo(() => {
    if (!project) return [];
    const cid = project.companyId;
    const cname = String(project.companyName || companyRec?.nameLao || "")
      .trim()
      .toLowerCase();
    return (allStockpiles || []).filter((s: any) => {
      if (cid && s?.companyId && s.companyId === cid) return true;
      const sname = String(s?.companyName || "").trim().toLowerCase();
      return !!cname && !!sname && cname === sname;
    });
  }, [allStockpiles, project, companyRec]);

  // ── Stockyard CRUD state + mutations ────────────────────────────────
  // `stockyardForm` is non-null when the add/edit modal is open. Setting
  // it to a blank shape opens "add" mode; setting it from an existing
  // row opens "edit" mode (the id is the discriminator). `stockyardDel`
  // holds the row pending delete confirmation.
  type StockyardForm = {
    id: string | null;
    name: string;
    yardType: string;
    location: string;
    mapUrl: string;
    sizeHectare: string;
    capacityTons: string;
    ownership: string;
  };
  const blankStockyardForm = (): StockyardForm => ({
    id: null,
    name: "",
    yardType: "ຢູ່ນອກເໝືອງ",
    location: "",
    mapUrl: "",
    sizeHectare: "",
    capacityTons: "",
    ownership: "ລານເຊົ່າ",
  });
  const [stockyardForm, setStockyardForm] = useState<StockyardForm | null>(
    null,
  );
  const [stockyardDel, setStockyardDel] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const stockyardSaveMutation = useMutation({
    mutationFn: async (form: StockyardForm) => {
      const body = {
        name: form.name.trim(),
        location: form.location.trim() || null,
        yardType: form.yardType || null,
        ownership: form.ownership || null,
        mapUrl: form.mapUrl.trim() || null,
        sizeHectare: form.sizeHectare === "" ? null : Number(form.sizeHectare),
        capacityTons: form.capacityTons === "" ? null : Number(form.capacityTons),
        // companyId / companyName only set on create — server preserves
        // existing values on PUT (we don't send them).
        ...(form.id
          ? {}
          : {
              companyId: project?.companyId ?? null,
              companyName:
                project?.companyName || companyRec?.nameLao || null,
            }),
      };
      const url = form.id
        ? `/api/stockpiles/${form.id}`
        : `/api/stockpiles`;
      const res = await fetch(url, {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message || `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      setStockyardForm(null);
      toast({
        variant: "success",
        title:
          lang === "lo" ? "ບັນທຶກລານພັກແຮ່ທາດສຳເລັດ" : "Stockyard saved",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: err?.message,
      });
    },
  });

  const stockyardDeleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/stockpiles/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.message || `HTTP ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      setStockyardDel(null);
      toast({
        variant: "success",
        title: lang === "lo" ? "ລົບສຳເລັດ" : "Deleted",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ລົບບໍ່ສຳເລັດ" : "Delete failed",
        description: err?.message,
      });
    },
  });

  const { data: companyDocs = [] } = useQuery<any[]>({
    queryKey: ["/api/company-documents", projCompanyId],
    enabled: !!projCompanyId,
    queryFn: async () => {
      const res = await fetch(`/api/company-documents/${projCompanyId}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
  });

  const getBillingNoticePreviewMeta = (type: "concession" | "fund") => {
    const issueDate = new Date().toISOString().slice(0, 10);
    const targetYear = new Date(issueDate).getFullYear();
    let maxSequence = 0;
    (billingNoticeRows as any[]).forEach((row) => {
      const rowDate = row.issueDate || issueDate;
      if (new Date(rowDate).getFullYear() !== targetYear) return;
      const seq = extractDocumentSequence(row.id);
      if (seq) maxSequence = Math.max(maxSequence, seq);
    });
    return {
      issueDate,
      documentNumber: formatOfficialDocumentNumber(
        maxSequence + 1,
        issueDate,
        type === "fund" ? "other_obligation_notice" : "concession_notice",
      ),
    };
  };

  const openBillingNoticeForm = (type: "concession" | "fund") => {
    if (!project) return;
    const preview = getBillingNoticePreviewMeta(type);
    setNoticeFormTarget({
      type,
      companyId: Number(project.id) || Number(id) || 0,
      companyName: project.nameLao || project.companyName || "",
      concessionName: project.concessionName || "",
      area: String(project.area ?? project.concessionArea ?? "0"),
      minerals: Array.isArray(project.minerals)
        ? project.minerals.join(", ")
        : project.minerals || "",
      province: project.province || "",
      district: project.district || "",
      village: project.village || "",
      tin: project.tin || "",
      previewDocumentNumber: preview.documentNumber,
      previewIssueDate: preview.issueDate,
    });
  };

  const issueNotice = async (draft: BillingNoticeDraftPayload) => {
    if (!project) return;
    const companyId = Number(project.id) || Number(id) || 0;
    try {
      await apiRequest("POST", "/api/notifications/billing-notices", {
        id: draft.formSnapshot.previewDocumentNumber,
        companyId,
        companyName: project.nameLao || project.companyName || "",
        tin: project.tin || "",
        email: project.email || "",
        phone: project.phone || "",
        ...draft,
        formSnapshot: {
          ...draft.formSnapshot,
          companyId,
          companyName: project.nameLao || project.companyName || "",
          tin: project.tin || "",
        },
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/notifications/billing-notices"],
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/notifications/logs", "billing"],
      });
      toast({
        variant: "success",
        title: lang === "lo" ? "ອອກໃບແຈ້ງສຳເລັດ" : "Notice issued",
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title:
          lang === "lo" ? "ອອກໃບແຈ້ງບໍ່ສຳເລັດ" : "Failed to issue notice",
        description: err?.message,
      });
    } finally {
      setNoticeFormTarget(null);
    }
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{t(lb.home, lang)}</span>
          <span className="mx-1 select-none">&gt;</span>
          <button
            onClick={() => navigate("/concession-project")}
            className="hover:text-[#4f46e5] transition-colors"
          >
            {t(lb.group, lang)}
          </button>
          <span className="mx-1 select-none">&gt;</span>
          <span className="text-[#4f46e5] font-medium">
            {t(lb.breadDetail, lang)}
          </span>
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => navigate("/concession-project")}
            className="size-9 shrink-0 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#475569] dark:text-[#cbd5e1] transition-colors"
            data-testid="btn-back-to-projects"
            aria-label={t(lb.back, lang)}
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>
          <h1 className="text-xl font-bold text-[#1e293b] dark:text-white truncate">
            {t(lb.breadDetail, lang)}
          </h1>
          {/* ── Right toolbar actions (Edit / Delete) ── */}
          {project && (
            <div className="ml-auto flex items-center gap-2 shrink-0">
              {(project as any).approvalStatus !== "approved" &&
                (project as any).approvalStatus !== "rejected" && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() =>
                        reviewMutation.mutate({ decision: "approve" })
                      }
                      disabled={reviewMutation.isPending}
                      className="h-9 gap-1.5 rounded-xl border-[#bbf7d0] bg-white dark:bg-[#1a1d2e] text-[#16a34a] hover:bg-[#f0fdf4] hover:border-[#16a34a] text-sm disabled:opacity-60"
                      data-testid="btn-approve-project"
                    >
                      <span className="hidden sm:inline">
                        {lang === "lo" ? "ອະນຸມັດ" : "Approve"}
                      </span>
                      <span className="sm:hidden">✓</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        const reason =
                          window.prompt(
                            lang === "lo"
                              ? "ເຫດຜົນການປະຕິເສດ"
                              : "Reason for rejection",
                          ) ?? undefined;
                        reviewMutation.mutate({
                          decision: "reject",
                          comment: reason,
                        });
                      }}
                      disabled={reviewMutation.isPending}
                      className="h-9 gap-1.5 rounded-xl border-[#fed7aa] bg-white dark:bg-[#1a1d2e] text-[#ea580c] hover:bg-[#fff7ed] hover:border-[#ea580c] text-sm disabled:opacity-60"
                      data-testid="btn-reject-project"
                    >
                      <span className="hidden sm:inline">
                        {lang === "lo" ? "ປະຕິເສດ" : "Reject"}
                      </span>
                      <span className="sm:hidden">✕</span>
                    </Button>
                  </>
                )}
              <Button
                variant="outline"
                onClick={() =>
                  navigate(`/concession-project/${project.id}/edit`)
                }
                className="h-9 gap-1.5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] dark:hover:bg-[#232640] text-sm"
                data-testid="btn-edit-project"
              >
                <PencilIcon className="size-3.5 text-[#f59e0b]" />
                <span className="hidden sm:inline">{t(lb.btnEdit, lang)}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={deleteMutation.isPending}
                className="h-9 gap-1.5 rounded-xl border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#dc2626] hover:bg-[#fef2f2] hover:border-[#dc2626] text-sm disabled:opacity-60"
                data-testid="btn-delete-project"
              >
                <Trash2Icon className="size-3.5" />
                <span className="hidden sm:inline">{t(lb.btnDelete, lang)}</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 px-3 sm:px-6 pb-3 sm:pb-6 pt-1 sm:pt-2">
        {isLoading && !project ? (
          <div className="py-16 text-center text-sm text-[#94a3b8]">
            {t(lb.loading, lang)}
          </div>
        ) : !project ? (
          <Card className="p-10 text-center bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
            <p className="text-sm text-[#64748b]">{t(lb.notFound, lang)}</p>
          </Card>
        ) : (
          <>
            {/* ── Project hero card (large, mirrors company-details) ── */}
            <Card className="p-5 sm:p-6 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <CompanyAvatar
                    src={project.logoUrl}
                    name={projectName}
                    size={64}
                  />
                  <div className="min-w-0 flex flex-col gap-2">
                    {/* Activity (stage) chip — moved up to replace the
                        former company chip */}
                    {(() => {
                      const stage = getProjectStage(project);
                      const sc =
                        STAGE_CONFIG[stage] || STAGE_CONFIG["ສຳຫຼວດ"];
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${sc.bg} ${sc.color} ${sc.border} ${sc.darkText}`}
                            data-testid="chip-activity"
                          >
                            <span>{STAGE_ICON[stage] || "•"}</span>
                            {stage}
                          </span>
                        </div>
                      );
                    })()}
                    <h2 className="text-xl md:text-2xl font-bold text-[#111827] dark:text-white leading-tight truncate">
                      {projectName}
                    </h2>
                    {project.tin && (
                      <p className="text-xs text-[#64748b] font-mono">
                        TIN: {project.tin}
                      </p>
                    )}
                    {project.contractPeriod && (
                      <p className="text-xs text-[#64748b] flex items-center gap-1.5">
                        <FileSignatureIcon className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                        {t(lb.contractPeriod, lang)}: {project.contractPeriod}
                      </p>
                    )}
                  </div>
                </div>
                {/* Right column: view-company button (top-right) +
                    status chip pinned to the bottom-right corner */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0 self-stretch">
                  {project.companyId ? (
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(`/company-management/${project.companyId}`)
                      }
                      className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                    >
                      {t(lb.viewCompany, lang)}
                      <ExternalLinkIcon className="w-3.5 h-3.5" />
                    </Button>
                  ) : (
                    <span />
                  )}
                  {(() => {
                    const ps = getProjectStatus(project);
                    const st = PROJECT_STATUS_STYLE[ps];
                    return (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${st.bg} ${st.color} ${st.border}`}
                        data-testid="chip-project-status"
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                        {ps}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </Card>

            {/* ── Tab bar ── */}
            <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-1 self-start flex-wrap">
              {TABS.map((tb) => (
                <button
                  key={tb.key}
                  onClick={() => setTab(tb.key)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === tb.key ? "bg-[#4f46e5] text-white shadow-sm" : "text-[#64748b] hover:text-[#1e293b] dark:text-white dark:hover:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                  data-testid={`detail-tab-${tb.key}`}
                >
                  <tb.icon className="w-4 h-4" />
                  {t(tb.label, lang)}
                </button>
              ))}
            </div>

            {/* ── Tab content ── */}
            {tab === "overview" &&
              (() => {
                const proj = project as any;
                const c = (companyRec || {}) as any;
                const fmtNum = (n: any) => {
                  const v = Number(n);
                  return Number.isFinite(v) && v > 0
                    ? v.toLocaleString("en-US")
                    : "—";
                };
                // Polygon: DB stores GeoJSON { type:"Polygon", coordinates:[[[lng,lat],...]] }
                const polyRing: [number, number][] = (() => {
                  const p = proj?.polygon;
                  const ring = p?.coordinates?.[0];
                  if (!Array.isArray(ring) || ring.length < 3) return [];
                  const open = ring.slice(0, -1);
                  return open.map(
                    ([lng, lat]: [number, number]) =>
                      [lat, lng] as [number, number],
                  );
                })();
                const mapCenter: [number, number] = polyRing.length
                  ? [
                      polyRing.reduce((s, [la]) => s + la, 0) / polyRing.length,
                      polyRing.reduce((s, [, ln]) => s + ln, 0) /
                        polyRing.length,
                    ]
                  : proj?.latitude && proj?.longitude
                    ? [Number(proj.latitude), Number(proj.longitude)]
                    : [17.9757, 102.6331];
                const periodText =
                  proj?.signDate && proj?.endDate
                    ? `${proj.signDate} - ${proj.endDate}`
                    : proj?.signDate || proj?.endDate || "—";
                const projectIdText = proj?.id
                  ? `EST${String(proj.id).padStart(5, "0")}`
                  : "—";
                const polyCoordText = polyRing.length
                  ? polyRing
                      .map(
                        ([la, ln]) =>
                          `[${ln.toFixed(12)}, ${la.toFixed(12)}]`,
                      )
                      .join(", ")
                  : "—";
                const locationText =
                  [proj?.village, proj?.district, proj?.province]
                    .filter(Boolean)
                    .join(", ") || "—";
                const statusText = getProjectStatus(proj);
                const invDoc = (companyDocs || []).find(
                  (d: any) =>
                    d?.docType === "investment_detail" ||
                    String(d?.docName || "")
                      .toLowerCase()
                      .includes("ການລົງທຶນ"),
                );
                const conDoc = (companyDocs || []).find(
                  (d: any) =>
                    d?.docType === "concession_related" ||
                    String(d?.docName || "")
                      .toLowerCase()
                      .includes("ກ່ຽວຂ້ອງ"),
                );

                const Field = ({
                  label,
                  children,
                  span,
                }: {
                  label: string;
                  children: React.ReactNode;
                  span?: boolean;
                }) => (
                  <div className={span ? "md:col-span-2 lg:col-span-3" : ""}>
                    <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] mb-1">
                      {label}
                    </p>
                    <div className="text-[13px] text-[#202020] dark:text-white font-semibold">
                      {children}
                    </div>
                  </div>
                );

                const DocFile = (doc: any, fallbackName: string) => {
                  if (!doc) {
                    return (
                      <div className="flex items-center justify-between gap-3 border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                        <p className="text-[13px] text-[#94a3b8]">
                          {lang === "lo" ? "ຍັງບໍ່ມີໄຟລ໌" : "No file"}
                        </p>
                      </div>
                    );
                  }
                  const sizeKb = doc.fileSize
                    ? Math.round(Number(doc.fileSize) / 1024)
                    : null;
                  return (
                    <div className="flex items-center justify-between gap-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-10 rounded-lg bg-[#fef2f2] flex items-center justify-center shrink-0">
                          <FileTextIcon className="size-5 text-[#dc2626]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#202020] dark:text-white truncate">
                            {doc.docName || fallbackName}
                          </p>
                          {sizeKb !== null && (
                            <p className="text-[10px] text-[#94a3b8]">
                              {sizeKb} KB
                            </p>
                          )}
                        </div>
                      </div>
                      {doc.fileUrl && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] dark:text-[#cbd5e1] text-xs font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <EyeIcon className="size-3.5" />
                            {lang === "lo" ? "ເບິ່ງ" : "View"}
                          </a>
                          <a
                            href={doc.fileUrl}
                            download
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] dark:text-[#cbd5e1] text-xs font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <DownloadIcon className="size-3.5" />
                            {lang === "lo" ? "ດາວໂຫລດ" : "Download"}
                          </a>
                        </div>
                      )}
                    </div>
                  );
                };

                const LakBadge = ({ unit }: { unit: string }) => (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] dark:text-[#a5b4fc] text-[10px] font-bold mr-1.5">
                    {unit}
                  </span>
                );

                return (
                  <div className="flex flex-col gap-5">
                    {/* ── ຂໍ້ມູນໂຄງການສຳປະທານ ──
                        Moved above ຂໍ້ມູນການລົງທຶນ at the user's request
                        — project metadata (name / area / period / status)
                        is more important context than investment details
                        and should appear first on the overview. */}
                    <Card className="p-5 sm:p-6 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                      <h3 className="font-bold text-[#202020] dark:text-white text-base mb-5">
                        {lang === "lo"
                          ? "ຂໍ້ມູນໂຄງການສຳປະທານ"
                          : "Concession Project Information"}
                      </h3>
                      <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                          <Field
                            label={
                              lang === "lo"
                                ? "ເລກທີໂຄງການສຳປະທານ"
                                : "Concession project no."
                            }
                          >
                            <span className="font-mono">{projectIdText}</span>
                          </Field>
                          <Field
                            label={
                              lang === "lo"
                                ? "ຊື່ໂຄງການສຳປະທານ"
                                : "Concession project name"
                            }
                          >
                            {proj?.description ||
                              c.concessionName ||
                              proj?.concessionName ||
                              "—"}
                          </Field>
                          <Field label={lang === "lo" ? "ປະເພດແຮ່ທາດ" : "Mineral type"}>
                            {proj?.mineralType || minerals || "—"}
                          </Field>
                          <Field
                            label={
                              lang === "lo"
                                ? "ຂະໜາດເນື້ອທີ່ສຳປະທານ"
                                : "Concession area"
                            }
                          >
                            {proj?.concessionArea
                              ? `${fmtNum(proj.concessionArea)} Hectare`
                              : "—"}
                          </Field>
                          <Field
                            label={
                              lang === "lo"
                                ? "ໄລຍະເວລາຂອງໂຄງການ"
                                : "Project period"
                            }
                          >
                            {periodText}
                          </Field>
                          <Field
                            label={
                              lang === "lo"
                                ? "ທີ່ຕັ້ງໂຄງການສຳປະທານ"
                                : "Project location"
                            }
                          >
                            <span className="flex items-start gap-1.5">
                              <MapPinIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0 mt-0.5" />
                              {locationText}
                            </span>
                          </Field>
                          <Field label={lang === "lo" ? "ກິດຈະການ" : "Activity"}>
                            {proj?.activity || "—"}
                          </Field>
                          <Field
                            label={
                              lang === "lo"
                                ? "ສະຖານະຂອງໂຄງການ"
                                : "Project status"
                            }
                          >
                            {(() => {
                              const st = PROJECT_STATUS_STYLE[statusText];
                              return (
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${st.bg} ${st.color} ${st.border}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`}
                                  />
                                  {statusText}
                                </span>
                              );
                            })()}
                          </Field>
                        </div>

                        {/* Map — boundary coordinates block was removed at
                            the user's request; the map alone is the visual
                            location indicator now. */}
                        {(polyRing.length > 0 ||
                          (proj?.latitude && proj?.longitude)) && (
                          <div
                            className="mt-4 rounded-lg overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348]"
                            style={{ height: 320 }}
                          >
                            <MapContainer
                              center={mapCenter}
                              zoom={polyRing.length ? 11 : 7}
                              style={{ height: "100%", width: "100%" }}
                              attributionControl={false}
                            >
                              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                              {polyRing.length >= 3 && (
                                <LeafletPolygon
                                  positions={polyRing}
                                  pathOptions={{
                                    color: "#dc2626",
                                    fillColor: "#fca5a5",
                                    fillOpacity: 0.25,
                                    weight: 2.5,
                                  }}
                                />
                              )}
                            </MapContainer>
                          </div>
                        )}
                      </div>
                    </Card>

                    {/* ── ຂໍ້ມູນການລົງທຶນ ──
                        Now renders below ຂໍ້ມູນໂຄງການສຳປະທານ. */}
                    <Card className="p-5 sm:p-6 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                      <h3 className="font-bold text-[#202020] dark:text-white text-base mb-5">
                        {lang === "lo"
                          ? "ຂໍ້ມູນການລົງທຶນ"
                          : "Investment Information"}
                      </h3>
                      {/* Restructured into 3 labeled sub-blocks per the
                          user's spec: Investment basics (9 fields),
                          Construction license (3), Mining license (4).
                          Fields sourced from the project/company records
                          when available; the others (productionStart,
                          reserves, license-specific issued/expiry) fall
                          back to em-dash until the annual-quota join is
                          wired up. */}
                      <div className="flex flex-col gap-5">
                        {/* ── Block A: Investment basics ── */}
                        <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-5">
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
                            <Field
                              label={
                                lang === "lo"
                                  ? "ປະເພດວິສາຫະກິດ"
                                  : "Enterprise type"
                              }
                            >
                              {proj?.businessType || c.investCompany || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ເປີເຊັນຖືຮຸ້ນທີ່ຖື"
                                  : "Shareholding %"
                              }
                            >
                              {c.investRatio || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo" ? "ມາຈາກປະເທດ" : "Country of origin"
                              }
                            >
                              {c.investCountry || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ມູນຄ່າການລົງທຶນທັງຫມົດຂອງໂຄງການ"
                                  : "Total project investment value"
                              }
                            >
                              {proj?.projectValue ? (
                                <>
                                  <LakBadge
                                    unit={
                                      proj.currency === "ໂດລາ" ? "USD" : "LAK"
                                    }
                                  />
                                  {fmtNum(proj.projectValue)}
                                </>
                              ) : (
                                "—"
                              )}
                            </Field>
                            <Field
                              label={
                                lang === "lo" ? "ວັນເຊັນສັນຍາ" : "Contract signing"
                              }
                            >
                              {proj?.signDate || proj?.contractDate || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ວັນ/ເດືອນ/ປີ ເລີ່ມຜະລິດ"
                                  : "Production start"
                              }
                            >
                              {/* Field not yet on project record — sourced
                                  from annualQuota.productionStart once the
                                  join is wired. */}
                              {(proj as any)?.productionStart || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ປະລິມານສະສົມທັງຫມົດ"
                                  : "Total accumulated reserves"
                              }
                            >
                              {(proj as any)?.totalReserves || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ປະລິມານສະສົມແຮ່ທາດທີ່ຍັງເຫລືອມາຮອດປະຈຸບັນທັງຫມົດ"
                                  : "Total remaining mineral reserves"
                              }
                            >
                              {(proj as any)?.remainingReserves || "—"}
                            </Field>
                            <Field
                              label={lang === "lo" ? "ກິດຈະການ" : "Activity"}
                            >
                              {proj?.activity || "—"}
                            </Field>
                          </div>
                        </div>

                        {/* ── Block B: Construction license ── */}
                        <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-5">
                          <p className="text-[12px] font-semibold text-[#475569] dark:text-[#94a3b8] uppercase tracking-wide mb-4">
                            {lang === "lo"
                              ? "ໃບອະນຸຍາດສໍາປະທານກໍ່ສ້າງ"
                              : "Construction Concession License"}
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-5">
                            <Field
                              label={
                                lang === "lo"
                                  ? "ເລກທີໃບອະນຸຍາດສໍາປະທານກໍ່ສ້າງ"
                                  : "Construction license no."
                              }
                            >
                              <span className="font-mono">
                                {(proj as any)?.constructionLicenseNo || "—"}
                              </span>
                            </Field>
                            <Field
                              label={lang === "lo" ? "ມື້ອອກໃຫ້" : "Issued date"}
                            >
                              {(proj as any)?.constructionLicenseIssued || "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo" ? "ມື້ຫມົດກໍານົດ" : "Expiry date"
                              }
                            >
                              {(proj as any)?.constructionLicenseExpiry || "—"}
                            </Field>
                          </div>
                        </div>

                        {/* ── Block C: Mining license ── */}
                        <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-5">
                          <p className="text-[12px] font-semibold text-[#475569] dark:text-[#94a3b8] uppercase tracking-wide mb-4">
                            {lang === "lo"
                              ? "ໃບອະນຸຍາດສໍາປະທານຂຸດຄົ້ນ"
                              : "Mining Concession License"}
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5">
                            <Field
                              label={
                                lang === "lo"
                                  ? "ເລກທີໃບອະນຸຍາດສໍາປະທານຂຸດຄົ້ນ"
                                  : "Mining license no."
                              }
                            >
                              <span className="font-mono">
                                {(proj as any)?.miningLicenseNo ||
                                  c.licenseNo ||
                                  "—"}
                              </span>
                            </Field>
                            <Field
                              label={lang === "lo" ? "ມື້ອອກໃຫ້" : "Issued date"}
                            >
                              {(proj as any)?.miningLicenseIssued ||
                                c.licenseDate ||
                                proj?.signDate ||
                                "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo" ? "ມື້ຫມົດກໍານົດ" : "Expiry date"
                              }
                            >
                              {(proj as any)?.miningLicenseExpiry ||
                                (proj as any)?.endDate ||
                                proj?.contractExpiry ||
                                "—"}
                            </Field>
                            <Field
                              label={
                                lang === "lo"
                                  ? "ແຮ່ທາດທີ່ຜະລິດ"
                                  : "Minerals produced"
                              }
                            >
                              {proj?.mineralType || minerals || "—"}
                            </Field>
                          </div>
                        </div>
                      </div>
                    </Card>

                    {/* ── ຂໍ້ມູນລານພັກແຮ່ທາດ ── */}
                    <Card className="p-5 sm:p-6 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                      <div className="flex items-center justify-between mb-5">
                        <h3 className="font-bold text-[#202020] dark:text-white text-base">
                          {lang === "lo"
                            ? "ຂໍ້ມູນລານພັກແຮ່ທາດ"
                            : "Mineral Stockyard Information"}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setStockyardForm(blankStockyardForm())}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#c7c6ef] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] text-[#4f46e5] text-xs font-semibold transition-colors"
                          data-testid="button-add-stockyard"
                        >
                          <PlusIcon className="size-3.5" />
                          {lang === "lo"
                            ? "ເພີ່ມລານພັກແຮ່ທາດ"
                            : "Add Stockyard"}
                        </button>
                      </div>
                      {companyStockpiles.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-10 text-center border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg">
                          <div className="bg-[#f1f5f9] dark:bg-[#232640] rounded-full p-4 mb-3">
                            <BuildingIcon className="size-8 text-[#94a3b8]" />
                          </div>
                          <p className="text-sm text-[#94a3b8]">
                            {lang === "lo"
                              ? "ຍັງບໍ່ມີຂໍ້ມູນລານພັກແຮ່ທາດສຳລັບໂຄງການນີ້"
                              : "No stockpile records for this project"}
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-5">
                          {companyStockpiles.map((sp: any, idx: number) => {
                            const yardType = sp?.yardType || "ຢູ່ນອກເໝືອງ";
                            const ownership = sp?.ownership || "ລານເຊົ່າ";
                            const sizeHa =
                              sp?.sizeHectare ?? sp?.size ?? null;
                            const capacityTons =
                              sp?.capacityTons ?? sp?.capacity ?? null;
                            const mapUrl =
                              sp?.mapUrl || sp?.googleMapUrl || null;
                            const yardDoc = (companyDocs || []).find(
                              (d: any) =>
                                d?.docType === `stockpile_${sp?.id}` ||
                                d?.docType === "stockpile_related",
                            );
                            return (
                              <div
                                key={sp?.id ?? idx}
                                className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-5"
                              >
                                <div className="flex items-center justify-between mb-4">
                                  <h4 className="font-bold text-[#202020] dark:text-white text-sm">
                                    {lang === "lo"
                                      ? `ລານພັກແຮ່ທາດ #${idx + 1}`
                                      : `Stockyard #${idx + 1}`}
                                  </h4>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStockyardForm({
                                          id: String(sp?.id ?? ""),
                                          name: sp?.name || "",
                                          yardType:
                                            sp?.yardType || "ຢູ່ນອກເໝືອງ",
                                          location: sp?.location || "",
                                          mapUrl: sp?.mapUrl || "",
                                          sizeHectare:
                                            sp?.sizeHectare != null
                                              ? String(sp.sizeHectare)
                                              : "",
                                          capacityTons:
                                            sp?.capacityTons != null
                                              ? String(sp.capacityTons)
                                              : "",
                                          ownership:
                                            sp?.ownership || "ລານເຊົ່າ",
                                        })
                                      }
                                      className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-[#fde68a] bg-[#fffbeb] hover:bg-[#fef3c7] text-[#92400e] text-[11px] font-medium"
                                      data-testid={`button-edit-stockyard-${sp?.id ?? idx}`}
                                    >
                                      <PencilIcon className="size-3" />
                                      {lang === "lo" ? "ແກ້ໄຂ" : "Edit"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setStockyardDel({
                                          id: String(sp?.id ?? ""),
                                          name: sp?.name || "",
                                        })
                                      }
                                      className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-[#fecaca] bg-[#fef2f2] hover:bg-[#fee2e2] text-[#b91c1c] text-[11px] font-medium"
                                      data-testid={`button-delete-stockyard-${sp?.id ?? idx}`}
                                    >
                                      <Trash2Icon className="size-3" />
                                      {lang === "lo" ? "ລົບ" : "Delete"}
                                    </button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ຊື່ລານພັກແຮ່ທາດ"
                                        : "Stockpile name"
                                    }
                                  >
                                    {sp?.name || "—"}
                                  </Field>
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ປະເພດລານພັກແຮ່ທາດ"
                                        : "Stockpile type"
                                    }
                                  >
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                        String(yardType).includes("ນອກ")
                                          ? "bg-[#fff7ed] text-[#c2410c]"
                                          : "bg-[#ecfdf5] text-[#059669]"
                                      }`}
                                    >
                                      {yardType}
                                    </span>
                                  </Field>
                                  <Field label={lang === "lo" ? "ທີ່ຕັ້ງ" : "Location"}>
                                    {sp?.location || "—"}
                                  </Field>
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ຕຳແໜ່ງທີ່ຕັ້ງ"
                                        : "Map location"
                                    }
                                  >
                                    {mapUrl ? (
                                      <a
                                        href={mapUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[#4f46e5] hover:underline break-all"
                                      >
                                        {mapUrl}
                                      </a>
                                    ) : (
                                      "—"
                                    )}
                                  </Field>
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ຂະໜາດລານພັກແຮ່ທາດ"
                                        : "Stockpile size"
                                    }
                                  >
                                    {sizeHa != null
                                      ? `${fmtNum(sizeHa)} Hectare`
                                      : "—"}
                                  </Field>
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ປະລິມານທີ່ສາມາດຈັດເກັບໄດ້"
                                        : "Storage capacity"
                                    }
                                  >
                                    {capacityTons != null
                                      ? `${fmtNum(capacityTons)} ${lang === "lo" ? "ໂຕນ" : "tons"}`
                                      : "—"}
                                  </Field>
                                  <Field
                                    label={
                                      lang === "lo"
                                        ? "ລັກສະນະການເປັນເຈົ້າຂອງ"
                                        : "Ownership"
                                    }
                                    span
                                  >
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                        String(ownership).includes("ເຊົ່າ")
                                          ? "bg-[#eef2ff] text-[#4f46e5]"
                                          : "bg-[#ecfdf5] text-[#059669]"
                                      }`}
                                    >
                                      {ownership}
                                    </span>
                                  </Field>
                                </div>
                                <div className="mt-4">
                                  <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] mb-2">
                                    {lang === "lo"
                                      ? "ເອກະສານທີ່ກ່ຽວຂ້ອງ"
                                      : "Related document"}
                                  </p>
                                  {DocFile(
                                    yardDoc,
                                    "ເອກະສານທີ່ກ່ຽວຂ້ອງ.pdf",
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </Card>
                  </div>
                );
              })()}

            {tab === "permits" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Mining permit + contract expiry */}
                <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                  <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-1">
                    {t(lb.tabPermits, lang)}
                  </h3>
                  <p className="text-xs text-[#94a3b8] mb-4">
                    {t(lb.licensesEmpty, lang)}
                  </p>
                  <div className="space-y-2">
                    {project.licenseNo ? (
                      <div className="flex items-center gap-3 p-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
                        <div className="p-2 rounded-lg bg-[#eef2ff]">
                          <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                            {project.licenseNo}
                          </p>
                          <p className="text-[11px] text-[#94a3b8]">
                            {project.licenseDate ||
                              project.contractStart ||
                              "—"}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-[#94a3b8] py-6 text-center">
                        {t(lb.comingSoon, lang)}
                      </p>
                    )}
                    {(project.contractEnd ||
                      project.contractExpiry ||
                      project.endDate) && (
                      <div className="flex items-center gap-3 p-3 rounded-xl border border-[#fde68a] bg-[#fffbeb]">
                        <div className="p-2 rounded-lg bg-white dark:bg-[#1a1d2e]">
                          <ClockIcon className="w-4 h-4 text-[#d97706]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] text-[#92400e] uppercase tracking-wide">
                            {t({ lo: "ວັນສິ້ນສຸດສັນຍາ", en: "Contract expiry" }, lang)}
                          </p>
                          <p className="text-sm font-medium text-[#92400e]">
                            {project.contractEnd ||
                              project.contractExpiry ||
                              project.endDate}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </Card>

                {/* Contracts, EIA + attached docs */}
                <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                  <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-1">
                    {t({ lo: "ສັນຍາ ແລະ ເອກະສານ", en: "Contracts & EIA Documents" }, lang)}
                  </h3>
                  <p className="text-xs text-[#94a3b8] mb-4">
                    {t(lb.contractsEmpty, lang)}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() =>
                      navigate(`/concession-project/${id}/document`)
                    }
                    className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm w-full justify-start"
                  >
                    <FileSignatureIcon className="w-4 h-4 text-[#4f46e5]" />
                    {t(lb.openDocuments, lang)}
                  </Button>
                  <div className="mt-3 p-3 rounded-xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] text-center">
                    <p className="text-[11px] text-[#94a3b8]">
                      {t(
                        {
                          lo: "EIA, ໃບອະນຸຍາດສິ່ງແວດລ້ອມ ແລະ ເອກະສານທີ່ກ່ຽວຂ້ອງ — ດຶງຈາກລະບົບເອກະສານ",
                          en: "EIA, environmental approvals & attached files — pulled from the document store",
                        },
                        lang,
                      )}
                    </p>
                  </div>
                </Card>
              </div>
            )}

            {tab === "finance-tax" &&
              (() => {
                // ── Annual fee breakdown ─────────────────────────────
                // Concession + fund fees are paid annually for the
                // duration of the contract, so we expand them into one
                // row per year. Closure fee is one-off at end of term.
                //
                // Year span comes from contractStart..contractExpiry on
                // the project record (signDate / endDate fallbacks).
                // When no dates are set, we fall back to the legacy
                // 3-row view (one row per fee type, no year).
                // project_value / fund / closure are stored in the project's
                // own currency (USD for ~95% of rows, LAK for a few). Real
                // payments are always LAK, so normalise the expected amounts to
                // LAK up front — every amount downstream (rows, totals, chips)
                // is then uniformly LAK and comparable to the paid figures.
                // USD is shown as a secondary line at render time.
                const toLak = (v: number) =>
                  /lak|ກີບ|kip/i.test(String(project.currency || ""))
                    ? v
                    : usdToLak(v, USD_TO_LAK);
                const annualConcession = toLak(
                  Number(project.projectValue ?? project.concessionFee ?? 0),
                );
                const annualFund = toLak(
                  Number(project.fundValue ?? project.fundFee ?? 0),
                );
                const closureAmt = toLak(
                  Number(project.closureFund ?? project.closureFee ?? 0),
                );

                const startRaw =
                  project.contractStart ||
                  (project as any).signDate ||
                  project.contractDate ||
                  "";
                const endRaw =
                  project.contractExpiry ||
                  (project as any).endDate ||
                  (project as any).contractEnd ||
                  "";
                // concession_projects sign_date/end_date are stored as
                // DD/MM/YYYY (Lao convention). new Date() misreads that as
                // MM/DD/YYYY — silently swapping day/month when the day is
                // <= 12, and returning Invalid Date when the day is > 12,
                // which dropped the whole breakdown into the "ບໍ່ລະບຸປີ"
                // (no-year) fallback. Parse the day-first format explicitly,
                // falling back to native Date for ISO / other inputs.
                const parseProjectDate = (raw: string): Date | null => {
                  const s = String(raw || "").trim();
                  if (!s) return null;
                  const m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
                  if (m) {
                    const day = Number(m[1]);
                    const month = Number(m[2]);
                    const year = Number(m[3]);
                    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
                      const d = new Date(year, month - 1, day);
                      return Number.isNaN(d.getTime()) ? null : d;
                    }
                  }
                  const d = new Date(s);
                  return Number.isNaN(d.getTime()) ? null : d;
                };
                const startDt = parseProjectDate(startRaw);
                const endDt = parseProjectDate(endRaw);
                // Format a Date as YYYY-MM-DD from LOCAL components. The app
                // runs in UTC+7, where Date#toISOString() rolls a local
                // midnight back to the previous day (off-by-one due dates).
                const isoLocal = (d: Date) =>
                  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                const startYear =
                  startDt && !Number.isNaN(startDt.getTime())
                    ? startDt.getFullYear()
                    : null;
                const endYear =
                  endDt && !Number.isNaN(endDt.getTime())
                    ? endDt.getFullYear()
                    : null;

                // Build the per-year rows. When start/end dates are
                // missing we degrade to a single "ບໍ່ລະບຸປີ" group with
                // the same 3 entries as before.
                const today = new Date();
                const currentYear = today.getFullYear();
                type FeeRow = {
                  key: string;
                  year: number | null;
                  label: { lo: string; en: string };
                  amount: number;
                  due: string;
                  paid: boolean;
                  paidDate?: string;
                  // Reconciled from real concession-fee payments (concession
                  // rows only — fund/closure have no payment source yet).
                  paidAmount?: number;
                  barcode?: string;
                  paymentRef?: string;
                };

                const yearRows: FeeRow[] = [];
                if (
                  startYear != null &&
                  endYear != null &&
                  endYear >= startYear
                ) {
                  for (let y = startYear; y <= endYear; y++) {
                    if (annualConcession > 0) {
                      const pay = concessionPaidByYear.get(y);
                      yearRows.push({
                        key: `concession-${y}`,
                        year: y,
                        label: lb.feeConcession,
                        amount: annualConcession,
                        // Convention: fee for year Y is due at the
                        // anniversary of contract start in year Y. If
                        // start has no day-month component we fall
                        // back to Jan 1.
                        due: startDt
                          ? isoLocal(
                              new Date(
                                y,
                                startDt.getMonth(),
                                startDt.getDate(),
                              ),
                            )
                          : `${y}-01-01`,
                        paid: !!pay,
                        paidDate: pay?.latestDate || undefined,
                        paidAmount: pay?.amount,
                        barcode: pay?.barcode,
                        paymentRef: pay?.ref,
                      });
                    }
                    if (annualFund > 0) {
                      yearRows.push({
                        key: `fund-${y}`,
                        year: y,
                        label: lb.feeFund,
                        amount: annualFund,
                        due: `${y}-12-31`,
                        paid: false,
                      });
                    }
                  }
                  if (closureAmt > 0 && endYear != null) {
                    yearRows.push({
                      key: `closure-${endYear}`,
                      year: endYear,
                      label: lb.feeClosure,
                      amount: closureAmt,
                      due: endDt ? isoLocal(endDt) : endRaw,
                      paid: false,
                    });
                  }
                  // Surface concession payments for years that have no expected
                  // billing row (out-of-range years, or years where the project
                  // carries no annual concession value) so paid money is never
                  // hidden from the officer.
                  const concessionYearsWithRow = new Set(
                    yearRows
                      .filter(
                        (r) => r.key.startsWith("concession") && r.year != null,
                      )
                      .map((r) => r.year as number),
                  );
                  for (const [y, pay] of concessionPaidByYear) {
                    if (concessionYearsWithRow.has(y)) continue;
                    yearRows.push({
                      key: `concession-${y}`,
                      year: y,
                      label: lb.feeConcession,
                      amount: 0,
                      due: "—",
                      paid: true,
                      paidDate: pay.latestDate || undefined,
                      paidAmount: pay.amount,
                      barcode: pay.barcode,
                      paymentRef: pay.ref,
                    });
                  }
                } else {
                  // Fallback — no contract dates available.
                  yearRows.push(
                    {
                      key: "concession",
                      year: null,
                      label: lb.feeConcession,
                      amount: annualConcession,
                      due:
                        project.contractStart ||
                        project.feeDueDate ||
                        "—",
                      paid: concessionPaidSummary.count > 0,
                      paidDate: concessionPaidSummary.latestDate || undefined,
                      paidAmount:
                        concessionPaidSummary.count > 0
                          ? concessionPaidSummary.amount
                          : undefined,
                    },
                    {
                      key: "fund",
                      year: null,
                      label: lb.feeFund,
                      amount: annualFund,
                      due: project.fundDueDate || "—",
                      paid: false,
                    },
                    {
                      key: "closure",
                      year: null,
                      label: lb.feeClosure,
                      amount: closureAmt,
                      due: project.closureDueDate || "—",
                      paid: false,
                    },
                  );
                }

                // Group by year for the segmented display.
                const rowsByYear = new Map<number | string, FeeRow[]>();
                for (const r of yearRows) {
                  const k = r.year ?? "ບໍ່ລະບຸປີ";
                  const arr = rowsByYear.get(k) ?? [];
                  arr.push(r);
                  rowsByYear.set(k, arr);
                }

                const totalDue = yearRows.reduce(
                  (s, r) => s + (r.paid ? 0 : r.amount),
                  0,
                );
                const totalPaid = yearRows.reduce(
                  (s, r) => s + (r.paid ? (r.paidAmount ?? r.amount) : 0),
                  0,
                );
                // Earliest year we hold a real concession payment for this TIN.
                // Years before it have no payment data, so an unpaid row there
                // is "unknown", not "overdue" (avoids a wall of false red).
                const concPaymentYears = Array.from(
                  concessionPaidByYear.keys(),
                );
                const firstConcessionPaymentYear = concPaymentYears.length
                  ? Math.min(...concPaymentYears)
                  : null;
                // Does this row sit within our payment-data coverage window?
                const isDataCovered = (r: FeeRow) => {
                  if (!r.key.startsWith("concession")) return true;
                  if (r.year == null) return true;
                  if (firstConcessionPaymentYear == null) return false;
                  return r.year >= firstConcessionPaymentYear;
                };
                const overdueCount = yearRows.filter(
                  (r) =>
                    !r.paid &&
                    r.due !== "—" &&
                    new Date(r.due) < today &&
                    isDataCovered(r),
                ).length;
                const fullyPaid = totalDue <= 0;

                // Per-row status resolver — returns a status, label,
                // and tailwind classes that drive the left status bar
                // + chip on each fee card.
                const statusFor = (r: FeeRow, dataCovered = true) => {
                  if (r.paid) {
                    return {
                      kind: "paid" as const,
                      bar: "bg-emerald-500",
                      chip: "bg-emerald-100 text-emerald-700 border-emerald-200",
                      icon: CheckCircle2Icon,
                      labelLo: "ຊຳລະແລ້ວ",
                      labelEn: "Paid",
                    };
                  }
                  // Unpaid year that predates our payment records for this TIN
                  // → we genuinely don't know its status; show neutral "no data"
                  // rather than a misleading red "overdue".
                  if (!dataCovered) {
                    return {
                      kind: "no_data" as const,
                      bar: "bg-slate-200",
                      chip: "bg-slate-100 text-slate-400 border-slate-200 dark:border-[#2d3348]",
                      icon: InfoIcon,
                      labelLo: "ບໍ່ມີຂໍ້ມູນການຊຳລະ",
                      labelEn: "No payment data",
                    };
                  }
                  if (r.due !== "—") {
                    const dueDt = new Date(r.due);
                    if (!Number.isNaN(dueDt.getTime())) {
                      const diffDays = Math.floor(
                        (dueDt.getTime() - today.getTime()) /
                          (1000 * 60 * 60 * 24),
                      );
                      if (diffDays < 0) {
                        return {
                          kind: "overdue" as const,
                          bar: "bg-red-500",
                          chip: "bg-red-100 text-red-700 border-red-200",
                          icon: AlertTriangleIcon,
                          labelLo: `ເລີຍກຳນົດ ${Math.abs(diffDays)} ມື້`,
                          labelEn: `Overdue ${Math.abs(diffDays)} days`,
                        };
                      }
                      if (diffDays <= 30) {
                        return {
                          kind: "due_soon" as const,
                          bar: "bg-amber-500",
                          chip: "bg-amber-100 text-amber-700 border-amber-200",
                          icon: ClockIcon,
                          labelLo: `ໃກ້ຄົບກຳນົດ ${diffDays} ມື້`,
                          labelEn: `Due in ${diffDays} days`,
                        };
                      }
                    }
                  }
                  return {
                    kind: "unpaid" as const,
                    bar: "bg-slate-300",
                    chip: "bg-slate-100 text-slate-700 border-slate-200 dark:border-[#2d3348]",
                    icon: ClockIcon,
                    labelLo: "ຍັງບໍ່ຊຳລະ",
                    labelEn: "Not yet paid",
                  };
                };

                return (
                  <div className="flex flex-col gap-5">
                    {/* ── Contract period banner — answers "ປີໃດ?" at a
                        glance before the user even scrolls. ── */}
                    {(startYear != null || endYear != null) && (
                      <div className="rounded-2xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#f8f7ff]/60 px-4 py-3 flex flex-wrap items-center gap-4">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="size-4 text-[#4f46e5]" />
                          <span className="text-[11px] text-[#64748b]">
                            {lang === "lo" ? "ໄລຍະສັນຍາ" : "Contract Period"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-semibold tabular-nums">
                          <span className="text-[#1e293b] dark:text-white">
                            {startYear ?? "—"}
                          </span>
                          <span className="text-[#94a3b8]">→</span>
                          <span className="text-[#1e293b] dark:text-white">
                            {endYear ?? "—"}
                          </span>
                          {startYear != null && endYear != null && (
                            <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-bold">
                              {endYear - startYear + 1}{" "}
                              {lang === "lo" ? "ປີ" : "yrs"}
                            </span>
                          )}
                        </div>
                        {startYear != null && endYear != null && (
                          <div className="flex items-center gap-2 ml-auto">
                            <span className="text-[11px] text-[#64748b]">
                              {lang === "lo" ? "ປີປັດຈຸບັນ" : "Current year"}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-xs font-bold tabular-nums">
                              {currentYear}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* ── Summary cards ── */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                        <p className="text-[11px] text-[#94a3b8]">
                          {t(lb.finTotalDue, lang)}
                        </p>
                        <p className="text-lg font-bold text-[#dc2626] mt-0.5 tabular-nums">
                          {fmtLAKFull(totalDue)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] tabular-nums">
                          {fmtUSDFull(totalDue / USD_TO_LAK)}
                        </p>
                      </Card>
                      <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                        <p className="text-[11px] text-[#94a3b8]">
                          {t(lb.finTotalPaid, lang)}
                        </p>
                        <p className="text-lg font-bold text-[#059669] mt-0.5 tabular-nums">
                          {fmtLAKFull(totalPaid)}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] tabular-nums">
                          {fmtUSDFull(totalPaid / USD_TO_LAK)}
                        </p>
                      </Card>
                      <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                        <p className="text-[11px] text-[#94a3b8]">
                          {lang === "lo" ? "ເລີຍກຳນົດ" : "Overdue"}
                        </p>
                        <p className="text-lg font-bold text-[#dc2626] mt-0.5 tabular-nums">
                          {formatNumber(overdueCount)}{" "}
                          <span className="text-xs font-normal text-[#94a3b8]">
                            {lang === "lo" ? "ລາຍການ" : "items"}
                          </span>
                        </p>
                      </Card>
                      <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                        <p className="text-[11px] text-[#94a3b8]">
                          {t(lb.finStatusTitle, lang)}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${fullyPaid ? "bg-[#ecfdf5] text-[#059669]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                        >
                          {fullyPaid ? (
                            <CheckCircle2Icon className="w-3.5 h-3.5" />
                          ) : (
                            <ClockIcon className="w-3.5 h-3.5" />
                          )}
                          {fullyPaid
                            ? t(lb.finFullyPaid, lang)
                            : t(lb.finOutstanding, lang)}
                        </span>
                      </Card>
                    </div>

                    {/* ── 3 fee sections — Concession / Fund / Closure ──
                        The previous "per-year mixed" view interleaved
                        all three fee types in the same card per year.
                        Per the user's request, each fee type now has
                        its own dedicated sub-section with a header,
                        scoped summary chips, scoped per-year rows, and
                        the section's own "Create Notice" button. */}
                    {(() => {
                      type FeeSection = {
                        key: "concession" | "fund" | "closure";
                        nameLo: string;
                        nameEn: string;
                        accent: string;
                        accentBg: string;
                        rows: FeeRow[];
                        noticeAction?: "concession" | "fund";
                        noticeBtnLabelLo?: string;
                        noticeBtnLabelEn?: string;
                      };

                      const concessionRows = yearRows
                        .filter((r) => r.key.startsWith("concession"))
                        .sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
                      const fundRows = yearRows.filter((r) =>
                        r.key.startsWith("fund"),
                      );
                      const closureRows = yearRows.filter((r) =>
                        r.key.startsWith("closure"),
                      );

                      const sections: FeeSection[] = [
                        {
                          key: "concession",
                          nameLo: "ຄ່າສຳປະທານ",
                          nameEn: "Concession Fee",
                          accent: "#4f46e5",
                          accentBg: "#eef2ff",
                          rows: concessionRows,
                          noticeAction: "concession",
                          noticeBtnLabelLo: "ສ້າງໜັງສືແຈ້ງ",
                          noticeBtnLabelEn: "Create Notice",
                        },
                        {
                          key: "fund",
                          nameLo: "ຄ່າຮ່ວງທຶນ",
                          nameEn: "Fund Fee",
                          accent: "#0891b2",
                          accentBg: "#ecfeff",
                          rows: fundRows,
                          noticeAction: "fund",
                          noticeBtnLabelLo: "ສ້າງໜັງສືແຈ້ງ",
                          noticeBtnLabelEn: "Create Notice",
                        },
                        {
                          key: "closure",
                          nameLo: "ຄ່າປິດບໍ່",
                          nameEn: "Closure Fund",
                          accent: "#ea580c",
                          accentBg: "#fff7ed",
                          rows: closureRows,
                        },
                      ];

                      return (
                        <div className="flex flex-col gap-5">
                          {sections.map((sec) => {
                            const sectionDue = sec.rows.reduce(
                              (s, r) => s + (r.paid ? 0 : r.amount),
                              0,
                            );
                            const sectionPaid = sec.rows.reduce(
                              (s, r) => s + (r.paid ? (r.paidAmount ?? r.amount) : 0),
                              0,
                            );
                            const sectionOverdue = sec.rows.filter(
                              (r) =>
                                !r.paid &&
                                r.due !== "—" &&
                                new Date(r.due) < today &&
                                isDataCovered(r),
                            ).length;

                            return (
                              <Card
                                key={sec.key}
                                className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                                data-testid={`fee-section-${sec.key}`}
                              >
                                {/* Section header */}
                                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className="size-9 rounded-xl flex items-center justify-center shrink-0"
                                      style={{ background: sec.accentBg }}
                                    >
                                      <DollarSignIcon
                                        className="size-4.5"
                                        style={{ color: sec.accent }}
                                      />
                                    </span>
                                    <div className="min-w-0">
                                      <h3 className="text-base font-bold text-[#1e293b] dark:text-white">
                                        {lang === "lo" ? sec.nameLo : sec.nameEn}
                                      </h3>
                                      <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px]">
                                        {sec.key === "concession" &&
                                          concessionFeePayments.length > 0 && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#059669] font-semibold">
                                              <CheckCircle2Icon className="size-3" />
                                              {lang === "lo"
                                                ? `ຂໍ້ມູນຈ່າຍຈິງ ${formatNumber(concessionFeePayments.length)} ລາຍການ`
                                                : `${concessionFeePayments.length} real payments`}
                                            </span>
                                          )}
                                        {sectionPaid > 0 && (
                                          <span className="text-[#059669] font-semibold tabular-nums">
                                            {lang === "lo" ? "ຊຳລະ" : "Paid"}:{" "}
                                            {fmtLAKShort(sectionPaid)}
                                          </span>
                                        )}
                                        {sectionDue > 0 && (
                                          <span className="text-[#dc2626] font-semibold tabular-nums">
                                            {lang === "lo" ? "ຄ້າງ" : "Due"}:{" "}
                                            {fmtLAKShort(sectionDue)}
                                          </span>
                                        )}
                                        {sectionOverdue > 0 && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] font-semibold">
                                            <AlertTriangleIcon className="size-3" />
                                            {sectionOverdue}{" "}
                                            {lang === "lo"
                                              ? "ເລີຍກຳນົດ"
                                              : "overdue"}
                                          </span>
                                        )}
                                        {sec.rows.length === 0 && (
                                          <span className="text-[#94a3b8]">
                                            {lang === "lo"
                                              ? "ບໍ່ມີຂໍ້ມູນ"
                                              : "No data"}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  {sec.noticeAction && sec.rows.length > 0 && (
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        openBillingNoticeForm(
                                          sec.noticeAction as
                                            | "concession"
                                            | "fund",
                                        )
                                      }
                                      className="h-9 gap-1.5 rounded-xl px-3 text-[12px] font-semibold text-white shadow-none shrink-0"
                                      style={{
                                        background: sec.accent,
                                      }}
                                      data-testid={`btn-create-${sec.key}-notice`}
                                    >
                                      <FileTextIcon className="size-3.5" />
                                      {lang === "lo"
                                        ? sec.noticeBtnLabelLo
                                        : sec.noticeBtnLabelEn}
                                    </Button>
                                  )}
                                </div>

                                {/* Per-year rows scoped to this fee */}
                                {sec.rows.length === 0 ? (
                                  <div className="rounded-xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] p-6 text-center text-xs text-[#94a3b8]">
                                    {lang === "lo"
                                      ? "ບໍ່ມີຂໍ້ມູນຄ່າທຳນຽມສຳລັບລາຍການນີ້"
                                      : "No records for this fee type"}
                                  </div>
                                ) : (
                                  <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
                                    {sec.rows.map((r) => {
                                      const st = statusFor(r, isDataCovered(r));
                                      const StatusIcon = st.icon;
                                      const yearLabel =
                                        r.year != null
                                          ? String(r.year)
                                          : lang === "lo"
                                            ? "ບໍ່ລະບຸປີ"
                                            : "Unspecified";
                                      const isCurrent =
                                        r.year != null &&
                                        r.year === currentYear;
                                      return (
                                        <div
                                          key={r.key}
                                          className="relative grid grid-cols-12 gap-3 items-center px-4 py-3 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                                          data-testid={`fee-row-${r.key}`}
                                        >
                                          {/* Left status bar */}
                                          <div
                                            className={`absolute left-0 top-2 bottom-2 w-1 rounded-r ${st.bar}`}
                                            aria-hidden
                                          />
                                          {/* Year */}
                                          <div className="col-span-12 sm:col-span-3 flex items-center gap-1.5 pl-2">
                                            <span className="text-[10px] text-[#94a3b8] uppercase tracking-wide">
                                              {lang === "lo" ? "ປີ" : "Year"}
                                            </span>
                                            <span className="text-sm font-bold tabular-nums text-[#1e293b] dark:text-white">
                                              {yearLabel}
                                            </span>
                                            {isCurrent && (
                                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[9px] font-bold">
                                                {lang === "lo"
                                                  ? "ປັດຈຸບັນ"
                                                  : "Now"}
                                              </span>
                                            )}
                                          </div>
                                          {/* Amount — expected billing + actual
                                              paid, both LAK with USD secondary */}
                                          <div className="col-span-6 sm:col-span-3">
                                            {r.amount > 0 ? (
                                              <>
                                                <span className="block text-sm font-bold tabular-nums text-[#1e293b] dark:text-white">
                                                  {fmtLAKFull(r.amount)}
                                                </span>
                                                <span className="block text-[10px] text-[#94a3b8] tabular-nums">
                                                  {fmtUSDFull(
                                                    r.amount / USD_TO_LAK,
                                                  )}
                                                </span>
                                              </>
                                            ) : (
                                              !r.paid && (
                                                <span className="block text-sm font-bold text-[#94a3b8]">
                                                  —
                                                </span>
                                              )
                                            )}
                                            {r.paid && r.paidAmount != null && (
                                              <>
                                                <span className="block text-xs font-semibold tabular-nums text-[#059669] mt-0.5">
                                                  {lang === "lo" ? "ຈ່າຍ" : "Paid"}{" "}
                                                  {fmtLAKFull(r.paidAmount)}
                                                </span>
                                                <span className="block text-[10px] text-[#94a3b8] tabular-nums">
                                                  {fmtUSDFull(
                                                    r.paidAmount / USD_TO_LAK,
                                                  )}
                                                </span>
                                              </>
                                            )}
                                          </div>
                                          {/* Due date + actual payment date */}
                                          <div className="col-span-6 sm:col-span-3 text-xs text-[#64748b] tabular-nums">
                                            <span className="block text-[10px] text-[#94a3b8] uppercase tracking-wide">
                                              {lang === "lo"
                                                ? "ກຳນົດຊຳລະ"
                                                : "Due"}
                                            </span>
                                            {r.due}
                                            {r.paid && r.paidDate && (
                                              <span className="block text-[11px] text-[#059669] mt-0.5">
                                                {lang === "lo" ? "ຈ່າຍ" : "Paid"}{" "}
                                                {formatLaoDate(r.paidDate) ||
                                                  r.paidDate}
                                              </span>
                                            )}
                                          </div>
                                          {/* Status + action */}
                                          <div className="col-span-12 sm:col-span-3 flex items-center justify-between sm:justify-end gap-2">
                                            <span
                                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium border ${st.chip}`}
                                            >
                                              <StatusIcon className="size-3" />
                                              {lang === "lo"
                                                ? st.labelLo
                                                : st.labelEn}
                                            </span>
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-[11px]"
                                              data-testid={`upload-proof-${r.key}`}
                                            >
                                              <UploadIcon className="w-3 h-3" />
                                              {lang === "lo"
                                                ? "ໃບຮັບ"
                                                : "Receipt"}
                                            </Button>
                                          </div>
                                          {/* Real payment metadata — barcode +
                                              reference (concession paid rows). */}
                                          {r.paid &&
                                            (r.barcode || r.paymentRef) && (
                                              <div className="col-span-12 flex flex-wrap items-center gap-x-3 gap-y-1 pl-2 text-[10px] text-[#94a3b8]">
                                                {r.barcode && (
                                                  <span className="font-mono text-[#d97706]">
                                                    {r.barcode}
                                                  </span>
                                                )}
                                                {r.paymentRef && (
                                                  <span
                                                    className="truncate max-w-[280px]"
                                                    title={r.paymentRef}
                                                  >
                                                    {r.paymentRef}
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </Card>
                            );
                          })}

                          {yearRows.length === 0 && (
                            <div className="rounded-2xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] p-8 text-center text-sm text-[#94a3b8]">
                              {lang === "lo"
                                ? "ບໍ່ມີຂໍ້ມູນຄ່າທຳນຽມສຳລັບໂຄງການນີ້"
                                : "No fee data available for this project"}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

            {/* ── Stock Balance — pulled from the Mineral Ledger ──── */}
            {tab === "stock-balance" && (
              <StockBalanceTab
                projectId={Number(id) || 0}
                companyId={
                  Number(project.companyId) ||
                  Number(projCompanyId) ||
                  undefined
                }
                lang={lang}
                onOpenLedger={() => {
                  const qs = new URLSearchParams();
                  if (Number(id)) qs.set("projectId", String(Number(id)));
                  navigate(`/mineral-ledger?${qs.toString()}`);
                }}
              />
            )}

            {/* ── Production — Plan vs Actual + Drone + Monthly Eff. ── */}
            {tab === "production" && (
              <div className="space-y-4">
                <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {t(lb.tabProduction, lang)}
                      </h3>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        {t(lb.productionDesc, lang)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(
                          `/production-monitoring?company=${encodeURIComponent(companyName)}`,
                        )
                      }
                      className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm shrink-0"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                      {t(lb.openProduction, lang)}
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <ProductionPlaceholderTile
                      title={t(lb.planVsActual, lang)}
                      icon={ActivityIcon}
                      iconBg="bg-[#eef2ff]"
                      iconColor="text-[#4f46e5]"
                      caption={t(
                        {
                          lo: "ຂໍ້ມູນແຜນຈະຖືກດຶງຈາກໂມດູນ Quota + Production",
                          en: "Pulled from Quota + Production modules",
                        },
                        lang,
                      )}
                    />
                    <ProductionPlaceholderTile
                      title={t(lb.droneSurvey, lang)}
                      icon={CameraIcon}
                      iconBg="bg-[#fef3c7]"
                      iconColor="text-[#d97706]"
                      caption={t(
                        {
                          lo: "ປະລິມານທີ່ AI ປະເມີນຈາກ Drone Survey",
                          en: "AI-estimated volumes from Drone Survey",
                        },
                        lang,
                      )}
                    />
                    <ProductionPlaceholderTile
                      title={t(lb.monthlyEfficiency, lang)}
                      icon={GaugeIcon}
                      iconBg="bg-[#dcfce7]"
                      iconColor="text-[#059669]"
                      caption={t(
                        {
                          lo: "ປະສິດທິພາບ (Actual / Plan) ລາຍເດືອນ",
                          en: "Actual / Plan ratio per month",
                        },
                        lang,
                      )}
                    />
                  </div>
                </Card>
              </div>
            )}

            {/* ── GIS — boundary + WIM/CCTV markers ──────────────── */}
            {tab === "gis" && (
              <div className="space-y-4">
                <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                  <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                        {t(lb.boundaryMap, lang)}
                      </h3>
                      <p className="text-xs text-[#94a3b8] mt-0.5">
                        {t(lb.gisDesc, lang)}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/field-maps?project=${id}`)}
                      className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm shrink-0"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                      {t({ lo: "ເປີດແຜນທີ່", en: "Open map" }, lang)}
                    </Button>
                  </div>
                  {/* Inline boundary preview using the polygon data we have */}
                  <BoundaryPreview project={project} lang={lang} />
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2 rounded-lg bg-[#eef2ff]">
                        <ScaleIcon className="w-4 h-4 text-[#4f46e5]" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                          {t(lb.wimPoints, lang)}
                        </h4>
                        <p className="text-[11px] text-[#94a3b8]">
                          {t(
                            {
                              lo: "ດຶງຈາກ WIM Weigh Station API",
                              en: "From the WIM Weigh Station API",
                            },
                            lang,
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[#94a3b8] text-center py-6 border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-xl">
                      {t(lb.comingSoon, lang)}
                    </p>
                  </Card>
                  <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2 rounded-lg bg-[#fef3c7]">
                        <CameraIcon className="w-4 h-4 text-[#d97706]" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                          {t(lb.cctvPoints, lang)}
                        </h4>
                        <p className="text-[11px] text-[#94a3b8]">
                          {t(
                            { lo: "ດຶງຈາກ CCTV Center", en: "From the CCTV Center" },
                            lang,
                          )}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/cctv-center`)}
                      className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm w-full justify-start"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                      {t({ lo: "ເປີດ CCTV Center", en: "Open CCTV Center" }, lang)}
                    </Button>
                  </Card>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Create fee-notice modal (ຄ່າສຳປະທານ / ຄ່າຮ່ວງທຶນ) ── */}
      {noticeFormTarget && (
        <NoticeFormModal
          state={noticeFormTarget}
          lang={lang}
          onClose={() => setNoticeFormTarget(null)}
          onConfirm={(draft) => issueNotice(draft)}
        />
      )}

      {/* ── Stockyard add/edit modal ──
          Same dialog handles both modes; the discriminator is
          `stockyardForm.id` — null = add, string = edit. The mutation
          decides POST vs PUT based on that id. */}
      <Dialog
        open={stockyardForm !== null}
        onOpenChange={(open) => {
          if (!open && !stockyardSaveMutation.isPending) setStockyardForm(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {stockyardForm?.id
                ? lang === "lo"
                  ? "ແກ້ໄຂລານພັກແຮ່ທາດ"
                  : "Edit stockyard"
                : lang === "lo"
                  ? "ເພີ່ມລານພັກແຮ່ທາດ"
                  : "Add stockyard"}
            </DialogTitle>
          </DialogHeader>
          {stockyardForm && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3 py-2">
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo" ? "ຊື່ລານພັກແຮ່ທາດ *" : "Stockyard name *"}
                </label>
                <input
                  type="text"
                  value={stockyardForm.name}
                  onChange={(e) =>
                    setStockyardForm({ ...stockyardForm, name: e.target.value })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/20"
                  data-testid="input-stockyard-name"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo" ? "ປະເພດລານພັກແຮ່ທາດ" : "Stockyard type"}
                </label>
                <select
                  value={stockyardForm.yardType}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      yardType: e.target.value,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none"
                  data-testid="select-stockyard-yard-type"
                >
                  <option value="ຢູ່ໃນເໝືອງ">ຢູ່ໃນເໝືອງ</option>
                  <option value="ຢູ່ນອກເໝືອງ">ຢູ່ນອກເໝືອງ</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo"
                    ? "ລັກສະນະການເປັນເຈົ້າຂອງ"
                    : "Ownership"}
                </label>
                <select
                  value={stockyardForm.ownership}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      ownership: e.target.value,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none"
                  data-testid="select-stockyard-ownership"
                >
                  <option value="ລານເຊົ່າ">ລານເຊົ່າ</option>
                  <option value="ລານຂອງຕົນເອງ">ລານຂອງຕົນເອງ</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo" ? "ທີ່ຕັ້ງ" : "Location"}
                </label>
                <input
                  type="text"
                  value={stockyardForm.location}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      location: e.target.value,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/20"
                  data-testid="input-stockyard-location"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo" ? "ຕຳແໜ່ງທີ່ຕັ້ງ (Google Maps URL)" : "Map URL"}
                </label>
                <input
                  type="url"
                  value={stockyardForm.mapUrl}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      mapUrl: e.target.value,
                    })
                  }
                  placeholder="https://www.google.com/maps/..."
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/20"
                  data-testid="input-stockyard-map-url"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo" ? "ຂະໜາດ (Hectare)" : "Size (Hectare)"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={stockyardForm.sizeHectare}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      sizeHectare: e.target.value,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/20"
                  data-testid="input-stockyard-size"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#64748b] mb-1 block">
                  {lang === "lo"
                    ? "ປະລິມານທີ່ສາມາດຈັດເກັບໄດ້ (ໂຕນ)"
                    : "Storage capacity (tons)"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={stockyardForm.capacityTons}
                  onChange={(e) =>
                    setStockyardForm({
                      ...stockyardForm,
                      capacityTons: e.target.value,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm focus:border-[#4f46e5] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/20"
                  data-testid="input-stockyard-capacity"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setStockyardForm(null)}
              disabled={stockyardSaveMutation.isPending}
            >
              {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
            </Button>
            <Button
              type="button"
              onClick={() =>
                stockyardForm && stockyardSaveMutation.mutate(stockyardForm)
              }
              disabled={
                !stockyardForm ||
                !stockyardForm.name.trim() ||
                stockyardSaveMutation.isPending
              }
              data-testid="button-save-stockyard"
            >
              {stockyardSaveMutation.isPending
                ? lang === "lo"
                  ? "ກຳລັງບັນທຶກ..."
                  : "Saving..."
                : lang === "lo"
                  ? "ບັນທຶກ"
                  : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Stockyard delete confirm ── */}
      <AlertDialog
        open={stockyardDel !== null}
        onOpenChange={(open) => {
          if (!open && !stockyardDeleteMutation.isPending) setStockyardDel(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {lang === "lo"
                ? "ຢືນຢັນການລົບລານພັກແຮ່ທາດ"
                : "Confirm delete stockyard"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {lang === "lo"
                ? `ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບ "${stockyardDel?.name || "—"}" ? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.`
                : `Are you sure you want to delete "${stockyardDel?.name || "—"}"? This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={stockyardDeleteMutation.isPending}>
              {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (stockyardDel)
                  stockyardDeleteMutation.mutate(stockyardDel.id);
              }}
              disabled={stockyardDeleteMutation.isPending}
              className="bg-[#dc2626] hover:bg-[#b91c1c] text-white"
              data-testid="button-confirm-delete-stockyard"
            >
              {stockyardDeleteMutation.isPending
                ? lang === "lo"
                  ? "ກຳລັງລົບ..."
                  : "Deleting..."
                : lang === "lo"
                  ? "ລົບ"
                  : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Delete project confirmation ── */}
      {showDeleteConfirm && project && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() =>
            !deleteMutation.isPending && setShowDeleteConfirm(false)
          }
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-lg mb-2">
                {t(lb.confirmDeleteTitle, lang)}
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                {t(lb.confirmDeleteQ, lang)}
              </p>
              <p className="text-sm text-[#202020] dark:text-white font-bold mb-4 break-words px-3">
                {projectName}
              </p>
              <p className="text-[12px] text-[#94a3b8] mb-5">
                {t(lb.confirmDeleteIrreversible, lang)}
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => setShowDeleteConfirm(false)}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                >
                  <XIcon className="size-4 mr-1.5" />
                  {t(lb.confirmCancel, lang)}
                </Button>
                <button
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                  data-testid="btn-confirm-delete-project"
                >
                  <Trash2Icon className="size-4" />
                  {deleteMutation.isPending
                    ? t(lb.deletingMsg, lang)
                    : t(lb.confirmDeleteAction, lang)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Helpers used by the 6-tab Command Center
// ════════════════════════════════════════════════════════════════════

// ── Stock Balance tab ─────────────────────────────────────────────────
// Pulls the four headline KPIs and per-mineral breakdown from the central
// Mineral Ledger API, scoped to this project's companyId + projectId.
function StockBalanceTab({
  projectId,
  companyId,
  lang,
  onOpenLedger,
}: {
  projectId: number;
  companyId?: number;
  lang: "lo" | "en";
  onOpenLedger: () => void;
}) {
  const summaryQ = useQuery<{ data: any }>({
    queryKey: ["projectStockBalance", projectId, companyId],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (companyId) qs.set("companyId", String(companyId));
      // The summary endpoint doesn't take projectId yet — companyId is
      // the closest filter. The breakdown table below shows aggregated
      // movements which we'll filter client-side when projectId data is
      // present.
      const r = await fetch(`/api/mineral-ledger/summary?${qs.toString()}`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to load stock balance");
      return r.json();
    },
    enabled: !!companyId,
  });

  const fmt = (n: number) =>
    Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });
  const d = summaryQ.data?.data ?? {
    totalStockVerified: 0,
    inTransit: 0,
    quotaBalance: 0,
    availableForDistribution: 0,
    byMineral: [] as any[],
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <p className="text-xs text-[#94a3b8]">
          {lang === "lo"
            ? "ດຶງຂໍ້ມູນຈາກບັນຊີແຮ່ທາດກາງ ສະເພາະໂຄງການນີ້"
            : "Pulled from the central Mineral Ledger, scoped to this project"}
        </p>
        <Button
          variant="outline"
          onClick={onOpenLedger}
          className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
        >
          <ExternalLinkIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
          {lang === "lo" ? "ເບິ່ງ Ledger ທັງໝົດ" : "View full ledger"}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StockKpiCard
          label={lang === "lo" ? "ສະຕັອກກວດສອບແລ້ວ" : "Total Stock (Verified)"}
          value={fmt(d.totalStockVerified)}
          sub={lang === "lo" ? "ໂຕນ" : "tons"}
          icon={PackageIcon}
          iconBg="bg-[#eef2ff]"
          iconColor="text-[#4f46e5]"
          loading={summaryQ.isLoading}
        />
        <StockKpiCard
          label={lang === "lo" ? "ກຳລັງເຄື່ອນຍ້າຍ" : "In-Transit"}
          value={fmt(d.inTransit)}
          sub={lang === "lo" ? "ໂຕນ" : "tons"}
          icon={TruckIcon}
          iconBg="bg-[#fef3c7]"
          iconColor="text-[#d97706]"
          loading={summaryQ.isLoading}
        />
        <StockKpiCard
          label={lang === "lo" ? "ໂຄຕາທີ່ຍັງເຫລືອ" : "Quota Balance"}
          value={fmt(d.quotaBalance)}
          sub={lang === "lo" ? "ໂຕນ (ປີປະຈຸບັນ)" : "tons (current year)"}
          icon={GaugeIcon}
          iconBg="bg-[#e0f2fe]"
          iconColor="text-[#0284c7]"
          loading={summaryQ.isLoading}
        />
        <StockKpiCard
          label={lang === "lo" ? "ພ້ອມຈຳໜ່າຍ" : "Available for Distribution"}
          value={fmt(d.availableForDistribution)}
          sub={lang === "lo" ? "ໂຕນ" : "tons"}
          icon={CoinsIcon}
          iconBg="bg-[#dcfce7]"
          iconColor="text-[#059669]"
          loading={summaryQ.isLoading}
        />
      </div>

      {/* Per-mineral breakdown */}
      <Card className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
        <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3">
          {lang === "lo" ? "ຈຳແນກຕາມປະເພດແຮ່" : "By mineral type"}
        </h4>
        {summaryQ.isLoading ? (
          <p className="text-sm text-[#94a3b8] py-6 text-center">
            {lang === "lo" ? "ກຳລັງໂຫລດ..." : "Loading..."}
          </p>
        ) : (d.byMineral ?? []).length === 0 ? (
          <p className="text-sm text-[#94a3b8] py-6 text-center">
            {lang === "lo"
              ? "ບໍ່ມີລາຍການໃນ Ledger ສຳລັບໂຄງການນີ້"
              : "No ledger entries for this project yet"}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium text-xs">
                    {lang === "lo" ? "ປະເພດແຮ່" : "Mineral"}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium text-xs">
                    {lang === "lo" ? "ເຂົ້າ (IN)" : "Qty In"}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium text-xs">
                    {lang === "lo" ? "ອອກ (OUT)" : "Qty Out"}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium text-xs">
                    {lang === "lo" ? "ຄົງເຫລືອ" : "Stock"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(d.byMineral ?? []).map((row: any, i: number) => (
                  <tr
                    key={i}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                  >
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#e2e8f0]">
                      {row.mineralType}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#16a34a] font-semibold">
                      +{fmt(row.qtyIn)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#dc2626] font-semibold">
                      −{fmt(row.qtyOut)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-[#1e293b] dark:text-white font-semibold">
                      {fmt(row.stock)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function StockKpiCard({
  label,
  value,
  sub,
  icon: Icon,
  iconBg,
  iconColor,
  loading,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: any;
  iconBg: string;
  iconColor: string;
  loading?: boolean;
}) {
  return (
    <Card className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-[#94a3b8] truncate">{label}</p>
          {loading ? (
            <div className="mt-1.5 h-6 w-24 bg-[#f1f5f9] rounded animate-pulse" />
          ) : (
            <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5 truncate">
              {value}
            </p>
          )}
          {sub && (
            <p className="text-[10px] text-[#94a3b8] mt-0.5 truncate">{sub}</p>
          )}
        </div>
        <div className={`p-2 rounded-lg ${iconBg} shrink-0`}>
          <Icon className={`w-5 h-5 ${iconColor}`} />
        </div>
      </div>
    </Card>
  );
}

// ── Production placeholder tile ───────────────────────────────────────
function ProductionPlaceholderTile({
  title,
  icon: Icon,
  iconBg,
  iconColor,
  caption,
}: {
  title: string;
  icon: any;
  iconBg: string;
  iconColor: string;
  caption: string;
}) {
  return (
    <div className="p-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="flex items-center gap-3 mb-2">
        <div className={`p-2 rounded-lg ${iconBg}`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
        <h4 className="text-sm font-semibold text-[#1e293b] dark:text-white">
          {title}
        </h4>
      </div>
      <p className="text-[11px] text-[#94a3b8]">{caption}</p>
    </div>
  );
}

// ── Boundary preview ──────────────────────────────────────────────────
// Renders a lightweight inline preview of the project polygon. Uses
// pure SVG so we don't pull Leaflet for a quick snapshot — clicking the
// "Open map" button takes the user to /field-maps for the full Leaflet
// view. Falls back to a centroid pin if no polygon is available.
function BoundaryPreview({ project, lang }: { project: any; lang: "lo" | "en" }) {
  const polygon = project?.polygon?.coordinates?.[0] as
    | [number, number][]
    | undefined;
  if (!polygon || polygon.length < 3) {
    return (
      <div className="rounded-xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] p-8 text-center">
        <MapPinIcon className="w-6 h-6 text-[#94a3b8] mx-auto mb-2" />
        <p className="text-xs text-[#94a3b8]">
          {lang === "lo"
            ? "ບໍ່ມີຂໍ້ມູນຂອບເຂດສຳປະທານ"
            : "No boundary coordinates available"}
        </p>
        {(project?.longitude || project?.latitude) && (
          <p className="text-[11px] text-[#1e293b] dark:text-white mt-2 font-mono">
            {project.latitude}, {project.longitude}
          </p>
        )}
      </div>
    );
  }

  // Normalize coords to a viewBox.
  const lngs = polygon.map((p) => p[0]);
  const lats = polygon.map((p) => p[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const w = maxLng - minLng || 1;
  const h = maxLat - minLat || 1;
  const pad = 0.1;
  const vbX = minLng - w * pad;
  const vbY = minLat - h * pad;
  const vbW = w * (1 + pad * 2);
  const vbH = h * (1 + pad * 2);
  // Path uses inverted Y so north appears at the top.
  const points = polygon
    .map((p) => `${p[0]},${vbY + vbH - (p[1] - vbY)}`)
    .join(" ");

  return (
    <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden bg-[#f0f9ff]">
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-[280px]"
        preserveAspectRatio="xMidYMid meet"
      >
        <polygon
          points={points}
          fill="rgba(79, 70, 229, 0.15)"
          stroke="#4f46e5"
          strokeWidth={Math.max(vbW, vbH) * 0.005}
        />
      </svg>
      <div className="flex items-center justify-between px-4 py-2 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[11px] text-[#64748b]">
        <span>
          {lang === "lo" ? "ຈຸດ" : "Vertices"}: {polygon.length}
        </span>
        <span className="font-mono">
          {project.latitude || ((minLat + maxLat) / 2).toFixed(4)},{" "}
          {project.longitude || ((minLng + maxLng) / 2).toFixed(4)}
        </span>
      </div>
    </div>
  );
}
