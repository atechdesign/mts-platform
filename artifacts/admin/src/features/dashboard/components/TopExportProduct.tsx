import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useLocation } from "wouter";
import { ArrowRightIcon, SparklesIcon } from "lucide-react";
import { useTranslation } from "@/lib/useTranslation";
import { fmtLAKShort, fmtLAKFull } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

/* ── Palette ──
 * Vibrant colours for the top minerals, falling back to soft slate
 * for ranks 7+. The donut still reads cleanly because each slice
 * inherits its colour from this list (cyclic). */
const TOP_COLORS = [
  "#4F46E5", // indigo — rank 1
  "#0EA5E9", // sky — rank 2
  "#F59E0B", // amber — rank 3
  "#10B981", // emerald — rank 4
  "#EF4444", // red — rank 5
  "#8B5CF6", // violet — rank 6
  "#14B8A6", // teal
  "#F97316", // orange
  "#EC4899", // pink
  "#6366F1", // indigo-2
];

const formatCurrencyTooltip = (value: number) => fmtLAKFull(value);
const formatCurrencyShort = (value: number) => fmtLAKShort(value, 2);
const formatPercent = (value: number) => value.toFixed(1).replace(/\.0$/, "");

/* Customs declares quantity in UN/ECE unit codes. Map the ones that
 * actually appear in the export data to friendly symbols; anything
 * unmapped falls back to the raw code. */
const UNIT_LABEL: Record<string, string> = {
  KGM: "kg",
  NAR: "units",
  MTQ: "m³",
  PCS: "pcs",
  LTR: "L",
  SET: "set",
  PRS: "pairs",
};
const unitLabel = (unit: string) => UNIT_LABEL[unit] ?? unit ?? "";

const compactQuantity = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
const fullQuantity = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/* Quantities run into the billions of kg, so the cell shows a compact
 * value (e.g. "10.86B kg") with the exact figure in the tooltip. */
const formatQuantityShort = (qty: number, unit: string) => {
  if (!qty) return "—";
  const u = unitLabel(unit);
  return u ? `${compactQuantity.format(qty)} ${u}` : compactQuantity.format(qty);
};
const formatQuantityFull = (qty: number, unit: string) => {
  if (!qty) return "—";
  const u = unitLabel(unit);
  return u ? `${fullQuantity.format(qty)} ${u}` : fullQuantity.format(qty);
};

interface NormalizedRow {
  key: string;
  code: string;
  name: string;
  total: number;
  share: number;
  color: string;
  quantity: number;
  unit: string;
}

export const TopExportProduct = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  const { t, currentLanguage } = useTranslation();
  const lo = currentLanguage === "lo";
  const [, setLoc] = useLocation();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const products: Array<{
    code: string;
    name: string;
    total: number;
    percent: number;
    quantity: number;
    unit: string;
  }> = dashboardData?.top_export_products || [];

  const totalPrice = useMemo(
    () => products.reduce((s, p) => s + p.total, 0),
    [products],
  );

  /* All minerals — no Others rollup.
   *
   * Earlier iterations collapsed ranks 6+ into an aggregated "Other
   * Minerals" row to keep the donut clean, but the user wants the
   * table to surface every individual mineral and scroll past the
   * default 6 visible rows. The donut now shows every slice too —
   * small slices remain readable thanks to the unified colour palette. */
  const rows: NormalizedRow[] = useMemo(() => {
    if (!products.length) return [];
    return products.map((p, i) => ({
      key: p.code || `row-${i}`,
      code: p.code,
      name: p.name,
      total: p.total,
      share: totalPrice > 0 ? (p.total / totalPrice) * 100 : 0,
      color: TOP_COLORS[i % TOP_COLORS.length],
      quantity: p.quantity ?? 0,
      unit: p.unit ?? "",
    }));
  }, [products, totalPrice]);

  const lonelyLeaderShare = rows[0]?.share ?? 0;
  const insightText = useMemo(() => {
    if (!rows.length) return null;
    const leader = rows[0];
    if (lonelyLeaderShare >= 60) {
      return {
        lo: `${leader.name} ມີສັດສ່ວນສູງຜິດປົກກະຕິ ${formatPercent(lonelyLeaderShare)}% — ຄວນກວດປະຫວັດການອະນຸມັດ`,
        en: `${leader.name} dominates with ${formatPercent(lonelyLeaderShare)}% share — review approval history`,
      };
    }
    return {
      lo: `ສາມອັນດັບສູງສຸດກວມເອົາ ${formatPercent(rows.slice(0, 3).reduce((s, r) => s + r.share, 0))}% ຂອງມູນຄ່າສົ່ງອອກທັງໝົດ`,
      en: `Top 3 minerals account for ${formatPercent(rows.slice(0, 3).reduce((s, r) => s + r.share, 0))}% of total export value`,
    };
  }, [rows, lonelyLeaderShare]);

  if (isLoading) return <SkeletonPanel className="h-96" />;

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 w-full">
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
            {t("topExportProduct.title", "Mineral Export Composition")}
          </h2>
        </div>
        <PeriodBadge label={periodLabel} />
      </div>

      {rows.length === 0 ? (
        <p className="text-gray-400 text-sm">No data available</p>
      ) : (
        <>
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
                      formatter={(v) => formatCurrencyTooltip(Number(v))}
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
              {/* Centre label — total LAK */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[11px] text-[#94a3b8] mb-0.5">
                  {t("topExportProduct.total", "Total")}
                </span>
                <span
                  className="text-xl font-extrabold text-[#1e293b] dark:text-white tabular-nums"
                  title={fmtLAKFull(totalPrice)}
                >
                  {formatCurrencyShort(totalPrice)}
                </span>
              </div>
            </div>

            {/* ── Side data table ──
                Default ~6 rows visible (each row ≈ 44px → cap at
                280px). The container scrolls internally so the user
                can browse ranks 7+ without resizing the dashboard. */}
            <div className="w-full flex flex-col">
              {/* Header + body live in ONE table so every column shares
                  the exact same width. (Two separate tables compute auto
                  widths independently — the long value/quantity cells
                  made the body columns wider than the short header
                  labels, so the header titles drifted out of alignment.)
                  The header row is pinned with position:sticky inside the
                  scroll container; height clips to ~6 rows so the
                  partially-clipped next row hints there's more below. */}
              <div
                className="relative max-h-[280px] overflow-y-scroll pr-1 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#cbd5e1] [&::-webkit-scrollbar-thumb]:rounded-full"
                data-testid="mineral-export-table-scroll"
              >
                <table className="w-full text-xs">
                  {/* Sticky header — background + bottom border live on the
                      cells (not the row) so they survive scrolling. */}
                  <thead className="sticky top-0 z-10">
                    <tr className="text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">
                      <th className="text-left py-2 px-2 w-[28px] bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]" />
                      <th className="text-left py-2 px-2 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        {t("topExportProduct.colMineral", "Mineral Type")}
                      </th>
                      <th className="text-right py-2 px-2 whitespace-nowrap w-[96px] bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        {t("topExportProduct.colQuantity", "Quantity")}
                      </th>
                      <th className="text-right py-2 px-2 whitespace-nowrap bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        {t("topExportProduct.colValue", "Value")}
                      </th>
                      <th className="text-right py-2 px-2 whitespace-nowrap w-[68px] bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        {t("topExportProduct.colShare", "Share")}
                      </th>
                    </tr>
                  </thead>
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
                          {/* Rank + colour swatch */}
                          <td className="py-2 px-2 align-middle w-[28px]">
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
                          {/* Mineral type — already shortened by
                              shortenMineralName at the data layer. */}
                          <td className="py-2 px-2 align-middle">
                            <span
                              className="block truncate text-xs text-[#1e293b] dark:text-gray-200"
                              title={row.name}
                            >
                              {row.name}
                            </span>
                          </td>
                          <td
                            className="py-2 px-2 text-right text-[#475569] dark:text-gray-300 tabular-nums whitespace-nowrap w-[96px]"
                            title={formatQuantityFull(row.quantity, row.unit)}
                          >
                            {formatQuantityShort(row.quantity, row.unit)}
                          </td>
                          <td
                            className="py-2 px-2 text-right font-semibold text-[#1e293b] dark:text-gray-100 tabular-nums whitespace-nowrap"
                            title={fmtLAKFull(row.total)}
                          >
                            {formatCurrencyShort(row.total)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap w-[68px]">
                            <span
                              className="font-semibold"
                              style={{ color: row.color }}
                            >
                              {formatPercent(row.share)}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {rows.length > 6 && (
                <p className="text-[10px] text-[#94a3b8] mt-2 text-right">
                  {rows.length}{" "}
                  {currentLanguage === "lo"
                    ? "ລາຍການ — ເລື່ອນເພື່ອເບິ່ງເພີ່ມ"
                    : "items — scroll for more"}
                </p>
              )}
            </div>
          </div>

          {/* ── Insight + View-all CTA ── */}
          <div className="mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row sm:items-center gap-3">
            {insightText && (
              <div className="flex items-start gap-2 flex-1 min-w-0 rounded-xl bg-[#eef2ff]/60 dark:bg-[#1e1b4b]/30 border border-[#c7d2fe] dark:border-[#312e5f]/60 dark:border-[#3730a3]/30 px-3 py-2">
                <SparklesIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#475569] dark:text-[#cbd5e1] leading-snug">
                  <span className="font-semibold text-[#4f46e5] mr-1">
                    {t("topExportProduct.aiInsight", "Insight")}:
                  </span>
                  {lo ? insightText.lo : insightText.en}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setLoc("/customs")}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] text-[#4f46e5] text-xs font-semibold transition-colors shrink-0"
              data-testid="btn-view-all-export-transactions"
            >
              {t("topExportProduct.viewAll", "View All Transactions")}
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
