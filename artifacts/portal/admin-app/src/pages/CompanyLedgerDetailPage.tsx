/**
 * CompanyLedgerDetailPage — full-page "Company Mineral Ledger Detail"
 * reached from a company group on /mineral-ledger.
 *
 * Layout mirrors QuotaFullDetailPage chrome (sticky header w/ breadcrumb,
 * back button, title + TIN sub-label) and shows two sections in body:
 *
 *   1. Portfolio Summary    — per-mineral KPI cards: net balance (ໂຕນ),
 *                             utilization bar, "% available" label.
 *   2. Transactions History — toolbar (mineral filter / direction filter
 *                             / date range / search) + table with
 *                             running balance + reference doc link +
 *                             status badge + date. Click a row to drill
 *                             back to /mineral-ledger?tx=<id> (reuses
 *                             the existing transaction drawer).
 *
 * Company portal identity comes from useMyCompany. URL ?companyId / ?tin is
 * accepted only as a fallback for internal-role deep links.
 * The page renders without quota-plan data (those endpoints aren't wired
 * yet) — utilization is computed as netBalance / cumulative IN.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { AddTransactionModal } from "@admin/pages/MineralLedgerPage";
import { RowActionsMenu } from "@admin/components/RowActionsMenu";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  CalendarIcon,
  PackageIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  Building2Icon,
  ChevronDownIcon,
  InfoIcon,
  CheckCircle2Icon,
  ClockIcon,
  TruckIcon,
  ShoppingCartIcon,
  WarehouseIcon,
  PlusIcon,
  MinusIcon,
  EyeIcon,
  PrinterIcon,
  MoreVerticalIcon,
  GitBranchIcon,
  XCircleIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import { fetchAllPages } from "@admin/lib/companyCompliance";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { normalizeSearchText } from "@admin/lib/searchText";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { isCompanyView } from "@admin/lib/activeRole";
import {
  DateRangeFilter,
  type DateRange,
  computePreset,
} from "@admin/components/DateRangeFilter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@admin/components/ui/dialog";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { Textarea } from "@admin/components/ui/textarea";
import { formatNumber } from "@admin/lib/utils";


type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

// ── Types (mirror the API mineral-ledger row shape) ─────────────────

type LedgerStatus = "verified" | "flagged" | "under_audit" | "void";

interface LedgerTx {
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
  referenceType: string;
  referenceDocId: string;
  status: LedgerStatus;
  notes: string | null;
  occurredAt: string;
  createdAt: string;
}

// ── Component ───────────────────────────────────────────────────────

export default function CompanyLedgerDetailPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const [, setLoc] = useLocation();
  const { toast } = useToast();
  const myCompany = useMyCompany();
  // Company users can only correct the ledger via an append-only Adjustment
  // (PUT/DELETE are super_admin-only → always 403 for them). Internal/gov
  // deep-links (?companyId=/?tin=) keep the legacy in-place Edit/Delete.
  const isCompany = isCompanyView();
  // Per-row kebab open state — only one open at a time.
  const [openKebabId, setOpenKebabId] = useState<string | null>(null);
  const kebabRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openKebabId) return;
    const handler = (e: MouseEvent) => {
      if (kebabRef.current && !kebabRef.current.contains(e.target as Node)) {
        setOpenKebabId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openKebabId]);

  const params = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams(),
    [],
  );
  const companyIdParam =
    myCompany.isCompanyUser && myCompany.companyId != null
      ? String(myCompany.companyId)
      : params.get("companyId") || "";
  const tinParam =
    myCompany.isCompanyUser && myCompany.tin
      ? myCompany.tin
      : params.get("tin") || "";

  const back = () => setLoc("/mineral-ledger");
  const qc = useQueryClient();

  // ── Inline AddTransactionModal state ─────────────────────────────
  // The Inbound/Outbound buttons used to navigate to /mineral-ledger
  // with query params, which yanked the user off this page. They now
  // open the modal inline so the user stays put. After save we
  // invalidate the local transaction query so the table refreshes
  // without a full reload.
  const [showAddModal, setShowAddModal] = useState(false);
  const [addDirection, setAddDirection] = useState<"in" | "out">("in");

  // ── Inline edit modal state ──
  // Triggered by the kebab's Edit slot. Holds the transaction
  // currently being edited; null = modal closed. The AddTransactionModal
  // takes an `initialRow` prop (added below) so it pre-fills the form
  // and posts to PUT instead of POST.
  const [editingTx, setEditingTx] = useState<LedgerTx | null>(null);

  // ── Edit save mutation — PUT /api/mineral-ledger/:id ──
  const editMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      mineralType?: string;
      unit?: string;
      qtyIn?: number;
      qtyOut?: number;
      referenceType?: string;
      referenceDocId?: string;
      referenceUrl?: string;
      notes?: string;
      occurredAt?: string;
    }) => {
      const { id, ...patch } = vars;
      const r = await fetch(`/api/mineral-ledger/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body = await r.json().catch(() => null);
      if (!r.ok) throw new Error(body?.error || "Edit failed");
      return body;
    },
    onSuccess: () => {
      toast({
        title: t("ບັນທຶກສຳເລັດ", "Saved", lang),
      });
      qc.invalidateQueries({ queryKey: ["mineralLedgerByCompany"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerTxs"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerSummary"] });
      setEditingTx(null);
    },
    onError: (err: any) => {
      toast({
        title: t("ບັນທຶກບໍ່ສຳເລັດ", "Save failed", lang),
        description: err?.message || "Failed",
      });
    },
  });

  // ── Delete mutation — DELETE /api/mineral-ledger/:id ──
  // Confirm flow lives in RowActionsMenu's built-in delete dialog,
  // so this just fires the request and toasts the outcome.
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/mineral-ledger/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const body = await r.json().catch(() => null);
      if (!r.ok) throw new Error(body?.error || "Delete failed");
      return body;
    },
    onSuccess: () => {
      toast({
        title: t("ລຶບສຳເລັດ", "Deleted", lang),
      });
      qc.invalidateQueries({ queryKey: ["mineralLedgerByCompany"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerTxs"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerSummary"] });
    },
    onError: (err: any) => {
      toast({
        title: t("ລຶບບໍ່ສຳເລັດ", "Delete failed", lang),
        description: err?.message || "Failed",
      });
    },
  });

  const handleEditClick = (tx: LedgerTx) => {
    setEditingTx(tx);
  };
  const handleDeleteClick = (tx: LedgerTx) => {
    // The kebab's confirm dialog already prompted; fire the request.
    deleteMutation.mutate(tx.transactionId);
  };

  // ── Inline adjust modal state ──
  // The company-facing correction path. Triggered by the kebab's Adjust
  // slot; holds the transaction being corrected (null = closed). Unlike
  // Edit, this never mutates the original row — it appends a superseding
  // entry via POST /api/mineral-ledger/:id/adjust.
  const [adjustingTx, setAdjustingTx] = useState<LedgerTx | null>(null);

  // ── Adjust mutation — POST /api/mineral-ledger/:id/adjust ──
  // Append-only correction: the backend voids the original row and inserts
  // a new `under_audit` entry (original_transaction_id back-reference,
  // adjustment_reason). company/project/mineral/unit are inherited from the
  // original server-side, so we never send a companyId — the row's identity
  // is fixed by the :id path param.
  const adjustMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      qtyIn: number;
      qtyOut: number;
      referenceType: string;
      referenceDocId: string;
      reason: string;
    }) => {
      const { id, ...body } = vars;
      const r = await fetch(`/api/mineral-ledger/${id}/adjust`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const res = await r.json().catch(() => null);
      if (!r.ok) throw new Error(res?.error || "Adjustment failed");
      return res;
    },
    onSuccess: () => {
      toast({
        title: t("ບັນທຶກການປັບປຸງສຳເລັດ", "Adjustment recorded", lang),
        description: t(
          "ລາຍການເດີມຖືກທົດແທນ — ລໍຖ້າການກວດສອບ",
          "Original superseded — pending review",
          lang,
        ),
      });
      qc.invalidateQueries({ queryKey: ["mineralLedgerByCompany"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerTxs"] });
      qc.invalidateQueries({ queryKey: ["mineralLedgerSummary"] });
      setAdjustingTx(null);
    },
    onError: (err: any) => {
      toast({
        title: t("ປັບປຸງບໍ່ສຳເລັດ", "Adjustment failed", lang),
        description: err?.message || "Failed",
      });
    },
  });

  const handleAdjustClick = (tx: LedgerTx) => {
    setAdjustingTx(tx);
  };

  // ── Companies — to resolve display name + TIN + address ─────────
  const companiesQ = useQuery<any[]>({
    queryKey: ["/api/companies", "ledger-detail"],
    queryFn: async () => {
      const r = await fetch(`/api/companies?limit=500`, {
        credentials: "include",
      });
      if (!r.ok) return [];
      const json = await r.json();
      if (Array.isArray(json)) return json;
      if (Array.isArray(json?.data)) return json.data;
      return [];
    },
    enabled: !myCompany.isLoading,
  });
  const company = useMemo(() => {
    const list = companiesQ.data ?? [];
    if (companyIdParam) {
      const byId = list.find((c) => String(c.id) === companyIdParam);
      if (byId) return byId;
    }
    if (tinParam) {
      const byTin = list.find((c) => String(c.tin || "") === tinParam);
      if (byTin) return byTin;
    }
    return null;
  }, [companiesQ.data, companyIdParam, tinParam]);

  const companyName: string =
    company?.nameLao ||
    company?.companyName ||
    company?.concessionName ||
    company?.name ||
    (companyIdParam ? `Company #${companyIdParam}` : "—");
  const companyTin: string = company?.tin || tinParam || "—";

  // ── Projects + minerals — feed the AddTransactionModal pickers
  // when the user records a new Inbound/Outbound entry. Same fetch
  // shape as the ones in MineralLedgerPage; companies already loaded
  // via companiesQ above. */}
  const projectsQ = useQuery<any[]>({
    queryKey: ["allProjects", "ledger-detail"],
    // `?limit=500` was ignored by the API and collapsed to 20 rows, so the
    // AddTransactionModal project picker saw only the newest 20. Walk pages.
    queryFn: () => fetchAllPages<any>("/api/concession-projects"),
    enabled: !myCompany.isLoading,
  });
  const mineralsQ = useQuery<any[]>({
    queryKey: ["mineralTypesMaster", "ledger-detail"],
    queryFn: async () => {
      const r = await fetch(`/api/master-data/mineral-types?activeOnly=1`, {
        credentials: "include",
      });
      if (!r.ok) return [];
      const json = await r.json();
      if (Array.isArray(json)) return json;
      if (Array.isArray(json?.data)) return json.data;
      return [];
    },
  });
  // Stockyards (legacy endpoint name: /api/stockpiles). Feeds the
  // optional Stockyard picker in the AddTransactionModal. Same
  // unwrap shape as the other queries.
  const stockyardsQ = useQuery<any[]>({
    queryKey: ["/api/stockpiles", "ledger-detail", companyIdParam],
    queryFn: async () => {
      const endpoint = companyIdParam
        ? `/api/stockpiles?companyId=${encodeURIComponent(companyIdParam)}`
        : "/api/stockpiles";
      const r = await fetch(endpoint, { credentials: "include" });
      if (!r.ok) return [];
      const json = await r.json();
      if (Array.isArray(json)) return json;
      if (Array.isArray(json?.data)) return json.data;
      return [];
    },
    enabled: !myCompany.isLoading,
  });

  // ── Transactions for this company ───────────────────────────────
  const txsQ = useQuery<{ data: LedgerTx[] } | LedgerTx[]>({
    queryKey: ["mineralLedgerByCompany", companyIdParam || tinParam],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (companyIdParam) sp.set("companyId", companyIdParam);
      sp.set("limit", "500");
      const r = await fetch(`/api/mineral-ledger?${sp.toString()}`, {
        credentials: "include",
      });
      if (!r.ok) return { data: [] };
      return r.json();
    },
    enabled: !myCompany.isLoading && !!(companyIdParam || tinParam),
  });
  const allTxs: LedgerTx[] = useMemo(() => {
    const raw: any = txsQ.data;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.data)) return raw.data;
    return [];
  }, [txsQ.data]);

  // ── Toolbar state ───────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [mineralFilter, setMineralFilter] = useState<string>("");
  const [directionFilter, setDirectionFilter] = useState<string>("");
  // Date range now uses the shared DateRangeFilter component (presets +
  // year-shortcuts + calendar) instead of the inline two-input chip.
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("all_time"),
  );

  // ── Pagination state for the History table ─────────────────────
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showPageSizeMenu) return;
    const handler = (e: MouseEvent) => {
      if (
        pageSizeRef.current &&
        !pageSizeRef.current.contains(e.target as Node)
      ) {
        setShowPageSizeMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPageSizeMenu]);

  // Reset to first page whenever a filter changes
  useEffect(() => {
    setHistoryPage(1);
  }, [search, mineralFilter, directionFilter, dateRange]);

  // ── Distinct mineral list (for filter) ──────────────────────────
  const minerals = useMemo(() => {
    const set = new Set<string>();
    for (const tx of allTxs) if (tx.mineralType) set.add(tx.mineralType);
    return Array.from(set);
  }, [allTxs]);

  // ── Filtered + chronologically sorted txs ───────────────────────
  // Sort ASC for running-balance computation, then DISPLAY in DESC.
  const sortedAsc = useMemo(() => {
    const list = [...allTxs];
    list.sort((a, b) => {
      const da = new Date(a.occurredAt || a.createdAt).getTime();
      const db = new Date(b.occurredAt || b.createdAt).getTime();
      return da - db;
    });
    return list;
  }, [allTxs]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    const fromTs = dateRange.start ? dateRange.start.getTime() : null;
    const toTs = dateRange.end
      ? dateRange.end.getTime() + 86400000 - 1
      : null;
    return sortedAsc.filter((tx) => {
      if (mineralFilter && tx.mineralType !== mineralFilter) return false;
      if (directionFilter === "in" && !(tx.qtyIn > 0)) return false;
      if (directionFilter === "out" && !(tx.qtyOut > 0)) return false;
      if (q) {
        const hay = [
          tx.transactionId,
          tx.mineralType,
          tx.referenceDocId,
          tx.projectName,
          tx.notes,
        ]
          .filter(Boolean)
          .map((s) => normalizeSearchText(String(s)))
          .join(" ");
        if (!hay.includes(q)) return false;
      }
      const ts = new Date(tx.occurredAt || tx.createdAt).getTime();
      if (fromTs != null && ts < fromTs) return false;
      if (toTs != null && ts > toTs) return false;
      return true;
    });
  }, [sortedAsc, search, mineralFilter, directionFilter, dateRange]);

  // Display order = DESC (most recent first)
  const displayRows = useMemo(() => [...filtered].reverse(), [filtered]);

  // ── Portfolio summary per mineral ───────────────────────────────
  // For each mineral: cumulative IN, cumulative OUT, net balance,
  // and "% available" = netBalance / cumulative IN (0 if IN is 0).
  const portfolio = useMemo(() => {
    const byMin = new Map<
      string,
      { mineral: string; totalIn: number; totalOut: number; net: number }
    >();
    for (const tx of allTxs) {
      const m = tx.mineralType;
      const cur =
        byMin.get(m) ??
        ({
          mineral: m,
          totalIn: 0,
          totalOut: 0,
          net: 0,
        } as {
          mineral: string;
          totalIn: number;
          totalOut: number;
          net: number;
        });
      cur.totalIn += Number(tx.qtyIn || 0);
      cur.totalOut += Number(tx.qtyOut || 0);
      cur.net = cur.totalIn - cur.totalOut;
      byMin.set(m, cur);
    }
    return Array.from(byMin.values()).sort((a, b) => b.net - a.net);
  }, [allTxs]);

  // ── 5-card workflow dashboard ───────────────────────────────────
  //   The ledger schema today carries (direction, audit-status,
  //   reference-type) but no explicit workflow stage. Each bucket
  //   below is computed from a deterministic rule over those fields.
  //   If the operational model evolves, add a `workflow_stage` enum
  //   column to mineral_ledger_transactions and reduce these rules to
  //   `tx.workflowStage === <bucket>`.
  const dashboard = useMemo(() => {
    let available = 0; // verified IN − verified OUT
    let inboundPending = 0; // under-audit IN
    let outboundPending = 0; // under-audit OUT
    let inTransit = 0; // verified OUT with transport_permit
    let delivered = 0; // verified OUT with sales_declaration
    for (const tx of allTxs) {
      const qi = Number(tx.qtyIn || 0);
      const qo = Number(tx.qtyOut || 0);
      if (tx.status === "verified") {
        available += qi - qo;
        if (qo > 0) {
          if (tx.referenceType === "transport_permit") inTransit += qo;
          else if (tx.referenceType === "sales_declaration") delivered += qo;
        }
      } else if (tx.status === "under_audit") {
        if (qi > 0) inboundPending += qi;
        if (qo > 0) outboundPending += qo;
      }
    }
    return { available, inboundPending, outboundPending, inTransit, delivered };
  }, [allTxs]);

  // ── Pagination derived state for the History table ──────────────
  const historyTotal = displayRows.length;
  const historyIsShowAll = historyPageSize === 0;
  const historyTotalPages = historyIsShowAll
    ? 1
    : Math.max(1, Math.ceil(historyTotal / historyPageSize));
  const historySafePage = Math.min(
    Math.max(1, historyPage),
    historyTotalPages,
  );
  const historyPageRows = historyIsShowAll
    ? displayRows
    : displayRows.slice(
        (historySafePage - 1) * historyPageSize,
        historySafePage * historyPageSize,
      );
  const historyPageNumbers: (number | "...")[] = useMemo(() => {
    const out: (number | "...")[] = [];
    const tp = historyTotalPages;
    const cur = historySafePage;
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
  }, [historyTotalPages, historySafePage]);

  const isLoading = txsQ.isLoading || companiesQ.isLoading;
  const noData = !isLoading && allTxs.length === 0;

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* ── Sticky header (mirrors QuotaFullDetailPage) ─────────── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/85 dark:bg-[#0f111a]/85">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span className="cursor-pointer hover:text-[#4f46e5]" onClick={back}>
            {t("ໜ້າຫຼັກ", "Home", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="cursor-pointer hover:text-[#4f46e5]" onClick={back}>
            {t("ບັນຊີແຮ່ທາດ", "Mineral Ledger", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t("ລາຍລະອຽດ", "Detail", lang)}
          </span>
        </nav>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={back}
            className="size-9 shrink-0 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:bg-[#f8fafc] dark:hover:bg-[#232640] text-[#475569] dark:text-[#cbd5e1] transition-colors"
            aria-label={t("ກັບຄືນ", "Back", lang)}
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-[#1e293b] dark:text-white truncate">
              {companyName}
            </h1>
            <div className="text-xs text-[#64748b] flex items-center gap-2 flex-wrap">
              {companyTin && companyTin !== "—" && (
                <span className="font-mono">TIN: {companyTin}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <PackageIcon className="w-3.5 h-3.5" />{" "}
                {fmt(allTxs.length)} {t("ລາຍການ", "transactions", lang)}
              </span>
            </div>
          </div>
          {/* ── Header action buttons ──
              Inbound — green. Outbound — amber. Both navigate to the
              listing page with prefill query so the shared
              AddTransactionModal opens with companyId + direction
              already set (single modal codepath, no duplication). */}
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setAddDirection("in");
                setShowAddModal(true);
              }}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#bbf7d0] bg-[#dcfce7] hover:bg-[#bbf7d0] text-[#15803d] text-sm font-semibold transition-colors"
              data-testid="btn-record-inbound"
            >
              <PlusIcon className="size-4" />
              {t("ບັນທຶກນຳເຂົ້າ", "Record Inbound", lang)}
            </button>
            <button
              type="button"
              onClick={() => {
                setAddDirection("out");
                setShowAddModal(true);
              }}
              className="h-9 px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#fed7aa] bg-[#fff7ed] hover:bg-[#ffedd5] text-[#c2410c] text-sm font-semibold transition-colors"
              data-testid="btn-request-outbound"
            >
              <MinusIcon className="size-4" />
              {t("ຮ້ອງຂໍສົ່ງອອກ", "Request Outbound", lang)}
            </button>
          </div>
        </div>
      </div>

      <div className="px-6 py-5 w-full space-y-5">
        {isLoading ? (
          <div className="py-16 text-center text-sm text-[#94a3b8]">
            {t("ກຳລັງໂຫຼດ...", "Loading...", lang)}
          </div>
        ) : (
          <>
            {/* ── Dashboard Summary — 5 workflow buckets ──────────
                Each card is computed by a deterministic rule over the
                ledger rows (see `dashboard` useMemo above). Tooltips
                make the rule explicit so operators can audit them. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <DashboardCard
                lo="ມີໃນສະຕັອກ"
                en="Available In Stock"
                value={dashboard.available}
                color="#16a34a"
                bg="#dcfce7"
                Icon={WarehouseIcon}
                rule={t(
                  "Σ qtyIn − Σ qtyOut ສະຖານະ verified — ຍອດທີ່ໃຊ້ໄດ້ປັດຈຸບັນ",
                  "Σ qtyIn − Σ qtyOut on verified rows — current usable balance",
                  lang,
                )}
                lang={lang}
              />
              <DashboardCard
                lo="ກຳລັງມາ"
                en="Inbound Pending"
                value={dashboard.inboundPending}
                color="#2563eb"
                bg="#dbeafe"
                Icon={ArrowDownIcon}
                rule={t(
                  "Σ qtyIn ສະຖານະ under_audit — ຍັງບໍ່ໄດ້ກວດສອບ",
                  "Σ qtyIn on under-audit rows — not yet verified",
                  lang,
                )}
                lang={lang}
              />
              <DashboardCard
                lo="ກຳລັງລໍຖ້າສົ່ງອອກ"
                en="Outbound Pending"
                value={dashboard.outboundPending}
                color="#d97706"
                bg="#fef3c7"
                Icon={ClockIcon}
                rule={t(
                  "Σ qtyOut ສະຖານະ under_audit — ຖືກຈອງ ແຕ່ຍັງບໍ່ກວດສອບ",
                  "Σ qtyOut on under-audit rows — committed but not verified",
                  lang,
                )}
                lang={lang}
              />
              <DashboardCard
                lo="ກຳລັງເດີນທາງ"
                en="In-Transit"
                value={dashboard.inTransit}
                color="#9333ea"
                bg="#f3e8ff"
                Icon={TruckIcon}
                rule={t(
                  "Σ qtyOut ສະຖານະ verified + referenceType=transport_permit",
                  "Σ qtyOut on verified rows with referenceType = transport_permit",
                  lang,
                )}
                lang={lang}
              />
              <DashboardCard
                lo="ສົ່ງມອບແລ້ວ"
                en="Delivered"
                value={dashboard.delivered}
                color="#0d9488"
                bg="#ccfbf1"
                Icon={CheckCircle2Icon}
                rule={t(
                  "Σ qtyOut ສະຖານະ verified + referenceType=sales_declaration",
                  "Σ qtyOut on verified rows with referenceType = sales_declaration",
                  lang,
                )}
                lang={lang}
              />
            </div>

            {/* ── Portfolio Summary (per-mineral breakdown) ────── */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                  <Building2Icon className="size-4 text-[#4f46e5]" />
                </span>
                <h3 className="font-bold text-[#202020] dark:text-white text-base">
                  Portfolio Summary
                </h3>
                <span className="text-xs text-[#94a3b8]">
                  · {fmt(portfolio.length)}{" "}
                  {t("ຊະນິດແຮ່", "mineral types", lang)}
                </span>
              </div>
              {portfolio.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#94a3b8]">
                  {t(
                    "ບໍ່ມີຂໍ້ມູນ Portfolio",
                    "No portfolio data",
                    lang,
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {portfolio.map((p) => (
                    <PortfolioCard
                      key={p.mineral}
                      mineral={p.mineral}
                      totalIn={p.totalIn}
                      totalOut={p.totalOut}
                      net={p.net}
                      lang={lang}
                    />
                  ))}
                </div>
              )}
              {/* Ledger-primacy footnote — Stock is derived; the
                  audit-of-record lives in Transaction History. */}
              <div className="mt-4 pt-3 border-t border-[#f1f5f9] dark:border-[#1e2235] flex items-start gap-2 text-[11px] text-[#64748b]">
                <InfoIcon className="size-3.5 mt-0.5 text-[#94a3b8] shrink-0" />
                <span>
                  {t(
                    "ຄຳນວນຈາກປະຫວັດການເຄື່ອນໄຫວ (Ledger) ໂດຍກົງ — ປະຕິບັດການກວດສອບໄດ້ໃນຕາຕະລາງດ້ານລຸ່ມ.",
                    "Computed directly from the immutable ledger — audit each entry in the table below.",
                    lang,
                  )}
                </span>
              </div>
            </div>

            {/* ── Transaction History — immutable audit trail ────
                NOTE: do NOT apply overflow-hidden here. The toolbar
                hosts a DateRangeFilter popover that expands beyond
                the card's bottom edge — clipping it would cut off
                the calendar grid. The table itself gets its own
                overflow-x-auto wrapper below. */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl">
              <div className="px-5 pt-4 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center">
                    <PackageIcon className="size-4 text-[#4f46e5]" />
                  </span>
                  <h3 className="font-bold text-[#202020] dark:text-white text-base">
                    {t(
                      "ປະຫວັດການເຄື່ອນໄຫວ",
                      "Transactions History",
                      lang,
                    )}
                  </h3>
                  <span className="text-xs text-[#94a3b8]">
                    · {fmt(displayRows.length)} / {fmt(allTxs.length)}
                  </span>
                </div>
              </div>

              {/* Toolbar */}
              <div className="px-5 py-3 flex items-center gap-3 flex-wrap border-b border-[#f1f5f9] dark:border-[#1e2235]">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t(
                      "ຄົ້ນຫາ ລະຫັດ, ເອກະສານອ້າງອີງ...",
                      "Search id, reference...",
                      lang,
                    )}
                    className="w-full h-9 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f1117] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                  />
                </div>
                {/* Filter labels reduced to the bare noun (ແຮ່ທາດທັງໝົດ,
                    ທຸລະກຳທັງໝົດ) instead of the prefixed form
                    (ປະເພດແຮ່ທາດ: ທັງໝົດ). The "ປະເພດ:" prefix added
                    visual clutter without adding meaning — the column
                    header beside the dropdown already says ປະເພດແຮ່,
                    so the dropdown can speak in plain noun form. */}
                <div className="w-[180px]">
                  <SearchableDropdown
                    value={mineralFilter}
                    onChange={setMineralFilter}
                    options={[
                      {
                        value: "",
                        label: t("ແຮ່ທາດທັງໝົດ", "All Minerals", lang),
                      },
                      ...minerals.map((m) => ({ value: m, label: m })),
                    ]}
                    placeholder={t("ແຮ່ທາດທັງໝົດ", "All Minerals", lang)}
                  />
                </div>
                <div className="w-[180px]">
                  <SearchableDropdown
                    value={directionFilter}
                    onChange={setDirectionFilter}
                    options={[
                      {
                        value: "",
                        label: t("ທຸລະກຳທັງໝົດ", "All Transactions", lang),
                      },
                      { value: "in", label: "IN (+)" },
                      { value: "out", label: "OUT (−)" },
                    ]}
                    placeholder={t("ທຸລະກຳທັງໝົດ", "All Transactions", lang)}
                  />
                </div>
                <DateRangeFilter
                  value={dateRange}
                  onChange={setDateRange}
                  lo={lang === "lo"}
                  size="md"
                  idleLabel={{ lo: "ວັນທີ", en: "Date" }}
                  data-testid="ledger-detail-date-range"
                />
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table
                  className="w-full text-sm"
                  data-summary-ignore="true"
                >
                  <thead className="bg-[#f8fafc] dark:bg-[#0f1120] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <tr>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[56px]">
                        {t("ລຳດັບ", "#", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                        {t("ລະຫັດທຸລະກຳ", "Transaction ID", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                        {t("ຊະນິດແຮ່", "Mineral", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[120px]">
                        {t("ສະຖານທີ່", "Location", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                        {t(
                          "ລາຍລະອຽດທຸລະກຳ",
                          "Transaction Description",
                          lang,
                        )}
                      </th>
                      <th className="py-2.5 px-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[110px]">
                        {t("ເຂົ້າ (IN)", "Qty In", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[110px]">
                        {t("ອອກ (OUT)", "Qty Out", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[160px]">
                        {t("ເອກະສານອ້າງອີງ", "Reference", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-center text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[110px]">
                        {t("ສະຖານະ", "Status", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[140px]">
                        {t("ອັບເດດລ່າສຸດ", "Last updated", lang)}
                      </th>
                      <th className="py-2.5 px-3 text-center text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] w-[80px]">
                        {t("ຈັດການ", "Action", lang)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {noData ? (
                      <tr>
                        <td
                          colSpan={11}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {t("ບໍ່ມີລາຍການ", "No transactions", lang)}
                        </td>
                      </tr>
                    ) : displayRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={11}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {t(
                            "ບໍ່ພົບຜົນການຄົ້ນຫາ",
                            "No results",
                            lang,
                          )}
                        </td>
                      </tr>
                    ) : (
                      historyPageRows.map((tx, idx) => {
                        const seq = historyIsShowAll
                          ? idx + 1
                          : (historySafePage - 1) * historyPageSize + idx + 1;
                        return (
                        <tr
                          key={tx.transactionId}
                          className="border-b border-[#f1f5f9] dark:border-[#1e2235]"
                        >
                          <td className="py-2.5 px-3 text-xs text-[#64748b] dark:text-[#94a3b8] font-mono">
                            {seq}
                          </td>
                          <td className="py-2.5 px-3">
                            {/* Short display ID — first 6 chars of the
                                immutable UUID with a direction prefix.
                                Format: IN-<6 hex> for inbound rows,
                                OUT-<6 hex> for outbound. The full UUID
                                is still the underlying identifier (used
                                for API calls, clipboard copy via the
                                View action, and React key); only the
                                display is shortened. */}
                            {(() => {
                              const isIn = tx.qtyIn > 0;
                              const isOut = tx.qtyOut > 0;
                              const prefix = isIn ? "IN" : isOut ? "OUT" : "TX";
                              const prefixColor = isIn
                                ? "#16a34a"
                                : isOut
                                  ? "#dc2626"
                                  : "#64748b";
                              const short = tx.transactionId
                                .replace(/-/g, "")
                                .slice(0, 6)
                                .toUpperCase();
                              return (
                                <span
                                  className="font-mono text-xs tracking-tight"
                                  title={tx.transactionId}
                                >
                                  <span
                                    className="font-semibold"
                                    style={{ color: prefixColor }}
                                  >
                                    {prefix}-
                                  </span>
                                  <span className="text-[#475569] dark:text-[#cbd5e1]">
                                    {short}
                                  </span>
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#eef2ff] dark:bg-[#1e1b4b]/40 text-[#4338ca] dark:text-[#a5b4fc] text-sm font-medium">
                              {tx.mineralType}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {/* Location chip — pending schema column.
                                Stockyard attribution requires a new
                                stockyard_id column on
                                mineral_ledger_transactions (see
                                follow-up). Until then, render a neutral
                                "—" placeholder in the same chip frame
                                so the column shape is committed and
                                operators see where the data will land. */}
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#f1f5f9] dark:bg-[#1e2235] text-[#475569] dark:text-[#94a3b8] text-sm font-medium">
                              —
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#475569] dark:text-[#cbd5e1] text-xs">
                            {transactionDescription(tx, lang)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs">
                            {tx.qtyIn > 0 ? (
                              <span className="text-[#16a34a] font-semibold">
                                +{fmt(tx.qtyIn)}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs">
                            {tx.qtyOut > 0 ? (
                              <span className="text-[#dc2626] font-semibold">
                                −{fmt(tx.qtyOut)}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            <ReferenceCell
                              type={tx.referenceType}
                              docId={tx.referenceDocId}
                              lang={lang}
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <StatusBadge status={tx.status} lang={lang} />
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#64748b]">
                            {formatDate(tx.occurredAt || tx.createdAt)}
                          </td>
                          <td className="py-2.5 px-3">
                            <RowActions
                              tx={tx}
                              lang={lang}
                              openKebabId={openKebabId}
                              setOpenKebabId={setOpenKebabId}
                              kebabRef={kebabRef}
                              toast={toast}
                              isCompany={isCompany}
                              onAdjustClick={handleAdjustClick}
                              onEditClick={handleEditClick}
                              onDeleteClick={handleDeleteClick}
                            />
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* ── Pagination footer (matches /mineral-ledger) ── */}
              {historyTotal > 0 && (
                <div className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div ref={pageSizeRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setShowPageSizeMenu((v) => !v)}
                        className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                      >
                        <span>
                          {historyIsShowAll
                            ? t("ທັງໝົດ", "All", lang)
                            : `${historyPageSize} ${t("ລາຍການ", "rows", lang)}`}
                        </span>
                        <ChevronDownIcon className="size-3.5 text-[#94a3b8]" />
                      </button>
                      {showPageSizeMenu && (
                        <div className="absolute bottom-full mb-1 left-0 z-20 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg py-1 min-w-[112px]">
                          {[10, 30, 50, 0].map((opt) => (
                            <button
                              key={opt}
                              onClick={() => {
                                setHistoryPageSize(opt);
                                setHistoryPage(1);
                                setShowPageSizeMenu(false);
                              }}
                              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e] ${
                                historyPageSize === opt
                                  ? "text-[#4f46e5] font-semibold"
                                  : "text-[#475569]"
                              }`}
                            >
                              {opt === 0
                                ? t("ທັງໝົດ", "All", lang)
                                : `${opt} ${t("ລາຍການ", "rows", lang)}`}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                      {t("ສະແດງ", "Showing", lang)}{" "}
                      {historyIsShowAll
                        ? 1
                        : (historySafePage - 1) * historyPageSize + 1}{" "}
                      -{" "}
                      {historyIsShowAll
                        ? historyTotal
                        : Math.min(
                            historySafePage * historyPageSize,
                            historyTotal,
                          )}{" "}
                      {t("ຈາກ", "of", lang)} {formatNumber(historyTotal)}
                    </span>
                  </div>
                  {/* Pagination cluster — always rendered on the right
                      so the footer reads symmetrically. Prev/next are
                      disabled when there's nothing to navigate to. The
                      page-number buttons hide only in the show-all
                      case (since "Page 1 of 1" is meaningless there). */}
                  {!historyIsShowAll && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryPage((p) => Math.max(1, p - 1))
                        }
                        disabled={historySafePage === 1}
                        className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                      >
                        <ChevronLeftIcon className="size-4" />
                      </button>
                      {historyPageNumbers.map((n, i) =>
                        n === "..." ? (
                          <span
                            key={`e-${i}`}
                            className="size-8 flex items-center justify-center text-xs text-[#94a3b8]"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={`p-${n}`}
                            onClick={() => setHistoryPage(n as number)}
                            className={`size-8 rounded-lg text-xs font-semibold transition-colors ${
                              n === historySafePage
                                ? "bg-[#4f46e5] text-white"
                                : "border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40"
                            }`}
                          >
                            {n}
                          </button>
                        ),
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryPage((p) =>
                            Math.min(historyTotalPages, p + 1),
                          )
                        }
                        disabled={historySafePage === historyTotalPages}
                        className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                      >
                        <ChevronRightIcon className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── AddTransactionModal ──
          Opens inline when the user clicks Record Inbound /
          Request Outbound. After saving, we invalidate the local
          mineral-ledger query so the table refreshes without a full
          reload — and crucially the URL stays at
          /mineral-ledger/company?companyId=X. The summary KPIs on
          /mineral-ledger are also invalidated so they stay in sync
          when the user navigates back. */}
      {showAddModal && (
        <AddTransactionModal
          lang={lang}
          companies={companiesQ.data ?? []}
          projects={projectsQ.data ?? []}
          minerals={mineralsQ.data ?? []}
          stockyards={stockyardsQ.data ?? []}
          initialCompanyId={
            companyIdParam || (company?.id ? String(company.id) : "")
          }
          initialDirection={addDirection}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            qc.invalidateQueries({
              queryKey: ["mineralLedgerByCompany"],
            });
            qc.invalidateQueries({ queryKey: ["mineralLedgerTxs"] });
            qc.invalidateQueries({ queryKey: ["mineralLedgerSummary"] });
            setShowAddModal(false);
          }}
        />
      )}

      {/* ── Inline edit modal ──
          Small focused form that hits PUT /api/mineral-ledger/:id.
          Only exposes the fields a correction needs to touch:
          mineral type, qty (IN or OUT, mutually exclusive),
          reference doc id, and notes. The direction (in/out) is
          derived from which of qtyIn / qtyOut the user typed into,
          matching the backend's one-direction-only rule. */}
      {editingTx && (
        <EditTransactionModal
          tx={editingTx}
          minerals={mineralsQ.data ?? []}
          isSaving={editMutation.isPending}
          onCancel={() => setEditingTx(null)}
          onSave={(patch) =>
            editMutation.mutate({
              id: editingTx.transactionId,
              ...patch,
            })
          }
          lang={lang}
        />
      )}

      {/* ── Inline adjust modal (company correction path) ──
          Append-only correction that hits POST /api/mineral-ledger/:id/adjust.
          The backend voids the original row and appends a superseding
          `under_audit` entry, keeping the ledger immutable. mineral / company
          are inherited server-side from the original, so we only collect the
          corrected qty, reference, and a required reason. */}
      {adjustingTx && (
        <AdjustTransactionModal
          tx={adjustingTx}
          isSaving={adjustMutation.isPending}
          onCancel={() => setAdjustingTx(null)}
          onSubmit={(body) =>
            adjustMutation.mutate({
              id: adjustingTx.transactionId,
              ...body,
            })
          }
          lang={lang}
        />
      )}
    </div>
  );
}

/**
 * EditTransactionModal — slim inline form for editing a ledger row.
 * Direction (in/out) is exclusive: the cell that's non-zero on the
 * existing tx wins, but the user can swap by zeroing one side and
 * typing the other. Server enforces the rule too.
 */
function EditTransactionModal({
  tx,
  minerals,
  isSaving,
  onCancel,
  onSave,
  lang,
}: {
  tx: LedgerTx;
  minerals: any[];
  isSaving: boolean;
  onCancel: () => void;
  onSave: (patch: {
    mineralType?: string;
    unit?: string;
    qtyIn?: number;
    qtyOut?: number;
    referenceType?: string;
    referenceDocId?: string;
    referenceUrl?: string;
    notes?: string;
    occurredAt?: string;
  }) => void;
  lang: Lang;
}) {
  const [mineralType, setMineralType] = useState(tx.mineralType || "");
  const [unit, setUnit] = useState(tx.unit || "ໂຕນ");
  const [qtyIn, setQtyIn] = useState(String(tx.qtyIn ?? 0));
  const [qtyOut, setQtyOut] = useState(String(tx.qtyOut ?? 0));
  const [referenceType, setReferenceType] = useState(tx.referenceType || "");
  const [referenceDocId, setReferenceDocId] = useState(tx.referenceDocId || "");
  const [notes, setNotes] = useState(tx.notes || "");
  const numIn = Number(qtyIn) || 0;
  const numOut = Number(qtyOut) || 0;
  const valid =
    !!mineralType &&
    !!referenceType &&
    !!referenceDocId &&
    ((numIn > 0 && numOut === 0) || (numOut > 0 && numIn === 0));

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1">
          {t("ແກ້ໄຂລາຍການ", "Edit Transaction", lang)}
        </h3>
        <p className="text-xs text-[#64748b] mb-4 font-mono">
          {tx.transactionId}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#475569]">
              {t("ຊະນິດແຮ່", "Mineral", lang)} *
            </label>
            <select
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={mineralType}
              onChange={(e) => setMineralType(e.target.value)}
            >
              <option value="">—</option>
              {(minerals || []).map((m: any) => {
                const name = m?.nameLao || m?.name || m;
                return (
                  <option key={name} value={name}>
                    {name}
                  </option>
                );
              })}
              {/* Keep original value selectable even if it's not in
                  the master list (legacy entries). */}
              {mineralType &&
                !(minerals || []).some(
                  (m: any) => (m?.nameLao || m?.name || m) === mineralType,
                ) && <option value={mineralType}>{mineralType}</option>}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-[#475569]">
              {t("ນຳເຂົ້າ (IN)", "Qty In", lang)}
            </label>
            <input
              type="number"
              min="0"
              step="0.001"
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={qtyIn}
              onChange={(e) => {
                setQtyIn(e.target.value);
                if (Number(e.target.value) > 0) setQtyOut("0");
              }}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#475569]">
              {t("ສົ່ງອອກ (OUT)", "Qty Out", lang)}
            </label>
            <input
              type="number"
              min="0"
              step="0.001"
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={qtyOut}
              onChange={(e) => {
                setQtyOut(e.target.value);
                if (Number(e.target.value) > 0) setQtyIn("0");
              }}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#475569]">
              {t("ໜ່ວຍ", "Unit", lang)}
            </label>
            <input
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#475569]">
              {t("ປະເພດເອກະສານ", "Reference Type", lang)} *
            </label>
            <select
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={referenceType}
              onChange={(e) => setReferenceType(e.target.value)}
            >
              {[
                "wim_ticket",
                "transport_permit",
                "production_report",
                "sales_declaration",
                "manual_adjustment",
              ].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#475569]">
              {t("ເລກທີເອກະສານ", "Reference Doc ID", lang)} *
            </label>
            <input
              className="w-full mt-1 h-9 px-2 rounded-lg border border-[#e2e8f0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={referenceDocId}
              onChange={(e) => setReferenceDocId(e.target.value)}
            />
          </div>
          <div className="col-span-2">
            <label className="text-xs font-medium text-[#475569]">
              {t("ໝາຍເຫດ", "Notes", lang)}
            </label>
            <textarea
              className="w-full mt-1 min-h-[80px] px-2 py-1.5 rounded-lg border border-[#e2e8f0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="h-9 px-4 rounded-lg border border-[#e2e8f0] text-sm text-[#475569] hover:bg-[#f8fafc] disabled:opacity-50"
          >
            {t("ຍົກເລີກ", "Cancel", lang)}
          </button>
          <button
            type="button"
            disabled={isSaving || !valid}
            onClick={() =>
              onSave({
                mineralType,
                unit,
                qtyIn: numIn,
                qtyOut: numOut,
                referenceType,
                referenceDocId,
                notes,
              })
            }
            className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold disabled:opacity-50"
          >
            {t("ບັນທຶກ", "Save", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────

/* ── Per-row Action cluster ─────────────────────────────────────────
   Single kebab → RowActionsMenu dropdown. The action set is
   audience-branched:

   • Company view (isCompany) → a single "Adjust" item. The ledger is
     append-only and PUT/DELETE are super_admin-only (always 403 for
     company users), so the correct correction path is an Adjustment
     that voids the original row and appends a superseding entry via
     POST /api/mineral-ledger/:id/adjust.

   • Internal / gov deep-links (?companyId=/?tin=) → the legacy in-place
     Edit/Delete, wired to PUT/DELETE /api/mineral-ledger/:id (usable by
     super_admin; RowActionsMenu already gates Delete behind isAdmin).

   The legacy openKebabId / kebabRef plumbing is kept in the parent
   signature for backwards-compat but is unused here. */
function RowActions({
  tx,
  lang,
  openKebabId,
  setOpenKebabId,
  kebabRef,
  toast,
  isCompany,
  onAdjustClick,
  onEditClick,
  onDeleteClick,
}: {
  tx: LedgerTx;
  lang: Lang;
  openKebabId: string | null;
  setOpenKebabId: (id: string | null) => void;
  kebabRef: React.RefObject<HTMLDivElement | null>;
  toast: (args: { title: string; description?: string }) => void;
  isCompany: boolean;
  onAdjustClick: (tx: LedgerTx) => void;
  onEditClick: (tx: LedgerTx) => void;
  onDeleteClick: (tx: LedgerTx) => void;
}) {
  void openKebabId;
  void setOpenKebabId;
  void kebabRef;
  void toast;

  if (isCompany) {
    return (
      <div className="flex items-center justify-center">
        <RowActionsMenu
          extraItems={[
            {
              label: t("ປັບປຸງ (Adjust)", "Adjust", lang),
              tone: "warning",
              icon: <GitBranchIcon className="w-3.5 h-3.5" />,
              testId: "btn-adjust",
              onClick: () => onAdjustClick(tx),
            },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center">
      <RowActionsMenu
        onEdit={() => onEditClick(tx)}
        onDelete={() => onDeleteClick(tx)}
      />
    </div>
  );
}

/**
 * AdjustTransactionModal — company-facing append-only correction.
 * Posts to POST /api/mineral-ledger/:id/adjust, which VOIDS the original
 * row and appends a new `under_audit` entry that supersedes it (the
 * original stays visible in the audit trail with an
 * `original_transaction_id` back-reference). This is the correct path
 * for company users since the ledger is append-only and PUT/DELETE are
 * super_admin-only.
 *
 * Backend body (see mts-api-v3/src/routes/mineral-ledger.ts POST /:id/adjust):
 *   { qtyIn?, qtyOut?, referenceType, referenceDocId, referenceUrl?, reason }
 * where reason + referenceType + referenceDocId are REQUIRED (400 otherwise)
 * and company / project / mineral / unit are inherited from the original
 * row server-side — so this form never sends them.
 */
function AdjustTransactionModal({
  tx,
  isSaving,
  onCancel,
  onSubmit,
  lang,
}: {
  tx: LedgerTx;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (body: {
    qtyIn: number;
    qtyOut: number;
    referenceType: string;
    referenceDocId: string;
    reason: string;
  }) => void;
  lang: Lang;
}) {
  // Prefill the qty with the original so a typo fix is a one-field edit;
  // direction is mutually exclusive (typing one side zeroes the other),
  // matching the ledger's one-direction-per-row model.
  const [qtyIn, setQtyIn] = useState(String(tx.qtyIn ?? 0));
  const [qtyOut, setQtyOut] = useState(String(tx.qtyOut ?? 0));
  const [referenceType, setReferenceType] = useState(
    tx.referenceType || "manual_adjustment",
  );
  const [referenceDocId, setReferenceDocId] = useState(tx.referenceDocId || "");
  const [reason, setReason] = useState("");
  const numIn = Number(qtyIn) || 0;
  const numOut = Number(qtyOut) || 0;
  // reason + referenceType + referenceDocId are backend-required; a row
  // can't be both IN and OUT. (Both-zero is allowed — a full reversal.)
  const valid =
    !!reason.trim() &&
    !!referenceType &&
    !!referenceDocId.trim() &&
    !(numIn > 0 && numOut > 0);

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onCancel();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t("ປັບປຸງລາຍການ (Adjustment)", "Adjust Transaction", lang)}
          </DialogTitle>
          <DialogDescription>
            {t(
              "ບັນທຶກລາຍການແກ້ໄຂໃໝ່ທີ່ທົດແທນລາຍການເດີມ — ລາຍການເດີມຈະຖືກໝາຍເປັນ void ແຕ່ຍັງເຫັນຢູ່ໃນປະຫວັດ.",
              "Records a new correcting entry that supersedes the original. The original is voided but stays in the audit trail.",
              lang,
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="text-xs font-mono text-[#64748b] dark:text-[#94a3b8] -mt-1 break-all">
          {tx.mineralType} · {tx.transactionId}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>{t("ນຳເຂົ້າ (IN)", "Qty In", lang)}</Label>
            <Input
              type="number"
              min="0"
              step="0.001"
              className="mt-1 text-right tabular-nums"
              value={qtyIn}
              onChange={(e) => {
                setQtyIn(e.target.value);
                if (Number(e.target.value) > 0) setQtyOut("0");
              }}
              data-testid="adjust-qty-in"
            />
          </div>
          <div>
            <Label>{t("ສົ່ງອອກ (OUT)", "Qty Out", lang)}</Label>
            <Input
              type="number"
              min="0"
              step="0.001"
              className="mt-1 text-right tabular-nums"
              value={qtyOut}
              onChange={(e) => {
                setQtyOut(e.target.value);
                if (Number(e.target.value) > 0) setQtyIn("0");
              }}
              data-testid="adjust-qty-out"
            />
          </div>
          <div>
            <Label>{t("ປະເພດເອກະສານ", "Reference Type", lang)} *</Label>
            <select
              className="w-full mt-1 h-9 px-2 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              value={referenceType}
              onChange={(e) => setReferenceType(e.target.value)}
            >
              {[
                "manual_adjustment",
                "wim_ticket",
                "transport_permit",
                "production_report",
                "sales_declaration",
              ].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>{t("ເລກທີເອກະສານ", "Reference Doc ID", lang)} *</Label>
            <Input
              className="mt-1"
              value={referenceDocId}
              onChange={(e) => setReferenceDocId(e.target.value)}
              data-testid="adjust-ref-doc"
            />
          </div>
          <div className="col-span-2">
            <Label>{t("ເຫດຜົນການປັບປຸງ", "Adjustment Reason", lang)} *</Label>
            <Textarea
              className="mt-1"
              placeholder={t(
                "ອະທິບາຍວ່າເປັນຫຍັງຈຶ່ງຕ້ອງແກ້ໄຂ...",
                "Explain why this correction is needed...",
                lang,
              )}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              data-testid="adjust-reason"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {t("ຍົກເລີກ", "Cancel", lang)}
          </Button>
          <Button
            disabled={isSaving || !valid}
            onClick={() =>
              onSubmit({
                qtyIn: numIn,
                qtyOut: numOut,
                referenceType,
                referenceDocId: referenceDocId.trim(),
                reason: reason.trim(),
              })
            }
            data-testid="btn-submit-adjust"
          >
            {isSaving
              ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
              : t("ບັນທຶກການປັບປຸງ", "Submit Adjustment", lang)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DashboardCard({
  lo,
  en,
  value,
  color,
  bg,
  Icon,
  rule,
  lang,
}: {
  lo: string;
  en: string;
  value: number;
  color: string;
  bg: string;
  Icon: (props: { className?: string; style?: any }) => any;
  rule: string;
  lang: Lang;
}) {
  // Matches the KPI card design used on /concession-project — color-
  // tinted background (color + "14" alpha) with a soft border
  // (color + "40"), label top-left, icon badge top-right, big bold
  // value with unit caption inline beside it on the same baseline.
  // The `bg` prop is kept in the signature for backwards-compat but
  // unused — the background now derives from `color` so the five
  // cards share one consistent visual treatment.
  void bg;
  return (
    <div
      className="rounded-xl border p-4 select-none"
      style={{
        backgroundColor: color + "14",
        borderColor: color + "40",
      }}
      title={rule}
    >
      {/* Header row — label top-left, icon top-right */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <p
          className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] leading-tight"
        >
          {t(lo, en, lang)}
        </p>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: color + "26" }}
        >
          <Icon className="size-4" style={{ color }} />
        </div>
      </div>
      {/* Value + unit on the same baseline */}
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span
          className="text-2xl font-extrabold leading-none tabular-nums"
          style={{ color }}
        >
          {fmt(value)}
        </span>
        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-none">
          ໂຕນ
        </span>
      </div>
    </div>
  );
}

function PortfolioCard({
  mineral,
  totalIn,
  totalOut,
  net,
  lang,
}: {
  mineral: string;
  totalIn: number;
  totalOut: number;
  net: number;
  lang: Lang;
}) {
  // Available = remaining balance / cumulative IN. If never received any
  // IN (only adjustments out), fall back to 0%.
  const pct = totalIn > 0 ? Math.max(0, Math.min(100, (net / totalIn) * 100)) : 0;
  const pctColor =
    pct > 60
      ? "#16a34a"
      : pct > 30
        ? "#d97706"
        : "#dc2626";

  return (
    <div className="bg-white dark:bg-[#0f1120] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 flex flex-col gap-3 hover:border-[#c7d2fe] dark:hover:border-[#4f46e5]/40 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-9 rounded-lg bg-[#eef2ff] dark:bg-[#1e1b4b]/40 flex items-center justify-center shrink-0">
            <PackageIcon className="size-4 text-[#4f46e5]" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-[#1e293b] dark:text-white truncate">
              {mineral}
            </p>
            <p className="text-[11px] text-[#94a3b8]">
              {t("ມີໃນສະຕັອກ", "Available", lang)}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p
            className="text-lg font-bold leading-none"
            style={{ color: net >= 0 ? "#16a34a" : "#dc2626" }}
          >
            {net >= 0 ? "+" : ""}
            {fmt(net)}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">ໂຕນ</p>
        </div>
      </div>
      {/* Utilization bar */}
      <div>
        <div className="h-1.5 rounded-full bg-[#f1f5f9] dark:bg-[#2d3348] overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, backgroundColor: pctColor }}
          />
        </div>
        <div className="flex items-center justify-between mt-1.5 text-[10px] text-[#64748b]">
          <span className="inline-flex items-center gap-1">
            <ArrowUpIcon className="size-2.5 text-[#16a34a]" />
            IN {fmt(totalIn)}
          </span>
          <span className="font-semibold" style={{ color: pctColor }}>
            {pct.toFixed(0)}% Available
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDownIcon className="size-2.5 text-[#dc2626]" />
            OUT {fmt(totalOut)}
          </span>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status, lang }: { status: LedgerStatus; lang: Lang }) {
  const cfg: Record<
    LedgerStatus,
    { bg: string; fg: string; label: string }
  > = {
    verified: {
      bg: "#dcfce7",
      fg: "#15803d",
      label: t("ກວດສອບແລ້ວ", "Verified", lang),
    },
    under_audit: {
      bg: "#fef3c7",
      fg: "#a16207",
      label: t("ກຳລັງກວດສອບ", "Pending", lang),
    },
    flagged: {
      bg: "#fee2e2",
      fg: "#b91c1c",
      label: "Flagged",
    },
    void: {
      bg: "#e2e8f0",
      fg: "#475569",
      label: "Void",
    },
  };
  const c = cfg[status] || cfg.verified;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      {c.label}
    </span>
  );
}

function ReferenceCell({
  type,
  docId,
  lang: _lang,
}: {
  type: string;
  docId: string;
  lang: Lang;
}) {
  if (!docId) return <span className="text-[#cbd5e1]">—</span>;
  const icon = (() => {
    switch (type) {
      case "wim_ticket":
        return "🧾";
      case "transport_permit":
        return "🚛";
      case "production_report":
        return "📑";
      case "sales_declaration":
        return "🪙";
      case "manual_adjustment":
        return "✏️";
      default:
        return "📄";
    }
  })();
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#eef2ff] text-[#4f46e5] font-mono text-[11px]">
      <span>{icon}</span>
      {docId}
    </span>
  );
}

function transactionDescription(tx: LedgerTx, lang: Lang): string {
  const refMap: Record<string, { lo: string; en: string }> = {
    wim_ticket: { lo: "ລາຍລະອຽດການຊັ່ງ", en: "WIM weigh-in" },
    transport_permit: { lo: "ການຂົນສົ່ງ / Permit", en: "Transport / Permit" },
    production_report: { lo: "ການຜະລິດ / Report", en: "Production Report" },
    sales_declaration: { lo: "ການແຈ້ງຂາຍ", en: "Sales Declaration" },
    manual_adjustment: {
      lo: "ການປັບປຸງດ້ວຍຕົນເອງ",
      en: "Manual Adjustment",
    },
  };
  const ref = refMap[tx.referenceType] || {
    lo: "ລາຍລະອຽດທຸລະກຳ",
    en: "Transaction",
  };
  if (tx.notes && tx.notes.length > 0) return tx.notes;
  return lang === "lo" ? ref.lo : ref.en;
}

function formatDate(s: string): string {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-GB");
}
