/**
 * CmsIntegrationPage — "ເຊື່ອມລະບົບ CMS (Bank Transfer / CMS)".
 * ─────────────────────────────────────────────────────────────────
 * Reconciles export-obligation amounts against amounts actually
 * exchanged through commercial banks (CMS reports). The UI surfaces
 * five KPIs at the top, two charts mid-page (bar = obligation vs
 * exchanged per company; pie = compliance status mix), and an
 * invoice table at the bottom showing match status per row.
 *
 * v1 uses inline mock rows so the page renders meaningfully without
 * the LIFMIS/CMS API hooks. Swap MOCK_INVOICES for a fetch when the
 * backend is ready — the rest of the UI is data-shape agnostic.
 */
import { useMemo, useState } from "react";
import {
  ArrowLeftRightIcon,
  ScanLineIcon,
  SparklesIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  XCircleIcon,
  TrendingUpIcon,
  Building2Icon,
  ShieldOffIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

/* ─── Types ───────────────────────────────────────────────────── */
type MatchStatus = "matched" | "partial" | "mismatch";

interface CmsInvoice {
  id: string;
  ministryId: string;
  company: string;
  mineral: string;
  obligationUsd: number;
  exchangedUsd: number;
  status: MatchStatus;
  invoiceDate: string;
}

/* ─── Mock data ──────────────────────────────────────────────── */
const MOCK_INVOICES: CmsInvoice[] = [
  {
    id: "INV-2026-0001",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ລາວ ພັດທະນາ ອຸດສາຫະກຳບໍ່ແຮ່ ຈຳກັດ",
    mineral: "ທອງ",
    obligationUsd: 4_250_000,
    exchangedUsd: 4_250_000,
    status: "matched",
    invoiceDate: "2026-04-12",
  },
  {
    id: "INV-2026-0002",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ສະໄຫມ ບໍ່ແຮ່ ຈຳກັດ",
    mineral: "ບໍ່ແຮ່ດຳ",
    obligationUsd: 1_980_000,
    exchangedUsd: 1_320_000,
    status: "partial",
    invoiceDate: "2026-04-14",
  },
  {
    id: "INV-2026-0003",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ຮຸ່ງເຮືອງ ການສຳປະທານ",
    mineral: "ດີບຸກ",
    obligationUsd: 720_000,
    exchangedUsd: 0,
    status: "mismatch",
    invoiceDate: "2026-04-15",
  },
  {
    id: "INV-2026-0004",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ມິດສຳພັນທະບໍ່ແຮ່",
    mineral: "ບາຣາຍ",
    obligationUsd: 540_000,
    exchangedUsd: 540_000,
    status: "matched",
    invoiceDate: "2026-04-18",
  },
  {
    id: "INV-2026-0005",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ໂຊກໄຊຈະເລີນ-ບູນ ຈຳກັດຜູ້ດຽວ",
    mineral: "ທອງ",
    obligationUsd: 2_100_000,
    exchangedUsd: 1_960_000,
    status: "partial",
    invoiceDate: "2026-04-20",
  },
  {
    id: "INV-2026-0006",
    ministryId: "min_finance",
    company: "ບໍລິສັດ ສະຫງ່ານຸພົງ ຄ້າຂາຍ",
    mineral: "ບາຣາຍ",
    obligationUsd: 380_000,
    exchangedUsd: 380_000,
    status: "matched",
    invoiceDate: "2026-04-22",
  },
];

const STATUS_META: Record<
  MatchStatus,
  { lo: string; en: string; cls: string; pieColor: string }
> = {
  matched: {
    lo: "ຕົງກັນ",
    en: "Matched",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    pieColor: "#10b981",
  },
  partial: {
    lo: "ບາງສ່ວນ",
    en: "Partial",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    pieColor: "#f59e0b",
  },
  mismatch: {
    lo: "ບໍ່ຕົງກັນ",
    en: "Non-compliant",
    cls: "bg-red-50 text-red-700 border-red-200",
    pieColor: "#ef4444",
  },
};

const fmtUsd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n);

function useLoggedInUser() {
  return useMemo(() => {
    try {
      const raw = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (raw)
        return JSON.parse(raw) as {
          name: string;
          role: string;
          email: string;
          ministryId?: string;
        };
    } catch {
      /* ignore */
    }
    return null;
  }, []);
}

/* ─── Page ───────────────────────────────────────────────────── */
export default function CmsIntegrationPage(): JSX.Element {
  const { toast } = useToast();
  const user = useLoggedInUser();
  const isSuperAdmin = user?.role === "Super Admin";

  // Workspace filter — show all rows for Super Admin; otherwise gate
  // by the user's ministryId. Mock rows are all under "min_finance"
  // so a non-finance user with no match falls through to empty.
  const visible = useMemo(() => {
    if (isSuperAdmin) return MOCK_INVOICES;
    if (!user?.ministryId) return MOCK_INVOICES;
    return MOCK_INVOICES.filter(
      (r) => !r.ministryId || r.ministryId === user.ministryId,
    );
  }, [isSuperAdmin, user?.ministryId]);

  const [filterStatus, setFilterStatus] = useState<"all" | MatchStatus>(
    "all",
  );

  const filtered = useMemo(
    () =>
      filterStatus === "all"
        ? visible
        : visible.filter((r) => r.status === filterStatus),
    [visible, filterStatus],
  );

  const totals = useMemo(() => {
    const obligation = visible.reduce((a, r) => a + r.obligationUsd, 0);
    const exchanged = visible.reduce((a, r) => a + r.exchangedUsd, 0);
    const mismatch = obligation - exchanged;
    const ratePct = obligation > 0 ? (exchanged / obligation) * 100 : 0;
    const blocked = visible.filter((r) => r.status === "mismatch").length;
    return { obligation, exchanged, mismatch, ratePct, blocked };
  }, [visible]);

  const compliancePie = useMemo(() => {
    const counts: Record<MatchStatus, number> = {
      matched: 0,
      partial: 0,
      mismatch: 0,
    };
    for (const r of visible) counts[r.status] += 1;
    return (Object.keys(counts) as MatchStatus[]).map((k) => ({
      name: STATUS_META[k].lo,
      value: counts[k],
      color: STATUS_META[k].pieColor,
    }));
  }, [visible]);

  // Per-company bar data — group by company, sum obligation +
  // exchanged. Truncate the company name so the X-axis stays readable.
  const companyBars = useMemo(() => {
    const map = new Map<
      string,
      { name: string; obligation: number; exchanged: number }
    >();
    for (const r of visible) {
      const short =
        r.company.length > 18 ? r.company.slice(0, 18) + "…" : r.company;
      const cur = map.get(short) ?? {
        name: short,
        obligation: 0,
        exchanged: 0,
      };
      cur.obligation += r.obligationUsd;
      cur.exchanged += r.exchangedUsd;
      map.set(short, cur);
    }
    return Array.from(map.values());
  }, [visible]);

  const pendingMismatches = useMemo(
    () => visible.filter((r) => r.status === "mismatch").length,
    [visible],
  );

  const fireAiCheck = () => {
    toast({
      variant: pendingMismatches > 0 ? "error" : "success",
      title:
        pendingMismatches > 0
          ? `AI ກວດເຫັນ ${formatNumber(pendingMismatches)} ລາຍການບໍ່ຕົງກັນ`
          : "AI ກວດແລ້ວ — ບໍ່ມີຄວາມຜິດປົກກະຕິ",
      description: "ການກວດສອບອັດຕະໂນມັດໂດຍ MTS AI",
    });
  };

  const fireOcrScan = () => {
    toast({
      variant: "info",
      title: "OCR ກຳລັງສະແກນເອກະສານ",
      description: "ຂັ້ນຕອນນີ້ຈະຖືກກວດສອບເມື່ອການເຊື່ອມຕໍ່ Backend ສຳເລັດ",
    });
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* ─── Header ─── */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-5">
        <div className="flex items-start gap-3">
          <div className="size-11 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
            <ArrowLeftRightIcon className="size-5 text-blue-600" />
          </div>
          <div>
            <h1 className="font-bold text-[20px] text-[#0f172a] dark:text-white">
              ເຊື່ອມລະບົບ CMS (Bank Transfer)
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 max-w-[640px]">
              ຄຽງຄູ່ມູນຄ່າສົ່ງອອກກັບການແລກປ່ຽນເງິນຕາຜ່ານທະນາຄານ —
              ກວດຫາລາຍການທີ່ຍອດບໍ່ຕົງກັນ ຫຼື ບໍລິສັດທີ່ຍັງບໍ່ທັນແລກປ່ຽນ.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={fireAiCheck}
            className="h-10 rounded-xl border-[#4f46e5]/40 text-[#4f46e5] gap-1.5"
          >
            <SparklesIcon className="size-4" />
            AI Checker
          </Button>
          <Button
            variant="outline"
            onClick={fireOcrScan}
            className="h-10 rounded-xl border-[#0891b2]/40 text-[#0891b2] gap-1.5"
          >
            <ScanLineIcon className="size-4" />
            OCR Scan
          </Button>
        </div>
      </div>

      {/* ─── KPI cards (Company Management style) ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <Kpi
          accentColor="#4f46e5"
          border="border-[#c7d2fe] dark:border-[#312e5f]"
          iconBg="bg-[#eef2ff]"
          iconColor="text-[#4f46e5]"
          icon={TrendingUpIcon}
          label="ມູນຄ່າສົ່ງອອກທັງໝົດ"
          value={fmtUsd(totals.obligation)}
          sub="USD"
        />
        <Kpi
          accentColor="#059669"
          border="border-[#bbf7d0]"
          iconBg="bg-[#f0fdf4]"
          iconColor="text-[#059669]"
          icon={CheckCircle2Icon}
          label="ເງິນທີ່ໄດ້ຮັບ"
          value={fmtUsd(totals.exchanged)}
          sub="USD"
        />
        <Kpi
          accentColor="#dc2626"
          border="border-[#fecaca]"
          iconBg="bg-[#fef2f2]"
          iconColor="text-[#dc2626]"
          icon={AlertTriangleIcon}
          label="ຍອດບໍ່ຕົງກັນ"
          value={fmtUsd(totals.mismatch)}
          sub="USD"
        />
        <Kpi
          accentColor="#0891b2"
          border="border-[#a5f3fc]"
          iconBg="bg-[#ecfeff]"
          iconColor="text-[#0891b2]"
          icon={ArrowLeftRightIcon}
          label="ອັດຕາແລກປ່ຽນແລ້ວ"
          value={`${totals.ratePct.toFixed(1)}%`}
          sub="ຂອງພັນທະ"
        />
        <Kpi
          accentColor="#d97706"
          border="border-[#fde68a]"
          iconBg="bg-[#fffbeb]"
          iconColor="text-[#d97706]"
          icon={ShieldOffIcon}
          label="ຖືກບລັອກສົ່ງອອກ"
          value={formatNumber(totals.blocked)}
          sub="ບໍລິສັດ"
        />
      </div>

      {/* ─── Charts ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mb-5">
        <div className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-1">
            ພັນທະ vs ແລກປ່ຽນແລ້ວ ຕໍ່ບໍລິສັດ
          </h2>
          <p className="text-[11px] text-[#94a3b8] mb-3">
            ໜ່ວຍ USD — ສະແດງ gap ລະຫວ່າງ obligation ແລະ exchange
          </p>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <BarChart
                data={companyBars}
                margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  tickFormatter={(v: number) =>
                    v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${v / 1_000}k`
                  }
                />
                <Tooltip
                  formatter={(v: number) => fmtUsd(Number(v))}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="obligation"
                  name="ພັນທະ"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="exchanged"
                  name="ແລກປ່ຽນແລ້ວ"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-1">
            ສະຖານະການແລກປ່ຽນ
          </h2>
          <p className="text-[11px] text-[#94a3b8] mb-3">
            Compliant / Partial / Non-compliant
          </p>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={compliancePie}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {compliancePie.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-1 mt-1">
            {compliancePie.map((p) => (
              <div
                key={p.name}
                className="flex items-center justify-between text-[11.5px]"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: p.color }}
                  />
                  <span className="text-[#475569]">{p.name}</span>
                </span>
                <span className="font-semibold tabular-nums text-[#1e293b] dark:text-white">
                  {formatNumber(p.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Invoice table ─── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-[#f1f5f9] flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
            Invoice ການສົ່ງອອກ
          </h2>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as "all" | MatchStatus)
            }
            className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs focus:outline-none focus:border-[#4f46e5]"
          >
            <option value="all">ສະຖານະທັງໝົດ</option>
            <option value="matched">ຕົງກັນ</option>
            <option value="partial">ບາງສ່ວນ</option>
            <option value="mismatch">ບໍ່ຕົງກັນ</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  Invoice
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  ບໍລິສັດ
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b] hidden md:table-cell">
                  ແຮ່ທາດ
                </th>
                <th className="text-right py-3 px-3 font-semibold text-[#64748b]">
                  ພັນທະ
                </th>
                <th className="text-right py-3 px-3 font-semibold text-[#64748b]">
                  ແລກປ່ຽນແລ້ວ
                </th>
                <th className="text-left py-3 px-3 font-semibold text-[#64748b]">
                  ສະຖານະ
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-[#94a3b8]"
                  >
                    ບໍ່ມີ Invoice ໃນຂອບເຂດທີ່ເລືອກ
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const meta = STATUS_META[r.status];
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <td className="py-3 px-3 font-mono text-[#4f46e5]">
                        {r.id}
                      </td>
                      <td className="py-3 px-3 text-[#1e293b] dark:text-white">
                        <div className="flex items-center gap-2">
                          <Building2Icon className="size-3.5 text-[#94a3b8]" />
                          <span className="truncate max-w-[280px]">
                            {r.company}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-[#475569]">
                        {r.mineral}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#1e293b] dark:text-white">
                        {fmtUsd(r.obligationUsd)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#475569]">
                        {fmtUsd(r.exchangedUsd)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.cls}`}
                        >
                          {r.status === "matched" && (
                            <CheckCircle2Icon className="size-3" />
                          )}
                          {r.status === "partial" && (
                            <AlertTriangleIcon className="size-3" />
                          )}
                          {r.status === "mismatch" && (
                            <XCircleIcon className="size-3" />
                          )}
                          {meta.lo}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * KPI card — Company Management visual contract:
 *   white surface, 2px coloured border, icon in a tinted square,
 *   small label, large bold value, tiny sub-label.
 */
function Kpi({
  accentColor,
  border,
  iconBg,
  iconColor,
  icon: Icon,
  label,
  value,
  sub,
}: {
  accentColor: string;
  border: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div
      className={`relative bg-white dark:bg-[#1a1d2e] rounded-2xl border-2 ${border} overflow-hidden`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className={`${iconBg} rounded-xl p-2`}>
            <Icon className={`size-5 ${iconColor}`} />
          </div>
        </div>
        <p className="text-xs text-[#64748b]">{label}</p>
        <p
          className="font-extrabold text-[22px] mt-0.5 leading-none tabular-nums"
          style={{ color: accentColor }}
        >
          {value}
        </p>
        {sub && (
          <p className="text-[10px] text-[#94a3b8] mt-1">{sub}</p>
        )}
      </div>
    </div>
  );
}
