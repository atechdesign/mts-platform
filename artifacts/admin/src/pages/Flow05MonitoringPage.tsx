import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";

type WorkflowEmbedPageProps = { embedded?: boolean };
import {
  RefreshCwIcon,
  RadioTowerIcon,
  TruckIcon,
  ShieldAlertIcon,
  CheckCircle2Icon,
  XCircleIcon,
  BanIcon,
  ActivityIcon,
} from "lucide-react";

// ── API shapes (from GET /api/monitoring/{mine-area,in-transit,checkpoint,incidents}) ──
type Freshness = "live" | "stale" | "unavailable" | "not_configured";
interface SourceView {
  id: string;
  sourceType: string;
  checkpointId: string | null;
  deviceId: string | null;
  location: string | null;
  freshness: Freshness;
  ageMs: number | null;
  lastObservedAt: string | null;
}
interface IncidentRow {
  id: string;
  dedupe_key: string;
  rule_key: string;
  severity: "orange" | "red";
  company_id: number | null;
  manifest_id: string | null;
  status: "open" | "acknowledged";
  version: number;
  first_observed_at: string | null;
  last_observed_at: string | null;
}
interface PassageRow {
  id: string;
  manifest_id: string | null;
  checkpoint_id: string | null;
  plate: string | null;
  observed_weight_kg: string | number | null;
  correlation_status: string | null;
  observed_at: string | null;
}
interface DimensionProjection {
  status: Freshness;
  generatedAt: string;
  sources: SourceView[];
  openIncidents: IncidentRow[];
  recentPassages?: PassageRow[];
}

const EMPTY_MONITORING_INCIDENTS: IncidentRow[] = [];

const REFETCH_MS = 20_000;
type Dimension = "mine-area" | "in-transit" | "checkpoint";

// ApiError.body is the raw response TEXT — parse it to surface the backend's
// `message` (e.g. STALE_VERSION / INCIDENT_TERMINAL) instead of dumping raw JSON.
function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    try {
      const b = JSON.parse(e.body) as { message?: string; error?: string };
      if (b?.message) return String(b.message);
      if (b?.error) return String(b.error);
    } catch {
      /* body wasn't JSON */
    }
    return e.message;
  }
  return (e as Error)?.message ?? "Error";
}

function relTime(iso: string | null, language: string): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "—";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return language === "lo" ? `${s} ວິ` : `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return language === "lo" ? `${m} ນທ` : `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return language === "lo" ? `${h} ຊມ` : `${h}h`;
  return language === "lo" ? `${Math.round(h / 24)} ວັນ` : `${Math.round(h / 24)}d`;
}

export function Flow05MonitoringPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const tr = (lo: string, en: string) => (language === "lo" ? lo : en);
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Dimension>("mine-area");

  const mineArea = useQuery<DimensionProjection>({ queryKey: ["/api/monitoring/mine-area"], refetchInterval: REFETCH_MS });
  const inTransit = useQuery<DimensionProjection>({ queryKey: ["/api/monitoring/in-transit"], refetchInterval: REFETCH_MS });
  const checkpoint = useQuery<DimensionProjection>({ queryKey: ["/api/monitoring/checkpoint"], refetchInterval: REFETCH_MS });
  const incidentsQ = useQuery<{ incidents: IncidentRow[] }>({ queryKey: ["/api/monitoring/incidents"], refetchInterval: REFETCH_MS });

  const dims: Record<Dimension, ReturnType<typeof useQuery<DimensionProjection>>> = {
    "mine-area": mineArea,
    "in-transit": inTransit,
    checkpoint,
  };
  const active = dims[tab];

  const FRESH_META: Record<Freshness, { cls: string; lo: string; en: string }> = {
    live: { cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30", lo: "ສົດ", en: "Live" },
    stale: { cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30", lo: "ຊັກຊ້າ", en: "Stale" },
    unavailable: { cls: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30", lo: "ບໍ່ມີ", en: "Unavailable" },
    not_configured: { cls: "bg-muted text-muted-foreground border-border", lo: "ຍັງບໍ່ຕັ້ງ", en: "Not configured" },
  };
  const FreshBadge = ({ f }: { f: Freshness }) => (
    <Badge variant="outline" className={`${FRESH_META[f].cls} font-medium`}>{tr(FRESH_META[f].lo, FRESH_META[f].en)}</Badge>
  );

  const invalidateAll = () => {
    ["/api/monitoring/mine-area", "/api/monitoring/in-transit", "/api/monitoring/checkpoint", "/api/monitoring/incidents"].forEach(
      (k) => qc.invalidateQueries({ queryKey: [k] }),
    );
  };

  const action = useMutation({
    mutationFn: async (v: { id: string; expectedVersion: number; act: "acknowledge" | "resolve" | "dismiss" }) => {
      const res = await apiRequest("POST", `/api/monitoring/incidents/${v.id}/${v.act}`, { expectedVersion: v.expectedVersion });
      return { body: await res.json().catch(() => null), act: v.act };
    },
    onSuccess: ({ act }) => {
      toast({
        variant: act === "resolve" ? "success" : act === "dismiss" ? "default" : "default",
        title: act === "acknowledge" ? tr("ຮັບຮູ້ແລ້ວ", "Acknowledged") : act === "resolve" ? tr("ແກ້ໄຂແລ້ວ", "Resolved") : tr("ຍົກເລີກແລ້ວ", "Dismissed"),
      });
      invalidateAll();
    },
    onError: (e) => {
      // A 409 (STALE_VERSION / INCIDENT_TERMINAL) means someone else moved it —
      // re-sync so the buttons reflect the true current state instead of looping.
      toast({ variant: "destructive", title: tr("ດຳເນີນການບໍ່ສຳເລັດ", "Action failed"), description: errMsg(e) });
      invalidateAll();
    },
  });

  const incidents = incidentsQ.data?.incidents ?? EMPTY_MONITORING_INCIDENTS;
  const redCount = useMemo(() => incidents.filter((i) => i.severity === "red").length, [incidents]);
  const orangeCount = incidents.length - redCount;

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-workflow-monitoring"
      icon={ActivityIcon}
      title={tr("ການຕິດຕາມ Workflow (Flow 05)", "Workflow Monitoring (Flow 05)")}
      subtitle={tr(
        "ຄວາມສົດຂອງແຫຼ່ງຂໍ້ມູນ 3 ມິຕິ + ເຫດເຕືອນ (ສີສົ້ມ/ແດງ) — ອັບເດດອັດຕະໂນມັດທຸກ 20 ວິນາທີ",
        "Freshness across 3 dimensions + orange/red alerts — auto-refreshes every 20s",
      )}
      toolbar={
        <Button variant="outline" size="sm" onClick={() => invalidateAll()} disabled={active.isFetching || incidentsQ.isFetching}>
          <RefreshCwIcon className={`h-4 w-4 mr-1.5 ${active.isFetching || incidentsQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ໂຫຼດຄືນ", "Refresh")}
        </Button>
      }
    >

      {/* Dimension status strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {([
          { key: "mine-area" as Dimension, icon: RadioTowerIcon, lo: "ບໍລິເວນບໍ່", en: "Mine Area" },
          { key: "in-transit" as Dimension, icon: TruckIcon, lo: "ລະຫວ່າງທາງ", en: "In-Transit" },
          { key: "checkpoint" as Dimension, icon: ShieldAlertIcon, lo: "ໜ້າດ່ານ", en: "Checkpoint" },
        ]).map(({ key, icon: Icon, lo, en }) => {
          const q = dims[key];
          const st = q.data?.status;
          return (
            <Card
              key={key}
              className={`p-4 cursor-pointer transition hover:border-primary/50 ${tab === key ? "border-primary ring-1 ring-primary/30" : ""}`}
              onClick={() => setTab(key)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {tr(lo, en)}
                </div>
                {q.isLoading ? <Skeleton className="h-5 w-16" /> : st ? <FreshBadge f={st} /> : <span className="text-xs text-muted-foreground">—</span>}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {q.data ? tr(`${q.data.sources.length} ແຫຼ່ງຂໍ້ມູນ`, `${q.data.sources.length} sources`) : ""}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Dimension detail */}
      <Card className="p-0 overflow-hidden">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Dimension)}>
          <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-2">
            <TabsTrigger value="mine-area">{tr("ບໍລິເວນບໍ່", "Mine Area")}</TabsTrigger>
            <TabsTrigger value="in-transit">{tr("ລະຫວ່າງທາງ", "In-Transit")}</TabsTrigger>
            <TabsTrigger value="checkpoint">{tr("ໜ້າດ່ານ", "Checkpoint")}</TabsTrigger>
          </TabsList>
          {(["mine-area", "in-transit", "checkpoint"] as Dimension[]).map((d) => (
            <TabsContent key={d} value={d} className="p-4 m-0 space-y-5">
              {dims[d].isLoading ? (
                <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : dims[d].isError ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {tr("ໂຫຼດຂໍ້ມູນບໍ່ໄດ້ (ກວດ permission ‘monitoring.read.own’ ຫຼື flag ‘monitoring_v2_read_enabled’)", "Failed to load (check the 'monitoring.read.own' permission or the 'monitoring_v2_read_enabled' flag).")}
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  {/* Source health */}
                  <div>
                    <div className="text-sm font-semibold mb-2">{tr("ສຸຂະພາບແຫຼ່ງຂໍ້ມູນ", "Source health")}</div>
                    <div className="overflow-x-auto rounded-md border">
                      <table className="w-full text-sm" data-summary-ignore="true">
                        <thead className="bg-muted/50 text-muted-foreground">
                          <tr className="[&>th]:text-left [&>th]:font-medium [&>th]:px-3 [&>th]:py-2">
                            <th>{tr("ປະເພດ", "Type")}</th>
                            <th>{tr("ອຸປະກອນ", "Device")}</th>
                            <th>{tr("ສະຖານທີ່", "Location")}</th>
                            <th>{tr("ຄວາມສົດ", "Freshness")}</th>
                            <th>{tr("ອາຍຸ", "Age")}</th>
                          </tr>
                        </thead>
                        <tbody className="[&>tr]:border-t [&>tr>td]:px-3 [&>tr>td]:py-2">
                          {(dims[d].data?.sources ?? []).map((s) => (
                            <tr key={s.id}>
                              <td className="font-mono text-xs uppercase">{s.sourceType}</td>
                              <td className="text-muted-foreground">{s.deviceId ?? "—"}</td>
                              <td>{s.location ?? "—"}</td>
                              <td><FreshBadge f={s.freshness} /></td>
                              <td className="text-muted-foreground">{s.lastObservedAt ? relTime(s.lastObservedAt, language) : "—"}</td>
                            </tr>
                          ))}
                          {(dims[d].data?.sources ?? []).length === 0 && (
                            <tr><td colSpan={5} className="text-center text-muted-foreground py-6">{tr("ບໍ່ມີແຫຼ່ງຂໍ້ມູນ", "No sources configured")}</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Recent passages (checkpoint only) */}
                  {d === "checkpoint" && (
                    <div>
                      <div className="text-sm font-semibold mb-2">{tr("ການຜ່ານໜ້າດ່ານຫຼ້າສຸດ", "Recent passages")}</div>
                      <div className="overflow-x-auto rounded-md border">
                        <table className="w-full text-sm" data-summary-ignore="true">
                          <thead className="bg-muted/50 text-muted-foreground">
                            <tr className="[&>th]:text-left [&>th]:font-medium [&>th]:px-3 [&>th]:py-2">
                              <th>{tr("ປ້າຍທະບຽນ", "Plate")}</th>
                              <th>{tr("ດ່ານ", "Checkpoint")}</th>
                              <th>{tr("ນ້ຳໜັກ (kg)", "Weight (kg)")}</th>
                              <th>{tr("ການຈັບຄູ່", "Correlation")}</th>
                              <th>{tr("ເວລາ", "Observed")}</th>
                            </tr>
                          </thead>
                          <tbody className="[&>tr]:border-t [&>tr>td]:px-3 [&>tr>td]:py-2">
                            {(checkpoint.data?.recentPassages ?? []).map((p) => (
                              <tr key={p.id}>
                                <td className="font-medium">{p.plate ?? "—"}</td>
                                <td className="text-muted-foreground">{p.checkpoint_id ?? "—"}</td>
                                <td>{p.observed_weight_kg != null ? Number(p.observed_weight_kg).toLocaleString() : "—"}</td>
                                <td>
                                  <Badge variant="outline" className="text-xs">{p.correlation_status ?? "—"}</Badge>
                                </td>
                                <td className="text-muted-foreground">{relTime(p.observed_at, language)}</td>
                              </tr>
                            ))}
                            {(checkpoint.data?.recentPassages ?? []).length === 0 && (
                              <tr><td colSpan={5} className="text-center text-muted-foreground py-6">{tr("ບໍ່ມີການຜ່ານດ່ານ", "No recent passages")}</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </Card>

      {/* Incidents */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold flex items-center gap-2">
            <ShieldAlertIcon className="h-4 w-4 text-red-500" />
            {tr("ເຫດເຕືອນທີ່ເປີດຢູ່", "Open alert incidents")}
          </div>
          {incidentsQ.isSuccess && (
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" className="bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30">{tr("ແດງ", "Red")} {redCount}</Badge>
              <Badge variant="outline" className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">{tr("ສົ້ມ", "Orange")} {orangeCount}</Badge>
            </div>
          )}
        </div>

        {incidentsQ.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : incidentsQ.isError ? (
          // NEVER show the green all-clear on a failed fetch — on an alerting
          // dashboard that would mask real open incidents as "all clear".
          <Alert variant="destructive">
            <AlertDescription>
              {tr("ໂຫຼດເຫດເຕືອນບໍ່ໄດ້ — ອາດຍັງມີເຫດທີ່ເປີດຢູ່ (ກວດ permission/flag).", "Couldn't load incidents — open incidents may exist (check the permission/flag).")}
            </AlertDescription>
          </Alert>
        ) : incidents.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8 flex flex-col items-center gap-2">
            <CheckCircle2Icon className="h-8 w-8 text-emerald-500" />
            {tr("ບໍ່ມີເຫດເຕືອນທີ່ເປີດຢູ່", "No open incidents")}
          </div>
        ) : (
          <div className="space-y-2">
            {incidents.map((inc) => {
              // Disable every row's actions while any action is in flight — a shared
              // mutation can't reliably track which row is busy once a second fires.
              const busy = action.isPending;
              return (
                <div key={inc.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${inc.severity === "red" ? "bg-red-500" : "bg-amber-500"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm truncate">{inc.rule_key}</div>
                    <div className="text-xs text-muted-foreground">
                      {inc.manifest_id ? `${tr("ໃບຂົນສົ່ງ", "Manifest")} ${inc.manifest_id} · ` : ""}
                      {tr("ຫຼ້າສຸດ", "last")} {relTime(inc.last_observed_at, language)}
                    </div>
                  </div>
                  <Badge variant="outline" className={inc.status === "acknowledged" ? "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30" : ""}>
                    {inc.status === "acknowledged" ? tr("ຮັບຮູ້ແລ້ວ", "Acknowledged") : tr("ເປີດ", "Open")}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    {inc.status === "open" && (
                      <Button size="sm" variant="outline" disabled={busy}
                        onClick={() => action.mutate({ id: inc.id, expectedVersion: inc.version, act: "acknowledge" })}>
                        <ActivityIcon className="h-3.5 w-3.5 mr-1" />{tr("ຮັບຮູ້", "Ack")}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={busy}
                      className="text-emerald-600 hover:text-emerald-700 border-emerald-500/40"
                      onClick={() => action.mutate({ id: inc.id, expectedVersion: inc.version, act: "resolve" })}>
                      <CheckCircle2Icon className="h-3.5 w-3.5 mr-1" />{tr("ແກ້ໄຂ", "Resolve")}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy}
                      className="text-muted-foreground"
                      onClick={() => action.mutate({ id: inc.id, expectedVersion: inc.version, act: "dismiss" })}>
                      <BanIcon className="h-3.5 w-3.5 mr-1" />{tr("ຍົກເລີກ", "Dismiss")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </WorkflowAdminPageShell>
  );
}

export default Flow05MonitoringPage;
