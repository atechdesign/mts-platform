import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "@/lib/useTranslation";

const formatNumber = (value: number | string): string => {
  const v = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(v)) return `${value ?? "—"} LAK`;
  if (v >= 1_000_000_000)
    return `${(v / 1_000_000_000).toFixed(2)}B LAK`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M LAK`;
  return v.toLocaleString() + " LAK";
};

export const ConcessionFeePayer = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();
  const [productFilter, setProductFilter] = useState("all-product");

  if (isLoading)
    return (
      <div className="h-80 animate-pulse bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]" />
    );

  const payers: Array<{ rank: number; name: string; total: number }> =
    dashboardData?.top_concession_payers || [];

  const totalPaid = payers.reduce((s, p) => s + p.total, 0);
  const max = Math.max(...payers.map((p) => p.total), 1);

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
            {t("concessionFeePayer.title", "Top Concession Fee Payers")}
          </h2>
          <ArrowUpRight className="h-3 w-3 text-[#4F46E5] flex-shrink-0" />
        </div>
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="w-full sm:w-auto p-2 text-sm border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-[#1a1d2e] text-gray-700 dark:text-gray-200"
        >
          <option value="all-product">
            {t("concessionFeePayer.filters.allProduct", "All Products")}
          </option>
          <option value="mining">
            {t("concessionFeePayer.filters.mining", "Mining")}
          </option>
          <option value="concession">
            {t("concessionFeePayer.filters.concession", "Concession")}
          </option>
        </select>
      </div>

      {/* Total */}
      <div className="flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 pb-3">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("concessionFeePayer.totalPaid", "Total Paid")}:
        </span>
        <span className="text-lg font-bold text-[#5B5FED]">
          {formatNumber(totalPaid)}
        </span>
      </div>

      {payers.length === 0 ? (
        <p className="text-gray-400 text-sm">No data available</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-medium text-gray-500">
            {t("concessionFeePayer.valueInUSD", "Value (LAK)")}
          </p>
          {payers.map((payer) => (
            <div key={payer.rank} className="flex flex-col">
              <div className="flex justify-between items-center mb-1 text-xs">
                <div className="flex items-center gap-2 truncate">
                  <span className="text-gray-400 w-5 font-semibold">
                    {payer.rank}
                  </span>
                  <span className="truncate text-gray-700 dark:text-gray-300 font-medium">
                    {payer.name}
                  </span>
                </div>
                <span className="font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap ml-2">
                  {formatNumber(payer.total)}
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-gray-800 rounded h-6">
                <div
                  className="h-6 rounded"
                  style={{
                    width: `${Math.min((payer.total / max) * 100, 100)}%`,
                    background: "linear-gradient(to right, #5B5FEDcc, #6366F1)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
