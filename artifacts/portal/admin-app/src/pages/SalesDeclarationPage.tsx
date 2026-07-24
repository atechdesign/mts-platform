import { useState, useEffect, useRef } from "react";
import { Card } from "@admin/components/ui/card";
import { NumberInput } from "@admin/components/NumberInput";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import {
  DollarSignIcon,
  ShipIcon,
  BuildingIcon,
  PlusIcon,
  SearchIcon,
  TrendingUpIcon,
  CheckCircle2Icon,
  ClockIcon,
  EyeIcon,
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
  ArrowRightIcon,
  UserIcon,
  XIcon,
  ListIcon,
  PieChartIcon,
  SlidersHorizontalIcon,
  DownloadIcon,
  CheckIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { formatNumber } from "@admin/lib/utils";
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
import { useSalesDeclarations } from "@admin/hooks/api/useSalesData";
import { normalizeSearchText } from "@admin/lib/searchText";
import { useBulkSelection } from "@admin/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@admin/components/BulkActionBar";
import { useQuery } from "@tanstack/react-query";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLocation } from "wouter";

const COLUMN_SETTINGS_KEY = "mts_sales_decl_columns_v1";
const PAGE_SIZE_OPTIONS = [10, 30, 50, 0];

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  pageTitle: { lo: "ການແຈ້ງຈຳໜ່າຍ", en: "Sales Declaration" },
  pageDesc: {
    lo: "ແຈ້ງການຂາຍແຮ່ທາດ ທັງພາຍໃນ ແລະ ສົ່ງອອກ ພ້ອມລາຄາ ແລະ ລາຍລະອຽດການຂົນສົ່ງ",
    en: "Declare mineral sales both domestic and export with pricing and shipment details",
  },
  breadHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadMining: { lo: "ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ", en: "Mineral & Mining" },
  breadSales: { lo: "ການແຈ້ງຈຳໜ່າຍ", en: "Sales Declaration" },
  listView: { lo: "ລາຍການ", en: "List" },
  summaryView: { lo: "ສະຫຼຸບ", en: "Summary" },
  newDeclaration: { lo: "ແຈ້ງການຂາຍໃໝ່", en: "New Sales Declaration" },
  createBtn: { lo: "ສ້າງການແຈ້ງຈຳໜ່າຍ", en: "New Declaration" },
  mineralType: { lo: "ປະເພດແຮ່ທາດ", en: "Mineral Type" },
  volumeSold: { lo: "ປະລິມານຂາຍ (MT)", en: "Volume Sold (MT)" },
  buyerType: { lo: "ປະເພດຜູ້ຊື້", en: "Buyer Type" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  buyerName: { lo: "ຊື່ຜູ້ຊື້", en: "Buyer Name" },
  price: { lo: "ລາຄາ (USD/MT)", en: "Price (USD/MT)" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  shipmentId: { lo: "ລະຫັດການຂົນສົ່ງ", en: "Shipment ID" },
  submit: { lo: "ສົ່ງແຈ້ງ", en: "Submit Declaration" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  date: { lo: "ວັນທີ", en: "Date" },
  status: { lo: "ສະຖານະ", en: "Status" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  confirmed: { lo: "ຢືນຢັນ", en: "Confirmed" },
  totalSales: { lo: "ຍອດຂາຍລວມ", en: "Total Sales" },
  domesticSales: { lo: "ຂາຍພາຍໃນ", en: "Domestic Sales" },
  exportSales: { lo: "ຂາຍສົ່ງອອກ", en: "Export Sales" },
  declarations: { lo: "ການແຈ້ງ", en: "Declarations" },
  monthlySales: { lo: "ການຂາຍລາຍເດືອນ", en: "Monthly Sales" },
  salesByMineral: { lo: "ຂາຍຕາມປະເພດ", en: "Sales by Mineral" },
  selectMineral: { lo: "ເລືອກແຮ່ທາດ", en: "Select Mineral" },
  selectBuyer: { lo: "ເລືອກປະເພດ", en: "Select Type" },
  filterYear: { lo: "ປີ", en: "Year" },
  filterMineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  filterStatus: { lo: "ສະຖານະ", en: "Status" },
  filterType: { lo: "ປະເພດ", en: "Type" },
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
  showAllCols: { lo: "ເປີດທັງໝົດ", en: "Show all" },
  hideAllCols: { lo: "ປິດທັງໝົດ", en: "Hide all" },
  download: { lo: "ດາວໂຫຼດ", en: "Download" },
  allItems: { lo: "ທັງໝົດ", en: "All" },
  items: { lo: "ລາຍການ", en: "items" },
};

const yearOf = (d: unknown) => String(d ?? "").match(/\d{4}/)?.[0] ?? "";

function StatusBadge({ status, lang }: { status: string; lang: Lang }) {
  const confirmed = status === "confirmed";
  return (
    <Badge
      className={`border-0 text-[10px] ${confirmed ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"}`}
    >
      {confirmed ? t(lb.confirmed, lang) : t(lb.pending, lang)}
    </Badge>
  );
}

import { SalesDeclarationPage as SalesDeclarationPageGov } from "./SalesDeclarationPageGov";
import { isCompanyView } from "@admin/lib/activeRole";

export function SalesDeclarationPage() {
  if (!isCompanyView()) return <SalesDeclarationPageGov />;
  const {
    data: salesResponse,
    isLoading,
    isError,
    refetch: refetchSalesDeclarations,
  } = useSalesDeclarations();
  const myCompany = useMyCompany();

  const SALES_HISTORY_DB: any[] = salesResponse?.data?.SALES_HISTORY || [];
  const MONTHLY_CHART_DB: any[] = salesResponse?.data?.MONTHLY_CHART || [];
  const MINERAL_PIE_DB: any[] = salesResponse?.data?.MINERAL_PIE || [];

  const { language } = useLanguage();
  const lang = language as Lang;
  const [location, navigate] = useLocation();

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
  const TOGGLEABLE_COLUMNS = [
    { key: "volume", label: lb.volumeSold },
    { key: "buyerName", label: lb.buyerName },
    { key: "totalValue", label: lb.totalValue },
    { key: "shipmentId", label: lb.shipmentId },
    { key: "date", label: lb.date },
  ];
  const isColVisible = (key: string) => columnVisibility[key] !== false;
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
  const [formSalesPlanId, setFormSalesPlanId] = useState("");
  const [formMineral, setFormMineral] = useState("");
  const [formVolume, setFormVolume] = useState("");
  const [formBuyerType, setFormBuyerType] = useState("");
  const [formBuyerName, setFormBuyerName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formShipment, setFormShipment] = useState("");
  // Workflow §4.1 detail — permit, transport route, destination, contract +
  // attachments. The backend (sales_declarations) already persists these; the
  // company-facing form historically omitted them.
  const [formPermit, setFormPermit] = useState("");
  const [formTransportMode, setFormTransportMode] = useState("");
  const [formRouteFrom, setFormRouteFrom] = useState("");
  const [formDestination, setFormDestination] = useState("");
  const [formContractNo, setFormContractNo] = useState("");
  const [formContractDate, setFormContractDate] = useState("");
  const [formContractFile, setFormContractFile] = useState<File | null>(null);
  const [formReceiptFile, setFormReceiptFile] = useState<File | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ── Workflow selected document ──
  const [selectedWfSaleId, setSelectedWfSaleId] = useState<number | string | null>(
    null,
  );

  useEffect(() => {
    const cleanLocation = location.split("?")[0]?.split("#")[0] || location;
    if (
      cleanLocation === "/sales-declaration/create" ||
      cleanLocation === "/mineral-quality-control/create"
    ) {
      setCreateOpen(true);
      setWorkflowOpen(false);
      return;
    }

    const detailMatch = cleanLocation.match(
      /^\/(?:sales-declaration|mineral-quality-control)\/([^/]+)$/,
    );
    if (detailMatch) {
      setSelectedWfSaleId(decodeURIComponent(detailMatch[1]));
      setWorkflowOpen(true);
      setView("list");
    }
  }, [location]);

  const closeCreateForm = () => {
    setCreateOpen(false);
    const cleanLocation = location.split("?")[0]?.split("#")[0] || location;
    if (cleanLocation === "/sales-declaration/create") {
      navigate("/sales-declaration");
    } else if (cleanLocation === "/mineral-quality-control/create") {
      navigate("/mineral-quality-control");
    }
  };

  // Real delete: local (unsent) rows are dropped from the optimistic list;
  // persisted rows hit the company-scoped DELETE endpoint then refetch. The
  // backend only lets a company delete its OWN declaration (404 otherwise).
  const handleDeleteSale = async (sale: any) => {
    const isLocalRow = extraSales.some((x) => x.id === sale.id);
    const confirmMsg =
      lang === "lo"
        ? "ທ່ານຕ້ອງການລຶບການແຈ້ງຈຳໜ່າຍນີ້ບໍ?"
        : "Delete this sales declaration?";
    if (typeof window !== "undefined" && !window.confirm(confirmMsg)) return;
    if (isLocalRow) {
      setExtraSales((prev) => prev.filter((x) => x.id !== sale.id));
      return;
    }
    try {
      const res = await fetch(
        `/api/production/sales-declarations/${encodeURIComponent(String(sale.id))}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message || j?.error || `HTTP ${res.status}`);
      }
      await refetchSalesDeclarations();
    } catch (e: any) {
      if (typeof window !== "undefined") {
        window.alert(
          (lang === "lo" ? "ລຶບບໍ່ສຳເລັດ: " : "Delete failed: ") +
            (e?.message || ""),
        );
      }
    }
  };

  const allSales: any[] = [...extraSales, ...SALES_HISTORY_DB];

  const { data: approvedSalesPlans = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "sales-declaration-form", myCompany.companyId],
    enabled: !!myCompany.companyId,
    queryFn: async () => {
      const params = new URLSearchParams({
        approvalStatus: "approved",
        pageSize: "200",
      });
      if (myCompany.companyId) params.set("companyId", String(myCompany.companyId));
      const res = await fetch(`/api/quota-sales?${params.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      const rows = Array.isArray(json) ? json : json.data ?? [];
      return rows.filter((r: any) => {
        const approved = String(r.approvalStatus ?? r.approval_status ?? "") === "approved";
        const own =
          myCompany.companyId == null ||
          Number(r.companyId ?? r.company_id) === Number(myCompany.companyId);
        return approved && own;
      });
    },
  });

  const selectedSalesPlan = approvedSalesPlans.find(
    (p) => String(p.id) === String(formSalesPlanId),
  );

  const selectSalesPlan = (id: string) => {
    const plan = approvedSalesPlans.find((p) => String(p.id) === String(id));
    setFormSalesPlanId(id);
    if (plan) {
      setFormMineral(String(plan.mineralType ?? plan.mineral_type ?? ""));
      setFormBuyerType(
        Number(plan.qtyExport ?? plan.qty_export ?? 0) > 0 ? "export" : "domestic",
      );
    }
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
        s.total ?? "",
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
    a.download = `sales-declarations-${new Date().toISOString().slice(0, 10)}.csv`;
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
    // Status mapping: confirmed = all done; pending = step1 done, step2 active
    const activeIdx = confirmed ? base.length : 1;
    return base.map((s, i) => ({
      ...s,
      status: (confirmed || i < activeIdx
        ? "done"
        : i === activeIdx
          ? "active"
          : "pending") as "done" | "active" | "pending",
    }));
  };

  const wfSteps = selectedWfSale ? buildSalesSteps(selectedWfSale) : [];
  const wfActiveStep = wfSteps.find((s) => s.status === "active");
  const wfDoneCount = wfSteps.filter((s) => s.status === "done").length;
  const wfProgress =
    wfSteps.length > 0 ? Math.round((wfDoneCount / wfSteps.length) * 100) : 0;

  const handleSubmit = async () => {
    setCreateError(null);
    if (!formSalesPlanId) {
      setCreateError(
        lang === "lo"
          ? "ກະລຸນາເລືອກແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ"
          : "Select an approved sales plan",
      );
      return;
    }
    const vol = Number(formVolume) || 0;
    const pr = Number(formPrice) || 0;
    if (!formMineral || vol <= 0 || pr <= 0) {
      setCreateError(
        lang === "lo"
          ? "ກະລຸນາໃສ່ແຮ່ທາດ, ປະລິມານ ແລະ ລາຄາໃຫ້ຖືກຕ້ອງ"
          : "Enter mineral, volume, and price",
      );
      return;
    }
    setSubmitting(true);
    try {
      let token: string | null = null;
      try {
        token = localStorage.getItem("auth_token");
      } catch {
        token = null;
      }
      const authHeader: Record<string, string> = {};
      if (token) authHeader.Authorization = `Bearer ${token}`;

      // Upload attachments (sale contract + commitment-payment receipt) first,
      // then persist the returned /uploads/<file> URLs on the declaration.
      const uploadFile = async (file: File | null): Promise<string> => {
        if (!file) return "";
        const fd = new FormData();
        fd.append("files", file);
        const up = await fetch("/api/upload", {
          method: "POST",
          credentials: "include",
          headers: authHeader,
          body: fd,
        });
        const uj = await up.json().catch(() => null);
        if (!up.ok) throw new Error(uj?.error || "ອັບໂຫລດໄຟລ໌ບໍ່ສຳເລັດ");
        return Array.isArray(uj?.urls) && uj.urls[0] ? String(uj.urls[0]) : "";
      };
      const [contractFileUrl, receiptFileUrl] = await Promise.all([
        uploadFile(formContractFile),
        uploadFile(formReceiptFile),
      ]);

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...authHeader,
      };
      const res = await fetch("/api/production/sales-declarations", {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({
          companyId: myCompany.companyId,
          companyName: myCompany.companyName,
          salesPlanId: Number(formSalesPlanId),
          mineralType: formMineral,
          volume: vol,
          buyerType: formBuyerType || "domestic",
          buyerName: formBuyerName || "—",
          price: pr,
          totalValue: vol * pr,
          shipmentId: formShipment || `SD-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
          saleDate: new Date().toISOString(),
          status: "pending",
          // Workflow §4.1 detail
          miningLicenseId: formPermit || undefined,
          transportMode: formTransportMode || undefined,
          routeFrom: formRouteFrom || undefined,
          destinationCountry: formDestination || undefined,
          contractNo: formContractNo || undefined,
          contractDate: formContractDate || undefined,
          contractFileUrl: contractFileUrl || undefined,
          receiptFileUrl: receiptFileUrl || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.message || json?.error || `HTTP ${res.status}`);
      }
      await refetchSalesDeclarations();
    } catch (e: any) {
      setCreateError(e?.message || "Failed to submit declaration");
      return;
    } finally {
      setSubmitting(false);
    }
    setFormSalesPlanId("");
    setFormMineral("");
    setFormVolume("");
    setFormBuyerType("");
    setFormBuyerName("");
    setFormPrice("");
    setFormShipment("");
    setFormPermit("");
    setFormTransportMode("");
    setFormRouteFrom("");
    setFormDestination("");
    setFormContractNo("");
    setFormContractDate("");
    setFormContractFile(null);
    setFormReceiptFile(null);
    closeCreateForm();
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
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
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
                  <div className="px-4 py-3 flex items-center justify-between border-b border-[#c7d2fe]/40 dark:border-[#3730a3]/40">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                        <BotIcon className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                        {lang === "lo" ? "AI ວິເຄາະການຈຳໜ່າຍ" : "AI Sales Analysis"}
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
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0]/50 dark:border-[#2a2d3e]/50">
                      <p className="text-[10px] text-[#94a3b8] uppercase ">
                        {lang === "lo" ? "ທັງໝົດ" : "Total"}
                      </p>
                      <p className="text-sm font-bold text-[#4f46e5] mt-1">
                        {formatNumber(allSales.length)}
                      </p>
                    </div>
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0]/50 dark:border-[#2a2d3e]/50">
                      <p className="text-[10px] text-[#94a3b8] uppercase ">
                        {lang === "lo" ? "ບັນຫາ" : "Issues"}
                      </p>
                      <p className="text-sm font-bold text-[#dc2626] mt-1">
                        {formatNumber(anomalousSales.length)}
                      </p>
                    </div>
                    <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-2.5 border border-[#e2e8f0]/50 dark:border-[#2a2d3e]/50">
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
                            : "No issues — all declarations normal"}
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
                        {lang === "lo" ? "ເອກະສານ/ການແຈ້ງ" : "Declaration"}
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
                              className="h-full rounded-full bg-[#4f46e5] transition-all"
                              style={{ width: `${wfProgress}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-[#64748b] ">
                              {lang === "lo" ? "ຄວາມຄືບໜ້າ" : "Progress"}
                            </span>
                            <span className="text-[11px] font-bold text-[#4f46e5]">
                              {wfProgress}%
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
                            const isLast = idx === wfSteps.length - 1;
                            return (
                              <div key={idx} className="flex gap-3">
                                <div className="flex flex-col items-center">
                                  <div
                                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 ${isDone ? "border-[#059669] bg-[#dcfce7]" : isActive ? "border-[#4f46e5] bg-[#eef2ff]" : "border-[#cbd5e1] bg-white dark:bg-[#1a1d2e]"}`}
                                  >
                                    {isDone && (
                                      <CheckCircle2Icon className="w-4 h-4 text-[#059669]" />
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
                                  className={`flex-1 mb-3 rounded-2xl border p-3.5 ${isDone ? "border-[#bbf7d0] bg-[#f0fdf4] dark:bg-[#052e1a]/40" : isActive ? "border-[#c7d2fe] bg-[#eef2ff] dark:bg-[#312e5f]/30" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}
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
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:hover:bg-[#232640] text-[#1e293b] dark:text-white"}`}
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
                          className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#16192a]"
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

            {/* ── 4. Create ── */}
            <Button
              onClick={() => {
                if (createOpen) {
                  closeCreateForm();
                } else {
                  navigate("/sales-declaration/create");
                }
                setView("list");
                closeAllDropdowns();
              }}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-total-sales"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.totalSales, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  ${(totalSalesValue / 1000000).toFixed(1)}M
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.totalValue, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#eef2ff]">
                <DollarSignIcon className="w-5 h-5 text-[#4f46e5]" />
              </div>
            </div>
            {/* Removed a hardcoded "+8.2%" trend badge — there is no real
                prior-period comparison in the data to compute it from. */}
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-export-sales"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.exportSales, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {formatNumber(exportCount)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {t(lb.declarations, lang)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-[#faf5ff]">
                <ShipIcon className="w-5 h-5 text-[#7c3aed]" />
              </div>
            </div>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
            data-testid="kpi-domestic-sales"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-[#94a3b8] ">
                  {t(lb.domesticSales, lang)}
                </p>
                <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5">
                  {formatNumber(domesticCount)}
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
                    onClick={closeCreateForm}
                    className="text-[#94a3b8] hover:text-[#64748b]"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
                  <div className="lg:col-span-3">
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ" : "Approved Sales Plan"}
                    </label>
                    <Select value={formSalesPlanId} onValueChange={selectSalesPlan}>
                      <SelectTrigger
                        className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        data-testid="select-sales-declaration-plan"
                      >
                        <SelectValue
                          placeholder={
                            lang === "lo"
                              ? "ເລືອກແຜນການຈຳໜ່າຍ"
                              : "Select approved sales plan"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {approvedSalesPlans.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            #{p.id} · {p.mineralType ?? p.mineral_type ?? "—"} ·{" "}
                            {p.year ?? "—"} ·{" "}
                            {Number(p.qtyTotal ?? p.qty_total ?? 0).toLocaleString()}{" "}
                            {p.unit ?? ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedSalesPlan && (
                      <p className="mt-1 text-[11px] text-[#94a3b8]">
                        {lang === "lo" ? "ອ້າງອີງແຜນ" : "Plan ref"} #{selectedSalesPlan.id}
                        {selectedSalesPlan.quotaPlanId || selectedSalesPlan.quota_plan_id
                          ? ` · quota #${selectedSalesPlan.quotaPlanId ?? selectedSalesPlan.quota_plan_id}`
                          : ""}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {t(lb.mineralType, lang)}
                    </label>
                    <Input
                      value={formMineral}
                      onChange={(e) => setFormMineral(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="input-sale-mineral"
                      readOnly={!!selectedSalesPlan}
                      placeholder={t(lb.selectMineral, lang)}
                    />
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
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ໃບອະນຸຍາດ / ໃບອະນຸຍາດຂຸດຄົ້ນ" : "Mining permit / license no."}
                    </label>
                    <Input
                      value={formPermit}
                      onChange={(e) => setFormPermit(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder={lang === "lo" ? "ເລກໃບອະນຸຍາດ" : "License no."}
                      data-testid="input-mining-license"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ຮູບແບບການຂົນສົ່ງ" : "Transport mode"}
                    </label>
                    <Input
                      value={formTransportMode}
                      onChange={(e) => setFormTransportMode(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder={lang === "lo" ? "ລົດບັນທຸກ / ເຮືອ / ..." : "Truck / vessel / ..."}
                      data-testid="input-transport-mode"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ເສັ້ນທາງຂົນສົ່ງ (ຕົ້ນທາງ)" : "Transport route (origin)"}
                    </label>
                    <Input
                      value={formRouteFrom}
                      onChange={(e) => setFormRouteFrom(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder={lang === "lo" ? "ຕົ້ນທາງ" : "Origin"}
                      data-testid="input-route-from"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ປາຍທາງ (ປະເທດ)" : "Destination (country)"}
                    </label>
                    <Input
                      value={formDestination}
                      onChange={(e) => setFormDestination(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder={lang === "lo" ? "ປະເທດປາຍທາງ" : "Destination country"}
                      data-testid="input-destination"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ເລກສັນຍາຊື້ຂາຍ" : "Sale contract no."}
                    </label>
                    <Input
                      value={formContractNo}
                      onChange={(e) => setFormContractNo(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder={lang === "lo" ? "ເລກສັນຍາ" : "Contract no."}
                      data-testid="input-contract-no"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ວັນທີສັນຍາ" : "Contract date"}
                    </label>
                    <Input
                      type="date"
                      value={formContractDate}
                      onChange={(e) => setFormContractDate(e.target.value)}
                      className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      data-testid="input-contract-date"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ໄຟລ໌ສັນຍາຊື້ຂາຍ" : "Sale contract file"}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => setFormContractFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-[#94a3b8] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-[#eef2ff] file:text-[#4f46e5]"
                      data-testid="input-contract-file"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#94a3b8] block mb-1.5 ">
                      {lang === "lo" ? "ໄຟລ໌ໃບແຈ້ງເກັບເງິນພັນທະ" : "Commitment-payment receipt file"}
                    </label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => setFormReceiptFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-[#94a3b8] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-[#eef2ff] file:text-[#4f46e5]"
                      data-testid="input-receipt-file"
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
                {createError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {createError}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2 rounded-xl text-sm"
                    data-testid="button-submit-declaration"
                  >
                    <CheckCircle2Icon className="w-4 h-4" />{" "}
                    {submitting
                      ? lang === "lo"
                        ? "ກຳລັງສົ່ງ..."
                        : "Submitting..."
                      : t(lb.submit, lang)}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={closeCreateForm}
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
                itemLabelLao="ການແຈ້ງ"
                itemLabelEn="declarations"
                onCancel={() => bulkSel.clear()}
                onDownload={() => exportCsv(true)}
                onDelete={() => {
                  setExtraSales((prev) =>
                    prev.filter((x) => !bulkSel.isSelected(String(x.id))),
                  );
                  bulkSel.clear();
                }}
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
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger
                  className="h-9 text-xs rounded-lg w-[120px] border-[#e2e8f0] dark:border-[#2d3348]"
                  data-testid="filter-year"
                >
                  <SelectValue placeholder={t(lb.filterYear, lang)} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t(lb.filterYear, lang)}: {t(lb.all, lang)}</SelectItem>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={mineralFilter} onValueChange={setMineralFilter}>
                <SelectTrigger
                  className="h-9 text-xs rounded-lg w-[140px] border-[#e2e8f0] dark:border-[#2d3348]"
                  data-testid="filter-mineral"
                >
                  <SelectValue placeholder={t(lb.filterMineral, lang)} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t(lb.filterMineral, lang)}: {t(lb.all, lang)}</SelectItem>
                  {mineralOptions.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger
                  className="h-9 text-xs rounded-lg w-[130px] border-[#e2e8f0] dark:border-[#2d3348]"
                  data-testid="filter-status"
                >
                  <SelectValue placeholder={t(lb.filterStatus, lang)} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t(lb.filterStatus, lang)}: {t(lb.all, lang)}</SelectItem>
                  <SelectItem value="confirmed">{t(lb.confirmed, lang)}</SelectItem>
                  <SelectItem value="pending">{t(lb.pending, lang)}</SelectItem>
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
                  <SelectItem value="all">{t(lb.filterType, lang)}: {t(lb.all, lang)}</SelectItem>
                  <SelectItem value="domestic">{t(lb.domestic, lang)}</SelectItem>
                  <SelectItem value="export">{t(lb.export, lang)}</SelectItem>
                </SelectContent>
              </Select>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative" ref={columnSettingsRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] hover:border-[#cbd5e1] text-xs"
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
                            className="flex items-center justify-between w-full px-4 py-2 hover:bg-[#f8fafc] dark:hover:bg-[#232640] transition-colors"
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
                  className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] hover:border-[#cbd5e1] text-xs transition-colors"
                  data-testid="button-download-csv"
                >
                  <DownloadIcon className="size-4 text-[#4f46e5]" />
                  <span>{t(lb.download, lang)}</span>
                </button>
              </div>
            </div>
            )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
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
                      <th className="text-left py-2.5 px-3 font-normal text-xs w-10">
                        {t(lb.seq, lang)}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {t(lb.company, lang)}
                      </th>
                      <th className="text-left py-2.5 px-3 font-normal text-xs">
                        {t(lb.mineralType, lang)}
                      </th>
                      {isColVisible("volume") && (
                        <th className="text-right py-2.5 px-3 font-normal text-xs">
                          {t(lb.volumeSold, lang)}
                        </th>
                      )}
                      <th className="text-center py-2.5 px-3 font-normal text-xs">
                        {t(lb.buyerType, lang)}
                      </th>
                      {isColVisible("buyerName") && (
                        <th className="text-left py-2.5 px-3 font-normal text-xs">
                          {t(lb.buyerName, lang)}
                        </th>
                      )}
                      {isColVisible("totalValue") && (
                        <th className="text-right py-2.5 px-3 font-normal text-xs">
                          {t(lb.totalValue, lang)}
                        </th>
                      )}
                      {isColVisible("shipmentId") && (
                        <th className="text-center py-2.5 px-3 font-normal text-xs">
                          {t(lb.shipmentId, lang)}
                        </th>
                      )}
                      {isColVisible("date") && (
                        <th className="text-center py-2.5 px-3 font-normal text-xs">
                          {t(lb.date, lang)}
                        </th>
                      )}
                      <th className="text-center py-2.5 px-3 font-normal text-xs">
                        {t(lb.status, lang)}
                      </th>
                      <th className="text-center py-2.5 px-3 font-normal text-xs">
                        {t(lb.manage, lang)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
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
                          className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:hover:bg-[#16192a]"
                          data-testid={`row-sale-${sale.id}`}
                        >
                          <td className="py-3 px-3">
                            <BulkCheckbox
                              checked={bulkSel.isSelected(String(sale.id))}
                              onChange={() => bulkSel.toggle(String(sale.id))}
                              ariaLabel={`Select declaration ${sale.id}`}
                            />
                          </td>
                          <td className="py-3 px-3 text-[#94a3b8] text-xs">
                            {rowOffset + idx + 1}
                          </td>
                          <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white">
                            {sale.company ? t(sale.company, lang) : "—"}
                          </td>
                          <td className="py-3 px-3 text-[#64748b]">
                            {sale.mineral ? t(sale.mineral, lang) : "—"}
                          </td>
                          {isColVisible("volume") && (
                            <td className="py-3 px-3 text-right text-[#1e293b] dark:text-white font-semibold">
                              {Number(sale.volume).toLocaleString()}
                            </td>
                          )}
                          <td className="py-3 px-3 text-center">
                            <Badge
                              className={`border-0 text-[10px] ${sale.buyer === "export" ? "bg-[#faf5ff] text-purple-600 dark:bg-purple-900/20" : "bg-[#f0fdf4] text-emerald-600 dark:bg-emerald-900/20"}`}
                            >
                              {sale.buyer === "export"
                                ? t(lb.export, lang)
                                : t(lb.domestic, lang)}
                            </Badge>
                          </td>
                          {isColVisible("buyerName") && (
                            <td className="py-3 px-3 text-[#64748b] text-xs">
                              {sale.buyerName}
                            </td>
                          )}
                          {isColVisible("totalValue") && (
                            <td className="py-3 px-3 text-right font-semibold text-[#4f46e5]">
                              {formatNumber(sale.total)}
                            </td>
                          )}
                          {isColVisible("shipmentId") && (
                            <td className="py-3 px-3 text-center text-xs font-mono text-[#64748b]">
                              {sale.shipmentId}
                            </td>
                          )}
                          {isColVisible("date") && (
                            <td className="py-3 px-3 text-center text-xs text-[#64748b]">
                              {sale.date}
                            </td>
                          )}
                          <td className="py-3 px-3 text-center">
                            <StatusBadge status={sale.status} lang={lang} />
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#0035BD] hover:bg-[#eef2ff] rounded-lg text-xs"
                                onClick={() =>
                                  navigate(
                                    `/sales-declaration/${encodeURIComponent(String(sale.id))}`,
                                  )
                                }
                              >
                                <EyeIcon className="w-3 h-3" />
                                <span>{t(lb.view, lang)}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                                onClick={() => handleDeleteSale(sale)}
                              >
                                <Trash2Icon className="w-3 h-3" />
                                <span>{t(lb.del, lang)}</span>
                              </Button>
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
                              className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:hover:bg-[#232640]"}`}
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
    </div>
  );
}
