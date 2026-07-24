/**
 * OperationsReportPage — ລາຍງານສະຫຼຸບ / Operations Report
 *
 * Throughput summary for the operations unit (ໜ່ວຍງານປະຕິບັດງານ). Sits
 * under the Operations Hub sidebar group alongside My Tasks (/tasks) +
 * Approval Management (/approval-management). It answers the gov
 * officer's "did we do enough this period" question, drawing from the
 * SAME approval domains the inbox acts on (registration, company
 * verification, annual quota plan, sales plan, sales declaration).
 *
 * Data source: GET /api/ops-report?startDate&endDate (see
 * mts-api-v3/src/routes/ops-report.ts). All numbers are real:
 *   · Items Processed     — approve+reject decisions in the window
 *   · Approval Rate       — approved / processed
 *   · Avg Time to Decision— mean (decided − received) over approved items
 *                           (dirty negative-duration rows excluded server-side)
 *   · Pending Backlog     — items awaiting a decision right now
 * plus a 6-month throughput bar chart and a per-domain breakdown table.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  InboxIcon,
  ChevronRightIcon,
  TrendingUpIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { apiRequest } from "@/lib/queryClient";
import {
  DateRangeFilter,
  computePreset,
  dateRangeToQueryParams,
  type DateRange,
} from "@/components/DateRangeFilter";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

interface ByType {
  key: string;
  labelLo: string;
  labelEn: string;
  processed: number;
  approved: number;
  rejected: number;
  pending: number;
  avgDecisionHours: number | null;
}

interface OpsReport {
  window: { start: string; end: string };
  totals: {
    processed: number;
    approved: number;
    rejected: number;
    pending: number;
    avgDecisionHours: number | null;
    approvalRate: number | null;
  };
  byType: ByType[];
  throughputByMonth: { month: string; processed: number }[];
}

// Format a decision duration (hours) into a compact, human label.
function fmtDuration(h: number | null, lang: Lang): string {
  if (h == null) return "—";
  if (h < 1) return `${Math.round(h * 60)} ${t("ນາທີ", "min", lang)}`;
  if (h < 48) return `${h.toFixed(1)} ${t("ຊມ", "hr", lang)}`;
  return `${(h / 24).toFixed(1)} ${t("ມື້", "days", lang)}`;
}

// "2026-06" → "06/26" for compact axis labels.
function fmtMonth(ym: string): string {
  const [y, m] = ym.split("-");
  return `${m}/${y.slice(2)}`;
}

export default function OperationsReportPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";

  const [range, setRange] = useState<DateRange>(() =>
    computePreset("this_month"),
  );
  const params = useMemo(() => {
    // "All Time" → dateRangeToQueryParams() returns {}, which the backend
    // would read as "default to the current month". Send an explicit
    // early start so all-time genuinely spans all history (end defaults
    // to now server-side).
    if (range.preset === "all_time") return { startDate: "2000-01-01" };
    return dateRangeToQueryParams(range);
  }, [range]);

  const { data, isLoading, isError } = useQuery<OpsReport>({
    queryKey: ["/api/ops-report", params.startDate, params.endDate],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (params.startDate) qs.set("startDate", params.startDate);
      if (params.endDate) qs.set("endDate", params.endDate);
      const res = await apiRequest(
        "GET",
        `/api/ops-report${qs.toString() ? `?${qs}` : ""}`,
      );
      const json = await res.json();
      return json.data as OpsReport;
    },
    staleTime: 30_000,
  });

  const totals = data?.totals;
  const maxTrend = Math.max(
    1,
    ...(data?.throughputByMonth.map((m) => m.processed) ?? [0]),
  );

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/85 dark:bg-[#0f111a]/85">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>{t("ໜ້າຫຼັກ", "Home", lang)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span>{t("ໜ່ວຍງານປະຕິບັດງານ", "Operations Hub", lang)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t("ລາຍງານສະຫຼຸບ", "Operations Report", lang)}
          </span>
        </nav>
        <div className="flex items-center gap-3 min-w-0 flex-wrap">
          <span className="size-10 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b4b]/40 flex items-center justify-center shrink-0">
            <BarChart3Icon className="size-5 text-[#4f46e5]" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold text-[#1e293b] dark:text-white truncate">
              {t("ລາຍງານສະຫຼຸບ", "Operations Report", lang)}
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              {t(
                "ສະຫຼຸບປະສິດທິພາບການເຮັດວຽກຂອງໜ່ວຍງານ — ປະລິມານທີ່ປະຕິບັດແລ້ວ, ເວລາສະເລ່ຍ, ລາຍການລໍຖ້າ",
                "Throughput summary for the unit — items processed, mean decision time, pending backlog",
                lang,
              )}
            </p>
          </div>
          <DateRangeFilter
            value={range}
            onChange={setRange}
            lo={isLo}
            data-testid="ops-report-date-range"
          />
        </div>
      </div>

      <div className="px-6 py-5 w-full space-y-5">
        {isError && (
          <div className="px-4 py-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-sm text-[#b91c1c]">
            {t(
              "ໂຫລດລາຍງານບໍ່ສຳເລັດ — ກະລຸນາລອງໃໝ່",
              "Failed to load the report — please try again",
              lang,
            )}
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            lo="ປະຕິບັດແລ້ວ"
            en="Items Processed"
            value={isLoading ? "…" : (totals?.processed ?? 0)}
            sub={
              totals
                ? t(
                    `ອະນຸມັດ ${totals.approved} · ປະຕິເສດ ${totals.rejected}`,
                    `${totals.approved} approved · ${totals.rejected} rejected`,
                    lang,
                  )
                : undefined
            }
            color="#16a34a"
            bg="#dcfce7"
            Icon={CheckCircle2Icon}
            lang={lang}
          />
          <KpiCard
            lo="ອັດຕາການອະນຸມັດ"
            en="Approval Rate"
            value={
              isLoading
                ? "…"
                : totals?.approvalRate != null
                  ? `${Math.round(totals.approvalRate * 100)}%`
                  : "—"
            }
            sub={t(
              "ອະນຸມັດ ÷ ປະຕິບັດທັງໝົດ",
              "approved ÷ processed",
              lang,
            )}
            color="#7c3aed"
            bg="#f1ecfe"
            Icon={TrendingUpIcon}
            lang={lang}
          />
          <KpiCard
            lo="ເວລາສະເລ່ຍ"
            en="Avg Time to Decision"
            value={isLoading ? "…" : fmtDuration(totals?.avgDecisionHours ?? null, lang)}
            sub={t(
              "ນັບແຕ່ສົ່ງ ຫາ ອະນຸມັດ",
              "from submission to approval",
              lang,
            )}
            color="#2563eb"
            bg="#dbeafe"
            Icon={ClockIcon}
            lang={lang}
          />
          <KpiCard
            lo="ລໍຖ້າອະນຸມັດ"
            en="Pending Backlog"
            value={isLoading ? "…" : (totals?.pending ?? 0)}
            sub={t("ຍັງບໍ່ໄດ້ຕັດສິນ (ປັດຈຸບັນ)", "open right now", lang)}
            color="#d97706"
            bg="#fef3c7"
            Icon={InboxIcon}
            lang={lang}
          />
        </div>

        {/* Throughput bar chart */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3Icon className="size-4 text-[#4f46e5]" />
            <h3 className="font-bold text-[#202020] dark:text-white text-base">
              {t("ປະລິມານປະຕິບັດ ຕາມເດືອນ", "Throughput by month", lang)}
            </h3>
            <span className="text-xs text-[#94a3b8] ml-1">
              {t("(6 ເດືອນຫຼ້າສຸດ)", "(last 6 months)", lang)}
            </span>
          </div>
          {isLoading ? (
            <div className="py-16 text-center text-sm text-[#94a3b8]">
              {t("ກຳລັງໂຫລດ...", "Loading...", lang)}
            </div>
          ) : !data || data.throughputByMonth.every((m) => m.processed === 0) ? (
            <div className="py-16 text-center text-sm text-[#94a3b8]">
              {t(
                "ບໍ່ມີຂໍ້ມູນການປະຕິບັດໃນ 6 ເດືອນຫຼ້າສຸດ",
                "No throughput in the last 6 months",
                lang,
              )}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={data.throughputByMonth.map((m) => ({
                  month: fmtMonth(m.month),
                  processed: m.processed,
                }))}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, Math.ceil(maxTrend * 1.2)]}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#eef2ff" }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [
                    `${v}`,
                    t("ປະຕິບັດແລ້ວ", "Processed", lang),
                  ]}
                />
                <Bar
                  dataKey="processed"
                  fill="#4f46e5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Per-domain breakdown */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
            <InboxIcon className="size-4 text-[#4f46e5]" />
            <h3 className="font-bold text-[#202020] dark:text-white text-base">
              {t("ແຍກຕາມປະເພດການອະນຸມັດ", "Breakdown by approval type", lang)}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#0f1120] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                    {t("ປະເພດ", "Type", lang)}
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                    {t("ປະຕິບັດແລ້ວ", "Processed", lang)}
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#059669]">
                    {t("ອະນຸມັດ", "Approved", lang)}
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#dc2626]">
                    {t("ປະຕິເສດ", "Rejected", lang)}
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-[#d97706]">
                    {t("ລໍຖ້າ", "Pending", lang)}
                  </th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-[#374151] dark:text-[#cbd5e1]">
                    {t("ເວລາສະເລ່ຍ", "Avg time", lang)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#94a3b8]">
                      {t("ກຳລັງໂຫລດ...", "Loading...", lang)}
                    </td>
                  </tr>
                ) : (
                  (data?.byType ?? []).map((row) => (
                    <tr
                      key={row.key}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0 hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                    >
                      <td className="px-5 py-3 font-medium text-[#1e293b] dark:text-gray-200">
                        {isLo ? row.labelLo : row.labelEn}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#1e293b] dark:text-gray-200">
                        {row.processed}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#059669]">
                        {row.approved}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#dc2626]">
                        {row.rejected}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#d97706]">
                        {row.pending}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-[#64748b]">
                        {fmtDuration(row.avgDecisionHours, lang)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  lo,
  en,
  value,
  sub,
  color,
  bg,
  Icon,
  lang,
}: {
  lo: string;
  en: string;
  value: string | number;
  sub?: string;
  color: string;
  bg: string;
  Icon: (props: { className?: string; style?: any }) => any;
  lang: Lang;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 flex items-start gap-3">
      <div
        className="size-10 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: bg }}
      >
        <Icon className="size-5" style={{ color }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-tight truncate">
          {t(lo, en, lang)}
        </p>
        <p
          className="text-2xl font-bold leading-tight mt-1 font-mono"
          style={{ color }}
        >
          {value}
        </p>
        {sub && (
          <p className="text-[11px] text-[#94a3b8] mt-1 leading-tight truncate">
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}
