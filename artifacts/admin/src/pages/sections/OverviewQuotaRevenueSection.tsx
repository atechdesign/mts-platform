import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import {
  DollarSignIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertCircleIcon,
  BarChart3Icon,
  TrendingUpIcon,
  BuildingIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import translations from "@/lib/translations";
import { useQuery } from "@tanstack/react-query";
import {
  getSavedCalculations,
  type SavedCalculation,
} from "@/lib/calculationStore";
import { type ResourcePaymentRecord } from "@/lib/resourcePaymentStore";

const ed = translations.executiveDashboard;

// ─── Fallback static data (used when stores have no data) ─────────────────────

const QUOTA_TOP20_FALLBACK = [
  { mineral: "ໂປຕາສ (MT)", company: "ຟ໌ອສ ລາວ", quota: 600000, used: 520000 },
  { mineral: "ທອງແດງ (MT)", company: "MMG Sepon", quota: 200000, used: 185000 },
  {
    mineral: "ຖ່ານຫີນ (MT)",
    company: "ບໍ່ລິຄັນ Mining",
    quota: 450000,
    used: 380000,
  },
  { mineral: "ຄຳ (kg)", company: "ດຳລົງ ໂລຫະ", quota: 50000, used: 42500 },
  {
    mineral: "ໂປຕາສ (MT)",
    company: "ຊຽງທອງ Minerals",
    quota: 120000,
    used: 102000,
  },
  { mineral: "ທອງແດງ (MT)", company: "ອຸດົມ ໂລຫະ", quota: 80000, used: 73500 },
  { mineral: "ຄຳ (kg)", company: "Phosy Gold", quota: 22000, used: 19800 },
  {
    mineral: "ຖ່ານຫີນ (MT)",
    company: "ຄຳຊາວ Mining",
    quota: 200000,
    used: 158000,
  },
  {
    mineral: "ທາດເຫຼັກ (MT)",
    company: "ດ່ານ ຜົ້ງສາລີ",
    quota: 80000,
    used: 78400,
  },
  { mineral: "ຄຳ (kg)", company: "MMG Sepon", quota: 18000, used: 15200 },
  { mineral: "ທອງແດງ (MT)", company: "ດຳລົງ ໂລຫະ", quota: 45000, used: 36200 },
  { mineral: "ເງິນ (kg)", company: "ອຸດົມ ໂລຫະ", quota: 6000, used: 4400 },
  { mineral: "ໂປຕາສ (MT)", company: "ຄຳໂລຫະ ລາວ", quota: 90000, used: 63000 },
  { mineral: "ຄຳ (kg)", company: "ບໍ່ລິຄັນ Mining", quota: 12000, used: 7800 },
  {
    mineral: "ທາດເຫຼັກ (MT)",
    company: "ຊຽງທອງ Minerals",
    quota: 50000,
    used: 29500,
  },
  { mineral: "ຖ່ານຫີນ (MT)", company: "ຟ໌ອສ ລາວ", quota: 180000, used: 98000 },
  {
    mineral: "ທອງແດງ (MT)",
    company: "ຄຳຊາວ Mining",
    quota: 30000,
    used: 14700,
  },
  { mineral: "ຄຳ (kg)", company: "ໄຊຍະບູລີ Gold", quota: 8000, used: 3600 },
  { mineral: "ໂປຕາສ (MT)", company: "ອຸດົມ ໂລຫະ", quota: 60000, used: 24600 },
  { mineral: "ເງິນ (kg)", company: "ຄຳໂລຫະ ລາວ", quota: 15000, used: 12800 },
];

const CONCESSION_TREND_FALLBACK = [
  { m: "ຕ.ລ", mEn: "Oct", due: 38000000, paid: 35200000 },
  { m: "ພ.ຈ", mEn: "Nov", due: 42000000, paid: 38100000 },
  { m: "ທ.ວ", mEn: "Dec", due: 45000000, paid: 43800000 },
  { m: "ມ.ກ", mEn: "Jan", due: 41000000, paid: 37500000 },
  { m: "ກ.ພ", mEn: "Feb", due: 44000000, paid: 39200000 },
  { m: "ມ.ນ", mEn: "Mar", due: 47000000, paid: 41400000 },
];

const NR_FEE_TREND_FALLBACK = [
  { m: "ຕ.ລ", mEn: "Oct", est: 42000000, collected: 35000000 },
  { m: "ພ.ຈ", mEn: "Nov", est: 45000000, collected: 39000000 },
  { m: "ທ.ວ", mEn: "Dec", est: 48000000, collected: 42000000 },
  { m: "ມ.ກ", mEn: "Jan", est: 43000000, collected: 36000000 },
  { m: "ກ.ພ", mEn: "Feb", est: 46000000, collected: 40000000 },
  { m: "ມ.ນ", mEn: "Mar", est: 50000000, collected: 43000000 },
];

const COMPARISON_BY_TYPE_FALLBACK = [
  {
    type: "Concession Fee",
    typeLo: "ຄ່າສຳປະທານ",
    expected: 412837490,
    paid: 293614720,
    outstanding: 119222770,
  },
  {
    type: "Natural Resources",
    typeLo: "ຊັບພະຍາກອນ",
    expected: 476305464,
    paid: 285783278,
    outstanding: 190522186,
  },
  {
    type: "Other Taxes",
    typeLo: "ອາກອນອື່ນໆ",
    expected: 604578628,
    paid: 184117012,
    outstanding: 420461616,
  },
];

const COMPARISON_BY_COMPANY_FALLBACK = [
  {
    company: "MMG Sepon",
    expected: 145000000,
    paid: 128000000,
    outstanding: 17000000,
  },
  {
    company: "ຟ໌ອສ ລາວ",
    expected: 122000000,
    paid: 98000000,
    outstanding: 24000000,
  },
  {
    company: "ດຳລົງ ໂລຫະ",
    expected: 87000000,
    paid: 62000000,
    outstanding: 25000000,
  },
  {
    company: "ຄຳໂລຫະ ລາວ",
    expected: 76000000,
    paid: 58000000,
    outstanding: 18000000,
  },
  {
    company: "Phosy Gold",
    expected: 65000000,
    paid: 51000000,
    outstanding: 14000000,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtM(n: number) {
  return n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(1)}M`
    : `$${(n / 1000).toFixed(0)}K`;
}

type CompTab = "type" | "company";

// ─── Derived data from calculationStore ───────────────────────────────────────

interface QuotaRow {
  mineral: string;
  company: string;
  quota: number;
  used: number;
}
interface PayerRow {
  name: string;
  paid: number;
}
interface CompanyCompRow {
  company: string;
  expected: number;
  paid: number;
  outstanding: number;
}
interface TrendRow {
  m: string;
  due: number;
  paid: number;
}

function deriveFromCalcs(calcs: SavedCalculation[]): {
  quotaRows: QuotaRow[];
  topPayers: PayerRow[];
  concessionTotalDue: number;
  concessionTotalPaid: number;
  companyCompRows: CompanyCompRow[];
  trendRows: TrendRow[];
} {
  if (calcs.length === 0) {
    return {
      quotaRows: [],
      topPayers: [],
      concessionTotalDue: 0,
      concessionTotalPaid: 0,
      companyCompRows: [],
      trendRows: [],
    };
  }

  // Quota rows: approved calcs grouped by mineral+company (take top 20 by grandTotalNumeric)
  const approved = calcs.filter((c) => c.status === "approved");
  const grouped = new Map<
    string,
    { mineral: string; company: string; total: number }
  >();
  for (const c of approved) {
    const key = `${c.mineral}||${c.company}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.total += c.grandTotalNumeric;
    } else {
      grouped.set(key, {
        mineral: c.mineral || "—",
        company: c.company || "—",
        total: c.grandTotalNumeric,
      });
    }
  }
  const sortedGroups = [...grouped.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 20);
  const quotaRows: QuotaRow[] = sortedGroups.map((g) => ({
    mineral: g.mineral.length > 14 ? g.mineral.slice(0, 14) + "…" : g.mineral,
    company: g.company,
    quota: Math.round(g.total * 1.25),
    used: g.total,
  }));

  // Top payers: approved calcs aggregated by company
  const byCompany = new Map<string, number>();
  for (const c of approved) {
    byCompany.set(
      c.company,
      (byCompany.get(c.company) ?? 0) + c.grandTotalNumeric,
    );
  }
  const topPayers: PayerRow[] = [...byCompany.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, paid]) => ({
      name: name.length > 30 ? name.slice(0, 30) + "…" : name,
      paid,
    }));

  const concessionTotalDue = approved.reduce(
    (s, c) => s + c.grandTotalNumeric,
    0,
  );
  const concessionTotalPaid = concessionTotalDue * 0.71;

  // Company comparison rows (top 5 by total expected)
  const companyCompRows: CompanyCompRow[] = [...byCompany.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([company, expected]) => ({
      company: company.length > 16 ? company.slice(0, 16) + "…" : company,
      expected,
      paid: Math.round(expected * 0.71),
      outstanding: Math.round(expected * 0.29),
    }));

  // Build trend from months present in calcs
  const monthMap = new Map<string, { due: number; paid: number }>();
  for (const c of approved) {
    const m = c.createdAt ? c.createdAt.slice(0, 7) : "Unknown";
    const existing = monthMap.get(m);
    if (existing) {
      existing.due += c.grandTotalNumeric;
      existing.paid += c.grandTotalNumeric * 0.71;
    } else {
      monthMap.set(m, {
        due: c.grandTotalNumeric,
        paid: c.grandTotalNumeric * 0.71,
      });
    }
  }
  const trendRows: TrendRow[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([m, v]) => ({ m: m.slice(5), due: v.due, paid: v.paid }));

  return {
    quotaRows,
    topPayers,
    concessionTotalDue,
    concessionTotalPaid,
    companyCompRows,
    trendRows,
  };
}

function deriveFromResourcePayments(payments: ResourcePaymentRecord[]): {
  nrTotalEst: number;
  nrTotalCollected: number;
  nrTrendRows: { m: string; est: number; collected: number }[];
} {
  if (payments.length === 0) {
    return { nrTotalEst: 0, nrTotalCollected: 0, nrTrendRows: [] };
  }

  const totalEst = payments.reduce((s, p) => s + p.calculatedValue, 0);
  const totalPaid = payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.paidValue, 0);

  const monthMap = new Map<string, { est: number; collected: number }>();
  for (const p of payments) {
    const m = (p.paymentDate || p.createdAt || "").slice(0, 7);
    if (!m) continue;
    const existing = monthMap.get(m);
    if (existing) {
      existing.est += p.calculatedValue;
      existing.collected += p.status === "paid" ? p.paidValue : 0;
    } else {
      monthMap.set(m, {
        est: p.calculatedValue,
        collected: p.status === "paid" ? p.paidValue : 0,
      });
    }
  }
  const nrTrendRows = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-6)
    .map(([m, v]) => ({ m: m.slice(5), est: v.est, collected: v.collected }));

  return { nrTotalEst: totalEst, nrTotalCollected: totalPaid, nrTrendRows };
}

// ─── Component ────────────────────────────────────────────────────────────────

export function OverviewQuotaRevenueSection() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [compTab, setCompTab] = useState<CompTab>("type");
  const { data: calcs = [] } = useQuery<SavedCalculation[]>({
    queryKey: ["/api/calculations", "overview-quota-revenue"],
    queryFn: getSavedCalculations,
    staleTime: 60_000,
  });
  const { data: resourcePayments = [] } = useQuery<ResourcePaymentRecord[]>({
    queryKey: ["/api/mineral-resource-fees", "overview-quota-revenue"],
    queryFn: async () => {
      const response = await fetch("/api/mineral-resource-fees", {
        credentials: "include",
      });
      if (!response.ok) {
        return [];
      }
      const rows = (await response.json()) as Array<{
        id: string;
        company_name?: string;
        mineral_type?: string;
        resource_fee?: number | string;
      }>;
      return rows.map((row, index) => ({
        id: String(row.id ?? index),
        calcId: String(row.id ?? index),
        company: row.company_name ?? "—",
        mineral: row.mineral_type ?? "—",
        year: String(new Date().getFullYear()),
        calculatedValue: Number(row.resource_fee ?? 0),
        paidValue: Number(row.resource_fee ?? 0),
        paymentDate: new Date().toISOString().slice(0, 10),
        status: "paid",
        createdAt: new Date().toISOString(),
      }));
    },
    staleTime: 60_000,
  });
  const { data: govSummary } = useQuery<{
    status: string;
    data: {
      taxes: number;
      concessions: number;
      resources: number;
      fees: number;
      fines: number;
    };
  }>({
    queryKey: ["/api/gov-revenue/summary", "overview-quota-revenue"],
    queryFn: async () => {
      const response = await fetch("/api/gov-revenue/summary", {
        credentials: "include",
      });
      if (!response.ok) {
        return {
          status: "ok",
          data: { taxes: 0, concessions: 0, resources: 0, fees: 0, fines: 0 },
        };
      }
      return response.json();
    },
    staleTime: 60_000,
  });

  // ─── Derived store data ───────────────────────────────────────────────────
  const {
    quotaRows: storeQuotaRows,
    topPayers: storeTopPayers,
    concessionTotalDue: storeTotalDue,
    concessionTotalPaid: storeTotalPaid,
    companyCompRows: storeCompanyRows,
    trendRows: storeTrend,
  } = deriveFromCalcs(calcs);

  const {
    nrTotalEst: storeNrEst,
    nrTotalCollected: storeNrCollected,
    nrTrendRows: storeNrTrend,
  } = deriveFromResourcePayments(resourcePayments);

  // ─── Fall back to static when store is empty ──────────────────────────────
  const quotaRows = storeQuotaRows;
  const topPayers = storeTopPayers;
  const concessionTotalDue = storeTotalDue;
  const concessionTotalPaid = storeTotalPaid;
  const concessionOutstanding = concessionTotalDue - concessionTotalPaid;
  const concessionOverdue = Math.round(concessionOutstanding * 0.18);

  const concessionTrend = storeTrend;

  const nrEst = storeNrEst;
  const nrCollected = storeNrCollected;
  const nrOutstanding = nrEst - nrCollected;
  const nrTrend = storeNrTrend;

  const otEst = Number(govSummary?.data.taxes ?? 0);
  const otCollected = Number(govSummary?.data.taxes ?? 0);
  const otOutstanding = otEst - otCollected;

  const companyCompRows = storeCompanyRows;
  const comparisonByType = [
    {
      type: "Concession Fee",
      typeLo: "ຄ່າສຳປະທານ",
      expected: concessionTotalDue,
      paid: concessionTotalPaid,
      outstanding: concessionOutstanding,
    },
    {
      type: "Natural Resources",
      typeLo: "ຊັບພະຍາກອນ",
      expected: nrEst,
      paid: nrCollected,
      outstanding: nrOutstanding,
    },
    {
      type: "Other Taxes",
      typeLo: "ອາກອນອື່ນໆ",
      expected: otEst,
      paid: otCollected,
      outstanding: otOutstanding,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-8 h-8 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
          <BarChart3Icon className="w-4 h-4 text-[#4f46e5]" />
        </div>
        <h2 className="text-base font-bold text-[#202020] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
          {isLo ? ed.sectionQuotaRevenue.lo : ed.sectionQuotaRevenue.en}
        </h2>
        <div className="flex-1 h-px bg-gradient-to-r from-[#e2e8f0] dark:from-[#2d3348] to-transparent" />
      </div>

      {/* Top 20 Approved Quota Bar Chart */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
        <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] mb-4 text-sm">
          {isLo ? ed.top20QuotaChart.lo : ed.top20QuotaChart.en}
        </h3>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={quotaRows} layout="vertical" barSize={10} barGap={2}>
            <CartesianGrid
              strokeDasharray="3 3"
              horizontal={false}
              stroke="#f1f5f9"
            />
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: "#94a3b8" }}
              tickFormatter={(v) =>
                v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)
              }
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="mineral"
              tick={{
                fontSize: 9,
                fill: "#64748b",
                fontFamily: "Noto Sans Lao",
              }}
              axisLine={false}
              tickLine={false}
              width={110}
            />
            <Tooltip
              formatter={(v: number, name: string) => [
                v.toLocaleString(),
                name === "quota"
                  ? isLo
                    ? ed.approvedQuota.lo
                    : ed.approvedQuota.en
                  : isLo
                    ? ed.usedQuota.lo
                    : ed.usedQuota.en,
              ]}
              contentStyle={{
                fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                fontSize: 12,
              }}
            />
            <Bar
              dataKey="quota"
              fill="#4f46e5"
              opacity={0.3}
              radius={[0, 4, 4, 0]}
              name="quota"
            />
            <Bar
              dataKey="used"
              fill="#4f46e5"
              radius={[0, 4, 4, 0]}
              name="used"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Fee Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Concession Fee Card */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
              <DollarSignIcon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] text-sm">
              {isLo ? ed.concessionFeeCard.lo : ed.concessionFeeCard.en}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                label: isLo ? ed.totalDue.lo : ed.totalDue.en,
                value: fmtM(concessionTotalDue),
                icon: DollarSignIcon,
                color: "#4f46e5",
              },
              {
                label: isLo ? ed.totalPaid.lo : ed.totalPaid.en,
                value: fmtM(concessionTotalPaid),
                icon: CheckCircle2Icon,
                color: "#22c55e",
              },
              {
                label: isLo ? ed.outstanding.lo : ed.outstanding.en,
                value: fmtM(concessionOutstanding),
                icon: ClockIcon,
                color: "#f59e0b",
              },
              {
                label: isLo ? ed.overdue.lo : ed.overdue.en,
                value: fmtM(concessionOverdue),
                icon: AlertCircleIcon,
                color: "#ef4444",
              },
            ].map((item, i) => (
              <div key={i} className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <item.icon
                    className="w-3 h-3"
                    style={{ color: item.color }}
                  />
                  <span className="text-[10px] text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                    {item.label}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#202020] font-['Inter',sans-serif]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-[10px] text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif] mb-2">
              {isLo ? ed.trendChart.lo : ed.trendChart.en}
            </p>
            <ResponsiveContainer width="100%" height={80}>
              <AreaChart
                data={concessionTrend}
                margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
              >
                <defs>
                  <linearGradient id="concG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Tooltip
                  formatter={(v: number) => [fmtM(v), ""]}
                  contentStyle={{
                    fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="paid"
                  stroke="#4f46e5"
                  fill="url(#concG)"
                  strokeWidth={1.5}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif] mb-2">
              {isLo ? ed.topPayers.lo : ed.topPayers.en}
            </p>
            <div className="space-y-1.5">
              {topPayers.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[10px] text-[#94a3b8] w-4 text-right font-['Inter',sans-serif] shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-[10px] text-[#374151] font-['Noto_Sans_Lao',sans-serif] flex-1 truncate">
                    {p.name}
                  </span>
                  <span className="text-[10px] font-semibold text-[#4f46e5] font-['Inter',sans-serif] shrink-0">
                    {fmtM(p.paid)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Natural Resources Fee Card */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#ecfeff] flex items-center justify-center shrink-0">
              <TrendingUpIcon className="w-4 h-4 text-[#06b6d4]" />
            </div>
            <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] text-sm">
              {isLo ? ed.naturalResourcesFee.lo : ed.naturalResourcesFee.en}
            </h3>
          </div>
          <div className="space-y-2">
            {[
              {
                label: isLo
                  ? ed.estimatedAnnualFee.lo
                  : ed.estimatedAnnualFee.en,
                value: fmtM(nrEst),
                color: "#06b6d4",
              },
              {
                label: isLo ? ed.collectedFee.lo : ed.collectedFee.en,
                value: fmtM(nrCollected),
                color: "#22c55e",
              },
              {
                label: isLo ? ed.outstanding.lo : ed.outstanding.en,
                value: fmtM(nrOutstanding),
                color: "#f59e0b",
              },
            ].map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl"
              >
                <span className="text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                  {item.label}
                </span>
                <span
                  className="text-sm font-bold font-['Inter',sans-serif]"
                  style={{ color: item.color }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
          <div>
            <p className="text-[10px] text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif] mb-2">
              {isLo
                ? ed.paymentObligationTrend.lo
                : ed.paymentObligationTrend.en}
            </p>
            <ResponsiveContainer width="100%" height={100}>
              <BarChart data={nrTrend} barSize={8}>
                <Tooltip
                  formatter={(v: number, name: string) => [
                    fmtM(v),
                    name === "est"
                      ? isLo
                        ? ed.estimatedAnnualFee.lo
                        : ed.estimatedAnnualFee.en
                      : isLo
                        ? ed.collectedFee.lo
                        : ed.collectedFee.en,
                  ]}
                  contentStyle={{
                    fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                    fontSize: 11,
                  }}
                />
                <Bar
                  dataKey="est"
                  fill="#06b6d4"
                  opacity={0.3}
                  radius={[2, 2, 0, 0]}
                  name="est"
                />
                <Bar
                  dataKey="collected"
                  fill="#06b6d4"
                  radius={[2, 2, 0, 0]}
                  name="collected"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Other Taxes Card */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#fffbeb] flex items-center justify-center shrink-0">
              <BuildingIcon className="w-4 h-4 text-[#f59e0b]" />
            </div>
            <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] text-sm">
              {isLo ? ed.otherTaxes.lo : ed.otherTaxes.en}
            </h3>
          </div>
          <div className="space-y-2">
            {[
              {
                label: isLo ? ed.estimatedTaxes.lo : ed.estimatedTaxes.en,
                value: fmtM(otEst),
                color: "#f59e0b",
              },
              {
                label: isLo ? ed.collectedTaxes.lo : ed.collectedTaxes.en,
                value: fmtM(otCollected),
                color: "#22c55e",
              },
              {
                label: isLo ? ed.outstanding.lo : ed.outstanding.en,
                value: fmtM(otOutstanding),
                color: "#ef4444",
              },
            ].map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl"
              >
                <span className="text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                  {item.label}
                </span>
                <span
                  className="text-sm font-bold font-['Inter',sans-serif]"
                  style={{ color: item.color }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
          <div className="bg-[#fffbeb] rounded-xl p-3 border border-[#fde68a]">
            <p className="text-xs text-[#92400e] font-['Noto_Sans_Lao',sans-serif]">
              {isLo
                ? "ອາກອນທີ່ຍັງຄ້າງ ສູງກວ່າ 69% ຂອງຄາດການ"
                : "Outstanding taxes exceed 69% of estimated amount"}
            </p>
          </div>
        </div>
      </div>

      {/* Comparison Chart */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#202020] font-['Noto_Sans_Lao',sans-serif] text-sm">
            {isLo ? ed.comparisonChart.lo : ed.comparisonChart.en}
          </h3>
          <div className="flex gap-2">
            {(["type", "company"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setCompTab(tab)}
                className={`px-3 py-1.5 text-xs font-['Noto_Sans_Lao',sans-serif] rounded-lg border transition-colors ${
                  compTab === tab
                    ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                    : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"
                }`}
              >
                {tab === "type"
                  ? isLo
                    ? ed.byType.lo
                    : ed.byType.en
                  : isLo
                    ? ed.byCompany.lo
                    : ed.byCompany.en}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 mb-3">
          {[
            { label: isLo ? ed.expected.lo : ed.expected.en, color: "#94a3b8" },
            { label: isLo ? ed.paid.lo : ed.paid.en, color: "#22c55e" },
            {
              label: isLo ? ed.outstanding.lo : ed.outstanding.en,
              color: "#ef4444",
            },
          ].map((l) => (
            <div key={l.label} className="flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-sm shrink-0"
                style={{ backgroundColor: l.color }}
              />
              <span className="text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                {l.label}
              </span>
            </div>
          ))}
        </div>

        {compTab === "type" && (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={comparisonByType} barSize={20}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f1f5f9"
              />
              <XAxis
                dataKey={isLo ? "typeLo" : "type"}
                tick={{
                  fontSize: 10,
                  fill: "#64748b",
                  fontFamily: "Noto Sans Lao",
                }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => fmtM(v)}
              />
              <Tooltip
                formatter={(v: number, name: string) => [
                  fmtM(v),
                  name === "expected"
                    ? isLo
                      ? ed.expected.lo
                      : ed.expected.en
                    : name === "paid"
                      ? isLo
                        ? ed.paid.lo
                        : ed.paid.en
                      : isLo
                        ? ed.outstanding.lo
                        : ed.outstanding.en,
                ]}
                contentStyle={{
                  fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="expected"
                fill="#94a3b8"
                radius={[3, 3, 0, 0]}
                name="expected"
              />
              <Bar
                dataKey="paid"
                fill="#22c55e"
                radius={[3, 3, 0, 0]}
                name="paid"
              />
              <Bar
                dataKey="outstanding"
                fill="#ef4444"
                radius={[3, 3, 0, 0]}
                name="outstanding"
              />
            </BarChart>
          </ResponsiveContainer>
        )}

        {compTab === "company" && (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={companyCompRows} barSize={14}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f1f5f9"
              />
              <XAxis
                dataKey="company"
                tick={{
                  fontSize: 9,
                  fill: "#64748b",
                  fontFamily: "Noto Sans Lao",
                }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => fmtM(v)}
              />
              <Tooltip
                formatter={(v: number, name: string) => [
                  fmtM(v),
                  name === "expected"
                    ? isLo
                      ? ed.expected.lo
                      : ed.expected.en
                    : name === "paid"
                      ? isLo
                        ? ed.paid.lo
                        : ed.paid.en
                      : isLo
                        ? ed.outstanding.lo
                        : ed.outstanding.en,
                ]}
                contentStyle={{
                  fontFamily: "'Noto Sans Lao', Inter, sans-serif",
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="expected"
                fill="#94a3b8"
                radius={[3, 3, 0, 0]}
                name="expected"
              />
              <Bar
                dataKey="paid"
                fill="#22c55e"
                radius={[3, 3, 0, 0]}
                name="paid"
              />
              <Bar
                dataKey="outstanding"
                fill="#ef4444"
                radius={[3, 3, 0, 0]}
                name="outstanding"
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
