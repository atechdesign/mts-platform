import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { GemIcon, TrendingUpIcon } from "lucide-react";
import { useTranslation } from "@/lib/useTranslation";
import { fmtLAKShort, fmtLAKFull } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

/* Palette — same 10-colour cyclic accent set used on the Mineral
 * Export Composition card so the two mineral views share a visual
 * language. */
const COLORS = [
  "#4F46E5",
  "#0EA5E9",
  "#F59E0B",
  "#10B981",
  "#EF4444",
  "#8B5CF6",
  "#14B8A6",
  "#F97316",
  "#EC4899",
  "#6366F1",
];

const formatPercent = (v: number) => v.toFixed(1).replace(/\.0$/, "");

type MineralRevenueItem = {
  id: number;
  label: string;
  taxes: number;
  royalty: number;
  concession: number;
  otherRevenue: number;
  total: number;
  sharePercentage: number;
};

interface NormalizedRow {
  key: string;
  name: string;
  total: number;
  share: number;
  color: string;
  /** Pure revenue = taxes + royalty + concession (excludes fees/fines). */
  revenue: number;
  /** Share of this mineral's revenue against the sum of every
   * mineral's revenue. Lets the user compare which mineral is the
   * biggest revenue contributor vs the biggest fine contributor. */
  revenueShare: number;
  /** Fees + fines bucket from the API (otherRevenue). */
  fines: number;
  finesShare: number;
}

export const MineralMovementCard = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  const { t } = useTranslation();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const revenueData: MineralRevenueItem[] =
    dashboardData?.mineral_revenue_breakdown || [];

  const totalRevenue = useMemo(
    () => revenueData.reduce((s, p) => s + (p.total || 0), 0),
    [revenueData],
  );

  // Sum of pure revenue (taxes + royalty + concession) and sum of
  // fines (otherRevenue) across every mineral — used as denominators
  // for the per-row Revenue % and Fines % columns.
  const totalRevenueOnly = useMemo(
    () =>
      revenueData.reduce(
        (s, p) => s + (p.taxes || 0) + (p.royalty || 0) + (p.concession || 0),
        0,
      ),
    [revenueData],
  );
  const totalFines = useMemo(
    () => revenueData.reduce((s, p) => s + (p.otherRevenue || 0), 0),
    [revenueData],
  );

  // One row per mineral, ordered by total descending. Share is
  // recomputed off the local total so the percentages always add up
  // to ~100 regardless of what `sharePercentage` arrived as on the
  // API row.
  const rows: NormalizedRow[] = useMemo(() => {
    if (!revenueData.length) return [];
    const sorted = [...revenueData].sort((a, b) => b.total - a.total);
    return sorted.map((m, i) => {
      const revenue =
        (m.taxes || 0) + (m.royalty || 0) + (m.concession || 0);
      const fines = m.otherRevenue || 0;
      return {
        key: `${m.id}-${m.label}`,
        name: m.label,
        total: m.total,
        share: totalRevenue > 0 ? (m.total / totalRevenue) * 100 : 0,
        color: COLORS[i % COLORS.length],
        revenue,
        revenueShare:
          totalRevenueOnly > 0 ? (revenue / totalRevenueOnly) * 100 : 0,
        fines,
        finesShare: totalFines > 0 ? (fines / totalFines) * 100 : 0,
      };
    });
  }, [revenueData, totalRevenue, totalRevenueOnly, totalFines]);

  if (isLoading) {
    return <SkeletonPanel className="h-96" />;
  }

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 space-y-5">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-7 rounded-lg bg-[#eef2ff] dark:bg-[#1e1b4b]/40 flex items-center justify-center shrink-0">
            <GemIcon className="size-4 text-[#4f46e5]" />
          </span>
          <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
            {t(
              "mineralMovementCard.title",
              "Revenue & Violations by Mineral",
            )}
          </h2>
        </div>
        <PeriodBadge label={periodLabel} />
      </div>

      {/* ── Overview strip — three KPIs reframed as money totals:
          combined Revenue+Fines (overall scale), pure mineral Revenue
          (taxes+royalty+concession), and pure mineral Fines. Lets the
          user immediately see how much of the activity is value-generating
          vs. enforcement. */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#dbeafe] bg-[#eff6ff] px-3 py-2.5">
          <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wide">
            {t(
              "mineralMovementCard.statCombined",
              "Total Revenue & Fines",
            )}
          </p>
          <p
            className="text-sm font-extrabold text-[#2563eb] mt-1 tabular-nums"
            title={fmtLAKFull(totalRevenueOnly + totalFines)}
          >
            {fmtLAKShort(totalRevenueOnly + totalFines)}
          </p>
        </div>
        <div className="rounded-xl border border-[#dcfce7] bg-[#f0fdf4] px-3 py-2.5">
          <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wide">
            {t(
              "mineralMovementCard.statRevenueOnly",
              "Revenue from Minerals",
            )}
          </p>
          <p
            className="text-sm font-extrabold text-[#059669] mt-1 tabular-nums"
            title={fmtLAKFull(totalRevenueOnly)}
          >
            {fmtLAKShort(totalRevenueOnly)}
          </p>
        </div>
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5">
          <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wide">
            {t(
              "mineralMovementCard.statFinesOnly",
              "Fines from Minerals",
            )}
          </p>
          <p
            className="text-sm font-extrabold text-[#dc2626] mt-1 tabular-nums"
            title={fmtLAKFull(totalFines)}
          >
            {fmtLAKShort(totalFines)}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-gray-400 text-sm">
          {t("noDataAvailable", "No data available")}
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-6 items-center">
          {/* ── Donut chart with centre total ── */}
          <div className="relative flex items-center justify-center">
            <div className="w-full max-w-[320px] aspect-square">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rows}
                    cx="50%"
                    cy="50%"
                    innerRadius="62%"
                    outerRadius="88%"
                    dataKey="total"
                    nameKey="name"
                    paddingAngle={1.5}
                    stroke="white"
                    strokeWidth={2}
                    isAnimationActive
                    startAngle={90}
                    endAngle={-270}
                    onMouseEnter={(d: any) => setActiveKey(d?.key ?? null)}
                    onMouseLeave={() => setActiveKey(null)}
                  >
                    {rows.map((row) => (
                      <Cell
                        key={row.key}
                        fill={row.color}
                        fillOpacity={
                          activeKey && activeKey !== row.key ? 0.35 : 1
                        }
                        style={{ transition: "fill-opacity 0.15s ease" }}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => fmtLAKFull(v)}
                    contentStyle={{
                      backgroundColor: "white",
                      border: "1px solid #e5e7eb",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* Centre label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[11px] text-[#94a3b8] mb-0.5">
                {t("mineralMovementCard.statRevenue", "Total Revenue")}
              </span>
              <span
                className="text-xl font-extrabold text-[#1e293b] dark:text-white tabular-nums"
                title={fmtLAKFull(totalRevenue)}
              >
                {fmtLAKShort(totalRevenue)}
              </span>
            </div>
          </div>

          {/* ── Scrollable side data table ──
              5 columns: # / Mineral name / Revenue+% / Fines+% /
              Grand Total+share. Revenue % is computed against all-
              mineral revenue; Fines % against all-mineral fines.
              The 3 amount columns share equal width via the colgroup
              so numbers line up vertically for visual scanning. */}
          <div className="w-full flex flex-col">
            {/* Sticky header */}
            <table className="w-full text-xs table-fixed">
              <colgroup>
                <col style={{ width: "32px" }} />
                <col style={{ width: "26%" }} />
                <col style={{ width: "24%" }} />
                <col style={{ width: "24%" }} />
                <col style={{ width: "26%" }} />
              </colgroup>
              <thead>
                <tr className="text-[10px] font-semibold uppercase tracking-wide text-[#64748b] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left py-2 px-2" />
                  <th className="text-left py-2 px-2">
                    {t("mineralMovementCard.colMineral", "Mineral Type")}
                  </th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">
                    {t("mineralMovementCard.colRevenue", "Revenue")}
                  </th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">
                    {t("mineralMovementCard.colFines", "Fines")}
                  </th>
                  <th className="text-right py-2 px-2 whitespace-nowrap">
                    {t(
                      "mineralMovementCard.colGrandTotal",
                      "Grand Total",
                    )}
                  </th>
                </tr>
              </thead>
            </table>
            {/* Scroll body — ~6 rows visible, custom scrollbar always
                on so the affordance is unmistakable. */}
            <div
              className="relative max-h-[280px] overflow-y-scroll pr-1 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#cbd5e1] [&::-webkit-scrollbar-thumb]:rounded-full"
              data-testid="mineral-revenue-table-scroll"
            >
              <table className="w-full text-xs table-fixed">
                <colgroup>
                  <col style={{ width: "32px" }} />
                  <col style={{ width: "26%" }} />
                  <col style={{ width: "24%" }} />
                  <col style={{ width: "24%" }} />
                  <col style={{ width: "26%" }} />
                </colgroup>
                <tbody>
                  {rows.map((row, idx) => {
                    const isActive = activeKey === row.key;
                    return (
                      <tr
                        key={row.key}
                        onMouseEnter={() => setActiveKey(row.key)}
                        onMouseLeave={() => setActiveKey(null)}
                        className={`border-b border-[#f1f5f9] dark:border-[#1e293b] last:border-b-0 transition-colors cursor-default ${isActive ? "bg-[#f8fafc] dark:bg-[#12141f]" : ""}`}
                      >
                        <td className="py-2 px-2 align-middle">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[#94a3b8] tabular-nums w-[14px]">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ background: row.color }}
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2 align-middle">
                          <span
                            className="block truncate text-xs text-[#1e293b] dark:text-gray-200"
                            title={row.name}
                          >
                            {row.name}
                          </span>
                        </td>
                        {/* Pure revenue + share of all-mineral revenue */}
                        <td className="py-2 px-2 text-right whitespace-nowrap align-middle">
                          <div
                            className="font-semibold text-[#059669] tabular-nums leading-tight"
                            title={fmtLAKFull(row.revenue)}
                          >
                            {row.revenue > 0
                              ? fmtLAKShort(row.revenue)
                              : "—"}
                          </div>
                          <div className="text-[10px] font-semibold tabular-nums leading-tight text-[#059669]/80">
                            {formatPercent(row.revenueShare)}%
                          </div>
                        </td>
                        {/* Fines + share of all-mineral fines */}
                        <td className="py-2 px-2 text-right whitespace-nowrap align-middle">
                          <div
                            className="font-semibold text-[#dc2626] tabular-nums leading-tight"
                            title={fmtLAKFull(row.fines)}
                          >
                            {row.fines > 0 ? fmtLAKShort(row.fines) : "—"}
                          </div>
                          <div className="text-[10px] font-semibold tabular-nums leading-tight text-[#dc2626]/80">
                            {formatPercent(row.finesShare)}%
                          </div>
                        </td>
                        {/* Grand total (Revenue + Fines) + overall share% */}
                        <td className="py-2 px-2 text-right whitespace-nowrap align-middle">
                          <div
                            className="font-semibold text-[#1e293b] dark:text-gray-100 tabular-nums leading-tight"
                            title={fmtLAKFull(row.total)}
                          >
                            {fmtLAKShort(row.total)}
                          </div>
                          <div
                            className="text-[10px] font-semibold tabular-nums leading-tight"
                            style={{ color: row.color }}
                          >
                            {formatPercent(row.share)}%
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {rows.length > 6 && (
              <p className="text-[10px] text-[#94a3b8] mt-2 text-right">
                {rows.length} {t("mineralMovementCard.statMinerals", "Minerals")}{" "}
                — scroll for more
              </p>
            )}
          </div>
        </div>
      )}

      {/* Small touch — also link back to the same "where this comes
          from" hint the original card had. */}
      <p className="text-[10px] text-[#94a3b8] flex items-center gap-1">
        <TrendingUpIcon className="size-3" />
        {t(
          "mineralMovementCard.subtitle",
          "Taxes, royalty, concession, fees and fines",
        )}
      </p>
    </div>
  );
};
