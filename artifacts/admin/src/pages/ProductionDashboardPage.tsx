import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  PickaxeIcon,
  CalendarIcon,
  BarChart3Icon,
  FilterIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";

const FISCAL_YEARS = [
  "2023 - 2024",
  "2024 - 2025",
  "2025 - 2026",
  "2026 - 2027",
];

const kpiCards = [
  {
    id: "production-today",
    label: "ການຂຸດຄົ້ນມື້ນີ້",
    value: 1250,
    unit: "ໂຕນ",
    change: "+8.5%",
    up: true,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "production-month",
    label: "ການຂຸດຄົ້ນເດືອນນີ້",
    value: 38750,
    unit: "ໂຕນ",
    change: "+12.3%",
    up: true,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "production-year",
    label: "ການຂຸດຄົ້ນປີນີ້",
    value: 465000,
    unit: "ໂຕນ",
    change: "+5.7%",
    up: true,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
];

const productionByMineral = [
  { mineral: "ທອງຄຳ", quantity: 4500, color: "#4f46e5" },
  { mineral: "ທອງແດງ", quantity: 125000, color: "#7c3aed" },
  { mineral: "ແຮ່ເຫຼັກ", quantity: 890000, color: "#06b6d4" },
  { mineral: "ຖ່ານຫີນ", quantity: 520000, color: "#f59e0b" },
  { mineral: "ແຮ່ດີບຸກ", quantity: 8500, color: "#10b981" },
  { mineral: "ຫີນກາວ", quantity: 340000, color: "#ec4899" },
  { mineral: "ຊີມັງ", quantity: 280000, color: "#8b5cf6" },
];

const productionByCompany = [
  { company: "ລາວ ໂກນ ຈຳກັດ", quantity: 285000 },
  { company: "ລ້ານຊ້າງ ມິເນີລາວ", quantity: 245000 },
  { company: "ພູເບ້ຍ ມາຍນິ້ງ", quantity: 198000 },
  { company: "ເອໄອດີຊີ ເທັກໂນໂລຢີ", quantity: 156000 },
  { company: "ແຮ່ທາດລາວ ຈຳກັດ", quantity: 134000 },
  { company: "ບໍລິສັດ ຄຳເຟືອງ", quantity: 112000 },
  { company: "ບໍລິສັດ ທອງຄຳລາວ", quantity: 98000 },
  { company: "ລາວ ມິເນີລາວ ກຣຸບ", quantity: 87000 },
  { company: "ບໍລິສັດ ຊັບພະຍາກອນ", quantity: 76000 },
  { company: "ບໍລິສັດ ແຮ່ທາດສະອາດ", quantity: 65000 },
];

const productionTableData = [
  {
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantity: "1,250 kg",
    date: "2025-03-01",
  },
  {
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantity: "12,500 ໂຕນ",
    date: "2025-03-01",
  },
  {
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ/ທອງແດງ",
    quantity: "8,900 ໂຕນ",
    date: "2025-02-28",
  },
  {
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: "3,200 ໂຕນ",
    date: "2025-02-28",
  },
  {
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "45,000 ໂຕນ",
    date: "2025-02-27",
  },
  {
    company: "ບໍລິສັດ ຄຳເຟືອງ",
    mineral: "ທອງຄຳ",
    quantity: "890 kg",
    date: "2025-02-27",
  },
  {
    company: "ບໍລິສັດ ທອງຄຳລາວ",
    mineral: "ທອງຄຳ",
    quantity: "750 kg",
    date: "2025-02-26",
  },
  {
    company: "ລາວ ມິເນີລາວ ກຣຸບ",
    mineral: "ຖ່ານຫີນ",
    quantity: "28,000 ໂຕນ",
    date: "2025-02-26",
  },
  {
    company: "ບໍລິສັດ ຊັບພະຍາກອນ",
    mineral: "ຫີນກາວ",
    quantity: "15,600 ໂຕນ",
    date: "2025-02-25",
  },
  {
    company: "ບໍລິສັດ ແຮ່ທາດສະອາດ",
    mineral: "ຊີມັງ",
    quantity: "22,000 ໂຕນ",
    date: "2025-02-25",
  },
];

const formatQuantity = (val: number) => {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(0)}K`;
  return val.toLocaleString();
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-lg p-3">
        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mb-1">
          {label}
        </p>
        {payload.map((p: any, i: number) => (
          <p
            key={i}
            className="text-sm font-semibold"
            style={{ color: p.color }}
          >
            {p.name}:{" "}
            {typeof p.value === "number" ? formatQuantity(p.value) : p.value}{" "}
            ໂຕນ
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export const ProductionDashboardPage = (): JSX.Element => {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const isLo = language === "lo";
  const [selectedYear, setSelectedYear] = useState("2025 - 2026");

  const scaledKpi = useMemo(() => {
    const factor =
      selectedYear === "2025 - 2026"
        ? 1.0
        : selectedYear === "2024 - 2025"
          ? 0.88
          : selectedYear === "2023 - 2024"
            ? 0.76
            : 1.12;
    return kpiCards.map((k) => ({
      ...k,
      displayValue: `${Math.round(k.value * factor).toLocaleString()} ${k.unit}`,
    }));
  }, [selectedYear]);

  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <header
        className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col items-start gap-3 pb-3 px-6 w-full bg-[#f8faff] dark:bg-[#0f111a]"
        data-testid="header-production"
      >
        <div className="flex flex-col items-start gap-1.5 w-full mt-4 mb-4">
          <nav
            className="flex items-center w-full"
            data-testid="breadcrumb-production"
          >
            <div className="inline-flex items-center gap-1.5">
              <span className="text-base text-[#64748b] dark:text-[#94a3b8]">
                ພາບລວມ
              </span>
              <span className="text-[#64748b] dark:text-[#94a3b8]">/</span>
              <span className="text-base text-[#4f46e5] font-medium">
                ການຂຸດຄົ້ນ ແລະ ການຜະລິດ
              </span>
            </div>
          </nav>
          <div className="flex items-center gap-3 w-full flex-wrap">
            <div className="flex-1">
              <h1
                className="flex items-center font-semibold text-[#202020] dark:text-[#e2e8f0] text-2xl"
                data-testid="text-page-title"
              >
                ການຂຸດຄົ້ນ ແລະ ການຜະລິດ
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {language === "lo"
                  ? "ແດສບອດພາບລວມການຂຸດຄົ້ນ ແລະ ການຜະລິດແຮ່ທາດ ລາຍໂຄງການ"
                  : "Dashboard overview of mineral extraction and production by project"}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-lg px-3 py-1.5">
                <CalendarIcon className="size-4 text-[#64748b] dark:text-[#94a3b8]" />
                <select
                  className="bg-transparent text-sm text-[#202020] dark:text-[#e2e8f0] outline-none cursor-pointer"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  data-testid="select-fiscal-year"
                >
                  {FISCAL_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-6 p-6 pt-1 pb-4">
          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
            data-testid="section-kpi-cards"
          >
            {scaledKpi.map((card, i) => (
              <Card
                key={card.id}
                className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl p-4 bg-white dark:bg-[#1e1e2e] shadow-none"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between mb-3 gap-2">
                  <div className={`${card.color} rounded-lg p-2.5`}>
                    <PickaxeIcon className={`size-5 ${card.iconColor}`} />
                  </div>
                  <div
                    className={`flex items-center gap-1 text-xs font-semibold ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.up ? (
                      <TrendingUpIcon className="size-3.5" />
                    ) : (
                      <TrendingDownIcon className="size-3.5" />
                    )}
                    {card.change}
                  </div>
                </div>
                <p
                  className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl"
                  data-testid={`text-kpi-value-${card.id}`}
                >
                  {card.displayValue}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {card.label}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl p-5 bg-white dark:bg-[#1e1e2e] shadow-none"
              data-testid="chart-production-by-mineral"
            >
              <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <BarChart3Icon className="size-5 text-[#4f46e5]" />
                  <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                    ການຜະລິດແຍກຕາມແຮ່ທາດ
                  </h3>
                </div>
                <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                  {selectedYear}
                </Badge>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={productionByMineral}
                  layout="vertical"
                  barSize={20}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={formatQuantity}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="mineral"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    width={80}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="quantity"
                    fill="#4f46e5"
                    radius={[0, 4, 4, 0]}
                    name="ປະລິມານ"
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card
              className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl p-5 bg-white dark:bg-[#1e1e2e] shadow-none"
              data-testid="chart-production-by-company"
            >
              <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <BarChart3Icon className="size-5 text-[#7c3aed]" />
                  <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                    ການຜະລິດແຍກຕາມບໍລິສັດ (Top 10)
                  </h3>
                </div>
                <Badge className="bg-[#f5f3ff] text-[#7c3aed] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                  Top 10
                </Badge>
              </div>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={productionByCompany}
                  layout="vertical"
                  barSize={18}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={formatQuantity}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="company"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    width={140}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="quantity"
                    fill="#7c3aed"
                    radius={[0, 4, 4, 0]}
                    name="ປະລິມານ"
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card
            className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl p-5 bg-white dark:bg-[#1e1e2e] shadow-none"
            data-testid="table-production-detail"
          >
            <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <FilterIcon className="size-5 text-[#4f46e5]" />
                <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-base">
                  ລາຍລະອຽດການຜະລິດ
                </h3>
              </div>
              <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                {formatNumber(productionTableData.length)} ລາຍການ
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-production">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2e2e3e]">
                    <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      #
                    </th>
                    <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ບໍລິສັດ
                    </th>
                    <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ແຮ່ທາດ
                    </th>
                    <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ປະລິມານ
                    </th>
                    <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ວັນທີ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {productionTableData.map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-[#f1f5f9] dark:border-[#1e1e2e] last:border-b-0"
                      data-testid={`row-production-${i}`}
                    >
                      <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                        {i + 1}
                      </td>
                      <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                        {row.company}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate">
                          {row.mineral}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                        {formatNumber(row.quantity)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-[#64748b] dark:text-[#94a3b8]">
                        {row.date}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};
