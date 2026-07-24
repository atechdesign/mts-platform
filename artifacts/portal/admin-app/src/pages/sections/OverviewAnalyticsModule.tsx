import { useState } from "react";
import { formatNumber } from "@admin/lib/utils";
import {
  ZapIcon,
  AlertTriangleIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  BarChart3Icon,
  UserCheckIcon,
  BuildingIcon,
  ShieldAlertIcon,
  CheckCircle2Icon,
  ClockIcon,
  EyeIcon,
  FlagIcon,
  BrainIcon,
  ActivityIcon,
  TargetIcon,
  ArrowUpIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
  ScatterChart,
  Scatter,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";

const ANOMALIES = [
  {
    id: "ANO-001",
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    issue: "ສົ່ງອອກຫຼາຍ ແຕ່ຈ່າຍອາກອນໜ້ອຍ",
    severity: "high",
    score: 92,
    mineral: "ທອງຄຳ",
    export: "$2.1M",
    tax: "$18K",
    ratio: "0.86%",
    detected: "2026-03-10",
  },
  {
    id: "ANO-002",
    company: "ບ/ສ ດາວ ລາວ ຈຳກັດ",
    issue: "ລາຍງານຜະລິດຕ່ຳກວ່າຕົວຈິງ 43%",
    severity: "high",
    score: 88,
    mineral: "ທອງແດງ",
    export: "$1.4M",
    tax: "$62K",
    ratio: "4.4%",
    detected: "2026-03-08",
  },
  {
    id: "ANO-003",
    company: "ບ/ສ ລາວ ໂກນ ຈຳກັດ",
    issue: "ສ້ວງລ່ວງຍານພາຫະນະ ນອກເວລາ",
    severity: "medium",
    score: 74,
    mineral: "ດີບຸກ",
    export: "$680K",
    tax: "$34K",
    ratio: "5.0%",
    detected: "2026-03-12",
  },
  {
    id: "ANO-004",
    company: "ບ/ສ ຊ່ວງຟ້າ ຈຳກັດ",
    issue: "ນ້ຳໜັກທາງ GPS ຕ່ຳກວ່າ Scale 18%",
    severity: "medium",
    score: 71,
    mineral: "ສັງກະສີ",
    export: "$320K",
    tax: "$19K",
    ratio: "5.9%",
    detected: "2026-03-11",
  },
  {
    id: "ANO-005",
    company: "ບ/ສ ໂຮງຈັກ ລາວ ຈຳກັດ",
    issue: "ໃບຂໍ໌ export ຊ້ຳ 2 ຄັ້ງ",
    severity: "low",
    score: 58,
    mineral: "ຖ່ານຫີນ",
    export: "$180K",
    tax: "$12K",
    ratio: "6.7%",
    detected: "2026-03-09",
  },
  {
    id: "ANO-006",
    company: "ບ/ສ ທອງໃຫຍ່ ຈຳກັດ",
    issue: "ຂໍ້ມູນ IoT ຂາດ > 72h",
    severity: "low",
    score: 45,
    mineral: "ທອງຄຳ",
    export: "$95K",
    tax: "$7K",
    ratio: "7.4%",
    detected: "2026-03-07",
  },
];

const KPI_DATA = [
  { name: "ສະຫຼຸບ\nການເກັບ", score: 78, target: 90 },
  { name: "ຄວາມ\nທັນເວລາ", score: 85, target: 90 },
  { name: "ຄວາມ\nຄົບຖ້ວນ", score: 92, target: 95 },
  { name: "ການຕາມ\nຕ່ວ", score: 70, target: 85 },
  { name: "ຄວາມ\nຖືກຕ້ອງ", score: 88, target: 90 },
];

const CONCESSION_UTIL = [
  { name: "ໂຄງການ A (ພູເບ້ຍ)", usage: 87, allowed: 100, gap: 13 },
  { name: "ໂຄງການ B (ສາມສ້າງ)", usage: 64, allowed: 100, gap: 36 },
  { name: "ໂຄງການ C (ລາວ-ຈີຕຸ້)", usage: 91, allowed: 100, gap: 9 },
  { name: "ໂຄງການ D (ລ້ານຊ້າງ)", usage: 42, allowed: 100, gap: 58 },
  { name: "ໂຄງການ E (ຊີໂນ ລາວ)", usage: 73, allowed: 100, gap: 27 },
];

const RISK_TREND = [
  { month: "ຕ.ລ", high: 4, medium: 7, low: 12 },
  { month: "ພ.ຈ", high: 3, medium: 9, low: 10 },
  { month: "ທ.ວ", high: 6, medium: 8, low: 14 },
  { month: "ມ.ກ", high: 2, medium: 6, low: 9 },
  { month: "ກ.ພ", high: 5, medium: 11, low: 8 },
  { month: "ມີ.ນ", high: 4, medium: 8, low: 7 },
];

const severityConfig: Record<
  string,
  { label: string; color: string; bg: string; dot: string }
> = {
  high: {
    label: "ສູງ",
    color: "text-red-700",
    bg: "bg-red-50 border-red-200",
    dot: "bg-red-500",
  },
  medium: {
    label: "ປານກາງ",
    color: "text-orange-700",
    bg: "bg-orange-50 border-orange-200",
    dot: "bg-orange-500",
  },
  low: {
    label: "ຕ່ຳ",
    color: "text-yellow-700",
    bg: "bg-yellow-50 border-yellow-200",
    dot: "bg-yellow-500",
  },
};

export function OverviewAnalyticsModule() {
  const [activeView, setActiveView] = useState<
    "anomaly" | "kpi" | "concession"
  >("anomaly");

  const highCount = ANOMALIES.filter((a) => a.severity === "high").length;
  const medCount = ANOMALIES.filter((a) => a.severity === "medium").length;
  const lowCount = ANOMALIES.filter((a) => a.severity === "low").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#202020] dark:text-white  flex items-center gap-2">
            <ZapIcon className="w-5 h-5 text-[#8b5cf6]" />
            Analytics & ປະເມີນຜົນ (AI)
          </h2>
          <p className="text-sm text-[#64748b]  mt-0.5">
            ວິເຄາະຄວາມຜິດປົກກະຕິ, ປະເມີນ KPI ພະນັກງານ ແລະ ການນຳໃຊ້ສຳປະທານ
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 bg-[#f5f3ff] text-[#7c3aed] text-xs px-3 py-1.5 rounded-full border border-[#ddd6fe] ">
          <ZapIcon className="w-3 h-3" /> AI Analysis Active
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "ຄວາມຜິດປົກກະຕິທັງໝົດ",
            value: ANOMALIES.length,
            icon: AlertTriangleIcon,
            color: "#ef4444",
            bg: "#fef2f2",
          },
          {
            label: "ລະດັບສູງ",
            value: highCount,
            icon: ShieldAlertIcon,
            color: "#ef4444",
            bg: "#fef2f2",
          },
          {
            label: "ລະດັບປານກາງ",
            value: medCount,
            icon: FlagIcon,
            color: "#f59e0b",
            bg: "#fffbeb",
          },
          {
            label: "ລະດັບຕ່ຳ",
            value: lowCount,
            icon: ActivityIcon,
            color: "#22c55e",
            bg: "#f0fdf4",
          },
        ].map((c) => (
          <div
            key={c.label}
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 flex items-start gap-3 "
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: c.bg }}
            >
              <c.icon className="w-5 h-5" style={{ color: c.color }} />
            </div>
            <div>
              <p className="text-2xl font-bold text-[#202020] ">
                {formatNumber(c.value)}
              </p>
              <p className="text-xs text-[#64748b]  mt-0.5">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 border-b border-[#f1f5f9]">
        {[
          { id: "anomaly", label: "ຄວາມຜິດປົກກະຕິ" },
          { id: "kpi", label: "KPI ພະນັກງານ" },
          { id: "concession", label: "ການນຳໃຊ້ສຳປະທານ" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveView(tab.id as any)}
            className={`px-4 py-2.5 text-sm  border-b-2 transition-colors ${
              activeView === tab.id
                ? "border-[#8b5cf6] text-[#7c3aed]"
                : "border-transparent text-[#64748b] hover:text-[#374151]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeView === "anomaly" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 ">
              <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                ແນວໂນ້ມຄວາມສ່ຽງລາຍເດືອນ
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={RISK_TREND}>
                  <defs>
                    <linearGradient id="highG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="high"
                    stroke="#ef4444"
                    fill="url(#highG)"
                    strokeWidth={2}
                    name="ສູງ"
                  />
                  <Line
                    type="monotone"
                    dataKey="medium"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    dot={false}
                    name="ປານກາງ"
                  />
                  <Line
                    type="monotone"
                    dataKey="low"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                    name="ຕ່ຳ"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 ">
              <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
                AI Risk Score
              </h3>
              <div className="space-y-3">
                {ANOMALIES.map((a) => (
                  <div key={a.id} className="flex items-center gap-3">
                    <span className="text-xs text-[#94a3b8]  w-4">
                      {ANOMALIES.indexOf(a) + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[#374151]  truncate max-w-[160px]">
                          {a.company}
                        </span>
                        <span
                          className={`text-xs font-bold  ${a.score >= 80 ? "text-red-600" : a.score >= 60 ? "text-orange-500" : "text-yellow-600"}`}
                        >
                          {a.score}
                        </span>
                      </div>
                      <div className="h-2 bg-[#f1f5f9] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${a.score}%`,
                            backgroundColor:
                              a.score >= 80
                                ? "#ef4444"
                                : a.score >= 60
                                  ? "#f59e0b"
                                  : "#eab308",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#f1f5f9]">
              <h3 className="font-semibold text-[#202020]  text-sm">
                ລາຍຊື່ຄວາມຜິດປົກກະຕິທີ່ AI ກວດພົບ
              </h3>
            </div>
            <div className="divide-y divide-[#f1f5f9]">
              {ANOMALIES.map((a) => {
                const cfg = severityConfig[a.severity];
                return (
                  <div
                    key={a.id}
                    className={`p-4 flex items-start gap-4 ${cfg.bg} border-l-4 ${a.severity === "high" ? "border-l-red-500" : a.severity === "medium" ? "border-l-orange-400" : "border-l-yellow-400"}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#202020] ">
                          {a.company}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs  ${cfg.color} font-medium`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}
                          />
                          {cfg.label}
                        </span>
                        <span className="text-xs text-[#94a3b8] ">
                          {a.mineral}
                        </span>
                      </div>
                      <p className="text-xs text-[#374151]  mt-1">{a.issue}</p>
                      <div className="flex items-center gap-4 mt-2 flex-wrap">
                        <span className="text-xs text-[#64748b] ">
                          ສົ່ງອອກ:{" "}
                          <span className="font-semibold text-[#374151]">
                            {a.export}
                          </span>
                        </span>
                        <span className="text-xs text-[#64748b] ">
                          ອາກອນ:{" "}
                          <span className="font-semibold text-[#374151]">
                            {formatNumber(a.tax)}
                          </span>
                        </span>
                        <span className="text-xs text-[#64748b] ">
                          ອັດຕາ:{" "}
                          <span
                            className={`font-bold ${a.severity === "high" ? "text-red-600" : "text-orange-500"}`}
                          >
                            {a.ratio}
                          </span>
                        </span>
                        <span className="text-xs text-[#94a3b8] ">
                          ກວດ: {a.detected}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className="text-2xl font-bold "
                        style={{ color: a.score >= 80 ? "#ef4444" : "#f59e0b" }}
                      >
                        {a.score}
                      </p>
                      <p className="text-[10px] text-[#94a3b8]">AI Score</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeView === "kpi" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 ">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              KPI Radar ພະນັກງານລັດ
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={KPI_DATA}>
                <PolarGrid stroke="#f1f5f9" />
                <PolarAngleAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={{ fontSize: 9, fill: "#94a3b8" }}
                />
                <Radar
                  name="ຕົວຈິງ"
                  dataKey="score"
                  stroke="#4f46e5"
                  fill="#4f46e5"
                  fillOpacity={0.3}
                />
                <Radar
                  name="ເປົ້າໝາຍ"
                  dataKey="target"
                  stroke="#22c55e"
                  fill="#22c55e"
                  fillOpacity={0.1}
                  strokeDasharray="5 5"
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 ">
            <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
              KPI ລາຍລະອຽດ
            </h3>
            <div className="space-y-4">
              {KPI_DATA.map((k) => (
                <div key={k.name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-[#374151] ">
                      {k.name.replace("\n", " ")}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#94a3b8]">
                        ເປົ້າ: {k.target}%
                      </span>
                      <span
                        className={`text-xs font-bold ${k.score >= k.target ? "text-green-600" : "text-orange-500"}`}
                      >
                        {k.score}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${k.score}%`,
                        backgroundColor:
                          k.score >= k.target ? "#22c55e" : "#f59e0b",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeView === "concession" && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 ">
          <h3 className="font-semibold text-[#202020]  mb-4 text-sm">
            ການນຳໃຊ້ພື້ນທີ່ສຳປະທານ (%)
          </h3>
          <div className="space-y-5">
            {CONCESSION_UTIL.map((c) => (
              <div key={c.name}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-[#374151] ">{c.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#94a3b8]">
                      ໃຊ້ {c.usage}% / {c.allowed}%
                    </span>
                    {c.usage >= 85 ? (
                      <AlertTriangleIcon className="w-3.5 h-3.5 text-red-500" />
                    ) : (
                      <CheckCircle2Icon className="w-3.5 h-3.5 text-green-500" />
                    )}
                  </div>
                </div>
                <div className="h-3 bg-[#f1f5f9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${c.usage}%`,
                      backgroundColor:
                        c.usage >= 85
                          ? "#ef4444"
                          : c.usage >= 70
                            ? "#f59e0b"
                            : "#22c55e",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
