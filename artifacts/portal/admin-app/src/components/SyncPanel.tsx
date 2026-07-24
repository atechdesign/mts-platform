import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { formatNumber } from "@admin/lib/utils";
import { useToast } from "@admin/hooks/use-toast";
import {
  RefreshCwIcon,
  CheckCircle2Icon,
  XCircleIcon,
  AlertTriangleIcon,
  DatabaseIcon,
  ClockIcon,
  LoaderIcon,
} from "lucide-react";

const BASE = "/admin/".replace(/\/$/, "");

type SyncMode = "incremental" | "full";
type JobType = "tax-pay-info" | "smarttax" | "all";

interface SyncJob {
  id: number;
  job_type: string;
  status: string;
  total_tins: number;
  processed_tins: number;
  success_count: number;
  error_count: number;
  error_details: string | null;
  started_at: string;
  finished_at: string | null;
  triggered_by: string;
}

interface SyncStatus {
  is_running: boolean;
  current_job: SyncJob | null;
  history: SyncJob[];
}

async function fetchSyncStatus(): Promise<SyncStatus> {
  const res = await fetch(`${BASE}/api/sync`);
  if (!res.ok) throw new Error("Failed to fetch sync status");
  return res.json();
}

async function fetchJobById(id: number): Promise<SyncJob> {
  const res = await fetch(`${BASE}/api/sync/${id}`);
  if (!res.ok) throw new Error("Failed to fetch job");
  return res.json();
}

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, { label: string; className: string }> = {
    running: { label: "ກຳລັງດຳເນີນ", className: "bg-blue-100 text-blue-700" },
    completed: { label: "ສຳເລັດ", className: "bg-green-100 text-green-700" },
    completed_with_errors: {
      label: "ສຳເລັດ (ມີຂໍ້ຜິດພາດ)",
      className: "bg-amber-100 text-amber-700",
    },
    failed: { label: "ລົ້ມເຫລວ", className: "bg-red-100 text-red-700" },
  };
  const c = cfg[status] ?? {
    label: status,
    className: "bg-gray-100 text-gray-700",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${c.className}`}
    >
      {c.label}
    </span>
  );
}

function ProgressBar({
  processed,
  total,
}: {
  processed: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((processed / total) * 100) : 0;
  return (
    <div className="w-full">
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>
          {formatNumber(processed, { maxDecimals: 0 })} /{" "}
          {formatNumber(total, { maxDecimals: 0 })} TINs
        </span>
        <span>{pct}%</span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
        <div
          className="bg-indigo-500 h-2 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function formatDate(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("lo-LA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function jobTypeLabel(t: string) {
  if (t === "tax-pay-info") return "Tax Data";
  if (t === "smarttax") return "Customs Data";
  return t;
}

export function SyncPanel() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [mode, setMode] = useState<SyncMode>("incremental");
  const [pollingJobId, setPollingJobId] = useState<number | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["sync-status"],
    queryFn: fetchSyncStatus,
    refetchInterval: (query) => {
      return query.state.data?.is_running ? 3000 : false;
    },
  });

  const { data: polledJob } = useQuery({
    queryKey: ["sync-job", pollingJobId],
    queryFn: () => fetchJobById(pollingJobId!),
    enabled: pollingJobId !== null,
    refetchInterval: (query) => {
      const job = query.state.data;
      return job && job.status === "running" ? 3000 : false;
    },
  });

  useEffect(() => {
    if (data?.current_job) {
      setPollingJobId(data.current_job.id);
    } else if (data && !data.is_running) {
      setPollingJobId(null);
    }
  }, [data]);

  const activeJob = polledJob ?? data?.current_job;

  const triggerSync = useMutation({
    mutationFn: async (job_type: JobType) => {
      const res = await fetch(`${BASE}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_type, mode }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Sync failed to start");
      return d;
    },
    onSuccess: (d, job_type) => {
      toast({
        title: `ເລີ່ມ sync ${jobTypeLabel(job_type)} ແລ້ວ`,
        description: `Mode: ${mode === "incremental" ? "Incremental" : "Full Refresh"} — ດຳເນີນໃນ background`,
      });
      setTimeout(() => {
        qc.invalidateQueries({ queryKey: ["sync-status"] });
        refetch();
      }, 1500);
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  const isRunning = data?.is_running ?? false;

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DatabaseIcon className="w-5 h-5 text-indigo-500" />
          <div>
            <h2 className="font-bold text-[#1e293b] dark:text-white text-base ">
              LaoFida API Sync
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] ">
              ດຶງຂໍ້ມູນສົດຈາກ LaoFida Gateway API
            </p>
          </div>
        </div>
        {isRunning && (
          <div className="flex items-center gap-1.5 text-blue-600 text-sm ">
            <LoaderIcon className="w-4 h-4 animate-spin" />
            <span>ກຳລັງດຳເນີນ...</span>
          </div>
        )}
      </div>

      {/* Mode selector + sync buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-[#64748b] dark:text-[#94a3b8] font-medium ">
            Mode:
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as SyncMode)}
            disabled={isRunning}
            className="text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2 py-1.5
                       bg-white dark:bg-[#232640] text-[#1e293b] dark:text-white
                       focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
          >
            <option value="incremental">Incremental (ດຶງສະເພາະໃໝ່)</option>
            <option value="full">Full Refresh (ດຶງໃໝ່ທັງໝົດ)</option>
          </select>
        </div>

        <Button
          size="sm"
          variant="outline"
          disabled={isRunning || triggerSync.isPending}
          onClick={() => triggerSync.mutate("tax-pay-info")}
          className="text-xs "
        >
          <RefreshCwIcon className="w-3.5 h-3.5 mr-1.5" />
          Tax Data
        </Button>

        <Button
          size="sm"
          variant="outline"
          disabled={isRunning || triggerSync.isPending}
          onClick={() => triggerSync.mutate("smarttax")}
          className="text-xs "
        >
          <RefreshCwIcon className="w-3.5 h-3.5 mr-1.5" />
          Customs Data
        </Button>

        <Button
          size="sm"
          disabled={isRunning || triggerSync.isPending}
          onClick={() => triggerSync.mutate("all")}
          className="text-xs bg-indigo-500 hover:bg-indigo-600 text-white "
        >
          <RefreshCwIcon
            className={`w-3.5 h-3.5 mr-1.5 ${isRunning ? "animate-spin" : ""}`}
          />
          Sync All
        </Button>
      </div>

      {/* Active job progress */}
      {isRunning && activeJob && (
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-blue-700 dark:text-blue-300 ">
              {jobTypeLabel(activeJob.job_type)}
            </span>
            <StatusBadge status={activeJob.status} />
          </div>
          <ProgressBar
            processed={activeJob.processed_tins ?? 0}
            total={activeJob.total_tins ?? 0}
          />
          <div className="flex gap-4 text-xs text-[#64748b]">
            <span className="flex items-center gap-1">
              <CheckCircle2Icon className="w-3.5 h-3.5 text-green-500" />
              {formatNumber(activeJob.success_count ?? 0, { maxDecimals: 0 })}{" "}
              success
            </span>
            <span className="flex items-center gap-1">
              <XCircleIcon className="w-3.5 h-3.5 text-red-500" />
              {formatNumber(activeJob.error_count ?? 0, { maxDecimals: 0 })}{" "}
              errors
            </span>
            <span className="flex items-center gap-1">
              <ClockIcon className="w-3.5 h-3.5" />
              {formatDate(activeJob.started_at)}
            </span>
          </div>
        </div>
      )}

      {/* Sync History */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white ">
            Sync History (20 ລ່າສຸດ)
          </h3>
          <button
            onClick={() => refetch()}
            disabled={isLoading}
            className="text-xs text-indigo-500 hover:text-indigo-700 flex items-center gap-1"
          >
            <RefreshCwIcon
              className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`}
            />
            ໂຫລດໃໝ່
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-[#94a3b8] text-sm ">
            ກຳລັງໂຫລດ...
          </div>
        ) : !data?.history?.length ? (
          <div className="text-center py-8 text-[#94a3b8] text-sm ">
            ຍັງບໍ່ມີ sync history
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#232640] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold">
                    ID
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold">
                    Type
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold">
                    Status
                  </th>
                  <th className="text-right py-2.5 px-3 text-[#64748b] font-semibold">
                    TINs
                  </th>
                  <th className="text-right py-2.5 px-3 text-[#64748b] font-semibold">
                    Success
                  </th>
                  <th className="text-right py-2.5 px-3 text-[#64748b] font-semibold">
                    Errors
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold">
                    ເລີ່ມ
                  </th>
                  <th className="text-left py-2.5 px-3 text-[#64748b] font-semibold">
                    ສຳເລັດ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((log, i) => (
                  <tr
                    key={log.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#2d3348] ${
                      i % 2 === 0 ? "" : "bg-[#f8fafc] dark:bg-[#1e2235]"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-[#94a3b8]">#{log.id}</td>
                    <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-white">
                      {jobTypeLabel(log.job_type)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#475569]">
                      {formatNumber(log.processed_tins ?? 0, { maxDecimals: 0 })}
                      /{formatNumber(log.total_tins ?? 0, { maxDecimals: 0 })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-green-600 font-medium">
                      {formatNumber(log.success_count ?? 0, { maxDecimals: 0 })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-red-500 font-medium">
                      {formatNumber(log.error_count ?? 0, { maxDecimals: 0 })}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748b] whitespace-nowrap">
                      {formatDate(log.started_at)}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748b] whitespace-nowrap">
                      {formatDate(log.finished_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
