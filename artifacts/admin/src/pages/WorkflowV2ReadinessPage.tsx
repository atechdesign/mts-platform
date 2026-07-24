import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";
import { ShieldCheckIcon } from "lucide-react";

/** Shape returned by GET /api/workflow-v2-readiness (Phase 12.3). */
interface ReconCheck {
  key: string;
  flow: string;
  description: string;
  ok: boolean;
  violations: number;
  sample: unknown[];
  skipped?: boolean;
}
interface ReadinessReport {
  ready: boolean;
  checkedAt: string;
  summary: { total: number; passed: number; skipped: number; violated: number };
  violations: ReconCheck[];
  checks: ReconCheck[];
}

const T = {
  title: { lo: "ຄວາມພ້ອມ Workflow v2", en: "Workflow v2 Readiness" },
  subtitle: {
    lo: "ກວດຄວາມຖືກຕ້ອງຂ້າມ flow (shadow reconciliation) ກ່ອນເປີດໃຊ້ງານ",
    en: "Cross-flow integrity checks (shadow reconciliation) before rollout",
  },
  ready: { lo: "ພ້ອມ", en: "READY" },
  notReady: { lo: "ຍັງບໍ່ພ້ອມ", en: "NOT READY" },
  passed: { lo: "ຜ່ານ", en: "passed" },
  skipped: { lo: "ຂ້າມ", en: "skipped" },
  violated: { lo: "ລະເມີດ", en: "violated" },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  checkedAt: { lo: "ກວດເມື່ອ", en: "Checked at" },
  loading: { lo: "ກຳລັງກວດ...", en: "Running checks…" },
  error: { lo: "ໂຫຼດບໍ່ໄດ້ (ຕ້ອງສິດ super_admin)", en: "Failed to load (needs super_admin)" },
  ok: { lo: "ຜ່ານ", en: "OK" },
  fail: { lo: "ລະເມີດ", en: "FAIL" },
  skip: { lo: "ຂ້າມ", en: "SKIP" },
} as const;

export function WorkflowV2ReadinessPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (k: keyof typeof T) => (isLo ? T[k].lo : T[k].en);

  const { data, isLoading, isError, refetch, isFetching } = useQuery<ReadinessReport>({
    queryKey: ["/api/workflow-v2-readiness"],
    refetchOnWindowFocus: false,
  });

  const stateBadge = (c: ReconCheck) =>
    c.skipped ? (
      <Badge variant="secondary" data-testid={`state-${c.key}`}>{tr("skip")}</Badge>
    ) : c.ok ? (
      <Badge className="bg-emerald-600 hover:bg-emerald-600" data-testid={`state-${c.key}`}>{tr("ok")}</Badge>
    ) : (
      <Badge variant="destructive" data-testid={`state-${c.key}`}>{tr("fail")}</Badge>
    );

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-workflow-v2-readiness"
      titleTestId="readiness-title"
      icon={ShieldCheckIcon}
      title={tr("title")}
      subtitle={tr("subtitle")}
      toolbar={
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching} data-testid="readiness-refresh">
          {tr("refresh")}
        </Button>
      }
    >

      {isLoading && <Card className="p-6 text-muted-foreground">{tr("loading")}</Card>}
      {isError && <Card className="p-6 text-destructive" data-testid="readiness-error">{tr("error")}</Card>}

      {data && (
        <>
          <Card className="p-5 mb-5 flex flex-wrap items-center gap-4" data-testid="readiness-summary">
            {data.ready ? (
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-base px-4 py-1" data-testid="overall-ready">
                ✅ {tr("ready")}
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-base px-4 py-1" data-testid="overall-ready">
                ⚠️ {tr("notReady")}
              </Badge>
            )}
            <div className="text-sm text-muted-foreground flex gap-4">
              <span>{data.summary.passed} {tr("passed")}</span>
              <span>{data.summary.skipped} {tr("skipped")}</span>
              <span className={data.summary.violated > 0 ? "text-destructive font-medium" : ""}>
                {data.summary.violated} {tr("violated")}
              </span>
            </div>
            <div className="text-xs text-muted-foreground ml-auto">
              {tr("checkedAt")}: {new Date(data.checkedAt).toLocaleString()}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <tbody>
                {data.checks.map((c) => (
                  <tr key={c.key} className="border-b last:border-0" data-testid={`check-${c.key}`}>
                    <td className="px-4 py-3 w-24">
                      <Badge variant="outline" className="uppercase text-[10px]">{c.flow}</Badge>
                    </td>
                    <td className="px-2 py-3">
                      <div className="font-medium">{c.key}</div>
                      <div className="text-xs text-muted-foreground">{c.description}</div>
                      {!c.ok && !c.skipped && (
                        <div className="text-xs text-destructive mt-1">
                          {c.violations} violation(s){c.sample?.length ? " · e.g. " + JSON.stringify(c.sample[0]) : ""}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right w-20">{stateBadge(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </WorkflowAdminPageShell>
  );
}

export default WorkflowV2ReadinessPage;
