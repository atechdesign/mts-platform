import { useState, useMemo } from "react";
import {
  WalletIcon,
  WeightIcon,
  TargetIcon,
  BuildingIcon,
  BanknoteIcon,
  PercentIcon,
  TrendingUpIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { type CompanyData } from "@admin/lib/companyData";
import { useLanguage } from "@admin/lib/useLanguage";
import { formatNumber } from "@admin/lib/utils";
import translations, { t } from "@admin/lib/translations";

const PROVINCE_REVENUE_DATA: Record<
  string,
  { revenue: number; tonnage: number; efficiency: number; projects: number }
> = {
  ສະຫວັນນະເຂດ: {
    revenue: 1_100_000_000_000,
    tonnage: 45200,
    efficiency: 95.2,
    projects: 5,
  },
  ວຽງຈັນ: {
    revenue: 800_000_000_000,
    tonnage: 32100,
    efficiency: 91.8,
    projects: 4,
  },
  ຫຼວງພະບາງ: {
    revenue: 520_000_000_000,
    tonnage: 21000,
    efficiency: 89.5,
    projects: 3,
  },
  ຈຳປາສັກ: {
    revenue: 380_000_000_000,
    tonnage: 15300,
    efficiency: 93.1,
    projects: 2,
  },
  ຄຳມ່ວນ: {
    revenue: 350_000_000_000,
    tonnage: 14200,
    efficiency: 87.6,
    projects: 2,
  },
  ບໍລິຄຳໄຊ: {
    revenue: 280_000_000_000,
    tonnage: 11500,
    efficiency: 90.3,
    projects: 2,
  },
  ຜົ້ງສາລີ: {
    revenue: 250_000_000_000,
    tonnage: 10200,
    efficiency: 86.4,
    projects: 2,
  },
  ຊຽງຂວາງ: {
    revenue: 180_000_000_000,
    tonnage: 7300,
    efficiency: 88.7,
    projects: 1,
  },
  ອັດຕະປື: {
    revenue: 160_000_000_000,
    tonnage: 6400,
    efficiency: 91.2,
    projects: 1,
  },
  ເຊກອງ: {
    revenue: 110_000_000_000,
    tonnage: 4500,
    efficiency: 84.3,
    projects: 1,
  },
  ຫຼວງນ້ຳທາ: {
    revenue: 90_000_000_000,
    tonnage: 3600,
    efficiency: 82.5,
    projects: 1,
  },
  ໄຊຍະບູລີ: {
    revenue: 75_000_000_000,
    tonnage: 3000,
    efficiency: 85.1,
    projects: 1,
  },
  ອຸດົມໄຊ: {
    revenue: 60_000_000_000,
    tonnage: 2400,
    efficiency: 80.9,
    projects: 1,
  },
  ບໍ່ແກ້ວ: {
    revenue: 50_000_000_000,
    tonnage: 2000,
    efficiency: 79.6,
    projects: 1,
  },
  ໄຊສົມບູນ: {
    revenue: 30_000_000_000,
    tonnage: 1200,
    efficiency: 77.3,
    projects: 1,
  },
  ສາລະວັນ: {
    revenue: 45_000_000_000,
    tonnage: 1800,
    efficiency: 83.2,
    projects: 1,
  },
  ນະຄອນຫຼວງວຽງຈັນ: {
    revenue: 620_000_000_000,
    tonnage: 25000,
    efficiency: 94.5,
    projects: 3,
  },
};

function formatLAK(value: number): string {
  if (value >= 1_000_000_000_000)
    return (value / 1_000_000_000_000).toFixed(1) + "T";
  if (value >= 1_000_000_000) return (value / 1_000_000_000).toFixed(0) + "B";
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(0) + "M";
  return value.toLocaleString("en-US");
}

export const ProvinceRevenueMapSection = (): JSX.Element => {
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");
  const { data: companies = [] } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
  });
  const { language } = useLanguage();
  const d = translations.dashboard;

  const mineralShareData = useMemo(
    () => [
      { name: t(d.gold, language), value: 42.33, color: "#4f46e5" },
      { name: t(d.copper, language), value: 15.33, color: "#7c3aed" },
      { name: t(d.iron, language), value: 5.71, color: "#06b6d4" },
      { name: t(d.coal, language), value: 11.61, color: "#f59e0b" },
      { name: t(d.rareEarth, language), value: 8.53, color: "#10b981" },
      { name: t(d.barite, language), value: 5.28, color: "#ec4899" },
      { name: t(d.others, language), value: 11.21, color: "#94a3b8" },
    ],
    [language],
  );

  const totalRevenue = useMemo(() => {
    return Object.values(PROVINCE_REVENUE_DATA).reduce(
      (s, d) => s + d.revenue,
      0,
    );
  }, []);

  const totalTonnage = useMemo(() => {
    return Object.values(PROVINCE_REVENUE_DATA).reduce(
      (s, d) => s + d.tonnage,
      0,
    );
  }, []);

  const avgEfficiency = useMemo(() => {
    const entries = Object.values(PROVINCE_REVENUE_DATA);
    return entries.reduce((s, d) => s + d.efficiency, 0) / entries.length;
  }, []);

  const totalProjects = useMemo(() => {
    return Object.values(PROVINCE_REVENUE_DATA).reduce(
      (s, d) => s + d.projects,
      0,
    );
  }, []);

  const topProvinces = useMemo(() => {
    return Object.entries(PROVINCE_REVENUE_DATA)
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 8);
  }, []);

  const summaryCards = [
    {
      label: t(d.actualNetRevenue, language),
      value: formatLAK(totalRevenue) + " LAK",
      icon: WalletIcon,
      change: "+12.5%",
      changeType: "up" as const,
      progress: 75.2,
      progressLabel: t(d.comparison, language) + ": 75.2%",
      bgClass: "bg-white dark:bg-[#16192a]",
      iconBg: "bg-[#eeedff] dark:bg-[#312e5f]",
      iconColor: "text-[#4f46e5]",
    },
    {
      label: t(d.topEntities, language),
      value: (totalTonnage / 1000).toFixed(1) + "K " + t(d.tons, language),
      icon: WeightIcon,
      change: "+4.2%",
      changeType: "up" as const,
      progress: 68,
      progressLabel: t(d.targetSetAt, language) + ": 120.3K",
      bgClass: "bg-white dark:bg-[#16192a]",
      iconBg: "bg-[#fff7ed] dark:bg-[#7c2d12]/20",
      iconColor: "text-[#f59e0b]",
    },
    {
      label: t(d.collectionEfficiency, language),
      value: avgEfficiency.toFixed(1) + "%",
      icon: TargetIcon,
      change: "-1.2%",
      changeType: "down" as const,
      progress: avgEfficiency,
      progressLabel: t(d.targetAbove90, language),
      bgClass: "bg-white dark:bg-[#16192a]",
      iconBg: "bg-[#ecfdf5] dark:bg-[#065f46]/20",
      iconColor: "text-[#10b981]",
    },
    {
      label: t(d.activeProjects, language),
      value: formatNumber(totalProjects, { maxDecimals: 0 }),
      icon: BuildingIcon,
      change: "+12",
      changeType: "up" as const,
      progress: 80,
      progressLabel:
        formatNumber(
          companies.filter((c) => c.statusType === "active").length,
          { maxDecimals: 0 },
        ) +
        " " +
        t(d.activeProjectsCount, language),
      bgClass: "bg-white dark:bg-[#16192a]",
      iconBg: "bg-[#f0f0ff] dark:bg-[#312e5f]",
      iconColor: "text-[#7c3aed]",
    },
  ];

  const bottomCards = [
    {
      label: t(d.concessionFeeCard, language),
      value: "124B LAK",
      icon: BanknoteIcon,
      iconBg: "bg-[#f1f5f9] dark:bg-[#1e293b]",
      iconColor: "text-[#64748b]",
    },
    {
      label: t(d.planSustainability, language),
      value: "88%",
      icon: PercentIcon,
      iconBg: "bg-[#f1f5f9] dark:bg-[#1e293b]",
      iconColor: "text-[#64748b]",
    },
    {
      label: t(d.annualCollectionRate, language),
      value: "+18.2%",
      icon: TrendingUpIcon,
      iconBg: "bg-[#ecfdf5] dark:bg-[#065f46]/20",
      iconColor: "text-[#10b981]",
    },
    {
      label: t(d.riskLevel, language),
      value: t(d.low, language),
      icon: AlertTriangleIcon,
      iconBg: "bg-[#f1f5f9] dark:bg-[#1e293b]",
      iconColor: "text-[#64748b]",
    },
  ];

  return (
    <section className="bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#1e2235] rounded-xl p-5 sm:p-6">
      <div className="mb-5">
        <h2
          className="font-bold text-[#202020] dark:text-white text-base sm:text-lg"
          data-testid="text-province-revenue-title"
        >
          {t(d.provinceMapTitle, language)}
        </h2>
        <p className="text-xs text-[#94a3b8] mt-1">
          {t(d.provinceMapDesc, language)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {summaryCards.map((card, i) => (
          <div
            key={i}
            className={`${card.bgClass} border border-[#e2e8f0] dark:border-[#1e2235] rounded-xl p-4`}
            data-testid={`card-province-summary-${i}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`${card.iconBg} rounded-lg p-2`}>
                <card.icon className={`size-5 ${card.iconColor}`} />
              </div>
              <span
                className={` text-xs font-medium px-2 py-0.5 rounded-full ${
                  card.changeType === "up"
                    ? "text-[#059669] bg-[#ecfdf5] dark:bg-[#065f46]/20"
                    : "text-[#ef4444] bg-[#fef2f2] dark:bg-[#7f1d1d]/20"
                }`}
              >
                {card.change}
              </span>
            </div>
            <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-1">
              {card.label}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white mb-2">
              {card.value}
            </p>
            <div className="w-full bg-[#e2e8f0] dark:bg-[#1e2235] rounded-full h-1.5">
              <div
                className="bg-[#4f46e5] h-1.5 rounded-full transition-all"
                style={{ width: `${Math.min(card.progress, 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-[#94a3b8] mt-1.5">
              {card.progressLabel}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {bottomCards.map((card, i) => (
          <div
            key={i}
            className="bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#1e2235] rounded-xl p-4 flex items-center gap-3"
            data-testid={`card-province-metric-${i}`}
          >
            <div className={`${card.iconBg} rounded-lg p-2 shrink-0`}>
              <card.icon className={`size-5 ${card.iconColor}`} />
            </div>
            <div>
              <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-0.5">
                {card.label}
              </p>
              <p className="text-lg font-bold text-[#202020] dark:text-white">
                {card.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h3
              className="font-semibold text-[#202020] dark:text-white text-sm"
              data-testid="text-province-breakdown-title"
            >
              {t(d.revenueByProvince, language)}
            </h3>
            <div className="flex items-center gap-1 bg-[#f8fafc] dark:bg-[#0f111a] rounded-lg p-0.5">
              <button
                onClick={() => setViewMode("chart")}
                className={`px-2.5 py-1 rounded-md text-[10px] transition-colors ${
                  viewMode === "chart"
                    ? "bg-white dark:bg-[#16192a] text-[#4f46e5] font-medium"
                    : "text-[#94a3b8]"
                }`}
                data-testid="button-view-chart"
              >
                {t(d.provinceChart, language)}
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`px-2.5 py-1 rounded-md text-[10px] transition-colors ${
                  viewMode === "table"
                    ? "bg-white dark:bg-[#16192a] text-[#4f46e5] font-medium"
                    : "text-[#94a3b8]"
                }`}
                data-testid="button-view-table"
              >
                {t(d.tableView, language)}
              </button>
            </div>
          </div>

          {viewMode === "chart" ? (
            <div className="space-y-2.5">
              {topProvinces.map(([name, data], i) => {
                const pct = (data.revenue / topProvinces[0][1].revenue) * 100;
                return (
                  <div
                    key={i}
                    className="flex items-center gap-3"
                    data-testid={`bar-province-${i}`}
                  >
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8] w-[100px] text-right shrink-0 truncate">
                      {name}
                    </span>
                    <div className="flex-1 relative">
                      <div className="bg-[#e2e8f0] dark:bg-[#1e2235] rounded-full h-8 w-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] flex items-center transition-all"
                          style={{ width: `${pct}%` }}
                        >
                          <span className="text-[11px] text-white font-medium pl-3 whitespace-nowrap">
                            {formatLAK(data.revenue)} LAK
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" style={{ minWidth: "500px" }}>
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#1e2235]">
                    <th className="px-3 py-2 text-left">
                      <span className="font-normal text-[10px] text-[#94a3b8] uppercase">
                        {t(d.province, language)}
                      </span>
                    </th>
                    <th className="px-3 py-2 text-right">
                      <span className="font-normal text-[10px] text-[#94a3b8] uppercase">
                        {t(d.revenue, language)}
                      </span>
                    </th>
                    <th className="px-3 py-2 text-right">
                      <span className="font-normal text-[10px] text-[#94a3b8] uppercase">
                        {t(d.volume, language)}
                      </span>
                    </th>
                    <th className="px-3 py-2 text-center">
                      <span className="font-normal text-[10px] text-[#94a3b8] uppercase">
                        {t(d.efficiency, language)}
                      </span>
                    </th>
                    <th className="px-3 py-2 text-center">
                      <span className="font-normal text-[10px] text-[#94a3b8] uppercase">
                        {t(d.projects, language)}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(PROVINCE_REVENUE_DATA)
                    .sort((a, b) => b[1].revenue - a[1].revenue)
                    .map(([name, data], i) => (
                      <tr
                        key={i}
                        className="border-b border-[#e2e8f0] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e] transition-colors"
                        data-testid={`row-province-${i}`}
                      >
                        <td className="px-3 py-2.5">
                          <span className="text-xs text-[#202020] dark:text-white font-medium">
                            {name}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-xs text-[#202020] dark:text-white">
                            {formatLAK(data.revenue)} LAK
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-xs text-[#64748b]">
                            {data.tonnage.toLocaleString("en-US")}{" "}
                            {t(d.tons, language)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={` text-xs font-medium ${data.efficiency >= 90 ? "text-[#059669]" : data.efficiency >= 80 ? "text-[#d97706]" : "text-[#ef4444]"}`}
                          >
                            {data.efficiency}%
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="text-xs text-[#64748b]">
                            {formatNumber(data.projects, { maxDecimals: 0 })}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <h3
            className="font-semibold text-[#202020] dark:text-white text-sm mb-4"
            data-testid="text-mineral-share-title"
          >
            {t(d.mineralTypeShare, language)}
          </h3>
          <div className="flex flex-col items-center">
            <div style={{ width: "100%", maxWidth: "260px", height: "220px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mineralShareData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {mineralShareData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`${value.toFixed(2)}%`, ""]}
                    contentStyle={{
                      background: "white",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <text
                    x="50%"
                    y="46%"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-[#202020] dark:fill-white"
                    style={{ fontSize: "24px", fontWeight: "bold" }}
                  >
                    {formatLAK(totalRevenue)}
                  </text>
                  <text
                    x="50%"
                    y="58%"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-[#94a3b8]"
                    style={{ fontSize: "10px" }}
                  >
                    {t(d.totalLAK, language)}
                  </text>
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 mt-3 w-full max-w-[360px]">
              {mineralShareData.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2"
                  data-testid={`legend-mineral-${i}`}
                >
                  <div
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate">
                    {item.name} ({item.value}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
