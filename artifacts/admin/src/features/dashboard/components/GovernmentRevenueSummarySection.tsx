import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import {
  LandmarkIcon,
  PackageIcon,
  GemIcon,
  BuildingIcon,
  ReceiptIcon,
  AlertTriangleIcon,
  CoinsIcon,
  WrenchIcon,
  PiggyBankIcon,
} from "lucide-react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { fmtLAKShort, fmtLAKFull } from "@/lib/currencyFormat";
import { useLanguage } from "@/lib/useLanguage";
import { PeriodBadge } from "@/components/DateRangeFilter";
import {
  AnimatedLAK,
  AnimatedProgressBar,
  AnimatedProportionBar,
  AnimatedSparkline,
  AnimatedHBar,
} from "@/components/ui/animated-stat";
import { cardEnterVariants } from "@/lib/animation-utils";
import {
  SkeletonBar,
  SkeletonStatCard,
  SkeletonPanel,
} from "./DashboardSkeleton";

interface FeesAndTaxes {
  concession: { lak: number; usd: number };
  resource: { lak: number; usd: number };
  taxes: { lak: number; usd: number };
  customs?: { lak: number; usd: number };
  fees?: { lak: number; usd: number };
  fines_others?: { lak: number; usd: number };
}
interface Props {
  dashboardData: any;
  isLoading: boolean;
  /**
   * Optional. When provided the Revenue-by-Category bar chart fetches each
   * submodule's own endpoint with `?year=` and sums its rows client-side, so
   * the bar values exactly match what `/customs`, `/tax-collection`, etc.
   * show. When omitted the chart falls back to dashboardData.fees_and_taxes.
   */
  selectedYear?: number | null;
  /** Inclusive ISO date bounds (YYYY-MM-DD) from the page date filter. When
   *  set, the revenue-by-category endpoint filters by real date range instead
   *  of by year, so the headline cards match the rest of the dashboard. */
  startDate?: string;
  endDate?: string;
  periodLabel?: string;
}

/* ── 6 Revenue Category config (ordered as requested) ── */
const REVENUE_CATS = [
  {
    key: "customs",
    lo: "ພາສີ",
    en: "Customs",
    icon: PackageIcon,
    color: "#0891b2",
    bg: "bg-[#ecfeff] dark:bg-[#083344]/30",
    border: "border-[#a5f3fc] dark:border-[#155e75]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(8,145,178,0.30)]",
    target_ratio: 0.78,
    to: "/customs",
  },
  {
    key: "taxes",
    lo: "ອາກອນ",
    en: "Tax",
    icon: LandmarkIcon,
    color: "#4f46e5",
    bg: "bg-[#eef2ff] dark:bg-[#1e1b4b]/30",
    border: "border-[#c7d2fe] dark:border-[#3730a3]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(79,70,229,0.30)]",
    target_ratio: 0.82,
    to: "/tax-collection",
  },
  {
    key: "royalty",
    lo: "ຄ່າຊັບພະຍາກອນ",
    en: "Royalty",
    icon: GemIcon,
    color: "#059669",
    bg: "bg-[#ecfdf5] dark:bg-[#052e16]/30",
    border: "border-[#a7f3d0] dark:border-[#14532d]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(5,150,105,0.30)]",
    target_ratio: 0.88,
    to: "/royalty-revenue",
  },
  {
    key: "fees",
    lo: "ຄ່າທຳນຽມ",
    en: "Fees",
    icon: ReceiptIcon,
    color: "#d97706",
    bg: "bg-[#fffbeb] dark:bg-[#451a03]/30",
    border: "border-[#fde68a] dark:border-[#78350f]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(217,119,6,0.30)]",
    target_ratio: 0.91,
    to: "/fees-services",
  },
  {
    key: "services",
    lo: "ຄ່າບໍລິການ",
    en: "Services",
    icon: WrenchIcon,
    color: "#ea580c",
    bg: "bg-[#fff7ed] dark:bg-[#431407]/30",
    border: "border-[#fed7aa] dark:border-[#7c2d12]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(234,88,12,0.30)]",
    target_ratio: 0.9,
    to: "/services",
  },
  {
    key: "concession",
    lo: "ຄ່າສຳປະທານ",
    en: "Concession Fee",
    icon: BuildingIcon,
    color: "#7c3aed",
    bg: "bg-[#f5f3ff] dark:bg-[#2e1065]/30",
    border: "border-[#ddd6fe] dark:border-[#5b21b6]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(124,58,237,0.30)]",
    target_ratio: 0.85,
    to: "/concession-fee",
  },
  {
    key: "fines",
    lo: "ຄ່າປັບໃໝ",
    en: "Fines",
    icon: AlertTriangleIcon,
    color: "#dc2626",
    bg: "bg-[#fef2f2] dark:bg-[#450a0a]/30",
    border: "border-[#fecaca] dark:border-[#7f1d1d]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(220,38,38,0.30)]",
    target_ratio: 0.9,
    to: "/fines-penalties",
  },
  {
    key: "others",
    lo: "ລາຍຮັບອື່ນໆ",
    en: "Other Revenue",
    icon: PiggyBankIcon,
    color: "#db2777",
    bg: "bg-[#fdf2f8] dark:bg-[#500724]/30",
    border: "border-[#fbcfe8] dark:border-[#831843]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(219,39,119,0.30)]",
    target_ratio: 0.88,
    to: "/other-revenue",
  },
] as const;

const Skeleton = () => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {/* total tile spans both rows on lg, like the real layout */}
      <div className="h-32 lg:h-auto lg:row-span-2 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-4 flex flex-col">
        <SkeletonBar className="h-3 w-20 mb-3" />
        <SkeletonBar className="h-6 w-24 mb-3" />
        <div className="skeleton-shimmer flex-1 min-h-[40px] rounded-xl" />
      </div>
      {[...Array(8)].map((_, i) => (
        <SkeletonStatCard key={i} className="h-32" />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <SkeletonPanel className="lg:col-span-2 h-[320px]" />
      <SkeletonPanel className="lg:col-span-3 h-[320px]" />
    </div>
  </div>
);

export const GovernmentRevenueSummarySection = ({
  dashboardData,
  isLoading,
  selectedYear,
  startDate,
  endDate,
  periodLabel,
}: Props) => {
  const { language } = useLanguage();
  const [, navigate] = useLocation();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

  /* ── URL helpers ──
   * `yearParam` propagates the selected year onto the new aggregator
   * endpoint (and any future module deep-links). `buildUrl` appends it
   * only when a year is set so the default behaviour (current year)
   * stays clean. */
  const yearParam = selectedYear ? String(selectedYear) : "";
  // Prefer the explicit date range from the page filter (day precision); fall
  // back to the legacy year param only when no range is supplied.
  const buildUrl = (path: string) => {
    const q = new URLSearchParams();
    if (startDate) q.set("startDate", startDate);
    if (endDate) q.set("endDate", endDate);
    if (!startDate && !endDate && yearParam) q.set("year", yearParam);
    const qs = q.toString();
    return qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
  };

  /* ── Single-call aggregator ──
   * Previously this section fired 6 parallel queries (one per module
   * endpoint) and re-computed every total client-side. The work has
   * been moved into the API: GET /api/dashboard/revenue-by-category?
   * year=N returns the same 6 buckets with grand total + share already
   * computed. Falls back to dashboardData.fees_and_taxes if the new
   * endpoint isn't deployed yet so the chart never goes blank during
   * rollout. */
  interface RevenueByCategoryResponse {
    status: string;
    data: {
      year: number;
      totalLak: number;
      byCategory: { key: string; lak: number; share: number }[];
    };
  }

  const revenueByCategoryQ = useQuery<RevenueByCategoryResponse>({
    queryKey: ["/api/dashboard/revenue-by-category", startDate, endDate, yearParam],
    queryFn: async () => {
      const r = await fetch(
        buildUrl("/api/dashboard/revenue-by-category"),
        { credentials: "include" },
      );
      if (!r.ok) throw new Error("Failed to load revenue-by-category");
      return r.json();
    },
  });

  /* ── Derive revenue amounts ──
   * Server provides per-bucket totals already. We only fall back to
   * dashboardData.fees_and_taxes when the new endpoint hasn't returned
   * yet OR has all zeros (so the cards aren't blank while waiting). */
  const amounts = useMemo(() => {
    const ft: FeesAndTaxes = dashboardData?.fees_and_taxes || {
      concession: { lak: 0, usd: 0 },
      resource: { lak: 0, usd: 0 },
      taxes: { lak: 0, usd: 0 },
    };

    const buckets = revenueByCategoryQ.data?.data?.byCategory ?? [];
    const byKey = new Map<string, number>();
    buckets.forEach((b) => byKey.set(b.key, Number(b.lak) || 0));

    const pick = (k: string, fallback: number) => {
      const v = byKey.get(k);
      return v !== undefined && v > 0 ? v : fallback;
    };

    return {
      customs: pick("customs", ft.customs?.lak ?? 0),
      taxes: pick("taxes", ft.taxes.lak),
      royalty: pick("royalty", ft.resource.lak),
      fees: pick("fees", ft.fees?.lak ?? 0),
      // New split buckets. Fall back to the legacy combined keys so the
      // cards keep working while an older API build is still serving
      // "fees" (fees+services) and "fines_others" (fines+others).
      services: pick("services", 0),
      concession: pick("concession", ft.concession.lak),
      fines: pick("fines", byKey.get("fines_others") ?? ft.fines_others?.lak ?? 0),
      others: pick("others", 0),
    };
  }, [dashboardData, revenueByCategoryQ.data]);

  /* ── Donut data ── */
  const donutData = useMemo(
    () =>
      REVENUE_CATS.map((c) => ({
        name: lo ? c.lo : c.en,
        value: (amounts as any)[c.key] as number,
        color: c.color,
      })).filter((d) => d.value > 0),
    [amounts, lo],
  );

  /* ── Bar chart data ──
   * Sorted descending so the largest category is at the top of the
   * horizontal bar chart. Empty categories (value = 0) are kept so the
   * reader can see "this category has no revenue this year" rather than
   * silently disappearing.
   *
   * `actual` is the raw LAK value (used for bar-width math and the per-card
   * source of truth — same value the 6 ລາຍຮັບພາກລັດ cards consume).
   * `displayValue` is the human-formatted string (ລ້ານ / ຕື້ / ພັນຕື້) so
   * the bar label matches the card text exactly — no more "10.96" on the
   * card next to a tiny invisible bar.
   */
  const barData = useMemo(() => {
    const total = Object.values(amounts).reduce((s, v) => s + v, 0);
    return REVENUE_CATS.map((c) => {
      const raw = (amounts as any)[c.key] as number;
      return {
        key: c.key,
        name: lo ? c.lo : c.en,
        actual: raw,
        displayValue: fmtLAKShort(raw),
        share: total > 0 ? (raw / total) * 100 : 0,
        color: c.color,
        to: c.to,
      };
    }).sort((a, b) => b.actual - a.actual);
  }, [amounts, lo]);

  /* ── Grand totals ── */
  const totalActual = useMemo(
    () => Object.values(amounts).reduce((s, v) => s + v, 0),
    [amounts],
  );

  if (isLoading) return <Skeleton />;

  return (
    <div className="space-y-4">
      {/* ── 9 cards: grand-total (left, spans both rows) + 8 revenue
          categories laid out 4-per-row on two rows. ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* ── Grand-total card — far left, spanning both card rows. Sum of
            the 8 categories, reusing `totalActual` (same source the cards
            consume). Filled indigo→violet gradient so the total reads as
            the headline of the block. ── */}
        <div className="group relative overflow-hidden rounded-[20px] p-4 lg:p-5 lg:row-span-2 flex flex-col bg-gradient-to-br from-[#4f46e5] via-[#6366f1] to-[#7c3aed] shadow-[0_8px_24px_-8px_rgba(79,70,229,0.55)] transition-all duration-200 hover:scale-[1.02]">
          {/* soft decorative glow */}
          <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />

          {/* Header row — label top-left, icon top-right (mirrors the 6 cards) */}
          <div className="relative flex items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              <p
                className={`text-[12px] font-medium text-white/85 leading-tight ${font}`}
              >
                {lo ? "ລວມລາຍຮັບທັງໝົດ" : "Total Revenue"}
              </p>
              <PeriodBadge label={periodLabel} className="mt-1 bg-white/90" />
            </div>
            <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-white/20 shrink-0 transition-transform duration-200 group-hover:scale-110">
              <CoinsIcon className="w-4 h-4 text-white" />
            </div>
          </div>

          {/* Middle block — big grand total + a full 8-category overview
              (stacked proportion bar + legend) fills the tall card. */}
          <div className="relative flex-1 flex flex-col gap-3 py-2">
            <div>
              <AnimatedLAK
                value={totalActual}
                className={`text-2xl lg:text-[26px] font-extrabold leading-tight tabular-nums text-white ${font}`}
                unitClassName="text-base font-semibold text-white/80"
              />
              <p className={`text-[10px] text-white/70 mt-1 ${font}`}>
                {lo ? "ລວມ 8 ປະເພດລາຍຮັບ" : "All 8 categories"}
                {selectedYear ? ` · ${selectedYear}` : ""}
              </p>
            </div>

            {/* Stacked proportion bar — animated segments */}
            <AnimatedProportionBar
              segments={barData.map((b) => ({
                key: b.key,
                share: b.share,
                color: b.color,
              }))}
            />

            {/* Mini sparkline — 8 category bars */}
            <AnimatedSparkline
              data={barData.map((b) => ({
                value: b.actual,
                color: b.color + "cc",
              }))}
              height={28}
              className="mt-1"
            />

            {/* Legend — all 8 categories with their share, tallest-first */}
            <div className="hidden lg:flex flex-1 flex-col justify-evenly gap-0.5">
              {barData.map((b) => (
                <div
                  key={b.key}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-full ring-1 ring-white/30"
                      style={{ background: b.color }}
                    />
                    <span
                      className={`truncate text-[10px] text-white/85 ${font}`}
                    >
                      {b.name}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-bold tabular-nums text-white ${font}`}
                    title={b.displayValue}
                  >
                    {b.share >= 1 ? Math.round(b.share) : b.share > 0 ? "<1" : 0}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {REVENUE_CATS.map((cat, catIdx) => {
          const actual = (amounts as any)[cat.key] as number;
          const sharePct =
            totalActual > 0 ? Math.round((actual / totalActual) * 100) : 0;
          const Icon = cat.icon;
          return (
            <motion.div
              key={cat.key}
              {...cardEnterVariants(catIdx)}
              role="button"
              tabIndex={0}
              onClick={() => navigate(cat.to)}
              onKeyDown={(e) => e.key === "Enter" && navigate(cat.to)}
              className={`group relative rounded-[20px] border-2 ${cat.bg} ${cat.border} p-4
                transition-all duration-200 cursor-pointer select-none
                hover:scale-[1.03] ${cat.glow}
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2`}
              style={{ "--tw-ring-color": cat.color } as React.CSSProperties}
            >
              {/* Header row — category label top-left, icon top-right.
                  Previously the icon was top-left with a duplicate
                  share-% chip at top-right; the chip was removed since
                  the same number is already shown beneath the progress
                  bar as "Share of total: N%". */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <p
                    className={`text-[12px] font-medium text-[#64748b] dark:text-[#94a3b8] leading-tight ${font}`}
                  >
                    {lo ? cat.lo : cat.en}
                  </p>
                  <PeriodBadge label={periodLabel} className="mt-1" />
                </div>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 shrink-0"
                  style={{ background: cat.color + "1a" }}
                >
                  <Icon className="w-4 h-4" style={{ color: cat.color }} />
                </div>
              </div>

              {/* Primary: LAK — share sits on the same line, right-aligned. */}
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <AnimatedLAK
                  value={actual}
                  className={`whitespace-nowrap text-sm font-extrabold leading-tight tabular-nums ${font}`}
                  unitClassName="text-[10px] font-semibold"
                  style={{ color: cat.color } as React.CSSProperties}
                />
                <p
                  className={`ml-auto shrink-0 whitespace-nowrap text-[9px] tabular-nums text-[#94a3b8] ${font}`}
                >
                  {lo ? "ສັດສ່ວນຂອງລວມ" : "Share"}: {sharePct}%
                </p>
              </div>

              {/* Animated progress bar */}
              <AnimatedProgressBar
                value={sharePct}
                color={cat.color}
                className="mt-2"
                delay={0.3 + catIdx * 0.05}
              />

              {/* Arrow hint on hover */}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <svg
                  className="w-3 h-3"
                  style={{ color: cat.color }}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                  />
                </svg>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* ── Visual Analytics: Donut + Bar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Donut: Revenue Mix */}
        <div className="lg:col-span-2 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white mb-0.5 ${font}`}
              >
                {lo ? "ສັດສ່ວນລາຍຮັບ" : "Revenue Mix"}
              </h3>
              <p className={`text-xs text-[#94a3b8] ${font}`}>
                {lo ? "% ຕາມປະເພດລາຍຮັບ" : "% by revenue type"}
              </p>
            </div>
            <PeriodBadge label={periodLabel} />
          </div>

          <div className="flex items-center justify-center">
            <PieChart width={180} height={180}>
              <Pie
                data={donutData}
                cx={90}
                cy={90}
                innerRadius={52}
                outerRadius={80}
                dataKey="value"
                paddingAngle={2}
              >
                {donutData.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => [fmtLAKShort(v), ""]}
                contentStyle={{
                  fontSize: 11,
                  borderRadius: 10,
                  fontFamily: "Noto Sans Lao, Inter, sans-serif",
                  border: "1px solid #e2e8f0",
                }}
              />
            </PieChart>
          </div>

          <div className="space-y-1.5 mt-2">
            {donutData.map((d) => {
              const sharePct =
                totalActual > 0
                  ? ((d.value / totalActual) * 100).toFixed(1)
                  : "0.0";
              return (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: d.color }}
                    />
                    <span
                      className={`text-[11px] text-[#475569] dark:text-[#94a3b8] ${font}`}
                    >
                      {d.name}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${font}`}
                    style={{ color: d.color }}
                  >
                    {sharePct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Horizontal bar list — replaces the rotated-label vertical chart.
            Each row reads top-to-bottom: category name + share %, bar with
            relative width, value at the right. Sorted descending so the
            biggest category is at the top — easier to scan at a glance and
            no longer hides small categories under one huge bar. */}
        <div className="lg:col-span-3 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3
                className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}
              >
                {lo ? "ລາຍຮັບຕາມປະເພດ" : "Revenue by Category"}
              </h3>
              <p className={`text-[11px] text-[#94a3b8] ${font}`}>
                {lo
                  ? "ຈັດລຽງຈາກຫຼາຍສຸດໄປຫາໜ້ອຍ — ຄລິກເພື່ອເບິ່ງລາຍລະອຽດ"
                  : "Sorted high to low — click to open module"}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <PeriodBadge label={periodLabel} />
              <span className={`text-[10px] text-[#94a3b8] ${font}`}>
                {lo ? "ກີບ (ປັບຫົວໜ່ວຍອັດຕະໂນມັດ)" : "LAK (auto-scaled)"}
              </span>
            </div>
          </div>

          {(() => {
            const maxVal = Math.max(...barData.map((d) => d.actual), 1);
            return (
              // Generous vertical rhythm — each row gets ~56px including
              // label + bar + spacing, so the chart card fills its column
              // height proportionally to the donut beside it. Bars bumped
              // up from h-2 (8px) → h-3 (12px) for stronger presence.
              <div className="space-y-4">
                {barData.map((d) => {
                  const pct = Math.max(
                    1.5, // floor so a non-zero value is always visible
                    Math.round((d.actual / maxVal) * 100),
                  );
                  const isEmpty = d.actual === 0;
                  return (
                    <div
                      key={d.key}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(d.to)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && navigate(d.to)
                      }
                      className="group cursor-pointer select-none"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-3 rounded-full shrink-0"
                            style={{ background: d.color }}
                          />
                          <span
                            className={`text-sm font-semibold text-[#1e293b] dark:text-[#e2e8f0] truncate group-hover:text-[#4f46e5] transition-colors ${font}`}
                          >
                            {d.name}
                          </span>
                          {d.share > 0 && (
                            <span
                              className={`text-[11px] font-medium text-[#94a3b8] tabular-nums ${font}`}
                            >
                              {d.share.toFixed(1)}%
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            isEmpty
                              ? "text-[#cbd5e1]"
                              : "text-[#1e293b] dark:text-white"
                          } ${font}`}
                          title={fmtLAKFull(d.actual)}
                        >
                          {isEmpty ? "—" : d.displayValue}
                        </span>
                      </div>
                      <AnimatedHBar
                        pct={isEmpty ? 0 : pct}
                        color={d.color}
                        delay={barData.indexOf(d) * 0.06}
                        className="group-hover:brightness-110"
                      />
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
