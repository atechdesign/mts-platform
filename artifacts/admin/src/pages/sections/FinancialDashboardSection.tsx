import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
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
import {
  TrendingUpIcon,
  DollarSignIcon,
  BuildingIcon,
  ReceiptIcon,
  BarChart3Icon,
  AlertTriangleIcon,
  DownloadIcon,
  FilterIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertCircleIcon,
  MountainIcon,
  MapPinIcon,
  RefreshCwIcon,
  WalletIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

const API = "/api";

const MINERAL_COLORS: Record<string, string> = {
  "ແຮ່ຄຳ (Gold)": "#f59e0b",
  "ແຮ່ເຫຼັກ (Iron Ore)": "#6b7280",
  "ອື່ນໆ (Others)": "#8b5cf6",
  "ແຮ່ຫາຍາກ (Rare Earth)": "#06b6d4",
  "ເກືອໂປຕາສ (Potash)": "#10b981",
  "ຜະລິດຕະພັນໂບຣມ (Bromine)": "#f97316",
  "ແຮ່ກົ່ວ (Lead/Zinc)": "#64748b",
  "ແຮ່ທອງ (Copper)": "#ef4444",
  "ຖ່ານຫີນ (Coal)": "#374151",
  "ຫີນກາວ / ແຮ່ບາຣິດ (Limestone / Barite)": "#a3e635",
};

const PIE_COLORS = [
  "#f59e0b",
  "#6b7280",
  "#8b5cf6",
  "#06b6d4",
  "#10b981",
  "#f97316",
  "#64748b",
  "#ef4444",
  "#374151",
  "#a3e635",
];

function safeN(v: unknown, fallback = 0): number {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}
function fmt(n: unknown, short = false): string {
  const v = safeN(n);
  if (short) {
    if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
    if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
    return `$${v.toFixed(0)}`;
  }
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: v % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

type ViewMode = "all" | "royalty" | "concession";

export function FinancialDashboardSection() {
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [mineralFilter, setMineralFilter] = useState("all");
  const [provinceFilter, setProvinceFilter] = useState("all");

  const summaryQ = useQuery({
    queryKey: ["fin-summary"],
    queryFn: () =>
      fetch(`${API}/financial-dashboard/summary`, { credentials: "include" }).then((r) => r.json()),
    staleTime: 60_000,
  });
  const monthlyQ = useQuery({
    queryKey: ["fin-monthly"],
    queryFn: () =>
      fetch(`${API}/financial-dashboard/monthly`, { credentials: "include" }).then((r) => r.json()),
    staleTime: 60_000,
  });
  const topPayersQ = useQuery({
    queryKey: ["fin-top-payers"],
    queryFn: () =>
      fetch(`${API}/financial-dashboard/top-payers`, { credentials: "include" }).then((r) => r.json()),
    staleTime: 60_000,
  });
  const mineralDistQ = useQuery({
    queryKey: ["fin-mineral-dist"],
    queryFn: () =>
      fetch(`${API}/financial-dashboard/mineral-distribution`, { credentials: "include" }).then((r) =>
        r.json(),
      ),
    staleTime: 60_000,
  });
  const provinceQ = useQuery({
    queryKey: ["fin-province"],
    queryFn: () =>
      fetch(`${API}/financial-dashboard/province-breakdown`, { credentials: "include" }).then((r) =>
        r.json(),
      ),
    staleTime: 60_000,
  });

  const summary = summaryQ.data;
  const monthly: any[] = monthlyQ.data || [];
  const topPayers: any[] = topPayersQ.data || [];
  const mineralDist: any[] = mineralDistQ.data || [];
  const provinceData: any[] = provinceQ.data || [];

  const uniqueMinerals = useMemo(() => {
    const s = new Set(topPayers.map((p) => p.mineral).filter(Boolean));
    return Array.from(s);
  }, [topPayers]);

  const uniqueProvinces = useMemo(() => {
    const s = new Set(provinceData.map((p) => p.province).filter(Boolean));
    return Array.from(s);
  }, [provinceData]);

  const filteredPayers = useMemo(() => {
    return topPayers.filter((p) => {
      if (mineralFilter !== "all" && p.mineral !== mineralFilter) return false;
      if (provinceFilter !== "all" && p.province !== provinceFilter)
        return false;
      return true;
    });
  }, [topPayers, mineralFilter, provinceFilter]);

  const TARGET_ROYALTY = 200_000_000;
  const TARGET_CONCESSION = 20_000_000;
  const royaltyActual = summary?.royaltyTotal || 0;
  const concessionActual = summary?.concessionTotal || 0;
  const royaltyPct =
    TARGET_ROYALTY > 0
      ? Math.min((royaltyActual / TARGET_ROYALTY) * 100, 100)
      : 0;
  const concessionPct =
    TARGET_CONCESSION > 0
      ? Math.min((concessionActual / TARGET_CONCESSION) * 100, 100)
      : 0;

  const handleExportCSV = () => {
    const rows = [
      [
        "ລຳດັບ",
        "ຊື່ບໍລິສັດ",
        "ຄ່າຊັບພະຍາກອນ ($)",
        "ຄ່າສຳປະທານ ($)",
        "ລວມ ($)",
        "ຈັງຫວັດ",
        "ປະເພດແຮ່ທາດ",
      ],
      ...topPayers.map((p, i) => [
        i + 1,
        p.company,
        p.royalty.toFixed(2),
        p.concession.toFixed(2),
        p.total.toFixed(2),
        p.province || "-",
        p.mineral || "-",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "financial_dashboard_2025.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLoading = summaryQ.isLoading || topPayersQ.isLoading;

  return (
    <div className="space-y-6" data-testid="financial-dashboard-section">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shadow-sm">
              <BarChart3Icon className="w-4 h-4 text-white" />
            </div>
            <h2 className="font-bold text-[#202020] text-xl">
              Financial Dashboard 2025
            </h2>
          </div>
          <p className="text-sm text-[#64748b] ml-10">
            ສັງລວມຄ່າຊັບພະຍາກອນແຮ່ທາດ + ຄ່າສຳປະທານ — ຂໍ້ມູນຈາກ Database ຕົວຈິງ
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-[#f1f5f9] rounded-xl p-1 gap-1">
            {(["all", "royalty", "concession"] as ViewMode[]).map((v) => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === v
                    ? "bg-white dark:bg-[#1a1d2e] shadow text-[#4f46e5]"
                    : "text-[#64748b] hover:text-[#202020] dark:text-[#e2e8f0]"
                }`}
              >
                {v === "all"
                  ? "ທັງໝົດ"
                  : v === "royalty"
                    ? "ຄ່າຊັບພະຍາກອນ"
                    : "ຄ່າສຳປະທານ"}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="outline"
            className="text-xs gap-1.5 border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={handleExportCSV}
          >
            <DownloadIcon className="size-3.5" />
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-xs gap-1.5 border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={() => {
              summaryQ.refetch();
              monthlyQ.refetch();
              topPayersQ.refetch();
              mineralDistQ.refetch();
              provinceQ.refetch();
            }}
          >
            <RefreshCwIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "ຍອດລວມຄ່າຊັບພະຍາກອນ",
            sublabel: "Mineral Resource Royalty 2025",
            value: royaltyActual,
            icon: MountainIcon,
            from: "#4f46e5",
            to: "#7c3aed",
            badge: "170 ທຸລະກຳ",
            hidden: viewMode === "concession",
          },
          {
            label: "ຍອດລວມຄ່າສຳປະທານ",
            sublabel: "Concession Fees 2025",
            value: concessionActual,
            icon: ReceiptIcon,
            from: "#059669",
            to: "#10b981",
            badge: `${provinceData.length} ຈັງຫວັດ`,
            hidden: viewMode === "royalty",
          },
          {
            label: "ລາຍຮັບລວມທັງໝົດ",
            sublabel: "Grand Total Revenue",
            value: summary?.grandTotal || 0,
            icon: DollarSignIcon,
            from: "#dc2626",
            to: "#f97316",
            badge: "ລວມ 2 ໝວດ",
            hidden: viewMode !== "all",
          },
          {
            label: "ຈຳນວນບໍລິສັດ",
            sublabel: "Total Companies",
            value: summary?.totalCompanies || 0,
            icon: BuildingIcon,
            from: "#0891b2",
            to: "#06b6d4",
            badge: `${summary?.royaltyCompanies || 0}+${summary?.concessionCompanies || 0}`,
            isCount: true,
            hidden: false,
          },
        ]
          .filter((c) => !c.hidden)
          .map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={idx}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${card.from}, ${card.to})`,
                    }}
                  >
                    <Icon className="w-4.5 h-4.5 text-white size-4" />
                  </div>
                  <Badge className="text-[10px] px-2 py-0.5 bg-[#f1f5f9] text-[#64748b] hover:bg-[#f1f5f9] font-normal">
                    {card.badge}
                  </Badge>
                </div>
                <div>
                  {isLoading ? (
                    <div className="h-7 w-32 bg-[#f1f5f9] rounded animate-pulse mb-1" />
                  ) : (
                    <p className="text-xl font-bold text-[#202020] tabular-nums">
                      {(card as any).isCount
                        ? (card.value || 0).toLocaleString()
                        : fmt(card.value)}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-[#374151] mt-0.5">
                    {card.label}
                  </p>
                  <p className="text-[10px] text-[#94a3b8] mt-0.5">
                    {card.sublabel}
                  </p>
                </div>
              </div>
            );
          })}
      </div>

      {/* ── Revenue Reconciliation (Target vs Actual) ── */}
      <div className="bg-gradient-to-r from-[#1e1b4b] to-[#312e81] rounded-2xl p-5 text-white">
        <div className="flex items-center gap-2 mb-4">
          <WalletIcon className="size-4 text-[#a5b4fc]" />
          <h3 className="font-semibold text-sm">
            Revenue Reconciliation — ລາຍຮັບຕົວຈິງ vs ເປົ້າໝາຍ 2025
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {[
            {
              label: "ຄ່າຊັບພະຍາກອນ (Royalty)",
              actual: royaltyActual,
              target: TARGET_ROYALTY,
              pct: royaltyPct,
              color: "#818cf8",
            },
            {
              label: "ຄ່າສຳປະທານ (Concession)",
              actual: concessionActual,
              target: TARGET_CONCESSION,
              pct: concessionPct,
              color: "#34d399",
            },
          ].map((item, i) => (
            <div key={i}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-[#c7d2fe]">{item.label}</span>
                <span
                  className="text-sm font-bold tabular-nums"
                  style={{ color: item.color }}
                >
                  {item.pct.toFixed(1)}%
                </span>
              </div>
              <div className="h-2.5 bg-white/10 rounded-full overflow-hidden mb-1.5">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-white/60 ">
                <span>ຕົວຈິງ: {fmt(item.actual, true)}</span>
                <span>ເປົ້າໝາຍ: {fmt(item.target, true)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Monthly Chart + Pie Chart ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Monthly Bar Chart */}
        {(viewMode === "all" || viewMode === "concession") && (
          <div className="lg:col-span-3 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-[#202020] text-sm">
                  ຄ່າສຳປະທານ — ຈ່າຍລາຍເດືອນ 2025
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5 ">
                  Contract vs Central vs Provincial (USD)
                </p>
              </div>
              <Badge className="bg-[#dcfce7] text-[#16a34a] hover:bg-[#dcfce7] text-xs">
                Q1 2025
              </Badge>
            </div>
            {monthlyQ.isLoading ? (
              <div className="h-[220px] bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={monthly}
                  margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
                  barCategoryGap="30%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `$${(v / 1000000).toFixed(1)}M`}
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v: any) => [
                      `$${Number(v).toLocaleString()}`,
                      "",
                    ]}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="concession"
                    name="ສັນຍາລວມ (USD)"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="central"
                    name="ລັດຖະບານກາງ (USD)"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {/* Mineral Distribution Pie */}
        {(viewMode === "all" || viewMode === "royalty") && (
          <div
            className={`${viewMode === "all" ? "lg:col-span-2" : "lg:col-span-5"} bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5`}
          >
            <div className="mb-4">
              <h3 className="font-semibold text-[#202020] text-sm">
                ສັດສ່ວນຄ່າຊັບພະຍາກອນ
              </h3>
              <p className="text-xs text-[#94a3b8] mt-0.5 ">
                ແຍກຕາມປະເພດແຮ່ທາດ
              </p>
            </div>
            {mineralDistQ.isLoading ? (
              <div className="h-[200px] bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl animate-pulse" />
            ) : (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={mineralDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {mineralDist.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={
                            MINERAL_COLORS[entry.name] ||
                            PIE_COLORS[i % PIE_COLORS.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: any) => [
                        `$${Number(v).toLocaleString()}`,
                        "",
                      ]}
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                        fontSize: 10,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1.5 mt-2">
                  {mineralDist.slice(0, 5).map((item, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              MINERAL_COLORS[item.name] ||
                              PIE_COLORS[i % PIE_COLORS.length],
                          }}
                        />
                        <span className="text-[10px] text-[#374151] truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-[#202020] tabular-nums shrink-0 ml-2">
                        {fmt(item.value, true)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ── Filters Row ── */}
      <div className="flex flex-wrap items-center gap-3 bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
        <div className="flex items-center gap-1.5 text-xs text-[#64748b] font-medium">
          <FilterIcon className="size-3.5" />
          ກັ່ນຕອງ:
        </div>
        <select
          value={mineralFilter}
          onChange={(e) => setMineralFilter(e.target.value)}
          className="text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#1a1d2e] text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 "
        >
          <option value="all">ທຸກປະເພດແຮ່</option>
          {uniqueMinerals.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          className="text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#1a1d2e] text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 "
        >
          <option value="all">ທຸກຈັງຫວັດ</option>
          {uniqueProvinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        {(mineralFilter !== "all" || provinceFilter !== "all") && (
          <button
            onClick={() => {
              setMineralFilter("all");
              setProvinceFilter("all");
            }}
            className="text-xs text-[#dc2626] hover:underline "
          >
            ລ້າງຕົວກັ່ນ
          </button>
        )}
        <div className="ml-auto text-xs text-[#94a3b8] ">
          {formatNumber(filteredPayers.length)} / {formatNumber(topPayers.length)} ບໍລິສັດ
        </div>
      </div>

      {/* ── Top 10 Payers Table ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f1f5f9]">
          <div className="flex items-center gap-2">
            <TrendingUpIcon className="size-4 text-[#4f46e5]" />
            <h3 className="font-semibold text-[#202020] text-sm">
              Top 10 ບໍລິສັດ — ຜູ້ຊຳລະພັນທະສູງສຸດ
            </h3>
          </div>
          <Badge className="bg-[#eef2ff] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs font-normal">
            ລວມ 2 ໝວດຄ່າທຳນຽມ
          </Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#f1f5f9]">
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[#64748b] ">
                  #
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[#64748b] ">
                  ຊື່ບໍລິສັດ
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[#64748b] ">
                  ປະເພດແຮ່
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[#4f46e5] ">
                  ຄ່າຊັບພະຍາກອນ
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[#059669] ">
                  ຄ່າສຳປະທານ
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[#202020] ">
                  ລວມທັງໝົດ
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[#64748b] ">
                  ສະຖານະ
                </th>
              </tr>
            </thead>
            <tbody>
              {topPayersQ.isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-[#f8fafc]">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 bg-[#f1f5f9] rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredPayers.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-[#94a3b8] "
                  >
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                filteredPayers.map((p, i) => {
                  const hasRoyalty = p.royalty > 0;
                  const hasConcession = p.concession > 0;
                  const isOverdue = !hasConcession && i < 5;
                  return (
                    <tr
                      key={i}
                      className="border-b border-[#f8fafc] hover:bg-[#fafbff] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-bold ${
                            i < 3
                              ? "bg-[#fef3c7] text-[#d97706]"
                              : "bg-[#f1f5f9] text-[#64748b]"
                          }`}
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p
                          className="text-xs font-semibold text-[#202020] leading-snug truncate whitespace-nowrap"
                          title={p.company}
                        >
                          {p.company}
                        </p>
                        {p.province && (
                          <div className="flex items-center gap-1 mt-0.5">
                            <MapPinIcon className="size-2.5 text-[#94a3b8]" />
                            <span className="text-[10px] text-[#94a3b8]">
                              {p.province}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="text-xs text-[#64748b] truncate whitespace-nowrap block"
                          title={p.mineral}
                        >
                          {p.mineral || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {hasRoyalty ? (
                          <span className="text-xs font-semibold text-[#4f46e5] tabular-nums">
                            {fmt(p.royalty, true)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {hasConcession ? (
                          <span className="text-xs font-semibold text-[#059669] tabular-nums">
                            {fmt(p.concession, true)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-xs font-bold text-[#202020] tabular-nums">
                          {fmt(p.total, true)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {isOverdue ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-[#fef2f2] text-[#dc2626] px-2 py-0.5 rounded-full ">
                            <AlertTriangleIcon className="size-2.5" />
                            ຄ້າງຈ່າຍ
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-[#dcfce7] text-[#16a34a] px-2 py-0.5 rounded-full ">
                            <CheckCircle2Icon className="size-2.5" />
                            ຊຳລະແລ້ວ
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Province Breakdown ── */}
      {(viewMode === "all" || viewMode === "concession") &&
        provinceData.length > 0 && (
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <MapPinIcon className="size-4 text-[#059669]" />
              <h3 className="font-semibold text-[#202020] text-sm">
                ຄ່າສຳປະທານ — ແຍກຕາມຈັງຫວັດ
              </h3>
            </div>
            <div className="space-y-2.5">
              {provinceData.map((p, i) => {
                const max = provinceData[0]?.total || 1;
                const pct = (p.total / max) * 100;
                return (
                  <div key={i} className="flex items-center gap-3">
                    <span className="text-xs text-[#374151] w-28 shrink-0 truncate">
                      {p.province}
                    </span>
                    <div className="flex-1 h-2 bg-[#f1f5f9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#10b981]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#202020] tabular-nums w-20 text-right shrink-0">
                      {fmt(p.total, true)}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] w-8 text-right shrink-0">
                      {formatNumber(p.count)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* ── TaxRIS Sync Note ── */}
      <div className="flex items-start gap-3 bg-[#fffbeb] border border-[#fcd34d] rounded-xl p-4">
        <AlertCircleIcon className="size-4 text-[#d97706] shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-semibold text-[#92400e]">
            TaxRIS Integration — ກວດສອບການມອບເຂົ້າຄັງ
          </p>
          <p className="text-xs text-[#92400e] mt-1 leading-relaxed">
            ຕົວເລກເຫຼົ່ານີ້ມາຈາກ Mineral Resource Fees Excel 2025 ແລະ Concession
            Fees Database.
            ເພື່ອຢັ້ງຢືນວ່າຍອດດັ່ງກ່າວໄດ້ຖືກມອບເຂົ້າຄັງເງິນຂອງລັດ, ກະລຸນາ sync
            ກັບ TaxRIS ຜ່ານ LaoFIDA module ໃນ Settings.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1 text-[10px] bg-[#fef3c7] text-[#d97706] px-2 py-0.5 rounded-full font-semibold ">
              <ClockIcon className="size-2.5" />
              Pending Sync
            </span>
            <span className="text-[10px] text-[#92400e] ">
              ອັບເດດລ່າສຸດ: ທ.ວ. 2025
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
