import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  ShieldAlertIcon,
  AlertTriangleIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import translations from "@/lib/translations";
import { formatNumber } from "@/lib/utils";


const ed = translations.executiveDashboard;

const TOP_VIOLATION_ISSUES = [
  {
    topicLo: "ຂາດການລາຍງານການຜະລິດ",
    topicEn: "Missing Production Report",
    count: 47,
    color: "#ef4444",
  },
  {
    topicLo: "ສົ່ງອອກເກີນໂຄຕ້າ",
    topicEn: "Exceeded Export Quota",
    count: 38,
    color: "#f97316",
  },
  {
    topicLo: "ນ້ຳໜັກ GPS ຕ່ຳກວ່າ Scale",
    topicEn: "GPS Weight Below Scale",
    count: 31,
    color: "#f59e0b",
  },
  {
    topicLo: "ລົດນອກເສັ້ນທາງ",
    topicEn: "Vehicle Off-Route",
    count: 28,
    color: "#eab308",
  },
  {
    topicLo: "ໃບອະນຸຍາດໝົດອາຍຸ",
    topicEn: "Expired License",
    count: 22,
    color: "#8b5cf6",
  },
  {
    topicLo: "ຂາດ IoT ສັນຍານ",
    topicEn: "IoT Signal Loss",
    count: 19,
    color: "#06b6d4",
  },
  {
    topicLo: "ຊຳລະຄ່າທຳນຽມຊ້າ",
    topicEn: "Late Fee Payment",
    count: 16,
    color: "#3b82f6",
  },
  {
    topicLo: "ໃບຂໍ export ຊ້ຳ",
    topicEn: "Duplicate Export Permit",
    count: 12,
    color: "#10b981",
  },
];

const TOP_PAID_PENALTIES = [
  {
    rank: 1,
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    categoryLo: "ສົ່ງອອກຜິດກົດໝາຍ",
    categoryEn: "Illegal Export",
    amount: 840000,
    date: "2026-02-15",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
  {
    rank: 2,
    company: "ບ/ສ ດາວ ລາວ ຈຳກັດ",
    categoryLo: "ລາຍງານຜິດ",
    categoryEn: "False Report",
    amount: 620000,
    date: "2026-01-28",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
  {
    rank: 3,
    company: "ບ/ສ ໂກລດ ສ ລາວ",
    categoryLo: "ຄ້າງຊຳລະ",
    categoryEn: "Overdue Payment",
    amount: 420000,
    date: "2026-03-01",
    statusLo: "ຊຳລະຈ່ຳ",
    statusEn: "Partial",
  },
  {
    rank: 4,
    company: "ບ/ສ ຊ່ວງຟ້າ ຈຳກັດ",
    categoryLo: "GPS ຜິດ",
    categoryEn: "GPS Manipulation",
    amount: 315000,
    date: "2026-02-20",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
  {
    rank: 5,
    company: "ບ/ສ ລາວ ໂກນ ຈຳກັດ",
    categoryLo: "ໃບອະນຸຍາດໝົດ",
    categoryEn: "Expired Permit",
    amount: 180000,
    date: "2026-01-10",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
  {
    rank: 6,
    company: "ບ/ສ ທອງໃຫຍ່ ຈຳກັດ",
    categoryLo: "ຂາດ IoT",
    categoryEn: "Missing IoT",
    amount: 95000,
    date: "2026-03-05",
    statusLo: "ຄ້າງ",
    statusEn: "Pending",
  },
  {
    rank: 7,
    company: "ບ/ສ ໂຮງຈັກ ລາວ",
    categoryLo: "ໃບ Export ຊ້ຳ",
    categoryEn: "Duplicate Permit",
    amount: 72000,
    date: "2026-02-08",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
  {
    rank: 8,
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີ",
    categoryLo: "ໂຄຕ້າເກີນ",
    categoryEn: "Quota Exceeded",
    amount: 58000,
    date: "2026-01-22",
    statusLo: "ຊຳລະແລ້ວ",
    statusEn: "Paid",
  },
];

type SortKey = "rank" | "amount" | "date";
type SortDir = "asc" | "desc";

function fmtUSD(n: number) {
  return n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(2)}M`
    : `$${n.toLocaleString()}`;
}

export function OverviewViolationPenaltySection() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sorted = [...TOP_PAID_PENALTIES].sort((a, b) => {
    let diff = 0;
    if (sortKey === "rank") diff = a.rank - b.rank;
    else if (sortKey === "amount") diff = a.amount - b.amount;
    else if (sortKey === "date") diff = a.date.localeCompare(b.date);
    return sortDir === "asc" ? diff : -diff;
  });

  const SortIcon = ({ k }: { k: SortKey }) => (
    <span className="inline-flex flex-col gap-0 ml-1 align-middle">
      <ChevronUpIcon
        className={`w-2.5 h-2.5 ${sortKey === k && sortDir === "asc" ? "text-[#4f46e5]" : "text-[#cbd5e1]"}`}
      />
      <ChevronDownIcon
        className={`w-2.5 h-2.5 ${sortKey === k && sortDir === "desc" ? "text-[#4f46e5]" : "text-[#cbd5e1]"}`}
      />
    </span>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-8 h-8 rounded-lg bg-[#fef2f2] flex items-center justify-center shrink-0">
          <ShieldAlertIcon className="w-4 h-4 text-[#ef4444]" />
        </div>
        <h2 className="text-base font-bold text-[#202020] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
          {isLo ? ed.sectionViolationPenalty.lo : ed.sectionViolationPenalty.en}
        </h2>
        <div className="flex-1 h-px bg-gradient-to-r from-[#e2e8f0] dark:from-[#2d3348] to-transparent" />
      </div>

      {/* Top Violation Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] mb-4 text-sm">
            {isLo ? ed.topViolationIssues.lo : ed.topViolationIssues.en}
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={TOP_VIOLATION_ISSUES}
              layout="vertical"
              barSize={14}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="#f1f5f9"
              />
              <XAxis
                type="number"
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: isLo ? ed.frequency.lo : ed.frequency.en,
                  position: "insideBottom",
                  offset: -2,
                  fontSize: 10,
                  fill: "#94a3b8",
                }}
              />
              <YAxis
                type="category"
                dataKey={isLo ? "topicLo" : "topicEn"}
                tick={{
                  fontSize: 9,
                  fill: "#64748b",
                  fontFamily: "Noto Sans Lao",
                }}
                axisLine={false}
                tickLine={false}
                width={130}
              />
              <Tooltip
                formatter={(v: number) => [
                  v,
                  isLo ? ed.frequency.lo : ed.frequency.en,
                ]}
                contentStyle={{
                  fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                  fontSize: 12,
                }}
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} name="count">
                {TOP_VIOLATION_ISSUES.map((item, i) => (
                  <Cell key={i} fill={item.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Ranked list */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] mb-4 text-sm">
            {isLo ? ed.violationRanking.lo : ed.violationRanking.en}
          </h3>
          <div className="space-y-2">
            {TOP_VIOLATION_ISSUES.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 font-['Inter',sans-serif]"
                  style={{
                    backgroundColor: item.color + "20",
                    color: item.color,
                  }}
                >
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-xs text-[#374151] font-['Noto_Sans_Lao',sans-serif] truncate max-w-[180px]">
                      {isLo ? item.topicLo : item.topicEn}
                    </span>
                    <span className="text-xs font-bold text-[#202020] font-['Inter',sans-serif] shrink-0 ml-2">
                      {formatNumber(item.count)}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(item.count / TOP_VIOLATION_ISSUES[0].count) * 100}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Paid Penalties Table */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#f1f5f9] flex items-center gap-2">
          <AlertTriangleIcon className="w-4 h-4 text-[#f59e0b]" />
          <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] text-sm">
            {isLo ? ed.topPaidPenalties.lo : ed.topPaidPenalties.en}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
                <th
                  className="text-left px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif] cursor-pointer select-none"
                  onClick={() => handleSort("rank")}
                >
                  {isLo ? ed.rank.lo : ed.rank.en}
                  <SortIcon k="rank" />
                </th>
                <th className="text-left px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]">
                  {isLo ? ed.exporter.lo : ed.exporter.en}
                </th>
                <th className="text-left px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]">
                  {isLo ? ed.category.lo : ed.category.en}
                </th>
                <th
                  className="text-right px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif] cursor-pointer select-none"
                  onClick={() => handleSort("amount")}
                >
                  {isLo ? ed.penaltyAmount.lo : ed.penaltyAmount.en}
                  <SortIcon k="amount" />
                </th>
                <th
                  className="text-left px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif] cursor-pointer select-none"
                  onClick={() => handleSort("date")}
                >
                  {isLo ? ed.penaltyDate.lo : ed.penaltyDate.en}
                  <SortIcon k="date" />
                </th>
                <th className="text-left px-5 py-3 text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]">
                  {isLo ? ed.status.lo : ed.status.en}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => {
                const isPaid = row.statusEn === "Paid";
                const isPartial = row.statusEn === "Partial";
                return (
                  <tr
                    key={row.rank}
                    className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                  >
                    <td className="px-5 py-3.5 text-[#94a3b8] font-['Inter',sans-serif]">
                      {row.rank}
                    </td>
                    <td className="px-5 py-3.5 font-['Noto_Sans_Lao',sans-serif] text-[#202020] font-medium">
                      {row.company}
                    </td>
                    <td className="px-5 py-3.5 font-['Noto_Sans_Lao',sans-serif] text-[#64748b]">
                      {isLo ? row.categoryLo : row.categoryEn}
                    </td>
                    <td className="px-5 py-3.5 text-right font-['Inter',sans-serif] font-bold text-[#ef4444]">
                      {fmtUSD(row.amount)}
                    </td>
                    <td className="px-5 py-3.5 font-['Inter',sans-serif] text-[#64748b]">
                      {row.date}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium font-['Noto_Sans_Lao',sans-serif] ${
                          isPaid
                            ? "bg-[#dcfce7] text-[#16a34a]"
                            : isPartial
                              ? "bg-[#fff7ed] text-[#ea580c]"
                              : "bg-[#fef2f2] text-[#dc2626]"
                        }`}
                      >
                        {isLo ? row.statusLo : row.statusEn}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
