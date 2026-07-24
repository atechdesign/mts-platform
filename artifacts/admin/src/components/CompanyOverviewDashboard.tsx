// CompanyOverviewDashboard — redesigned overview tab for
// /company-management/:id?tab=overview. Replaces the 950-line legacy
// block with a centralized 3-tier card dashboard:
//
//   1. Hero strip — avatar + company name + status + 5 KPI tiles
//   2. Operational cards — concessions / mineral ledger / stockyards
//   3. Resource cards — assets / workforce / contracts
//   4. Financial summary — full-width paid + outstanding
//
// Every card has a clickable header that jumps to the matching tab so
// the overview really becomes a "table of contents" for the rest of
// the detail page.

import { useMemo, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  loadWallets,
  loadTxns,
  hydrateWalletStore,
  fmtLAK,
  LOW_BALANCE_THRESHOLD,
} from "@/lib/walletStore";
import {
  MapPinIcon,
  PackageIcon,
  LayersIcon,
  CogIcon,
  UserIcon,
  FileTextIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  WalletIcon,
  ClockIcon,
  BuildingIcon,
} from "lucide-react";

type Tone =
  | "indigo"
  | "emerald"
  | "cyan"
  | "violet"
  | "amber"
  | "sky"
  | "rose";

const TONE_CLS: Record<
  Tone,
  { iconBg: string; iconText: string; valueText: string; border: string }
> = {
  indigo: {
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-600",
    valueText: "text-indigo-600",
    border: "hover:border-indigo-300",
  },
  emerald: {
    iconBg: "bg-emerald-50",
    iconText: "text-emerald-600",
    valueText: "text-emerald-600",
    border: "hover:border-emerald-300",
  },
  cyan: {
    iconBg: "bg-cyan-50",
    iconText: "text-cyan-600",
    valueText: "text-cyan-600",
    border: "hover:border-cyan-300",
  },
  violet: {
    iconBg: "bg-violet-50",
    iconText: "text-violet-600",
    valueText: "text-violet-600",
    border: "hover:border-violet-300",
  },
  amber: {
    iconBg: "bg-amber-50",
    iconText: "text-amber-600",
    valueText: "text-amber-600",
    border: "hover:border-amber-300",
  },
  sky: {
    iconBg: "bg-sky-50",
    iconText: "text-sky-600",
    valueText: "text-sky-600",
    border: "hover:border-sky-300",
  },
  rose: {
    iconBg: "bg-rose-50",
    iconText: "text-rose-600",
    valueText: "text-rose-600",
    border: "hover:border-rose-300",
  },
};

const fmt = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString("en-US") : "0";
};

export interface CompanyOverviewDashboardProps {
  company: any;
  companyConcessions: any[];
  companyStockpiles: any[];
  companyMachineries: any[];
  companyDocs: any[];
  companyConcessionFees?: any[];
  /** Jump to a specific tab. The parent CompanyDetailPage owns the
   *  tab state; we just call this with the target index. */
  onJumpToTab: (index: number) => void;
}

export function CompanyOverviewDashboard({
  company,
  companyConcessions,
  companyStockpiles,
  companyMachineries,
  companyDocs,
  companyConcessionFees = [],
  onJumpToTab,
}: CompanyOverviewDashboardProps) {
  // Pull labor (employees) scoped to this company. The /api/hr/employees
  // endpoint is the same one /labor-management uses for CRUD.
  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ["/api/hr/employees", { companyId: company?.id }],
    queryFn: async () => {
      if (!company?.id) return [];
      const res = await fetch(
        `/api/hr/employees?companyId=${company.id}`,
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: !!company?.id,
  });

  /* ─────────────── Aggregations per module ─────────────── */
  const concessionStats = useMemo(() => {
    const total = companyConcessions.length;
    const active = companyConcessions.filter((p: any) => {
      const s = (p?.stage || p?.status || "").toString().toLowerCase();
      return s.includes("ดำเนิน") || s.includes("active") || s.includes("ດຳເນີນ");
    }).length;
    return { total, active, pending: Math.max(0, total - active) };
  }, [companyConcessions]);

  const yardStats = useMemo(() => {
    const total = companyStockpiles.length;
    const totalCapacity = companyStockpiles.reduce(
      (s: number, y: any) => s + Number(y?.capacityTons || 0),
      0,
    );
    const alerts = companyStockpiles.filter(
      (y: any) => y?.alert || y?.alertUnauthorized,
    ).length;
    return { total, totalCapacity, alerts };
  }, [companyStockpiles]);

  const assetStats = useMemo(() => {
    const total = companyMachineries.length;
    const byType: Record<string, number> = {
      machinery: 0,
      truck: 0,
      tool: 0,
    };
    companyMachineries.forEach((m: any) => {
      const raw =
        m?.assetType ||
        m?.asset_type ||
        m?.extra?.assetType ||
        m?.extra?.category ||
        "equipment";
      if (raw === "truck") byType.truck++;
      else if (raw === "tool") byType.tool++;
      else byType.machinery++;
    });
    const active = companyMachineries.filter((m: any) => {
      const s = (m?.status || m?.extra?.opStatus || "").toString().toLowerCase();
      return s.includes("active") || s.includes("ນຳໃຊ້");
    }).length;
    return { total, byType, active };
  }, [companyMachineries]);

  const workforceStats = useMemo(() => {
    const total = employees.length;
    const lao = employees.filter((e: any) => e.category === "lao").length;
    const foreign = employees.filter((e: any) => e.category === "foreign").length;
    const pending = employees.filter(
      (e: any) => (e.verifyStatus || e.verify_status) === "pending",
    ).length;
    return { total, lao, foreign, pending };
  }, [employees]);

  const contractStats = useMemo(() => {
    const total = companyDocs.length;
    const cert = companyDocs.filter((d: any) =>
      ["enterprise_cert", "business_reg", "ca", "permit", "land_lease"].includes(
        d?.docType || "",
      ),
    ).length;
    return { total, cert };
  }, [companyDocs]);

  const financeStats = useMemo(() => {
    let paid = 0;
    let outstanding = 0;
    companyConcessionFees.forEach((f: any) => {
      const amt = Number(f?.amount || f?.amountLak || 0);
      const status = (f?.status || "").toString().toLowerCase();
      if (status.includes("paid") || status.includes("ຈ່າຍແລ້ວ")) paid += amt;
      else outstanding += amt;
    });
    return { paid, outstanding };
  }, [companyConcessionFees]);

  // Wallet aggregation pulled from walletStore (localStorage-backed,
  // keyed by Lao company name). Bump on hydrate so the hero KPI and
  // the dedicated wallet card surface a live balance on first paint.
  const [walletBump, setWalletBump] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await hydrateWalletStore();
        if (!cancelled) setWalletBump((n) => n + 1);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const walletStats = useMemo(() => {
    const key = company?.nameLao || company?.nameEn || "";
    const w = loadWallets().find((x) => x.company === key);
    const balance = w?.balance ?? 0;
    const txns = loadTxns().filter((t) => t.company === key);
    const lastTxn = txns.sort((a, b) => b.ts - a.ts)[0];
    const isLow = balance < LOW_BALANCE_THRESHOLD;
    // Outstanding placeholder from concession fees until /api/wallet/pending
    // is wired. Surfaces "ຄ້າງຊຳລະ" in a single source of truth.
    const pending = financeStats.outstanding;
    return { balance, lastTxn, isLow, pending, txnCount: txns.length };
    // walletBump intentionally listed so the memo recomputes after hydrate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.nameLao, company?.nameEn, financeStats.outstanding, walletBump]);

  return (
    <div className="space-y-5">
      {/* ─────────────── 1. Hero strip ─────────────── */}
      <div className="bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1e1b4b]/30 dark:via-[#1a1d2e] dark:to-[#2d2563]/30 rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4 mb-5">
          <div className="size-14 rounded-2xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center shrink-0 overflow-hidden">
            {company?.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={company.nameLao}
                className="size-full object-contain"
              />
            ) : (
              <BuildingIcon className="size-7 text-[#4f46e5]" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#1e293b] dark:text-white truncate">
              {company?.nameLao || "—"}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              {company?.director && (
                <span className="inline-flex items-center gap-1 text-xs text-[#64748b]">
                  <UserIcon className="size-3" /> {company.director}
                </span>
              )}
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                ດຳເນີນງານ
              </span>
              {company?.tin && (
                <span className="text-[11px] text-[#94a3b8] font-mono">
                  TIN: {company.tin}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 5 KPI tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KPITile
            label="ໂຄງການ"
            value={concessionStats.total}
            sub={`${concessionStats.active} active`}
            icon={MapPinIcon}
            tone="indigo"
            onClick={() => onJumpToTab(3)}
          />
          <KPITile
            label="ລານພັກ"
            value={yardStats.total}
            sub={`${fmt(yardStats.totalCapacity)} T`}
            icon={LayersIcon}
            tone="cyan"
            onClick={() => onJumpToTab(6)}
          />
          <KPITile
            label="ຊັບສິນ"
            value={assetStats.total}
            sub={`${assetStats.active} ນຳໃຊ້`}
            icon={CogIcon}
            tone="violet"
            onClick={() => onJumpToTab(7)}
          />
          <KPITile
            label="ພະນັກງານ"
            value={workforceStats.total}
            sub={`${workforceStats.foreign} ຕ່າງປະເທດ`}
            icon={UserIcon}
            tone="amber"
            onClick={() => onJumpToTab(8)}
          />
          <KPITile
            label="ກະເປົາເງິນ"
            value={Math.round(walletStats.balance / 1_000_000)}
            sub={
              walletStats.balance > 0
                ? `M Kip ${walletStats.isLow ? "• ຍອດຕ່ຳ" : ""}`
                : "M Kip"
            }
            icon={WalletIcon}
            tone={walletStats.isLow ? "amber" : "emerald"}
            onClick={() => onJumpToTab(2)}
          />
        </div>
      </div>

      {/* ─────────────── 1.5 Wallet snapshot (full width) ───────────────
          Sits directly below the company hero strip so the financial
          posture of the company is the very first detail surfaced after
          identity. Header is clickable and jumps straight to the Wallet
          tab for top-up / ledger / etc. */}
      <button
        type="button"
        onClick={() => onJumpToTab(2)}
        className={`w-full text-left rounded-2xl border bg-gradient-to-br from-emerald-50 via-white to-white p-5 sm:p-6 transition-all hover:shadow-md group ${
          walletStats.isLow
            ? "border-amber-200 hover:border-amber-300"
            : "border-emerald-200 hover:border-emerald-300"
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <WalletIcon className="size-5 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white group-hover:text-emerald-700 transition-colors">
                ກະເປົາເງິນ (Wallet)
              </h3>
              <p className="text-xs text-[#64748b]">
                ຍອດເງິນຄົງເຫຼືອ ແລະ ປະຫວັດການເງິນ
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {walletStats.isLow ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                <AlertTriangleIcon className="size-3" /> ຍອດຕ່ຳ
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2Icon className="size-3" /> ປົກກະຕິ
              </span>
            )}
            <ArrowRightIcon className="size-4 text-emerald-600 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-[#1a1d2e] border border-emerald-200 rounded-xl p-3">
            <p className="text-[10px] text-emerald-700 font-semibold mb-1 uppercase tracking-wide">
              ຍອດເງິນຄົງເຫຼືອ
            </p>
            <p className="text-xl font-bold text-emerald-700">
              {fmtLAK(walletStats.balance)}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-amber-200 rounded-xl p-3">
            <p className="text-[10px] text-amber-700 font-semibold mb-1 uppercase tracking-wide">
              ຍອດຄ້າງຊຳລະ
            </p>
            <p className="text-xl font-bold text-amber-700">
              {fmtLAK(walletStats.pending)}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-indigo-200 rounded-xl p-3">
            <p className="text-[10px] text-indigo-700 font-semibold mb-1 uppercase tracking-wide">
              ປະຫວັດການເງິນ
            </p>
            <p className="text-xl font-bold text-indigo-700">
              {fmt(walletStats.txnCount)}
              <span className="text-xs text-[#94a3b8] font-normal ml-1">
                ລາຍການ
              </span>
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3">
            <p className="text-[10px] text-[#64748b] font-semibold mb-1 uppercase tracking-wide">
              ການເຄື່ອນໄຫວຫຼ້າສຸດ
            </p>
            {walletStats.lastTxn ? (
              <div className="flex items-baseline gap-1.5">
                {walletStats.lastTxn.type === "topup" ? (
                  <TrendingUpIcon className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <TrendingDownIcon className="size-4 text-rose-600 shrink-0" />
                )}
                <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {fmtLAK(walletStats.lastTxn.amount)}
                </span>
                <span className="text-[10px] text-[#94a3b8]">
                  {new Date(walletStats.lastTxn.ts).toLocaleDateString("en-GB")}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#94a3b8] italic mt-1">
                ຍັງບໍ່ມີລາຍການ
              </p>
            )}
          </div>
        </div>
      </button>

      {/* ─────────────── 2. Operational cards row ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Concessions card */}
        <DashboardCard
          tone="indigo"
          icon={MapPinIcon}
          title="ໂຄງການສຳປະທານ"
          subtitle={`${fmt(concessionStats.total)} ໂຄງການທີ່ບໍລິສັດດຳເນີນ`}
          onClick={() => onJumpToTab(3)}
        >
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-indigo-600">
                {fmt(concessionStats.total)}
              </span>
              <span className="text-xs text-[#94a3b8]">ໂຄງການລວມ</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MiniStat
                label="ດຳເນີນງານ"
                value={concessionStats.active}
                color="emerald"
              />
              <MiniStat
                label="ລໍຖ້າ"
                value={concessionStats.pending}
                color="amber"
              />
            </div>
            {/* 3 latest projects */}
            <div className="space-y-1.5 pt-1">
              {companyConcessions.slice(0, 3).map((p: any, i: number) => (
                <div
                  key={p?.id ?? i}
                  className="flex items-center gap-2 text-xs"
                >
                  <span className="size-1.5 rounded-full bg-indigo-400 shrink-0" />
                  <span className="text-[#475569] truncate flex-1">
                    {p?.description || p?.descriptionLao || p?.name || `Project #${p?.id}`}
                  </span>
                  <span className="text-[10px] text-[#94a3b8] shrink-0">
                    {p?.province || ""}
                  </span>
                </div>
              ))}
              {companyConcessions.length === 0 && (
                <p className="text-xs text-[#94a3b8] italic">ບໍ່ມີໂຄງການ</p>
              )}
            </div>
          </div>
        </DashboardCard>

        {/* Mineral Ledger card */}
        <DashboardCard
          tone="emerald"
          icon={PackageIcon}
          title="ບັນຊີແຮ່ທາດ"
          subtitle="ການເຄື່ອນໄຫວແຮ່ທາດຫຼ້າສຸດ"
          onClick={() => onJumpToTab(5)}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-emerald-50 rounded-lg p-2.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <TrendingUpIcon className="size-3 text-emerald-600" />
                  <span className="text-[10px] text-emerald-700 font-semibold">
                    Inbound
                  </span>
                </div>
                <p className="text-base font-bold text-emerald-700">
                  {fmt(
                    companyStockpiles.reduce(
                      (s: number, y: any) =>
                        s + Number(y?.currentTons ?? y?.current ?? 0),
                      0,
                    ),
                  )}
                  <span className="text-[10px] text-[#94a3b8] font-normal ml-1">
                    T
                  </span>
                </p>
              </div>
              <div className="bg-rose-50 rounded-lg p-2.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <TrendingDownIcon className="size-3 text-rose-600" />
                  <span className="text-[10px] text-rose-700 font-semibold">
                    Outbound
                  </span>
                </div>
                <p className="text-base font-bold text-rose-700">
                  0
                  <span className="text-[10px] text-[#94a3b8] font-normal ml-1">
                    T
                  </span>
                </p>
              </div>
            </div>
            <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg p-2.5 text-center">
              <p className="text-[10px] text-[#64748b] mb-0.5">ສິນຄ້າຄົງເຫຼືອ</p>
              <p className="text-lg font-bold text-emerald-600">
                {fmt(
                  companyStockpiles.reduce(
                    (s: number, y: any) =>
                      s + Number(y?.currentTons ?? y?.current ?? 0),
                    0,
                  ),
                )}{" "}
                <span className="text-xs text-[#94a3b8] font-normal">ໂຕນ</span>
              </p>
            </div>
            <p className="text-[10px] text-[#94a3b8] italic">
              ກົດເພື່ອເບິ່ງປະຫວັດການເຄື່ອນໄຫວ
            </p>
          </div>
        </DashboardCard>

        {/* Stockyards card */}
        <DashboardCard
          tone="cyan"
          icon={LayersIcon}
          title="ລານພັກແຮ່ທາດ"
          subtitle={`${fmt(yardStats.total)} ລານໃນລະບົບ`}
          onClick={() => onJumpToTab(6)}
        >
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-cyan-600">
                {fmt(yardStats.total)}
              </span>
              <span className="text-xs text-[#94a3b8]">ລານທັງໝົດ</span>
            </div>
            <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg p-2.5">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[10px] text-[#64748b]">ຄວາມຈຸລວມ</span>
                <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {fmt(yardStats.totalCapacity)} T
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#e2e8f0]">
                <div
                  className="h-full rounded-full bg-cyan-500"
                  style={{ width: `${Math.min(100, 60)}%` }}
                />
              </div>
            </div>
            {yardStats.alerts > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 flex items-center gap-2">
                <AlertTriangleIcon className="size-3.5 text-rose-600 shrink-0" />
                <span className="text-[11px] text-rose-700 font-semibold">
                  {fmt(yardStats.alerts)} ການແຈ້ງເຕືອນ
                </span>
              </div>
            )}
            {yardStats.alerts === 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 flex items-center gap-2">
                <CheckCircle2Icon className="size-3.5 text-emerald-600 shrink-0" />
                <span className="text-[11px] text-emerald-700 font-semibold">
                  ບໍ່ມີການແຈ້ງເຕືອນ
                </span>
              </div>
            )}
          </div>
        </DashboardCard>
      </div>

      {/* ─────────────── 3. Resource cards row ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Assets card */}
        <DashboardCard
          tone="violet"
          icon={CogIcon}
          title="ຄຸ້ມຄອງຊັບສິນ"
          subtitle="ກົນຈັກໜັກ, ລົດບັນທຸກ, ອຸປະກອນ"
          onClick={() => onJumpToTab(7)}
        >
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-violet-600">
                {fmt(assetStats.total)}
              </span>
              <span className="text-xs text-[#94a3b8]">ລາຍການ</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <CategoryChip
                label="ກົນຈັກໜັກ"
                count={assetStats.byType.machinery}
                color="violet"
              />
              <CategoryChip
                label="ລົດບັນທຸກ"
                count={assetStats.byType.truck}
                color="sky"
              />
              <CategoryChip
                label="ອຸປະກອນ"
                count={assetStats.byType.tool}
                color="amber"
              />
            </div>
            <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg p-2.5 flex justify-between items-center">
              <span className="text-[11px] text-[#64748b]">ກຳລັງນຳໃຊ້</span>
              <span className="text-sm font-bold text-emerald-600">
                {fmt(assetStats.active)}/{fmt(assetStats.total)}
              </span>
            </div>
          </div>
        </DashboardCard>

        {/* Workforce card */}
        <DashboardCard
          tone="amber"
          icon={UserIcon}
          title="ຈັດການແຮງງານ"
          subtitle={`${fmt(workforceStats.total)} ພະນັກງານ`}
          onClick={() => onJumpToTab(8)}
        >
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-amber-600">
                {fmt(workforceStats.total)}
              </span>
              <span className="text-xs text-[#94a3b8]">ຄົນ</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-emerald-50 rounded-lg p-2.5 text-center">
                <p className="text-[10px] text-emerald-700 mb-0.5">ລາວ</p>
                <p className="text-lg font-bold text-emerald-600">
                  {fmt(workforceStats.lao)}
                </p>
              </div>
              <div className="bg-violet-50 rounded-lg p-2.5 text-center">
                <p className="text-[10px] text-violet-700 mb-0.5">ຕ່າງປະເທດ</p>
                <p className="text-lg font-bold text-violet-600">
                  {fmt(workforceStats.foreign)}
                </p>
              </div>
            </div>
            {workforceStats.pending > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center gap-2">
                <ClockIcon className="size-3.5 text-amber-600 shrink-0" />
                <span className="text-[11px] text-amber-700 font-semibold">
                  {fmt(workforceStats.pending)} ລໍຖ້າຢືນຢັນ
                </span>
              </div>
            )}
          </div>
        </DashboardCard>

        {/* Contracts card */}
        <DashboardCard
          tone="sky"
          icon={FileTextIcon}
          title="ເອກະສານສັນຍາ"
          subtitle="ໃບອະນຸຍາດ ແລະ ສັນຍາ"
          onClick={() => onJumpToTab(4)}
        >
          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-sky-600">
                {fmt(contractStats.total)}
              </span>
              <span className="text-xs text-[#94a3b8]">ເອກະສານ</span>
            </div>
            <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg p-2.5">
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-[#64748b]">ໃບອະນຸຍາດ</span>
                <span className="text-sm font-bold text-sky-600">
                  {fmt(contractStats.cert)}
                </span>
              </div>
            </div>
            {/* Latest doc names */}
            <div className="space-y-1.5">
              {companyDocs.slice(0, 3).map((d: any, i: number) => (
                <div
                  key={d?.id ?? i}
                  className="flex items-center gap-2 text-xs"
                >
                  <FileTextIcon className="size-3 text-sky-500 shrink-0" />
                  <span className="text-[#475569] truncate flex-1">
                    {d?.docName || d?.docType || "ເອກະສານ"}
                  </span>
                </div>
              ))}
              {companyDocs.length === 0 && (
                <p className="text-xs text-[#94a3b8] italic">ບໍ່ມີເອກະສານ</p>
              )}
            </div>
          </div>
        </DashboardCard>
      </div>

      {/* ─────────────── 4. Financial summary (full width) ─────────────── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-emerald-50 flex items-center justify-center">
              <WalletIcon className="size-4 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                ສະຫຼຸບການເງິນ
              </h3>
              <p className="text-xs text-[#64748b]">
                ຄ່າທຳນຽມສຳປະທານ ແລະ ການຊຳລະ
              </p>
            </div>
          </div>
          <button
            onClick={() => onJumpToTab(3)}
            className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold inline-flex items-center gap-1"
          >
            ລາຍລະອຽດ <ArrowRightIcon className="size-3" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-emerald-50 rounded-xl p-4">
            <p className="text-[11px] text-emerald-700 font-semibold mb-1">
              ຮັບແລ້ວ
            </p>
            <p className="text-2xl font-bold text-emerald-700">
              {fmt(financeStats.paid)}
              <span className="text-xs text-[#94a3b8] font-normal ml-1">
                Kip
              </span>
            </p>
          </div>
          <div className="bg-amber-50 rounded-xl p-4">
            <p className="text-[11px] text-amber-700 font-semibold mb-1">
              ຄ້າງຊຳລະ
            </p>
            <p className="text-2xl font-bold text-amber-700">
              {fmt(financeStats.outstanding)}
              <span className="text-xs text-[#94a3b8] font-normal ml-1">
                Kip
              </span>
            </p>
          </div>
          <div className="bg-indigo-50 rounded-xl p-4">
            <p className="text-[11px] text-indigo-700 font-semibold mb-1">
              ລາຍການທັງໝົດ
            </p>
            <p className="text-2xl font-bold text-indigo-700">
              {fmt(companyConcessionFees.length)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────── Sub-components ────────────────────────── */

function KPITile({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: any;
  tone: Tone;
  onClick?: () => void;
}) {
  const cls = TONE_CLS[tone];
  return (
    <button
      onClick={onClick}
      className={`bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3 text-left transition-all ${cls.border} ${onClick ? "hover:shadow-sm cursor-pointer" : ""}`}
    >
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] text-[#64748b] uppercase tracking-wide font-semibold">
          {label}
        </p>
        <div
          className={`size-7 rounded-lg ${cls.iconBg} flex items-center justify-center`}
        >
          <Icon className={`size-3.5 ${cls.iconText}`} />
        </div>
      </div>
      <p className={`text-2xl font-bold ${cls.valueText}`}>{fmt(value)}</p>
      {sub && <p className="text-[10px] text-[#94a3b8] mt-0.5">{sub}</p>}
    </button>
  );
}

function DashboardCard({
  tone,
  icon: Icon,
  title,
  subtitle,
  onClick,
  children,
}: {
  tone: Tone;
  icon: any;
  title: string;
  subtitle?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const cls = TONE_CLS[tone];
  return (
    <div
      className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 transition-all ${cls.border}`}
    >
      <button
        onClick={onClick}
        className="flex items-center gap-3 mb-4 w-full text-left group"
      >
        <div
          className={`size-10 rounded-xl ${cls.iconBg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${cls.iconText}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-white group-hover:text-[#4f46e5] transition-colors flex items-center gap-1">
            {title}
            <ArrowRightIcon className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </h3>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] truncate">{subtitle}</p>
          )}
        </div>
      </button>
      {children}
    </div>
  );
}

function MiniStat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "emerald" | "amber" | "rose";
}) {
  const colorCls = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  }[color];
  return (
    <div className={`rounded-lg p-2 ${colorCls}`}>
      <p className="text-[10px] opacity-80">{label}</p>
      <p className="text-sm font-bold">{fmt(value)}</p>
    </div>
  );
}

function CategoryChip({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: "violet" | "sky" | "amber";
}) {
  const colorCls = {
    violet: "bg-violet-50 text-violet-700 border-violet-200",
    sky: "bg-sky-50 text-sky-700 border-sky-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
  }[color];
  return (
    <div className={`rounded-lg p-2 text-center border ${colorCls}`}>
      <p className="text-[10px] opacity-80 truncate">{label}</p>
      <p className="text-sm font-bold">{fmt(count)}</p>
    </div>
  );
}
