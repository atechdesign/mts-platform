import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { NumberInput } from "@/components/NumberInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DollarSignIcon,
  ShipIcon,
  BuildingIcon,
  PlusIcon,
  SearchIcon,
  FilterIcon,
  TrendingUpIcon,
  CheckCircle2Icon,
  ClockIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CircleDotIcon,
  CircleIcon,
  XCircleIcon,
  ArrowRightIcon,
  UserIcon,
  XIcon,
  ListIcon,
  PieChartIcon,
  SlidersHorizontalIcon,
  DownloadIcon,
  CheckIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { useSalesDeclarations } from "@/hooks/api/useSalesData";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { formatNumber } from "@/lib/utils";

const COLUMN_SETTINGS_KEY = "mts_sales_decl_columns_v1";
const PAGE_SIZE_OPTIONS = [10, 30, 50, 0];

const DEFAULT_MINERALS = [
  { id: "gold", name: { lo: "ທອງຄຳ", en: "Gold" } },
  { id: "copper", name: { lo: "ທອງແດງ", en: "Copper" } },
  { id: "iron", name: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" } },
  { id: "coal", name: { lo: "ຖ່ານຫີນ", en: "Coal" } },
  { id: "zinc", name: { lo: "ສັງກະສີ", en: "Zinc" } },
];

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  pageTitle: { lo: "ກວດຄຸນນະພາບແຮ່ທາດ", en: "Mineral Quality Control" },
  pageDesc: {
    lo: "ກວດສອບຄຸນນະພາບ ປະລິມານ ລາຄາ ແລະ ລາຍລະອຽດການຂົນສົ່ງຂອງແຮ່ທາດ",
    en: "Review mineral quality, quantity, pricing, and shipment details",
  },
  breadHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadMining: { lo: "ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ", en: "Mineral & Mining" },
  breadSales: { lo: "ກວດຄຸນນະພາບແຮ່ທາດ", en: "Mineral Quality Control" },
  listView: { lo: "ລາຍການ", en: "List" },
  summaryView: { lo: "ສະຫຼຸບ", en: "Summary" },
  newDeclaration: { lo: "ການກວດຄຸນນະພາບໃໝ່", en: "New Quality Review" },
  createBtn: { lo: "ສ້າງການກວດຄຸນນະພາບ", en: "New Quality Review" },
  mineralType: { lo: "ປະເພດແຮ່ທາດ", en: "Mineral Type" },
  volumeSold: { lo: "ປະລິມານຂາຍ (MT)", en: "Volume Sold (MT)" },
  buyerType: { lo: "ປະເພດຜູ້ຊື້", en: "Buyer Type" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  buyerName: { lo: "ຊື່ຜູ້ຊື້", en: "Buyer Name" },
  price: { lo: "ລາຄາ (USD/MT)", en: "Price (USD/MT)" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  shipmentId: { lo: "ລະຫັດການຂົນສົ່ງ", en: "Shipment ID" },
  submit: { lo: "ສົ່ງກວດ", en: "Submit Review" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  date: { lo: "ອັບເດດລ່າສຸດ", en: "Last Updated" },
  status: { lo: "ສະຖານະ", en: "Status" },
  pending: { lo: "ລໍຖ້າອະນຸມັດ", en: "Pending Approval" },
  confirmed: { lo: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍແລ້ວ", en: "Declaration Issued" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  totalDeclarations: {
    lo: "ລາຍການກວດຄຸນນະພາບທັງໝົດ",
    en: "All Quality Reviews",
  },
  totalSales: { lo: "ຍອດຂາຍລວມ", en: "Total Sales" },
  domesticSales: { lo: "ຂາຍພາຍໃນ", en: "Domestic Sales" },
  exportSales: { lo: "ຂາຍສົ່ງອອກ", en: "Export Sales" },
  declarations: { lo: "ລາຍການກວດ", en: "Reviews" },
  monthlySales: { lo: "ການຂາຍລາຍເດືອນ", en: "Monthly Sales" },
  salesByMineral: { lo: "ຂາຍຕາມປະເພດ", en: "Sales by Mineral" },
  selectMineral: { lo: "ເລືອກແຮ່ທາດ", en: "Select Mineral" },
  selectBuyer: { lo: "ເລືອກປະເພດ", en: "Select Type" },
  // Filter label dictionary — used as both the placeholder when the
  // dropdown is empty and as the prefix when nothing is selected. The
  // labels carry their own "all" semantics now so the trigger reads
  // as a clean noun phrase (e.g. ສະຖານະທັງໝົດ) rather than the older
  // "ສະຖານະ: ທັງໝົດ" pattern.
  filterYear: { lo: "ວັນທີ", en: "Date" },
  filterMineral: { lo: "ແຮ່ທາດທັງໝົດ", en: "All Minerals" },
  filterStatus: { lo: "ສະຖານະທັງໝົດ", en: "All Statuses" },
  filterType: { lo: "ປະເພດການກວດ", en: "Review Type" },
  all: { lo: "ທັງໝົດ", en: "All" },
  aiChecker: { lo: "AI ກວດສອບ", en: "AI Checker" },
  trackAssign: { lo: "ຕິດຕາມ & ມອບໝາຍ", en: "Track & Assign" },
  noData: { lo: "ບໍ່ພົບຂໍ້ມູນ", en: "No records found" },
  showing: { lo: "ສະແດງ", en: "Showing" },
  of: { lo: "ຈາກ", en: "of" },
  view: { lo: "ເບິ່ງ", en: "View" },
  edit: { lo: "ແກ້ໄຂ", en: "Edit" },
  del: { lo: "ລຶບ", en: "Delete" },
  seq: { lo: "ລຳດັບ", en: "No." },
  manage: { lo: "ຈັດການ", en: "Manage" },
  columnSettings: { lo: "ຕັ້ງຄ່າຖັນ", en: "Columns" },
  columnSettingsTitle: { lo: "ຕັ້ງຄ່າການສະແດງຖັນ", en: "Column display settings" },
  columnSettingsHint: { lo: "ເປີດ/ປິດ ຖັນທີ່ຕ້ອງການສະແດງ", en: "Toggle which columns to show" },
  // ── New labels matching the 4-section create-form spec ──
  docNumber: { lo: "ເລກທີເອກະສານ", en: "Doc No." },
  miningLicense: { lo: "ໃບອະນຸຍາດຂຸດຄົ້ນ", en: "Mining License" },
  hsCode: { lo: "HS Code", en: "HS Code" },
  productType: { lo: "ປະເພດຜະລິດຕະພັນ", en: "Product Form" },
  grade: { lo: "Grade", en: "Grade" },
  transportMode: { lo: "ວິທີຂົນສົ່ງ", en: "Transport" },
  customsOffice: { lo: "ດ່ານສົ່ງອອກ", en: "Customs Office" },
  destinationCountry: { lo: "ປະເທດປາຍທາງ", en: "Destination" },
  contractNo: { lo: "ເລກສັນຍາ", en: "Contract No." },
  showAllCols: { lo: "ເປີດທັງໝົດ", en: "Show all" },
  hideAllCols: { lo: "ປິດທັງໝົດ", en: "Hide all" },
  download: { lo: "ດາວໂຫຼດ", en: "Download" },
  allItems: { lo: "ທັງໝົດ", en: "All" },
  items: { lo: "ລາຍການ", en: "items" },
};

const yearOf = (d: unknown) => String(d ?? "").match(/\d{4}/)?.[0] ?? "";

function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const variant =
    status === "confirmed"
      ? {
          cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
          label: t(lb.confirmed, lang),
        }
      : status === "rejected"
      ? {
          cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
          label: t(lb.rejected, lang),
        }
      : {
          cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
          label: t(lb.pending, lang),
        };
  return (
    <Badge className={`border-0 text-[10px] ${variant.cls}`}>
      {variant.label}
    </Badge>
  );
}

export function SalesDeclarationPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: salesResponse, isLoading, isError } = useSalesDeclarations();

  // ── Deep-link highlight: ?highlight=<id> scrolls the matching row
  // into view and pulses an indigo flash for ~2s so users coming in
  // from the Inbox / Activity feed can locate the record immediately.
  const [highlightId, setHighlightId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const sp = new URLSearchParams(window.location.search);
    return sp.get("highlight");
  });
  useEffect(() => {
    if (!highlightId) return;
    // Wait one frame so the table has rendered, then scroll + flash.
    const handle = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-sd-row="${highlightId}"]`,
      );
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      // Clear the URL param so a refresh doesn't keep flashing.
      const url = new URL(window.location.href);
      url.searchParams.delete("highlight");
      window.history.replaceState({}, "", url.toString());
      // Drop the flash after the animation completes.
      window.setTimeout(() => setHighlightId(null), 2200);
    }, 50);
    return () => window.clearTimeout(handle);
  }, [highlightId]);

  // Delete confirmation state — set when the user clicks the row's
  // delete button. The actual DELETE is fired from the confirm modal.
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    label: string;
  } | null>(null);

  // Bulk-delete confirmation state — set when the user clicks the
  // "ລຶບທີ່ເລືອກ" button on the BulkActionBar. The actual delete
  // mutation fans out across all selected DB-backed IDs.
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/production/sales-declarations/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          json.message || json.error || "Failed to delete declaration",
        );
      }
      return json;
    },
    onSuccess: () => {
      toast({
        title: language === "lo" ? "ລົບສຳເລັດ" : "Deleted",
        variant: "success" as any,
      });
      qc.invalidateQueries({
        queryKey: ["/api/production/sales-declarations"],
      });
      qc.invalidateQueries({
        queryKey: ["/api/production/sales-declarations/rows"],
      });
      setDeleteTarget(null);
    },
    onError: (e: any) => {
      toast({
        title: language === "lo" ? "ລົບບໍ່ສຳເລັດ" : "Delete failed",
        description: e.message,
        variant: "destructive" as any,
      });
    },
  });

  const SALES_HISTORY_DB: any[] = salesResponse?.data?.SALES_HISTORY || [];
  const MONTHLY_CHART_DB: any[] = salesResponse?.data?.MONTHLY_CHART || [];
  const MINERAL_PIE_DB: any[] = salesResponse?.data?.MINERAL_PIE || [];

  const { language } = useLanguage();
  const lang = language as Lang;

  // ── View + toolbar state ──
  const [view, setView] = useState<"list" | "summary">("list");
  const [aiOpen, setAiOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  // ── Filters + pagination ──
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [mineralFilter, setMineralFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  // Inline filter panel toggle — wraps the 4 dropdown filters
  // (year/mineral/status/type) behind a single collapsible button,
  // mirroring CompanyManagementPage.
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);

  // ── Bulk selection + column settings ──
  const bulkSel = useBulkSelection<string>();
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const columnSettingsRef = useRef<HTMLDivElement>(null);
  const [columnVisibility, setColumnVisibility] = useState<
    Record<string, boolean>
  >(() => {
    try {
      const raw = localStorage.getItem(COLUMN_SETTINGS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  // Column registry — header order matches table render order. Each
  // entry's `defaultOff` flag drives the localStorage-backed visibility
  // map; columns added by the 4-section create-form spec land here so
  // power users can opt-in via the ຕັ້ງຄ່າ panel without cluttering
  // the default view.
  const TOGGLEABLE_COLUMNS: {
    key: string;
    label: { lo: string; en: string };
    defaultOff?: boolean;
  }[] = [
    // Default ON — the essentials a user expects to see first.
    { key: "volume", label: lb.volumeSold },
    { key: "totalValue", label: lb.totalValue },
    { key: "destinationCountry", label: lb.destinationCountry },
    { key: "date", label: lb.date },
    // Default OFF — extra fields from the create form, available on demand.
    { key: "miningLicense", label: lb.miningLicense, defaultOff: true },
    { key: "productType", label: lb.productType, defaultOff: true },
    { key: "hsCode", label: lb.hsCode, defaultOff: true },
    { key: "grade", label: lb.grade, defaultOff: true },
    { key: "transportMode", label: lb.transportMode, defaultOff: true },
    { key: "customsOffice", label: lb.customsOffice, defaultOff: true },
    { key: "contractNo", label: lb.contractNo, defaultOff: true },
    { key: "buyerType", label: lb.buyerType, defaultOff: true },
    { key: "buyerName", label: lb.buyerName, defaultOff: true },
    { key: "shipmentId", label: lb.shipmentId, defaultOff: true },
  ];
  const isColVisible = (key: string) => {
    // Honour explicit user overrides first; fall back to the column's
    // `defaultOff` flag so newly-added columns don't all start visible.
    if (key in columnVisibility) return columnVisibility[key];
    const col = TOGGLEABLE_COLUMNS.find((c) => c.key === key);
    return !col?.defaultOff;
  };
  const toggleColumn = (key: string) => {
    const next = { ...columnVisibility, [key]: !isColVisible(key) };
    setColumnVisibility(next);
    try {
      localStorage.setItem(COLUMN_SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  // ── Create form ──
  const [extraSales, setExtraSales] = useState<any[]>([]);
  const [formMineral, setFormMineral] = useState("");
  const [formVolume, setFormVolume] = useState("");
  const [formBuyerType, setFormBuyerType] = useState("");
  const [formBuyerName, setFormBuyerName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formShipment, setFormShipment] = useState("");

  // ── Workflow selected document ──
  const [selectedWfSaleId, setSelectedWfSaleId] = useState<number | string | null>(
    null,
  );

  // Newest-first sort: the user explicitly wants the row that was just
  // created/edited to land at the top of the list. We compare `createdAt`
  // ISO timestamps (the canonical "ອັບເດດລ່າສຸດ" source) with a string
  // fall-back to `date` for legacy rows that didn't ship a timestamp.
  const allSales: any[] = [...extraSales, ...SALES_HISTORY_DB].sort(
    (a, b) => {
      const ta = Date.parse(a?.createdAt || a?.date || "") || 0;
      const tb = Date.parse(b?.createdAt || b?.date || "") || 0;
      return tb - ta;
    },
  );

  // Two-line date + time formatter used by the "ອັບເດດລ່າສຸດ" cell.
  // Returns ["DD/MM/YYYY", "HH:mm"] from the ISO timestamp, with a
  // fall-back to the date string when no timestamp is available.
  const splitTimestamp = (iso: string | null | undefined, dateStr: string | null | undefined): {
    d: string;
    t: string;
  } => {
    const src = iso || dateStr || "";
    if (!src) return { d: "—", t: "" };
    const date = new Date(src);
    if (Number.isNaN(date.getTime())) return { d: String(src), t: "" };
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yy = String(date.getFullYear());
    const hh = String(date.getHours()).padStart(2, "0");
    const mn = String(date.getMinutes()).padStart(2, "0");
    return { d: `${dd}/${mm}/${yy}`, t: `${hh}:${mn}` };
  };

  // Reset to first page whenever filters change
  useEffect(() => {
    setPage(1);
  }, [search, yearFilter, mineralFilter, statusFilter, typeFilter]);

  // Close column-settings + page-size menus on outside click
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (
        columnSettingsRef.current &&
        !columnSettingsRef.current.contains(e.target as Node)
      )
        setShowColumnSettings(false);
      if (
        pageSizeRef.current &&
        !pageSizeRef.current.contains(e.target as Node)
      )
        setShowPageSizeMenu(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const closeAllDropdowns = () => {
    setAiOpen(false);
    setWorkflowOpen(false);
    setTrackOpen(false);
  };
  const anyDropdownOpen = aiOpen || workflowOpen || trackOpen;

  // ── Filter options derived from data ──
  const yearOptions = Array.from(
    new globalThis.Set(allSales.map((s) => yearOf(s.date)).filter(Boolean)),
  ).sort((a, b) => Number(b) - Number(a));
  const mineralOptions = Array.from(
    new globalThis.Set(
      allSales
        .map((s) => (s.mineral ? t(s.mineral, lang) : ""))
        .filter(Boolean),
    ),
  );

  // ── Filtered + paginated ──
  const filtered = allSales.filter((s) => {
    if (
      search &&
      !(
        normalizeSearchText(s.company ? t(s.company, lang) : "").includes(
          normalizeSearchText(search),
        ) ||
        normalizeSearchText(s.mineral ? t(s.mineral, lang) : "").includes(
          normalizeSearchText(search),
        ) ||
        normalizeSearchText(String(s.shipmentId ?? "")).includes(
          normalizeSearchText(search),
        ) ||
        normalizeSearchText(String(s.buyerName ?? "")).includes(
          normalizeSearchText(search),
        )
      )
    )
      return false;
    if (yearFilter !== "all" && yearOf(s.date) !== yearFilter) return false;
    if (
      mineralFilter !== "all" &&
      (s.mineral ? t(s.mineral, lang) : "") !== mineralFilter
    )
      return false;
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (typeFilter !== "all" && s.buyer !== typeFilter) return false;
    return true;
  });

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  // Keep the raw `page` in range when the list shrinks (e.g. after a delete on
  // the last page). Without this, `page` stays > totalPages while the view
  // self-heals to safePage, so the first Prev/Next click is silently absorbed.
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const pageRows = isShowAll
    ? filtered
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const rowOffset = isShowAll ? 0 : (safePage - 1) * pageSize;

  // Compact page-number list with ellipsis gaps
  const pageNumbers: (number | string)[] = (() => {
    if (totalPages <= 7)
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    const out: (number | string)[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) out.push("…");
    for (let i = start; i <= end; i++) out.push(i);
    if (end < totalPages - 1) out.push("…");
    out.push(totalPages);
    return out;
  })();

  // Bulk selection over the visible page
  const paginatedIds = pageRows.map((s) => String(s.id));
  const allVisibleSelected =
    paginatedIds.length > 0 && bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(paginatedIds);

  const exportCsv = (selectedOnly: boolean) => {
    const rows = selectedOnly
      ? filtered.filter((s) => bulkSel.isSelected(String(s.id)))
      : filtered;
    const header = [
      "No.",
      t(lb.company, "en"),
      t(lb.mineralType, "en"),
      t(lb.volumeSold, "en"),
      t(lb.buyerType, "en"),
      t(lb.buyerName, "en"),
      t(lb.totalValue, "en"),
      t(lb.shipmentId, "en"),
      t(lb.date, "en"),
      t(lb.status, "en"),
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = rows.map((s, i) =>
      [
        i + 1,
        s.company ? t(s.company, lang) : "",
        s.mineral ? t(s.mineral, lang) : "",
        s.volume ?? "",
        s.buyer === "export" ? "Export" : "Domestic",
        s.buyerName ?? "",
        // Export a numeric total (not the "$1,250,000" display string) so the
        // column can be summed/charted. Mirrors the totalSalesValue KPI math.
        (Number(s.volume) || 0) * (Number(s.price) || 0),
        s.shipmentId ?? "",
        s.date ?? "",
        s.status ?? "",
      ]
        .map(esc)
        .join(","),
    );
    const csv = [header.map(esc).join(","), ...lines].join("\n");
    const blob = new Blob(["﻿" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mineral-quality-control-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── KPI metrics ──
  const totalSalesValue = allSales.reduce(
    (s, r) => s + (Number(r.volume) || 0) * (Number(r.price) || 0),
    0,
  );
  const exportCount = allSales.filter((s) => s.buyer === "export").length;
  const domesticCount = allSales.filter((s) => s.buyer === "domestic").length;
  const pendingCount = allSales.filter((s) => s.status === "pending").length;
  // ── Workflow status rollups for the new 4-card KPI bar.
  // The status field carries 3 semantic states: pending (awaiting
  // approval), confirmed (the approval landed and the official
  // declaration document has been issued), and rejected (denied).
  // We surface those as 4 cards including a total so officers can
  // see the population size at a glance.
  const totalDeclarationsCount = allSales.length;
  const issuedCount = allSales.filter((s) => s.status === "confirmed").length;
  const rejectedCount = allSales.filter(
    (s) => (s as any).status === "rejected",
  ).length;

  // ── AI anomaly detection ──
  const anomalousSales = allSales.filter(
    (s) => s.status === "pending" || !s.shipmentId,
  );

  // ── Workflow ──
  const selectedWfSale =
    (selectedWfSaleId != null
      ? allSales.find((s) => String(s.id) === String(selectedWfSaleId))
      : undefined) ??
    allSales[0] ??
    null;

  const buildSalesSteps = (sale: any) => {
    const confirmed = sale?.status === "confirmed";
    const rejected = sale?.status === "rejected";
    const isExport = sale?.buyer === "export";
    const base = [
      {
        fromDept: "ບໍລິສັດ",
        fromDeptEn: "Company",
        toAction: "ຍື່ນແຈ້ງຈຳໜ່າຍ",
        toActionEn: "Submit declaration",
        officer: sale?.buyerName || "—",
        role: "ຜູ້ປະກອບການ",
        roleEn: "Operator",
      },
      {
        fromDept: "ກົມທໍລະນີສາດ ແລະ ແຮ່ທາດ",
        fromDeptEn: "Dept. of Geology & Minerals",
        toAction: "ກວດສອບແຜນຈຳໜ່າຍ",
        toActionEn: "Verify sales plan",
        officer: sale?.approvedBy && sale.approvedBy !== "-" ? sale.approvedBy : "",
        role: "ພະນັກງານກວດສອບ",
        roleEn: "Inspector",
      },
      {
        fromDept: "ກະຊວງການເງິນ",
        fromDeptEn: "Ministry of Finance",
        toAction: "ຢັ້ງຢືນພັນທະ",
        toActionEn: "Confirm obligations",
        officer: "",
        role: "ເຈົ້າໜ້າທີ່ການເງິນ",
        roleEn: "Finance officer",
      },
    ];
    if (isExport) {
      base.push({
        fromDept: "ກົມພາສີ",
        fromDeptEn: "Customs Dept.",
        toAction: "ອະນຸມັດການສົ່ງອອກ",
        toActionEn: "Approve export",
        officer: "",
        role: "ເຈົ້າໜ້າທີ່ພາສີ",
        roleEn: "Customs officer",
      });
    }
    // Status mapping: confirmed = all done; rejected = freeze at the verify
    // step (step 1) with a terminal "rejected" state so a denied declaration
    // is never shown as still "In Progress"; pending = step1 done, step2 active
    const activeIdx = confirmed ? base.length : 1;
    return base.map((s, i) => ({
      ...s,
      status: (rejected
        ? i < 1
          ? "done"
          : i === 1
            ? "rejected"
            : "pending"
        : confirmed || i < activeIdx
          ? "done"
          : i === activeIdx
            ? "active"
            : "pending") as "done" | "active" | "pending" | "rejected",
    }));
  };

  const wfSteps = selectedWfSale ? buildSalesSteps(selectedWfSale) : [];
  const wfActiveStep = wfSteps.find((s) => s.status === "active");
  const wfDoneCount = wfSteps.filter((s) => s.status === "done").length;
  const wfRejected = wfSteps.some((s) => s.status === "rejected");
  const wfProgress =
    wfSteps.length > 0 ? Math.round((wfDoneCount / wfSteps.length) * 100) : 0;

  const handleSubmit = () => {
    if (!formMineral && !formVolume) return;
    const mineral =
      DEFAULT_MINERALS.find((m) => m.id === formMineral)?.name ?? {
        lo: formMineral || "—",
        en: formMineral || "—",
      };
    const vol = Number(formVolume) || 0;
    const pr = Number(formPrice) || 0;
    const newSale = {
      id: Date.now(),
      company: { lo: "ບໍລິສັດໃໝ່", en: "New Entry" },
      mineral,
      volume: vol,
      price: pr,
      buyer: formBuyerType || "domestic",
      buyerName: formBuyerName || "—",
      total: `$${(vol * pr).toLocaleString()}`,
      shipmentId: formShipment || `SHP-2026-${String(Date.now()).slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      status: "pending",
      approvedBy: "-",
    };
    setExtraSales((prev) => [newSale, ...prev]);
    setFormMineral("");
    setFormVolume("");
    setFormBuyerType("");
    setFormBuyerName("");
    setFormPrice("");
    setFormShipment("");
    setCreateOpen(false);
    setView("list");
    setPage(1);
  };

  if (isLoading) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6">
        <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-6"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"
            ></div>
          ))}
        </div>
        <div className="h-96 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6 flex items-center justify-center">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <div>
            <p className="font-bold">
              {lang === "lo" ? "ເກີດຂໍ້ຜິດພາດ!" : "Error Loading Data!"}
            </p>
            <p className="text-sm">
              {lang === "lo"
                ? "ບໍ່ສາມາດດຶງຂໍ້ມູນໄດ້, ກະລຸນາລອງໃໝ່ພາຍຫຼັງ."
                : "Could not fetch sales data, please try again later."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-sales-declaration"
    >
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <div className="flex items-center gap-2 text-sm text-[#64748b] ">
          <span>{t(lb.breadHome, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(lb.breadSales, lang)}
          </span>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white "
            data-testid="heading-sales-declaration"
          >
            {t(lb.pageTitle, lang)}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
            {t(lb.pageDesc, lang)}
          </p>
        </div>
          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* ── 1. AI ກວດສອບ ── */}
            <div className="relative">
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setWorkflowOpen(false);
                  setTrackOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>{t(lb.aiChecker, lang)}</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                  {formatNumber(anomalousSales.length)}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute right-0 top-full mt-2 w-[480px] max-w-[90vw] z-30 shadow-2xl bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between border-b border-[#c7d2fe] dark:border-[#312e5f]/40 dark:border-[#3730a3]/40">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                        <BotIcon className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                        {lang === "lo" ? "AI ວິເຄາະຄຸນນະພາບແຮ່ທາດ" : "AI Quality Analysis"}
                      </span>
                      <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                        {lang === "lo" ? "ອັດຕະໂນມັດ" : "Auto"}
                      </span>
                      {anomalousSales.length > 0 && (
                        <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] ">
                          {formatNumber(anomalousSales.length)}{" "}
                          {lang === "lo" ? "ລາຍການ" : "alerts"}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="px-4 pt-3 pb-2 grid grid-cols-3 gap-2">
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
                      <p className="text-[10px] text-[#94a3b8] uppercase ">
                        {lang === "lo" ? "ທັງໝົດ" : "Total"}
                      </p>
                      <p className="text-sm font-bold text-[#4f46e5] mt-1">
                        {formatNumber(allSales.length)}
                      </p>
                    </div>
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
                      <p className="text-[10px] text-[#94a3b8] uppercase ">
                        {lang === "lo" ? "ບັນຫາ" : "Issues"}
                      </p>
                      <p className="text-sm font-bold text-[#dc2626] mt-1">
                        {formatNumber(anomalousSales.length)}
                      </p>
                    </div>
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
                      <p className="text-[10px] text-[#94a3b8] uppercase ">
                        {lang === "lo" ? "ລໍຖ້າ" : "Pending"}
                      </p>
                      <p className="text-sm font-bold text-[#f59e0b] mt-1">
                        {formatNumber(pendingCount)}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 space-y-1.5 max-h-[300px] overflow-y-auto">
                    {anomalousSales.length === 0 ? (
                      <div className="py-6 text-center">
                        <CheckCircleIcon className="w-8 h-8 text-[#16a34a] mx-auto mb-2" />
                        <p className="text-sm font-medium text-[#16a34a] ">
                          {lang === "lo"
                            ? "ບໍ່ມີບັນຫາ — ການແຈ້ງທຸກລາຍການປົກກະຕິ"
                            : "No issues — all quality reviews normal"}
                        </p>
                      </div>
                    ) : (
                      anomalousSales.map((s) => {
                        const missingShip = !s.shipmentId;
                        return (
                          <div
                            key={s.id}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border ${missingShip ? "bg-[#fef2f2] dark:bg-[#2a0a0a] border-[#fecaca]/50" : "bg-[#fffbeb] dark:bg-[#2a1f04] border-[#fde68a]/50"}`}
                          >
                            {missingShip ? (
                              <AlertCircleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#dc2626]" />
                            ) : (
                              <AlertTriangleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#f59e0b]" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate ">
                                {s.company ? t(s.company, lang) : "—"}
                              </p>
                              <p className="text-[10px] text-[#94a3b8] mt-0.5">
                                {s.mineral ? t(s.mineral, lang) : "—"} ·{" "}
                                {missingShip
                                  ? lang === "lo"
                                    ? "ຂາດລະຫັດຂົນສົ່ງ"
                                    : "Missing shipment ID"
                                  : lang === "lo"
                                    ? "ລໍຖ້າຢືນຢັນ"
                                    : "Awaiting confirmation"}
                              </p>
                            </div>
                            <StatusBadge status={s.status} lang={lang} />
                          </div>
                        );
                      })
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
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${workflowOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white"}`}
              >
                <GitBranchIcon className="w-4 h-4" />
                <span>Workflow</span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${workflowOpen ? "rotate-180" : ""}`}
                />
              </button>
              {workflowOpen && (
                <div className="absolute right-0 top-full mt-2 w-[500px] max-w-[90vw] z-30 shadow-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
                  <div className="px-4 py-3 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-r from-[#eef2ff] to-white dark:from-[#312e5f]/30 dark:to-transparent">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#6d63eb] rounded-lg">
                        <GitBranchIcon className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-bold text-sm text-[#1e293b] dark:text-white ">
                        {lang === "lo" ? "ຂັ້ນຕອນ Workflow" : "Workflow Tracking"}
                      </span>
                      <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] ">
                        Live
                      </span>
                    </div>
                    <button
                      onClick={() => setWorkflowOpen(false)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] transition-colors"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="overflow-y-auto max-h-[70vh] p-4 flex flex-col gap-4">
                    {/* Document selector */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide ">
                        {lang === "lo" ? "ເອກະສານ/ການກວດ" : "Review"}
                      </label>
                      <div className="relative">
                        <select
                          value={selectedWfSale ? String(selectedWfSale.id) : ""}
                          onChange={(e) => setSelectedWfSaleId(e.target.value)}
                          className="w-full appearance-none pl-3 pr-7 py-2 rounded-xl bg-white dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white text-xs focus:outline-none focus:border-[#4f46e5]"
                        >
                          {allSales.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.shipmentId || `SD-${s.id}`} —{" "}
                              {s.mineral ? t(s.mineral, lang) : "—"}
                            </option>
                          ))}
                        </select>
                        <ChevronDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8] pointer-events-none" />
                      </div>
                    </div>

                    {selectedWfSale && (
                      <>
                        {/* Info card */}
                        <div className="bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                              <p className="font-bold text-[#1e293b] dark:text-white text-sm ">
                                {selectedWfSale.mineral
                                  ? t(selectedWfSale.mineral, lang)
                                  : "—"}{" "}
                                {selectedWfSale.buyer === "export"
                                  ? t(lb.export, lang)
                                  : t(lb.domestic, lang)}
                              </p>
                              <p className="text-[11px] text-[#64748b] mt-0.5 ">
                                {selectedWfSale.company
                                  ? t(selectedWfSale.company, lang)
                                  : "—"}{" "}
                                · {selectedWfSale.buyerName || "—"}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-[11px] font-bold shrink-0 ">
                              {selectedWfSale.shipmentId || `SD-${selectedWfSale.id}`}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#e2e8f0] dark:bg-[#334155] overflow-hidden mb-1.5">
                            <div
                              className={`h-full rounded-full transition-all ${wfRejected ? "bg-[#dc2626]" : "bg-[#4f46e5]"}`}
                              style={{ width: wfRejected ? "100%" : `${wfProgress}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-[#64748b] ">
                              {lang === "lo" ? "ຄວາມຄືບໜ້າ" : "Progress"}
                            </span>
                            <span
                              className={`text-[11px] font-bold ${wfRejected ? "text-[#dc2626]" : "text-[#4f46e5]"}`}
                            >
                              {wfRejected
                                ? lang === "lo"
                                  ? "ປະຕິເສດ"
                                  : "Rejected"
                                : `${wfProgress}%`}
                            </span>
                          </div>
                          {wfActiveStep && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#f59e0b] ">
                              <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === "lo" ? "ປັດຈຸບັນຢູ່:" : "Currently at:"}{" "}
                                {wfActiveStep.fromDept} — {wfActiveStep.toAction}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Timeline */}
                        <div className="flex flex-col">
                          {wfSteps.map((step, idx) => {
                            const isDone = step.status === "done";
                            const isActive = step.status === "active";
                            const isPending = step.status === "pending";
                            const isRejected = step.status === "rejected";
                            const isLast = idx === wfSteps.length - 1;
                            return (
                              <div key={idx} className="flex gap-3">
                                <div className="flex flex-col items-center">
                                  <div
                                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 ${isDone ? "border-[#059669] bg-[#dcfce7]" : isRejected ? "border-[#dc2626] bg-[#fef2f2]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                  >
                                    {isDone && (
                                      <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
                                    )}
                                    {isRejected && (
                                      <XCircleIcon className="w-4 h-4 text-[#dc2626]" />
                                    )}
                                    {isActive && (
                                      <CircleDotIcon className="w-4 h-4 text-[#4f46e5]" />
                                    )}
                                    {isPending && (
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
                                  className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isDone ? "border-[#bbf7d0] bg-[#f0fdf4] dark:bg-[#052e1a]/40" : isActive ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:bg-[#312e5f]/30" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
                                >
                                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                    <span className="text-[12px] font-bold text-[#1e293b] dark:text-white ">
                                      {step.fromDept}
                                    </span>
                                    <ArrowRightIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                                    <span
                                      className={`text-[12px] font-bold ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                    >
                                      {step.toAction}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-[#94a3b8] mb-2 ">
                                    {step.fromDeptEn} → {step.toActionEn}
                                  </p>
                                  {step.officer && (
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <div
                                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${isDone ? "bg-[#dcfce7]" : isActive ? "bg-[#eef2ff]" : "bg-[#f1f5f9]"}`}
                                      >
                                        <UserIcon
                                          className={`w-3 h-3 ${isDone ? "text-[#059669]" : isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                                        />
                                      </div>
                                      <span className="text-[11px] text-[#475569] dark:text-[#cbd5e1] ">
                                        {step.officer}
                                      </span>
                                      <span className="text-[10px] text-[#cbd5e1]">
                                        —
                                      </span>
                                      <span className="text-[10px] text-[#94a3b8] ">
                                        {lang === "lo" ? step.role : step.roleEn}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between mt-1">
                                    {isDone && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#059669] text-[10px] font-bold ">
                                        {lang === "lo" ? "ສຳເລັດ" : "Done"}
                                      </span>
                                    )}
                                    {isActive && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[10px] font-bold ">
                                        {lang === "lo" ? "ກຳລັງດໍາເນີນ" : "In Progress"}
                                      </span>
                                    )}
                                    {isRejected && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold ">
                                        {lang === "lo" ? "ປະຕິເສດ" : "Rejected"}
                                      </span>
                                    )}
                                    {isPending && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#232640] text-[#94a3b8] text-[10px] ">
                                        {lang === "lo" ? "ລໍຖ້າ" : "Pending"}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#94a3b8] ">
                      <ClockIcon className="w-3.5 h-3.5" />
                      <span>
                        {lang === "lo" ? "ອັບເດດທຸກ 1 ນາທີ" : "Updates every 1 min"}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setWorkflowOpen(false);
                        window.location.hash = "#/approval-workflow";
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[11px] transition-colors "
                    >
                      <GitBranchIcon className="w-3 h-3" />
                      {lang === "lo" ? "ຕັ້ງຄ່າ Workflow" : "Edit Workflow"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ── 3. ຕິດຕາມ & ມອບໝາຍ ── */}
            <div className="relative">
              <button
                data-testid="btn-track-assign"
                onClick={() => {
                  setTrackOpen((v) => !v);
                  setAiOpen(false);
                  setWorkflowOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#1e293b] dark:text-white"}`}
              >
                <ClipboardCheckIcon className="w-4 h-4" />
                <span>{t(lb.trackAssign, lang)}</span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trackOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-[360px] max-w-[90vw] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-30 overflow-hidden"
                  data-testid="dropdown-track-assign"
                >
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ClipboardCheckIcon className="w-4 h-4 text-[#4f46e5]" />
                      <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                        {lang === "lo" ? "ການມອບໝາຍ & ສະຖານະ" : "Assignment & Status"}
                      </span>
                    </div>
                    <button
                      onClick={() => setTrackOpen(false)}
                      className="text-[#94a3b8] hover:text-[#64748b]"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] max-h-[280px] overflow-y-auto">
                    {allSales.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#94a3b8]">
                        {t(lb.noData, lang)}
                      </div>
                    ) : (
                      allSales.map((s) => (
                        <div
                          key={s.id}
                          className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                            <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-[#1e293b] dark:text-white truncate ">
                              {s.company ? t(s.company, lang) : "—"}
                            </p>
                            <p className="text-[10px] text-[#94a3b8]">
                              {s.mineral ? t(s.mineral, lang) : "—"} ·{" "}
                              {s.approvedBy && s.approvedBy !== "-"
                                ? s.approvedBy
                                : lang === "lo"
                                  ? "ຍັງບໍ່ໄດ້ມອບໝາຍ"
                                  : "Unassigned"}
                            </p>
                          </div>
                          <StatusBadge status={s.status} lang={lang} />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ── 4. Create ── navigates to the dedicated form route */}
            <Button
              onClick={() => setLocation("/mineral-quality-control/create")}
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-1.5 rounded-xl text-sm h-9"
              data-testid="btn-create-declaration"
            >
              <PlusIcon className="w-4 h-4" /> {t(lb.createBtn, lang)}
            </Button>
          </div>
        {/* Backdrop to close dropdowns on outside click */}
        {anyDropdownOpen && (
          <div
            className="fixed inset-0 z-20"
            onClick={closeAllDropdowns}
            data-testid="dropdown-backdrop"
          />
        )}
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        {/* ── KPI cards ── */}
        {/* ── KPI bar — 4 cards keyed on the workflow status
            (total / pending / issued / rejected). The previous KPIs
            (total sales $, export count, domestic count) were
            replaced per PM brief; those counts are still computed
            above (exportCount/domesticCount/totalSalesValue) and
            available if a chart or other widget wants them later. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-total-declarations"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.totalDeclarations, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {formatNumber(totalDeclarationsCount)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.declarations, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#eef2ff]">
                <DollarSignIcon className="w-5 h-5 text-[#4f46e5]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-pending-declarations"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.pending, lang)}
                </p>
                <p className="text-lg font-bold text-amber-600 mt-0.5">
                  {formatNumber(pendingCount)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.declarations, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#fef3c7]">
                <ClockIcon className="w-5 h-5 text-[#d97706]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-issued-declarations"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.confirmed, lang)}
                </p>
                <p className="text-lg font-bold text-[#16a34a] mt-0.5">
                  {formatNumber(issuedCount)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.declarations, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#f0fdf4]">
                <BuildingIcon className="w-5 h-5 text-[#16a34a]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-rejected-declarations"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.rejected, lang)}
                </p>
                <p className="text-lg font-bold text-[#dc2626] mt-0.5">
                  {formatNumber(rejectedCount)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.declarations, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#fee2e2]">
                <XIcon className="w-5 h-5 text-[#dc2626]" />
              </div>
            </div>
          </Card>
        </div>

            {/* ── Create panel ── */}
            {createOpen && (
              <Card
                className="p-5 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
                data-testid="card-new-declaration"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex items-center gap-2">
                    <DollarSignIcon className="w-5 h-5 text-[#4f46e5]" />
                    {t(lb.newDeclaration, lang)}
                  </h3>
                  <button
                    onClick={() => setCreateOpen(false)}
                    className="text-[#94a3b8] hover:text-[#64748b]"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.mineralType, lang)}
                    </label>
                    <Select value={formMineral} onValueChange={setFormMineral}>
                      <SelectTrigger
                        className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        data-testid="select-sale-mineral"
                      >
                        <SelectValue placeholder={t(lb.selectMineral, lang)} />
                      </SelectTrigger>
                      <SelectContent>
                        {DEFAULT_MINERALS.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {t(m.name, lang)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.volumeSold, lang)}
                    </label>
                    <NumberInput
                      value={formVolume}
                      onChange={(v) => setFormVolume(v)}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder="e.g. 5000"
                      data-testid="input-sale-volume"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.buyerType, lang)}
                    </label>
                    <Select
                      value={formBuyerType}
                      onValueChange={setFormBuyerType}
                    >
                      <SelectTrigger
                        className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        data-testid="select-buyer-type"
                      >
                        <SelectValue placeholder={t(lb.selectBuyer, lang)} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="domestic">
                          {t(lb.domestic, lang)}
                        </SelectItem>
                        <SelectItem value="export">
                          {t(lb.export, lang)}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.buyerName, lang)}
                    </label>
                    <Input
                      value={formBuyerName}
                      onChange={(e) => setFormBuyerName(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder="e.g. China Gold Corp"
                      data-testid="input-buyer-name"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.price, lang)}
                    </label>
                    <NumberInput
                      value={formPrice}
                      onChange={(v) => setFormPrice(v)}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder="e.g. 1850"
                      data-testid="input-sale-price"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.shipmentId, lang)}
                    </label>
                    <Input
                      value={formShipment}
                      onChange={(e) => setFormShipment(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder="SHP-2026-XXXX"
                      data-testid="input-shipment-id"
                    />
                  </div>
                </div>
                {formVolume && formPrice && (
                  <div className="bg-[#eef2ff] dark:bg-[#312e5f]/20 rounded-xl p-4 mb-4">
                    <p className="text-xs text-[#94a3b8] ">
                      {t(lb.totalValue, lang)}
                    </p>
                    <p className="text-xl font-bold text-[#4f46e5]">
                      ${(Number(formVolume) * Number(formPrice)).toLocaleString()}
                    </p>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleSubmit}
                    className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2 rounded-xl text-sm"
                    data-testid="button-submit-declaration"
                  >
                    <CheckCircle2Icon className="w-4 h-4" /> {t(lb.submit, lang)}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl text-sm text-[#64748b]"
                  >
                    {t(lb.cancel, lang)}
                  </Button>
                </div>
              </Card>
            )}


            {/* ── Table ── */}
            <div
              className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
              data-testid="table-sales-history"
            >
              <div className="px-3 sm:px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {/* ── Filter / bulk-action row ── */}
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ລາຍການກວດ"
                itemLabelEn="quality reviews"
                onCancel={() => bulkSel.clear()}
                onDownload={() => exportCsv(true)}
                onDelete={() => setPendingBulkDelete(true)}
              />
            ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
                <Input
                  placeholder={t(lb.search, lang)}
                  className="pl-8 h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  data-testid="input-search-sales"
                />
              </div>
              {/* ── Single Filter button ──
                  Replaces the four inline Selects. The dropdowns
                  themselves live in an inline panel rendered below
                  the toolbar (see {showFilters && ...} block). */}
              {(() => {
                const activeCount =
                  (yearFilter !== "all" ? 1 : 0) +
                  (mineralFilter !== "all" ? 1 : 0) +
                  (statusFilter !== "all" ? 1 : 0) +
                  (typeFilter !== "all" ? 1 : 0);
                return (
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                      activeCount > 0 || showFilters
                        ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                    }`}
                    data-testid="btn-filters"
                    title={t(lb.filterStatus, lang)}
                  >
                    <FilterIcon className="size-3.5 shrink-0" />
                    <span className="text-xs hidden sm:inline whitespace-nowrap">
                      {lang === "lo" ? "ຕົວກອງ" : "Filters"}
                    </span>
                    {activeCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                        {activeCount}
                      </span>
                    )}
                    <ChevronDownIcon
                      className={`size-3 transition-transform duration-200 ${
                        showFilters ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                );
              })()}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative" ref={columnSettingsRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
                    onClick={() => setShowColumnSettings((p) => !p)}
                    data-testid="button-column-settings"
                  >
                    <SlidersHorizontalIcon className="size-4 text-[#4f46e5]" />
                    <span className="hidden sm:inline">
                      {t(lb.columnSettings, lang)}
                    </span>
                  </Button>
                  {showColumnSettings && (
                    <div
                      className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-50 py-2"
                      data-testid="dropdown-column-settings"
                    >
                      <div className="px-4 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                              {t(lb.columnSettingsTitle, lang)}
                            </p>
                            <p className="text-[11px] text-[#94a3b8] mt-0.5">
                              {t(lb.columnSettingsHint, lang)}
                            </p>
                          </div>
                          <button
                            className="text-[11px] text-[#4f46e5] hover:underline whitespace-nowrap"
                            onClick={() => {
                              const allOn = TOGGLEABLE_COLUMNS.every((c) =>
                                isColVisible(c.key),
                              );
                              const next = { ...columnVisibility };
                              TOGGLEABLE_COLUMNS.forEach((c) => {
                                next[c.key] = !allOn;
                              });
                              setColumnVisibility(next);
                              try {
                                localStorage.setItem(
                                  COLUMN_SETTINGS_KEY,
                                  JSON.stringify(next),
                                );
                              } catch {
                                /* ignore */
                              }
                            }}
                            data-testid="button-toggle-all-columns"
                          >
                            {TOGGLEABLE_COLUMNS.every((c) =>
                              isColVisible(c.key),
                            )
                              ? t(lb.hideAllCols, lang)
                              : t(lb.showAllCols, lang)}
                          </button>
                        </div>
                      </div>
                      <div className="max-h-[320px] overflow-y-auto py-1">
                        {TOGGLEABLE_COLUMNS.map((col) => (
                          <button
                            key={col.key}
                            className="flex items-center justify-between w-full px-4 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                            onClick={() => toggleColumn(col.key)}
                            data-testid={`toggle-column-${col.key}`}
                          >
                            <span className="text-sm text-[#202020] dark:text-[#e2e8f0]">
                              {t(col.label, lang)}
                            </span>
                            <div
                              className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors ${isColVisible(col.key) ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"}`}
                            >
                              <div
                                className={`w-4 h-4 bg-white dark:bg-[#1a1d2e] rounded-full transition-transform ${isColVisible(col.key) ? "translate-x-4" : "translate-x-0"}`}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => exportCsv(false)}
                  className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs transition-colors"
                  data-testid="button-download-csv"
                >
                  <DownloadIcon className="size-4 text-[#4f46e5]" />
                  <span>{t(lb.download, lang)}</span>
                </button>
              </div>
            </div>
            )}
            {/* ── Inline filter panel ──
                Grid-rows 0fr↔1fr animation. Holds the 4 dropdowns
                (year/mineral/status/type) + a Clear-all link. Hidden
                during bulk selection (the BulkActionBar takes over). */}
            <div
              className={`grid transition-all duration-300 ease-out ${
                showFilters && bulkSel.count === 0
                  ? "grid-rows-[1fr] opacity-100 mt-3"
                  : "grid-rows-[0fr] opacity-0 mt-0"
              }`}
              aria-hidden={!showFilters || bulkSel.count > 0}
            >
              <div className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={yearFilter} onValueChange={setYearFilter}>
                    <SelectTrigger
                      className="h-9 text-xs rounded-lg w-[120px] border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="filter-year"
                    >
                      <SelectValue placeholder={t(lb.filterYear, lang)} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t(lb.filterYear, lang)}</SelectItem>
                      {yearOptions.map((y) => (
                        <SelectItem key={y} value={y}>
                          {y}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={mineralFilter}
                    onValueChange={setMineralFilter}
                  >
                    <SelectTrigger
                      className="h-9 text-xs rounded-lg w-[140px] border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="filter-mineral"
                    >
                      <SelectValue placeholder={t(lb.filterMineral, lang)} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t(lb.filterMineral, lang)}</SelectItem>
                      {mineralOptions.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                  >
                    <SelectTrigger
                      className="h-9 text-xs rounded-lg w-[130px] border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="filter-status"
                    >
                      <SelectValue placeholder={t(lb.filterStatus, lang)} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t(lb.filterStatus, lang)}</SelectItem>
                      <SelectItem value="pending">
                        {t(lb.pending, lang)}
                      </SelectItem>
                      <SelectItem value="confirmed">
                        {t(lb.confirmed, lang)}
                      </SelectItem>
                      <SelectItem value="rejected">
                        {t(lb.rejected, lang)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger
                      className="h-9 text-xs rounded-lg w-[130px] border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="filter-type"
                    >
                      <SelectValue placeholder={t(lb.filterType, lang)} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t(lb.filterType, lang)}</SelectItem>
                      <SelectItem value="domestic">
                        {t(lb.domestic, lang)}
                      </SelectItem>
                      <SelectItem value="export">
                        {t(lb.export, lang)}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {(yearFilter !== "all" ||
                    mineralFilter !== "all" ||
                    statusFilter !== "all" ||
                    typeFilter !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setYearFilter("all");
                        setMineralFilter("all");
                        setStatusFilter("all");
                        setTypeFilter("all");
                      }}
                      className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                    >
                      {lang === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                    </button>
                  )}
                </div>
              </div>
            </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm " data-summary-ignore="true">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b] divide-x divide-[#e2e8f0] dark:divide-[#334155] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-left w-10">
                        <BulkCheckbox
                          checked={allVisibleSelected}
                          indeterminate={someVisibleSelected}
                          onChange={(checked) => {
                            if (checked) bulkSel.selectMany(paginatedIds);
                            else bulkSel.deselectMany(paginatedIds);
                          }}
                          ariaLabel="Select all visible declarations"
                        />
                      </th>
                      {/* ── Always-on essentials ── */}
                      <th className="text-left py-2.5 px-3 font-normal text-xs w-10">
                        {t(lb.seq, lang)}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {t(lb.docNumber, lang)}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {t(lb.company, lang)}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {t(lb.mineralType, lang)}
                      </th>
                      {/* ── Default-on toggleable (volume / total / dest / date) ── */}
                      {isColVisible("volume") && (
                        <th className="text-right py-2.5 px-3 font-normal text-xs">
                          {t(lb.volumeSold, lang)}
                        </th>
                      )}
                      {isColVisible("totalValue") && (
                        <th className="text-right py-2.5 px-3 font-normal text-xs">
                          {t(lb.totalValue, lang)}
                        </th>
                      )}
                      {isColVisible("destinationCountry") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.destinationCountry, lang)}
                        </th>
                      )}
                      {isColVisible("date") && (
                        <th className="text-center py-2.5 px-3 font-normal text-xs">
                          {t(lb.date, lang)}
                        </th>
                      )}
                      {/* ── Default-off toggleable (extra spec fields) ── */}
                      {isColVisible("miningLicense") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.miningLicense, lang)}
                        </th>
                      )}
                      {isColVisible("productType") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.productType, lang)}
                        </th>
                      )}
                      {isColVisible("hsCode") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.hsCode, lang)}
                        </th>
                      )}
                      {isColVisible("grade") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.grade, lang)}
                        </th>
                      )}
                      {isColVisible("transportMode") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.transportMode, lang)}
                        </th>
                      )}
                      {isColVisible("customsOffice") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.customsOffice, lang)}
                        </th>
                      )}
                      {isColVisible("contractNo") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.contractNo, lang)}
                        </th>
                      )}
                      {isColVisible("buyerType") && (
                        <th className="text-center py-2.5 px-3 font-normal text-xs">
                          {t(lb.buyerType, lang)}
                        </th>
                      )}
                      {isColVisible("buyerName") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.buyerName, lang)}
                        </th>
                      )}
                      {isColVisible("shipmentId") && (
                        <th className="text-center py-2.5 px-3 font-normal text-xs">
                          {t(lb.shipmentId, lang)}
                        </th>
                      )}
                      {/* ── Always-on tail ── */}
                      <th className="text-center py-2.5 px-3 font-normal text-xs">
                        {t(lb.status, lang)}
                      </th>
                      <th className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#141625] text-center py-2.5 px-3 font-normal text-xs shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#334155]">
                        {t(lb.manage, lang)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            // Always-on cells: checkbox, #, docNumber,
                            // company, mineral, status, manage = 7
                            7 +
                            TOGGLEABLE_COLUMNS.filter((c) =>
                              isColVisible(c.key),
                            ).length
                          }
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {t(lb.noData, lang)}
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((sale, idx) => (
                        <tr
                          key={sale.id}
                          onClick={() =>
                            setLocation(`/mineral-quality-control/${sale.id}`)
                          }
                          data-sd-row={String(sale.id)}
                          className={`border-b border-[#f1f5f9] dark:border-[#1e293b] divide-x divide-[#f1f5f9] dark:divide-[#1e293b] whitespace-nowrap bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#16192a] cursor-pointer transition-colors ${
                            highlightId && String(sale.id) === highlightId
                              ? "ring-2 ring-[#4f46e5] !bg-[#eef2ff] dark:!bg-[#1e1b4b] animate-pulse"
                              : ""
                          }`}
                          data-testid={`row-sale-${sale.id}`}
                        >
                          <td
                            className="py-3 px-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <BulkCheckbox
                              checked={bulkSel.isSelected(String(sale.id))}
                              onChange={() => bulkSel.toggle(String(sale.id))}
                              ariaLabel={`Select declaration ${sale.id}`}
                            />
                          </td>
                          {/* # */}
                          <td className="py-3 px-3 text-[#94a3b8] text-xs">
                            {rowOffset + idx + 1}
                          </td>
                          {/* Doc number — always-on. Surfaces the new
                              auto-generated reference. Falls back to the
                              legacy shipmentId/referenceNo so existing
                              rows from the API still show something. */}
                          <td className="py-3 px-3 font-mono text-xs text-[#1e293b] dark:text-white">
                            {sale.docNumber ||
                              sale.shipmentId ||
                              sale.referenceNo ||
                              "—"}
                          </td>
                          {/* Company — logo avatar + name + TIN sub-line.
                              The sale record may not carry TIN/logo
                              fields (the historic mock rows don't),
                              so we render those defensively: missing
                              TIN just collapses to no sub-line,
                              missing logo falls through to the
                              CompanyAvatar's auto-generated initials
                              fallback. */}
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <CompanyAvatar
                                src={
                                  (sale as any).companyLogoUrl ||
                                  (sale as any).logoUrl ||
                                  undefined
                                }
                                name={
                                  sale.company
                                    ? t(sale.company, lang)
                                    : "—"
                                }
                                size={32}
                              />
                              <div className="min-w-0 flex flex-col">
                                <span className="text-xs font-medium text-[#1e293b] dark:text-white truncate max-w-[220px]">
                                  {sale.company ? t(sale.company, lang) : "—"}
                                </span>
                                {((sale as any).companyTin ||
                                  (sale as any).tin) && (
                                  <span className="text-[10px] text-[#94a3b8] font-mono truncate max-w-[220px] mt-0.5">
                                    TIN:{" "}
                                    {(sale as any).companyTin ||
                                      (sale as any).tin}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          {/* Mineral type — rendered as a violet chip
                              instead of plain text, matching the chip
                              treatment used on /mineral-ledger. */}
                          <td className="py-3 px-3">
                            {sale.mineral ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#eef2ff] dark:bg-[#1e1b4b]/40 text-[#4338ca] dark:text-[#a5b4fc] text-xs font-medium whitespace-nowrap">
                                {t(sale.mineral, lang)}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1] text-xs">—</span>
                            )}
                          </td>
                          {/* ── Default-on toggleable ── */}
                          {isColVisible("volume") && (
                            <td className="py-3 px-3 text-right text-[#1e293b] dark:text-white font-semibold tabular-nums">
                              {Number(sale.volume).toLocaleString()}
                              {sale.unit && sale.unit !== "ton" && (
                                <span className="text-[10px] text-[#94a3b8] font-normal ml-1">
                                  {sale.unit}
                                </span>
                              )}
                            </td>
                          )}
                          {isColVisible("totalValue") && (
                            <td className="py-3 px-3 text-right font-semibold text-[#4f46e5] tabular-nums">
                              {formatNumber(sale.total)}
                            </td>
                          )}
                          {isColVisible("destinationCountry") && (
                            <td className="py-3 px-3 text-xs text-[#475569]">
                              {sale.destinationCountry || "—"}
                            </td>
                          )}
                          {isColVisible("date") && (
                            <td className="py-3 px-3 text-center text-xs text-[#64748b]">
                              {(() => {
                                const { d, t: time } = splitTimestamp(
                                  sale.createdAt,
                                  sale.date,
                                );
                                return (
                                  <div className="flex flex-col items-center leading-tight">
                                    <span className="text-[#1e293b] dark:text-white font-medium">
                                      {d}
                                    </span>
                                    {time && (
                                      <span className="text-[10px] text-[#94a3b8] mt-0.5 tabular-nums">
                                        {time}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                          )}
                          {/* ── Default-off toggleable (extra spec fields) ── */}
                          {isColVisible("miningLicense") && (
                            <td className="py-3 px-3 text-xs font-mono text-[#475569]">
                              {sale.miningLicenseId || "—"}
                            </td>
                          )}
                          {isColVisible("productType") && (
                            <td className="py-3 px-3 text-xs text-[#475569]">
                              {sale.productType || "—"}
                            </td>
                          )}
                          {isColVisible("hsCode") && (
                            <td className="py-3 px-3 text-xs font-mono text-[#475569]">
                              {sale.hsCode || "—"}
                            </td>
                          )}
                          {isColVisible("grade") && (
                            <td className="py-3 px-3 text-xs text-[#475569]">
                              {sale.grade || "—"}
                            </td>
                          )}
                          {isColVisible("transportMode") && (
                            <td className="py-3 px-3 text-xs text-[#475569]">
                              {sale.transportMode || "—"}
                            </td>
                          )}
                          {isColVisible("customsOffice") && (
                            <td className="py-3 px-3 text-xs text-[#475569]">
                              {sale.customsOffice || "—"}
                            </td>
                          )}
                          {isColVisible("contractNo") && (
                            <td className="py-3 px-3 text-xs font-mono text-[#475569]">
                              {sale.contractNo || "—"}
                            </td>
                          )}
                          {isColVisible("buyerType") && (
                            <td className="py-3 px-3 text-center">
                              <Badge
                                className={`border-0 text-[10px] ${sale.buyer === "export" ? "bg-[#faf5ff] text-purple-600 dark:bg-purple-900/20" : "bg-[#f0fdf4] text-emerald-600 dark:bg-emerald-900/20"}`}
                              >
                                {sale.buyer === "export"
                                  ? t(lb.export, lang)
                                  : t(lb.domestic, lang)}
                              </Badge>
                            </td>
                          )}
                          {isColVisible("buyerName") && (
                            <td className="py-3 px-3 text-[#64748b] text-xs">
                              {sale.buyerName || "—"}
                            </td>
                          )}
                          {isColVisible("shipmentId") && (
                            <td className="py-3 px-3 text-center text-xs font-mono text-[#64748b]">
                              {sale.shipmentId || "—"}
                            </td>
                          )}
                          {/* Status — always-on */}
                          <td className="py-3 px-3 text-center">
                            <StatusBadge status={sale.status} lang={lang} />
                          </td>
                          {/* ── Row actions ──
                              The 3 inline buttons (View / Edit / Delete)
                              collapsed into a single portal-mounted kebab
                              menu via the shared RowActionsMenu component.
                              The component handles its own delete-confirm
                              modal, but we still surface the page-level
                              confirm modal for real API rows so the
                              existing tanstack mutation flow stays intact —
                              hence onDelete here just opens deleteTarget
                              and lets the existing modal take over. */}
                          <td
                            className="sticky right-0 z-10 bg-inherit py-3 px-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center">
                              <RowActionsMenu
                                isAdmin={getIsAdmin()}
                                onView={() => {
                                  setLocation(`/mineral-quality-control/${sale.id}`);
                                }}
                                onEdit={() =>
                                  setLocation(
                                    `/mineral-quality-control/create?edit=${sale.id}`,
                                  )
                                }
                                onDelete={() => {
                                  // Locally-added rows live in extraSales and
                                  // never hit the API; drop them inline. Real
                                  // rows go through the page-level confirm
                                  // modal so the delete mutation runs.
                                  const isLocal = extraSales.some(
                                    (x) => x.id === sale.id,
                                  );
                                  if (isLocal) {
                                    setExtraSales((prev) =>
                                      prev.filter((x) => x.id !== sale.id),
                                    );
                                    return;
                                  }
                                  setDeleteTarget({
                                    id: Number(sale.id),
                                    label:
                                      sale.shipmentId ||
                                      sale.referenceNo ||
                                      sale.companyName ||
                                      `#${sale.id}`,
                                  });
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* ── Pagination footer ── */}
              <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div ref={pageSizeRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowPageSizeMenu((v) => !v)}
                      className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                      data-testid="button-page-size"
                      aria-haspopup="listbox"
                      aria-expanded={showPageSizeMenu}
                    >
                      <span>
                        {pageSize === 0
                          ? t(lb.allItems, lang)
                          : `${pageSize} ${t(lb.items, lang)}`}
                      </span>
                      <ChevronDownIcon
                        className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                      />
                    </button>
                    {showPageSizeMenu && (
                      <div
                        className="absolute left-0 bottom-full mb-2 w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-30 py-1"
                        role="listbox"
                        data-testid="dropdown-page-size"
                      >
                        {PAGE_SIZE_OPTIONS.map((size) => {
                          const label =
                            size === 0
                              ? t(lb.allItems, lang)
                              : `${size} ${t(lb.items, lang)}`;
                          const active = pageSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                setPageSize(size);
                                setPage(1);
                                setShowPageSizeMenu(false);
                              }}
                              className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                              data-testid={`option-page-size-${size}`}
                            >
                              <span>{label}</span>
                              {active && (
                                <CheckIcon className="size-3.5 text-[#4f46e5]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <span className="text-sm text-[#64748b]">
                    {t(lb.showing, lang)}{" "}
                    {filtered.length === 0
                      ? 0
                      : isShowAll
                        ? 1
                        : rowOffset + 1}{" "}
                    -{" "}
                    {isShowAll
                      ? filtered.length
                      : Math.min(safePage * pageSize, filtered.length)}{" "}
                    {t(lb.of, lang)} {filtered.length}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    data-testid="page-prev"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {pageNumbers.map((p, i) =>
                    typeof p === "string" ? (
                      <span
                        key={`dots-${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        …
                      </span>
                    ) : (
                      <Button
                        key={p}
                        variant={p === safePage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${p === safePage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                        onClick={() => setPage(p)}
                        data-testid={`button-page-${p}`}
                      >
                        {p}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    data-testid="page-next"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
      </div>

      {/* Delete confirmation modal — portalled to document.body so it
          escapes the page header's stacking context. Without the
          portal, the sticky Action column (z-10/z-20 inside the page
          header's z-30 stacking context) was bleeding through the
          semi-transparent overlay. */}
      {deleteTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
            onClick={() =>
              !deleteMutation.isPending && setDeleteTarget(null)
            }
          >
            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="size-10 rounded-full bg-[#fef2f2] flex items-center justify-center shrink-0">
                  <Trash2Icon className="size-5 text-[#dc2626]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-[#1e293b] dark:text-white mb-1">
                    {language === "lo"
                      ? "ຢືນຢັນການລົບ"
                      : "Confirm delete"}
                  </h3>
                  <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {language === "lo"
                      ? `ລົບລາຍການກວດ ${deleteTarget.label}? ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນກັບ.`
                      : `Delete quality review ${deleteTarget.label}? This action cannot be undone.`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => setDeleteTarget(null)}
                >
                  {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Button>
                <Button
                  className="bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(deleteTarget.id)}
                >
                  {deleteMutation.isPending
                    ? language === "lo"
                      ? "ກຳລັງລົບ..."
                      : "Deleting..."
                    : language === "lo"
                      ? "ລົບ"
                      : "Delete"}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Bulk-delete confirmation modal — same portal pattern. Local-
          only rows (extraSales, not yet persisted) are dropped
          locally; DB-backed rows are deleted via the API one at a
          time, then the cache is invalidated. */}
      {pendingBulkDelete &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
            onClick={() => !bulkDeleting && setPendingBulkDelete(false)}
          >
            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="size-10 rounded-full bg-[#fef2f2] flex items-center justify-center shrink-0">
                  <Trash2Icon className="size-5 text-[#dc2626]" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-[#1e293b] dark:text-white mb-1">
                    {language === "lo"
                      ? "ຢືນຢັນລົບທີ່ເລືອກ"
                      : "Confirm bulk delete"}
                  </h3>
                  <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {language === "lo"
                      ? `ລົບ ${formatNumber(bulkSel.count)} ລາຍການທີ່ເລືອກ? ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນກັບ.`
                      : `Delete ${bulkSel.count} selected declaration${bulkSel.count > 1 ? "s" : ""}? This action cannot be undone.`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={bulkDeleting}
                  onClick={() => setPendingBulkDelete(false)}
                >
                  {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Button>
                <Button
                  className="bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                  disabled={bulkDeleting}
                  onClick={async () => {
                    setBulkDeleting(true);
                    try {
                      // Selected IDs come as strings from bulkSel.
                      const selectedIds = Array.from(bulkSel.selected as Set<string>);
                      const localIds = new Set(
                        extraSales.map((x) => String(x.id)),
                      );
                      const dbIds = selectedIds
                        .filter((id) => !localIds.has(id))
                        .map((id) => Number(id))
                        .filter((n) => Number.isFinite(n));
                      // Local-only rows are dropped client-side.
                      setExtraSales((prev) =>
                        prev.filter(
                          (x) => !bulkSel.isSelected(String(x.id)),
                        ),
                      );
                      // DB rows go through the API. Settle all
                      // before invalidating so a single failure
                      // doesn't break the rest.
                      const results = await Promise.allSettled(
                        dbIds.map((id) =>
                          fetch(`/api/production/sales-declarations/${id}`, {
                            method: "DELETE",
                            credentials: "include",
                          }),
                        ),
                      );
                      const failed = results.filter(
                        (r) =>
                          r.status === "rejected" ||
                          (r.status === "fulfilled" && !r.value.ok),
                      ).length;
                      await qc.invalidateQueries({
                        queryKey: ["/api/production/sales-declarations"],
                      });
                      await qc.invalidateQueries({
                        queryKey: ["/api/production/sales-declarations/rows"],
                      });
                      bulkSel.clear();
                      setPendingBulkDelete(false);
                      if (failed > 0) {
                        toast({
                          title:
                            language === "lo"
                              ? "ລົບບໍ່ຄົບ"
                              : "Partial delete",
                          description:
                            language === "lo"
                              ? `${formatNumber(failed)} ລາຍການລົບບໍ່ສຳເລັດ`
                              : `${failed} record(s) failed to delete`,
                          variant: "destructive" as any,
                        });
                      } else {
                        toast({
                          title:
                            language === "lo" ? "ລົບສຳເລັດ" : "Deleted",
                          variant: "success" as any,
                        });
                      }
                    } finally {
                      setBulkDeleting(false);
                    }
                  }}
                >
                  {bulkDeleting
                    ? language === "lo"
                      ? "ກຳລັງລົບ..."
                      : "Deleting..."
                    : language === "lo"
                      ? "ລົບທີ່ເລືອກ"
                      : "Delete selected"}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
