import { useQuery } from "@tanstack/react-query";
import { AlertTriangleIcon, CheckCircle2Icon, Clock3Icon, ShieldCheckIcon } from "lucide-react";
import { Skeleton } from "@admin/components/ui/skeleton";
import { apiRequest } from "@admin/lib/queryClient";
import { useLanguage } from "@admin/lib/useLanguage";
import { localizeStatus } from "@admin/lib/statusLabels";

type CheckpointTimelineEvent = {
  action?: string | null;
  occurredAt?: string | null;
};

type CompanyCheckpointStatusData = {
  manifestId: string;
  checkpointId?: string | null;
  status?: string | null;
  attemptNo?: number | null;
  arrivedAt?: string | null;
  clearedAt?: string | null;
  exitedAt?: string | null;
  holdReason?: string | null;
  safeReason?: string | null;
  latestInspectionAt?: string | null;
  latestInspectionResult?: string | null;
  updatedAt?: string | null;
  nextInstruction?: string | null;
  canCompanyAct?: boolean;
  timeline?: CheckpointTimelineEvent[];
};

type ApiEnvelope<T> = {
  status?: "ok" | "error";
  data?: T;
};

const CHECKPOINT_STATUS_TONES: Record<string, string> = {
  held: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  export_cleared: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  export_exited: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  arrived: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  inspecting: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
  pending_checkpoint: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
};

const iconForStatus = (status: string) => {
  if (status === "held") return AlertTriangleIcon;
  if (status === "export_cleared" || status === "export_exited") return CheckCircle2Icon;
  if (status === "arrived" || status === "inspecting") return ShieldCheckIcon;
  return Clock3Icon;
};

function fmtDateTime(value: unknown): string {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleString("en-GB");
}

function safeText(value: unknown): string {
  const text = String(value ?? "").trim();
  return text ? text : "—";
}

async function fetchCompanyCheckpointStatus(
  manifestId: string,
): Promise<CompanyCheckpointStatusData | null> {
  const res = await apiRequest(
    "GET",
    `/api/checkpoint-clearances/company-status/${encodeURIComponent(manifestId)}`,
  );
  const payload = (await res.json().catch(() => null)) as
    | ApiEnvelope<CompanyCheckpointStatusData>
    | CompanyCheckpointStatusData
    | null;
  if (!payload) return null;
  if ("data" in payload) return payload.data ?? null;
  return payload as CompanyCheckpointStatusData;
}

export function CompanyCheckpointStatus({
  manifestId,
  compact = false,
}: {
  manifestId?: string | null;
  compact?: boolean;
}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const label = (lo: string, en: string) => (isLo ? lo : en);

  const statusQ = useQuery<CompanyCheckpointStatusData | null>({
    queryKey: ["/api/checkpoint-clearances/company-status", manifestId],
    enabled: Boolean(manifestId),
    queryFn: () => fetchCompanyCheckpointStatus(String(manifestId)),
    staleTime: 20_000,
  });

  if (!manifestId) {
    return compact ? (
      <span className="text-xs text-[#94a3b8]">—</span>
    ) : (
      <div className="rounded-md border border-[#e2e8f0] p-3 text-sm text-[#94a3b8] dark:border-[#334155]">
        {label("ບໍ່ພົບເລກໃບຂົນສົ່ງ", "Manifest number is missing")}
      </div>
    );
  }

  if (statusQ.isLoading) {
    return compact ? (
      <Skeleton className="h-5 w-28" />
    ) : (
      <div className="rounded-md border border-[#e2e8f0] p-3 dark:border-[#334155]">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-2 h-4 w-full" />
      </div>
    );
  }

  if (statusQ.isError || !statusQ.data) {
    return compact ? (
      <span className="text-xs text-[#94a3b8]">—</span>
    ) : (
      <div className="rounded-md border border-[#e2e8f0] p-3 text-sm text-[#94a3b8] dark:border-[#334155]">
        {label("ຍັງບໍ່ມີຂໍ້ມູນດ່ານກວດ", "Checkpoint status is not available yet")}
      </div>
    );
  }

  const data = statusQ.data;
  const status = String(data.status || "pending_checkpoint");
  const tone =
    CHECKPOINT_STATUS_TONES[status] ??
    "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
  const StatusIcon = iconForStatus(status);
  const canCompanyAct = data.canCompanyAct === true;
  const statusLabel = localizeStatus(status, isLo);

  if (compact) {
    return (
      <div className="flex min-w-[160px] flex-col gap-1">
        <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${tone}`}>
          <StatusIcon className="h-3.5 w-3.5" />
          {statusLabel}
        </span>
        <span className="line-clamp-2 text-xs text-[#94a3b8]">
          {safeText(data.nextInstruction)}
        </span>
      </div>
    );
  }

  return (
    <section className="rounded-md border border-[#e2e8f0] p-3 dark:border-[#334155]">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#94a3b8]">
            {label("ສະຖານະດ່ານກວດ", "Checkpoint status")}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs ${tone}`}>
              <StatusIcon className="h-3.5 w-3.5" />
              {statusLabel}
            </span>
            <span className="text-xs text-[#94a3b8]">
              {label("ຄັ້ງທີ", "Attempt")} {Number(data.attemptNo ?? 0)}
            </span>
          </div>
        </div>
        <span className="text-xs text-[#94a3b8]">
          {label("ອັບເດດ", "Updated")} {fmtDateTime(data.updatedAt)}
        </span>
      </div>

      <p className="text-sm text-[#475569] dark:text-[#cbd5e1]">
        {safeText(data.nextInstruction)}
      </p>

      {data.safeReason && (
        <div className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
          {safeText(data.safeReason)}
        </div>
      )}

      <div className="mt-3 grid gap-2 text-xs text-[#64748b] sm:grid-cols-2 dark:text-[#94a3b8]">
        <div>
          {label("ດ່ານ", "Checkpoint")}: {safeText(data.checkpointId)}
        </div>
        <div>
          {label("ເຂົ້າດ່ານ", "Arrived")}: {fmtDateTime(data.arrivedAt)}
        </div>
        <div>
          {label("ຜ່ານກວດ", "Cleared")}: {fmtDateTime(data.clearedAt)}
        </div>
        <div>
          {label("ອອກດ່ານ", "Exited")}: {fmtDateTime(data.exitedAt)}
        </div>
      </div>

      {data.timeline && data.timeline.length > 0 && (
        <div className="mt-3 border-t border-[#e2e8f0] pt-3 dark:border-[#334155]">
          <p className="mb-2 text-xs uppercase tracking-wide text-[#94a3b8]">
            {label("ໄທມ໌ລາຍ", "Timeline")}
          </p>
          <div className="space-y-1">
            {data.timeline.map((event, index) => (
              <div
                key={`${event.action ?? "event"}-${event.occurredAt ?? index}`}
                className="flex items-center justify-between gap-3 text-xs text-[#64748b] dark:text-[#94a3b8]"
              >
                <span>{localizeStatus(event.action ?? "event", isLo)}</span>
                <span>{fmtDateTime(event.occurredAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!canCompanyAct && (
        <p className="mt-3 text-xs text-[#94a3b8]">
          {label("ບໍລິສັດເບິ່ງໄດ້ຢ່າງດຽວ", "Company view is read-only")}
        </p>
      )}
    </section>
  );
}
