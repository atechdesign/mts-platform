import { useState, useRef, useEffect } from "react";
import { formatNumber } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  FileTextIcon,
  ClipboardListIcon,
  AlertCircleIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
    id: "total-service-fee",
    labelLo: "ຄ່າບໍລິການລວມ",
    labelEn: "Total Service Fee",
    value: 6200000,
    change: "+4.3%",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "collected",
    labelLo: "ເກັບໄດ້ແລ້ວ",
    labelEn: "Collected",
    value: 5600000,
    change: "+5.9%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "active-licenses",
    labelLo: "ໃບອະນຸຍາດທີ່ເຄື່ອນໄຫວ",
    labelEn: "Active Licenses",
    value: 198,
    change: "+12",
    up: true,
    icon: ClipboardListIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "overdue",
    labelLo: "ຄ້າງຊຳລະ",
    labelEn: "Overdue",
    value: 600000,
    change: "-1.8%",
    up: false,
    icon: AlertCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const MONTHLY_DATA = [
  { month: "ມ.ກ.", monthEn: "Jan", assessed: 520000, collected: 480000 },
  { month: "ກ.ພ.", monthEn: "Feb", assessed: 540000, collected: 500000 },
  { month: "ມີ.ນ.", monthEn: "Mar", assessed: 500000, collected: 450000 },
  { month: "ເມ.ສ.", monthEn: "Apr", assessed: 560000, collected: 520000 },
  { month: "ພ.ພ.", monthEn: "May", assessed: 530000, collected: 490000 },
  { month: "ມິ.ຖ.", monthEn: "Jun", assessed: 580000, collected: 540000 },
  { month: "ກ.ລ.", monthEn: "Jul", assessed: 490000, collected: 440000 },
  { month: "ສ.ຫ.", monthEn: "Aug", assessed: 540000, collected: 500000 },
  { month: "ກ.ຍ.", monthEn: "Sep", assessed: 560000, collected: 510000 },
  { month: "ຕ.ລ.", monthEn: "Oct", assessed: 510000, collected: 470000 },
  { month: "ພ.ຈ.", monthEn: "Nov", assessed: 550000, collected: 510000 },
  { month: "ທ.ວ.", monthEn: "Dec", assessed: 520000, collected: 460000 },
];

const RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Ltd",
    feeType: "ໃບອະນຸຍາດຂຸດຄົ້ນ",
    feeTypeEn: "Mining License",
    assessed: "$180,000",
    paid: "$180,000",
    balance: "$0",
    dueDate: "2025-12-15",
    status: "paid",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    feeType: "ໃບອະນຸຍາດຂຸດຄົ້ນ",
    feeTypeEn: "Mining License",
    assessed: "$250,000",
    paid: "$250,000",
    balance: "$0",
    dueDate: "2025-12-10",
    status: "paid",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals",
    feeType: "ຄ່າສຳຫຼວດ",
    feeTypeEn: "Survey Fee",
    assessed: "$120,000",
    paid: "$80,000",
    balance: "$40,000",
    dueDate: "2025-12-08",
    status: "partial",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    companyEn: "AIDC Technology",
    feeType: "ໃບອະນຸຍາດສົ່ງອອກ",
    feeTypeEn: "Export License",
    assessed: "$95,000",
    paid: "$95,000",
    balance: "$0",
    dueDate: "2025-12-05",
    status: "paid",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Ltd",
    feeType: "ໃບອະນຸຍາດຂຸດຄົ້ນ",
    feeTypeEn: "Mining License",
    assessed: "$200,000",
    paid: "$0",
    balance: "$200,000",
    dueDate: "2025-11-30",
    status: "overdue",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining",
    feeType: "ຄ່າບໍລິການຫ້ອງທົດລອງ",
    feeTypeEn: "Lab Service Fee",
    assessed: "$75,000",
    paid: "$75,000",
    balance: "$0",
    dueDate: "2025-12-20",
    status: "paid",
  },
];

const formatCurrency = (val: number) => `$${(val / 1000000).toFixed(1)}M`;

const SF_PAGE_SIZE = 8;

export function ServiceFeePage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    feeType: true,
    assessed: true,
    paid: true,
    balance: true,
    dueDate: true,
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

  const filtered = RECORDS.filter(
    (r) =>
      !search.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(r.companyEn).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / SF_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * SF_PAGE_SIZE, page * SF_PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] "
      data-testid="page-service-fee"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                <ClipboardListIcon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <h1
                className="text-xl font-bold text-[#1e293b] dark:text-white "
                data-testid="heading-service-fee"
              >
                {isEn ? "Service & License Fee" : "ຄ່າທຳນຽມ & ຄ່າບໍລິການ"}
              </h1>
            </div>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] ">
              {isEn
                ? "Track and manage service fees and mining licenses"
                : "ຕິດຕາມ ແລະ ຄຸ້ມຄອງຄ່າບໍລິການ ແລະ ໃບອະນຸຍາດຂຸດຄົ້ນ"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BcelRateWidget />
          </div>
        </div>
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
          data-testid="chart-monthly-service-fee"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn
              ? "Monthly Service Fee Collection"
              : "ການເກັບຄ່າບໍລິການລາຍເດືອນ"}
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
                fill="#fde68a"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="collected"
                name={isEn ? "Collected" : "ເກັບໄດ້"}
                fill="#f59e0b"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-service-fee-records"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn
                ? "Service & License Fee Records"
                : "ບັນທຶກຄ່າບໍລິການ ແລະ ໃບອະນຸຍາດ"}{" "}
              ({filtered.length})
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">ຖັນ</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "feeType",
                      "assessed",
                      "paid",
                      "balance",
                      "dueDate",
                      "status",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          {
                            feeType: "ປະເພດ",
                            assessed: "ປະເມີນ",
                            paid: "ຊຳລະ",
                            balance: "ຍອດຄ້າງ",
                            dueDate: "ກຳນົດ",
                            status: "ສະຖານະ",
                          }[key]
                        }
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.feeType && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Fee Type" : "ປະເພດ"}
                    </th>
                  )}
                  {colVis.assessed && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Assessed" : "ປະເມີນ"}
                    </th>
                  )}
                  {colVis.paid && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Paid" : "ຊຳລະ"}
                    </th>
                  )}
                  {colVis.balance && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Balance" : "ຍອດຄ້າງ"}
                    </th>
                  )}
                  {colVis.dueDate && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Due Date" : "ກຳນົດ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-service-fee-${row.id}`}
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * SF_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? row.companyEn : row.company}
                    </td>
                    {colVis.feeType && (
                      <td className="py-3 px-2 text-[#64748b]">
                        {isEn ? row.feeTypeEn : row.feeType}
                      </td>
                    )}
                    {colVis.assessed && (
                      <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                        {row.assessed}
                      </td>
                    )}
                    {colVis.paid && (
                      <td className="py-3 px-2 text-right text-[#16a34a]">
                        {formatNumber(row.paid)}
                      </td>
                    )}
                    {colVis.balance && (
                      <td className="py-3 px-2 text-right text-[#dc2626]">
                        {formatNumber(row.balance)}
                      </td>
                    )}
                    {colVis.dueDate && (
                      <td className="py-3 px-2 text-center text-[#64748b]">
                        {row.dueDate}
                      </td>
                    )}
                    {colVis.status && (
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
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * SF_PAGE_SIZE + 1 : 0}–${Math.min(page * SF_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === page ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPage(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
