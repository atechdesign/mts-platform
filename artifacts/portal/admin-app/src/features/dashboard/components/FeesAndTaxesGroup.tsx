import React from "react";
import { useTranslation } from "@admin/lib/useTranslation";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { ConcessionFeePayer } from "./ConcessionFeePayer";
import { ChartTaxesFee } from "./ChartTaxesFee";
import { fmtLAKShort, fmtLAKFull, fmtUSDFull } from "@admin/lib/currencyFormat";
import { BuildingIcon, GemIcon, LandmarkIcon } from "lucide-react";

const USD_TO_LAK = 21700;

export const FeesAndTaxesGroup = ({
  dashboardData,
  isLoading,
}: {
  dashboardData: any;
  isLoading: boolean;
}) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

  if (isLoading)
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-40 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] animate-pulse"
          />
        ))}
      </div>
    );

  const fees = dashboardData?.fees_and_taxes || {
    concession: { lak: 0, usd: 0 },
    resource: { lak: 0, usd: 0 },
    taxes: { lak: 0, usd: 0 },
  };

  const cards = [
    {
      labelLo: "ຄ່າສຳປະທານ",
      labelEn: "Concession Fee",
      icon: BuildingIcon,
      lak: fees.concession.lak,
      usd: fees.concession.usd,
      color: "#7c3aed",
      bg: "bg-[#f5f3ff] dark:bg-[#2e1065]/30",
      border: "border-[#ddd6fe] dark:border-[#5b21b6]/40",
    },
    {
      labelLo: "ຄ່າຊັບພະຍາກອນ",
      labelEn: "Resource Fee",
      icon: GemIcon,
      lak: fees.resource.lak,
      usd: fees.resource.usd,
      color: "#059669",
      bg: "bg-[#ecfdf5] dark:bg-[#052e16]/30",
      border: "border-[#a7f3d0] dark:border-[#14532d]/40",
    },
    {
      labelLo: "ອາກອນ",
      labelEn: "Taxes",
      icon: LandmarkIcon,
      lak: fees.taxes.lak,
      usd: fees.taxes.usd,
      color: "#4f46e5",
      bg: "bg-[#eef2ff] dark:bg-[#1e1b4b]/30",
      border: "border-[#c7d2fe] dark:border-[#3730a3]/40",
    },
  ];

  const barChartData = [
    {
      name: lo ? "ຄ່າສຳປະທານ" : "Concession",
      val: fees.concession.lak,
      color: "#7c3aed",
    },
    {
      name: lo ? "ຊັບພະຍາກອນ" : "Resource",
      val: fees.resource.lak,
      color: "#059669",
    },
    { name: lo ? "ອາກອນ" : "Taxes", val: fees.taxes.lak, color: "#4f46e5" },
  ];

  return (
    <div className="space-y-4">
      {/* ── 3 cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.labelEn}
              className={`rounded-[20px] border-2 ${card.bg} ${card.border} p-6
                transition-all duration-200 hover:border-opacity-80`}
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: card.color + "18" }}
                >
                  <Icon className="w-4.5 h-4.5" style={{ color: card.color }} />
                </div>
                <span
                  className={`text-xs font-medium text-[#64748b] dark:text-[#94a3b8] ${font}`}
                >
                  {lo ? card.labelLo : card.labelEn}
                </span>
              </div>
              <p
                className={`text-2xl font-extrabold tabular-nums leading-tight ${font}`}
                style={{ color: card.color }}
                title={fmtLAKFull(card.lak)}
              >
                {fmtLAKShort(card.lak)}
              </p>
              <p
                className={`text-sm text-[#64748b] dark:text-[#94a3b8] tabular-nums mt-1 ${font}`}
              >
                {fmtUSDFull(card.usd)}
              </p>
            </div>
          );
        })}
      </div>

      {/* ── ConcessionFeePayer ── */}
      <ConcessionFeePayer dashboardData={dashboardData} isLoading={isLoading} />

      {/* ── Overview Bar Chart ── */}
      <div className="rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
        <h2
          className={`text-sm font-bold text-[#1e293b] dark:text-white mb-1 ${font}`}
        >
          {lo
            ? "ພາບລວມອາກອນ ແລະ ຄ່າທຳນຽມ (ກີບ)"
            : "Taxes and Fees Overview (LAK)"}
        </h2>
        <p className={`text-xs text-[#94a3b8] mb-4 ${font}`}>
          {lo ? "ປຽບທຽບລາຍຮັບ 3 ປະເພດ" : "3-type revenue comparison"}
        </p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            data={barChartData}
            margin={{ top: 4, right: 8, left: -10, bottom: 0 }}
          >
            <XAxis
              dataKey="name"
              tick={{
                fontSize: 11,
                fontFamily: "Noto Sans Lao, Inter, sans-serif",
                fill: "#64748b",
              }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              tickFormatter={(v) =>
                v > 1e12
                  ? (v / 1e12).toFixed(0) + "T"
                  : v > 1e9
                    ? (v / 1e9).toFixed(0) + "B"
                    : String(v)
              }
            />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.04)" }}
              contentStyle={{
                borderRadius: 12,
                fontSize: 11,
                fontFamily: "Noto Sans Lao, Inter, sans-serif",
                border: "1px solid #e2e8f0",
              }}
              formatter={(val: number) => [fmtLAKShort(val)]}
            />
            <Bar dataKey="val" radius={[6, 6, 0, 0]}>
              {barChartData.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── ChartTaxesFee stacked ── */}
      <ChartTaxesFee dashboardData={dashboardData} isLoading={isLoading} />
    </div>
  );
};
