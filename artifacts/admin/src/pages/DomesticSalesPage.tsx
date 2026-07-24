import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  StoreIcon,
  DollarSignIcon,
  TrendingUpIcon,
  UsersIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
} from "recharts";

const i18n = {
  pageTitle: { lo: "ຕິດຕາມການຂາຍໃນປະເທດ", en: "Domestic Sales Monitoring" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ກວດສອບການຂາຍແຮ່ທາດໃນປະເທດ ສຳລັບທຸກໂຄງການ",
    en: "Monitor and verify domestic mineral sales transactions across all projects",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbTransport: { lo: "ການຂົນສົ່ງ", en: "Transport" },
  breadcrumbCurrent: { lo: "ການຂາຍໃນປະເທດ", en: "Domestic Sales" },
  totalSales: { lo: "ຍອດຂາຍລວມ", en: "Total Sales" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  growth: { lo: "ການເຕີບໂຕ", en: "Growth" },
  buyers: { lo: "ຜູ້ຊື້", en: "Buyers" },
  searchPlaceholder: { lo: "ຄົ້ນຫາການຂາຍ...", en: "Search sales..." },
  recentSales: { lo: "ການຂາຍລ່າສຸດ", en: "Recent Sales" },
  salesByMineral: { lo: "ການຂາຍຕາມແຮ່ທາດ", en: "Sales by Mineral" },
  monthlySales: { lo: "ການຂາຍລາຍເດືອນ", en: "Monthly Sales" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  buyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  quantity: { lo: "ປະລິມານ", en: "Quantity" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  date: { lo: "ວັນທີ", en: "Date" },
  status: { lo: "ສະຖານະ", en: "Status" },
  completed: { lo: "ສຳເລັດ", en: "Completed" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const salesData = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    buyer: "ບໍລິສັດ ກໍ່ສ້າງ ລາວ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "5,000 ໂຕນ",
    value: "$565,000",
    date: "2025-12-15",
    status: "completed",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ຫີນບູນ ມາຍນິ້ງ",
    buyer: "ໂຮງງານ ຊີມັງ ລາວ",
    mineral: "ຫີນກາວ",
    quantity: "8,200 ໂຕນ",
    value: "$328,000",
    date: "2025-12-14",
    status: "completed",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    buyer: "ບໍລິສັດ ເຫຼັກ ລາວ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "3,500 ໂຕນ",
    value: "$395,500",
    date: "2025-12-13",
    status: "pending",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    buyer: "ໂຮງງານ ໄຟຟ້າ ລາວ",
    mineral: "ຖ່ານຫີນ",
    quantity: "12,000 ໂຕນ",
    value: "$1,620,000",
    date: "2025-12-12",
    status: "completed",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ນາກາຍ ມາຍນິ້ງ",
    buyer: "ໂຮງງານ ອຸດສາຫະກຳ ລາວ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: "200 ໂຕນ",
    value: "$5,760,000",
    date: "2025-12-11",
    status: "completed",
  },
];

const mineralPieData = [
  { name: "ແຮ່ເຫຼັກ", value: 38, color: "#4f46e5" },
  { name: "ຖ່ານຫີນ", value: 25, color: "#7c3aed" },
  { name: "ຫີນກາວ", value: 18, color: "#06b6d4" },
  { name: "ແຮ່ດີບຸກ", value: 12, color: "#f59e0b" },
  { name: "ອື່ນໆ", value: 7, color: "#10b981" },
];

const monthlyData = [
  { month: "ມ.ກ.", value: 4200000 },
  { month: "ກ.ພ.", value: 3800000 },
  { month: "ມີ.ນ.", value: 5100000 },
  { month: "ເມ.ສ.", value: 4600000 },
  { month: "ພ.ພ.", value: 5500000 },
  { month: "ມິ.ຖ.", value: 4900000 },
  { month: "ກ.ລ.", value: 3900000 },
  { month: "ສ.ຫ.", value: 5800000 },
  { month: "ກ.ຍ.", value: 5200000 },
  { month: "ຕ.ລ.", value: 4700000 },
  { month: "ພ.ຈ.", value: 5400000 },
  { month: "ທ.ວ.", value: 4800000 },
];

const kpiCards = [
  {
    id: "total",
    labelKey: "totalSales" as const,
    value: "856",
    icon: StoreIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "value",
    labelKey: "totalValue" as const,
    value: "$57.9M",
    icon: DollarSignIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "growth",
    labelKey: "growth" as const,
    value: "+14.2%",
    icon: TrendingUpIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "buyers",
    labelKey: "buyers" as const,
    value: "124",
    icon: UsersIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const DS_PAGE_SIZE = 8;

export default function DomesticSalesPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    buyer: true,
    mineral: true,
    quantity: true,
    value: true,
    date: true,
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

  const filtered = salesData.filter(
    (s) =>
      normalizeSearchText(s.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(s.buyer).includes(normalizeSearchText(search)) ||
      normalizeSearchText(s.mineral).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / DS_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * DS_PAGE_SIZE, page * DS_PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-domestic-sales"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-domestic-sales"
        >
          <span>{t(i18n.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbTransport, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(i18n.breadcrumbCurrent, language)}
          </span>
        </div>
        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-kpi-${card.id}`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
                <div>
                  <p className="text-xs text-[#64748b]">
                    {t(i18n[card.labelKey], language)}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {card.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card
            className="lg:col-span-2 p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-monthly-chart"
          >
            <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(i18n.monthlySales, language)}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `$${(v / 1000000).toFixed(1)}M`}
                />
                <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} />
                <Bar dataKey="value" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-mineral-pie"
          >
            <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(i18n.salesByMineral, language)}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={mineralPieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  dataKey="value"
                  label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {mineralPieData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="card-sales-list"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h2 className="font-semibold text-[#1e293b] dark:text-white text-sm flex-1">
              {t(i18n.recentSales, language)} ({filtered.length})
            </h2>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg text-sm bg-white dark:bg-[#0f111a] focus:outline-none"
                placeholder={t(i18n.searchPlaceholder, language)}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                data-testid="input-search"
              />
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="w-4 h-4" />
                <span className="hidden sm:inline ">{isLo ? "ຕັ້ງຄ່າຖັນ" : "Columns"}</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "buyer",
                      "mineral",
                      "quantity",
                      "value",
                      "date",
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
                        {
                          {
                            buyer: "ຜູ້ຊື້",
                            mineral: "ແຮ່ທາດ",
                            quantity: "ປະລິມານ",
                            value: "ມູນຄ່າ",
                            date: "ວັນທີ",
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                  <th className="text-left py-3 px-3 text-[#64748b] font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-3 text-[#64748b] font-normal text-xs">
                    {t(i18n.company, language)}
                  </th>
                  {colVis.buyer && (
                    <th className="text-left py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.buyer, language)}
                    </th>
                  )}
                  {colVis.mineral && (
                    <th className="text-left py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.mineral, language)}
                    </th>
                  )}
                  {colVis.quantity && (
                    <th className="text-right py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.quantity, language)}
                    </th>
                  )}
                  {colVis.value && (
                    <th className="text-right py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.value, language)}
                    </th>
                  )}
                  {colVis.date && (
                    <th className="text-left py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.date, language)}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.status, language)}
                    </th>
                  )}
                  <th className="text-center py-3 px-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((s, idx) => (
                  <tr
                    key={s.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-sale-${s.id}`}
                  >
                    <td className="py-2.5 px-3 text-xs text-[#94a3b8]">
                      {(page - 1) * DS_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-medium text-sm">
                      {s.company}
                    </td>
                    {colVis.buyer && (
                      <td className="py-2.5 px-3 text-[#64748b] text-sm">
                        {s.buyer}
                      </td>
                    )}
                    {colVis.mineral && (
                      <td className="py-2.5 px-3 text-[#64748b] text-sm">
                        {s.mineral}
                      </td>
                    )}
                    {colVis.quantity && (
                      <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white text-sm">
                        {s.quantity}
                      </td>
                    )}
                    {colVis.value && (
                      <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white font-medium text-sm">
                        {s.value}
                      </td>
                    )}
                    {colVis.date && (
                      <td className="py-2.5 px-3 text-[#64748b] text-xs">
                        {s.date}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-2.5 px-3 text-center">
                        <Badge
                          variant={
                            s.status === "completed" ? "default" : "secondary"
                          }
                          className="text-xs"
                        >
                          {s.status === "completed"
                            ? t(i18n.completed, language)
                            : t(i18n.pending, language)}
                        </Badge>
                      </td>
                    )}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span className="">{isLo ? "ເບິ່ງ" : "View"}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">{isLo ? "ລຶບ" : "Delete"}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * DS_PAGE_SIZE + 1 : 0}–${Math.min(page * DS_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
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
