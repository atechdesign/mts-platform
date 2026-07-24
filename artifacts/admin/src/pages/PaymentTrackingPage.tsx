import { useState, useMemo, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  CreditCardIcon,
  ClockIcon,
  CheckCircleIcon,
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";

const PAGE_SIZE = 10;
function buildPageNumbers(total: number, current: number): (number | string)[] {
  const pages: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 3) pages.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      pages.push(i);
    if (current < total - 2) pages.push("...");
    pages.push(total);
  }
  return pages;
}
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
    id: "total-payments",
    labelLo: "ການຊຳລະທັງໝົດ",
    labelEn: "Total Payments",
    value: 86200000,
    change: "+9.3%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "completed",
    labelLo: "ສຳເລັດ",
    labelEn: "Completed",
    value: 72500000,
    change: "+11.2%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending-payments",
    labelLo: "ລໍຖ້າ",
    labelEn: "Pending",
    value: 8700000,
    change: "-4.5%",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "overdue-payments",
    labelLo: "ເກີນກຳນົດ",
    labelEn: "Overdue",
    value: 5000000,
    change: "+2.1%",
    up: true,
    icon: CreditCardIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const MONTHLY_PAYMENTS = [
  { month: "ມ.ກ.", completed: 6800000, pending: 900000, overdue: 300000 },
  { month: "ກ.ພ.", completed: 7200000, pending: 750000, overdue: 250000 },
  { month: "ມີ.ນ.", completed: 6100000, pending: 1100000, overdue: 500000 },
  { month: "ເມ.ສ.", completed: 7800000, pending: 600000, overdue: 200000 },
  { month: "ພ.ພ.", completed: 7100000, pending: 850000, overdue: 350000 },
  { month: "ມິ.ຖ.", completed: 8200000, pending: 500000, overdue: 180000 },
  { month: "ກ.ລ.", completed: 6500000, pending: 950000, overdue: 420000 },
  { month: "ສ.ຫ.", completed: 7400000, pending: 700000, overdue: 280000 },
  { month: "ກ.ຍ.", completed: 7900000, pending: 620000, overdue: 220000 },
  { month: "ຕ.ລ.", completed: 6700000, pending: 880000, overdue: 380000 },
  { month: "ພ.ຈ.", completed: 8000000, pending: 550000, overdue: 190000 },
  { month: "ທ.ວ.", completed: 7000000, pending: 800000, overdue: 320000 },
];

const PAYMENT_RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    type: "ຄ່າຊັບພະຍາກອນ",
    amount: "$3,200,000",
    dueDate: "2025-12-15",
    paidDate: "2025-12-14",
    method: "Bank Transfer",
    status: "completed",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    type: "ອາກອນກຳໄລ",
    amount: "$2,800,000",
    dueDate: "2025-12-20",
    paidDate: "-",
    method: "-",
    status: "pending",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    type: "ຄ່າສຳປະທານ",
    amount: "$1,950,000",
    dueDate: "2025-12-10",
    paidDate: "2025-12-10",
    method: "Bank Transfer",
    status: "completed",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    type: "ພາສີສົ່ງອອກ",
    amount: "$1,500,000",
    dueDate: "2025-11-30",
    paidDate: "-",
    method: "-",
    status: "overdue",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    type: "ຄ່າທຳນຽມ",
    amount: "$980,000",
    dueDate: "2025-12-18",
    paidDate: "-",
    method: "-",
    status: "pending",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    type: "ຄ່າຊັບພະຍາກອນ",
    amount: "$750,000",
    dueDate: "2025-12-05",
    paidDate: "2025-12-03",
    method: "Check",
    status: "completed",
  },
  {
    id: 7,
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    type: "ອາກອນກຳໄລ",
    amount: "$2,100,000",
    dueDate: "2025-12-25",
    paidDate: "-",
    method: "-",
    status: "pending",
  },
];

const formatCurrency = (val: number) => `$${(val / 1000000).toFixed(1)}M`;

export function PaymentTrackingPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    type: true,
    amount: true,
    dueDate: true,
    paidDate: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const filtered = useMemo(() => {
    let data = PAYMENT_RECORDS;
    if (statusFilter !== "all")
      data = data.filter((r) => r.status === statusFilter);
    if (typeFilter !== "all") data = data.filter((r) => r.type === typeFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter(
        (r) =>
          normalizeSearchText(r.company).includes(q) ||
          normalizeSearchText(r.type).includes(q),
      );
    }
    return data;
  }, [search, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNumbers = useMemo(
    () => buildPageNumbers(totalPages, page),
    [totalPages, page],
  );
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-payment-tracking"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-payment-tracking"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Government Revenue" : "ລາຍຮັບລັດ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Payment Tracking" : "ຕິດຕາມການຊຳລະ"}
          </span>
        </div>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="heading-payment-tracking"
        >
          {isEn ? "Payment Tracking" : "ຕິດຕາມການຊຳລະ"}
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
                    <p className="text-sm text-[#64748b]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      ${card.value.toLocaleString()}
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
          data-testid="chart-monthly-payments"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Monthly Payment Status" : "ສະຖານະການຊຳລະລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={MONTHLY_PAYMENTS}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={formatCurrency} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Legend />
              <Bar
                dataKey="completed"
                name={isEn ? "Completed" : "ສຳເລັດ"}
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
                stackId="a"
              />
              <Bar
                dataKey="pending"
                name={isEn ? "Pending" : "ລໍຖ້າ"}
                fill="#f59e0b"
                radius={[0, 0, 0, 0]}
                stackId="a"
              />
              <Bar
                dataKey="overdue"
                name={isEn ? "Overdue" : "ເກີນກຳນົດ"}
                fill="#dc2626"
                radius={[2, 2, 0, 0]}
                stackId="a"
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <div
          className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
          data-testid="table-payment-records"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search company or type..." : "ຄົ້ນຫາ..."}
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
              >
                <option value="all">
                  {isEn ? "All Types" : "ປະເພດທັງໝົດ"}
                </option>
                {Array.from(new Set(PAYMENT_RECORDS.map((r) => r.type))).map(
                  (t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ),
                )}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
              >
                <option value="all">
                  {isEn ? "All Statuses" : "ສະຖານະທັງໝົດ"}
                </option>
                <option value="completed">
                  {isEn ? "Completed" : "ສຳເລັດ"}
                </option>
                <option value="pending">{isEn ? "Pending" : "ລໍຖ້າ"}</option>
                <option value="overdue">
                  {isEn ? "Overdue" : "ເກີນກຳນົດ"}
                </option>
              </select>
              <div className="relative" ref={colSetRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColSet((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">
                    {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                  </span>
                </Button>
                {showColSet && (
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "type",
                        "amount",
                        "dueDate",
                        "paidDate",
                        "status",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {isEn
                            ? {
                                type: "Type",
                                amount: "Amount",
                                dueDate: "Due Date",
                                paidDate: "Paid Date",
                                status: "Status",
                              }[key]
                            : {
                                type: "ປະເພດ",
                                amount: "ຈຳນວນ",
                                dueDate: "ກຳນົດ",
                                paidDate: "ວັນຊຳລະ",
                                status: "ສະຖານະ",
                              }[key]}
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVis[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm ">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                  <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.type && (
                    <th className="text-left py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Type" : "ປະເພດ"}
                    </th>
                  )}
                  {colVis.amount && (
                    <th className="text-right py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Amount" : "ຈຳນວນ"}
                    </th>
                  )}
                  {colVis.dueDate && (
                    <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Due Date" : "ກຳນົດ"}
                    </th>
                  )}
                  {colVis.paidDate && (
                    <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Paid Date" : "ວັນຊຳລະ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 text-[#64748b] font-medium text-xs">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-sm text-[#94a3b8] "
                    >
                      {isEn ? "No records found" : "ບໍ່ພົບຂໍ້ມູນ"}
                    </td>
                  </tr>
                )}
                {paged.map((row, index) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                    data-testid={`row-payment-${row.id}`}
                  >
                    <td className="py-3 px-2 text-xs text-[#94a3b8]">
                      {(page - 1) * PAGE_SIZE + index + 1}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {row.company}
                    </td>
                    {colVis.type && (
                      <td className="py-3 px-2 text-[#64748b]">{row.type}</td>
                    )}
                    {colVis.amount && (
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {formatNumber(row.amount)}
                      </td>
                    )}
                    {colVis.dueDate && (
                      <td className="py-3 px-2 text-center text-[#64748b]">
                        {row.dueDate}
                      </td>
                    )}
                    {colVis.paidDate && (
                      <td className="py-3 px-2 text-center text-[#64748b]">
                        {row.paidDate}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          variant={
                            row.status === "completed"
                              ? "default"
                              : row.status === "pending"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {row.status === "completed"
                            ? isEn
                              ? "Completed"
                              : "ສຳເລັດ"
                            : row.status === "pending"
                              ? isEn
                                ? "Pending"
                                : "ລໍຖ້າ"
                              : isEn
                                ? "Overdue"
                                : "ເກີນກຳນົດ"}
                        </Badge>
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span className="">ເບິ່ງ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">ລຶບ</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b] ">
              {isEn
                ? `Showing ${filtered.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–${Math.min(page * PAGE_SIZE, filtered.length)} of ${filtered.length}`
                : `ສະແດງ ${filtered.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–${Math.min(page * PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {pageNumbers.map((pg, i) =>
                typeof pg === "string" ? (
                  <span key={`d${i}`} className="px-1 text-[#94a3b8] text-xs">
                    ...
                  </span>
                ) : (
                  <Button
                    key={pg}
                    variant={pg === page ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => setPage(pg)}
                  >
                    {pg}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
