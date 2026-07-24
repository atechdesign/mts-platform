import React from "react";
import { ArrowUpRightIcon, ArrowDownRightIcon } from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";

export interface KpiCardProps {
  id?: string;
  labelLo: string;
  labelEn: string;
  value: string | number;
  change?: string;
  up?: boolean;
  icon: React.ElementType;
  color: string;
  iconColor: string;
}

export function KpiCard({
  labelLo,
  labelEn,
  value,
  change,
  up,
  icon: Icon,
  color,
  iconColor,
}: KpiCardProps) {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <div className="bg-white dark:bg-[#1a1d2d] rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800/50">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-gray-500 dark:text-gray-400 font-medium">
          {isEn ? labelEn : labelLo}
        </h3>
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white">
          {value}
        </h2>
        {change && (
          <span
            className={`flex items-center text-sm font-medium ${
              up
                ? "text-green-600 dark:text-green-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {up ? (
              <ArrowUpRightIcon className="w-4 h-4 mr-1" />
            ) : (
              <ArrowDownRightIcon className="w-4 h-4 mr-1" />
            )}
            {change}
          </span>
        )}
      </div>
    </div>
  );
}
