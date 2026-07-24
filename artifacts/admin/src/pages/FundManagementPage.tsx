import { useState, useRef, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  LeafIcon,
  TrendingUpIcon,
  PiggyBankIcon,
  PercentIcon,
  FactoryIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";

interface FundManagementConfig {
  funds: typeof DEFAULT_FUNDS;
}

const DEFAULT_FUNDS = [
  {
    company: "AIDC",
    mineral: "ທອງຄຳ",
    contribution: "125,000,000",
    balance: "2,450,000,000",
    rate: "0.1%",
    status: "active",
  },
  {
    company: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    contribution: "98,000,000",
    balance: "1,890,000,000",
    rate: "0.1%",
    status: "active",
  },
  {
    company: "MMG LXML",
    mineral: "ແຮ່ເຫຼັກ",
    contribution: "45,000,000",
    balance: "780,000,000",
    rate: "0.1%",
    status: "active",
  },
  {
    company: "Lane Xang Minerals",
    mineral: "ຖ່ານຫີນ",
    contribution: "32,000,000",
    balance: "520,000,000",
    rate: "0.1%",
    status: "closed",
  },
];

const FM_PAGE_SIZE = 8;

export function FundManagementPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<FundManagementConfig | null>({
    queryKey: ["/api/system-config", "fund_management_page"],
    queryFn: () => fetchSystemConfig<FundManagementConfig>("fund_management_page"),
    staleTime: 60_000,
  });
  const isLao = language === "lo";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    rate: true,
    contribution: true,
    balance: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);
  const funds = pageConfig?.funds ?? [];

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const filteredFunds = funds.filter(
    (f) =>
      !search.trim() || normalizeSearchText(f.company).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filteredFunds.length / FM_PAGE_SIZE),
  );
  const paged = filteredFunds.slice(
    (page - 1) * FM_PAGE_SIZE,
    page * FM_PAGE_SIZE,
  );

  const totalBalance = funds.reduce(
    (sum, item) => sum + Number(item.balance.replace(/,/g, "") || 0),
    0,
  );
  const totalContribution = funds.reduce(
    (sum, item) => sum + Number(item.contribution.replace(/,/g, "") || 0),
    0,
  );
  const closedMines = funds.filter((item) => item.status === "closed").length;
  const stats = [
    {
      label: isLao ? "ກອງທຶນລວມ" : "Total Fund Balance",
      value: (totalBalance / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: PiggyBankIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ຫັກ 0.1% ເດືອນນີ້" : "0.1% This Month",
      value: (totalContribution / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: PercentIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ຄ່າຟື້ນຟູລວມ" : "Rehabilitation Cost",
      value: "1.2B",
      sub: "ກີບ",
      icon: LeafIcon,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      label: isLao ? "ບໍ່ທີ່ປິດ" : "Closed Mines",
      value: closedMines.toString(),
      sub: isLao ? "ບໍ່" : "mines",
      icon: FactoryIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="max-w-[1400px] mx-auto p-6 space-y-6">
        <div>
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white"
            data-testid="text-page-title"
          >
            {isLao
              ? "ກອງທຶນປິດບໍ່ແຮ່ ແລະ ຟື້ນຟູສິ່ງແວດລ້ອມ"
              : "Mine Closure Fund & Environmental Rehabilitation"}
          </h1>
          <p className="text-sm text-[#64748b] mt-0.5 ">
            {isLao
              ? "ລະບົບຫັກ 0.1% ເຂົ້າກອງທຶນປິດບໍ່ແຮ່ ແລະ ຄິດໄລ່ຄ່າຟື້ນຟູສິ່ງແວດລ້ອມ"
              : "0.1% deduction for mine closure fund and environmental rehabilitation calculation"}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <Card
              key={i}
              className="p-4 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
              data-testid={`card-stat-${i}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl ${s.bg} dark:bg-opacity-20 flex items-center justify-center`}
                >
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] ">
                    {s.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {s.value}{" "}
                    <span className="text-xs font-normal text-[#94a3b8]">
                      {s.sub}
                    </span>
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
              {isLao ? "ການຫັກ 0.1% ລ່າສຸດ" : "Recent 0.1% Deductions"}
            </h3>
            <div className="space-y-3">
              {[
                {
                  month: isLao ? "ມີນາ 2026" : "Mar 2026",
                  amount: "300,000,000",
                  trend: "up",
                },
                {
                  month: isLao ? "ກຸມພາ 2026" : "Feb 2026",
                  amount: "280,000,000",
                  trend: "up",
                },
                {
                  month: isLao ? "ມັງກອນ 2026" : "Jan 2026",
                  amount: "265,000,000",
                  trend: "down",
                },
              ].map((d, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#f8fafc] dark:bg-[#141625]"
                >
                  <span className="text-sm text-[#1e293b] dark:text-white ">
                    {d.month}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#1e293b] dark:text-white">
                      {formatNumber(d.amount)} ກີບ
                    </span>
                    {d.trend === "up" ? (
                      <ArrowUpIcon className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <ArrowDownIcon className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
            <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
              {isLao ? "ຄ່າຟື້ນຟູສິ່ງແວດລ້ອມ" : "Rehabilitation Costs"}
            </h3>
            <div className="space-y-3">
              {[
                {
                  name: isLao
                    ? "ຟື້ນຟູພື້ນທີ່ຂຸດຄົ້ນ"
                    : "Mining Area Restoration",
                  cost: "450,000,000 ກີບ",
                },
                {
                  name: isLao ? "ບຳບັດນ້ຳເສຍ" : "Wastewater Treatment",
                  cost: "320,000,000 ກີບ",
                },
                {
                  name: isLao ? "ປູກຕົ້ນໄມ້ທົດແທນ" : "Reforestation",
                  cost: "230,000,000 ກີບ",
                },
                {
                  name: isLao
                    ? "ຕິດຕາມສິ່ງແວດລ້ອມ"
                    : "Environmental Monitoring",
                  cost: "200,000,000 ກີບ",
                },
              ].map((c, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#f8fafc] dark:bg-[#141625]"
                >
                  <span className="text-sm text-[#475569] dark:text-[#94a3b8] ">
                    {c.name}
                  </span>
                  <span className="text-sm font-medium text-[#1e293b] dark:text-white">
                    {formatNumber(c.cost)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isLao ? "ກອງທຶນຕາມບໍລິສັດ" : "Fund by Company"} (
              {filteredFunds.length})
            </h2>
            <div className="relative">
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={isLao ? "ຄົ້ນຫາ..." : "Search..."}
                className="pl-9 pr-3 h-9 w-52 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg text-sm bg-white dark:bg-[#0f111a] focus:outline-none"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8] text-xs">
                🔍
              </span>
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "mineral",
                      "rate",
                      "contribution",
                      "balance",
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
                            mineral: "ແຮ່ທາດ",
                            rate: "ອັດຕາ",
                            contribution: "ຫັກເດືອນນີ້",
                            balance: "ຍອດສະສົມ",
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
                <tr className="bg-[#f8fafc] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ບໍລິສັດ" : "Company"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ແຮ່ທາດ" : "Mineral"}
                    </th>
                  )}
                  {colVis.rate && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ອັດຕາ" : "Rate"}
                    </th>
                  )}
                  {colVis.contribution && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ຫັກເດືອນນີ້" : "This Month"}
                    </th>
                  )}
                  {colVis.balance && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ຍອດສະສົມ" : "Balance"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ສະຖານະ" : "Status"}
                    </th>
                  )}
                  <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((f, i) => (
                  <tr
                    key={i}
                    className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                    data-testid={`row-fund-${i}`}
                  >
                    <td className="px-4 py-3 text-[#94a3b8] text-xs">
                      {(page - 1) * FM_PAGE_SIZE + i + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1e293b] dark:text-white">
                      {f.company}
                    </td>
                    {colVis.mineral && (
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] ">
                        {f.mineral}
                      </td>
                    )}
                    {colVis.rate && (
                      <td className="px-4 py-3 text-[#4f46e5] font-medium">
                        {f.rate}
                      </td>
                    )}
                    {colVis.contribution && (
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                        {f.contribution} ກີບ
                      </td>
                    )}
                    {colVis.balance && (
                      <td className="px-4 py-3 font-medium text-[#1e293b] dark:text-white">
                        {formatNumber(f.balance)} ກີບ
                      </td>
                    )}
                    {colVis.status && (
                      <td className="px-4 py-3">
                        <Badge
                          className={`${f.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-700"} border-0 rounded-lg text-[11px]`}
                        >
                          {f.status === "active"
                            ? isLao
                              ? "ດຳເນີນຢູ່"
                              : "Active"
                            : isLao
                              ? "ປິດແລ້ວ"
                              : "Closed"}
                        </Badge>
                      </td>
                    )}
                    <td className="px-4 py-3">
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
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredFunds.length > 0 ? (page - 1) * FM_PAGE_SIZE + 1 : 0}–${Math.min(page * FM_PAGE_SIZE, filteredFunds.length)} ຈາກ ${formatNumber(filteredFunds.length)} ລາຍການ`}</span>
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
