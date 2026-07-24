import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import {
  ShipIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  DollarSignIcon,
  PackageIcon,
  CheckCircleIcon,
  ClockIcon,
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
    id: "revenue",
    labelLo: "ລາຍຮັບສົ່ງອອກ (USD)",
    labelEn: "Export Revenue (USD)",
    value: "$284.6M",
    change: "+18.4%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "volume",
    labelLo: "ປະລິມານ (ໂຕນ)",
    labelEn: "Volume (MT)",
    value: "1,842,500",
    change: "+12.1%",
    up: true,
    icon: PackageIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "orders",
    labelLo: "ໃບສັ່ງ",
    labelEn: "Sales Orders",
    value: "248",
    change: "+32",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າ Shipment",
    labelEn: "Awaiting Shipment",
    value: "42",
    change: "+8",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", gold: 18.4, copper: 12.2, tin: 5.8 },
  { m: "ກ.ພ.", mEn: "Feb", gold: 20.1, copper: 13.5, tin: 6.2 },
  { m: "ມີ.ນ.", mEn: "Mar", gold: 22.8, copper: 15.0, tin: 7.1 },
  { m: "ເມ.ສ.", mEn: "Apr", gold: 19.5, copper: 14.2, tin: 6.5 },
  { m: "ພ.ພ.", mEn: "May", gold: 24.2, copper: 16.8, tin: 8.0 },
  { m: "ມິ.ຖ.", mEn: "Jun", gold: 23.1, copper: 15.9, tin: 7.6 },
];
const ROWS = [
  {
    id: 1,
    ordId: "EXS-2026-0348",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "12.5 MT",
    price: "$58,200/oz",
    total: "$23,580,000",
    buyer: "ABC Metals HK",
    dest: "ຮ່ອງກົງ",
    destEn: "Hong Kong",
    status: "shipped",
    date: "2026-03-14",
  },
  {
    id: 2,
    ordId: "EXS-2026-0347",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "8,500 MT",
    price: "$9,200/MT",
    total: "$78,200,000",
    buyer: "MMGH Thailand",
    dest: "ໄທ",
    destEn: "Thailand",
    status: "processing",
    date: "2026-03-13",
  },
  {
    id: 3,
    ordId: "EXS-2026-0346",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    qty: "2,200 MT",
    price: "$25,800/MT",
    total: "$56,760,000",
    buyer: "Sunway Group",
    dest: "ມາເລເຊຍ",
    destEn: "Malaysia",
    status: "pending",
    date: "2026-03-13",
  },
  {
    id: 4,
    ordId: "EXS-2026-0345",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "5,800 MT",
    price: "$9,150/MT",
    total: "$53,070,000",
    buyer: "CNMC Ltd",
    dest: "ຈີນ",
    destEn: "China",
    status: "shipped",
    date: "2026-03-12",
  },
  {
    id: 5,
    ordId: "EXS-2026-0344",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "8.2 MT",
    price: "$58,100/oz",
    total: "$15,437,000",
    buyer: "Perth Mint AU",
    dest: "ອົດສະຕຣາລີ",
    destEn: "Australia",
    status: "pending",
    date: "2026-03-11",
  },
];
const SB: Record<string, string> = {
  shipped: "bg-[#dcfce7] text-[#16a34a]",
  processing: "bg-[#eef2ff] text-[#4f46e5]",
  pending: "bg-[#fef3c7] text-[#d97706]",
};

const ES_PAGE_SIZE = 8;

export default function ExportSalesPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    qty: true,
    total: true,
    buyer: true,
    dest: true,
    status: true,
    date: true,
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

  const rows = ROWS.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.ordId.includes(q),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / ES_PAGE_SIZE));
  const paged = rows.slice((page - 1) * ES_PAGE_SIZE, page * ES_PAGE_SIZE);
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-export-sales"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Sales Mgmt" : "ການຂາຍ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Export Sales" : "ຂາຍສົ່ງອອກ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Mineral Export Sales" : "ການຂາຍສົ່ງອອກແຮ່ທາດ"}
          </h1>
          <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            $284.6M {isEn ? "Revenue" : "ລາຍຮັບ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Export" : "ສົ່ງອອກ"}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.value}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUpIcon
                    className={`w-4 h-4 ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  />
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
            {isEn
              ? "Monthly Export Revenue by Mineral ($M)"
              : "ລາຍຮັບສົ່ງອອກລາຍເດືອນ ($M)"}
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: any) => [`$${v}M`, ""]} />
              <Legend />
              <Bar
                dataKey="gold"
                name={isEn ? "Gold" : "ຄຳ"}
                fill="#f59e0b"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="copper"
                name={isEn ? "Copper" : "ທອງແດງ"}
                fill="#0891b2"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="tin"
                name={isEn ? "Tin" : "ດີບຸກ"}
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "Sales Orders" : "ໃບສັ່ງຂາຍ"} ({rows.length})
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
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
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "mineral",
                      "qty",
                      "total",
                      "buyer",
                      "dest",
                      "status",
                      "date",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          {
                            mineral: "ແຮ່ທາດ",
                            qty: "ປະລິມານ",
                            total: "ລວມ",
                            buyer: "ຜູ້ຊື້",
                            dest: "ປາຍທາງ",
                            status: "ສະຖານະ",
                            date: "ວັນທີ",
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
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    ID
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Mineral" : "ແຮ່"}
                    </th>
                  )}
                  {colVis.qty && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Qty" : "ປະລິມານ"}
                    </th>
                  )}
                  {colVis.total && (
                    <th className="text-right py-3 px-2 font-normal text-xs">
                      {isEn ? "Total" : "ລວມ"}
                    </th>
                  )}
                  {colVis.buyer && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Buyer" : "ຜູ້ຊື້"}
                    </th>
                  )}
                  {colVis.dest && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Dest" : "ປາຍທາງ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  {colVis.date && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Date" : "ວັນທີ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r, idx) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * ES_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.ordId}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.mineral && (
                      <td className="py-3 px-2 text-center">
                        <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-2 py-0.5 rounded-full">
                          {isEn ? r.mineralEn : r.mineral}
                        </Badge>
                      </td>
                    )}
                    {colVis.qty && (
                      <td className="py-3 px-2 text-right text-[#64748b] text-xs">
                        {formatNumber(r.qty)}
                      </td>
                    )}
                    {colVis.total && (
                      <td className="py-3 px-2 text-right font-semibold text-[#16a34a]">
                        {formatNumber(r.total)}
                      </td>
                    )}
                    {colVis.buyer && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {r.buyer}
                      </td>
                    )}
                    {colVis.dest && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {isEn ? r.destEn : r.dest}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-2 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "shipped"
                            ? isEn
                              ? "Shipped"
                              : "ສົ່ງ"
                            : r.status === "processing"
                              ? isEn
                                ? "Processing"
                                : "ດຳເນີນ"
                              : isEn
                                ? "Pending"
                                : "ລໍຖ້າ"}
                        </Badge>
                      </td>
                    )}
                    {colVis.date && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {r.date}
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * ES_PAGE_SIZE + 1 : 0}–${Math.min(page * ES_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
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
