import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  SearchIcon,
  DownloadIcon,
  GlobeIcon,
  BanknoteIcon,
  CheckCircleIcon,
  ClockIcon,
  ShipIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const KPI_CARDS = [
  {
    id: "fob-total",
    labelLo: "ມູນຄ່າ FOB ລວມ",
    labelEn: "Total FOB Value",
    value: 245000000,
    change: "+8.2%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "cif-total",
    labelLo: "ມູນຄ່າ CIF ລວມ",
    labelEn: "Total CIF Value",
    value: 268000000,
    change: "+7.8%",
    up: true,
    icon: BanknoteIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "forex-received",
    labelLo: "ເງິນຕາຕ່າງປະເທດ",
    labelEn: "Foreign Currency Received",
    value: 198000000,
    change: "+12.5%",
    up: true,
    icon: GlobeIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "shipments",
    labelLo: "ການສົ່ງອອກທັງໝົດ",
    labelEn: "Total Shipments",
    value: 1842,
    change: "+156",
    up: true,
    icon: ShipIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];

const MONTHLY_DATA = [
  {
    month: "ມ.ກ.",
    monthEn: "Jan",
    fob: 38000000,
    cif: 42000000,
    forex: 30000000,
  },
  {
    month: "ກ.ພ.",
    monthEn: "Feb",
    fob: 40000000,
    cif: 44000000,
    forex: 32000000,
  },
  {
    month: "ມີ.ນ.",
    monthEn: "Mar",
    fob: 42000000,
    cif: 46000000,
    forex: 34000000,
  },
  {
    month: "ເມ.ສ.",
    monthEn: "Apr",
    fob: 41000000,
    cif: 45000000,
    forex: 33000000,
  },
  {
    month: "ພ.ພ.",
    monthEn: "May",
    fob: 43000000,
    cif: 47000000,
    forex: 35000000,
  },
  {
    month: "ມິ.ຖ.",
    monthEn: "Jun",
    fob: 41000000,
    cif: 44000000,
    forex: 34000000,
  },
];

const RECORDS = [
  {
    id: 1,
    shipNo: "EXP-2026-0458",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    fob: "$2,450,000",
    cif: "$2,680,000",
    currency: "USD",
    bankVerified: true,
    date: "2026-03-12",
  },
  {
    id: 2,
    shipNo: "EXP-2026-0459",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    fob: "$5,800,000",
    cif: "$6,120,000",
    currency: "USD",
    bankVerified: true,
    date: "2026-03-11",
  },
  {
    id: 3,
    shipNo: "EXP-2026-0460",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    mineral: "ເງິນ",
    mineralEn: "Silver",
    fob: "$1,200,000",
    cif: "$1,350,000",
    currency: "USD",
    bankVerified: false,
    date: "2026-03-10",
  },
  {
    id: 4,
    shipNo: "EXP-2026-0461",
    company: "ບໍລິສັດ ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    fob: "$980,000",
    cif: "$1,050,000",
    currency: "THB",
    bankVerified: true,
    date: "2026-03-09",
  },
  {
    id: 5,
    shipNo: "EXP-2026-0462",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ",
    companyEn: "Lao Minerals Ltd",
    mineral: "ສັງກະສີ",
    mineralEn: "Zinc",
    fob: "$750,000",
    cif: "$820,000",
    currency: "CNY",
    bankVerified: false,
    date: "2026-03-08",
  },
];

const fmtM = (v: number) => `$${(v / 1000000).toFixed(0)}M`;

export function CmsDashboardPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [search, setSearch] = useState("");
  const filtered = RECORDS.filter(
    (r) =>
      !search.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.companyEn).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.shipNo).includes(normalizeSearchText(search)),
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-cms-dashboard"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Customs" : "ພາສີ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "CMS Dashboard" : "ແຜງຄວບຄຸມ CMS"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]"
            data-testid="heading"
          >
            {isEn ? "Customs Management Dashboard" : "ແຜງຄວບຄຸມລະບົບພາສີ"}
          </h1>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            <span>{isEn ? "Export" : "ສົ່ງອອກ"}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
                data-testid={`card-${c.id}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.value > 100000
                        ? fmtM(c.value)
                        : c.value.toLocaleString()}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {c.up ? (
                    <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4 text-[#dc2626]" />
                  )}
                  <span
                    className={`text-sm font-medium ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {c.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Monthly FOB / CIF / Forex" : "FOB / CIF / ເງິນຕາ ລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={MONTHLY_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "monthEn" : "month"}
                tick={{ fontSize: 12 }}
              />
              <YAxis tickFormatter={fmtM} tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(v: number) => `$${(v / 1000000).toFixed(1)}M`}
              />
              <Legend />
              <Bar
                dataKey="fob"
                name="FOB"
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="cif"
                name="CIF"
                fill="#0891b2"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="forex"
                name={isEn ? "Forex Received" : "ເງິນຕາ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
          data-testid="table-cms"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn
                ? "Export & Forex Verification"
                : "ການຢັ້ງຢືນການສົ່ງອອກ ແລະ ເງິນຕາ"}
            </h3>
            <div className="relative max-w-xs w-full">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                data-testid="input-search"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Shipment No." : "ເລກສົ່ງອອກ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່ທາດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">FOB</th>
                  <th className="text-right py-3 px-2 font-medium">CIF</th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Currency" : "ສະກຸນ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Bank Verified" : "ທະນາຄານຢັ້ງຢືນ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Date" : "ວັນທີ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                    data-testid={`row-${r.id}`}
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.shipNo}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-[#64748b]">
                      {isEn ? r.mineralEn : r.mineral}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {r.fob}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {r.cif}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5]">
                        {r.currency}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      {r.bankVerified ? (
                        <CheckCircleIcon className="size-4 text-[#16a34a] mx-auto" />
                      ) : (
                        <ClockIcon className="size-4 text-[#d97706] mx-auto" />
                      )}
                    </td>
                    <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                      {r.date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
