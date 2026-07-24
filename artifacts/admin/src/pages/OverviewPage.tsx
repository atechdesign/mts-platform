import { useState, useEffect } from "react";
import { BarChart3Icon, SearchIcon, XIcon } from "lucide-react";
import {
  DateRangeFilter,
  computePreset,
  dateRangeToQueryParams,
  formatPeriodLabel,
  PeriodBadge,
  type DateRange,
} from "@/components/DateRangeFilter";
import { AlertSystemPage } from "./AlertSystemPage";

import { GovernmentRevenueSummarySection } from "../features/dashboard/components/GovernmentRevenueSummarySection";
import { SalesSummaryGroup } from "../features/dashboard/components/SalesSummaryGroup";
import { SalesCharts } from "../features/dashboard/components/SalesCharts";
import { TopExportProduct } from "../features/dashboard/components/TopExportProduct";
import { TopObligationPayersChart } from "../features/dashboard/components/TopObligationPayersChart";
import { TopExporterGroup } from "../features/dashboard/components/TopExporterGroup";
import { MineralsGroup } from "../features/dashboard/components/MineralsGroup";
import { ViolationsGroup } from "../features/dashboard/components/ViolationsGroup";
import { RevenueSummaryWrapperSection } from "../features/dashboard/components/RevenueSummaryWrapperSection";
import { useLanguage } from "@/lib/useLanguage";
import { useTranslation } from "@/lib/useTranslation";
import { useDashboardSummary } from "../features/dashboard/api/useDashboardSummary";
import { BcelRateWidget } from "@/components/BcelRateWidget";

function getModule(): string {
  return new URLSearchParams(window.location.search).get("module") || "overview";
}

export function OverviewPage() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const lo = language === "lo";
  const font = lo ? "font-lao" : "font-sans";

  const [activeModule, setActiveModule] = useState(getModule);

  // ── Date range filter (uses the shared DateRangeFilter component).
  // selectedYear is derived from the end of the range and passed to
  // widgets that still expect a single year. Default = "This Year". ──
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("this_year"),
  );
  const selectedYear: number | null = dateRange.end
    ? dateRange.end.getFullYear()
    : null;

  // Free-text filter for the dashboard — now wired into useDashboardSummary
  // so every card/chart filters by company / TIN / mineral. Debounced so
  // typing doesn't refetch on every keystroke.
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) setActiveModule(String(detail));
    };
    const popHandler = () => setActiveModule(getModule());
    window.addEventListener("overview-module", handler);
    window.addEventListener("popstate", popHandler);
    return () => {
      window.removeEventListener("overview-module", handler);
      window.removeEventListener("popstate", popHandler);
    };
  }, []);

  const { startDate, endDate } = dateRangeToQueryParams(dateRange);
  // Whole-dashboard period label. The dashboard section sub-components receive
  // this same label so every KPI/chart card shows the currently filtered year
  // or range consistently with the Customs page.
  const periodLabel = formatPeriodLabel(dateRange, lo);
  const { dashboardData, isLoading } = useDashboardSummary({
    startDate,
    endDate,
    search: debouncedSearch,
  });

  if (activeModule === "alarm") {
    return <AlertSystemPage />;
  }

  // Clear button visibility — show whenever the user has deviated
  // from the default (search filled, OR date range not on the current
  // calendar year).
  const isDefaultRange =
    dateRange.preset === "this_year" ||
    (dateRange.start &&
      dateRange.end &&
      dateRange.start.getFullYear() === new Date().getFullYear() &&
      dateRange.start.getMonth() === 0 &&
      dateRange.start.getDate() === 1 &&
      dateRange.end.getFullYear() === new Date().getFullYear() &&
      dateRange.end.getMonth() === 11 &&
      dateRange.end.getDate() === 31);
  const hasUserFilter = !!search || !isDefaultRange;

  return (
    <div className={`flex-1 min-w-0 overflow-x-hidden bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}>
      {/* ── Page header ──
          This block scrolls with the page (non-sticky). It needs a
          POSITIVE z-index (not z-0): the date-range popover inside the
          toolbar is absolutely positioned and overflows down over the
          KPI cards below. The cards are `relative` (positioned) and come
          later in the DOM, so without a positive z here this whole
          stacking context sits at the same level as the cards and they
          paint on top — covering the open calendar. z-30 lifts the
          toolbar (and its popover) above the dashboard content. */}
      <div className="relative z-30 pt-[18px] flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b4b]/40 flex items-center justify-center">
                <BarChart3Icon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <h1
                className={`text-xl font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]`}
              >
                {t("title", "ພາບລວມທັງໝົດ")}
              </h1>
              <PeriodBadge label={periodLabel} className="text-xs px-2.5 py-1" />
            </div>
            <p
              className={`text-sm text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]`}
            >
              {lo
                ? "ພາບລວມລະບົບຕິດຕາມແຮ່ທາດ ແລະ ເບິ່ງສະຖິຕິຕ່າງໆ"
                : "Mineral Tracking System overview and statistics"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <BcelRateWidget />
          </div>
        </div>

        <div className={`bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5 ${font}`}>
          <div className="mb-3 min-w-0">
            <div className="flex items-center gap-2 mb-0.5 min-w-0">
              <SearchIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
              <h3 className="text-sm font-bold leading-6 text-[#1e293b] dark:text-white">
                {lo ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search & Filter"}
              </h3>
            </div>
            <p className="pl-6 text-[11px] leading-5 text-[#64748b] dark:text-[#94a3b8]">
              {lo
                ? "ກອງຂໍ້ມູນລາຍຮັບຕາມປີ ຫລື ຄົ້ນຫາໂດຍຄຳສຳຄັນ"
                : "Filter revenue data by year or search by keyword"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lo
                    ? "ຄົ້ນຫາ ບໍລິສັດ, ໂມດູນ, ແຮ່ທາດ..."
                    : "Search company, module, mineral..."
                }
                className="w-full h-11 pl-9 pr-4 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10 transition-all"
              />
            </div>
            <DateRangeFilter
              value={dateRange}
              onChange={setDateRange}
              lo={lo}
              data-testid="btn-date-range"
            />
            {hasUserFilter && (
              <button
                onClick={() => {
                  setSearch("");
                  setDateRange(computePreset("this_year"));
                }}
                className="flex items-center gap-1.5 h-11 px-3 rounded-xl text-xs font-semibold text-[#ef4444] border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#2a0a0a] hover:bg-[#fee2e2] transition-colors"
              >
                <XIcon className="w-3.5 h-3.5" />
                {lo ? "ລ້າງ Filter" : "Clear Filter"}
              </button>
            )}
          </div>
      </div>
      </div>

      <div className="flex flex-col gap-6 p-3 sm:p-6">
        {/* ══════════════════════════════════════════
            SECTION 1: ລາຍຮັບພາກລັດ (เทิงสุด)
        ══════════════════════════════════════════ */}
        <GovernmentRevenueSummarySection
          dashboardData={dashboardData}
          isLoading={isLoading}
          selectedYear={selectedYear}
          startDate={startDate}
          endDate={endDate}
          periodLabel={periodLabel}
        />

        {/* ── Concession Map ── */}
        <RevenueSummaryWrapperSection
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />

        {/* ── Divider ── */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#e2e8f0] dark:bg-[#2d3348]" />
          <span className="text-xs font-semibold text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif] uppercase tracking-wide">
            {lo ? "ພາບລວມການຄ້າ" : "Trade Overview"}
          </span>
          <div className="h-px flex-1 bg-[#e2e8f0] dark:bg-[#2d3348]" />
        </div>

        {/* ══════════════════════════════════════════
            SECTION 2: ພາບລວມການຈຳໜ່າຍ
        ══════════════════════════════════════════ */}
        <TopObligationPayersChart
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />
        <SalesSummaryGroup
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />
        <SalesCharts
          dashboardData={dashboardData}
          isLoading={isLoading}
          selectedYear={selectedYear}
          periodLabel={periodLabel}
        />
        <TopExportProduct
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />
        <TopExporterGroup
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />

        {/* ── Divider ── */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-[#e2e8f0] dark:bg-[#2d3348]" />
          <span className="text-xs font-semibold text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif] uppercase tracking-wide">
            {lo ? "ລາຍຮັບຕາມແຮ່ ແລະ ການລະເມີດ" : "Mineral Revenue & Violations"}
          </span>
          <div className="h-px flex-1 bg-[#e2e8f0] dark:bg-[#2d3348]" />
        </div>

        {/* ══════════════════════════════════════════
            SECTION 3: ໂຄຕ້າ ແລະ ການລະເມີດ
        ══════════════════════════════════════════ */}
        <MineralsGroup
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />
        {/* FeesAndTaxesGroup (ພາບລວມອາກອນ ແລະ ຄ່າທຳນຽມ) removed at
            the user's request — same data already breaks down on the
            6-card Revenue-by-Category strip and the GovernmentRevenueSummarySection
            chart above. */}
        <ViolationsGroup
          dashboardData={dashboardData}
          isLoading={isLoading}
          periodLabel={periodLabel}
        />
      </div>
    </div>
  );
}
