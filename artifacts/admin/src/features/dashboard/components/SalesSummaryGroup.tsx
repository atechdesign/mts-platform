import { useMemo } from "react";
import { motion } from "framer-motion";
import { useLanguage } from "@/lib/useLanguage";
import {
  TrendingUpIcon,
  TrendingDownIcon,
} from "lucide-react";
import { fmtLAKFull } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { AnimatedLAK } from "@/components/ui/animated-stat";
import { cardEnterVariants } from "@/lib/animation-utils";
import { SkeletonStatCard } from "./DashboardSkeleton";

interface SaleSummaryData {
  totalSale: number;
  export: number;
  domesticSale: number;
}

/* ── Unified Snapshot Card ──
 * One card per trade category (Total / Export / Import) showing:
 *   - Header: category name + small date chip (latest recorded date)
 *   - Primary: the latest-recorded LAK value (big tabular number)
 *   - Trend chip: green ↑ or red ↓ with % delta
 *   - YTD line: full-year cumulative value with the year label
 *
 * The trend % is computed as (current × daysInYear) / ytd − 1, i.e.
 * "if today's pace continued for the rest of the year, would the
 * annualised total beat or miss the YTD pace?". This stays meaningful
 * even when current is a single day's record and YTD is a yearly sum.
 * When YTD is zero the trend chip is omitted entirely — we don't
 * fabricate a direction. */
interface UnifiedCardProps {
  titleLo: string;
  titleEn: string;
  currentLak: number;
  ytdLak: number;
  color: string;
  bg: string;
  border: string;
  currentDate?: string;
  ytdYear?: string;
  periodLabel?: string;
}

const UnifiedTradeCard = ({
  titleLo,
  titleEn,
  currentLak,
  ytdLak,
  color,
  bg,
  border,
  currentDate,
  ytdYear,
  periodLabel,
}: UnifiedCardProps) => {
  const { language } = useLanguage();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

  // Annualised-pace trend. Only renders when both sides are positive
  // — otherwise the math isn't meaningful and we'd risk showing a
  // bogus +∞%.
  const trendPct = useMemo(() => {
    if (!Number.isFinite(currentLak) || !Number.isFinite(ytdLak)) return null;
    if (currentLak <= 0 || ytdLak <= 0) return null;
    const annualised = currentLak * 365;
    return (annualised / ytdLak - 1) * 100;
  }, [currentLak, ytdLak]);

  const positive = trendPct !== null ? trendPct >= 0 : true;

  return (
    <div
      className={`group relative rounded-[20px] border-2 ${bg} ${border} p-5
        backdrop-blur-sm transition-all duration-200
        hover:-translate-y-1 hover:shadow-lg cursor-default`}
      style={{ "--card-accent": color } as React.CSSProperties}
    >
      {/* Header — category title left, date chip right */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <p
          className={`text-sm font-semibold text-[#1e293b] dark:text-white leading-tight ${font}`}
        >
          {lo ? titleLo : titleEn}
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <PeriodBadge label={periodLabel} />
          {currentDate && currentDate !== "-" && (
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full bg-white/70 dark:bg-black/20 text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap ${font}`}
            >
              {currentDate}
            </span>
          )}
        </div>
      </div>

      {/* Primary value + trend chip */}
      <div className="flex items-end justify-between gap-3 mb-3">
        <AnimatedLAK
          value={currentLak}
          className={`text-[28px] font-extrabold leading-none tabular-nums ${font}`}
          unitClassName="text-base font-semibold"
          style={{ color }}
          title={fmtLAKFull(currentLak)}
        />
        {trendPct !== null && (
          <div
            className={`flex items-center gap-0.5 text-[11px] font-semibold px-2 py-1 rounded-full shrink-0 ${positive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20" : "bg-red-100 text-red-700 dark:bg-red-500/20"}`}
            title={
              lo
                ? "ປຽບທຽບອັດຕາວັນຕໍ່ມື້ກັບລາຍຮັບປະຈຳປີ"
                : "Annualised pace vs YTD"
            }
          >
            {positive ? (
              <TrendingUpIcon className="w-3 h-3" />
            ) : (
              <TrendingDownIcon className="w-3 h-3" />
            )}
            {positive ? "+" : ""}
            {trendPct.toFixed(1)}%
          </div>
        )}
      </div>

      {/* YTD sub-line — full-year cumulative under the current value */}
      <div className="pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]/60 dark:border-[#2d3348]/60">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] ${font}`}
          >
            {lo ? "ສະສົມປະຈຳປີ" : "Year-to-date"}
            {ytdYear && ytdYear !== "-" ? ` · ${ytdYear}` : ""}
          </span>
          <AnimatedLAK
            value={ytdLak}
            className={`text-xs font-bold tabular-nums text-[#475569] dark:text-[#cbd5e1] ${font}`}
            title={fmtLAKFull(ytdLak)}
          />
        </div>
      </div>
    </div>
  );
};

export const SalesSummaryGroup = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) => {
  const { language } = useLanguage();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

  const latestRecordedDate = dashboardData?.sale_summary?.sale_today?.date_label || "-";
  const latestRecordedYear = dashboardData?.sale_summary?.ytd?.year_label || "-";

  const todayData: SaleSummaryData = useMemo(() => {
    const td = dashboardData?.sale_summary?.sale_today || {
      total_sale: 0,
      export_sale: 0,
      domestic_sale: 0,
    };
    return {
      totalSale: td.total_sale,
      export: td.export_sale,
      domesticSale: td.domestic_sale,
    };
  }, [dashboardData]);

  const ytdData: SaleSummaryData = useMemo(() => {
    const ytd = dashboardData?.sale_summary?.ytd || {
      total_sale: 0,
      export_sale: 0,
      domestic_sale: 0,
    };
    return {
      totalSale: ytd.total_sale,
      export: ytd.export_sale,
      domesticSale: ytd.domestic_sale,
    };
  }, [dashboardData]);

  if (isLoading)
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <SkeletonStatCard key={i} className="h-44" />
        ))}
      </div>
    );

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h2
          className={`text-base font-bold text-[#1e293b] dark:text-white ${font}`}
        >
          {lo ? "ສະຫຼຸບການຄ້າ" : "Trade Summary"}
        </h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <PeriodBadge label={periodLabel} />
          <span className={`text-xs text-[#94a3b8] ${font}`}>
            {lo ? "ອ້າງອີງຈາກໂມດູນພາສີ" : "Based on customs module"}
          </span>
        </div>
      </div>

      {/* Unified 3-card snapshot — staggered entrance animation */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            titleLo: "ມູນຄ່າການຄ້າລວມ",
            titleEn: "Total Trade",
            currentLak: todayData.totalSale,
            ytdLak: ytdData.totalSale,
            color: "#4f46e5",
            bg: "bg-[#eef2ff]/70 dark:bg-[#1e1b4b]/30",
            border: "border-[#c7d2fe] dark:border-[#3730a3]/40",
          },
          {
            titleLo: "ການສົ່ງອອກ",
            titleEn: "Export",
            currentLak: todayData.export,
            ytdLak: ytdData.export,
            color: "#0891b2",
            bg: "bg-[#ecfeff]/70 dark:bg-[#083344]/30",
            border: "border-[#a5f3fc] dark:border-[#155e75]/40",
          },
          {
            titleLo: "ການນຳເຂົ້າ",
            titleEn: "Import",
            currentLak: todayData.domesticSale,
            ytdLak: ytdData.domesticSale,
            color: "#d97706",
            bg: "bg-[#fffbeb]/70 dark:bg-[#451a03]/30",
            border: "border-[#fde68a] dark:border-[#78350f]/40",
          },
        ].map((card, i) => (
          <motion.div
            key={card.titleEn}
            {...cardEnterVariants(i)}
          >
            <UnifiedTradeCard
              {...card}
              currentDate={latestRecordedDate}
              ytdYear={latestRecordedYear}
              periodLabel={periodLabel}
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
};
