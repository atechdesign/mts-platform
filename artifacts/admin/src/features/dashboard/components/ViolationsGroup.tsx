import { useTranslation } from "@/lib/useTranslation";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

interface BarItem {
  rank: number;
  /** Primary line — usually the resolved company name, or the TIN as
   *  fallback when no name could be resolved. */
  label: string;
  /** Optional secondary line — typically the company's TIN. */
  subLabel?: string | null;
  /** True when the lookup never found a real name and `label` is the
   *  TIN itself. Lets the row signal "ບໍ່ມີຂໍ້ມູນບໍລິສັດ" instead of
   *  duplicating the TIN as a sub-label. */
  unresolved?: boolean;
  value: number;
}

/* Shared list component for both violation cards. Each row stacks the
 * company name on a primary line above a smaller mono TIN, matching the
 * pattern the Top Exporters card already uses. The list scrolls inside
 * a fixed-height container so the dashboard rhythm doesn't shift when
 * the dataset grows past 10 rows. */
const CompanyBarList = ({
  data,
  barColor,
  legendLo,
  legendEn,
  /** Format for the right-side value (raw number for case counts,
   * localised currency for paid amounts). */
  formatValue,
}: {
  data: BarItem[];
  barColor: string;
  legendLo: string;
  legendEn: string;
  formatValue?: (v: number) => string;
}) => {
  const { currentLanguage } = useTranslation();
  const fmt = formatValue ?? ((v: number) => v.toLocaleString());
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: barColor }}
          />
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            {currentLanguage === "lo" ? legendLo : legendEn}
          </span>
        </div>
        {data.length > 10 && (
          <span className="text-[10px] text-gray-400">
            {data.length}{" "}
            {currentLanguage === "lo"
              ? "ລາຍການ — ເລື່ອນເພື່ອເບິ່ງເພີ່ມ"
              : "items — scroll for more"}
          </span>
        )}
      </div>
      {/* Scroll container: ~10 rows at ~56px each before scroll kicks
          in. Always-visible custom slate scrollbar so the affordance
          is clear on Mac auto-hide browsers. */}
      <div className="max-h-[560px] overflow-y-scroll pr-1 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[#cbd5e1] [&::-webkit-scrollbar-thumb]:rounded-full">
        <div className="space-y-3">
          {data.map((item) => (
            <div key={item.rank} className="flex flex-col">
              <div className="flex justify-between items-start mb-1 text-xs gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="text-gray-400 w-5 font-semibold shrink-0 pt-0.5">
                    {item.rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    {item.unresolved ? (
                      // Unresolved: label IS the TIN — render TIN
                      // prominently in mono + flag with an italic
                      // "no company info" sub-label so the user can
                      // tell registered vs. orphan TINs at a glance.
                      <>
                        <p
                          className="truncate text-gray-700 dark:text-gray-300 font-mono text-[12px] leading-tight"
                          title={item.label}
                        >
                          {item.label}
                        </p>
                        <p className="truncate text-[10px] italic text-amber-600 dark:text-amber-400 leading-tight mt-0.5">
                          {currentLanguage === "lo"
                            ? "ບໍ່ມີຂໍ້ມູນບໍລິສັດ"
                            : "Company not registered"}
                        </p>
                      </>
                    ) : (
                      // Resolved: name on top, TIN below.
                      <>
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
                      </>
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
      </div>
    </div>
  );
};

export const ViolationsGroup = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  const { t } = useTranslation();

  if (isLoading) return <SkeletonPanel className="h-64" />;

  // Both lists arrive from the dashboard hook as per-company arrays
  // now: top_violators ranks by case count, top_paid ranks by paid
  // amount. The two cards visualise different dimensions of the same
  // company population.
  //
  // An entry is `unresolved` when the dashboard hook couldn't pair
  // the TIN with a real company name (neither companies.name_lao nor
  // the customs fallback returned anything). In that case the label
  // IS the TIN — we flag it so the renderer can show "ບໍ່ມີຂໍ້ມູນ
  // ບໍລິສັດ" instead of duplicating the TIN as a sub-label.
  const normaliseTin = (s: string | null | undefined) =>
    String(s ?? "").replace(/\s+/g, "");
  const toBar = (v: any, i: number): BarItem => {
    const tin = v.tin || null;
    const rawName = v.name ? String(v.name).trim() : "";
    const hasRealName =
      !!rawName && normaliseTin(rawName) !== normaliseTin(tin);
    return {
      rank: i + 1,
      label: hasRealName ? rawName : tin || "—",
      subLabel: hasRealName ? tin : null,
      unresolved: !hasRealName,
      value: Number(v.amount) || 0,
    };
  };
  const violators: BarItem[] = (dashboardData?.top_violators || []).map(toBar);
  const paid: BarItem[] = (dashboardData?.top_paid || []).map(toBar);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* ── Top violators (by case count) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-0.5">
              {t("topViolation.title", "Top 10 Main Violations")}
            </h2>
            <p className="text-xs text-gray-500">
              {t("topViolation.subtitle", "By Cases")}
            </p>
          </div>
          <PeriodBadge label={periodLabel} />
        </div>
        {violators.length === 0 ? (
          <p className="text-gray-400 text-sm">
            {t("noDataAvailable", "No data available")}
          </p>
        ) : (
          <CompanyBarList
            data={violators}
            barColor="#FF9800"
            legendLo="ການລະເມີດ"
            legendEn="Violations"
          />
        )}
      </div>

      {/* ── Top paid penalties (by paid value) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-0.5">
              {t("topPaid.title", "Top 10 Most Penalty Paid")}
            </h2>
            <p className="text-xs text-gray-500">
              {t("topPaid.subtitle", "By Paid Value")}
            </p>
          </div>
          <PeriodBadge label={periodLabel} />
        </div>
        {paid.length === 0 ? (
          <p className="text-gray-400 text-sm">
            {t("noDataAvailable", "No data available")}
          </p>
        ) : (
          <CompanyBarList
            data={paid}
            barColor="#F44336"
            legendLo="ຄ່າປັບໃໝທີ່ຈ່າຍ"
            legendEn="Paid Penalty"
            formatValue={(v) => v.toLocaleString()}
          />
        )}
      </div>
    </div>
  );
};
