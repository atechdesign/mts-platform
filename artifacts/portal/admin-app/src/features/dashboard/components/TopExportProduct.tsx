import React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useTranslation } from "@admin/lib/useTranslation";

const baseColors = [
  "#4F46E5",
  "#6B92C7",
  "#F0B429",
  "#31c656",
  "#f0854c",
  "#5ef5e1",
  "#D97B8B",
  "#8B7BC8",
  "#A0A0A0",
  "#FF6384",
  "#36A2EB",
  "#FFCE56",
  "#4BC0C0",
  "#9966FF",
  "#FF9F40",
  "#C9CBCF",
];

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const formatPercent = (value: number) => value.toFixed(1).replace(/\.0$/, "");

interface LabelProps {
  cx?: string | number;
  cy?: string | number;
  midAngle?: number;
  outerRadius?: string | number;
  percent?: number;
  payload?: {
    chartPercent?: number;
  };
  [k: string]: unknown;
}

const renderLabel = (props: LabelProps) => {
  const RADIAN = Math.PI / 180;
  const { cx, cy, midAngle, outerRadius, percent, payload } = props;
  if (
    !cx ||
    !cy ||
    midAngle === undefined ||
    !outerRadius ||
    !percent ||
    percent < 0.05
  )
    return null;
  const cxN = typeof cx === "string" ? parseFloat(cx) : cx;
  const cyN = typeof cy === "string" ? parseFloat(cy) : cy;
  const orN =
    typeof outerRadius === "string" ? parseFloat(outerRadius) : outerRadius;
  const x = cxN + orN * 0.7 * Math.cos(-midAngle * RADIAN);
  const y = cyN + orN * 0.7 * Math.sin(-midAngle * RADIAN);
  const pct = formatPercent(payload?.chartPercent ?? percent * 100);
  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={12}
      fontWeight="600"
      style={{ textShadow: "1px 1px 2px rgba(0,0,0,0.5)" }}
    >
      {pct}%
    </text>
  );
};

export const TopExportProduct = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();

  if (isLoading)
    return (
      <div className="h-96 animate-pulse bg-white rounded-[20px] border border-[#e2e8f0]" />
    );

  const products: Array<{
    code: string;
    name: string;
    total: number;
    percent: number;
  }> = dashboardData?.top_export_products || [];

  const totalPrice = products.reduce((s, p) => s + p.total, 0);

  const data = products.map(({ percent, ...product }, i) => ({
    ...product,
    sharePercent: percent,
    chartPercent: totalPrice > 0 ? (product.total / totalPrice) * 100 : 0,
    color: baseColors[i % baseColors.length],
  }));

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 w-full">
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
          {t("topExportProduct.title", "Top Export Products")}
        </h1>
      </div>

      {data.length === 0 ? (
        <p className="text-gray-400 text-sm">No data available</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pie */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-full max-w-[400px] aspect-square">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={0}
                    outerRadius="85%"
                    dataKey="total"
                    nameKey="name"
                    label={renderLabel}
                    labelLine={false}
                    isAnimationActive
                    startAngle={90}
                    endAngle={-270}
                  >
                    {data.map((e) => (
                      <Cell key={e.code} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatCurrency(Number(v))}
                    contentStyle={{
                      backgroundColor: "white",
                      border: "1px solid #e5e7eb",
                      borderRadius: "8px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="text-center mb-4">
              <div className="text-gray-600 dark:text-gray-300 text-sm font-semibold mb-1">
                {t("topExportProduct.total", "Total")}
              </div>
              <div className="text-2xl font-bold text-blue-600">
                {formatCurrency(totalPrice)}
              </div>
            </div>
          </div>

          {/* Legend */}
          <ol className="flex-1 p-1 space-y-1 flex flex-col justify-center w-full overflow-y-auto">
            {data.map((item, index) => (
              <li
                key={item.code}
                className="flex flex-row justify-between items-center text-xs"
              >
                <span className="flex items-center gap-1 truncate">
                  <span className="text-gray-400 w-4">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div
                    className="h-2 w-2 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-gray-800 dark:text-gray-200 truncate">
                    {item.name}
                  </span>
                </span>
                <p className="font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap ml-2 text-xs">
                  {formatCurrency(item.total)} ({formatPercent(item.chartPercent)}
                  %)
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
