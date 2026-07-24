import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Bar,
  BarChart,
  Tooltip,
  Legend,
} from "recharts";
import { TrendingUpIcon } from "lucide-react";
import { useTranslation } from "@/lib/useTranslation";
import { fmtLAKShort, fmtLAKFull } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

const formatAxisLak = (value: number) => fmtLAKShort(value, 1);

/* Brand colours per user request:
 *   - Exports: green
 *   - Imports: orange
 *   - Total trade line: indigo (kept) */
const COLOR_TOTAL = "#4f46e5";
const COLOR_EXPORT = "#10b981";
const COLOR_IMPORT = "#f97316";

/* Canonical 12-month order. Used to pad the per-month datasets so the
 * X axis always shows the full year, even when some months have no
 * recorded value — empty months render as zero points/bars and the
 * eye gets a stable mental ruler from Jan to Dec. */
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const SalesCharts = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  /**
   * Year selected at the page-level filter. Rendered as a header chip
   * on each card so users see the context without needing per-card
   * filter dropdowns (those were removed at the user's request). */
  selectedYear?: number | null;
  periodLabel?: string;
}) => {
  const { t, currentLanguage } = useTranslation();
  const isLo = currentLanguage === "lo";

  /* Monthly Total Trade values — padded to all 12 months so the X
   * axis always reads Jan–Dec, even when only the first few months
   * have recorded data. Missing months render as zero. */
  const monthlyArea = useMemo(() => {
    const raw = dashboardData?.sale_summary?.total_sale_month || [];
    const byMonth = new Map<string, number>();
    raw.forEach((item: any) => {
      const monthDate = new Date(item.month + "-01");
      const name = monthDate.toLocaleDateString("en-US", { month: "short" });
      byMonth.set(name, Number(item.total_sale) || 0);
    });
    return MONTH_NAMES.map((m) => ({
      month: m,
      value: byMonth.get(m) ?? 0,
    }));
  }, [dashboardData]);

  /* Monthly Export vs Import — same 12-month padding pattern. */
  const domesticsBar = useMemo(() => {
    const raw = dashboardData?.sale_summary?.export_vs_domestics_month || [];
    const byMonth = new Map<string, { exports: number; imports: number }>();
    raw.forEach((item: any) => {
      const monthDate = new Date(item.month + "-01");
      const name = monthDate.toLocaleDateString("en-US", { month: "short" });
      byMonth.set(name, {
        exports: Number(item.export_total) || 0,
        imports: Number(item.domestic_total) || 0,
      });
    });
    return MONTH_NAMES.map((m) => ({
      month: m,
      exports: byMonth.get(m)?.exports ?? 0,
      imports: byMonth.get(m)?.imports ?? 0,
    }));
  }, [dashboardData]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SkeletonPanel className="h-[420px]" />
        <SkeletonPanel className="h-[420px]" />
      </div>
    );
  }

  /* Shared header — title + year chip, no per-card filter dropdown. */
  const cardHeader = (
    titleLo: string,
    titleEn: string,
    Icon: typeof TrendingUpIcon,
    accent: string,
  ) => (
    <div className="flex items-start justify-between gap-3 mb-5">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="size-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `${accent}1a` }}
        >
          <Icon className="size-4" style={{ color: accent }} />
        </span>
        <h2 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
          {isLo ? titleLo : titleEn}
        </h2>
      </div>
      <PeriodBadge label={periodLabel} />
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* ── Card 1: Total Trade (standard area chart) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6">
        {cardHeader(
          "ມູນຄ່າການຄ້າທັງໝົດ (ກີບ)",
          "Total Trade Value (LAK)",
          TrendingUpIcon,
          COLOR_TOTAL,
        )}
        <div className="w-full h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            {/* Standard time-series orientation: months across the X
                axis, amount on the Y. All 12 months render thanks to
                the padding above, so the X axis ruler is stable
                whether you're viewing January or December data. */}
            <AreaChart
              data={monthlyArea}
              margin={{ top: 8, left: 0, right: 8, bottom: 8 }}
            >
              <defs>
                <linearGradient id="gradientTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLOR_TOTAL} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={COLOR_TOTAL} stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                tickMargin={8}
                interval={0}
              />
              <YAxis
                type="number"
                tickFormatter={formatAxisLak}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#6B7280" }}
                width={60}
              />
              <Tooltip
                cursor={{ stroke: `${COLOR_TOTAL}40`, strokeWidth: 2 }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px -2px rgba(0, 0, 0, 0.08)",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [
                  fmtLAKFull(value),
                  isLo ? "ມູນຄ່າການຄ້າ" : "Trade value",
                ]}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={COLOR_TOTAL}
                strokeWidth={2.5}
                fill="url(#gradientTotal)"
                dot={{ r: 3, fill: "#fff", stroke: COLOR_TOTAL, strokeWidth: 2 }}
                activeDot={{
                  r: 5,
                  stroke: COLOR_TOTAL,
                  strokeWidth: 2,
                  fill: "#fff",
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Card 2: Export vs Import (standard grouped bars) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6">
        {cardHeader(
          "ມູນຄ່າສົ່ງອອກ vs ນຳເຂົ້າ",
          "Export vs Import Value",
          TrendingUpIcon,
          COLOR_EXPORT,
        )}
        <div className="w-full h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={domesticsBar}
              margin={{ top: 24, left: 0, right: 8, bottom: 8 }}
              barGap={2}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                tickMargin={8}
                interval={0}
              />
              <YAxis
                type="number"
                tickFormatter={formatAxisLak}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#6B7280" }}
                width={60}
              />
              <Tooltip
                cursor={{ fill: "rgba(0, 0, 0, 0.04)" }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px -2px rgba(0, 0, 0, 0.08)",
                  fontSize: "12px",
                }}
                formatter={(value: number, name: string) => [
                  fmtLAKFull(value),
                  name === "exports"
                    ? isLo
                      ? "ສົ່ງອອກ"
                      : "Export"
                    : isLo
                      ? "ນຳເຂົ້າ"
                      : "Import",
                ]}
              />
              <Legend
                verticalAlign="top"
                align="right"
                height={28}
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: "12px", color: "#475569" }}
                formatter={(value: string) =>
                  value === "exports"
                    ? isLo
                      ? "ສົ່ງອອກ"
                      : "Export"
                    : isLo
                      ? "ນຳເຂົ້າ"
                      : "Import"
                }
              />
              <Bar
                dataKey="exports"
                fill={COLOR_EXPORT}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Bar
                dataKey="imports"
                fill={COLOR_IMPORT}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
