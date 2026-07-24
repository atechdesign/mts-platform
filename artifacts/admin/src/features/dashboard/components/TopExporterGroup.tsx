import { useTranslation } from "@/lib/useTranslation";
import { fmtLAKShort } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

interface BarItem {
  rank: number;
  label: string;
  /** Optional sub-label rendered under `label` in smaller mono text.
   * Used for the company TIN on the Top Exporters card. */
  subLabel?: string | null;
  value: number;
}

const SimpleBarChart = ({
  data,
  barColor,
  title,
  formatValue,
  /** When true, the rows scroll inside a fixed-height container so the
   * card height stays predictable even when the API returns >10 items.
   * Approx 10 rows fit before scrolling kicks in (each row ≈ 56px). */
  scrollable = false,
}: {
  data: BarItem[];
  barColor: string;
  title: string;
  formatValue?: (v: number) => string;
  scrollable?: boolean;
}) => {
  const max = Math.max(...data.map((d) => d.value), 1);
  const fmt = formatValue ?? ((v: number) => fmtLAKShort(v, 2));
  const rowsBody = (
    <div className="space-y-3">
      {data.map((item) => (
        <div key={item.rank} className="flex flex-col">
          <div className="flex justify-between items-start mb-1 text-xs gap-2">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <span className="text-gray-400 w-5 font-semibold shrink-0 pt-0.5">
                {item.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-gray-700 dark:text-gray-300 font-medium leading-tight"
                  title={item.label}
                >
                  {item.label}
                </p>
                {item.subLabel && (
                  <p
                    className="truncate text-[10px] text-gray-400 dark:text-gray-500 font-mono leading-tight mt-0.5"
                    title={item.subLabel}
                  >
                    TIN: {item.subLabel}
                  </p>
                )}
              </div>
            </div>
            <span className="font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap text-xs shrink-0 pt-0.5">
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
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {title}
        </p>
        {scrollable && data.length > 10 && (
          <span className="text-[10px] text-gray-400">
            {data.length} {data.length === 1 ? "item" : "items"} —
            scroll for more
          </span>
        )}
      </div>
      {scrollable ? (
        // Fixed cap = ~10 rows × 56px = 560px. Pretty stable across
        // browsers because each row's height is driven by tailwind
        // utilities (no variable wrapping in the chart layout).
        <div className="max-h-[560px] overflow-y-auto pr-2 -mr-2">
          {rowsBody}
        </div>
      ) : (
        rowsBody
      )}
    </div>
  );
};

const formatLAK = (v: number) => fmtLAKShort(v, 2);

export const TopExporterGroup = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SkeletonPanel className="h-80" />
        <SkeletonPanel className="h-80" />
      </div>
    );
  }

  // The backend resolver now walks all pages of the companies table,
  // so company_name will be the real name in the vast majority of
  // cases. If it ever comes through empty we just show the TIN — the
  // row stays identifiable, which is what the user asked for.
  const exporters: BarItem[] = (dashboardData?.top_export_companies || []).map(
    (e: any, i: number) => ({
      rank: i + 1,
      label: e.company_name || e.name || e.tin || `Company ${i + 1}`,
      subLabel: e.tin || null,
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
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {t("topExporter.title", "Top Exporters")}
          </h2>
          <PeriodBadge label={periodLabel} />
        </div>
        {exporters.length > 0 ? (
          <SimpleBarChart
            data={exporters}
            barColor="#5B5FED"
            title={t("topExporter.valueInLAK", "Value (LAK)")}
            formatValue={formatLAK}
            scrollable
          />
        ) : (
          <p className="text-gray-400 text-sm">No data available</p>
        )}
      </div>

      {/* Top Export By Category/Border */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {t("topExportByBorder.title", "Top Export by Customs Office")}
          </h2>
          <PeriodBadge label={periodLabel} />
        </div>
        {borders.length > 0 ? (
          <SimpleBarChart
            data={borders}
            barColor="#FF9500"
            title={t("topExportByBorder.valueInLAK", "Value (LAK)")}
            formatValue={formatLAK}
            scrollable
          />
        ) : (
          <p className="text-gray-400 text-sm">No data available</p>
        )}
      </div>
    </div>
  );
};
