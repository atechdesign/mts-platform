import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ReceiptIcon,
  BuildingIcon,
  AlertCircleIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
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
import { formatNumber } from "@/lib/utils";


const KPI_CARDS = [
  {
    id: "total-profit-tax",
    labelLo: "ອາກອນກຳໄລລວມ",
    labelEn: "Total Profit Tax",
    value: 28900000,
    change: "+7.3%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "collected",
    labelLo: "ເກັບໄດ້ແລ້ວ",
    labelEn: "Collected",
    value: 25100000,
    change: "+9.2%",
    up: true,
    icon: ReceiptIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "companies-assessed",
    labelLo: "ບໍລິສັດທີ່ປະເມີນ",
    labelEn: "Companies Assessed",
    value: 89,
    change: "+5",
    up: true,
    icon: BuildingIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "overdue",
    labelLo: "ຄ້າງຊຳລະ",
    labelEn: "Overdue",
    value: 3800000,
    change: "-2.1%",
    up: false,
    icon: AlertCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const MONTHLY_DATA = [
  { month: "ມ.ກ.", monthEn: "Jan", assessed: 2600000, collected: 2400000 },
  { month: "ກ.ພ.", monthEn: "Feb", assessed: 2500000, collected: 2300000 },
  { month: "ມີ.ນ.", monthEn: "Mar", assessed: 2800000, collected: 2500000 },
  { month: "ເມ.ສ.", monthEn: "Apr", assessed: 2400000, collected: 2200000 },
  { month: "ພ.ພ.", monthEn: "May", assessed: 2700000, collected: 2600000 },
  { month: "ມິ.ຖ.", monthEn: "Jun", assessed: 2900000, collected: 2700000 },
  { month: "ກ.ລ.", monthEn: "Jul", assessed: 2300000, collected: 2100000 },
  { month: "ສ.ຫ.", monthEn: "Aug", assessed: 2600000, collected: 2400000 },
  { month: "ກ.ຍ.", monthEn: "Sep", assessed: 2800000, collected: 2500000 },
  { month: "ຕ.ລ.", monthEn: "Oct", assessed: 2500000, collected: 2300000 },
  { month: "ພ.ຈ.", monthEn: "Nov", assessed: 2700000, collected: 2600000 },
  { month: "ທ.ວ.", monthEn: "Dec", assessed: 2600000, collected: 2200000 },
];

const RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    assessed: "$3,200,000",
    paid: "$3,200,000",
    balance: "$0",
    dueDate: "2025-12-15",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    assessed: "$4,800,000",
    paid: "$4,800,000",
    balance: "$0",
    dueDate: "2025-12-10",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    assessed: "$2,800,000",
    paid: "$2,100,000",
    balance: "$700,000",
    dueDate: "2025-12-08",
    status: "partial",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    companyEn: "AIDC Technology",
    assessed: "$1,500,000",
    paid: "$0",
    balance: "$1,500,000",
    dueDate: "2025-11-30",
    status: "overdue",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Ltd",
    assessed: "$2,200,000",
    paid: "$2,200,000",
    balance: "$0",
    dueDate: "2025-12-12",
    status: "paid",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining",
    assessed: "$1,900,000",
    paid: "$1,200,000",
    balance: "$700,000",
    dueDate: "2025-12-20",
    status: "partial",
  },
];

const formatCurrency = (val: number) => `$${(val / 1000000).toFixed(1)}M`;

export function ProfitTaxPage() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-profit-tax"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-profit-tax"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Tax" : "ອາກອນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Profit Tax" : "ອາກອນກຳໄລ"}
          </span>
        </div>
        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="heading-profit-tax"
        >
          {isEn ? "Profit Tax" : "ອາກອນກຳໄລ"}
        </h1>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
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
                    className={`text-sm font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="chart-monthly-profit-tax"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn
              ? "Monthly Profit Tax Collection"
              : "ການເກັບອາກອນກຳໄລລາຍເດືອນ"}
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
                dataKey="assessed"
                name={isEn ? "Assessed" : "ປະເມີນ"}
                fill="#c7d2fe"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="collected"
                name={isEn ? "Collected" : "ເກັບໄດ້"}
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-profit-tax-records"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn
              ? "Profit Tax Assessment Records"
              : "ບັນທຶກການປະເມີນອາກອນກຳໄລ"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Assessed" : "ປະເມີນ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Paid" : "ຊຳລະ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Balance" : "ຍອດຄ້າງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Due Date" : "ກຳນົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {RECORDS.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                    data-testid={`row-profit-tax-${row.id}`}
                  >
                    <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? row.companyEn : row.company}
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
                      {row.dueDate}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        variant={
                          row.status === "paid"
                            ? "default"
                            : row.status === "partial"
                              ? "secondary"
                              : "destructive"
                        }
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
        </Card>
      </div>
    </div>
  );
}
