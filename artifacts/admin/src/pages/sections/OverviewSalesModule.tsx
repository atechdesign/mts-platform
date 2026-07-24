import { useState } from "react";
import {
  DollarSignIcon,
  ShipIcon,
  BarChart3Icon,
  BuildingIcon,
  RefreshCwIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  LineChart,
  Line,
} from "recharts";
import { useLanguage } from "@/lib/useLanguage";
import translations from "@/lib/translations";

const ed = translations.executiveDashboard;

type ViewTab = "overview" | "export" | "domestic" | "border";
type ExportSubTab = "product" | "exporter" | "border";

interface PiePayload {
  payload: { name: string; nameEn: string };
}

const TODAY_EXPORT = 2_840_000;
const TODAY_DOMESTIC = 186_000;
const TODAY_TOTAL = TODAY_EXPORT + TODAY_DOMESTIC;

const MONTHLY_SALES = [
  {
    month: "ຕ.ລ",
    monthEn: "Oct",
    export: 8420000,
    domestic: 620000,
    total: 9040000,
  },
  {
    month: "ພ.ຈ",
    monthEn: "Nov",
    export: 9150000,
    domestic: 780000,
    total: 9930000,
  },
  {
    month: "ທ.ວ",
    monthEn: "Dec",
    export: 10200000,
    domestic: 850000,
    total: 11050000,
  },
  {
    month: "ມ.ກ",
    monthEn: "Jan",
    export: 9800000,
    domestic: 720000,
    total: 10520000,
  },
  {
    month: "ກ.ພ",
    monthEn: "Feb",
    export: 8600000,
    domestic: 690000,
    total: 9290000,
  },
  {
    month: "ມ.ນ",
    monthEn: "Mar",
    export: 11400000,
    domestic: 910000,
    total: 12310000,
  },
];

const TOP_EXPORT_PRODUCTS = [
  {
    name: "ຄຳແປຮູບ",
    nameEn: "Processed Gold",
    value: 637606493,
    pct: 42.1,
    color: "#f59e0b",
  },
  {
    name: "ທອງແດງ",
    nameEn: "Copper",
    value: 241082064,
    pct: 15.9,
    color: "#f97316",
  },
  {
    name: "ເງິນ",
    nameEn: "Silver",
    value: 97782064,
    pct: 6.5,
    color: "#94a3b8",
  },
  {
    name: "ເກືອໂປຕາສ",
    nameEn: "Potash",
    value: 50818406,
    pct: 3.4,
    color: "#22c55e",
  },
  {
    name: "ບ໋ອກໄຊ",
    nameEn: "Bauxite",
    value: 31498942,
    pct: 2.1,
    color: "#8b5cf6",
  },
  { name: "ດີບຸກ", nameEn: "Tin", value: 23046602, pct: 1.5, color: "#06b6d4" },
  {
    name: "ສັງກະສີ",
    nameEn: "Zinc",
    value: 17697400,
    pct: 1.2,
    color: "#ec4899",
  },
  {
    name: "ອື່ນໆ",
    nameEn: "Others",
    value: 52861505,
    pct: 3.5,
    color: "#e2e8f0",
  },
];

const TOP_DOMESTIC_PRODUCTS = [
  {
    name: "ທອງແດງ",
    nameEn: "Copper",
    value: 4820000,
    pct: 38.2,
    color: "#f97316",
  },
  {
    name: "ຖ່ານຫີນ",
    nameEn: "Coal",
    value: 2650000,
    pct: 21.0,
    color: "#374151",
  },
  {
    name: "ຄຳແປຮູບ",
    nameEn: "Processed Gold",
    value: 1840000,
    pct: 14.6,
    color: "#f59e0b",
  },
  { name: "ດີບຸກ", nameEn: "Tin", value: 1200000, pct: 9.5, color: "#8b5cf6" },
  {
    name: "ສັງກະສີ",
    nameEn: "Zinc",
    value: 980000,
    pct: 7.8,
    color: "#06b6d4",
  },
];

const TOP_EXPORTERS = [
  {
    rank: 1,
    company: "ບ/ສ ພູເບ້ຍ ມາຍນິ້ງ ຈຳກັດ",
    value: 332190635,
    mineral: "ທອງຄຳ+ທອງແດງ",
    mineralEn: "Gold+Copper",
    growth: "+14.2%",
  },
  {
    rank: 2,
    company: "ບ/ສ ສາມສ້າງ ມິນໂຣນ ຈຳກັດ",
    value: 303472048,
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    growth: "+9.8%",
  },
  {
    rank: 3,
    company: "ບ/ສ ພົນເພັ້ງ ຜ/ຊ ກຽວ",
    value: 75377416,
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    growth: "+6.1%",
  },
  {
    rank: 4,
    company: "ບ/ສ ລາວ-ຈີຕຸ້ ມາຍນິ້ງ",
    value: 44608823,
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    growth: "+18.5%",
  },
  {
    rank: 5,
    company: "ບ/ສ ລາວ ອຣິ ນ໋ຍ ທ",
    value: 42477941,
    mineral: "ດີບຸກ+ສັງກະສີ",
    mineralEn: "Tin+Zinc",
    growth: "+3.2%",
  },
  {
    rank: 6,
    company: "ບ/ສ ຟີ ເຄັ ມ",
    value: 36873459,
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    growth: "+11.7%",
  },
  {
    rank: 7,
    company: "ບ/ສ ດາວ ເພ",
    value: 32043400,
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    growth: "-2.1%",
  },
  {
    rank: 8,
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີ",
    value: 31498942,
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    growth: "+7.4%",
  },
];

const BORDER_EXPORT = [
  {
    border: "ດ່ານ ສາວັນ-ລາວ-ບາວ",
    value: 485200000,
    pct: 32.0,
    trips: 2840,
    color: "#4f46e5",
  },
  {
    border: "ດ່ານ ໂພນທອງ-ຊາຍຟ",
    value: 382100000,
    pct: 25.2,
    trips: 2310,
    color: "#06b6d4",
  },
  {
    border: "ດ່ານ ດ່ານທ່ານ-ຍຸງ",
    value: 298400000,
    pct: 19.7,
    trips: 1920,
    color: "#22c55e",
  },
  {
    border: "ດ່ານ ນ້ຳຫ້ວຍ-ຈອຫ່ຼ",
    value: 185600000,
    pct: 12.2,
    trips: 1150,
    color: "#f59e0b",
  },
  {
    border: "ດ່ານ ວ່ານຕ້າຍ",
    value: 164800000,
    pct: 10.9,
    trips: 980,
    color: "#8b5cf6",
  },
];

function fmt(n: number) {
  return n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(2)}M`
    : n >= 1000
      ? `$${(n / 1000).toFixed(0)}K`
      : `$${n.toLocaleString()}`;
}

const COLORS = [
  "#f59e0b",
  "#f97316",
  "#94a3b8",
  "#22c55e",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#e2e8f0",
];

const PIE_EXPORT_DOMESTIC = (
  totalExport: number,
  totalDomestic: number,
  isLo: boolean,
) => [
  {
    name: isLo ? ed.exportSale.lo : ed.exportSale.en,
    value: totalExport,
    color: "#4f46e5",
  },
  {
    name: isLo ? ed.domesticSale.lo : ed.domesticSale.en,
    value: totalDomestic,
    color: "#22c55e",
  },
];

export function OverviewSalesModule() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [view, setView] = useState<
    "overview" | "export" | "domestic" | "border"
  >("overview");
  const [exportTab, setExportTab] = useState<"product" | "exporter" | "border">(
    "product",
  );

  const totalExport = MONTHLY_SALES.reduce((s, m) => s + m.export, 0);
  const totalDomestic = MONTHLY_SALES.reduce((s, m) => s + m.domestic, 0);
  const totalSales = totalExport + totalDomestic;

  const pieData = PIE_EXPORT_DOMESTIC(totalExport, totalDomestic, isLo);

  const todayCards = [
    {
      label: isLo ? ed.totalSale.lo : ed.totalSale.en,
      value: fmt(TODAY_TOTAL),
      icon: DollarSignIcon,
      color: "#4f46e5",
      bg: "#eef2ff",
    },
    {
      label: isLo ? ed.exportSale.lo : ed.exportSale.en,
      value: fmt(TODAY_EXPORT),
      icon: ShipIcon,
      color: "#06b6d4",
      bg: "#ecfeff",
    },
    {
      label: isLo ? ed.domesticSale.lo : ed.domesticSale.en,
      value: fmt(TODAY_DOMESTIC),
      icon: BuildingIcon,
      color: "#22c55e",
      bg: "#f0fdf4",
    },
  ];

  const ytdCards = [
    {
      label: isLo ? ed.totalSale.lo : ed.totalSale.en,
      value: fmt(totalSales),
      icon: DollarSignIcon,
      color: "#4f46e5",
      bg: "#eef2ff",
    },
    {
      label: isLo ? ed.exportSale.lo : ed.exportSale.en,
      value: fmt(totalExport),
      icon: ShipIcon,
      color: "#06b6d4",
      bg: "#ecfeff",
    },
    {
      label: isLo ? ed.domesticSale.lo : ed.domesticSale.en,
      value: fmt(totalDomestic),
      icon: BuildingIcon,
      color: "#22c55e",
      bg: "#f0fdf4",
    },
    {
      label: isLo ? ed.totalSaleValueUSD.lo : ed.totalSaleValueUSD.en,
      value: `$${(totalSales / 1e6).toFixed(1)}M`,
      icon: BarChart3Icon,
      color: "#8b5cf6",
      bg: "#f5f3ff",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#202020] dark:text-white ">
            {isLo ? ed.sectionSalesSummary.lo : ed.sectionSalesSummary.en}
          </h2>
          <p className="text-sm text-[#64748b]  mt-0.5">
            {isLo ? ed.salesSubtitle.lo : ed.salesSubtitle.en}
          </p>
        </div>
        <button className="flex items-center gap-1.5 text-xs text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] rounded-lg px-3 py-1.5 hover:bg-[#f5f3ff] ">
          <RefreshCwIcon className="w-3 h-3" />{" "}
          {isLo ? ed.refresh.lo : ed.refresh.en}
        </button>
      </div>

      {/* Today Summary */}
      <div>
        <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wide mb-2 ">
          {isLo ? ed.todaySummary.lo : ed.todaySummary.en}
        </p>
        <div className="grid grid-cols-3 gap-4">
          {todayCards.map((c) => (
            <div
              key={c.label}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4"
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: c.bg }}
                >
                  <c.icon className="w-4.5 h-4.5" style={{ color: c.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-lg font-bold text-[#202020]  leading-tight">
                    {c.value}
                  </p>
                  <p className="text-[10px] text-[#64748b] ">{c.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* YTD Summary */}
      <div>
        <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wide mb-2 ">
          {isLo ? ed.ytdSummary.lo : ed.ytdSummary.en}
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {ytdCards.map((c) => (
            <div
              key={c.label}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4"
            >
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: c.bg }}
                >
                  <c.icon className="w-4.5 h-4.5" style={{ color: c.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-lg font-bold text-[#202020]  leading-tight">
                    {c.value}
                  </p>
                  <p className="text-[10px] text-[#64748b] ">{c.label}</p>
                  <p className="text-[10px] text-[#94a3b8]  mt-0.5">YTD</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Export vs Domestic Pie Chart */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
        <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
          {isLo ? ed.exportVsDomestic.lo : ed.exportVsDomestic.en}
        </h3>
        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <div style={{ width: 200, height: 180, flexShrink: 0 }}>
            <PieChart width={200} height={180}>
              <Pie
                data={pieData}
                dataKey="value"
                outerRadius={85}
                innerRadius={45}
                strokeWidth={2}
                stroke="#fff"
              >
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => [fmt(v), ""]}
                contentStyle={{ fontSize: 12 }}
              />
            </PieChart>
          </div>
          <div className="flex-1 space-y-3">
            {pieData.map((p, i) => (
              <div key={i}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="text-sm font-medium text-[#374151] ">
                      {p.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#202020] ">
                    {fmt(p.value)}
                  </span>
                </div>
                <div className="h-2 bg-[#f1f5f9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${((p.value / totalSales) * 100).toFixed(1)}%`,
                      backgroundColor: p.color,
                    }}
                  />
                </div>
                <p className="text-[10px] text-[#94a3b8]  mt-0.5">
                  {((p.value / totalSales) * 100).toFixed(1)}%
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-2 border-b border-[#f1f5f9]">
        {(
          [
            {
              id: "overview" as ViewTab,
              labelLo: "ພາບລວມ",
              labelEn: "Overview",
            },
            {
              id: "export" as ViewTab,
              labelLo: ed.topExportByProduct.lo,
              labelEn: ed.topExportByProduct.en,
            },
            {
              id: "domestic" as ViewTab,
              labelLo: ed.top5DomesticSale.lo,
              labelEn: ed.top5DomesticSale.en,
            },
            {
              id: "border" as ViewTab,
              labelLo: "ດ່ານສົ່ງອອກ",
              labelEn: "Border Gates",
            },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            className={`px-4 py-2.5 text-sm  border-b-2 transition-colors whitespace-nowrap ${
              view === t.id
                ? "border-[#4f46e5] text-[#4f46e5]"
                : "border-transparent text-[#64748b] hover:text-[#374151]"
            }`}
          >
            {isLo ? t.labelLo : t.labelEn}
          </button>
        ))}
      </div>

      {view === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              {isLo ? ed.monthlySalesTrend.lo : ed.monthlySalesTrend.en}
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={MONTHLY_SALES}>
                <defs>
                  <linearGradient id="expG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="domG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey={isLo ? "month" : "monthEn"}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                />
                <Tooltip
                  formatter={(v: number, n: string) => [
                    fmt(v),
                    n === "export"
                      ? isLo
                        ? ed.exportSale.lo
                        : ed.exportSale.en
                      : isLo
                        ? ed.domesticSale.lo
                        : ed.domesticSale.en,
                  ]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="export"
                  stroke="#4f46e5"
                  fill="url(#expG)"
                  strokeWidth={2}
                  name="export"
                />
                <Area
                  type="monotone"
                  dataKey="domestic"
                  stroke="#22c55e"
                  fill="url(#domG)"
                  strokeWidth={2}
                  name="domestic"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              {isLo ? ed.topExporters.lo : ed.topExporters.en}
            </h3>
            <div className="space-y-2">
              {TOP_EXPORTERS.slice(0, 6).map((e, i) => (
                <div key={e.rank} className="flex items-center gap-3 py-1.5">
                  <span className="text-xs font-bold text-[#94a3b8] w-5 text-right ">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#374151]  truncate">
                      {e.company}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] ">
                      {isLo ? e.mineral : e.mineralEn}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-[#202020] ">
                      {fmt(e.value)}
                    </p>
                    <p
                      className={`text-[10px]  ${e.growth.startsWith("+") ? "text-green-600" : "text-red-500"}`}
                    >
                      {e.growth}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {view === "export" && (
        <div className="space-y-4">
          {/* Sub-tabs: by Product / by Exporter / by Border */}
          <div className="flex gap-2">
            {(
              [
                {
                  id: "product" as ExportSubTab,
                  labelLo: ed.topExportByProduct.lo,
                  labelEn: ed.topExportByProduct.en,
                },
                {
                  id: "exporter" as ExportSubTab,
                  labelLo: ed.topExportByExporter.lo,
                  labelEn: ed.topExportByExporter.en,
                },
                {
                  id: "border" as ExportSubTab,
                  labelLo: ed.topExportByBorder.lo,
                  labelEn: ed.topExportByBorder.en,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setExportTab(tab.id)}
                className={`px-3 py-1.5 text-xs  rounded-lg border transition-colors ${
                  exportTab === tab.id
                    ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                    : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"
                }`}
              >
                {isLo ? tab.labelLo : tab.labelEn}
              </button>
            ))}
          </div>

          {exportTab === "product" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
                <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                  {isLo ? ed.topExportByProduct.lo : ed.topExportByProduct.en}
                </h3>
                <div className="flex flex-col lg:flex-row gap-4 items-start">
                  <div style={{ width: 180, height: 180, flexShrink: 0 }}>
                    <PieChart width={180} height={180}>
                      <Pie
                        data={TOP_EXPORT_PRODUCTS}
                        dataKey="value"
                        outerRadius={85}
                        innerRadius={45}
                        strokeWidth={2}
                        stroke="#fff"
                      >
                        {TOP_EXPORT_PRODUCTS.map((_, i) => (
                          <Cell key={i} fill={COLORS[i]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(
                          v: number,
                          _n: string,
                          props: PiePayload,
                        ) => [
                          fmt(v),
                          isLo ? props.payload.name : props.payload.nameEn,
                        ]}
                        contentStyle={{ fontSize: 12 }}
                      />
                    </PieChart>
                  </div>
                  <div className="flex-1 space-y-2">
                    {TOP_EXPORT_PRODUCTS.map((p, i) => (
                      <div key={p.name} className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: COLORS[i] }}
                        />
                        <span className="text-xs text-[#374151]  flex-1 truncate">
                          {isLo ? p.name : p.nameEn}
                        </span>
                        <span className="text-xs font-semibold text-[#202020] ">
                          {p.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
                <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                  {isLo
                    ? ed.exportValueByProduct.lo
                    : ed.exportValueByProduct.en}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#f1f5f9]">
                        <th className="text-left py-2 text-[#94a3b8] ">
                          {isLo ? ed.product.lo : ed.product.en}
                        </th>
                        <th className="text-right py-2 text-[#94a3b8] ">
                          {isLo ? ed.value.lo : ed.value.en}
                        </th>
                        <th className="text-right py-2 text-[#94a3b8] ">
                          {isLo ? ed.share.lo : ed.share.en}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {TOP_EXPORT_PRODUCTS.map((p, i) => (
                        <tr key={i} className="border-b border-[#f8fafc]">
                          <td className="py-2  text-[#374151]">
                            {isLo ? p.name : p.nameEn}
                          </td>
                          <td className="py-2 text-right  font-semibold text-[#202020] dark:text-[#e2e8f0]">
                            {fmt(p.value)}
                          </td>
                          <td className="py-2 text-right  text-[#4f46e5]">
                            {p.pct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {exportTab === "exporter" && (
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#f1f5f9]">
                <h3 className="font-semibold text-[#202020]  text-sm">
                  {isLo ? ed.topExportByExporter.lo : ed.topExportByExporter.en}
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
                      <th className="text-left px-5 py-3 text-[#94a3b8] ">
                        {isLo ? ed.rank.lo : ed.rank.en}
                      </th>
                      <th className="text-left px-5 py-3 text-[#94a3b8] ">
                        {isLo ? ed.exporter.lo : ed.exporter.en}
                      </th>
                      <th className="text-left px-5 py-3 text-[#94a3b8] ">
                        {isLo ? ed.mineral.lo : ed.mineral.en}
                      </th>
                      <th className="text-right px-5 py-3 text-[#94a3b8] ">
                        {isLo ? ed.value.lo : ed.value.en}
                      </th>
                      <th className="text-right px-5 py-3 text-[#94a3b8] ">
                        {isLo ? ed.growth.lo : ed.growth.en}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {TOP_EXPORTERS.map((e) => (
                      <tr
                        key={e.rank}
                        className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                      >
                        <td className="px-5 py-3 text-[#94a3b8] ">{e.rank}</td>
                        <td className="px-5 py-3  text-[#202020] font-medium">
                          {e.company}
                        </td>
                        <td className="px-5 py-3  text-[#64748b]">
                          {isLo ? e.mineral : e.mineralEn}
                        </td>
                        <td className="px-5 py-3 text-right  font-semibold text-[#202020] dark:text-[#e2e8f0]">
                          {fmt(e.value)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right  font-semibold ${e.growth.startsWith("+") ? "text-green-600" : "text-red-500"}`}
                        >
                          {e.growth}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {exportTab === "border" && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
                <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                  {isLo ? ed.topExportByBorder.lo : ed.topExportByBorder.en}
                </h3>
                <div className="space-y-4">
                  {BORDER_EXPORT.map((b, i) => (
                    <div key={b.border}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#94a3b8] w-4 text-center ">
                            {i + 1}
                          </span>
                          <span className="text-sm text-[#374151] ">
                            {b.border}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-[#94a3b8] ">
                            {b.trips.toLocaleString()}{" "}
                            {isLo ? ed.tripsShort.lo : ed.tripsShort.en}
                          </span>
                          <span className="text-sm font-bold text-[#202020] ">
                            {fmt(b.value)}
                          </span>
                          <span className="text-xs text-[#4f46e5]  font-medium">
                            {b.pct}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${b.pct}%`,
                            backgroundColor: b.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
                <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                  {isLo ? ed.valueByBorderGate.lo : ed.valueByBorderGate.en}
                </h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={BORDER_EXPORT} barSize={24}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#f1f5f9"
                    />
                    <XAxis
                      dataKey="border"
                      tick={{ fontSize: 9, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                    />
                    <Tooltip
                      formatter={(v: number) => [
                        fmt(v),
                        isLo ? ed.exportSale.lo : ed.exportSale.en,
                      ]}
                      contentStyle={{ fontSize: 12 }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {BORDER_EXPORT.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {view === "domestic" && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f1f5f9]">
              <h3 className="font-semibold text-[#202020]  text-sm">
                {isLo ? ed.top5DomesticSale.lo : ed.top5DomesticSale.en}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
                    <th className="text-left px-5 py-3 text-[#94a3b8] ">
                      {isLo ? ed.rank.lo : ed.rank.en}
                    </th>
                    <th className="text-left px-5 py-3 text-[#94a3b8] ">
                      {isLo ? ed.product.lo : ed.product.en}
                    </th>
                    <th className="text-right px-5 py-3 text-[#94a3b8] ">
                      {isLo ? ed.value.lo : ed.value.en}
                    </th>
                    <th className="text-right px-5 py-3 text-[#94a3b8] ">
                      {isLo ? ed.share.lo : ed.share.en}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {TOP_DOMESTIC_PRODUCTS.map((p, i) => (
                    <tr
                      key={i}
                      className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                    >
                      <td className="px-5 py-3 text-[#94a3b8] ">{i + 1}</td>
                      <td className="px-5 py-3  text-[#202020] font-medium">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          {isLo ? p.name : p.nameEn}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right  font-semibold text-[#202020] dark:text-[#e2e8f0]">
                        {fmt(p.value)}
                      </td>
                      <td className="px-5 py-3 text-right  text-[#4f46e5]">
                        {p.pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              {isLo ? ed.domesticSalesTrend.lo : ed.domesticSalesTrend.en}
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={MONTHLY_SALES}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey={isLo ? "month" : "monthEn"}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(1)}M`}
                />
                <Tooltip
                  formatter={(v: number) => [
                    fmt(v),
                    isLo ? ed.domesticSale.lo : ed.domesticSale.en,
                  ]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Line
                  type="monotone"
                  dataKey="domestic"
                  stroke="#22c55e"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#22c55e" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {view === "border" && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              {isLo ? ed.topExportByBorderGate.lo : ed.topExportByBorderGate.en}
            </h3>
            <div className="space-y-4">
              {BORDER_EXPORT.map((b, i) => (
                <div key={b.border}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#94a3b8] w-4 text-center ">
                        {i + 1}
                      </span>
                      <span className="text-sm text-[#374151] ">
                        {b.border}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-[#94a3b8] ">
                        {b.trips.toLocaleString()}{" "}
                        {isLo ? ed.tripsShort.lo : ed.tripsShort.en}
                      </span>
                      <span className="text-sm font-bold text-[#202020] ">
                        {fmt(b.value)}
                      </span>
                      <span className="text-xs text-[#4f46e5]  font-medium">
                        {b.pct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${b.pct}%`, backgroundColor: b.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              {isLo ? ed.valueByBorderGate.lo : ed.valueByBorderGate.en}
            </h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={BORDER_EXPORT} barSize={24}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#f1f5f9"
                />
                <XAxis
                  dataKey="border"
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1e6).toFixed(0)}M`}
                />
                <Tooltip
                  formatter={(v: number) => [
                    fmt(v),
                    isLo ? ed.exportSale.lo : ed.exportSale.en,
                  ]}
                  contentStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {BORDER_EXPORT.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
