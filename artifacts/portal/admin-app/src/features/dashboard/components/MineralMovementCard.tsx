import React from "react";
import { ArrowUpRight } from "lucide-react";
import { useTranslation } from "@admin/lib/useTranslation";

const fmtLakShort = (value: number): string => {
  if (value >= 1_000_000_000_000) {
    return `${(value / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  return value.toLocaleString("en-US");
};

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

export const MineralMovementCard = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="h-96 animate-pulse bg-white rounded-[20px] border border-[#e2e8f0]" />
    );
  }

  const revenueData: MineralRevenueItem[] =
    dashboardData?.mineral_revenue_breakdown || [];

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6 space-y-3">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
          {t(
            "mineralMovementCard.title",
            "Revenue Breakdown by Mineral / Category",
          )}
        </h2>
      </div>

      {revenueData.length === 0 ? (
        <p className="text-gray-400 text-sm">{t("noDataAvailable", "No data available")}</p>
      ) : (
        <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-[12px] overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#1a1d2e] border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              {t(
                "mineralMovementCard.subtitle",
                "Taxes, royalty, concession, fees and fines",
              )}
            </h3>
            <ArrowUpRight className="h-3 w-3 text-[#4F46E5]" />
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-[980px] w-full text-sm">
              <thead className="bg-gray-50 dark:bg-[#151728]">
                <tr>
                  <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 w-10">
                    #
                  </th>
                  <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 min-w-[220px]">
                    {t(
                      "mineralMovementCard.table.product",
                      "Mineral / Category",
                    )}
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t("mineralMovementCard.table.taxes", "Taxes")}
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t("mineralMovementCard.table.royalty", "Royalty")}
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t("mineralMovementCard.table.concession", "Concession")}
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t(
                      "mineralMovementCard.table.otherRevenue",
                      "Fees + Fines",
                    )}
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {t("mineralMovementCard.table.total", "Total")}
                  </th>
                  <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 min-w-[180px]">
                    {t("mineralMovementCard.table.share", "% Share")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {revenueData.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-[#1e2235] transition-colors"
                  >
                    <td className="px-3 py-2 text-xs text-gray-400">
                      {item.id}.
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                        {item.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-gray-600 dark:text-gray-300">
                      {fmtLakShort(item.taxes)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-gray-600 dark:text-gray-300">
                      {fmtLakShort(item.royalty)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-gray-600 dark:text-gray-300">
                      {fmtLakShort(item.concession)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-gray-600 dark:text-gray-300">
                      {fmtLakShort(item.otherRevenue)}
                    </td>
                    <td className="px-3 py-2 text-right text-xs font-semibold text-[#4F46E5]">
                      {fmtLakShort(item.total)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-900 dark:text-gray-100 w-9">
                          {item.sharePercentage}%
                        </span>
                        <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 min-w-[80px] max-w-[150px]">
                          <div
                            className="h-2 rounded-full bg-gradient-to-r from-indigo-400 to-indigo-600 transition-all duration-300"
                            style={{ width: `${item.sharePercentage}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
