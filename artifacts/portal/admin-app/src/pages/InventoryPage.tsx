import React, { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PackageIcon,
  TruckIcon,
  SendIcon,
  MapPinIcon,
  PlusIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  RefreshCwIcon,
  AlertCircleIcon,
  XIcon,
  FileTextIcon,
  LayersIcon,
  WarehouseIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { useToast } from "@admin/hooks/use-toast";
import { useTabParam } from "@admin/hooks/useTabParam";
import { Button } from "@admin/components/ui/button";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { MINERAL_TYPE_OPTIONS } from "@admin/lib/resourceFormula";
import { useWorkflowStatusMap } from "@admin/lib/workflowStatusMap";
import {
  MTSTableFooter,
  usePagedSlice,
} from "@admin/components/MTSTableFooter";

/**
 * InventoryPage (portal copy) — company-side view of the mineral inventory
 * module. Identical layout to the admin version but:
 *   - No company filter; the API scopes the ledger to the logged-in
 *     company server-side via resolveCompanyForUser, and any companyId
 *     passed by a non-gov caller is ignored.
 *   - Workflow status chip uses the "portal" audience so all pre-approval
 *     stages collapse into "ກຳລັງດຳເນີນການ / In Progress".
 */

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 3 });

const TAB_SLUGS = ["dashboard", "ledger", "locations"] as const;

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

interface ByLocationRow {
  stockpile_id: number | null;
  stockpile_name: string;
  location: string | null;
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
  const [tab, setTab] = useTabParam(TAB_SLUGS);

  // Portal: company is locked server-side. We only expose mineral + type
  // filters; the API ignores any companyId we'd pass.
  const [mineralFilter, setMineralFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"" | "IN" | "OUT">("");
  const [addOpen, setAddOpen] = useState(false);

  // Keep an empty companies list so the AddMovementModal still renders
  // without changes; it's effectively a no-op on portal (the API decides
  // the company from the session).
  const companies: any[] = [];
  const companyFilter = "";

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (mineralFilter) p.set("mineralType", mineralFilter);
    if (typeFilter) p.set("type", typeFilter);
    p.set("pageSize", "500");
    return p.toString();
  }, [mineralFilter, typeFilter]);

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

  // ── Per-location breakdown ──
  const { data: byLocationResp } = useQuery<{ data: ByLocationRow[] }>({
    queryKey: ["/api/inventory/by-location", companyFilter],
    queryFn: async () => {
      const url = companyFilter
        ? `/api/inventory/by-location?companyId=${encodeURIComponent(companyFilter)}`
        : "/api/inventory/by-location";
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
  });
  const byLocation: ByLocationRow[] = byLocationResp?.data ?? [];

  // ── Pagination slices (MTS standard footer per table) ──
  const byMineralPage = usePagedSlice(byMineral, 10);
  const ledgerPage = usePagedSlice(ledger, 10);
  const locationPage = usePagedSlice(byLocation, 10);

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

  // ── Tabs ──
  const tabs: {
    key: (typeof TAB_SLUGS)[number];
    label: { lo: string; en: string };
    icon: any;
  }[] = [
    { key: "dashboard", label: { lo: "ສະຫຼຸບ", en: "Dashboard" }, icon: LayersIcon },
    { key: "ledger", label: { lo: "ບັນຊີຄັງ", en: "Ledger" }, icon: FileTextIcon },
    {
      key: "locations",
      label: { lo: "ແຍກຕາມລານພັກ", en: "Locations" },
      icon: WarehouseIcon,
    },
  ];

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

  // Status chip — uses the shared workflow status map. Portal audience
  // collapses Draft / Submitted / Manager Review / Director Approval into
  // a single "In Progress" pill so company users don't see (or lobby) the
  // intermediate gates.
  const { display: displayStatus } = useWorkflowStatusMap("portal", lang);
  const statusChip = (s: string) => {
    const { label, color } = displayStatus(s);
    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium"
        style={{
          backgroundColor: `${color}22`,
          color,
          border: `1px solid ${color}44`,
        }}
      >
        {label}
      </span>
    );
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
              className="h-9 gap-2 rounded-xl border-[#e2e8f0] text-[#475569] text-xs"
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
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-1 self-start flex-wrap">
          {tabs.map((tb) => {
            const Icon = tb.icon;
            return (
              <button
                key={tb.key}
                onClick={() => setTab(tb.key)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === tb.key ? "bg-[#4f46e5] text-white shadow-sm" : "text-[#64748b] hover:text-[#1e293b] hover:bg-[#f8fafc]"}`}
                data-testid={`inventory-tab-${tb.key}`}
              >
                <Icon className="size-4" />
                {t(tb.label.lo, tb.label.en, lang)}
              </button>
            );
          })}
        </div>
        {/* Filter row — company is fixed by the session, so we only expose
            mineral + type. Server-side scoping pins the ledger to the
            logged-in company. */}
        <div className="flex flex-wrap items-center gap-2 -mt-1">
          <span className="text-[11px] text-[#94a3b8]">
            {t("ກອງ:", "Filter:", lang)}
          </span>
          <div className="min-w-[180px]">
            <SearchableDropdown
              value={mineralFilter}
              onChange={(v) => setMineralFilter(v)}
              placeholder={t("ທຸກແຮ່ທາດ", "All minerals", lang)}
              options={[
                { value: "", label: t("ທຸກແຮ່ທາດ", "All minerals", lang) },
                ...MINERAL_TYPE_OPTIONS.map((m) => ({
                  value: m.label,
                  label: m.label,
                })),
              ]}
              data-testid="select-inventory-mineral"
            />
          </div>
          <div className="min-w-[140px]">
            <SearchableDropdown
              value={typeFilter}
              onChange={(v) => setTypeFilter(v as "" | "IN" | "OUT")}
              searchable={false}
              options={[
                { value: "", label: t("ທຸກປະເພດ", "All types", lang) },
                { value: "IN", label: t("ນຳເຂົ້າ (IN)", "Inbound (IN)", lang) },
                { value: "OUT", label: t("ນຳອອກ (OUT)", "Outbound (OUT)", lang) },
              ]}
              data-testid="select-inventory-type"
            />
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
        {tab === "dashboard" && (
          <>
            {/* KPI cards — MTS admin tone-tinted style */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard
                label={t("ສະຕັອກປະຈຸບັນ", "Current Stock", lang)}
                value={summaryLoading ? "…" : fmt(summary?.currentStock ?? 0)}
                sub={t("ໂຕນ", "tons", lang)}
                icon={PackageIcon}
                tone="emerald"
              />
              <KpiCard
                label={t("ນຳເຂົ້າສະສົມ", "Total Inbound", lang)}
                value={summaryLoading ? "…" : fmt(summary?.totalIn ?? 0)}
                sub={t("ໂຕນ", "tons", lang)}
                icon={ArrowDownIcon}
                tone="indigo"
              />
              <KpiCard
                label={t("ກຳລັງຂົນສົ່ງ", "In-Transit", lang)}
                value={summaryLoading ? "…" : fmt(summary?.inTransit ?? 0)}
                sub={t("ໂຕນ", "tons", lang)}
                icon={TruckIcon}
                tone="amber"
              />
              <KpiCard
                label={t("ນຳອອກສະສົມ", "Total Outbound", lang)}
                value={summaryLoading ? "…" : fmt(summary?.totalOut ?? 0)}
                sub={t("ໂຕນ", "tons", lang)}
                icon={SendIcon}
                tone="rose"
              />
            </div>

            {/* Per-mineral breakdown — MTS table chrome */}
            <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {t("ຄັງແຍກຕາມຊະນິດແຮ່", "Stock by mineral type", lang)}
                </h3>
                <span className="text-[11px] text-[#94a3b8]">
                  {byMineral.length}{" "}
                  {t("ຊະນິດ", "minerals", lang)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#f8fafc] dark:bg-[#12141f] border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348]">
                      <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                        {t("ຊະນິດແຮ່", "Mineral", lang)}
                      </th>
                      <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                        {t("ນຳເຂົ້າ", "Inbound", lang)}
                      </th>
                      <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                        {t("ນຳອອກ", "Outbound", lang)}
                      </th>
                      <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                        {t("ຄົງເຫຼືອ", "Current Stock", lang)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {byMineral.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-12 text-center text-sm text-[#94a3b8]"
                        >
                          {t("ບໍ່ມີຂໍ້ມູນ", "No data yet", lang)}
                        </td>
                      </tr>
                    ) : (
                      byMineralPage.sliced.map((m) => (
                        <tr
                          key={m.mineral_type}
                          className="border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e1b4b]/20 transition-colors"
                        >
                          <td className="px-3 py-3 text-xs text-[#202020] dark:text-white font-medium">
                            {m.mineral_type}
                          </td>
                          <td className="px-3 py-3 text-xs text-right tabular-nums text-emerald-600">
                            {fmt(Number(m.total_in))}
                          </td>
                          <td className="px-3 py-3 text-xs text-right tabular-nums text-rose-600">
                            {fmt(Number(m.total_out))}
                          </td>
                          <td className="px-3 py-3 text-xs text-right tabular-nums font-bold text-indigo-600">
                            {fmt(Number(m.current_stock))}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <MTSTableFooter
                total={byMineral.length}
                page={byMineralPage.page}
                pageSize={byMineralPage.pageSize}
                onPageChange={byMineralPage.setPage}
                onPageSizeChange={byMineralPage.setPageSize}
              />
            </div>

            {/* Recent movements — MTS table chrome */}
            <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {t("ການເຄື່ອນໄຫວຫຼ້າສຸດ", "Recent Movements", lang)}
                </h3>
                <button
                  onClick={() => setTab("ledger")}
                  className="text-[11px] text-[#4f46e5] hover:underline"
                >
                  {t("ເບິ່ງທັງໝົດ →", "View all →", lang)}
                </button>
              </div>
              <LedgerTable
                rows={ledger.slice(0, 10)}
                loading={ledgerLoading}
                formatDate={formatDate}
                statusChip={statusChip}
                lang={lang}
              />
            </div>
          </>
        )}

        {tab === "ledger" && (
          <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {t("ບັນຊີຄັງແຮ່ທາດ", "Inventory Ledger", lang)}
              </h3>
              <span className="text-[11px] text-[#94a3b8]">
                {ledger.length} {t("ລາຍການ", "entries", lang)}
              </span>
            </div>
            <LedgerTable
              rows={ledgerPage.sliced}
              loading={ledgerLoading}
              formatDate={formatDate}
              statusChip={statusChip}
              lang={lang}
            />
            <MTSTableFooter
              total={ledger.length}
              page={ledgerPage.page}
              pageSize={ledgerPage.pageSize}
              onPageChange={ledgerPage.setPage}
              onPageSizeChange={ledgerPage.setPageSize}
            />
          </div>
        )}

        {tab === "locations" && (
          <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {t("ຄັງແຍກຕາມລານພັກແຮ່", "Stock by Yard", lang)}
              </h3>
              <span className="text-[11px] text-[#94a3b8]">
                {byLocation.length}{" "}
                {t("ລາຍການ", "entries", lang)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#12141f] border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348]">
                    <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      <MapPinIcon className="inline size-3 mr-1" />
                      {t("ລານພັກແຮ່", "Yard", lang)}
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      {t("ທີ່ຕັ້ງ", "Location", lang)}
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      {t("ຊະນິດແຮ່", "Mineral", lang)}
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      {t("ນຳເຂົ້າ", "Inbound", lang)}
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      {t("ນຳອອກ", "Outbound", lang)}
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
                      {t("ຄົງເຫຼືອ", "Current", lang)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {byLocation.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-sm text-[#94a3b8]"
                      >
                        {t("ບໍ່ມີຂໍ້ມູນ", "No data yet", lang)}
                      </td>
                    </tr>
                  ) : (
                    locationPage.sliced.map((l, i) => (
                      <tr
                        key={`${l.stockpile_id ?? "no"}-${l.mineral_type}-${i}`}
                        className="border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e1b4b]/20 transition-colors"
                      >
                        <td className="px-3 py-3 text-xs text-[#202020] dark:text-white font-medium">
                          {l.stockpile_name}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#64748b]">
                          {l.location || "—"}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#202020] dark:text-white">{l.mineral_type}</td>
                        <td className="px-3 py-3 text-xs text-right tabular-nums text-emerald-600">
                          {fmt(Number(l.total_in))}
                        </td>
                        <td className="px-3 py-3 text-xs text-right tabular-nums text-rose-600">
                          {fmt(Number(l.total_out))}
                        </td>
                        <td className="px-3 py-3 text-xs text-right tabular-nums font-bold text-indigo-600">
                          {fmt(Number(l.current_stock))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <MTSTableFooter
              total={byLocation.length}
              page={locationPage.page}
              pageSize={locationPage.pageSize}
              onPageChange={locationPage.setPage}
              onPageSizeChange={locationPage.setPageSize}
            />
          </div>
        )}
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
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Components
// ─────────────────────────────────────────────────────────────────────────

// Tone palette mirrors mts-admin /mineral-ledger StatusCountCard pattern:
// soft tinted icon avatar + matching value color, white card surface.
const KPI_TONES: Record<
  "emerald" | "indigo" | "amber" | "rose",
  { iconBg: string; iconFg: string; value: string }
> = {
  emerald: {
    iconBg: "bg-emerald-50",
    iconFg: "text-emerald-600",
    value: "text-emerald-600",
  },
  indigo: {
    iconBg: "bg-indigo-50",
    iconFg: "text-indigo-600",
    value: "text-indigo-600",
  },
  amber: {
    iconBg: "bg-amber-50",
    iconFg: "text-amber-600",
    value: "text-amber-600",
  },
  rose: {
    iconBg: "bg-rose-50",
    iconFg: "text-rose-600",
    value: "text-rose-600",
  },
};

function KpiCard({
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
  tone: "emerald" | "indigo" | "amber" | "rose";
}) {
  const c = KPI_TONES[tone];
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <p className="text-xs font-semibold text-[#64748b] dark:text-[#cbd5e1] leading-tight">
          {label}
        </p>
        <div
          className={`size-10 rounded-xl ${c.iconBg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${c.iconFg}`} />
        </div>
      </div>
      <p
        className={`text-2xl font-bold tabular-nums leading-none ${c.value}`}
      >
        {value}
      </p>
      {sub && (
        <p className="text-[11px] text-[#94a3b8] mt-1.5">{sub}</p>
      )}
    </div>
  );
}

function LedgerTable({
  rows,
  loading,
  formatDate,
  statusChip,
  lang,
}: {
  rows: LedgerRow[];
  loading: boolean;
  formatDate: (d: string | null) => string;
  statusChip: (s: string) => JSX.Element;
  lang: Lang;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[800px]">
        <thead>
          <tr className="bg-[#f8fafc] dark:bg-[#12141f] border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348]">
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ວັນທີ", "Date", lang)}
            </th>
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ບໍລິສັດ", "Company", lang)}
            </th>
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ຊະນິດແຮ່", "Mineral", lang)}
            </th>
            <th className="px-3 py-3 text-center text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ປະເພດ", "Type", lang)}
            </th>
            <th className="px-3 py-3 text-right text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ປະລິມານ", "Qty", lang)}
            </th>
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ລານພັກ", "Yard", lang)}
            </th>
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ເລກອ້າງອີງ", "Permit Ref", lang)}
            </th>
            <th className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#cbd5e1] whitespace-nowrap">
              {t("ສະຖານະ", "Status", lang)}
            </th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td
                colSpan={8}
                className="px-4 py-12 text-center text-sm text-[#94a3b8]"
              >
                <span className="inline-flex items-center gap-2">
                  <RefreshCwIcon className="size-4 animate-spin" />
                  {t("ກຳລັງໂຫຼດ...", "Loading...", lang)}
                </span>
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="px-4 py-12 text-center text-sm text-[#94a3b8]"
              >
                {t("ບໍ່ມີລາຍການ", "No entries yet", lang)}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr
                key={r.id}
                className="border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] dark:divide-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e1b4b]/20 transition-colors"
              >
                <td className="px-3 py-3 text-xs text-[#64748b] whitespace-nowrap">
                  {formatDate(r.occurred_at)}
                </td>
                <td className="px-3 py-3 text-xs text-[#202020] dark:text-white">
                  {r.company_name || `#${r.company_id}`}
                </td>
                <td className="px-3 py-3 text-xs text-[#202020] dark:text-white">{r.mineral_type}</td>
                <td className="px-3 py-3 text-xs text-center">
                  {r.type === "IN" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                      <ArrowDownIcon className="size-3" />
                      IN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-medium">
                      <ArrowUpIcon className="size-3" />
                      OUT
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 text-xs text-right tabular-nums font-medium text-[#202020] dark:text-white">
                  {fmt(Number(r.qty))}{" "}
                  <span className="text-[10px] text-[#94a3b8]">
                    {r.unit || "ໂຕນ"}
                  </span>
                </td>
                <td className="px-3 py-3 text-xs text-[#64748b]">
                  {r.stockpile_name || "—"}
                </td>
                <td className="px-3 py-3 font-mono text-[11px] text-[#475569]">
                  {r.permit_ref || "—"}
                </td>
                <td className="px-3 py-3 text-xs">{statusChip(r.status)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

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
        className="bg-white rounded-2xl w-full max-w-md shadow-2xl"
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0]">
          <h3 className="font-bold text-[#0f172a] text-base">
            {t("ບັນທຶກການເຄື່ອນໄຫວຄັງ", "Record Inventory Movement", lang)}
          </h3>
          <button
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded hover:bg-[#f1f5f9]"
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
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  set("qty", e.target.value)
                }
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] text-sm focus:border-[#4f46e5] outline-none"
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
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                set("permitRef", e.target.value)
              }
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] text-sm focus:border-[#4f46e5] outline-none font-mono"
              placeholder="e.g. AQ-2026-001"
            />
          </FieldRow>
          <FieldRow label={t("ລານພັກແຮ່", "Yard / Stockpile", lang)}>
            <input
              type="text"
              value={form.stockpileName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                set("stockpileName", e.target.value)
              }
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] text-sm focus:border-[#4f46e5] outline-none"
              placeholder={t("ຊື່ລານພັກ", "Yard name", lang)}
            />
          </FieldRow>
          <FieldRow label={t("ໝາຍເຫດ", "Note", lang)}>
            <textarea
              value={form.note}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                set("note", e.target.value)
              }
              className="w-full h-20 px-3 py-2 rounded-lg border border-[#e2e8f0] text-sm focus:border-[#4f46e5] outline-none resize-none"
            />
          </FieldRow>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0]">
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
