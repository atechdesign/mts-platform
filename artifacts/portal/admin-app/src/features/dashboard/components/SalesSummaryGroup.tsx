import React, { useMemo } from "react";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  TrendingUpIcon,
  TrendingDownIcon,
} from "lucide-react";
import { fmtLAKShort, fmtLAKFull, fmtUSDFull } from "@admin/lib/currencyFormat";

const USD_TO_LAK = 21700;

interface SaleData {
  usd: number;
  lak: number;
}
interface SaleSummaryData {
  totalSale: SaleData;
  export: SaleData;
  domesticSale: SaleData;
}

/* ── MTS Design System card ── */
interface CardProps {
  titleLo: string;
  titleEn: string;
  lakAmount: number;
  usdAmount: number;
  color: string;
  bg: string;
  border: string;
  trendPct?: number;
  sublabelLo?: string;
  sublabelEn?: string;
  date?: string;
}
const SummaryCard = ({
  titleLo,
  titleEn,
  lakAmount,
  usdAmount,
  color,
  bg,
  border,
  trendPct,
  sublabelLo,
  sublabelEn,
  date,
}: CardProps) => {
  const { language } = useLanguage();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";
  const positive = trendPct !== undefined ? trendPct >= 0 : true;

  return (
    <div
      className={`rounded-[20px] border-2 ${bg} ${border} p-5
      transition-all duration-200 hover:border-opacity-80`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <p
          className={`text-sm font-semibold text-[#475569] dark:text-[#94a3b8] leading-tight ${font}`}
        >
          {lo ? titleLo : titleEn}
        </p>
        {date && (
          <span className={`text-[10px] text-[#94a3b8] shrink-0 ml-2 ${font}`}>
            {date}
          </span>
        )}
      </div>

      {/* Primary value: LAK */}
      <p
        className={`text-2xl font-extrabold leading-tight tabular-nums ${font}`}
        style={{ color }}
        title={fmtLAKFull(lakAmount)}
      >
        {fmtLAKShort(lakAmount)}
      </p>

      {/* Secondary: USD */}
      <p
        className={`text-sm text-[#64748b] dark:text-[#94a3b8] tabular-nums mt-1 ${font}`}
      >
        {fmtUSDFull(usdAmount)}
      </p>

      {/* Trend + sublabel */}
      <div className="flex items-center justify-between mt-3">
        {sublabelLo && (
          <span className={`text-[11px] text-[#94a3b8] ${font}`}>
            {lo ? sublabelLo : sublabelEn}
          </span>
        )}
        {trendPct !== undefined && (
          <div
            className={`flex items-center gap-0.5 text-[11px] font-semibold ml-auto ${positive ? "text-emerald-500" : "text-red-500"}`}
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
    </div>
  );
};

export const SalesSummaryGroup = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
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
      totalSale: { usd: td.total_sale, lak: td.total_sale * USD_TO_LAK },
      export: { usd: td.export_sale, lak: td.export_sale * USD_TO_LAK },
      domesticSale: {
        usd: td.domestic_sale,
        lak: td.domestic_sale * USD_TO_LAK,
      },
    };
  }, [dashboardData]);

  const ytdData: SaleSummaryData = useMemo(() => {
    const ytd = dashboardData?.sale_summary?.ytd || {
      total_sale: 0,
      export_sale: 0,
      domestic_sale: 0,
    };
    return {
      totalSale: { usd: ytd.total_sale, lak: ytd.total_sale * USD_TO_LAK },
      export: { usd: ytd.export_sale, lak: ytd.export_sale * USD_TO_LAK },
      domesticSale: {
        usd: ytd.domestic_sale,
        lak: ytd.domestic_sale * USD_TO_LAK,
      },
    };
  }, [dashboardData]);

  if (isLoading)
    return (
      <div className="space-y-4">
        {[0, 1].map((g) => (
          <div key={g} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-36 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] animate-pulse"
              />
            ))}
          </div>
        ))}
      </div>
    );

  return (
    <div className="space-y-5">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h2
          className={`text-base font-bold text-[#1e293b] dark:text-white ${font}`}
        >
          {lo ? "ສະຫຼຸບການຄ້າ" : "Trade Summary"}
        </h2>
        <span className={`text-xs text-[#94a3b8] ${font}`}>
          {lo ? "ອ້າງອີງຈາກໂມດູນພາສີ" : "Based on customs module"}
        </span>
      </div>

      {/* Latest recorded date */}
      <div>
        <p
          className={`text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide mb-3 ${font}`}
        >
          {lo ? "ວັນທີບັນທຶກລ່າສຸດ" : "Latest Recorded Date"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SummaryCard
            titleLo="ມູນຄ່າການຄ້າລວມ"
            titleEn="Total Trade"
            lakAmount={todayData.totalSale.lak}
            usdAmount={todayData.totalSale.usd}
            color="#4f46e5"
            bg="bg-[#eef2ff] dark:bg-[#1e1b4b]/30"
            border="border-[#c7d2fe] dark:border-[#3730a3]/40"
            sublabelLo="ລວມສົ່ງອອກ + ນຳເຂົ້າ"
            sublabelEn="Export + Import"
            date={latestRecordedDate}
          />
          <SummaryCard
            titleLo="ການສົ່ງອອກ"
            titleEn="Export"
            lakAmount={todayData.export.lak}
            usdAmount={todayData.export.usd}
            color="#0891b2"
            bg="bg-[#ecfeff] dark:bg-[#083344]/30"
            border="border-[#a5f3fc] dark:border-[#155e75]/40"
            sublabelLo="ສົ່ງອອກ"
            sublabelEn="Export"
            date={latestRecordedDate}
          />
          <SummaryCard
            titleLo="ການນຳເຂົ້າ"
            titleEn="Import"
            lakAmount={todayData.domesticSale.lak}
            usdAmount={todayData.domesticSale.usd}
            color="#d97706"
            bg="bg-[#fffbeb] dark:bg-[#451a03]/30"
            border="border-[#fde68a] dark:border-[#78350f]/40"
            sublabelLo="ນຳເຂົ້າ"
            sublabelEn="Import"
            date={latestRecordedDate}
          />
        </div>
      </div>

      {/* Latest recorded year */}
      <div>
        <p
          className={`text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide mb-3 ${font}`}
        >
          {lo ? "ປີຂໍ້ມູນລ່າສຸດ" : "Latest Available Year"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SummaryCard
            titleLo="ມູນຄ່າການຄ້າລວມ"
            titleEn="Total Trade"
            lakAmount={ytdData.totalSale.lak}
            usdAmount={ytdData.totalSale.usd}
            color="#4f46e5"
            bg="bg-[#eef2ff] dark:bg-[#1e1b4b]/30"
            border="border-[#c7d2fe] dark:border-[#3730a3]/40"
            sublabelLo="ລວມທັງປີ"
            sublabelEn="Full-year total"
            date={latestRecordedYear}
          />
          <SummaryCard
            titleLo="ການສົ່ງອອກ"
            titleEn="Export"
            lakAmount={ytdData.export.lak}
            usdAmount={ytdData.export.usd}
            color="#0891b2"
            bg="bg-[#ecfeff] dark:bg-[#083344]/30"
            border="border-[#a5f3fc] dark:border-[#155e75]/40"
            sublabelLo="ສົ່ງອອກທັງປີ"
            sublabelEn="Full-year export"
            date={latestRecordedYear}
          />
          <SummaryCard
            titleLo="ການນຳເຂົ້າ"
            titleEn="Import"
            lakAmount={ytdData.domesticSale.lak}
            usdAmount={ytdData.domesticSale.usd}
            color="#d97706"
            bg="bg-[#fffbeb] dark:bg-[#451a03]/30"
            border="border-[#fde68a] dark:border-[#78350f]/40"
            sublabelLo="ນຳເຂົ້າທັງປີ"
            sublabelEn="Full-year import"
            date={latestRecordedYear}
          />
        </div>
      </div>
    </div>
  );
};
