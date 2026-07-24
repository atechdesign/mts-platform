import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MonitorSmartphoneIcon,
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  CloudIcon,
  ShieldCheckIcon,
  SearchIcon,
  DownloadIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GlobeIcon,
  ServerIcon,
  CreditCardIcon,
  BarChart3Icon,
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
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { formatNumber } from "@/lib/utils";


const KPI_CARDS = [
  {
    id: "total-digital",
    labelLo: "ຄ່າບໍລິກາດິຈິຕອລລວມ",
    labelEn: "Total Digital Service Fee",
    value: 4850000,
    change: "+12.8%",
    up: true,
    icon: MonitorSmartphoneIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "collected",
    labelLo: "ເກັບໄດ້ແລ້ວ",
    labelEn: "Collected",
    value: 4200000,
    change: "+15.2%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "active-services",
    labelLo: "ບໍລິການທີ່ເຄື່ອນໄຫວ",
    labelEn: "Active Digital Services",
    value: 342,
    change: "+28",
    up: true,
    icon: CloudIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າຊຳລະ",
    labelEn: "Pending Payment",
    value: 650000,
    change: "+3.1%",
    up: true,
    icon: CreditCardIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const MONTHLY_DATA = [
  {
    month: "ມ.ກ.",
    monthEn: "Jan",
    platform: 180000,
    api: 120000,
    cloud: 80000,
  },
  {
    month: "ກ.ພ.",
    monthEn: "Feb",
    platform: 195000,
    api: 130000,
    cloud: 85000,
  },
  {
    month: "ມີ.ນ.",
    monthEn: "Mar",
    platform: 210000,
    api: 125000,
    cloud: 90000,
  },
  {
    month: "ເມ.ສ.",
    monthEn: "Apr",
    platform: 225000,
    api: 140000,
    cloud: 95000,
  },
  {
    month: "ພ.ພ.",
    monthEn: "May",
    platform: 240000,
    api: 150000,
    cloud: 100000,
  },
  {
    month: "ມິ.ຖ.",
    monthEn: "Jun",
    platform: 260000,
    api: 155000,
    cloud: 110000,
  },
  {
    month: "ກ.ລ.",
    monthEn: "Jul",
    platform: 245000,
    api: 145000,
    cloud: 105000,
  },
  {
    month: "ສ.ຫ.",
    monthEn: "Aug",
    platform: 270000,
    api: 160000,
    cloud: 115000,
  },
  {
    month: "ກ.ຍ.",
    monthEn: "Sep",
    platform: 255000,
    api: 165000,
    cloud: 120000,
  },
  {
    month: "ຕ.ລ.",
    monthEn: "Oct",
    platform: 280000,
    api: 170000,
    cloud: 125000,
  },
  {
    month: "ພ.ຈ.",
    monthEn: "Nov",
    platform: 290000,
    api: 175000,
    cloud: 130000,
  },
  {
    month: "ທ.ວ.",
    monthEn: "Dec",
    platform: 300000,
    api: 180000,
    cloud: 135000,
  },
];

const SERVICE_TYPE_DATA = [
  {
    name: "Platform Fee",
    nameLo: "ຄ່າແພັດຟອມ",
    value: 2100000,
    color: "#4f46e5",
  },
  {
    name: "API Access",
    nameLo: "ຄ່າເຂົ້າເຖິງ API",
    value: 1400000,
    color: "#0891b2",
  },
  {
    name: "Cloud Storage",
    nameLo: "ຄ່າ Cloud Storage",
    value: 850000,
    color: "#d97706",
  },
  {
    name: "Data Processing",
    nameLo: "ຄ່າປະມວນຜົນ",
    value: 500000,
    color: "#16a34a",
  },
];

const RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    serviceType: "MTS Platform Access",
    serviceTypeLo: "ຄ່າເຂົ້າໃຊ້ແພັດຟອມ MTS",
    assessed: "$45,000",
    paid: "$45,000",
    balance: "$0",
    period: "2026 Q1",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    serviceType: "API Integration",
    serviceTypeLo: "ການເຊື່ອມຕໍ່ API",
    assessed: "$65,000",
    paid: "$65,000",
    balance: "$0",
    period: "2026 Q1",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    serviceType: "Cloud Data Storage",
    serviceTypeLo: "ຈັດເກັບຂໍ້ມູນ Cloud",
    assessed: "$38,000",
    paid: "$25,000",
    balance: "$13,000",
    period: "2026 Q1",
    status: "partial",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    companyEn: "AIDC Technology",
    serviceType: "E-Permit Digital Fee",
    serviceTypeLo: "ຄ່າ E-Permit ດິຈິຕອລ",
    assessed: "$28,000",
    paid: "$28,000",
    balance: "$0",
    period: "2026 Q1",
    status: "paid",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Ltd",
    serviceType: "GPS Tracking Service",
    serviceTypeLo: "ບໍລິການຕິດຕາມ GPS",
    assessed: "$32,000",
    paid: "$0",
    balance: "$32,000",
    period: "2026 Q1",
    status: "overdue",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining",
    serviceType: "Real-time Data Feed",
    serviceTypeLo: "ບໍລິການຂໍ້ມູນ Real-time",
    assessed: "$55,000",
    paid: "$55,000",
    balance: "$0",
    period: "2026 Q1",
    status: "paid",
  },
  {
    id: 7,
    company: "ບໍລິສັດ ຄຳຄູນ ມາຍນິງ",
    companyEn: "Khamkhoun Mining",
    serviceType: "IoT Device Connection",
    serviceTypeLo: "ການເຊື່ອມຕໍ່ອຸປະກອນ IoT",
    assessed: "$22,000",
    paid: "$15,000",
    balance: "$7,000",
    period: "2026 Q1",
    status: "partial",
  },
  {
    id: 8,
    company: "ບໍລິສັດ ທອງຄຳລາວ ມາຍນິ້ງ",
    companyEn: "Thongkham Lao Mining",
    serviceType: "Digital Report Access",
    serviceTypeLo: "ຄ່າເຂົ້າເຖິງລາຍງານດິຈິຕອລ",
    assessed: "$18,000",
    paid: "$18,000",
    balance: "$0",
    period: "2026 Q1",
    status: "paid",
  },
];

const formatCurrency = (val: number) => `$${(val / 1000).toFixed(0)}K`;

export function DigitalServiceFeePage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 6;

  const filtered = RECORDS.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = normalizeSearchText(searchQuery);
    return (
      normalizeSearchText(r.company).includes(q) ||
      normalizeSearchText(r.companyEn).includes(q) ||
      normalizeSearchText(r.serviceType).includes(q) ||
      normalizeSearchText(r.serviceTypeLo).includes(q)
    );
  });

  const totalPages = Math.ceil(filtered.length / perPage);
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-digital-service-fee"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-digital-service-fee"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Revenue & Royalty" : "ລາຍຮັບ ແລະ ພາສີ-ອາກອນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Digital Service Fee" : "ຄ່າບໍລິກາດິຈິຕອລ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <h1
            className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px] leading-[1.334]"
            data-testid="heading-digital-service-fee"
          >
            {isEn
              ? "Digital Service Fee Management"
              : "ການຈັດການຄ່າບໍລິກາດິຈິຕອລ"}
          </h1>
          <Badge
            className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full text-xs font-normal"
            data-testid="badge-digital-count"
          >
            {RECORDS.length} {isEn ? "Records" : "ລາຍການ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
            data-testid="button-export-digital"
          >
            <DownloadIcon className="size-4" />
            <span className="">{isEn ? "Export" : "ສົ່ງອອກ"}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {card.value > 1000
                        ? `$${card.value.toLocaleString()}`
                        : card.value.toLocaleString()}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${card.color}`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  {card.up ? (
                    <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4 text-[#dc2626]" />
                  )}
                  <span
                    className={` text-sm font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card
            className="lg:col-span-2 p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
            data-testid="chart-monthly-digital"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Monthly Digital Service Revenue"
                : "ລາຍຮັບບໍລິກາດິຈິຕອລລາຍເດືອນ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={MONTHLY_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "monthEn" : "month"}
                  tick={{ fontSize: 12 }}
                />
                <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} />
                <Legend />
                <Bar
                  dataKey="platform"
                  name={isEn ? "Platform" : "ແພັດຟອມ"}
                  fill="#4f46e5"
                  radius={[2, 2, 0, 0]}
                  stackId="a"
                />
                <Bar
                  dataKey="api"
                  name={isEn ? "API" : "API"}
                  fill="#0891b2"
                  radius={[0, 0, 0, 0]}
                  stackId="a"
                />
                <Bar
                  dataKey="cloud"
                  name={isEn ? "Cloud" : "Cloud"}
                  fill="#d97706"
                  radius={[2, 2, 0, 0]}
                  stackId="a"
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
            data-testid="chart-service-type"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "By Service Type" : "ຕາມປະເພດບໍລິການ"}
            </h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={SERVICE_TYPE_DATA}
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  dataKey="value"
                  nameKey={isEn ? "name" : "nameLo"}
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {SERVICE_TYPE_DATA.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
          data-testid="table-digital-records"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Digital Service Fee Records" : "ບັນທຶກຄ່າບໍລິກາດິຈິຕອລ"}
            </h3>
            <div className="relative max-w-xs w-full">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  isEn
                    ? "Search company or service..."
                    : "ຄົ້ນຫາບໍລິສັດ ຫຼື ບໍລິການ..."
                }
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                data-testid="input-search-digital"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium ">#</th>
                  <th className="text-left py-3 px-2 font-medium ">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium ">
                    {isEn ? "Service Type" : "ປະເພດບໍລິການ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium ">
                    {isEn ? "Assessed" : "ປະເມີນ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium ">
                    {isEn ? "Paid" : "ຊຳລະ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium ">
                    {isEn ? "Balance" : "ຍອດຄ້າງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium ">
                    {isEn ? "Period" : "ງວດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium ">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                    data-testid={`row-digital-${row.id}`}
                  >
                    <td className="py-3 px-2 text-[#64748b] ">{row.id}</td>
                    <td className="py-3 px-2">
                      <span className="font-medium text-[#1e293b] dark:text-white">
                        {isEn ? row.companyEn : row.company}
                      </span>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-1.5">
                        <ServerIcon className="size-3.5 text-[#4f46e5]" />
                        <span className="text-[#64748b]">
                          {isEn ? row.serviceType : row.serviceTypeLo}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {row.assessed}
                    </td>
                    <td className="py-3 px-2 text-right text-[#16a34a]">
                      {formatNumber(row.paid)}
                    </td>
                    <td className="py-3 px-2 text-right text-[#dc2626]">
                      {formatNumber(row.balance)}
                    </td>
                    <td className="py-3 px-2 text-center text-[#64748b]">
                      {row.period}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] font-normal px-2 py-0.5 rounded-full ${
                          row.status === "paid"
                            ? "bg-[#dcfce7] text-[#16a34a]"
                            : row.status === "partial"
                              ? "bg-[#fef3c7] text-[#d97706]"
                              : "bg-[#fef2f2] text-[#dc2626]"
                        }`}
                      >
                        {row.status === "paid"
                          ? isEn
                            ? "Paid"
                            : "ຊຳລະແລ້ວ"
                          : row.status === "partial"
                            ? isEn
                              ? "Partial"
                              : "ບາງສ່ວນ"
                            : isEn
                              ? "Overdue"
                              : "ຄ້າງ"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348] mt-4">
              <span className="text-xs text-[#64748b]">
                {isEn
                  ? `Page ${page} of ${totalPages}`
                  : `ໜ້າ ${page} ຈາກ ${totalPages}`}
              </span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-8"
                  data-testid="button-prev-digital"
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-8"
                  data-testid="button-next-digital"
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
