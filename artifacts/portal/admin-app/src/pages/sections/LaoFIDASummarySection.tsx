import { useQuery } from "@tanstack/react-query";
import { formatLaoDate } from "@admin/lib/datetime";
import { formatNumber } from "@admin/lib/utils";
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
  AreaChart,
  Area,
  LineChart,
  Line,
} from "recharts";
import {
  BuildingIcon,
  ReceiptIcon,
  TrendingUpIcon,
  UsersIcon,
  CalendarIcon,
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  RefreshCwIcon,
  ShipIcon,
  PackageIcon,
} from "lucide-react";

interface DashboardSummary {
  companies: {
    total: number;
    provinces: number;
    byStage: { stage: string; count: number }[];
    byProvince: { province: string; count: number }[];
  };
  taxFiling: {
    totalRecords: number;
    companiesWithData: number;
    totalAmount: number;
    earliestDate: string;
    latestDate: string;
    byYear: {
      year: number;
      records: number;
      companies: number;
      totalAmount: number;
    }[];
    byFilingType: {
      filingType: string;
      records: number;
      totalAmount: number;
    }[];
    monthly: { month: string; records: number; totalAmount: number }[];
    topCompanies: {
      tin: string;
      nameLao: string;
      totalPaid: number;
      records: number;
    }[];
  };
  customs: {
    totalRecords: number;
    companiesWithData: number;
    totalTax: number;
    totalVat: number;
    totalCd: number;
    totalExc: number;
    byType: {
      type: string;
      records: number;
      companies: number;
      totalTax: number;
    }[];
    byCuo: {
      cuoCod: string;
      cuoNam: string;
      records: number;
      totalTax: number;
    }[];
    topCompanies: {
      tin: string;
      nameLao: string;
      records: number;
      totalTax: number;
      totalVat: number;
    }[];
  };
  syncLogs: {
    jobType: string;
    status: string;
    processedTins: number;
    totalTins: number;
    successCount: number;
    errorCount: number;
    startedAt: string;
    finishedAt: string | null;
  }[];
}

const PIE_COLORS = [
  "#4f46e5",
  "#06b6d4",
  "#16a34a",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#ef4444",
  "#0ea5e9",
];
const STAGE_COLORS: Record<string, string> = {
  ສຳຫຼວດ: "#06b6d4",
  ຂຸດຄົ້ນ: "#4f46e5",
  ກໍ່ສ້າງ: "#f59e0b",
  ຊອກຄົ້ນ: "#16a34a",
  ວິພາກ: "#8b5cf6",
};

function fmtKip(n: number) {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)} ພ.ຕ.`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} ຕ.`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} ລ.`;
  return n.toLocaleString();
}

const statusConfig = {
  completed: {
    icon: CheckCircle2Icon,
    color: "text-green-600",
    bg: "bg-green-50",
    label: "ສຳເລັດ",
  },
  running: {
    icon: ClockIcon,
    color: "text-blue-600",
    bg: "bg-blue-50",
    label: "ກຳລັງ run",
  },
  completed_with_errors: {
    icon: AlertCircleIcon,
    color: "text-amber-600",
    bg: "bg-amber-50",
    label: "ສຳເລັດ (ມີ error)",
  },
  failed: {
    icon: AlertCircleIcon,
    color: "text-red-600",
    bg: "bg-red-50",
    label: "ລົ້ມເຫລວ",
  },
};

export function LaoFIDASummarySection() {
  const { data, isLoading, refetch, isFetching } = useQuery<DashboardSummary>({
    queryKey: ["/api/laofida/dashboard-summary"],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground gap-3">
        <RefreshCwIcon className="w-5 h-5 animate-spin" />
        <span>ກຳລັງໂຫຼດຂໍ້ມູນ LaoFIDA...</span>
      </div>
    );
  }
  if (!data) return null;

  const { companies, taxFiling, customs, syncLogs } = data;
  const companiesNoData = companies.total - taxFiling.companiesWithData;
  const coverageRate = (
    (taxFiling.companiesWithData / companies.total) *
    100
  ).toFixed(1);

  const pieData = taxFiling.byFilingType.map((d) => ({
    name: d.filingType,
    value: Number(d.totalAmount),
  }));

  const monthlyChartData = taxFiling.monthly.map((m) => ({
    month: m.month.slice(5),
    year: m.month.slice(0, 4),
    label: m.month,
    amount: Number((m.totalAmount / 1e9).toFixed(2)),
    records: m.records,
  }));

  const byYearData = taxFiling.byYear.map((y) => ({
    year: String(y.year),
    amount: Number((y.totalAmount / 1e9).toFixed(2)),
    companies: y.companies,
    records: y.records,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <ReceiptIcon className="w-5 h-5 text-indigo-600" />
            ຂໍ້ມູນລາຍງານອາກອນ LaoFIDA
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            ຂໍ້ມູນຈາກ ລະບົບ LaoFIDA Gateway · ດຶງຂໍ້ມູນ ອັດຕາໂນມັດ ທຸກຄືນ
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground border rounded-md px-3 py-1.5 transition-colors"
        >
          <RefreshCwIcon
            className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
          />
          ໂຫຼດໃໝ່
        </button>
      </div>

      {/* KPI Cards Row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2 opacity-80">
            <BuildingIcon className="w-4 h-4" />
            <span className="text-xs font-medium">ບໍລິສັດທັງໝົດ</span>
          </div>
          <div className="text-3xl font-bold">
            {companies.total.toLocaleString()}
          </div>
          <div className="text-xs opacity-70 mt-1">
            {formatNumber(companies.provinces)} ແຂວງ
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2 opacity-80">
            <UsersIcon className="w-4 h-4" />
            <span className="text-xs font-medium">ມີຂໍ້ມູນອາກອນ</span>
          </div>
          <div className="text-3xl font-bold">
            {formatNumber(taxFiling.companiesWithData)}
          </div>
          <div className="text-xs opacity-70 mt-1">
            Coverage {coverageRate}%
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2 opacity-80">
            <ReceiptIcon className="w-4 h-4" />
            <span className="text-xs font-medium">ລາຍການທັງໝົດ</span>
          </div>
          <div className="text-3xl font-bold">
            {taxFiling.totalRecords.toLocaleString()}
          </div>
          <div className="text-xs opacity-70 mt-1">
            {taxFiling.earliestDate
              ? `${formatLaoDate(taxFiling.earliestDate)} – ${formatLaoDate(taxFiling.latestDate)}`
              : "—"}
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-600 to-pink-700 rounded-xl p-4 text-white">
          <div className="flex items-center gap-2 mb-2 opacity-80">
            <TrendingUpIcon className="w-4 h-4" />
            <span className="text-xs font-medium">ລວມທັງໝົດ</span>
          </div>
          <div className="text-2xl font-bold">
            {fmtKip(taxFiling.totalAmount)}
          </div>
          <div className="text-xs opacity-70 mt-1">ກີບ</div>
        </div>
      </div>

      {/* Year Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {byYearData.map((y) => (
          <div key={y.year} className="bg-card border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                <span className="font-semibold text-foreground">
                  ປີ {y.year}
                </span>
              </div>
              <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                {formatNumber(y.companies)} ບໍລິສັດ
              </span>
            </div>
            <div className="text-2xl font-bold text-foreground">
              {formatNumber(y.amount, { maxDecimals: 2 })} ຕ.ກ
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {y.records.toLocaleString()} ລາຍການ
            </div>
            <div className="mt-3 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full"
                style={{
                  width: `${Math.min(100, (y.amount / Math.max(...byYearData.map((d) => d.amount))) * 100)}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Monthly Trend */}
        <div className="bg-card border rounded-xl p-5">
          <h3 className="font-semibold text-sm text-foreground mb-4">
            ແນວໂນ້ມລາຍເດືອນ (ຕ.ກີບ)
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart
              data={monthlyChartData}
              margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorAmt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={2} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(v: number) => [`${formatNumber(v, { maxDecimals: 2 })} ຕ.ກ`, "ມູນຄ່າ"]}
                labelFormatter={(l) => `ເດືອນ ${l}`}
              />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="#4f46e5"
                strokeWidth={2}
                fill="url(#colorAmt)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Filing Type Pie */}
        <div className="bg-card border rounded-xl p-5">
          <h3 className="font-semibold text-sm text-foreground mb-4">
            ສັດສ່ວນ ຕາມປະເພດອາກອນ
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={pieData}
                cx="40%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                dataKey="value"
                paddingAngle={2}
              >
                {pieData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                iconType="circle"
                iconSize={8}
                formatter={(v) => (
                  <span style={{ fontSize: 11 }}>
                    {v.length > 18 ? v.slice(0, 18) + "…" : v}
                  </span>
                )}
              />
              <Tooltip formatter={(v: number) => fmtKip(v)} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Companies by Stage & Province */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Stage bar */}
        <div className="bg-card border rounded-xl p-5">
          <h3 className="font-semibold text-sm text-foreground mb-4">
            ຈຳນວນໂຄງການ ຕາມໄລຍະ
          </h3>
          <div className="space-y-2.5">
            {companies.byStage.slice(0, 6).map((s) => (
              <div key={s.stage} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-20 shrink-0 truncate">
                  {s.stage || "ບໍ່ລະບຸ"}
                </span>
                <div className="flex-1 h-5 bg-muted rounded overflow-hidden">
                  <div
                    className="h-full rounded flex items-center px-2 transition-all"
                    style={{
                      width: `${(s.count / companies.byStage[0].count) * 100}%`,
                      background: STAGE_COLORS[s.stage] ?? "#94a3b8",
                    }}
                  >
                    <span className="text-[10px] text-white font-semibold">
                      {formatNumber(s.count)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Province bar */}
        <div className="bg-card border rounded-xl p-5">
          <h3 className="font-semibold text-sm text-foreground mb-4">
            ຈຳນວນໂຄງການ ຕາມແຂວງ (Top 8)
          </h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart
              data={companies.byProvince.slice(0, 8)}
              layout="vertical"
              margin={{ left: 4, right: 16 }}
            >
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis
                dataKey="province"
                type="category"
                tick={{ fontSize: 10 }}
                width={72}
              />
              <Tooltip />
              <Bar
                dataKey="count"
                name="ໂຄງການ"
                fill="#06b6d4"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top 10 Companies */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="font-semibold text-sm text-foreground mb-4">
          Top 10 ບໍລິສັດ ທີ່ ຊຳລະອາກອນ ສູງສຸດ
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                  #
                </th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                  TIN
                </th>
                <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ຊື່ບໍລິສັດ
                </th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ລາຍການ
                </th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ລວມ (ກີບ)
                </th>
                <th className="py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ສັດສ່ວນ
                </th>
              </tr>
            </thead>
            <tbody>
              {taxFiling.topCompanies.map((c, i) => {
                const pct = (c.totalPaid / taxFiling.totalAmount) * 100;
                return (
                  <tr
                    key={c.tin}
                    className="border-b last:border-0 hover:bg-muted/40"
                  >
                    <td className="py-2.5 px-3 text-muted-foreground font-mono text-xs">
                      {i + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-indigo-600">
                      {c.tin}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-foreground max-w-[220px] truncate">
                      {c.nameLao ?? c.tin}
                    </td>
                    <td className="py-2.5 px-3 text-right text-muted-foreground">
                      {formatNumber(c.records)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                      {fmtKip(c.totalPaid)}
                    </td>
                    <td className="py-2.5 px-3 w-32">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full">
                          <div
                            className="h-full bg-indigo-500 rounded-full"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground w-10 text-right">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Coverage Analysis */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card border rounded-xl p-4 col-span-1">
          <h3 className="font-semibold text-sm text-foreground mb-3">
            ສະຖານະຂໍ້ມູນ
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">
                ມີຂໍ້ມູນອາກອນ
              </span>
              <span className="text-sm font-semibold text-emerald-600">
                {formatNumber(taxFiling.companiesWithData)}
              </span>
            </div>
            <div className="h-1.5 bg-muted rounded-full">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${coverageRate}%` }}
              />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">ບໍ່ມີຂໍ້ມູນ</span>
              <span className="text-sm font-semibold text-rose-500">
                {formatNumber(companiesNoData)}
              </span>
            </div>
            <div className="h-1.5 bg-muted rounded-full">
              <div
                className="h-full bg-rose-400 rounded-full"
                style={{ width: `${100 - Number(coverageRate)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Sync status */}
        <div className="bg-card border rounded-xl p-4 col-span-2">
          <h3 className="font-semibold text-sm text-foreground mb-3">
            ສະຖານະ Sync Jobs
          </h3>
          <div className="space-y-2">
            {syncLogs.map((log, i) => {
              const cfg =
                statusConfig[log.status as keyof typeof statusConfig] ??
                statusConfig.running;
              const Icon = cfg.icon;
              const pct =
                log.totalTins > 0
                  ? Math.round((log.processedTins / log.totalTins) * 100)
                  : 0;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 ${cfg.bg}`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${cfg.color}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {log.jobType === "tax-pay-info"
                          ? "Tax Pay Info"
                          : "SmartTax"}{" "}
                        <span className={`${cfg.color} font-normal`}>
                          — {cfg.label}
                        </span>
                      </span>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {log.startedAt
                          ? new Date(log.startedAt).toLocaleString("lo-LA")
                          : "—"}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 bg-white/60 rounded-full">
                      <div
                        className="h-full bg-current rounded-full opacity-60"
                        style={{
                          width: `${pct}%`,
                          color: cfg.color.replace("text-", "#"),
                        }}
                      />
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {formatNumber(log.processedTins)}/{formatNumber(log.totalTins)} · ສຳເລັດ{" "}
                      {formatNumber(log.successCount)} · Error {formatNumber(log.errorCount)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* By Filing Type table */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="font-semibold text-sm text-foreground mb-4">
          ສະຫຼຸບ ຕາມ ປະເພດອາກອນ
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ປະເພດ
                </th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ລາຍການ
                </th>
                <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ລວມ (ກີບ)
                </th>
                <th className="py-2 px-3 text-xs font-semibold text-muted-foreground">
                  ສັດສ່ວນ
                </th>
              </tr>
            </thead>
            <tbody>
              {taxFiling.byFilingType.map((ft, i) => {
                const pct = (ft.totalAmount / taxFiling.totalAmount) * 100;
                return (
                  <tr
                    key={i}
                    className="border-b last:border-0 hover:bg-muted/40"
                  >
                    <td className="py-2.5 px-3 font-medium flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{
                          background: PIE_COLORS[i % PIE_COLORS.length],
                        }}
                      />
                      {ft.filingType}
                    </td>
                    <td className="py-2.5 px-3 text-right text-muted-foreground">
                      {ft.records.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      {fmtKip(ft.totalAmount)}
                    </td>
                    <td className="py-2.5 px-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: PIE_COLORS[i % PIE_COLORS.length],
                            }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground w-10 text-right">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2">
                <td className="py-2 px-3 font-bold text-xs">ລວມທັງໝົດ</td>
                <td className="py-2 px-3 text-right font-bold text-xs">
                  {taxFiling.totalRecords.toLocaleString()}
                </td>
                <td className="py-2 px-3 text-right font-bold text-indigo-600">
                  {fmtKip(taxFiling.totalAmount)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ===== CUSTOMS (SmartTax) SECTION ===== */}
      {customs && (
        <>
          {/* Header */}
          <div className="flex items-center gap-3 pt-2">
            <div className="h-px flex-1 bg-border" />
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShipIcon className="w-4 h-4 text-sky-600" />
              ຂໍ້ມູນພາສີ ຈາກ SmartTax (ນຳເຂົ້າ / ສົ່ງອອກ)
            </div>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Customs KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-sky-600 to-cyan-700 rounded-xl p-4 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <PackageIcon className="w-4 h-4" />
                <span className="text-xs font-medium">ລາຍການພາສີ</span>
              </div>
              <div className="text-3xl font-bold">
                {customs.totalRecords.toLocaleString()}
              </div>
              <div className="text-xs opacity-70 mt-1">
                {formatNumber(customs.companiesWithData)} ບໍລິສັດ
              </div>
            </div>

            <div className="bg-gradient-to-br from-violet-600 to-purple-700 rounded-xl p-4 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <TrendingUpIcon className="w-4 h-4" />
                <span className="text-xs font-medium">ລວມອາກອນ</span>
              </div>
              <div className="text-2xl font-bold">
                {fmtKip(customs.totalTax)}
              </div>
              <div className="text-xs opacity-70 mt-1">ກີບ</div>
            </div>

            <div className="bg-gradient-to-br from-teal-600 to-emerald-700 rounded-xl p-4 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <ReceiptIcon className="w-4 h-4" />
                <span className="text-xs font-medium">ອາກອນຊ (VAT)</span>
              </div>
              <div className="text-2xl font-bold">
                {fmtKip(customs.totalVat)}
              </div>
              <div className="text-xs opacity-70 mt-1">ກີບ</div>
            </div>

            <div className="bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl p-4 text-white">
              <div className="flex items-center gap-2 mb-2 opacity-80">
                <ShipIcon className="w-4 h-4" />
                <span className="text-xs font-medium">ອາກອນຂາເຂົ້າ (CD)</span>
              </div>
              <div className="text-2xl font-bold">
                {fmtKip(customs.totalCd)}
              </div>
              <div className="text-xs opacity-70 mt-1">ກີບ</div>
            </div>
          </div>

          {/* By Type (IM/EX) + By Customs Station */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* By Import/Export Type */}
            <div className="bg-card border rounded-xl p-5">
              <h3 className="font-semibold text-sm text-foreground mb-4">
                ນຳເຂົ້າ (IM) vs ສົ່ງອອກ (EX)
              </h3>
              {customs.byType.length > 0 ? (
                <div className="space-y-3">
                  {customs.byType.map((t, i) => {
                    const pct =
                      customs.totalTax > 0
                        ? (t.totalTax / customs.totalTax) * 100
                        : 0;
                    const typeLabel =
                      t.type === "IM"
                        ? "ນຳເຂົ້າ (Import)"
                        : t.type === "EX"
                          ? "ສົ່ງອອກ (Export)"
                          : t.type;
                    const color = t.type === "IM" ? "#4f46e5" : "#06b6d4";
                    return (
                      <div key={i} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium" style={{ color }}>
                            {typeLabel}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {t.records.toLocaleString()} ລາຍການ · {formatNumber(t.companies)}{" "}
                            ບ/ສ
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, background: color }}
                            />
                          </div>
                          <span className="text-xs font-semibold w-24 text-right">
                            {fmtKip(t.totalTax)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-8">
                  ຍັງບໍ່ມີຂໍ້ມູນ (sync ກຳລັງ run)
                </div>
              )}
            </div>

            {/* Top Customs Stations */}
            <div className="bg-card border rounded-xl p-5">
              <h3 className="font-semibold text-sm text-foreground mb-4">
                ດ່ານພາສີ Top 10
              </h3>
              {customs.byCuo.length > 0 ? (
                <div className="space-y-2">
                  {customs.byCuo.map((c, i) => {
                    const pct =
                      customs.totalTax > 0
                        ? (c.totalTax / customs.totalTax) * 100
                        : 0;
                    return (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="w-5 shrink-0 text-muted-foreground font-mono">
                          {i + 1}
                        </span>
                        <span className="flex-1 truncate font-medium">
                          {c.cuoNam || c.cuoCod}
                        </span>
                        <div className="w-20 h-1.5 bg-muted rounded-full shrink-0">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-20 text-right text-muted-foreground shrink-0">
                          {fmtKip(c.totalTax)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-8">
                  ຍັງບໍ່ມີຂໍ້ມູນ
                </div>
              )}
            </div>
          </div>

          {/* Top Companies by Customs Tax */}
          {customs.topCompanies.length > 0 && (
            <div className="bg-card border rounded-xl p-5">
              <h3 className="font-semibold text-sm text-foreground mb-4">
                ບໍລິສັດທີ່ ມີພາສີສູງສຸດ (Top 10)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                        #
                      </th>
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                        ບໍລິສັດ
                      </th>
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted-foreground">
                        TIN
                      </th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                        ລາຍການ
                      </th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                        VAT (ກີບ)
                      </th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted-foreground">
                        ລວມອາກອນ (ກີບ)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {customs.topCompanies.map((c, i) => (
                      <tr
                        key={i}
                        className="border-b last:border-0 hover:bg-muted/40"
                      >
                        <td className="py-2.5 px-3 text-muted-foreground text-xs">
                          {i + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium">
                          {c.nameLao || "—"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-muted-foreground">
                          {c.tin}
                        </td>
                        <td className="py-2.5 px-3 text-right text-muted-foreground">
                          {c.records.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {fmtKip(c.totalVat)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-sky-700">
                          {fmtKip(c.totalTax)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
