import React from "react";
import { ArrowUpRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useTranslation } from "@/lib/useTranslation";

interface TooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      company: string;
      concessions: number;
      naturalResourceFee: number;
      otherTaxes: number;
      total: number;
    };
  }>;
  label?: string;
}

const fmtBillionKip = (v: number, isLo: boolean) =>
  isLo ? `${v.toFixed(2)} ຕື້ກີບ` : `${v.toFixed(2)}B LAK`;

const CustomTooltip = ({ active, payload, label }: TooltipProps) => {
  const { t, currentLanguage } = useTranslation();
  const isLo = currentLanguage === "lo";
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white dark:bg-[#1a1d2e] p-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-[12px] text-sm max-w-[280px]">
      <p className="font-medium text-gray-900 dark:text-white mb-2 truncate">
        {label}
      </p>
      <div className="space-y-1">
        <p className="text-xs">
          <span className="inline-block w-3 h-3 bg-[#5B5FED] rounded mr-2" />
          {t("chartTaxesFee.tooltip.concessions", "Concessions")}:{" "}
          <span className="font-semibold">{fmtBillionKip(d.concessions, isLo)}</span>
        </p>
        <p className="text-xs">
          <span className="inline-block w-3 h-3 bg-[#3B82F6] rounded mr-2" />
          {t("chartTaxesFee.tooltip.naturalResourceFee", "Resource Fee")}:{" "}
          <span className="font-semibold">
            {fmtBillionKip(d.naturalResourceFee, isLo)}
          </span>
        </p>
        <p className="text-xs">
          <span className="inline-block w-3 h-3 bg-[#FF9500] rounded mr-2" />
          {t("chartTaxesFee.tooltip.otherTaxes", "Other Taxes")}:{" "}
          <span className="font-semibold">{fmtBillionKip(d.otherTaxes, isLo)}</span>
        </p>
        <p className="text-xs font-bold border-t border-gray-200 pt-1 mt-1">
          {t("chartTaxesFee.tooltip.total", "Total")}:{" "}
          <span className="font-semibold">{fmtBillionKip(d.total, isLo)}</span>
        </p>
      </div>
    </div>
  );
};

export const ChartTaxesFee = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t, currentLanguage } = useTranslation();

  if (isLoading)
    return (
      <div className="h-96 animate-pulse bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]" />
    );

  const chartData = (dashboardData?.chart_taxes_fee || []).map((d: any) => ({
    ...d,
    companyShort:
      d.company?.length > 28 ? d.company.slice(0, 28) + "…" : d.company,
  }));

  const maxVal = Math.max(...chartData.map((d: any) => d.total), 1);

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 space-y-3">
      <div className="flex items-center gap-1">
        <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          {t("chartTaxesFee.title", "Taxes & Fees by Company")}
        </h2>
        <ArrowUpRight className="h-3 w-3 text-[#3C9EFB] flex-shrink-0" />
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4">
        {[
          {
            color: "#5B5FED",
            label: t("chartTaxesFee.legend.concessions", "Concession Fee"),
          },
          {
            color: "#3B82F6",
            label: t("chartTaxesFee.legend.naturalResourceFee", "Resource Fee"),
          },
          {
            color: "#FF9500",
            label: t("chartTaxesFee.legend.otherTaxes", "Other Taxes"),
          },
        ].map((l) => (
          <div key={l.color} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded"
              style={{ backgroundColor: l.color }}
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {l.label}
            </span>
          </div>
        ))}
        <span className="text-sm font-medium text-gray-500 ml-auto">
          {t("chartTaxesFee.unit", "B (LAK)")}
        </span>
      </div>

      {chartData.length === 0 ? (
        <p className="text-gray-400 text-sm">No data available</p>
      ) : (
        <div className="w-full overflow-x-auto">
          <div
            style={{ minWidth: Math.max(chartData.length * 110, 700) + "px" }}
          >
            <ResponsiveContainer width="100%" height={500}>
              <BarChart
                data={chartData}
                barCategoryGap="20%"
                margin={{ top: 10, right: 20, left: 10, bottom: 130 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="companyShort"
                  tick={{ fontSize: 11, fill: "#6B7280" }}
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={140}
                  axisLine={{ stroke: "#E5E7EB" }}
                  tickLine={{ stroke: "#E5E7EB" }}
                />
                <YAxis
                  domain={[0, maxVal * 1.1]}
                  tick={{ fontSize: 11, fill: "#6B7280" }}
                  tickFormatter={(v) =>
                    currentLanguage === "lo"
                      ? `${v.toFixed(1)} ຕື້`
                      : `${v.toFixed(1)}B`
                  }
                  axisLine={{ stroke: "#E5E7EB" }}
                  tickLine={{ stroke: "#E5E7EB" }}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: "rgba(0,0,0,0.05)" }}
                />
                <Bar
                  dataKey="otherTaxes"
                  stackId="a"
                  fill="#FF9500"
                  radius={[0, 0, 4, 4]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="naturalResourceFee"
                  stackId="a"
                  fill="#007AFF"
                  maxBarSize={40}
                />
                <Bar
                  dataKey="concessions"
                  stackId="a"
                  fill="#4F46E5"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
