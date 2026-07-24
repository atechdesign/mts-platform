import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";
import { WorkflowIcon } from "lucide-react";

/** GET /api/workflow-operations/outbox/summary → { status, data: { outbox } } */
interface OutboxSummaryResponse {
  status: string;
  data: { outbox: Record<string, number> };
}
/** GET /api/workflow-operations/flags → { status, data: { flags } } */
interface FlagRule {
  enabled?: boolean;
  companyAllowlist?: number[];
  projectAllowlist?: number[];
  allowedActions?: string[];
}
interface FlagsResponse {
  status: string;
  data: { flags: Record<string, FlagRule> };
}

const T = {
  title: { lo: "ການດຳເນີນງານ Workflow v2", en: "Workflow v2 Operations" },
  subtitle: {
    lo: "ຕິດຕາມ outbox (durable jobs) ແລະ ສະຖານະ feature flag — ສຳລັບ super_admin",
    en: "Durable-job outbox health + feature-flag state — super_admin ops console",
  },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  readiness: { lo: "ໜ້າຄວາມພ້ອມ →", en: "Readiness page →" },
  error: {
    lo: "ໂຫຼດບໍ່ໄດ້ (ຕ້ອງສິດ super_admin / WORKFLOW_AUTOMATION_RETRY)",
    en: "Failed to load (needs super_admin / WORKFLOW_AUTOMATION_RETRY)",
  },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading…" },
  outboxTitle: { lo: "ສະຖານະ Outbox", en: "Outbox status" },
  outboxEmpty: { lo: "ບໍ່ມີ job ໃນ outbox", en: "No jobs in the outbox" },
  total: { lo: "ລວມ", en: "Total" },
  flagsTitle: { lo: "Feature flags", en: "Feature flags" },
  flagsEmpty: {
    lo: "ບໍ່ມີ flag ເປີດ — ທັງໝົດປິດ (Phase 0)",
    en: "No flags configured — all OFF (Phase 0)",
  },
  on: { lo: "ເປີດ", en: "ON" },
  off: { lo: "ປິດ", en: "OFF" },
  recover: { lo: "ກູ້ lock ຄ້າງ", en: "Recover stale locks" },
  recovering: { lo: "ກຳລັງກູ້...", en: "Recovering…" },
  recovered: { lo: "ກູ້ສຳເລັດ", en: "Recovered" },
  recoverFail: { lo: "ກູ້ບໍ່ສຳເລັດ", en: "Recover failed" },
  jobs: { lo: "job", en: "job(s)" },
} as const;

/** Per-status colouring: red for the failure buckets, neutral otherwise. */
const STATUS_TONE: Record<string, string> = {
  dead_letter: "bg-red-600 hover:bg-red-600",
  failed: "bg-red-600 hover:bg-red-600",
  processing: "bg-amber-600 hover:bg-amber-600",
  pending: "bg-slate-600 hover:bg-slate-600",
  done: "bg-emerald-600 hover:bg-emerald-600",
  completed: "bg-emerald-600 hover:bg-emerald-600",
};

export function WorkflowV2OpsPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (k: keyof typeof T) => (isLo ? T[k].lo : T[k].en);
  const { toast } = useToast();
  const qc = useQueryClient();

  const outboxKey = ["/api/workflow-operations/outbox/summary"];
  const flagsKey = ["/api/workflow-operations/flags"];

  const outboxQ = useQuery<OutboxSummaryResponse>({
    queryKey: outboxKey,
    refetchOnWindowFocus: false,
  });
  const flagsQ = useQuery<FlagsResponse>({
    queryKey: flagsKey,
    refetchOnWindowFocus: false,
  });

  const recover = useMutation({
    mutationFn: async () => {
      const res = await apiRequest(
        "POST",
        "/api/workflow-operations/outbox/recover-stale-locks",
      );
      return (await res.json()) as { status: string; data: { recovered: number } };
    },
    onSuccess: (r) => {
      toast({
        title: `${tr("recovered")}: ${r.data?.recovered ?? 0} ${tr("jobs")}`,
      });
      qc.invalidateQueries({ queryKey: outboxKey });
    },
    onError: () => toast({ title: tr("recoverFail"), variant: "destructive" }),
  });

  const isLoading = outboxQ.isLoading || flagsQ.isLoading;
  const isError = outboxQ.isError || flagsQ.isError;
  const isFetching = outboxQ.isFetching || flagsQ.isFetching;

  const outbox = outboxQ.data?.data?.outbox ?? {};
  const outboxEntries = Object.entries(outbox);
  const total = outboxEntries.reduce((sum, [, n]) => sum + (n || 0), 0);
  const flags = flagsQ.data?.data?.flags ?? {};
  const flagEntries = Object.entries(flags);

  const refreshAll = () => {
    outboxQ.refetch();
    flagsQ.refetch();
  };

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-workflow-v2-ops"
      titleTestId="ops-title"
      icon={WorkflowIcon}
      title={tr("title")}
      subtitle={tr("subtitle")}
      toolbar={
        <>
          <a
            href="/workflow-v2-readiness"
            className="text-sm text-primary hover:underline whitespace-nowrap"
            data-testid="ops-readiness-link"
          >
            {tr("readiness")}
          </a>
          <Button variant="outline" onClick={refreshAll} disabled={isFetching} data-testid="ops-refresh">
            {tr("refresh")}
          </Button>
        </>
      }
    >

      {isLoading && <Card className="p-6 text-muted-foreground">{tr("loading")}</Card>}
      {isError && <Card className="p-6 text-destructive" data-testid="ops-error">{tr("error")}</Card>}

      {!isLoading && !isError && (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Outbox summary */}
          <Card className="p-5" data-testid="ops-outbox">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-medium">{tr("outboxTitle")}</h2>
              <Badge variant="outline" data-testid="ops-outbox-total">
                {tr("total")}: {total}
              </Badge>
            </div>
            {outboxEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tr("outboxEmpty")}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {outboxEntries.map(([status, n]) => (
                  <Badge
                    key={status}
                    className={STATUS_TONE[status] ?? "bg-slate-600 hover:bg-slate-600"}
                    data-testid={`ops-outbox-${status}`}
                  >
                    {status}: {n}
                  </Badge>
                ))}
              </div>
            )}
            <div className="mt-4">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => recover.mutate()}
                disabled={recover.isPending}
                data-testid="ops-recover"
              >
                {recover.isPending ? tr("recovering") : tr("recover")}
              </Button>
            </div>
          </Card>

          {/* Feature flags */}
          <Card className="p-5" data-testid="ops-flags">
            <h2 className="font-medium mb-3">{tr("flagsTitle")}</h2>
            {flagEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tr("flagsEmpty")}</p>
            ) : (
              <ul className="space-y-2">
                {flagEntries.map(([key, rule]) => (
                  <li key={key} className="flex items-center justify-between gap-2 text-sm" data-testid={`ops-flag-${key}`}>
                    <span className="font-mono text-xs">{key}</span>
                    {rule?.enabled ? (
                      <Badge className="bg-emerald-600 hover:bg-emerald-600">{tr("on")}</Badge>
                    ) : (
                      <Badge variant="secondary">{tr("off")}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </WorkflowAdminPageShell>
  );
}

export default WorkflowV2OpsPage;
