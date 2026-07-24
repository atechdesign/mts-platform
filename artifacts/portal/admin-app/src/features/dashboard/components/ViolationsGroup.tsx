import React, { useMemo } from "react";
import { useTranslation } from "@admin/lib/useTranslation";

const HorizontalBar = ({ label, value, max, color, rank, showRank }: any) => {
  const percentage = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex flex-col mb-3 text-sm">
      <div className="flex justify-between items-center mb-1">
        <div className="flex items-center gap-2 truncate">
          {showRank && (
            <span className="text-xs font-semibold text-gray-500 w-4">
              {rank}
            </span>
          )}
          <span className="truncate text-gray-700 dark:text-gray-300 font-medium">
            {label}
          </span>
        </div>
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          {value.toLocaleString()}
        </span>
      </div>
      <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
        <div
          className="h-2 rounded-full"
          style={{ width: `${percentage}%`, backgroundColor: color }}
        ></div>
      </div>
    </div>
  );
};

export const ViolationsGroup = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();

  const violations = dashboardData?.top_violators || [
    { name: "Overloading of Trucks", amount: 450 },
    { name: "Non-compliance with regulations", amount: 320 },
    { name: "Failure to Renew License", amount: 280 },
    { name: "Non-payment of Fee", amount: 240 },
    { name: "Use of Unapproved Area", amount: 210 },
  ];

  const paid = dashboardData?.top_paid || [
    { name: "ບໍລິສັດ ກ", amount: 520 },
    { name: "ບໍລິສັດ ຂ", amount: 480 },
    { name: "ບໍລິສັດ ຄ", amount: 420 },
    { name: "ບໍລິສັດ ງ", amount: 390 },
    { name: "ບໍລິສັດ ຈ", amount: 340 },
  ];

  if (isLoading)
    return <div className="h-64 animate-pulse bg-white rounded-xl"></div>;

  const maxViolation = Math.max(...violations.map((v: any) => v.amount));
  const maxPaid = Math.max(...paid.map((p: any) => p.amount));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top Violation */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-0.5">
            {t("topViolation.title", "Top 10 Main Violations")}
          </h2>
          <p className="text-xs text-gray-500">
            {t("topViolation.subtitle", "By Cases")}
          </p>
        </div>

        <div className="flex items-center gap-1.5 mb-4">
          <div className="w-2 h-2 rounded bg-[#FF9800]"></div>
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("topViolation.legend", "Violations")}
          </span>
        </div>

        <div className="flex flex-col">
          {violations.map((v: any, i: number) => (
            <HorizontalBar
              key={i}
              rank={i + 1}
              showRank
              label={v.name}
              value={v.amount}
              max={maxViolation}
              color="#FF9800"
            />
          ))}
        </div>
      </div>

      {/* Top Paid */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-0.5">
            {t("topPaid.title", "Top 10 Most Penalty Paid")}
          </h2>
          <p className="text-xs text-gray-500">
            {t("topPaid.subtitle", "By Paid Value")}
          </p>
        </div>

        <div className="flex items-center gap-1.5 mb-4">
          <div className="w-2 h-2 rounded bg-[#F44336]"></div>
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("topPaid.legend", "Paid Penalty")}
          </span>
        </div>

        <div className="flex flex-col">
          {paid.map((p: any, i: number) => (
            <HorizontalBar
              key={i}
              rank={i + 1}
              showRank
              label={p.name}
              value={p.amount}
              max={maxPaid}
              color="#F44336"
            />
          ))}
        </div>
      </div>
    </div>
  );
};
