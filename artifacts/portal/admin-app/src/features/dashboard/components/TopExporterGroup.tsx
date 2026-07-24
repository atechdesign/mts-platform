import React from "react";
import { useTranslation } from "@admin/lib/useTranslation";

interface BarItem {
  rank: number;
  label: string;
  value: number;
}

const SimpleBarChart = ({
  data,
  barColor,
  title,
  formatValue,
}: {
  data: BarItem[];
  barColor: string;
  title: string;
  formatValue?: (v: number) => string;
}) => {
  const max = Math.max(...data.map((d) => d.value), 1);
  const fmt =
    formatValue ??
    ((v: number | string) => {
      const x = Number(String(v).replace(/,/g, ""));
      return `$${(Number.isFinite(x) ? x : 0).toLocaleString("de-DE")}`;
    });
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
        {title}
      </p>
      {data.map((item) => (
        <div key={item.rank} className="flex flex-col">
          <div className="flex justify-between items-center mb-1 text-xs">
            <div className="flex items-center gap-2 truncate">
              <span className="text-gray-400 w-5 font-semibold">
                {item.rank}
              </span>
              <span className="truncate text-gray-700 dark:text-gray-300 font-medium">
                {item.label}
              </span>
            </div>
            <span className="font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap ml-2 text-xs">
              {fmt(item.value)}
            </span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-6">
            <div
              className="h-6 rounded"
              style={{
                width: `${Math.min((item.value / max) * 100, 100)}%`,
                background: `linear-gradient(to right, ${barColor}cc, ${barColor})`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

const formatUSD = (v: number) =>
  v >= 1_000_000
    ? `$${(v / 1_000_000).toFixed(1)}M`
    : v >= 1_000
      ? `$${(v / 1_000).toFixed(0)}K`
      : `$${v.toFixed(0)}`;

export const TopExporterGroup = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-80 animate-pulse bg-white rounded-[20px] border border-[#e2e8f0]" />
        <div className="h-80 animate-pulse bg-white rounded-[20px] border border-[#e2e8f0]" />
      </div>
    );
  }

  const exporters: BarItem[] = (dashboardData?.top_export_companies || []).map(
    (e: any, i: number) => ({
      rank: i + 1,
      label: e.company_name || e.name || `Company ${i + 1}`,
      value: e.export_total || 0,
    }),
  );

  const borders: BarItem[] = (
    dashboardData?.top_export_customs_offices || []
  ).map((b: any, i: number) => ({
    rank: i + 1,
    label: b.ide_cuo_nam || b.name || `Category ${i + 1}`,
    value: b.export_total || 0,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Top Exporters */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          {t("topExporter.title", "Top Exporters")}
        </h2>
        {exporters.length > 0 ? (
          <SimpleBarChart
            data={exporters}
            barColor="#5B5FED"
            title={t("topExporter.valueInUSD", "Value in USD")}
            formatValue={formatUSD}
          />
        ) : (
          <p className="text-gray-400 text-sm">No data available</p>
        )}
      </div>

      {/* Top Export By Category/Border */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          {t("topExportByBorder.title", "Top Export by Customs Office")}
        </h2>
        {borders.length > 0 ? (
          <SimpleBarChart
            data={borders}
            barColor="#FF9500"
            title={t("topExportByBorder.valueInUSD", "Value in USD")}
            formatValue={formatUSD}
          />
        ) : (
          <p className="text-gray-400 text-sm">No data available</p>
        )}
      </div>
    </div>
  );
};
