/**
 * CustomsIntegrationPage — "ການເຊື່ອມຕໍ່ LaoFIDA / Customs & Revenue Integration".
 * ──────────────────────────────────────────────────────────────────────────
 * Live monitor for the two LaoFIDA gateway APIs that feed the customs +
 * gov-revenue pages:
 *   • SmartTax  (POST /smarttax)    → customs_declarations   (/customs)
 *   • CompanyInfo (POST /companyinfo) → gov_revenue_*         (5 revenue pages)
 *
 * Shows live connectivity (login + per-API ping with latency), the daily
 * sync/cron state (enable toggle + run-now), last-sync result, and current
 * row counts of the 6 page tables.
 *
 * Data: /api/laofida/page-sync/status (light, polled) + /health (live ping).
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  PlugZapIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  DatabaseIcon,
  ActivityIcon,
  PlayIcon,
  ShipIcon,
  CoinsIcon,
  LandmarkIcon,
  ReceiptIcon,
  GavelIcon,
  FileTextIcon,
  ServerCogIcon,
  TrendingUpIcon,
  HistoryIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CalendarIcon,
  DownloadIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";

/* ─── Types (mirror the backend) ──────────────────────────────────────── */
interface ApiHealth {
  ok: boolean;
  latencyMs: number;
  sample?: number;
  error?: string;
}
interface HealthResp {
  base: string;
  checkedAt: string;
  gateway: ApiHealth;
  companyinfo: ApiHealth;
  smarttax: ApiHealth;
}
interface StatusResp {
  running: boolean;
  autoEnabled: boolean;
  schedule: string;
  lastRunAt: string | null;
  lastResult: {
    customs?: { rowsWritten?: number; errors?: number };
    revenue?: Record<string, number>;
    error?: string;
    triggeredBy?: string;
  } | null;
  counts: Record<string, number>;
  recentRuns?: SyncRun[];
}
interface SyncRun {
  id: number;
  status: string;
  successCount: number;
  errorCount: number;
  triggeredBy: string | null;
  startedAt: string;
  finishedAt: string | null;
  errorDetails: string | null;
}
interface LatencyPoint {
  t: string;
  gateway: number;
  companyinfo: number;
  smarttax: number;
}

const CARD = "bg-white dark:bg-[#1a1d2d] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800/50";

function fmt(n: number | string | null | undefined) {
  const x = Number(String(n ?? 0).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString() : "0";
}
function timeAgo(iso: string | null, isEn: boolean) {
  if (!iso) return isEn ? "never" : "ຍັງບໍ່ໄດ້ແລ່ນ";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return isEn ? `${s}s ago` : `${s} ວິ ກ່ອນ`;
  if (s < 3600) return isEn ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 60)} ນາທີກ່ອນ`;
  if (s < 86400) return isEn ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 3600)} ຊມ ກ່ອນ`;
  return new Date(iso).toLocaleString();
}

/* ─── Connectivity card for one API ───────────────────────────────────── */
function ApiCard(props: {
  title: string;
  subtitle: string;
  path: string;
  feeds: string;
  health?: ApiHealth;
  loading: boolean;
  icon: React.ElementType;
}) {
  const { title, subtitle, path, feeds, health, loading, icon: Icon } = props;
  const ok = health?.ok;
  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl ${ok ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-gray-100 dark:bg-gray-800"}`}>
            <Icon className={`w-5 h-5 ${ok ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400"}`} />
          </div>
          <div>
            <div className="font-semibold text-gray-900 dark:text-gray-100">{title}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</div>
          </div>
        </div>
        {loading ? (
          <Badge variant="secondary" className="gap-1">
            <RefreshCwIcon className="w-3 h-3 animate-spin" /> …
          </Badge>
        ) : ok ? (
          <Badge className="gap-1 bg-emerald-500 hover:bg-emerald-500">
            <CheckCircle2Icon className="w-3 h-3" /> Connected
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1">
            <XCircleIcon className="w-3 h-3" /> Down
          </Badge>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-gray-400 text-xs">Latency</div>
          <div className="font-medium text-gray-800 dark:text-gray-200">
            {loading ? "…" : `${health?.latencyMs ?? "—"} ms`}
          </div>
        </div>
        <div>
          <div className="text-gray-400 text-xs">Sample rows</div>
          <div className="font-medium text-gray-800 dark:text-gray-200">
            {loading ? "…" : health?.sample ?? "—"}
          </div>
        </div>
      </div>
      <div className="mt-3 text-xs font-mono text-gray-500 dark:text-gray-400 break-all">
        POST {path}
      </div>
      <div className="mt-1 text-xs text-gray-400">→ {feeds}</div>
      {health?.error && (
        <div className="mt-2 text-xs text-red-500 break-all">{health.error}</div>
      )}
    </div>
  );
}

/* ─── Page ────────────────────────────────────────────────────────────── */
export function CustomsIntegrationPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const { toast } = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const todayISO = new Date().toISOString().slice(0, 10);
  const [backfillFrom, setBackfillFrom] = useState(
    () => new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10),
  );
  const [backfillTo, setBackfillTo] = useState(todayISO);

  const statusQ = useQuery<StatusResp>({
    queryKey: ["/api/laofida/page-sync/status"],
    refetchInterval: 20000,
  });
  const healthQ = useQuery<HealthResp>({
    queryKey: ["/api/laofida/page-sync/health"],
    refetchInterval: 60000, // live ping every 60s while the tab is focused
    staleTime: 30000,
    retry: false,
  });

  const s = statusQ.data;
  const h = healthQ.data;

  // accumulate latency samples for the chart (capped, in-session)
  const [latency, setLatency] = useState<LatencyPoint[]>([]);
  useEffect(() => {
    if (!h) return;
    setLatency((prev) =>
      [
        ...prev,
        {
          t: new Date(h.checkedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          gateway: h.gateway.ok ? h.gateway.latencyMs : 0,
          companyinfo: h.companyinfo.ok ? h.companyinfo.latencyMs : 0,
          smarttax: h.smarttax.ok ? h.smarttax.latencyMs : 0,
        },
      ].slice(-30),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [healthQ.dataUpdatedAt]);
  const base = h?.base ?? "https://api-laofida.mof.gov.la/laofidagw/api/v1";

  const refreshStatus = () => qc.invalidateQueries({ queryKey: ["/api/laofida/page-sync/status"] });

  const runNow = async () => {
    setBusy(true);
    try {
      await apiRequest("POST", "/api/laofida/page-sync/run");
      toast({ title: isEn ? "Sync started" : "ເລີ່ມ sync ແລ້ວ", description: isEn ? "Daily incremental running in background." : "ກຳລັງແລ່ນພື້ນຫຼັງ" });
      setTimeout(refreshStatus, 1500);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: String(e?.message || e) });
    } finally {
      setBusy(false);
    }
  };

  const runBackfill = async () => {
    if (!backfillFrom || !backfillTo) return;
    if (backfillFrom > backfillTo) {
      toast({
        variant: "destructive",
        title: "Error",
        description: isEn
          ? "From date must be on or before To date."
          : "ວັນທີເລີ່ມຕ້ອງຢູ່ກ່ອນ ຫຼື ເທົ່າກັບ ວັນທີສິ້ນສຸດ",
      });
      return;
    }
    setBusy(true);
    try {
      await apiRequest("POST", "/api/laofida/page-sync/backfill", {
        fromDate: backfillFrom,
        toDate: backfillTo,
      });
      toast({
        title: isEn ? "Backfill started" : "ເລີ່ມດຶງຂໍ້ມູນຍ້ອນຫຼັງ",
        description: isEn
          ? `Customs ${backfillFrom} → ${backfillTo} running in background.`
          : `ພາສີ ${backfillFrom} → ${backfillTo} ກຳລັງແລ່ນພື້ນຫຼັງ`,
      });
      setTimeout(refreshStatus, 1500);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: String(e?.message || e) });
    } finally {
      setBusy(false);
    }
  };

  const toggleAuto = async () => {
    if (!s) return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/laofida/page-sync/auto", { enabled: !s.autoEnabled });
      refreshStatus();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: String(e?.message || e) });
    } finally {
      setBusy(false);
    }
  };

  const COUNTS: { key: string; labelLo: string; labelEn: string; page: string; icon: React.ElementType; color: string; iconColor: string }[] = [
    { key: "customs_declarations", labelLo: "ພາສີ", labelEn: "Customs", page: "/customs", icon: ShipIcon, color: "bg-blue-50 dark:bg-blue-500/10", iconColor: "text-blue-600 dark:text-blue-400" },
    { key: "gov_revenue_taxes", labelLo: "ອາກອນ", labelEn: "Taxes", page: "/tax-collection", icon: ReceiptIcon, color: "bg-violet-50 dark:bg-violet-500/10", iconColor: "text-violet-600 dark:text-violet-400" },
    { key: "gov_revenue_resources", labelLo: "ຄ່າພາກຫຼວງ", labelEn: "Royalty", page: "/royalty-revenue", icon: CoinsIcon, color: "bg-amber-50 dark:bg-amber-500/10", iconColor: "text-amber-600 dark:text-amber-400" },
    { key: "gov_revenue_concession_fees", labelLo: "ຄ່າສຳປະທານ", labelEn: "Concession", page: "/concession-fee", icon: LandmarkIcon, color: "bg-teal-50 dark:bg-teal-500/10", iconColor: "text-teal-600 dark:text-teal-400" },
    { key: "gov_revenue_fees", labelLo: "ຄ່າທຳນຽມ", labelEn: "Fees", page: "/fees-services", icon: FileTextIcon, color: "bg-sky-50 dark:bg-sky-500/10", iconColor: "text-sky-600 dark:text-sky-400" },
    { key: "gov_revenue_fines", labelLo: "ຄ່າປັບໃໝ", labelEn: "Fines", page: "/fines-penalties", icon: GavelIcon, color: "bg-rose-50 dark:bg-rose-500/10", iconColor: "text-rose-600 dark:text-rose-400" },
  ];

  return (
    <div className="pt-[80px] px-4 pb-4 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10">
            <PlugZapIcon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
              {isEn ? "LaoFIDA Integration Monitor" : "ການເຊື່ອມຕໍ່ LaoFIDA"}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isEn
                ? "Live status of the two MOF gateway APIs feeding customs & revenue"
                : "ສະຖານະການເຊື່ອມຕໍ່ 2 API ຂອງ ກະຊວງການເງິນ ສຳລັບ ພາສີ ແລະ ລາຍຮັບ"}
            </p>
          </div>
        </div>
        <Button onClick={() => healthQ.refetch()} disabled={healthQ.isFetching} className="gap-2">
          <RefreshCwIcon className={`w-4 h-4 ${healthQ.isFetching ? "animate-spin" : ""}`} />
          {isEn ? "Test connection" : "ທົດສອບການເຊື່ອມຕໍ່"}
        </Button>
      </div>

      {/* Gateway + 2 API cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${CARD} p-5`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${h?.gateway.ok ? "bg-emerald-50 dark:bg-emerald-500/10" : "bg-gray-100 dark:bg-gray-800"}`}>
                <ServerCogIcon className={`w-5 h-5 ${h?.gateway.ok ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400"}`} />
              </div>
              <div>
                <div className="font-semibold text-gray-900 dark:text-gray-100">{isEn ? "Gateway (auth)" : "Gateway (ເຂົ້າສູ່ລະບົບ)"}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">POST /login</div>
              </div>
            </div>
            {healthQ.isFetching ? (
              <Badge variant="secondary" className="gap-1"><RefreshCwIcon className="w-3 h-3 animate-spin" />…</Badge>
            ) : h?.gateway.ok ? (
              <Badge className="gap-1 bg-emerald-500 hover:bg-emerald-500"><CheckCircle2Icon className="w-3 h-3" />OK</Badge>
            ) : (
              <Badge variant="destructive" className="gap-1"><XCircleIcon className="w-3 h-3" />Down</Badge>
            )}
          </div>
          <div className="mt-4 text-sm">
            <div className="text-gray-400 text-xs">Login latency</div>
            <div className="font-medium text-gray-800 dark:text-gray-200">{healthQ.isFetching ? "…" : `${h?.gateway.latencyMs ?? "—"} ms`}</div>
          </div>
          <div className="mt-3 text-xs font-mono text-gray-500 dark:text-gray-400 break-all">{base}</div>
          {h?.gateway.error && <div className="mt-2 text-xs text-red-500 break-all">{h.gateway.error}</div>}
        </div>

        <ApiCard
          title="SmartTax API"
          subtitle={isEn ? "Customs declarations (IM/EX)" : "ໃບແຈ້ງພາສີ (ນຳເຂົ້າ/ສົ່ງອອກ)"}
          path={`${base}/smarttax`}
          feeds="customs_declarations  ·  /customs"
          health={h?.smarttax}
          loading={healthQ.isFetching}
          icon={ShipIcon}
        />
        <ApiCard
          title="CompanyInfo API"
          subtitle={isEn ? "Tax filings → 5 revenue pages" : "ການແຈ້ງເສຍອາກອນ → 5 ໜ້າລາຍຮັບ"}
          path={`${base}/companyinfo`}
          feeds="gov_revenue_*  ·  routed by acc_cd"
          health={h?.companyinfo}
          loading={healthQ.isFetching}
          icon={CoinsIcon}
        />
      </div>

      {/* Sync / cron status */}
      <div className={`${CARD} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10">
              <ActivityIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">{isEn ? "Daily sync (cron)" : "Sync ປະຈຳວັນ (cron)"}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2">
                <ClockIcon className="w-3 h-3" /> {isEn ? "Every day" : "ທຸກວັນ"} {s?.schedule ?? "23:57"}
                {s?.running && <span className="text-amber-500">· {isEn ? "running…" : "ກຳລັງແລ່ນ…"}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={s?.autoEnabled ? "default" : "secondary"} className={s?.autoEnabled ? "bg-emerald-500 hover:bg-emerald-500" : ""}>
              {s?.autoEnabled ? (isEn ? "Enabled" : "ເປີດ") : (isEn ? "Disabled" : "ປິດ")}
            </Badge>
            <Button variant="outline" size="sm" onClick={toggleAuto} disabled={busy || !s}>
              {s?.autoEnabled ? (isEn ? "Disable" : "ປິດ") : (isEn ? "Enable" : "ເປີດ")}
            </Button>
            <Button size="sm" onClick={runNow} disabled={busy || s?.running} className="gap-1">
              <PlayIcon className="w-3.5 h-3.5" /> {isEn ? "Run now" : "ແລ່ນດຽວນີ້"}
            </Button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div>
            <div className="text-gray-400 text-xs">{isEn ? "Last run" : "ແລ່ນຄັ້ງລ່າສຸດ"}</div>
            <div className="font-medium text-gray-800 dark:text-gray-200">{timeAgo(s?.lastRunAt ?? null, isEn)}</div>
          </div>
          <div>
            <div className="text-gray-400 text-xs">{isEn ? "Last customs +rows" : "ພາສີເພີ່ມ"}</div>
            <div className="font-medium text-gray-800 dark:text-gray-200">{s?.lastResult?.customs?.rowsWritten != null ? fmt(s.lastResult.customs.rowsWritten) : "—"}</div>
          </div>
          <div>
            <div className="text-gray-400 text-xs">{isEn ? "Trigger" : "ກະຕຸ້ນໂດຍ"}</div>
            <div className="font-medium text-gray-800 dark:text-gray-200">{s?.lastResult?.triggeredBy ?? "—"}</div>
          </div>
          <div>
            <div className="text-gray-400 text-xs">{isEn ? "Last error" : "Error ລ່າສຸດ"}</div>
            <div className={`font-medium ${s?.lastResult?.error ? "text-red-500" : "text-emerald-500"}`}>{s?.lastResult?.error ? "yes" : isEn ? "none" : "ບໍ່ມີ"}</div>
          </div>
        </div>
      </div>

      {/* Backfill a customs date range (recover missed days) */}
      <div className={`${CARD} p-5`}>
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10">
            <DownloadIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <div className="font-semibold text-gray-900 dark:text-gray-100">
              {isEn ? "Backfill customs by date range" : "ດຶງຂໍ້ມູນພາສີຍ້ອນຫຼັງ (ຕາມຊ່ວງວັນທີ)"}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {isEn
                ? "Re-pull days a scheduled run missed (e.g. failed syncs). Idempotent — won't duplicate existing rows."
                : "ດຶງຄືນວັນທີ່ sync ບໍ່ສຳເລັດ (ເຊັ່ນ failed). ບໍ່ສ້າງຂໍ້ມູນຊ້ຳ — idempotent"}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">{isEn ? "From" : "ແຕ່ວັນທີ"}</label>
            <div className="relative">
              <CalendarIcon className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={backfillFrom}
                max={backfillTo || todayISO}
                onChange={(e) => setBackfillFrom(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">{isEn ? "To" : "ຫາວັນທີ"}</label>
            <div className="relative">
              <CalendarIcon className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={backfillTo}
                min={backfillFrom}
                max={todayISO}
                onChange={(e) => setBackfillTo(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
              />
            </div>
          </div>
          <Button onClick={runBackfill} disabled={busy || s?.running} className="gap-1.5">
            <DownloadIcon className="w-3.5 h-3.5" />
            {isEn ? "Backfill range" : "ດຶງຊ່ວງນີ້"}
          </Button>
          {s?.running && (
            <span className="text-xs text-amber-500 flex items-center gap-1">
              <RefreshCwIcon className="w-3 h-3 animate-spin" />
              {isEn ? "a sync is running…" : "ກຳລັງ sync ຢູ່…"}
            </span>
          )}
        </div>
        <div className="mt-3 text-xs text-gray-400">
          {isEn
            ? "Tip: the daily cron only pulls today, so a failed run leaves a gap that only a backfill fills. Max 92 days per run."
            : "ໝາຍເຫດ: cron ປະຈຳວັນດຶງແຕ່ມື້ນີ້ — ມື້ທີ່ສົ້ມເຫລວຈະເປັນຊ່ອງຫວ່າງ ຕ້ອງ backfill ເທົ່ານັ້ນ. ສູງສຸດ 92 ມື້ຕໍ່ຄັ້ງ"}
        </div>
      </div>

      {/* Data counts (6 page tables) */}
      <div>
        <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
          <DatabaseIcon className="w-4 h-4" /> {isEn ? "Synced rows per page" : "ຈຳນວນແຖວທີ່ sync ຕໍ່ໜ້າ"}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {COUNTS.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.key} className={`${CARD} p-4`}>
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <Icon className={`w-4 h-4 ${c.iconColor}`} />
                  </div>
                  <code className="text-[10px] text-gray-400">{c.page}</code>
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {statusQ.isLoading ? "…" : fmt(s?.counts?.[c.key])}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{isEn ? c.labelEn : c.labelLo}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Latency chart + recent runs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${CARD} p-5`}>
          <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
            <TrendingUpIcon className="w-4 h-4" /> {isEn ? "Ping latency (ms)" : "ຄວາມໄວ Ping (ms)"}
          </div>
          {latency.length === 0 ? (
            <div className="h-[200px] flex items-center justify-center text-sm text-gray-400">
              {isEn ? "Pinging… (auto every 60s)" : "ກຳລັງ ping… (ທຸກ 60 ວິ)"}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={latency} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-gray-200 dark:text-gray-800" />
                <XAxis dataKey="t" tick={{ fontSize: 10 }} stroke="currentColor" className="text-gray-400" />
                <YAxis tick={{ fontSize: 10 }} stroke="currentColor" className="text-gray-400" width={42} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="gateway" name="Gateway" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="smarttax" name="SmartTax" stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="companyinfo" name="CompanyInfo" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className={`${CARD} p-5`}>
          <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">
            <HistoryIcon className="w-4 h-4" /> {isEn ? "Recent sync runs" : "ປະຫວັດການ sync ລ່າສຸດ"}
          </div>
          {!s?.recentRuns?.length ? (
            <div className="h-[200px] flex items-center justify-center text-sm text-gray-400 text-center px-4">
              {isEn
                ? 'No runs yet — click "Run now" or wait for 23:57.'
                : 'ຍັງບໍ່ມີການ sync — ກົດ "ແລ່ນດຽວນີ້" ຫຼື ລໍຖ້າ 23:57'}
            </div>
          ) : (
            <div className="overflow-auto max-h-[220px]">
              <table className="w-full text-sm">
                <thead className="text-xs text-gray-400 sticky top-0 bg-white dark:bg-[#1a1d2d]">
                  <tr className="text-left">
                    <th className="py-1.5 pr-2 font-medium">{isEn ? "Time" : "ເວລາ"}</th>
                    <th className="py-1.5 pr-2 font-medium">{isEn ? "Status" : "ສະຖານະ"}</th>
                    <th className="py-1.5 pr-2 font-medium text-right">{isEn ? "Rows" : "ແຖວ"}</th>
                    <th className="py-1.5 pr-2 font-medium text-right">Err</th>
                    <th className="py-1.5 font-medium">{isEn ? "By" : "ໂດຍ"}</th>
                  </tr>
                </thead>
                <tbody>
                  {s.recentRuns.map((run) => {
                    const ok = run.status === "completed";
                    const fail = run.status === "failed";
                    return (
                      <tr key={run.id} className="border-t border-gray-100 dark:border-gray-800/50">
                        <td className="py-1.5 pr-2 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                          {new Date(run.startedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="py-1.5 pr-2">
                          <span className={`inline-flex items-center gap-1 text-xs ${fail ? "text-red-500" : ok ? "text-emerald-500" : "text-amber-500"}`}>
                            {fail ? <AlertCircleIcon className="w-3 h-3" /> : ok ? <CheckCircleIcon className="w-3 h-3" /> : <RefreshCwIcon className="w-3 h-3 animate-spin" />}
                            {run.status === "completed_with_errors" ? "warn" : run.status}
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-right tabular-nums text-gray-700 dark:text-gray-300">{fmt(run.successCount)}</td>
                        <td className={`py-1.5 pr-2 text-right tabular-nums ${run.errorCount ? "text-red-500" : "text-gray-400"}`}>{run.errorCount}</td>
                        <td className="py-1.5 text-gray-500 dark:text-gray-400">{run.triggeredBy ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-gray-400">
        {isEn
          ? "Source: LaoFIDA MOF gateway · daily incremental upsert · idempotent."
          : "ແຫຼ່ງ: LaoFIDA ກະຊວງການເງິນ · sync ປະຈຳວັນແບບເພີ່ມ · idempotent"}
      </p>
    </div>
  );
}

export default CustomsIntegrationPage;
