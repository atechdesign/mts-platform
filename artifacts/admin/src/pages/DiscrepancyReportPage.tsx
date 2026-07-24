import { useState, useRef, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GitCompareArrowsIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  TrendingUpIcon,
  BarChart3Icon,
  ArrowRightIcon,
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

interface DiscrepancyReportConfig {
  records: typeof DEFAULT_DISCREPANCIES;
}

const DEFAULT_DISCREPANCIES = [
  {
    id: "DR-001",
    company: "AIDC",
    mineral: "ທອງຄຳ",
    source: "500 ໂຕນ",
    destination: "485 ໂຕນ",
    diff: "-15 ໂຕນ",
    pct: "-3.0%",
    severity: "high",
  },
  {
    id: "DR-002",
    company: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    source: "1,200 ໂຕນ",
    destination: "1,195 ໂຕນ",
    diff: "-5 ໂຕນ",
    pct: "-0.4%",
    severity: "low",
  },
  {
    id: "DR-003",
    company: "MMG LXML",
    mineral: "ແຮ່ເຫຼັກ",
    source: "800 ໂຕນ",
    destination: "768 ໂຕນ",
    diff: "-32 ໂຕນ",
    pct: "-4.0%",
    severity: "critical",
  },
  {
    id: "DR-004",
    company: "Lane Xang Minerals",
    mineral: "ຖ່ານຫີນ",
    source: "2,000 ໂຕນ",
    destination: "1,998 ໂຕນ",
    diff: "-2 ໂຕນ",
    pct: "-0.1%",
    severity: "ok",
  },
];

const severityMap: Record<
  string,
  { label: string; labelEn: string; color: string }
> = {
  ok: {
    label: "ປົກກະຕິ",
    labelEn: "Normal",
    color:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  low: {
    label: "ໜ້ອຍ",
    labelEn: "Low",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  },
  high: {
    label: "ສູງ",
    labelEn: "High",
    color:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  critical: {
    label: "ວິກິດ",
    labelEn: "Critical",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  },
};

const DR_PAGE_SIZE = 8;

export function DiscrepancyReportPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<DiscrepancyReportConfig | null>({
    queryKey: ["/api/system-config", "discrepancy_report_page"],
    queryFn: () =>
      fetchSystemConfig<DiscrepancyReportConfig>("discrepancy_report_page"),
    staleTime: 60_000,
  });
  const isLao = language === "lo";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    mineral: true,
    source: true,
    destination: true,
    diff: true,
    severity: true,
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

  const records = pageConfig?.records ?? [];
  const filtered = records.filter(
    (d) =>
      !search.trim() ||
      normalizeSearchText(d.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(d.id).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / DR_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * DR_PAGE_SIZE, page * DR_PAGE_SIZE);

  const totalChecks = records.length;
  const discrepancyCount = records.filter((item) => item.severity !== "ok").length;
  const matchedCount = records.filter((item) => item.severity === "ok").length;
  const errorRate = totalChecks === 0 ? 0 : (discrepancyCount / totalChecks) * 100;
  const stats = [
    {
      label: isLao ? "ການກວດສອບທັງໝົດ" : "Total Checks",
      value: formatNumber(totalChecks),
      icon: GitCompareArrowsIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ຂໍ້ມູນບໍ່ຕົງກັນ" : "Discrepancies Found",
      value: formatNumber(discrepancyCount),
      icon: AlertTriangleIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: isLao ? "ຂໍ້ມູນຕົງກັນ" : "Matched",
      value: formatNumber(matchedCount),
      icon: CheckCircleIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ອັດຕາຄວາມຜິດ" : "Error Rate",
      value: `${errorRate.toFixed(1)}%`,
      icon: BarChart3Icon,
      color: "text-red-600",
      bg: "bg-red-50",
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
              ? "ລາຍງານຂໍ້ມູນບໍ່ຕົງກັນ (Discrepancy Report)"
              : "Discrepancy Report"}
          </h1>
          <p className="text-sm text-[#64748b] mt-0.5 ">
            {isLao
              ? "ປຽບທຽບຂໍ້ມູນ ຕົ້ນທາງ-ປາຍທາງ ເພື່ອຫາຈຸດທີ່ຂໍ້ມູນບໍ່ຕົງກັນ"
              : "Compare source-destination data to find discrepancies"}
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
                    {s.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isLao
                ? "ປຽບທຽບຂໍ້ມູນ ຕົ້ນທາງ ↔ ປາຍທາງ"
                : "Source ↔ Destination Comparison"}{" "}
              ({filtered.length})
            </h2>
            <div className="relative">
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={isLao ? "ຄົ້ນຫາ..." : "Search..."}
                className="pl-9 pr-3 h-9 w-52 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] focus:outline-none"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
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
                      "source",
                      "destination",
                      "diff",
                      "severity",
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
                            source: "ຕົ້ນທາງ",
                            destination: "ປາຍທາງ",
                            diff: "ຜິດພາດ",
                            severity: "ລະດັບ",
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
                    ID
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                    {isLao ? "ບໍລິສັດ" : "Company"}
                  </th>
                  {colVis.mineral && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ແຮ່ທາດ" : "Mineral"}
                    </th>
                  )}
                  {colVis.source && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ຕົ້ນທາງ" : "Source"}
                    </th>
                  )}
                  {colVis.destination && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ປາຍທາງ" : "Destination"}
                    </th>
                  )}
                  {colVis.diff && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ຜິດພາດ" : "Difference"}
                    </th>
                  )}
                  {colVis.severity && (
                    <th className="text-left px-4 py-3 text-[#64748b] font-normal text-xs">
                      {isLao ? "ລະດັບ" : "Severity"}
                    </th>
                  )}
                  <th className="text-center px-4 py-3 text-[#64748b] font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((d, idx) => {
                  const sv = severityMap[d.severity];
                  return (
                    <tr
                      key={d.id}
                      className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                      data-testid={`row-${d.id}`}
                    >
                      <td className="px-4 py-3 text-[#94a3b8] text-xs">
                        {(page - 1) * DR_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#4f46e5] font-medium">
                        {d.id}
                      </td>
                      <td className="px-4 py-3 text-[#1e293b] dark:text-white">
                        {d.company}
                      </td>
                      {colVis.mineral && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] ">
                          {d.mineral}
                        </td>
                      )}
                      {colVis.source && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                          {d.source}
                        </td>
                      )}
                      {colVis.destination && (
                        <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                          {d.destination}
                        </td>
                      )}
                      {colVis.diff && (
                        <td className="px-4 py-3">
                          <span
                            className={
                              d.severity === "ok"
                                ? "text-emerald-600"
                                : "text-red-500 font-medium"
                            }
                          >
                            {d.diff} ({d.pct})
                          </span>
                        </td>
                      )}
                      {colVis.severity && (
                        <td className="px-4 py-3">
                          <Badge
                            className={`${sv.color} border-0 rounded-lg text-[11px]`}
                          >
                            {isLao ? sv.label : sv.labelEn}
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
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * DR_PAGE_SIZE + 1 : 0}–${Math.min(page * DR_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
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
