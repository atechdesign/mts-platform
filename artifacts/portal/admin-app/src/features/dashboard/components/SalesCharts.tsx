import React, { useMemo, useState } from "react";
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
} from "recharts";
import { TrendingUp, BarChart3 } from "lucide-react";
import { useTranslation } from "@admin/lib/useTranslation";
import { formatNumber } from "@admin/lib/utils";

const formatYAxis = (value: number) => {
  if (value >= 1000000000) return `$${(value / 1000000000).toFixed(0)}B`;
  if (value >= 1000000) return `$${(value / 1000000).toFixed(0)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
  return `$${formatNumber(value)}`;
};

export const SalesCharts = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t, currentLanguage } = useTranslation();
  const isLo = currentLanguage === "lo";
  const [totalSaleFilter, setTotalSaleFilter] = useState("ytd");
  const [domesticsFilter, setDomesticsFilter] = useState("ytd");

  const monthlyArea = useMemo(() => {
    const raw = dashboardData?.sale_summary?.total_sale_month || [];
    return raw.map((item: any) => {
      const monthDate = new Date(item.month + "-01");
      const monthName = monthDate.toLocaleDateString("en-US", {
        month: "short",
      });
      return { month: monthName, value: item.total_sale || 0 };
    });
  }, [dashboardData]);

  const domesticsBar = useMemo(() => {
    const raw = dashboardData?.sale_summary?.export_vs_domestics_month || [];
    return raw.map((item: any) => {
      const monthDate = new Date(item.month + "-01");
      const monthName = monthDate.toLocaleDateString("en-US", {
        month: "short",
      });
      return {
        month: monthName,
        exports: item.export_total || 0,
        imports: item.domestic_total || 0,
      };
    });
  }, [dashboardData]);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-64 bg-white rounded-xl"></div>
        <div className="h-64 bg-white rounded-xl"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Total Sale Chart */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 w-full relative">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
              {t("totalSaleValue", "Total Trade Value (USD)")}
            </h1>
            <TrendingUp className="text-[#4F46E5] w-5 h-5" />
          </div>
          <select
            value={totalSaleFilter}
            onChange={(e) => setTotalSaleFilter(e.target.value)}
            className="w-full sm:w-auto p-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-[#1a1d2e] text-gray-700 dark:text-gray-200"
          >
            <option value="ytd">{t("yearToDate", "Year to Date")}</option>
            <option value="monthly">{t("monthly", "Monthly")}</option>
            <option value="quarterly">{t("quarterly", "Quarterly")}</option>
          </select>
        </div>

        <section className="flex items-center gap-2 mb-4">
          <div className="h-3 w-3 bg-[#4F46E5] rounded-md"></div>
          <p className="text-sm text-gray-500">
            {t("totalSaleValue", "Total Trade Value")}
          </p>
        </section>

        <div className="w-full h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={monthlyArea}
              margin={{ top: 10, left: 10, right: 10, bottom: 10 }}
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
                tick={{ fontSize: 12, fill: "#6B7280" }}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxis}
                tick={{ fontSize: 12, fill: "#6B7280" }}
                width={50}
                tickMargin={10}
              />
              <Tooltip
                cursor={{ stroke: "rgba(79, 70, 229, 0.2)", strokeWidth: 2 }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "none",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value: number) => [
                  `$${value.toLocaleString()}`,
                  isLo ? "ມູນຄ່າການຄ້າ" : "Trade Value",
                ]}
              />
              <Area
                type="linear"
                dataKey="value"
                stroke="#4F46E5"
                strokeWidth={2}
                fillOpacity={0.6}
                fill="url(#gradientSales)"
                dot={false}
                activeDot={{
                  r: 4,
                  stroke: "#4F46E5",
                  strokeWidth: 2,
                  fill: "#fff",
                }}
              />
              <defs>
                <linearGradient id="gradientSales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity={0.05} />
                </linearGradient>
              </defs>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Domestics Sale vs Export Bar Chart */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 w-full relative">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
              {t("domesticsale.title", "Export vs Import Value")}
            </h1>
            <BarChart3 className="text-[#3B82F6] w-5 h-5" />
          </div>
          <select
            value={domesticsFilter}
            onChange={(e) => setDomesticsFilter(e.target.value)}
            className="w-full sm:w-auto p-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-[#1a1d2e] text-gray-700 dark:text-gray-200"
          >
            <option value="ytd">
              {t("domesticsale.filters.yearToDate", "Year to Date")}
            </option>
            <option value="monthly">
              {t("domesticsale.filters.monthly", "Monthly")}
            </option>
            <option value="quarterly">
              {t("domesticsale.filters.quarterly", "Quarterly")}
            </option>
          </select>
        </div>

        <section className="flex items-center gap-4 mb-4">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 bg-[#6366F1] rounded-sm"></div>
            <p className="text-sm text-gray-500">
              {t("domesticsale.chart.exports", "Exports")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 bg-[#3B82F6] rounded-sm"></div>
            <p className="text-sm text-gray-500">
              {t("domesticsale.chart.domesticSales", "Imports")}
            </p>
          </div>
        </section>

        <div className="w-full h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={domesticsBar}
              margin={{ top: 10, left: 10, right: 10, bottom: 10 }}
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
                tick={{ fontSize: 12, fill: "#6B7280" }}
                tickMargin={10}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={formatYAxis}
                width={60}
                tick={{ fontSize: 12, fill: "#6B7280" }}
                tickMargin={10}
              />
              <Tooltip
                cursor={{ fill: "rgba(0, 0, 0, 0.05)" }}
                contentStyle={{
                  borderRadius: "8px",
                  border: "none",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value: number, name: string) => [
                  `$${value.toLocaleString()}`,
                  name === "exports"
                    ? isLo
                      ? "ສົ່ງອອກ"
                      : "Exports"
                    : isLo
                      ? "ນຳເຂົ້າ"
                      : "Imports",
                ]}
              />
              <Bar
                dataKey="exports"
                fill="#6366F1"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
              <Bar
                dataKey="imports"
                fill="#3B82F6"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
