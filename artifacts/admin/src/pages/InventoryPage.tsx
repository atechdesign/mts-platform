import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PackageIcon,
  TruckIcon,
  MapPinIcon,
  PlusIcon,
  RefreshCwIcon,
  AlertCircleIcon,
  XIcon,
  FileTextIcon,
  ShieldCheckIcon,
  LockIcon,
  DownloadIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  QrCodeIcon,
  ScaleIcon,
  HashIcon,
  CalendarIcon,
  InfoIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  ClockIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CheckIcon,
  Building2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { MINERAL_TYPE_OPTIONS } from "@/lib/resourceFormula";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";

/**
 * InventoryPage — government-side view of the mineral inventory module.
 *
 * Single-view layout: KPI cards on top, then a unified ledger table that
 * matches the design of CompanyManagementPage — search + filter row in
 * the header, bulk-select checkbox column, pagination footer with
 * page-size selector and "Showing X–Y of Z" range text.
 *
 * Data source: /api/inventory (scoped by company on the server side for
 * non-gov callers; government users see all companies and can ?companyId=N).
 */

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

const ITEMS_PER_PAGE = 10;

interface LedgerRow {
  id: number;
  company_id: number;
  company_name: string | null;
  mineral_type: string;
  qty: string;
  unit: string;
  type: "IN" | "OUT";
  permit_ref: string | null;
  stockpile_id: number | null;
  stockpile_name: string | null;
  occurred_at: string;
  status: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

interface SummaryResponse {
  totalIn: number;
  totalOut: number;
  currentStock: number;
  inTransit: number;
  mineralCount: number;
}

interface ByMineralRow {
  mineral_type: string;
  total_in: number;
  total_out: number;
  current_stock: number;
}

export default function InventoryPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const qc = useQueryClient();

  // ── Filters (gov user can pick a company; defaults to all companies) ──
  const [companyFilter, setCompanyFilter] = useState<string>("");
  const [mineralFilter, setMineralFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"" | "IN" | "OUT">("");
  const [addOpen, setAddOpen] = useState(false);

  // ── Ledger UI state ──
  const [searchQ, setSearchQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<LedgerRow | null>(null);

  // ── Pagination + bulk-select (matches CompanyManagementPage) ──
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(ITEMS_PER_PAGE);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement | null>(null);
  const bulkSel = useBulkSelection<number>();

  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "inventory"],
    queryFn: async () => {
      // No pagination params → API returns the full company list as a bare
      // array (single cached request). `?pageSize=500` would be clamped to
      // 100 by the API and silently drop most companies.
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : (json?.data ?? []);
    },
  });

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (companyFilter) p.set("companyId", companyFilter);
    if (mineralFilter) p.set("mineralType", mineralFilter);
    if (typeFilter) p.set("type", typeFilter);
    p.set("pageSize", "500");
    return p.toString();
  }, [companyFilter, mineralFilter, typeFilter]);

  // ── Summary cards ──
  const {
    data: summary,
    isLoading: summaryLoading,
    error: summaryError,
    refetch: refetchSummary,
  } = useQuery<SummaryResponse>({
    queryKey: ["/api/inventory/summary", companyFilter],
    queryFn: async () => {
      const url = companyFilter
        ? `/api/inventory/summary?companyId=${encodeURIComponent(companyFilter)}`
        : "/api/inventory/summary";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}`);
      return (await res.json()) as SummaryResponse;
    },
  });

  // ── Ledger ──
  const {
    data: ledgerResp,
    isLoading: ledgerLoading,
    refetch: refetchLedger,
  } = useQuery<{ data: LedgerRow[] }>({
    queryKey: ["/api/inventory", queryString],
    queryFn: async () => {
      const res = await fetch(`/api/inventory?${queryString}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
  });
  const ledger: LedgerRow[] = ledgerResp?.data ?? [];

  // ── Per-mineral breakdown ──
  const { data: byMineralResp } = useQuery<{ data: ByMineralRow[] }>({
    queryKey: ["/api/inventory/by-mineral", companyFilter],
    queryFn: async () => {
      const url = companyFilter
        ? `/api/inventory/by-mineral?companyId=${encodeURIComponent(companyFilter)}`
        : "/api/inventory/by-mineral";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
  });
  const byMineral: ByMineralRow[] = byMineralResp?.data ?? [];

  // ── Add-row mutation ──
  const addMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch("/api/inventory", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        let detail = text;
        try {
          const j = JSON.parse(text);
          detail = j.error || j.detail || text;
        } catch {
          // body wasn't JSON
        }
        throw new Error(detail || `${res.status} ${res.statusText}`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/inventory"] });
      qc.invalidateQueries({ queryKey: ["/api/inventory/summary"] });
      qc.invalidateQueries({ queryKey: ["/api/inventory/by-mineral"] });
      qc.invalidateQueries({ queryKey: ["/api/inventory/by-location"] });
      toast({
        variant: "success",
        title: t("ບັນທຶກການເຄື່ອນໄຫວສຳເລັດ", "Movement recorded", lang),
      });
      setAddOpen(false);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      toast({
        variant: "destructive",
        title: t("ບັນທຶກບໍ່ສຳເລັດ", "Could not save", lang),
        description: msg,
      });
    },
  });

  // ── Helpers ──
  const formatDate = (d: string | null | undefined) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleString("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(d);
    }
  };

  // ── PRD: Audit status — collapses raw workflow status into 3 buckets ──
  // verified  : record is closed/reconciled
  // pending   : awaiting audit / in-progress checks
  // discrepancy: rejected / flagged / anomaly
  type AuditBucket = "verified" | "pending" | "discrepancy";
  const auditBucket = (s: string | null | undefined): AuditBucket => {
    const v = String(s ?? "").toLowerCase();
    if (
      v.includes("reject") ||
      v.includes("discrep") ||
      v.includes("anomal") ||
      v.includes("flag")
    )
      return "discrepancy";
    if (
      v === "approved" ||
      v === "verified" ||
      v === "recorded" ||
      v === "complete" ||
      v === "completed" ||
      v === "closed" ||
      v === "reconciled"
    )
      return "verified";
    return "pending";
  };
  const auditChip = (s: string | null | undefined) => {
    const b = auditBucket(s);
    const map = {
      verified: {
        bg: "bg-emerald-50",
        text: "text-emerald-700",
        ring: "ring-emerald-200",
        Icon: CheckCircle2Icon,
        label: t("ກວດສອບແລ້ວ", "Verified", lang),
      },
      pending: {
        bg: "bg-amber-50",
        text: "text-amber-700",
        ring: "ring-amber-200",
        Icon: ClockIcon,
        label: t("ລໍຖ້າກວດສອບ", "Pending Audit", lang),
      },
      discrepancy: {
        bg: "bg-red-50",
        text: "text-red-700",
        ring: "ring-red-200",
        Icon: AlertTriangleIcon,
        label: t("ມີຄວາມຜິດປົກກະຕິ", "Discrepancy", lang),
      },
    }[b];
    const { Icon } = map;
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ${map.bg} ${map.text} ${map.ring}`}
      >
        <Icon className="size-3" />
        {map.label}
      </span>
    );
  };

  // ── PRD: build a running-balance view of the ledger ──
  // We rebuild oldest-first so the running balance is meaningful, then
  // reverse for newest-first display.
  const ledgerView = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const filtered = ledger.filter((r) => {
      if (dateFrom) {
        const d = new Date(r.occurred_at).getTime();
        if (d < new Date(dateFrom).getTime()) return false;
      }
      if (dateTo) {
        const d = new Date(r.occurred_at).getTime();
        if (d > new Date(dateTo).getTime() + 86400000) return false;
      }
      if (!q) return true;
      return (
        String(r.id).includes(q) ||
        (r.company_name ?? "").toLowerCase().includes(q) ||
        (r.mineral_type ?? "").toLowerCase().includes(q) ||
        (r.stockpile_name ?? "").toLowerCase().includes(q) ||
        (r.permit_ref ?? "").toLowerCase().includes(q)
      );
    });
    // Sort oldest-first to compute running balance per mineral
    const asc = [...filtered].sort(
      (a, b) =>
        new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime(),
    );
    const balances: Record<string, number> = {};
    const withBalance = asc.map((r) => {
      const key = r.mineral_type;
      const prev = balances[key] ?? 0;
      const qty = Number(r.qty || 0);
      const next = r.type === "IN" ? prev + qty : prev - qty;
      balances[key] = next;
      return { ...r, _netBalance: next };
    });
    return withBalance.reverse();
  }, [ledger, searchQ, dateFrom, dateTo]);

  // ── Pagination derived state ──
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(ledgerView.length / Math.max(1, pageSize)));
  // Snap back to the last valid page if filters shrink the list.
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  // Reset to page 1 when filter inputs change.
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQ, dateFrom, dateTo, companyFilter, mineralFilter, typeFilter]);

  const paginatedRows = isShowAll
    ? ledgerView
    : ledgerView.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginatedIds = useMemo(
    () => paginatedRows.map((r: any) => r.id as number),
    [paginatedRows],
  );

  const allVisibleSelected =
    paginatedIds.length > 0 && bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected =
    paginatedIds.length > 0 && bulkSel.someSelectedAmong(paginatedIds);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const pageNumbers = useMemo<(number | string)[]>(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      ) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  // ── PRD KPI computations ──
  // Total Stock          : sum of current_stock across all minerals
  // In-Transit           : from summary (outbound rows marked in-transit/pending)
  // Reserved for Sale    : ledger entries with permit_ref & still pending out
  //                        (heuristic: pending OUT rows have a permit attached)
  // Available for Dist.  : Total Stock − Reserved
  const kpis = useMemo(() => {
    const totalStock = byMineral.reduce(
      (sum, m) => sum + Number(m.current_stock || 0),
      0,
    );
    const inTransit = Number(summary?.inTransit ?? 0);
    const reserved = ledger.reduce((sum, r) => {
      if (r.type !== "OUT") return sum;
      if (!r.permit_ref) return sum;
      const b = auditBucket(r.status);
      if (b !== "pending") return sum;
      return sum + Number(r.qty || 0);
    }, 0);
    const available = Math.max(0, totalStock - reserved);
    return { totalStock, inTransit, reserved, available };
  }, [byMineral, summary, ledger]);

  // ── Export helpers (CSV is fine for Excel; PDF prints the current view) ──
  const exportCsv = () => {
    const headers = [
      "Date",
      "Transaction ID",
      "Mineral Type",
      "Company / Yard",
      "In (+T)",
      "Out (-T)",
      "Net Balance",
      "Permit Ref",
      "Status",
    ];
    const rows = ledgerView.map((r: any) => [
      r.occurred_at,
      `TXN-${String(r.id).padStart(6, "0")}`,
      r.mineral_type,
      `${r.company_name ?? ""}${r.stockpile_name ? " / " + r.stockpile_name : ""}`,
      r.type === "IN" ? r.qty : "",
      r.type === "OUT" ? r.qty : "",
      r._netBalance,
      r.permit_ref ?? "",
      auditBucket(r.status),
    ]);
    const csv = [headers, ...rows]
      .map((r) =>
        r
          .map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportMenuOpen(false);
  };
  const exportPdf = () => {
    // Browser-native print → user picks "Save as PDF". Avoids a heavy lib.
    window.print();
    setExportMenuOpen(false);
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      {/* Sticky header */}
      <div className="sticky top-[64px] z-10 bg-[#f8faff]/90 dark:bg-[#0f111a]/90 backdrop-blur-sm px-6 pt-4 pb-3 flex flex-col gap-3">
        <nav className="flex items-center gap-1 text-xs text-[#64748b]">
          <span>{t("ການດຳເນີນງານ", "Operations", lang)}</span>
          <span className="mx-1">›</span>
          <span className="text-[#4f46e5] font-medium">
            {t("ຄັງແຮ່ທາດ", "Inventory", lang)}
          </span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-[#4f46e5] flex items-center justify-center shadow-md shadow-[#4f46e5]/25 shrink-0">
              <PackageIcon className="size-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-[22px] font-bold text-[#1e293b] dark:text-white leading-tight">
                {t("ຄັງແຮ່ທາດ", "Mineral Inventory", lang)}
              </h1>
              <p className="text-[11px] text-[#64748b] truncate">
                {t(
                  "ບັນຊີຄັງລະດັບຊາດ — ການເຄື່ອນໄຫວເຂົ້າ/ອອກ ແລະ ສະຖານະຄັງ",
                  "National inventory ledger — IN/OUT movements + current stock",
                  lang,
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => {
                refetchSummary();
                refetchLedger();
              }}
              className="h-9 gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs"
            >
              <RefreshCwIcon className="size-3.5" />
              {t("ໂຫຼດໃໝ່", "Reload", lang)}
            </Button>
            <Button
              onClick={() => setAddOpen(true)}
              className="h-9 gap-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold"
              data-testid="btn-add-inventory"
            >
              <PlusIcon className="size-4" />
              {t("ບັນທຶກການເຄື່ອນໄຫວ", "Record Movement", lang)}
            </Button>
          </div>
        </div>
      </div>

      {summaryError && (
        <div
          className="mx-6 mt-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-3"
          data-testid="inventory-error"
        >
          <AlertCircleIcon className="size-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">
            {t(
              "ໂຫຼດຂໍ້ມູນຄັງບໍ່ສຳເລັດ — ກວດສອບການເຊື່ອມຕໍ່",
              "Could not load inventory data — check connection",
              lang,
            )}
          </p>
        </div>
      )}

      {/* ── Body ── */}
      <div className="px-6 py-5 space-y-5">
        {/* ── PRD KPI cards (Purple / Slate theme) ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <PrdKpiCard
            label={t("ສະຕັອກລວມທັງໝົດ", "Total Stock", lang)}
            value={summaryLoading ? "…" : fmt(kpis.totalStock)}
            sub={t("ໂຕນ — ທຸກລານພັກ", "tons — across all yards", lang)}
            icon={PackageIcon}
            tone="indigo"
          />
          <PrdKpiCard
            label={t("ກຳລັງຂົນສົ່ງ", "In-Transit", lang)}
            value={summaryLoading ? "…" : fmt(kpis.inTransit)}
            sub={t("ໂຕນ — ກຳລັງເຄື່ອນຍ້າຍ", "tons — currently moving", lang)}
            icon={TruckIcon}
            tone="violet"
          />
          <PrdKpiCard
            label={t("ສຳຮອງເພື່ອຂາຍ", "Reserved for Sale", lang)}
            value={summaryLoading ? "…" : fmt(kpis.reserved)}
            sub={t("ໂຕນ — ມີ permit ຜູກ", "tons — bound to a permit", lang)}
            icon={ScaleIcon}
            tone="slate"
          />
          <PrdKpiCard
            label={t("ພ້ອມຈັດສັນ", "Available for Distribution", lang)}
            value={summaryLoading ? "…" : fmt(kpis.available)}
            sub={t(
              "ໂຕນ — ສະຕັອກລົບສຳຮອງ",
              "tons — stock minus reserved",
              lang,
            )}
            icon={ShieldCheckIcon}
            tone="emerald"
          />
        </div>

        {/* ── Immutable ledger notice ── */}
        <div className="bg-[#eef2ff] border border-[#c7d2fe] dark:border-[#312e5f] rounded-xl px-4 py-2.5 flex items-start gap-2.5">
          <LockIcon className="size-4 text-[#4f46e5] mt-0.5 shrink-0" />
          <p className="text-[12px] text-[#3730a3] leading-relaxed">
            {t(
              "ບັນຊີຄັງເປັນແບບບໍ່ສາມາດແກ້ໄຂໂດຍກົງ — ການແກ້ໄຂຕ້ອງຜ່ານ «Transaction Adjustment» ເທົ່ານັ້ນ ເພື່ອຮັກສາ audit trail.",
              "Ledger entries are immutable — direct edits are blocked. Corrections must go through a Transaction Adjustment to preserve the audit trail.",
              lang,
            )}
          </p>
        </div>

        {/* ── Mineral Inventory Ledger (clone of CompanyManagementPage table) ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
          {/* Header: bulk-action bar (when rows selected) OR search + filter row */}
          <div className="px-3 sm:px-6 py-4">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ລາຍການ"
                itemLabelEn="entries"
                onCancel={() => bulkSel.clear()}
                onDownload={exportCsv}
              />
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap flex-1">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder={t(
                        "ຄົ້ນຫາ TXN, ບໍລິສັດ, ແຮ່ທາດ, ລານພັກ, permit...",
                        "Search TXN, company, mineral, yard, permit...",
                        lang,
                      )}
                      className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                      data-testid="input-search-inventory"
                    />
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
                  </div>
                  <SearchableDropdown
                    value={companyFilter || "all"}
                    onChange={(v) => setCompanyFilter(v === "all" ? "" : v)}
                    options={[
                      { value: "all", label: t("ບໍລິສັດທັງໝົດ", "All companies", lang) },
                      ...companies.map((c) => ({
                        value: String(c.id),
                        label: c.nameLao || c.name_lao || c.nameEnglish || `#${c.id}`,
                      })),
                    ]}
                    data-testid="select-inventory-company"
                  />
                  <SearchableDropdown
                    value={mineralFilter || "all"}
                    onChange={(v) => setMineralFilter(v === "all" ? "" : v)}
                    options={[
                      { value: "all", label: t("ແຮ່ທາດທັງໝົດ", "All minerals", lang) },
                      ...MINERAL_TYPE_OPTIONS.map((m) => ({
                        value: m.label,
                        label: m.label,
                      })),
                    ]}
                    data-testid="select-inventory-mineral"
                  />
                  <SearchableDropdown
                    value={typeFilter || "all"}
                    onChange={(v) =>
                      setTypeFilter(v === "all" ? "" : (v as "IN" | "OUT"))
                    }
                    searchable={false}
                    options={[
                      { value: "all", label: t("ປະເພດທັງໝົດ", "All types", lang) },
                      { value: "IN", label: t("ນຳເຂົ້າ (IN)", "Inbound (IN)", lang) },
                      { value: "OUT", label: t("ນຳອອກ (OUT)", "Outbound (OUT)", lang) },
                    ]}
                    data-testid="select-inventory-type"
                  />
                  <button
                    onClick={() => setAdvancedOpen((v) => !v)}
                    className={`flex items-center gap-1.5 h-10 px-3 rounded-lg border text-sm transition-colors shrink-0 ${advancedOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                    data-testid="btn-toggle-advanced"
                  >
                    <SlidersHorizontalIcon className="size-4 shrink-0" />
                    <span className="hidden sm:inline">
                      {t("ກອງຂັ້ນສູງ", "Advanced", lang)}
                    </span>
                  </button>
                  {(searchQ.trim() !== "" ||
                    companyFilter !== "" ||
                    mineralFilter !== "" ||
                    typeFilter !== "" ||
                    dateFrom !== "" ||
                    dateTo !== "") && (
                    <button
                      onClick={() => {
                        setSearchQ("");
                        setCompanyFilter("");
                        setMineralFilter("");
                        setTypeFilter("");
                        setDateFrom("");
                        setDateTo("");
                      }}
                      className="flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] text-[#dc2626] text-sm transition-colors hover:bg-[#fee2e2] shrink-0"
                      data-testid="btn-clear-filters"
                      title={t("ລ້າງຕົວກອງ", "Clear filters", lang)}
                    >
                      <XIcon className="size-4 shrink-0" />
                      <span className="text-xs hidden sm:inline">
                        {t("ລ້າງຕົວກອງ", "Clear filters", lang)}
                      </span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Button
                      variant="outline"
                      className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
                      onClick={() => setExportMenuOpen((v) => !v)}
                      data-testid="btn-inventory-export"
                    >
                      <DownloadIcon className="size-4 text-[#4f46e5]" />
                      <span className="hidden sm:inline">
                        {t("ສົ່ງອອກ", "Export", lang)}
                      </span>
                    </Button>
                    {exportMenuOpen && (
                      <>
                        <button
                          className="fixed inset-0 z-[40] cursor-default"
                          onClick={() => setExportMenuOpen(false)}
                          aria-label="close"
                        />
                        <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] shadow-lg z-[50] py-1">
                          <button
                            onClick={exportPdf}
                            className="w-full text-left px-3 py-2 text-xs text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] flex items-center gap-2"
                          >
                            <FileTextIcon className="size-3.5 text-red-500" />
                            {t("PDF", "PDF", lang)}
                          </button>
                          <button
                            onClick={exportCsv}
                            className="w-full text-left px-3 py-2 text-xs text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] flex items-center gap-2"
                          >
                            <FileTextIcon className="size-3.5 text-emerald-600" />
                            {t("Excel (CSV)", "Excel (CSV)", lang)}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Advanced date range filter */}
          {advancedOpen && bulkSel.count === 0 && (
            <div className="px-3 sm:px-6 pb-3 -mt-1 flex flex-wrap items-end gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348] pb-4">
              <div>
                <label className="block text-[10px] font-medium text-[#64748b] mb-1 uppercase tracking-wide">
                  {t("ຈາກວັນທີ", "From", lang)}
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-xs focus:border-[#4f46e5] outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-medium text-[#64748b] mb-1 uppercase tracking-wide">
                  {t("ຫາວັນທີ", "To", lang)}
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-xs focus:border-[#4f46e5] outline-none"
                />
              </div>
              <p className="text-[11px] text-[#94a3b8] ml-auto">
                {t(
                  "ກອງວັນທີຄອມໄພນ໌ກັບການຄົ້ນຫາ ແລະ ຕົວກອງດ້ານເທິງ",
                  "Date filters combine with the search and dropdowns above",
                  lang,
                )}
              </p>
            </div>
          )}

          {/* Loading / empty / table */}
          {ledgerLoading && (
            <div className="flex items-center justify-center py-12 gap-3">
              <div className="w-5 h-5 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
              <span className="text-sm text-[#94a3b8]">
                {t("ກຳລັງໂຫຼດຂໍ້ມູນ...", "Loading...", lang)}
              </span>
            </div>
          )}
          {!ledgerLoading && paginatedRows.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
              <SearchIcon className="size-10 mb-3 opacity-30" />
              <p className="text-sm">
                {t("ບໍ່ພົບລາຍການທີ່ກົງກັບຕົວກອງ", "No entries match the filters", lang)}
              </p>
            </div>
          )}
          <div
            className={`hidden md:block w-full overflow-x-auto ${ledgerLoading || paginatedRows.length === 0 ? "!hidden" : ""}`}
          >
            <table className="w-full" style={{ minWidth: "1100px" }}>
              <thead>
                <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
                  <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(checked) => {
                        if (checked) bulkSel.selectMany(paginatedIds);
                        else bulkSel.deselectMany(paginatedIds);
                      }}
                      ariaLabel="Select all visible entries"
                    />
                  </th>
                  <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ລຳດັບ", "#", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-left whitespace-nowrap"
                    style={{ width: "160px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ວັນທີ", "Date", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-left whitespace-nowrap"
                    style={{ width: "140px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ເລກລາຍການ", "Transaction ID", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-left whitespace-nowrap"
                    style={{ width: "120px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ຊະນິດແຮ່", "Mineral Type", lang)}
                    </span>
                  </th>
                  <th className="px-3 py-3 text-left">
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ບໍລິສັດ / ລານພັກ", "Company / Yard", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-right whitespace-nowrap"
                    style={{ width: "110px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ນຳເຂົ້າ (+T)", "In (+T)", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-right whitespace-nowrap"
                    style={{ width: "110px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ນຳອອກ (−T)", "Out (−T)", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-right whitespace-nowrap"
                    style={{ width: "120px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ຄົງເຫຼືອ", "Net Balance", lang)}
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-left whitespace-nowrap"
                    style={{ width: "150px" }}
                  >
                    <span className="font-semibold text-xs text-[#374151]">
                      {t("ສະຖານະ", "Status", lang)}
                    </span>
                  </th>
                  <th className="px-2 py-3" style={{ width: "32px" }}></th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((r: any, idx) => {
                  const negative = (r._netBalance ?? 0) < 0;
                  const txnId = `TXN-${String(r.id).padStart(6, "0")}`;
                  const rowIndex = isShowAll
                    ? idx + 1
                    : (currentPage - 1) * pageSize + idx + 1;
                  const isChecked = bulkSel.isSelected(r.id);
                  return (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedRow(r)}
                      className={`border-t border-[#f1f5f9] cursor-pointer transition-colors ${isChecked ? "bg-[#eef2ff]" : "hover:bg-[#faf5ff]"}`}
                      data-testid={`row-inventory-${r.id}`}
                    >
                      <td className="px-3 py-2.5">
                        <BulkCheckbox
                          checked={isChecked}
                          onChange={() => bulkSel.toggle(r.id)}
                          ariaLabel={`Select ${txnId}`}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#94a3b8] tabular-nums">
                        {rowIndex}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#475569] whitespace-nowrap tabular-nums">
                        {formatDate(r.occurred_at)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#4f46e5] whitespace-nowrap font-semibold">
                        {txnId}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#1e293b] dark:text-white font-medium whitespace-nowrap">
                        {r.mineral_type}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#1e293b] dark:text-white">
                        <div className="leading-tight">
                          <div className="truncate max-w-[260px]">
                            {r.company_name || `#${r.company_id}`}
                          </div>
                          {r.stockpile_name && (
                            <div className="text-[10.5px] text-[#94a3b8] truncate max-w-[260px]">
                              {r.stockpile_name}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums whitespace-nowrap">
                        {r.type === "IN" ? (
                          <span className="text-emerald-600 font-semibold">
                            +{fmt(Number(r.qty))}
                          </span>
                        ) : (
                          <span className="text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums whitespace-nowrap">
                        {r.type === "OUT" ? (
                          <span className="text-red-600 font-semibold">
                            −{fmt(Number(r.qty))}
                          </span>
                        ) : (
                          <span className="text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right text-xs tabular-nums font-bold whitespace-nowrap ${negative ? "text-red-600" : "text-[#1e293b] dark:text-white"}`}
                      >
                        {fmt(r._netBalance ?? 0)}
                        {negative && (
                          <AlertTriangleIcon className="inline size-3 ml-1 text-red-600" />
                        )}
                      </td>
                      <td className="px-3 py-2.5">{auditChip(r.status)}</td>
                      <td className="px-2 py-2.5 text-[#cbd5e1]">
                        <ChevronRightIcon className="size-4" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination footer (mirrors CompanyManagementPage) */}
          <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div ref={pageSizeRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowPageSizeMenu((v) => !v)}
                  className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  data-testid="btn-page-size"
                  aria-haspopup="listbox"
                  aria-expanded={showPageSizeMenu}
                >
                  <span>
                    {pageSize === 0
                      ? t("ທັງໝົດ", "All", lang)
                      : `${pageSize} ${t("ລາຍການ", "items", lang)}`}
                  </span>
                  <ChevronDownIcon
                    className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                  />
                </button>
                <AnchoredDropdown
                  open={showPageSizeMenu}
                  anchorRef={pageSizeRef}
                  onClose={() => setShowPageSizeMenu(false)}
                  placement="up"
                  width={148}
                >
                  <div
                    className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                    role="listbox"
                  >
                    {[10, 30, 50, 0].map((size) => {
                      const label =
                        size === 0
                          ? t("ທັງໝົດ", "All", lang)
                          : `${size} ${t("ລາຍການ", "items", lang)}`;
                      const active = pageSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setPageSize(size);
                            setCurrentPage(1);
                            setShowPageSizeMenu(false);
                          }}
                          className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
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
                {t("ສະແດງ", "Showing", lang)}{" "}
                {ledgerView.length === 0
                  ? 0
                  : isShowAll
                    ? 1
                    : (currentPage - 1) * pageSize + 1}
                {" - "}
                {isShowAll
                  ? ledgerView.length
                  : Math.min(currentPage * pageSize, ledgerView.length)}
                {" "}
                {t("ຈາກ", "of", lang)} {ledgerView.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                data-testid="btn-prev-page"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              {pageNumbers.map((page, i) =>
                typeof page === "string" ? (
                  <span
                    key={`dots-${i}`}
                    className="px-1 text-[#94a3b8] text-xs"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${page === currentPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => handlePageChange(page)}
                    data-testid={`btn-page-${page}`}
                  >
                    {page}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || totalPages === 0}
                data-testid="btn-next-page"
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>

          {/* Helper footer note */}
          <div className="px-3 sm:px-6 py-2.5 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafafa] flex items-center justify-between text-[11px] text-[#94a3b8]">
            <span className="inline-flex items-center gap-1.5">
              <InfoIcon className="size-3" />
              {t(
                "ຄິກທີ່ແຖວເພື່ອເບິ່ງເອກະສານຮັບຮອງ (WIM ticket / Permit / QR)",
                "Click a row to view transaction proof (WIM ticket / Permit / QR)",
                lang,
              )}
            </span>
            <span>
              {t(
                "Auto-sync: Production Report · Sale Notification",
                "Auto-sync: Production Report · Sale Notification",
                lang,
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Add movement modal */}
      {addOpen && (
        <AddMovementModal
          onClose={() => setAddOpen(false)}
          onSubmit={(payload) => addMutation.mutateAsync(payload)}
          companies={companies}
          submitting={addMutation.isPending}
          lang={lang}
        />
      )}

      {/* Transaction Proof slide-over */}
      {selectedRow && (
        <LedgerSlideOver
          row={selectedRow}
          onClose={() => setSelectedRow(null)}
          formatDate={formatDate}
          auditChip={auditChip}
          lang={lang}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Components
// ─────────────────────────────────────────────────────────────────────────

function AddMovementModal({
  onClose,
  onSubmit,
  companies,
  submitting,
  lang,
}: {
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<unknown>;
  companies: any[];
  submitting: boolean;
  lang: Lang;
}) {
  const [form, setForm] = useState({
    companyId: "",
    mineralType: "",
    qty: "",
    type: "IN" as "IN" | "OUT",
    permitRef: "",
    stockpileName: "",
    note: "",
  });
  const set = (k: keyof typeof form, v: string) =>
    setForm((p) => ({ ...p, [k]: v }));

  const handleSubmit = async () => {
    if (!form.companyId || !form.mineralType || !form.qty) {
      return;
    }
    try {
      await onSubmit({
        companyId: Number(form.companyId),
        mineralType: form.mineralType,
        qty: Number(form.qty),
        type: form.type,
        permitRef: form.permitRef || null,
        stockpileName: form.stockpileName || null,
        note: form.note || null,
        status: "approved",
      });
    } catch {
      // toast already shown by mutation onError
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        // The modal's content (labels, inputs, headings) is styled with
        // hard-coded light-theme hex colors. Pin the surface to a light
        // color-scheme + white bg so the app's dark-mode bg-white dark:bg-[#1a1d2e]→#1a1d2e
        // remap doesn't leave dark text on a dark panel (unreadable).
        style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <h3 className="font-bold text-[#0f172a] dark:text-white text-base">
            {t("ບັນທຶກການເຄື່ອນໄຫວຄັງ", "Record Inventory Movement", lang)}
          </h3>
          <button
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded hover:bg-[#f1f5f9]"
            aria-label={t("ປິດ", "Close", lang)}
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <FieldRow label={t("ບໍລິສັດ *", "Company *", lang)}>
            <SearchableDropdown
              value={form.companyId}
              onChange={(v) => set("companyId", v)}
              placeholder={t("ເລືອກບໍລິສັດ", "Select company", lang)}
              options={companies.map((c) => ({
                value: String(c.id),
                label: c.nameLao || c.name_lao || c.nameEnglish || `#${c.id}`,
              }))}
            />
          </FieldRow>
          <FieldRow label={t("ຊະນິດແຮ່ *", "Mineral *", lang)}>
            <SearchableDropdown
              value={form.mineralType}
              onChange={(v) => set("mineralType", v)}
              placeholder={t("ເລືອກແຮ່ທາດ", "Select mineral", lang)}
              options={MINERAL_TYPE_OPTIONS.map((m) => ({
                value: m.label,
                label: m.label,
              }))}
            />
          </FieldRow>
          <div className="grid grid-cols-2 gap-3">
            <FieldRow label={t("ປະເພດ *", "Type *", lang)}>
              <SearchableDropdown
                value={form.type}
                onChange={(v) => set("type", v as "IN" | "OUT")}
                searchable={false}
                options={[
                  { value: "IN", label: t("ນຳເຂົ້າ (IN)", "Inbound (IN)", lang) },
                  { value: "OUT", label: t("ນຳອອກ (OUT)", "Outbound (OUT)", lang) },
                ]}
              />
            </FieldRow>
            <FieldRow label={t("ປະລິມານ (ໂຕນ) *", "Qty (tons) *", lang)}>
              <input
                type="number"
                value={form.qty}
                onChange={(e) => set("qty", e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none"
                placeholder="0.000"
                step="0.001"
                min="0"
              />
            </FieldRow>
          </div>
          <FieldRow label={t("ເລກອ້າງອີງ (Permit Ref)", "Permit Ref", lang)}>
            <input
              type="text"
              value={form.permitRef}
              onChange={(e) => set("permitRef", e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none font-mono"
              placeholder="e.g. AQ-2026-001"
            />
          </FieldRow>
          <FieldRow label={t("ລານພັກແຮ່", "Yard / Stockpile", lang)}>
            <input
              type="text"
              value={form.stockpileName}
              onChange={(e) => set("stockpileName", e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none"
              placeholder={t("ຊື່ລານພັກ", "Yard name", lang)}
            />
          </FieldRow>
          <FieldRow label={t("ໝາຍເຫດ", "Note", lang)}>
            <textarea
              value={form.note}
              onChange={(e) => set("note", e.target.value)}
              className="w-full h-20 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none resize-none"
            />
          </FieldRow>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={submitting}
            className="h-9 rounded-xl"
          >
            {t("ຍົກເລີກ", "Cancel", lang)}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              submitting ||
              !form.companyId ||
              !form.mineralType ||
              !form.qty
            }
            className="h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white"
          >
            {submitting
              ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
              : t("ບັນທຶກ", "Save", lang)}
          </Button>
        </div>
      </div>
    </div>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-[#475569] mb-1 block">
        {label}
      </label>
      {children}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// PRD KPI card — purple/slate theme, prominent number, soft icon chip
// ─────────────────────────────────────────────────────────────────────────
function PrdKpiCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: any;
  tone: "indigo" | "violet" | "slate" | "emerald";
}) {
  const tones = {
    indigo: {
      ring: "ring-[#c7d2fe]",
      bg: "from-[#eef2ff] to-white",
      iconBg: "bg-[#4f46e5]",
      accent: "bg-[#4f46e5]",
      value: "text-[#312e81]",
    },
    violet: {
      ring: "ring-[#ddd6fe]",
      bg: "from-[#f5f3ff] to-white",
      iconBg: "bg-[#7c3aed]",
      accent: "bg-[#7c3aed]",
      value: "text-[#5b21b6]",
    },
    slate: {
      ring: "ring-[#cbd5e1]",
      bg: "from-[#f1f5f9] to-white",
      iconBg: "bg-[#475569]",
      accent: "bg-[#475569]",
      value: "text-[#1e293b] dark:text-white",
    },
    emerald: {
      ring: "ring-emerald-200",
      bg: "from-emerald-50 to-white",
      iconBg: "bg-emerald-600",
      accent: "bg-emerald-600",
      value: "text-emerald-800",
    },
  }[tone];
  return (
    <div
      className={`relative bg-gradient-to-br ${tones.bg} dark:bg-[#1a1d2e] dark:from-[#1a1d2e] dark:to-[#1a1d2e] rounded-2xl ring-1 ${tones.ring} dark:ring-[#2d3348] p-4 flex items-start gap-3 overflow-hidden`}
    >
      <div
        className={`absolute left-0 top-0 bottom-0 w-1 ${tones.accent}`}
        aria-hidden
      />
      <div
        className={`size-10 rounded-xl ${tones.iconBg} flex items-center justify-center shrink-0 shadow-sm`}
      >
        <Icon className="size-5 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[#64748b] uppercase tracking-wide mb-1.5">
          {label}
        </p>
        <p
          className={`text-2xl font-bold ${tones.value} dark:text-white tabular-nums leading-none`}
        >
          {value}
        </p>
        <p className="text-[10.5px] text-[#94a3b8] mt-1.5">{sub}</p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Transaction Proof slide-over — opens when a ledger row is clicked.
// Shows WIM weight ticket, Permit ID, QR reference, audit trail, and
// drill-down source traceability.
// ─────────────────────────────────────────────────────────────────────────
function LedgerSlideOver({
  row,
  onClose,
  formatDate,
  auditChip,
  lang,
}: {
  row: LedgerRow & { _netBalance?: number };
  onClose: () => void;
  formatDate: (d: string | null) => string;
  auditChip: (s: string | null | undefined) => JSX.Element;
  lang: Lang;
}) {
  const txnId = `TXN-${String(row.id).padStart(6, "0")}`;
  const permitRef = row.permit_ref || "—";
  // Deterministic mock identifiers — would come from the WIM service in prod.
  const wimTicket = row.permit_ref
    ? `WIM-${String(row.id).padStart(5, "0")}-${row.mineral_type.slice(0, 3).toUpperCase()}`
    : "—";
  const qrRef = `QR-${txnId}`;

  return (
    <div
      className="fixed inset-0 z-[9998]"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <button
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px] cursor-default"
        onClick={onClose}
        aria-label="Close"
      />
      {/* Panel */}
      <aside className="absolute top-0 right-0 h-full w-full max-w-[480px] bg-white dark:bg-[#1a1d2e] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#4f46e5] font-semibold">
                <HashIcon className="size-3.5" />
                {txnId}
              </span>
              {auditChip(row.status)}
            </div>
            <h2 className="text-base font-bold text-[#0f172a] dark:text-white">
              {t("ເອກະສານຮັບຮອງລາຍການ", "Transaction Proof", lang)}
            </h2>
            <p className="text-[11.5px] text-[#64748b]">
              {t(
                "ຂໍ້ມູນທີ່ບໍ່ສາມາດແກ້ໄຂໂດຍກົງ — ບັນຍາຍຄວາມໂປ່ງໃສຂອງລະບົບ",
                "Immutable record — preserves transparency of the ledger",
                lang,
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f1f5f9] shrink-0"
            aria-label="Close"
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Quantity summary */}
          <div className="rounded-xl bg-[#f8fafc] dark:bg-[#0f111a] ring-1 ring-[#e2e8f0] p-4 grid grid-cols-3 gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#94a3b8] mb-1">
                {row.type === "IN"
                  ? t("ນຳເຂົ້າ", "In", lang)
                  : t("ນຳອອກ", "Out", lang)}
              </p>
              <p
                className={`text-lg font-bold tabular-nums ${row.type === "IN" ? "text-emerald-600" : "text-red-600"}`}
              >
                {row.type === "IN" ? "+" : "−"}
                {fmt(Number(row.qty))}
              </p>
              <p className="text-[10px] text-[#94a3b8]">{row.unit || "T"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#94a3b8] mb-1">
                {t("ຊະນິດແຮ່", "Mineral", lang)}
              </p>
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                {row.mineral_type}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#94a3b8] mb-1">
                {t("ຄົງເຫຼືອ", "Net Balance", lang)}
              </p>
              <p className="text-lg font-bold tabular-nums text-[#4f46e5]">
                {fmt(row._netBalance ?? 0)}
              </p>
            </div>
          </div>

          {/* Transaction proof block */}
          <section>
            <h3 className="text-[11px] uppercase tracking-wide text-[#64748b] font-semibold mb-2">
              {t("ຫຼັກຖານການເຄື່ອນໄຫວ", "Transaction Proof", lang)}
            </h3>
            <dl className="rounded-xl ring-1 ring-[#e2e8f0] divide-y divide-[#f1f5f9]">
              <ProofRow
                icon={ScaleIcon}
                label={t("WIM Weight Ticket", "WIM Weight Ticket", lang)}
                value={wimTicket}
              />
              <ProofRow
                icon={FileTextIcon}
                label={t("Permit ID", "Permit ID", lang)}
                value={permitRef}
              />
              <ProofRow
                icon={QrCodeIcon}
                label={t("QR Reference", "QR Reference", lang)}
                value={qrRef}
                mono
              />
            </dl>
          </section>

          {/* Source traceability */}
          <section>
            <h3 className="text-[11px] uppercase tracking-wide text-[#64748b] font-semibold mb-2">
              {t("ແຫຼ່ງທີ່ມາ", "Source Traceability", lang)}
            </h3>
            <dl className="rounded-xl ring-1 ring-[#e2e8f0] divide-y divide-[#f1f5f9]">
              <ProofRow
                icon={Building2Icon}
                label={t("ບໍລິສັດ", "Company", lang)}
                value={row.company_name || `#${row.company_id}`}
              />
              <ProofRow
                icon={MapPinIcon}
                label={t("ລານພັກແຮ່", "Yard / Stockpile", lang)}
                value={row.stockpile_name || "—"}
              />
              <ProofRow
                icon={CalendarIcon}
                label={t("ວັນທີເຮັດທຸລະກຳ", "Occurred at", lang)}
                value={formatDate(row.occurred_at)}
              />
            </dl>
          </section>

          {/* Audit trail */}
          <section>
            <h3 className="text-[11px] uppercase tracking-wide text-[#64748b] font-semibold mb-2">
              {t("Audit Trail", "Audit Trail", lang)}
            </h3>
            <dl className="rounded-xl ring-1 ring-[#e2e8f0] divide-y divide-[#f1f5f9]">
              <ProofRow
                icon={ShieldCheckIcon}
                label={t("ບັນທຶກໂດຍ", "Created by", lang)}
                value={row.created_by || "system"}
              />
              <ProofRow
                icon={ClockIcon}
                label={t("ບັນທຶກເມື່ອ", "Created at", lang)}
                value={formatDate(row.created_at)}
              />
              {row.note && (
                <ProofRow
                  icon={InfoIcon}
                  label={t("ໝາຍເຫດ", "Note", lang)}
                  value={row.note}
                />
              )}
            </dl>
          </section>

          {/* Immutable notice */}
          <div className="bg-[#eef2ff] ring-1 ring-[#c7d2fe] rounded-xl px-3.5 py-2.5 flex items-start gap-2">
            <LockIcon className="size-4 text-[#4f46e5] mt-0.5 shrink-0" />
            <p className="text-[11.5px] text-[#3730a3] leading-relaxed">
              {t(
                "ການແກ້ໄຂຕົວເລກໂດຍກົງຖືກບລັອກ. ການແກ້ໄຂຕ້ອງສ້າງ Transaction Adjustment ໃໝ່ ເພື່ອຮັກສາ audit trail.",
                "Direct number edits are blocked. Corrections must create a new Transaction Adjustment to preserve the audit trail.",
                lang,
              )}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-end gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="h-9 rounded-xl"
          >
            {t("ປິດ", "Close", lang)}
          </Button>
          <Button
            disabled
            title={t(
              "ຕ້ອງມີສິດ Auditor",
              "Requires Auditor permission",
              lang,
            )}
            className="h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white opacity-60"
          >
            {t("ສ້າງ Transaction Adjustment", "Create Adjustment", lang)}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function ProofRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: any;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-2.5">
      <div className="size-7 rounded-lg bg-[#f1f5f9] flex items-center justify-center shrink-0">
        <Icon className="size-3.5 text-[#475569]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] uppercase tracking-wide text-[#94a3b8]">
          {label}
        </p>
        <p
          className={`text-[13px] text-[#1e293b] dark:text-white truncate ${mono ? "font-mono" : "font-medium"}`}
        >
          {value}
        </p>
      </div>
    </div>
  );
}
