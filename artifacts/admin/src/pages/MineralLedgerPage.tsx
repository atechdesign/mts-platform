/**
 * MineralLedgerPage — government oversight view of the immutable national
 * mineral movement ledger.
 *
 * This page is NOT a stock manager. It is the bank-account ledger of
 * national mineral resources. Every row carries a verifiable reference
 * (WIM ticket / transport permit / production report / sales declaration /
 * manual adjustment). The page reflects four immutable principles:
 *
 *   1. Append-only — no edit, no delete. Corrections via adjustment entries.
 *   2. Verified-by-reference — every row links to a source document.
 *   3. Auto-flagged — overdraft (qty_out > available) → status='flagged'.
 *   4. Multi-company oversight — gov officers can filter by company,
 *      project, mineral type, and timeframe.
 *
 * Layout: 4 headline KPI cards, a global filter bar (with company /
 * project / mineral / timeframe), a transaction table grouped by company
 * showing the In/Out flow, color-coded status badges, and a side-drawer
 * drill-down on transaction_id that surfaces the reference proof bundle.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { RowActionsMenu } from "@/components/RowActionsMenu";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { normalizeSearchText } from "@/lib/searchText";
import { MineralIconLabel } from "@/lib/mineralIcons";
import {
  PackageIcon,
  TruckIcon,
  GaugeIcon,
  CoinsIcon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  XIcon,
  FileTextIcon,
  QrCodeIcon,
  HashIcon,
  CalendarIcon,
  Building2Icon,
  ExternalLinkIcon,
  FilterIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


// ── Types ────────────────────────────────────────────────────────────

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

type LedgerStatus = "verified" | "flagged" | "under_audit" | "void";
type ReferenceType =
  | "wim_ticket"
  | "transport_permit"
  | "production_report"
  | "sales_declaration"
  | "manual_adjustment";

interface LedgerTransaction {
  transactionId: string;
  companyId: number;
  companyName: string | null;
  projectId: number | null;
  projectName: string | null;
  mineralType: string;
  unit: string;
  qtyIn: number;
  qtyOut: number;
  netBalance: number;
  referenceType: ReferenceType;
  referenceDocId: string;
  referenceUrl: string | null;
  status: LedgerStatus;
  flagReason: string | null;
  originalTransactionId: string | null;
  adjustmentReason: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  occurredAt: string;
  adjustments?: LedgerTransaction[];
}

interface SummaryResponse {
  totalStockVerified: number;
  inTransit: number;
  quotaBalance: number;
  availableForDistribution: number;
  flaggedCount: number;
  byMineral: {
    mineralType: string;
    qtyIn: number;
    qtyOut: number;
    stock: number;
  }[];
}

// ── Reference type metadata (for UI labelling) ───────────────────────

const REFERENCE_TYPES: { value: ReferenceType; lo: string; en: string }[] = [
  { value: "wim_ticket", lo: "ໃບສະແກນ WIM", en: "WIM Ticket" },
  { value: "transport_permit", lo: "ໃບອະນຸຍາດຂົນສົ່ງ", en: "Transport Permit" },
  { value: "production_report", lo: "ລາຍງານການຜະລິດ", en: "Production Report" },
  { value: "sales_declaration", lo: "ໃບແຈ້ງການຂາຍ", en: "Sales Declaration" },
  {
    value: "manual_adjustment",
    lo: "ການປັບປຸງດ້ວຍຕົນເອງ",
    en: "Manual Adjustment",
  },
];

const referenceLabel = (
  rt: ReferenceType | string | null | undefined,
  lang: Lang,
) => {
  const m = REFERENCE_TYPES.find((r) => r.value === rt);
  if (!m) return rt ?? "—";
  return lang === "lo" ? m.lo : m.en;
};

// ── Component ────────────────────────────────────────────────────────

export default function MineralLedgerPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();

  // ── Global filter state ────────────────────────────────────────────
  const [companyFilter, setCompanyFilter] = useState<string>(""); // companyId as string, "" = all
  const [projectFilter, setProjectFilter] = useState<string>("");
  const [mineralFilter, setMineralFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [timeframe, setTimeframe] = useState<string>("all"); // all | 7d | 30d | 90d | ytd
  const [search, setSearch] = useState<string>("");
  // Inline filter panel toggle — replaces the 5 inline filter
  // dropdowns (Company / Project / Mineral / Status / Timeframe).
  // When true, the panel slides down below the toolbar with all five
  // SearchableDropdowns together. Mirrors CompanyManagementPage's
  // filter consolidation pattern.
  const [showFilters, setShowFilters] = useState<boolean>(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);

  // Per-transaction drill-down has been removed from this page.
  // The ledger detail (company-level) is the only drill-in surface;
  // individual transactions are not openable from /mineral-ledger.

  // New-transaction modal
  const [showAddModal, setShowAddModal] = useState(false);
  // Prefill carried over from /mineral-ledger/company header buttons
  // via the URL: ?new=in|out&companyId=<n>. The detail page's
  // Inbound/Outbound buttons route here so the modal opens with the
  // company + direction already chosen — single modal codepath, no
  // duplicate form.
  const [prefillCompanyId, setPrefillCompanyId] = useState<string>("");
  const [prefillDirection, setPrefillDirection] = useState<"in" | "out">("in");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const newParam = sp.get("new");
    if (newParam === "in" || newParam === "out") {
      setPrefillCompanyId(sp.get("companyId") || "");
      setPrefillDirection(newParam);
      setShowAddModal(true);
      // Strip the params so a refresh doesn't reopen the modal.
      sp.delete("new");
      sp.delete("companyId");
      const next = sp.toString();
      window.history.replaceState(
        {},
        "",
        next ? `?${next}` : window.location.pathname,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Compute from + to from timeframe ───────────────────────────────
  const dateRange = useMemo(() => {
    if (timeframe === "all") return { from: undefined, to: undefined };
    const now = new Date();
    const to = now.toISOString();
    const days = timeframe === "7d" ? 7 : timeframe === "30d" ? 30 : 90;
    if (timeframe === "ytd") {
      const yStart = new Date(now.getFullYear(), 0, 1).toISOString();
      return { from: yStart, to };
    }
    const fromD = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    return { from: fromD.toISOString(), to };
  }, [timeframe]);

  // ── Queries ────────────────────────────────────────────────────────
  const summaryQ = useQuery<{ data: SummaryResponse }>({
    queryKey: [
      "mineralLedgerSummary",
      companyFilter,
      mineralFilter,
      dateRange.from,
      dateRange.to,
    ],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (companyFilter) p.set("companyId", companyFilter);
      if (mineralFilter) p.set("mineralType", mineralFilter);
      if (dateRange.from) p.set("from", dateRange.from);
      if (dateRange.to) p.set("to", dateRange.to);
      const r = await fetch(`/api/mineral-ledger/summary?${p.toString()}`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to load summary");
      return r.json();
    },
  });

  const txsQ = useQuery<{ data: LedgerTransaction[]; total: number }>({
    queryKey: [
      "mineralLedgerTxs",
      companyFilter,
      projectFilter,
      mineralFilter,
      statusFilter,
      dateRange.from,
      dateRange.to,
      currentPage,
      pageSize,
    ],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (companyFilter) p.set("companyId", companyFilter);
      if (projectFilter) p.set("projectId", projectFilter);
      if (mineralFilter) p.set("mineralType", mineralFilter);
      if (statusFilter) p.set("status", statusFilter);
      if (dateRange.from) p.set("from", dateRange.from);
      if (dateRange.to) p.set("to", dateRange.to);
      // We aggregate and search per-company client-side, so always pull the
      // full filtered slice. Pagination below counts companies, not rows.
      p.set("limit", "9999");
      p.set("offset", "0");
      const r = await fetch(`/api/mineral-ledger?${p.toString()}`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed to load ledger");
      return r.json();
    },
  });

  // Companies + projects + minerals — for the global filter dropdowns
  // and the New-Transaction modal. Each endpoint historically returns
  // a slightly different shape — raw array, { data }, or
  // { status, data, pagination } — so we normalize at the query layer
  // and hand the modal a plain array. This mirrors the defensive
  // pattern in CompanyManagementPage (json.data || json).
  const unwrapRows = (json: any): any[] => {
    if (Array.isArray(json)) return json;
    if (Array.isArray(json?.data)) return json.data;
    if (Array.isArray(json?.rows)) return json.rows;
    if (Array.isArray(json?.companies)) return json.companies;
    if (Array.isArray(json?.projects)) return json.projects;
    return [];
  };
  // ── Companies registry — the source of truth for the row list ──
  // Cache key is a SUB-KEY of "/api/companies" so this query shares
  // the invalidation prefix used by CompanyManagementPage. When a
  // company is created, edited, or deleted on /company-management it
  // calls `invalidateQueries({ queryKey: ["/api/companies"] })`,
  // which (because react-query matches by prefix) hits this query
  // too. Result: the mineral-ledger list updates the moment a
  // company changes upstream, without a manual reload. The
  // `staleTime: 0` keeps the refetch tight.
  const companiesQ = useQuery<any[]>({
    queryKey: ["/api/companies", "mineral-ledger-all"],
    queryFn: async () => {
      const r = await fetch(`/api/companies?limit=500`, {
        credentials: "include",
      });
      if (!r.ok) return [];
      return unwrapRows(await r.json());
    },
    staleTime: 0,
  });
  const projectsQ = useQuery<any[]>({
    queryKey: ["allProjects"],
    // Fetch EVERY page in parallel. `?limit=500` was ignored by the API
    // (parsePagination reads only pageSize) so it silently returned the
    // default 20 of ~12,854 projects — the picker was missing 99.8% of rows.
    queryFn: () => fetchAllPages<any>("/api/concession-projects"),
  });
  const mineralsQ = useQuery<any[]>({
    queryKey: ["mineralTypesMaster"],
    queryFn: async () => {
      const r = await fetch(`/api/master-data/mineral-types?activeOnly=1`, {
        credentials: "include",
      });
      if (!r.ok) return [];
      return unwrapRows(await r.json());
    },
  });

  // ── Reset to page 1 on filter change ───────────────────────────────
  useEffect(() => {
    setCurrentPage(1);
  }, [
    companyFilter,
    projectFilter,
    mineralFilter,
    statusFilter,
    timeframe,
    search,
    pageSize,
  ]);

  // ── Pagination derived state ───────────────────────────────────────
  const isShowAll = pageSize === 0;
  const total = txsQ.data?.total ?? 0;
  const totalPages = isShowAll ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const pageNumbers = useMemo(() => {
    const out: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) out.push(i);
      return out;
    }
    out.push(1);
    if (currentPage > 4) out.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) out.push(i);
    if (currentPage < totalPages - 3) out.push("...");
    out.push(totalPages);
    return out;
  }, [currentPage, totalPages]);

  // ── Aggregate per company ──────────────────────────────────────────
  //   Replaces the previous "group header + transaction rows" pattern.
  //   For each company in the filtered tx slice we compute:
  //     - txCount       : number of transactions in window
  //     - mineralTypes  : distinct mineralType set (used as chips)
  //     - totalStock    : Σ qtyIn − Σ qtyOut (net balance, "ໂຕນ")
  //     - lastUpdatedAt : max(occurredAt | createdAt)
  //     - tin / nameLao / nameEn : pulled from companies API by id
  //   so each table row contains everything needed for the new columns.
  const grouped = useMemo(() => {
    const map = new Map<
      number,
      { companyId: number; companyName: string; rows: LedgerTransaction[] }
    >();
    for (const r of txsQ.data?.data ?? []) {
      // Group by companyId ALONE. Keying on `companyId::companyName` split one
      // company into multiple fragments whenever its rows carried different (or
      // null) companyName snapshots — per-truck tax rows store companyName=null
      // while wim rows store the name — and the `byId` re-key in companyRows
      // then overwrote all but the last fragment (company 2575 showed −12/4-tx
      // instead of its true −5/7-tx). Identity is companyId; the display name
      // comes from the companyById join, with the snapshot only as fallback.
      const key = r.companyId;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          companyId: r.companyId,
          companyName: r.companyName ?? `Company #${r.companyId}`,
          rows: [r],
        });
      } else {
        existing.rows.push(r);
        if (r.companyName && existing.companyName.startsWith("Company #")) {
          existing.companyName = r.companyName;
        }
      }
    }
    return Array.from(map.values());
  }, [txsQ.data]);

  // ── Company lookup map (id → companies-API row) ────────────────────
  //   The ledger payload only carries `companyName` (a snapshot at
  //   write time). For TIN + Lao/English company names we join with
  //   the companies-API. Missing keys fall back to ledger snapshot.
  const companyById = useMemo(() => {
    const m = new Map<number, any>();
    for (const c of companiesQ.data ?? []) {
      const id = Number(c.id);
      if (Number.isFinite(id)) m.set(id, c);
    }
    return m;
  }, [companiesQ.data]);

  // ── Per-company aggregated row (one row per company in the table) ─
  // Status bucket per company:
  //   "active"        — stock > 0  (operating normally)
  //   "out_of_stock"  — stock = 0 AND has ≥1 transaction (alarm — go check)
  //   "inactive"      — stock = 0 AND zero transactions ever (not started)
  // Inactive is split from out-of-stock so the red headline number is
  // only actionable cases; not-yet-started companies don't trigger
  // false-positive follow-ups.
  type CompanyStockRow = {
    companyId: number;
    tin: string;
    nameLao: string;
    nameEn: string;
    logoUrl: string;
    minerals: string[];
    totalStock: number;
    txCount: number;
    lastUpdatedAt: string;
    stockStatus: "active" | "out_of_stock" | "inactive";
    searchTokens: string[];
  };
  const companyRows = useMemo<CompanyStockRow[]>(() => {
    // (1) Build stock-aggregate rows for companies that DO have ledger
    //     transactions in the current filter window.
    const byId = new Map<number, CompanyStockRow>();
    for (const g of grouped) {
      const meta = companyById.get(g.companyId);
      const tin: string = meta?.tin || "";
      const nameLao: string =
        meta?.nameLao || meta?.companyName || g.companyName;
      const nameEn: string = meta?.nameEn || meta?.concessionName || "";
      let totalIn = 0;
      let totalOut = 0;
      // Dedupe minerals by NFKC-canonical key so the two Lao encodings of the
      // same mineral (e.g. ຄຳ …U+0EB3 vs ຄໍາ …U+0ECD U+0EB2 — written by the
      // inbound wim vs outbound tax paths) collapse to ONE chip, not two.
      const mineralByKey = new Map<string, string>();
      let latestTs = 0;
      for (const r of g.rows) {
        totalIn += Number(r.qtyIn || 0);
        totalOut += Number(r.qtyOut || 0);
        if (r.mineralType) {
          const mk = normalizeSearchText(r.mineralType) || r.mineralType;
          if (!mineralByKey.has(mk)) mineralByKey.set(mk, r.mineralType);
        }
        const ts = new Date(r.occurredAt || r.createdAt).getTime();
        if (Number.isFinite(ts) && ts > latestTs) latestTs = ts;
      }
      const totalStock = totalIn - totalOut;
      byId.set(g.companyId, {
        companyId: g.companyId,
        tin,
        nameLao,
        nameEn,
        logoUrl:
          (meta as any)?.logoUrl ||
          (meta as any)?.companyLogoUrl ||
          (meta as any)?.logo ||
          "",
        minerals: Array.from(mineralByKey.values()),
        totalStock,
        txCount: g.rows.length,
        lastUpdatedAt: latestTs ? new Date(latestTs).toISOString() : "",
        stockStatus: totalStock > 0 ? "active" : "out_of_stock",
        searchTokens: [
          g.companyId,
          tin,
          nameLao,
          nameEn,
          g.companyName,
          ...g.rows.flatMap((r) => [
            r.transactionId,
            r.companyName,
            r.projectName,
            r.mineralType,
            r.referenceType,
            referenceLabel(r.referenceType, lang),
            r.referenceDocId,
            r.status,
            r.flagReason,
            r.adjustmentReason,
            r.notes,
            r.createdBy,
          ]),
        ].map((v) => String(v ?? "")),
      });
    }
    // (2) Union in every registered company that does NOT appear in the
    //     ledger slice. Those become "inactive" — registered but no
    //     activity. Skipped when a company filter is active so the row
    //     count matches the picked company.
    //
    //     Auto-seed filter: the backend `syncCompaniesFromOperationalData`
    //     scans quota_plans, quota_sales, calculations, permit_requests,
    //     and customs_declarations and creates a row in `companies` for
    //     every distinct TIN. Those auto-seeded rows have nameLao == tin
    //     (no real registration ever happened) — same marker the
    //     `/api/companies/tin-name-map` endpoint already uses to skip
    //     them. We mirror that filter here so the mineral-ledger list
    //     stays aligned with the "real" company registry from
    //     /company-management and the ບໍລິສັດທັງໝົດ tile no longer
    //     inflates the count with operational placeholders.
    const isAutoSeededStub = (c: any): boolean => {
      const tin = String(c?.tin || "").trim();
      const name = String(c?.nameLao || c?.companyName || c?.concessionName || "").trim();
      // No usable name at all → never a real registration.
      if (!name) return true;
      // Name equals the TIN → the operational sync wrote the TIN as
      // the placeholder name; no one has updated it via the registry.
      if (tin && name === tin) return true;
      return false;
    };
    if (!companyFilter) {
      for (const c of companiesQ.data ?? []) {
        const id = Number(c.id);
        if (!Number.isFinite(id) || byId.has(id)) continue;
        if (isAutoSeededStub(c)) continue;
        byId.set(id, {
          companyId: id,
          tin: c.tin || "",
          nameLao:
            c.nameLao ||
            c.companyName ||
            c.concessionName ||
            c.name ||
            `Company #${id}`,
          nameEn: c.nameEn || c.concessionName || "",
          logoUrl: c.logoUrl || c.companyLogoUrl || c.logo || "",
          minerals: [],
          totalStock: 0,
          txCount: 0,
          lastUpdatedAt: "",
          stockStatus: "inactive",
          searchTokens: [
            id,
            c.tin,
            c.nameLao,
            c.nameEn,
            c.companyName,
            c.concessionName,
            c.name,
          ].map((v) => String(v ?? "")),
        });
      }
    }
    // (3) Sort: Out of Stock first (officer's action queue), then
    //     Active by lastUpdatedAt desc, then Inactive at the bottom.
    const order: Record<CompanyStockRow["stockStatus"], number> = {
      out_of_stock: 0,
      active: 1,
      inactive: 2,
    };
    return Array.from(byId.values()).sort((a, b) => {
      if (order[a.stockStatus] !== order[b.stockStatus]) {
        return order[a.stockStatus] - order[b.stockStatus];
      }
      // Within same bucket — most-recently-active first.
      return (
        new Date(b.lastUpdatedAt || 0).getTime() -
        new Date(a.lastUpdatedAt || 0).getTime()
      );
    });
  }, [grouped, companyById, companiesQ.data, companyFilter, lang]);

  // ── Stock-status filter chip state ────────────────────────────────
  // Drives both the chip row above the table and the click-to-filter
  // behavior on the summary cards. "" = show all.
  const [stockStatusFilter, setStockStatusFilter] = useState<
    "" | "active" | "out_of_stock" | "inactive"
  >("");
  const filteredCompanyRows = useMemo(() => {
    const query = normalizeSearchText(search);
    return companyRows.filter((r) => {
      if (stockStatusFilter && r.stockStatus !== stockStatusFilter) {
        return false;
      }
      if (!query) return true;
      return r.searchTokens.some((token) =>
        normalizeSearchText(token).includes(query),
      );
    });
  }, [companyRows, stockStatusFilter, search]);

  // ── Headline counts derived from the unfiltered roster ───────────
  const stockCounts = useMemo(() => {
    let active = 0;
    let outOfStock = 0;
    let inactive = 0;
    let totalInventory = 0;
    for (const r of companyRows) {
      if (r.stockStatus === "active") active += 1;
      else if (r.stockStatus === "out_of_stock") outOfStock += 1;
      else inactive += 1;
      if (r.totalStock > 0) totalInventory += r.totalStock;
    }
    return {
      total: companyRows.length,
      active,
      outOfStock,
      inactive,
      totalInventory,
    };
  }, [companyRows]);

  // Reset to page 1 when the stock-status chip changes.
  useEffect(() => {
    setCurrentPage(1);
  }, [stockStatusFilter]);

  // ── Pagination over the FILTERED company list ─────────────────────
  const companyTotal = filteredCompanyRows.length;
  const companyTotalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(companyTotal / pageSize));
  const safeCompanyPage = Math.min(
    Math.max(1, currentPage),
    companyTotalPages,
  );
  const pagedCompanies = isShowAll
    ? filteredCompanyRows
    : filteredCompanyRows.slice(
      (safeCompanyPage - 1) * pageSize,
      safeCompanyPage * pageSize,
    );
  const companyPageNumbers: (number | "...")[] = useMemo(() => {
    const out: (number | "...")[] = [];
    const tp = companyTotalPages;
    const cur = safeCompanyPage;
    if (tp <= 7) {
      for (let i = 1; i <= tp; i++) out.push(i);
      return out;
    }
    out.push(1);
    if (cur > 4) out.push("...");
    const start = Math.max(2, cur - 1);
    const end = Math.min(tp - 1, cur + 1);
    for (let i = start; i <= end; i++) out.push(i);
    if (cur < tp - 3) out.push("...");
    out.push(tp);
    return out;
  }, [companyTotalPages, safeCompanyPage]);

  const hasActiveFilters =
    !!companyFilter ||
    !!projectFilter ||
    !!mineralFilter ||
    !!statusFilter ||
    !!stockStatusFilter ||
    timeframe !== "all" ||
    search.trim().length > 0;

  // ── Render ─────────────────────────────────────────────────────────
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mineral-ledger"
    >
      {/* Sticky page header — matches sales-declaration */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{t("ໜ້າຫລັກ", "Home", lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t("ບັນຊີແຮ່ທາດ", "Mineral Ledger", lang)}
          </span>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {t("ບັນຊີແຮ່ທາດ", "Mineral Ledger", lang)}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {t(
                "ບັນຊີຄຸ້ມຄອງຊັບພະຍາກອນແຮ່ທາດແຫ່ງຊາດ",
                "Immutable national mineral resource ledger",
                lang,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 rounded-lg text-xs border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={() => {
                summaryQ.refetch();
                txsQ.refetch();
              }}
            >
              <RefreshCwIcon className="size-3.5" />
              {t("ໂຫຼດໃໝ່", "Refresh", lang)}
            </Button>
            {/* "+ ບັນທຶກລາຍການໃໝ່" button removed per PM brief —
                ledger entries are now created from the dedicated
                detail page (or via per-row Inbound/Outbound action),
                not from this aggregated overview. setShowAddModal,
                AddTransactionModal, and the underlying mutation are
                left wired so existing call sites (line 185 effect,
                line 1603 modal title) continue to work. */}
          </div>
        </div>
      </div>

      <div className="px-6 pb-6 space-y-4">

        {/* ── Company stock-status dashboard ──
            Previously this row showed tonnage-only KPIs from the
            ledger summary endpoint. The page pivoted to a per-company
            roster, so the headline now reads as a company-state
            dashboard. Three cards are clickable as quick filters
            (clicking "Out of Stock" focuses the table to that bucket).
            The 4th card is the total tonnage roll-up. */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatusCountCard
            label={t("ບໍລິສັດທັງໝົດ", "Total Companies", lang)}
            value={stockCounts.total}
            color="#4f46e5"
            Icon={PackageIcon}
            sub={t("ໃນລະບົບ", "in system", lang)}
          />
          <StatusCountCard
            label={t("ບໍລິສັດທີ່ມີແຮ່", "Active Stock", lang)}
            value={stockCounts.active}
            color="#16a34a"
            Icon={CheckCircle2Icon}
            sub={t("ມີສະຕັອກໃນຕົວ", "with stock", lang)}
          />
          <StatusCountCard
            label={t("ບໍລິສັດບໍ່ມີແຮ່", "Out of Stock", lang)}
            value={stockCounts.outOfStock}
            color="#dc2626"
            Icon={ShieldAlertIcon}
            sub={t("ຕ້ອງຕິດຕາມ", "needs follow-up", lang)}
          />
          <StatusCountCard
            label={t("ຍອດສະຕັອກລວມ", "Total Inventory", lang)}
            value={stockCounts.totalInventory}
            color="#0ea5e9"
            Icon={GaugeIcon}
            sub={t("ໂຕນ ໃນລະບົບ", "tons in system", lang)}
            isTonnage
          />
        </div>

        {/* Flagged alert */}
        {summaryQ.data?.data && summaryQ.data.data.flaggedCount > 0 && (
          <div className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-[#fef2f2] border border-[#fecaca]">
            <ShieldAlertIcon className="size-3.5 text-[#dc2626] shrink-0 mt-0.5" />
            <div className="flex-1 flex items-center gap-3 flex-wrap">
              <p className="text-[11px] font-semibold text-[#dc2626]">
                {t(
                  `ກວດພົບ ${fmt(summaryQ.data.data.flaggedCount)} ລາຍການທີ່ Flagged`,
                  `${fmt(summaryQ.data.data.flaggedCount)} flagged transaction(s) detected`,
                  lang,
                )}
              </p>
              <button
                onClick={() => setStatusFilter("flagged")}
                className="text-[11px] text-[#dc2626] underline hover:no-underline"
              >
                {t("ສະແດງສະເພາະ Flagged", "Show only flagged", lang)}
              </button>
            </div>
          </div>
        )}

        {/* Ledger card — toolbar + table + footer in one rounded-2xl card */}
        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="card-ledger-table"
        >
          {/* Global filter bar — consolidated into a single Filter
              button that opens an inline expand panel below (mirrors
              CompanyManagementPage's pattern). Search input stays
              inline at the top. All 5 underlying filters (Company,
              Project, Mineral, Status, Timeframe) live inside the
              expand panel. */}
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
                <Input
                  placeholder={t(
                    "ຄົ້ນຫາ Transaction ID, ບໍລິສັດ...",
                    "Search Transaction ID, company...",
                    lang,
                  )}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                />
              </div>
              {/* ── Single Filter button ──
                  Active count badge reflects how many of the five
                  dropdown filters currently have a value (search is
                  excluded since it's its own input). Button background
                  turns violet when any filter is active OR the panel
                  is open, so the collapsed state still signals
                  "filters on". */}
              {(() => {
                const activeCount =
                  (companyFilter ? 1 : 0) +
                  (projectFilter ? 1 : 0) +
                  (mineralFilter ? 1 : 0) +
                  (statusFilter ? 1 : 0) +
                  (stockStatusFilter ? 1 : 0) +
                  (timeframe !== "all" ? 1 : 0);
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
                    title={t("ຕົວກອງ", "Filters", lang)}
                  >
                    <FilterIcon className="size-3.5 shrink-0" />
                    <span className="text-xs hidden sm:inline whitespace-nowrap">
                      {t("ຕົວກອງ", "Filters", lang)}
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
            {/* ── Inline filter panel ──
                Grid-rows 0fr↔1fr transition gives a smooth
                bidirectional expand/collapse without measuring height.
                Holds all five SearchableDropdowns + a Clear-all link
                (only shown when ≥1 filter is active). */}
            <div
              className={`grid transition-all duration-300 ease-out ${
                showFilters
                  ? "grid-rows-[1fr] opacity-100 mt-3"
                  : "grid-rows-[0fr] opacity-0 mt-0"
              }`}
              aria-hidden={!showFilters}
            >
              <div className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-[180px]">
                    <SearchableDropdown
                      value={companyFilter}
                      onChange={(v) => setCompanyFilter(v)}
                      clearable
                      options={(companiesQ.data ?? []).map((c: any) => ({
                        value: String(c.id),
                        label:
                          c.nameLao ||
                          c.companyName ||
                          c.concessionName ||
                          c.name ||
                          `Company #${c.id}`,
                      }))}
                      placeholder={t("ບໍລິສັດ", "Company", lang)}
                    />
                  </div>
                  <div className="w-[180px]">
                    <SearchableDropdown
                      value={projectFilter}
                      onChange={(v) => setProjectFilter(v)}
                      clearable
                      options={(projectsQ.data ?? []).map((p: any) => {
                        const head =
                          p.projectName ||
                          p.companyName ||
                          p.nameLao ||
                          p.name;
                        const sub = p.activity || p.mineralType || p.province;
                        const label =
                          head && sub
                            ? `${head} — ${sub}`
                            : head || `Project #${p.id}`;
                        return { value: String(p.id), label };
                      })}
                      placeholder={t("ໂຄງການ", "Project", lang)}
                    />
                  </div>
                  <div className="w-[180px]">
                    <SearchableDropdown
                      value={mineralFilter}
                      onChange={(v) => setMineralFilter(v)}
                      clearable
                      options={(mineralsQ.data ?? []).map((m: any) => ({
                        value: m.nameLao || m.code || m.nameEn,
                        label: lang === "lo" ? m.nameLao : m.nameEn || m.nameLao,
                      }))}
                      placeholder={t("ປະເພດແຮ່ທາດ", "Mineral Type", lang)}
                    />
                    {mineralFilter && (
                      <MineralIconLabel
                        mineral={mineralFilter}
                        records={mineralsQ.data ?? []}
                        className="mt-1 text-[11px] text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]"
                        badgeClassName="size-5 rounded-md"
                      />
                    )}
                  </div>
                  <div className="w-[160px]">
                    <SearchableDropdown
                      // The ສະຖານະ filter now drives the table's stock-
                      // status column (active / out_of_stock / inactive)
                      // — the previous transaction-status options
                      // (verified / under_audit / flagged / void) didn't
                      // match the column the user sees and the filter
                      // appeared inert. Options below mirror the labels
                      // rendered by <StockStatusBadge> 1:1.
                      value={stockStatusFilter}
                      onChange={(v) =>
                        setStockStatusFilter(
                          (v as
                            | ""
                            | "active"
                            | "out_of_stock"
                            | "inactive") || "",
                        )
                      }
                      clearable
                      options={[
                        {
                          value: "active",
                          label: t("ມີສະຕັອກ", "Active", lang),
                        },
                        {
                          value: "out_of_stock",
                          label: t("ບໍ່ມີສະຕັອກ", "Out of Stock", lang),
                        },
                        {
                          value: "inactive",
                          label: t("ບໍ່ມີການເຄື່ອນໄຫວ", "Inactive", lang),
                        },
                      ]}
                      placeholder={t("ສະຖານະ", "Status", lang)}
                    />
                  </div>
                  <div className="w-[160px]">
                    <SearchableDropdown
                      // The timeframe filter keeps "all" as a sentinel
                      // because downstream date-range math depends on
                      // it (see dateRange useMemo). When user clears,
                      // we reset to "all" rather than "".
                      value={timeframe === "all" ? "" : timeframe}
                      onChange={(v) => setTimeframe(v || "all")}
                      clearable
                      options={[
                        { value: "7d", label: t("7 ມື້", "Last 7 days", lang) },
                        { value: "30d", label: t("30 ມື້", "Last 30 days", lang) },
                        { value: "90d", label: t("90 ມື້", "Last 90 days", lang) },
                        { value: "ytd", label: t("ປີນີ້", "Year to date", lang) },
                      ]}
                      placeholder={t("ໄລຍະເວລາ", "Timeframe", lang)}
                    />
                  </div>
                  {hasActiveFilters && (
                    <button
                      onClick={() => {
                        setCompanyFilter("");
                        setProjectFilter("");
                        setMineralFilter("");
                        setStatusFilter("");
                        setStockStatusFilter("");
                        setTimeframe("all");
                        setSearch("");
                      }}
                      className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                    >
                      {t("ລ້າງທັງໝົດ", "Clear all", lang)}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Grouped table */}
          <div className="overflow-x-auto">
            <table
              className="w-full text-sm"
              data-summary-ignore="true"
            >
              <thead>
                {/* divide-x adds vertical 1px dividers between header
                    cells; whitespace-nowrap on each th prevents the
                    multi-syllable Lao headers from wrapping. */}
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f] divide-x divide-[#e2e8f0] dark:divide-[#2d3348]">
                  <th className="text-left py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[64px]">
                    {t("ລຳດັບ", "#", lang)}
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[160px]">
                    {t(
                      "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ",
                      "TIN",
                      lang,
                    )}
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap">
                    {t("ຊື່ບໍລິສັດ", "Company", lang)}
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[200px]">
                    {t("ປະເພດແຮ່ທາດ", "Mineral types", lang)}
                  </th>
                  <th className="text-right py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[140px]">
                    {t("ຍອດສະຕັອກລວມ", "Total stock", lang)}
                  </th>
                  <th className="text-center py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[120px]">
                    {t("ສະຖານະ", "Stock status", lang)}
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap w-[140px]">
                    {t("ອັບເດດລ່າສຸດ", "Last updated", lang)}
                  </th>
                  {/* Action header pinned to right edge — matches the
                      sticky body cell so the column stays visible
                      while scrolling horizontally. */}
                  <th className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#12141f] text-center py-2.5 px-3 text-[#374151] dark:text-[#cbd5e1] font-semibold text-xs whitespace-nowrap shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348] w-[120px]">
                    {t("ຈັດການ", "Action", lang)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {txsQ.isLoading && (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-[#94a3b8] text-sm"
                    >
                      {t("ກຳລັງໂຫລດ...", "Loading...", lang)}
                    </td>
                  </tr>
                )}
                {!txsQ.isLoading && filteredCompanyRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-[#94a3b8] text-sm"
                    >
                      {t(
                        "ບໍ່ພົບລາຍການ",
                        "No companies match the current filters",
                        lang,
                      )}
                    </td>
                  </tr>
                )}
                {pagedCompanies.map((cr, idx) => {
                  const seq = isShowAll
                    ? idx + 1
                    : (safeCompanyPage - 1) * pageSize + idx + 1;
                  return (
                    <tr
                      key={`cr-${cr.companyId}`}
                      onClick={() =>
                        setLoc(
                          `/mineral-ledger/company?companyId=${cr.companyId}`,
                        )
                      }
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235] divide-x divide-[#f1f5f9] dark:divide-[#1e2235] bg-white dark:bg-[#12141f] hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/20 cursor-pointer transition-colors group/row"
                    >
                      <td className="py-3 px-3 text-xs text-[#64748b] dark:text-[#94a3b8] font-mono">
                        {seq}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-mono text-xs text-[#1e293b] dark:text-[#e2e8f0]">
                          {cr.tin || "—"}
                        </span>
                      </td>
                      <td className="py-3 px-3 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CompanyAvatar
                            src={cr.logoUrl || undefined}
                            name={cr.nameLao}
                            size={32}
                          />
                          <div className="min-w-0 flex flex-col">
                            <span className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                              {cr.nameLao}
                            </span>
                            {cr.tin && (
                              <span className="text-[10px] text-[#94a3b8] font-mono">
                                TIN: {cr.tin}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {cr.minerals.length === 0 ? (
                          <span className="text-[#cbd5e1] text-xs">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {cr.minerals.slice(0, 3).map((m) => (
                              <MineralIconLabel
                                key={m}
                                mineral={m}
                                records={mineralsQ.data ?? []}
                                className="rounded-md bg-[#eef2ff] dark:bg-[#1e1b4b]/40 px-2 py-1 text-sm font-medium text-[#4338ca] dark:text-[#a5b4fc]"
                                badgeClassName="size-5 rounded-md"
                              />
                            ))}
                            {cr.minerals.length > 3 && (
                              <span className="text-xs text-[#94a3b8] self-center">
                                +{cr.minerals.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div
                          className="font-mono text-sm font-semibold"
                          style={{
                            color:
                              cr.totalStock > 0
                                ? "#16a34a"
                                : cr.totalStock < 0
                                  ? "#dc2626"
                                  : "#64748b",
                          }}
                        >
                          {cr.totalStock > 0 ? "+" : ""}
                          {fmt(cr.totalStock)}
                        </div>
                        <div className="text-[10px] text-[#94a3b8] mt-0.5">
                          ໂຕນ · {fmt(cr.txCount)}{" "}
                          {t("ລາຍການ", "tx", lang)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <StockStatusBadge
                          status={cr.stockStatus}
                          lang={lang}
                        />
                      </td>
                      <td className="py-3 px-3 text-xs text-[#64748b]">
                        {cr.lastUpdatedAt ? (
                          <>
                            <div>
                              {new Date(
                                cr.lastUpdatedAt,
                              ).toLocaleDateString("en-GB")}
                            </div>
                            <div className="text-[10px] text-[#94a3b8]">
                              {new Date(
                                cr.lastUpdatedAt,
                              ).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </>
                        ) : (
                          <span className="text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      {/* Sticky-right Action cell. bg-inherit picks up
                          the row's current bg (white default or violet
                          on hover) so the pinned column blends with
                          the row beneath. Inset shadow on the left
                          draws a 1px divider against scrolled
                          content. */}
                      <td
                        className="sticky right-0 z-10 bg-inherit py-3 px-3 text-center shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Kebab menu — replaces the "View Details" pill
                            per PM brief. RowActionsMenu portals its
                            dropdown so the overlay renders on top of
                            the table even when the row is near the
                            bottom of the viewport. Only View is wired
                            here; Edit/Delete are omitted because the
                            list page is read-only over aggregated
                            company data. */}
                        <div className="flex items-center justify-center">
                          <RowActionsMenu
                            onView={() =>
                              setLoc(
                                `/mineral-ledger/company?companyId=${cr.companyId}`,
                              )
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Sales-declaration style footer — inline page-size button + range + Buttons */}
          {companyTotal > 0 && (
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div ref={pageSizeRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowPageSizeMenu((v) => !v)}
                    className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  >
                    <span>
                      {isShowAll
                        ? t("ທັງໝົດ", "All items", lang)
                        : `${pageSize} ${t("ລາຍການ", "items", lang)}`}
                    </span>
                    <ChevronDownIcon
                      className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                    />
                  </button>
                  {showPageSizeMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowPageSizeMenu(false)}
                      />
                      <div className="absolute z-40 bottom-full mb-1 left-0 w-[112px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-md overflow-hidden">
                        {[10, 30, 50, 0].map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              setPageSize(size);
                              setShowPageSizeMenu(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${pageSize === size
                                ? "text-[#4f46e5] font-medium bg-[#eef2ff]"
                                : "text-[#1e293b] dark:text-[#e2e8f0]"
                              }`}
                          >
                            <span>
                              {size === 0
                                ? t("ທັງໝົດ", "All items", lang)
                                : `${size} ${t("ລາຍການ", "items", lang)}`}
                            </span>
                            {pageSize === size && (
                              <CheckIcon className="size-3.5" />
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {t("ສະແດງ", "Showing", lang)}{" "}
                  {isShowAll
                    ? 1
                    : (safeCompanyPage - 1) * pageSize + 1}{" "}
                  -{" "}
                  {isShowAll
                    ? companyTotal
                    : Math.min(
                        safeCompanyPage * pageSize,
                        companyTotal,
                      )}{" "}
                  {t("ຈາກ", "of", lang)} {formatNumber(companyTotal)}{" "}
                  {t("ບໍລິສັດ", "companies", lang)}
                </span>
              </div>

              {/* Pagination cluster stays visible even when there is
                  only one page — keeps the footer balanced and matches
                  the detail page chrome. Buttons disable themselves
                  when navigation isn't possible. */}
              {!isShowAll && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safeCompanyPage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {companyPageNumbers.map((p, i) =>
                    p === "..." ? (
                      <span
                        key={`e${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        …
                      </span>
                    ) : (
                      <Button
                        key={p}
                        variant={
                          p === safeCompanyPage ? "default" : "outline"
                        }
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${
                          p === safeCompanyPage
                            ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
                            : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                        }`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() =>
                      setCurrentPage((p) =>
                        Math.min(companyTotalPages, p + 1),
                      )
                    }
                    disabled={safeCompanyPage === companyTotalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add modal */}
      {showAddModal && (
        <AddTransactionModal
          lang={lang}
          companies={companiesQ.data ?? []}
          projects={projectsQ.data ?? []}
          minerals={mineralsQ.data ?? []}
          initialCompanyId={prefillCompanyId}
          initialDirection={prefillDirection}
          onClose={() => {
            setShowAddModal(false);
            setPrefillCompanyId("");
            setPrefillDirection("in");
          }}
          onSaved={(res) => {
            qc.invalidateQueries({ queryKey: ["mineralLedgerTxs"] });
            qc.invalidateQueries({ queryKey: ["mineralLedgerSummary"] });
            if (res.flagged) {
              toast({
                title: t("ບັນທຶກແລ້ວ — Flagged", "Saved — Flagged", lang),
                description:
                  res.flagReason ??
                  t(
                    "ລາຍການເກີນຍອດທີ່ມີ ສະນັ້ນຖືກໝາຍ Flagged",
                    "Transaction exceeded available balance and was flagged",
                    lang,
                  ),
                variant: "destructive" as any,
              });
            } else {
              toast({
                title: t("ບັນທຶກສຳເລັດ", "Saved", lang),
              });
            }
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

// ── Sub-components ───────────────────────────────────────────────────

/**
 * KpiCard — sales-declaration style: white background, icon in soft-tinted
 * square on the RIGHT, label on top, value below. Compact (p-4, rounded-2xl,
 * no shadow, hairline border).
 */
/* ── Stock-status badge — per-row pill in the company table ──
   active        → green pill ("ມີສະຕັອກ" / Active)
   out_of_stock  → red pill   ("ບໍ່ມີສະຕັອກ" / Out of Stock)
   inactive      → slate pill ("ບໍ່ມີການເຄື່ອນໄຫວ" / Inactive)
   The pill style matches the StatusBadge pattern used elsewhere
   in the project (dcfce7 / fee2e2 / e2e8f0 backgrounds). */
function StockStatusBadge({
  status,
  lang,
}: {
  status: "active" | "out_of_stock" | "inactive";
  lang: Lang;
}) {
  const cfg: Record<
    "active" | "out_of_stock" | "inactive",
    { bg: string; fg: string; label: string }
  > = {
    active: {
      bg: "#dcfce7",
      fg: "#15803d",
      label: t("ມີສະຕັອກ", "Active", lang),
    },
    out_of_stock: {
      bg: "#fee2e2",
      fg: "#b91c1c",
      label: t("ບໍ່ມີສະຕັອກ", "Out of Stock", lang),
    },
    inactive: {
      bg: "#e2e8f0",
      fg: "#475569",
      label: t("ບໍ່ມີການເຄື່ອນໄຫວ", "Inactive", lang),
    },
  };
  const c = cfg[status];
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      {c.label}
    </span>
  );
}

/* ── Status-count card (pure display, non-interactive) ──
   Adopts the concession-project tinted-bg pattern (color+14 bg,
   color+40 border, color+26 icon badge). The card used to be a
   clickable filter trigger, but per PM brief it's now read-only —
   no ring, no hover shadow, no cursor-change. Pure information. */
function StatusCountCard({
  label,
  value,
  color,
  Icon,
  sub,
  isTonnage,
}: {
  label: string;
  value: number;
  color: string;
  Icon: (props: { className?: string; style?: any }) => any;
  sub?: string;
  isTonnage?: boolean;
}) {
  const display = isTonnage
    ? Number(value || 0).toLocaleString("en-US", {
        maximumFractionDigits: 0,
      })
    : Number(value || 0).toLocaleString();
  return (
    <div
      className="rounded-xl border p-4 select-none"
      style={{
        backgroundColor: color + "14",
        borderColor: color + "40",
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <p className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] leading-tight">
          {label}
        </p>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: color + "26" }}
        >
          <Icon className="size-4" style={{ color }} />
        </div>
      </div>
      <div className="flex items-baseline gap-2 flex-wrap">
        <span
          className="text-2xl font-extrabold leading-none tabular-nums"
          style={{ color }}
        >
          {display}
        </span>
        {sub && (
          <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-none">
            {sub}
          </span>
        )}
      </div>
    </div>
  );
}

function KpiCard({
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

function StatusBadge({ status, lang }: { status: LedgerStatus; lang: Lang }) {
  if (status === "verified") {
    return (
      <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] border-0 gap-1">
        <CheckCircle2Icon className="size-2.5" />
        {t("ກວດສອບແລ້ວ", "Verified", lang)}
      </Badge>
    );
  }
  if (status === "under_audit") {
    return (
      <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#a16207] border-0 gap-1">
        <ClockIcon className="size-2.5" />
        {t("ກຳລັງກວດສອບ", "Under Audit", lang)}
      </Badge>
    );
  }
  if (status === "flagged") {
    return (
      <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-[#fee2e2] text-[#b91c1c] border-0 gap-1">
        <ShieldAlertIcon className="size-2.5" />
        Flagged
      </Badge>
    );
  }
  return (
    <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b] border-0 gap-1">
      <XCircleIcon className="size-2.5" />
      {t("ຍົກເລີກ", "Void", lang)}
    </Badge>
  );
}

function ReferenceBadge({ type }: { type: ReferenceType | string }) {
  const map: Record<string, { bg: string; color: string; icon: any }> = {
    wim_ticket: { bg: "bg-[#e0f2fe]", color: "text-[#0369a1]", icon: ScaleStub },
    transport_permit: {
      bg: "bg-[#fef3c7]",
      color: "text-[#a16207]",
      icon: TruckIcon,
    },
    production_report: {
      bg: "bg-[#dcfce7]",
      color: "text-[#15803d]",
      icon: FileTextIcon,
    },
    sales_declaration: {
      bg: "bg-[#fce7f3]",
      color: "text-[#9d174d]",
      icon: CoinsIcon,
    },
    manual_adjustment: {
      bg: "bg-[#f1f5f9]",
      color: "text-[#64748b]",
      icon: HashIcon,
    },
  };
  const m = map[type] ?? map.manual_adjustment;
  const Icon = m.icon;
  return (
    <span
      className={`inline-flex items-center justify-center size-5 rounded ${m.bg} ${m.color} shrink-0`}
    >
      <Icon className="size-3" />
    </span>
  );
}
function ScaleStub(props: any) {
  return <QrCodeIcon {...props} />;
}


// ── Add transaction modal ────────────────────────────────────────────

export function AddTransactionModal({
  lang,
  companies,
  projects,
  minerals,
  stockyards = [],
  showStockyardField = false,
  onClose,
  onSaved,
  initialCompanyId = "",
  initialDirection = "in",
}: {
  lang: Lang;
  companies: any[];
  projects: any[];
  minerals: any[];
  // Optional — when omitted (empty array), the Stockyard picker is
  // suppressed entirely so the modal stays backwards-compatible with
  // call sites that don't pass it (e.g. the main /mineral-ledger list).
  stockyards?: any[];
  showStockyardField?: boolean;
  onClose: () => void;
  onSaved: (res: { flagged: boolean; flagReason: string | null }) => void;
  initialCompanyId?: string;
  initialDirection?: "in" | "out";
}) {
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [projectId, setProjectId] = useState("");
  const [stockyardId, setStockyardId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [mineralType, setMineralType] = useState("");
  const [direction, setDirection] = useState<"in" | "out">(initialDirection);
  const [qty, setQty] = useState("");
  const [referenceType, setReferenceType] = useState<ReferenceType>("wim_ticket");
  const [referenceDocId, setReferenceDocId] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const numericQty = Number(qty);
  const canSave =
    !!companyId &&
    !!mineralType &&
    !!referenceDocId &&
    Number.isFinite(numericQty) &&
    numericQty > 0 &&
    !saving;

  // ── Field resolvers ──────────────────────────────────────────────
  //   The company API returns rows shaped by mapRow in
  //   mts-api-v3/src/routes/companies.ts — primary label fields are
  //   `nameLao` and `concessionName`; there is no `companyName`.
  //   Concession projects use `companyName` as the primary label and
  //   `activity` as a sub-label (there is no `projectName` field).
  //   Resolvers below handle both real shapes + legacy stub data
  //   so the dropdowns stay populated even if the backend evolves.
  const companyLabel = (c: any): string =>
    c?.nameLao ||
    c?.companyName ||
    c?.concessionName ||
    c?.name ||
    (c?.id ? `Company #${c.id}` : "—");

  const projectLabel = (p: any): string => {
    const head = p?.projectName || p?.companyName || p?.nameLao || p?.name;
    const sub = p?.activity || p?.mineralType || p?.province;
    if (head && sub) return `${head} — ${sub}`;
    return head || (p?.id ? `Project #${p.id}` : "—");
  };

  // Link project list to the picked company. Concession project rows
  // carry `companyId` (FK to companies.id) so this is a 1-N filter.
  // Fallback: if companyId is missing on a row (legacy data), match
  // by `tin` against the selected company's tin.
  const selectedCompany = useMemo(
    () => companies.find((c) => String(c.id) === companyId),
    [companies, companyId],
  );
  const projectsForCompany = useMemo(() => {
    if (!companyId) return [] as any[];
    return projects.filter((p) => {
      if (p?.companyId != null) return String(p.companyId) === companyId;
      if (selectedCompany?.tin && p?.tin) return p.tin === selectedCompany.tin;
      return false;
    });
  }, [projects, companyId, selectedCompany]);

  // Stockyards (/api/stockpiles) are scoped to a company via either
  // `companyId` (canonical FK) or `companyName` (legacy free-text
  // match). Match selectedCompany on either to be tolerant of
  // backends still on the older shape.
  const stockyardLabel = (s: any): string => {
    const head = s?.name || s?.stockpileName || s?.nameLao;
    const loc = s?.location;
    if (head && loc) return `${head} — ${loc}`;
    return head || (s?.id ? `Stockyard #${s.id}` : "—");
  };
  const stockyardsForCompany = useMemo(() => {
    if (!companyId || stockyards.length === 0) return [] as any[];
    const selectedCompanyName = (
      selectedCompany?.nameLao ||
      selectedCompany?.companyName ||
      selectedCompany?.concessionName ||
      selectedCompany?.nameEn ||
      selectedCompany?.name_english ||
      ""
    )
      .toString()
      .trim()
      .toLowerCase();
    return stockyards.filter((s) => {
      const stockyardCompanyId = s?.companyId ?? s?.company_id;
      if (stockyardCompanyId != null) {
        return String(stockyardCompanyId) === companyId;
      }
      const sname = (s?.companyName || s?.company || "")
        .toString()
        .trim()
        .toLowerCase();
      return !!selectedCompanyName && !!sname && sname === selectedCompanyName;
    });
  }, [stockyards, companyId, selectedCompany]);

  // Zones (A/B) inside the selected stockyard (final-workflow §6.6). 1 zone =
  // 1 mineral type; an inbound lands in a specific zone, not just the yard.
  const zonesQ = useQuery<any[]>({
    queryKey: ["/api/stockpiles", stockyardId, "zones"],
    queryFn: async () => {
      const r = await fetch(`/api/stockpiles/${stockyardId}/zones`, {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : [];
    },
    enabled: !!stockyardId,
  });
  const zones = zonesQ.data ?? [];
  // Reset the zone whenever the yard changes so a stale A/B never leaks across.
  useEffect(() => {
    setZoneId("");
  }, [stockyardId]);

  const toNumericId = (value: unknown): number | null => {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const zoneDbId = (z: any): number | null =>
    toNumericId(z?.id ?? z?.zoneId ?? z?.zone_id);
  const zoneCode = (z: any): string =>
    String(z?.zoneCode ?? z?.zone_code ?? z?.name ?? "").trim();
  const zoneMineral = (z: any): string =>
    String(z?.mineralType ?? z?.mineral_type ?? z?.mineral ?? "").trim();
  const nextZoneCode = (existingZones: any[]): string => {
    const used = new Set(
      existingZones
        .map((z) => zoneCode(z).toUpperCase())
        .filter(Boolean),
    );
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (const letter of letters) {
      if (!used.has(letter)) return letter;
    }
    return `Z${existingZones.length + 1}`;
  };
  const readLatestZones = async (): Promise<any[]> => {
    if (!stockyardId) return [];
    const r = await fetch(`/api/stockpiles/${stockyardId}/zones`, {
      credentials: "include",
    });
    if (!r.ok) return zones;
    const j = await r.json().catch(() => null);
    if (Array.isArray(j)) return j;
    if (Array.isArray(j?.data)) return j.data;
    return zones;
  };
  const ensureZoneForStockyardMovement = async (
    stockyard: any,
    qtyValue: number,
  ): Promise<string> => {
    const latestZones = await readLatestZones();
    const explicitZone = zoneId
      ? latestZones.find((z) => {
          const id = zoneDbId(z);
          return (
            (id != null && String(id) === zoneId) ||
            (!!zoneCode(z) && zoneCode(z) === zoneId)
          );
        })
      : null;
    const matchingMineralZone =
      explicitZone ||
      latestZones.find((z) => zoneMineral(z) === mineralType) ||
      null;
    const existingId = matchingMineralZone ? zoneDbId(matchingMineralZone) : null;
    if (existingId != null) return String(existingId);

    if (direction === "out") {
      throw new Error(
        t(
          "ກະລຸນາເລືອກ Zone ທີ່ມີແຮ່ກ່ອນບັນທຶກ OUT.",
          "Select a zone with stock before saving OUT.",
          lang,
        ),
      );
    }

    const yardCapacity =
      Number(
        stockyard?.capacityTons ??
          stockyard?.capacity_tons ??
          stockyard?.capacity ??
          0,
      ) || 0;
    const allocatedCapacity = latestZones.reduce(
      (sum, z) => sum + (Number(z?.capacity) || 0),
      0,
    );
    const remainingCapacity =
      yardCapacity > allocatedCapacity ? yardCapacity - allocatedCapacity : 0;
    const newZoneCapacity = Math.max(
      qtyValue,
      latestZones.length === 0
        ? yardCapacity || qtyValue
        : remainingCapacity || qtyValue,
    );

    const r = await fetch(`/api/stockpiles/${stockyardId}/zones`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneCode: nextZoneCode(latestZones),
        mineralType,
        capacity: newZoneCapacity,
        currentAmount: 0,
        status: "ປົກກະຕິ",
      }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      throw new Error(
        j?.error ||
          j?.message ||
          t("ສ້າງ Zone ສຳລັບລານບໍ່ສຳເລັດ", "Failed to create stockyard zone", lang),
      );
    }
    const createdId = zoneDbId(j?.data ?? j);
    if (createdId == null) {
      throw new Error(
        t(
          "ລະບົບສ້າງ Zone ແລ້ວ ແຕ່ບໍ່ພົບລະຫັດ Zone.",
          "Zone was created but no zone id was returned.",
          lang,
        ),
      );
    }
    return String(createdId);
  };

  const handleSave = async () => {
    if (!companyId || !mineralType || !referenceDocId) return;
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      alert(
        t(
          "ກະລຸນາປ້ອນປະລິມານໃຫ້ຫຼາຍກວ່າ 0.",
          "Enter a quantity greater than 0.",
          lang,
        ),
      );
      return;
    }
    setSaving(true);
    try {
      const company = companies.find((c) => String(c.id) === companyId);
      const project = projects.find((p) => String(p.id) === projectId);
      const stockyard = stockyards.find((s) => String(s.id) === stockyardId);
      const effectiveZoneId =
        stockyardId && stockyard
          ? await ensureZoneForStockyardMovement(stockyard, numericQty)
          : "";
      const body: any = {
        companyId: Number(companyId),
        companyName: company ? companyLabel(company) : null,
        mineralType,
        referenceType,
        referenceDocId,
        notes: notes || undefined,
      };
      if (projectId && project) {
        body.projectId = Number(projectId);
        body.projectName = projectLabel(project);
      }
      if (stockyardId && stockyard) {
        // Send both shapes so the API can pick up whichever it
        // expects — `stockyardId/Name` (canonical) and legacy
        // `stockpileId/Name`. Older backends that don't know either
        // will just ignore them, so this stays backwards-compatible.
        body.stockyardId = stockyard.id;
        body.stockyardName = stockyardLabel(stockyard);
        body.stockpileId = stockyard.id;
        body.stockpileName = stockyardLabel(stockyard);
      }
      // Zone A/B attribution (final-workflow §6.6) — persisted on the ledger row.
      if (effectiveZoneId) body.zoneId = Number(effectiveZoneId);
      if (direction === "in") body.qtyIn = numericQty;
      else body.qtyOut = numericQty;

      const r = await fetch(`/api/mineral-ledger`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      if (stockyardId) {
        queryClient.invalidateQueries({
          queryKey: ["/api/stockpiles", stockyardId, "zones"],
        });
      }
      onSaved({ flagged: !!j.flagged, flagReason: j.flagReason ?? null });
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-xl mx-4 p-6 border border-[#e2e8f0] dark:border-[#2d3348]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
              {t("ບັນທຶກລາຍການໃໝ່", "New Ledger Transaction", lang)}
            </h2>
            <p className="text-[11px] text-[#64748b] mt-1">
              {t(
                "ລາຍການນີ້ບໍ່ສາມາດແກ້ໄຂໄດ້ຫລັງຈາກບັນທຶກ.",
                "This entry cannot be edited after saving.",
                lang,
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="size-8 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <div className="space-y-3">
          <FieldLabel lang={lang} lo="ບໍລິສັດ" en="Company" required>
            <SearchableDropdown
              value={companyId}
              onChange={(v) => {
                setCompanyId(v);
                // Reset project + stockyard when company changes —
                // both are scoped per company so the old picks
                // wouldn't apply to the new selection.
                setProjectId("");
                setStockyardId("");
              }}
              options={companies.map((c) => ({
                value: String(c.id),
                label: companyLabel(c),
              }))}
              placeholder={t("ເລືອກບໍລິສັດ", "Select company", lang)}
              className="w-full"
            />
          </FieldLabel>

          <FieldLabel lang={lang} lo="ໂຄງການ" en="Project (optional)">
            <SearchableDropdown
              value={projectId}
              onChange={setProjectId}
              options={[
                { value: "", label: "—" },
                ...projectsForCompany.map((p) => ({
                  value: String(p.id),
                  label: projectLabel(p),
                })),
              ]}
              placeholder={
                !companyId
                  ? t(
                    "ກະລຸນາເລືອກບໍລິສັດກ່ອນ",
                    "Select a company first",
                    lang,
                  )
                  : projectsForCompany.length === 0
                    ? t(
                      "ບໍ່ມີໂຄງການຂອງບໍລິສັດນີ້",
                      "No projects for this company",
                      lang,
                    )
                    : t("ເລືອກໂຄງການ", "Select project", lang)
              }
              disabled={!companyId || projectsForCompany.length === 0}
              className="w-full"
            />
          </FieldLabel>

          {/* Stockyard picker — only rendered when the caller passes
              `stockyards`. Like Project, it's optional and gated on
              the company selection (yards are scoped per company). */}
          {(showStockyardField || stockyards.length > 0) && (
            <FieldLabel lang={lang} lo="ສາງເກັບແຮ່" en="Stockyard (optional)">
              <SearchableDropdown
                value={stockyardId}
                onChange={setStockyardId}
                options={stockyardsForCompany.map((s) => ({
                  value: String(s.id),
                  label: stockyardLabel(s),
                }))}
                placeholder={
                  !companyId
                    ? t(
                      "ກະລຸນາເລືອກບໍລິສັດກ່ອນ",
                      "Select a company first",
                      lang,
                    )
                    : stockyardsForCompany.length === 0
                      ? t(
                        "ບໍ່ມີສາງເກັບແຮ່ຂອງບໍລິສັດນີ້",
                        "No stockyards for this company",
                        lang,
                      )
                      : t("ເລືອກສາງເກັບແຮ່", "Select stockyard", lang)
                }
                disabled={!companyId || stockyardsForCompany.length === 0}
                clearable
                className="w-full"
              />
            </FieldLabel>
          )}

          {/* Zone (A/B) picker — appears once a stockyard is chosen. The
              inbound is attributed to a specific zone (1 zone = 1 mineral)
              per final-workflow §6.6, not just the yard as a whole. */}
          {stockyardId && zones.length > 0 && (
            <FieldLabel lang={lang} lo="ບ່ອນເກັບ (Zone A/B)" en="Zone (A/B)">
              <SearchableDropdown
                value={zoneId}
                onChange={setZoneId}
                options={[
                  { value: "", label: "—" },
                  ...zones.map((z: any) => ({
                    value: String(z.id),
                    label: `${z.zoneCode ?? z.zone_code ?? z.name ?? `#${z.id}`}${
                      z.mineralType ?? z.mineral_type
                        ? ` · ${z.mineralType ?? z.mineral_type}`
                        : ""
                    }`,
                  })),
                ]}
                placeholder={t("ເລືອກ Zone", "Select zone", lang)}
                className="w-full"
              />
            </FieldLabel>
          )}
          {stockyardId && zones.length === 0 && (
            <div className="rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-[11px] text-[#1d4ed8]">
              {t(
                "ລານນີ້ຍັງບໍ່ມີ Zone. ເມື່ອບັນທຶກ IN ລະບົບຈະສ້າງ Zone ຕາມປະເພດແຮ່ໃຫ້ອັດຕະໂນມັດ.",
                "This stockyard has no zones yet. Saving an IN entry will create a zone for the selected mineral automatically.",
                lang,
              )}
            </div>
          )}

          <FieldLabel lang={lang} lo="ປະເພດແຮ່" en="Mineral type" required>
            <SearchableDropdown
              value={mineralType}
              onChange={setMineralType}
              options={minerals.map((m) => ({
                value: m.nameLao || m.code || m.nameEn,
                label: lang === "lo" ? m.nameLao : m.nameEn || m.nameLao,
              }))}
              placeholder={t("ເລືອກປະເພດແຮ່", "Select mineral", lang)}
              className="w-full"
            />
            {mineralType && (
              <MineralIconLabel
                mineral={mineralType}
                records={minerals}
                className="mt-2 text-xs text-[#475569] dark:text-[#cbd5e1] font-['Noto_Sans_Lao','Inter',sans-serif]"
                badgeClassName="size-6 rounded-lg"
              />
            )}
          </FieldLabel>

          <div className="grid grid-cols-2 gap-3">
            <FieldLabel lang={lang} lo="ທິດທາງ" en="Direction" required>
              <div className="flex h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setDirection("in")}
                  className={`flex-1 text-xs font-medium ${direction === "in" ? "bg-[#dcfce7] text-[#15803d]" : "text-[#64748b] hover:bg-[#f8faff]"}`}
                >
                  IN (+)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("out")}
                  className={`flex-1 text-xs font-medium ${direction === "out" ? "bg-[#fee2e2] text-[#b91c1c]" : "text-[#64748b] hover:bg-[#f8faff]"}`}
                >
                  OUT (−)
                </button>
              </div>
            </FieldLabel>
            <FieldLabel lang={lang} lo="ປະລິມານ (ໂຕນ)" en="Quantity (tons)" required>
              <Input
                type="number"
                step="0.001"
                min="0"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-9"
                placeholder="0.000"
              />
            </FieldLabel>
          </div>

          <FieldLabel lang={lang} lo="ປະເພດເອກະສານອ້າງອີງ" en="Reference type" required>
            <SearchableDropdown
              value={referenceType}
              onChange={(v) => setReferenceType(v as ReferenceType)}
              options={REFERENCE_TYPES.map((r) => ({
                value: r.value,
                label: lang === "lo" ? r.lo : r.en,
              }))}
              placeholder={t("ເລືອກ", "Select", lang)}
              className="w-full"
            />
          </FieldLabel>

          <FieldLabel lang={lang} lo="ລະຫັດເອກະສານ" en="Document ID" required>
            <Input
              value={referenceDocId}
              onChange={(e) => setReferenceDocId(e.target.value)}
              className="h-9 font-mono text-xs"
              placeholder="WIM-2026-00123 / PERMIT-..."
            />
          </FieldLabel>

          <FieldLabel lang={lang} lo="ໝາຍເຫດ" en="Notes">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[60px] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-2 text-sm"
            />
          </FieldLabel>

          {direction === "out" && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#fff7ed] border border-[#fed7aa]">
              <AlertTriangleIcon className="size-3.5 text-[#d97706] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#9a3412]">
                {t(
                  "ຖ້າປະລິມານ OUT ເກີນຍອດທີ່ມີ, ລະບົບຈະບັນທຶກລາຍການ ແຕ່ໝາຍສະຖານະເປັນ Flagged.",
                  "If OUT quantity exceeds available balance, the entry is still recorded but marked Flagged.",
                  lang,
                )}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <Button variant="outline" onClick={onClose}>
            {t("ຍົກເລີກ", "Cancel", lang)}
          </Button>
          <Button
            disabled={!canSave}
            onClick={handleSave}
            className="bg-[#4f46e5] hover:bg-[#4338ca] text-white"
          >
            {saving
              ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
              : t("ບັນທຶກ", "Save", lang)}
          </Button>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({
  lang,
  lo,
  en,
  required,
  children,
}: {
  lang: Lang;
  lo: string;
  en: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-[11px] font-medium text-[#64748b] block mb-1">
        {t(lo, en, lang)} {required && <span className="text-[#dc2626]">*</span>}
      </label>
      {children}
    </div>
  );
}
