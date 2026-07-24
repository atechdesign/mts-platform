import React, { useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  LandmarkIcon,
  PackageIcon,
  GemIcon,
  BuildingIcon,
  ReceiptIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { useLocation } from "wouter";
import { fmtLAKShort, fmtLAKFull, fmtUSDFull } from "@admin/lib/currencyFormat";
import { formatNumber } from "@admin/lib/utils";
import { useLanguage } from "@admin/lib/useLanguage";

const USD_TO_LAK = 21_700;

interface FeesAndTaxes {
  concession: { lak: number; usd: number };
  resource: { lak: number; usd: number };
  taxes: { lak: number; usd: number };
  customs?: { lak: number; usd: number };
  fees?: { lak: number; usd: number };
  fines_others?: { lak: number; usd: number };
}
interface Props {
  dashboardData: any;
  isLoading: boolean;
}

/* ── 6 Revenue Category config (ordered as requested) ── */
const REVENUE_CATS = [
  {
    key: "customs",
    lo: "ພາສີ",
    en: "Customs",
    icon: PackageIcon,
    color: "#0891b2",
    bg: "bg-[#ecfeff] dark:bg-[#083344]/30",
    border: "border-[#a5f3fc] dark:border-[#155e75]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(8,145,178,0.30)]",
    target_ratio: 0.78,
    to: "/customs",
  },
  {
    key: "taxes",
    lo: "ອາກອນ",
    en: "Tax",
    icon: LandmarkIcon,
    color: "#4f46e5",
    bg: "bg-[#eef2ff] dark:bg-[#1e1b4b]/30",
    border: "border-[#c7d2fe] dark:border-[#3730a3]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(79,70,229,0.30)]",
    target_ratio: 0.82,
    to: "/tax-collection",
  },
  {
    key: "royalty",
    lo: "ຄ່າຊັບພະຍາກອນ",
    en: "Royalty",
    icon: GemIcon,
    color: "#059669",
    bg: "bg-[#ecfdf5] dark:bg-[#052e16]/30",
    border: "border-[#a7f3d0] dark:border-[#14532d]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(5,150,105,0.30)]",
    target_ratio: 0.88,
    to: "/royalty-revenue",
  },
  {
    key: "fees",
    lo: "ຄ່າທຳນຽມ ແລະ ຄ່າບໍລິການ",
    en: "Fees & Services",
    icon: ReceiptIcon,
    color: "#d97706",
    bg: "bg-[#fffbeb] dark:bg-[#451a03]/30",
    border: "border-[#fde68a] dark:border-[#78350f]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(217,119,6,0.30)]",
    target_ratio: 0.91,
    to: "/fees-services",
  },
  {
    key: "concession",
    lo: "ຄ່າສຳປະທານ",
    en: "Concession Fee",
    icon: BuildingIcon,
    color: "#7c3aed",
    bg: "bg-[#f5f3ff] dark:bg-[#2e1065]/30",
    border: "border-[#ddd6fe] dark:border-[#5b21b6]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(124,58,237,0.30)]",
    target_ratio: 0.85,
    to: "/concession-fee",
  },
  {
    key: "fines_others",
    lo: "ຄ່າປັບໄໝ ແລະ ລາຍຮັບອື່ນໆ",
    en: "Fines & Others",
    icon: AlertTriangleIcon,
    color: "#dc2626",
    bg: "bg-[#fef2f2] dark:bg-[#450a0a]/30",
    border: "border-[#fecaca] dark:border-[#7f1d1d]/40",
    glow: "hover:shadow-[0_0_16px_2px_rgba(220,38,38,0.30)]",
    target_ratio: 0.9,
    to: "/fines-penalties",
  },
] as const;

const Skeleton = () => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="h-32 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] animate-pulse"
        />
      ))}
    </div>
  </div>
);

export const GovernmentRevenueSummarySection = ({
  dashboardData,
  isLoading,
}: Props) => {
  const { language } = useLanguage();
  const [, navigate] = useLocation();
  const lo = language === "lo";
  const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

  /* ── Derive revenue amounts from API (same data source as individual modules) ── */
  const amounts = useMemo(() => {
    const ft: FeesAndTaxes = dashboardData?.fees_and_taxes || {
      concession: { lak: 0, usd: 0 },
      resource: { lak: 0, usd: 0 },
      taxes: { lak: 0, usd: 0 },
    };

    return {
      customs: ft.customs?.lak ?? 0,
      taxes: ft.taxes.lak,
      royalty: ft.resource.lak,
      fees: ft.fees?.lak ?? 0,
      concession: ft.concession.lak,
      fines_others: ft.fines_others?.lak ?? 0,
    };
  }, [dashboardData]);

  /* ── Donut data ── */
  const donutData = useMemo(
    () =>
      REVENUE_CATS.map((c) => ({
        name: lo ? c.lo : c.en,
        value: (amounts as any)[c.key] as number,
        color: c.color,
      })).filter((d) => d.value > 0),
    [amounts, lo],
  );

  /* ── Bar chart data ── */
  const barData = useMemo(
    () =>
      REVENUE_CATS.map((c) => ({
        name: lo ? c.lo.split(" ")[0] : c.en.split(" ")[0],
        actual: Math.round((amounts as any)[c.key] / 1e9),
        color: c.color,
      })),
    [amounts, lo],
  );

  /* ── Grand totals ── */
  const totalActual = useMemo(
    () => Object.values(amounts).reduce((s, v) => s + v, 0),
    [amounts],
  );

  if (isLoading) return <Skeleton />;

  return (
    <div className="space-y-4">
      {/* ── 6 Revenue cards (clickable, hover glow) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {REVENUE_CATS.map((cat) => {
          const actual = (amounts as any)[cat.key] as number;
          const sharePct =
            totalActual > 0 ? Math.round((actual / totalActual) * 100) : 0;
          const Icon = cat.icon;
          return (
            <div
              key={cat.key}
              role="button"
              tabIndex={0}
              onClick={() => navigate(cat.to)}
              onKeyDown={(e) => e.key === "Enter" && navigate(cat.to)}
              className={`group relative rounded-[20px] border-2 ${cat.bg} ${cat.border} p-4
                transition-all duration-200 cursor-pointer select-none
                hover:scale-[1.03] ${cat.glow}
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2`}
              style={{ "--tw-ring-color": cat.color } as React.CSSProperties}
            >
              {/* Icon badge */}
              <div className="flex items-center justify-between mb-3">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                  style={{ background: cat.color + "1a" }}
                >
                  <Icon className="w-4 h-4" style={{ color: cat.color }} />
                </div>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${font}`}
                  style={{ background: cat.color + "18", color: cat.color }}
                >
                  {sharePct}%
                </span>
              </div>

              {/* Label */}
              <p
                className={`text-[10px] font-medium text-[#64748b] dark:text-[#94a3b8] mb-1 leading-tight ${font}`}
              >
                {lo ? cat.lo : cat.en}
              </p>

              {/* Primary: LAK */}
              <p
                className={`text-sm font-extrabold leading-tight tabular-nums ${font}`}
                style={{ color: cat.color }}
                title={fmtLAKFull(actual)}
              >
                {fmtLAKShort(actual)}
              </p>

              {/* Secondary: USD */}
              <p
                className={`text-[10px] text-[#94a3b8] tabular-nums mt-0.5 ${font}`}
              >
                {fmtUSDFull(actual / USD_TO_LAK)}
              </p>

              {/* Progress bar */}
              <div className="mt-2 h-1 bg-white/60 dark:bg-black/20 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${sharePct}%`, background: cat.color }}
                />
              </div>

              <p className={`text-[9px] text-[#94a3b8] mt-1 ${font}`}>
                {lo ? "ສັດສ່ວນຂອງລວມ" : "Share of total"}: {sharePct}%
              </p>

              {/* Arrow hint on hover */}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <svg
                  className="w-3 h-3"
                  style={{ color: cat.color }}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Visual Analytics: Donut + Bar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Donut: Revenue Mix */}
        <div className="lg:col-span-2 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          <h3
            className={`text-sm font-bold text-[#1e293b] dark:text-white mb-0.5 ${font}`}
          >
            {lo ? "ສັດສ່ວນລາຍຮັບ" : "Revenue Mix"}
          </h3>
          <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
            {lo ? "% ຕາມປະເພດລາຍຮັບ" : "% by revenue type"}
          </p>

          <div className="flex items-center justify-center">
            <PieChart width={180} height={180}>
              <Pie
                data={donutData}
                cx={90}
                cy={90}
                innerRadius={52}
                outerRadius={80}
                dataKey="value"
                paddingAngle={2}
              >
                {donutData.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => [fmtLAKShort(v), ""]}
                contentStyle={{
                  fontSize: 11,
                  borderRadius: 10,
                  fontFamily: "Noto Sans Lao, Inter, sans-serif",
                  border: "1px solid #e2e8f0",
                }}
              />
            </PieChart>
          </div>

          <div className="space-y-1.5 mt-2">
            {donutData.map((d) => {
              const sharePct =
                totalActual > 0
                  ? ((d.value / totalActual) * 100).toFixed(1)
                  : "0.0";
              return (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: d.color }}
                    />
                    <span
                      className={`text-[11px] text-[#475569] dark:text-[#94a3b8] ${font}`}
                    >
                      {d.name}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${font}`}
                    style={{ color: d.color }}
                  >
                    {sharePct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bar: Revenue by Category */}
        <div className="lg:col-span-3 rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          <h3
            className={`text-sm font-bold text-[#1e293b] dark:text-white mb-0.5 ${font}`}
          >
            {lo ? "ລາຍຮັບຕາມປະເພດ (ຕື້ກີບ)" : "Revenue by Category (B LAK)"}
          </h3>
          <p className={`text-xs text-[#94a3b8] mb-3 ${font}`}>
            {lo ? "ສະແດງຕົວເລກຈິງຕາມຂໍ້ມູນທີ່ backend ສົ່ງມາ" : "Displays actual values returned by the backend"}
          </p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={barData}
              margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
              barGap={2}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#f1f5f9"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                tick={{
                  fontSize: 10,
                  fontFamily: "Noto Sans Lao, Inter, sans-serif",
                  fill: "#64748b",
                }}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={42}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickFormatter={(v) => formatNumber(v)}
              />
              <Tooltip
                contentStyle={{
                  fontSize: 11,
                  borderRadius: 10,
                  fontFamily: "Noto Sans Lao, Inter, sans-serif",
                  border: "1px solid #e2e8f0",
                }}
                formatter={(v: number) => [
                  `${v.toLocaleString()} ${lo ? "ຕື້ກີບ" : "B LAK"}`,
                  lo ? "ຕົວຈິງ" : "Actual",
                ]}
              />
              <Bar dataKey="actual" radius={[4, 4, 0, 0]}>
                {barData.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
