import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@admin/components/ui/dialog";
import { Card } from "@admin/components/ui/card";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { Textarea } from "@admin/components/ui/textarea";
import { Alert, AlertDescription } from "@admin/components/ui/alert";
import { Skeleton } from "@admin/components/ui/skeleton";
import { Separator } from "@admin/components/ui/separator";
import { apiRequest, ApiError } from "@admin/lib/queryClient";
import { fetchAllPages } from "@admin/lib/fetchAllPages";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import { WorkflowAdminPageShell } from "@admin/components/WorkflowAdminPageShell";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { CheckCircle2Icon, XCircleIcon, PenLineIcon, RefreshCwIcon, TruckIcon, RouteIcon } from "lucide-react";

// ── API shapes (GET /api/transport-movement-requests/inbox + /:id) ──────────
type ScenarioOutcome = "direct_permit" | "quality_required" | null;
interface InboxRow {
  id: string;
  company_id: number | null;
  status: string;
  mineral: string | null;
  quantity: string | number | null;
  unit: string | null;
  origin: string | null;
  destination: string | null;
  destination_type: string | null;
  checkpoint_id: string | null;
  route: string | null;
  transport_mode: string | null;
  movement_date: string | null;
  scenario_outcome: ScenarioOutcome;
  scenario_rule_key: string | null;
  scenario_rule_version: number | null;
  sales_plan_id: number | null;
  lock_version: number;
  created_at: string;
  held_qty: string | number | null;
}
interface DetailRow extends InboxRow {
  concession_project_id: number | null;
  decision_input_hash: string | null;
}
interface Revision { revision_no: number; diff: unknown; created_at: string | null }
const EMPTY_TRANSPORT_MOVEMENT_ROWS: InboxRow[] = [];
type Decision = "accept" | "reject" | "request_changes";

function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    try {
      const b = JSON.parse(e.body) as { message?: string; error?: string };
      if (b?.message) return String(b.message);
      if (b?.error) return String(b.error);
    } catch { /* not json */ }
    return e.message;
  }
  return (e as Error)?.message ?? "Error";
}
const fmtQty = (v: string | number | null | undefined) =>
  v == null ? "—" : Number(v).toLocaleString(undefined, { maximumFractionDigits: 3 });

export function TransportMovementReviewPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const tr = (lo: string, en: string) => (language === "lo" ? lo : en);
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [openHeld, setOpenHeld] = useState<string | number | null>(null); // held qty captured at open (detail GET doesn't return it)
  const [note, setNote] = useState("");
  const [noteErr, setNoteErr] = useState(false);

  const inboxKey = ["/api/transport-movement-requests/inbox"];
  const inboxQ = useQuery<InboxRow[]>({
    queryKey: inboxKey,
    queryFn: () => fetchAllPages<InboxRow>("/api/transport-movement-requests/inbox"),
    refetchInterval: 30_000,
  });
  const detailQ = useQuery<{ request: DetailRow; revisions: Revision[] }>({
    queryKey: ["/api/transport-movement-requests", openId],
    enabled: !!openId,
    // The global default is keepPreviousData — without this override the dialog
    // would show the PREVIOUS request while a new one loads (a fast Accept could
    // then review the wrong request). Force the skeleton on every open.
    placeholderData: undefined,
    queryFn: async () => (await apiRequest("GET", `/api/transport-movement-requests/${encodeURIComponent(openId!)}`)).json(),
  });
  const detail = detailQ.data?.request;

  const SCENARIO: Record<string, { cls: string; lo: string; en: string }> = {
    direct_permit: { cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30", lo: "ອອກໃບອະນຸຍາດໂດຍກົງ", en: "Direct permit" },
    quality_required: { cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30", lo: "ຕ້ອງກວດຄຸນນະພາບ", en: "Quality required" },
  };
  const ScenarioBadge = ({ o }: { o: ScenarioOutcome }) =>
    o && SCENARIO[o] ? <Badge variant="outline" className={`${SCENARIO[o].cls} font-medium`}>{tr(SCENARIO[o].lo, SCENARIO[o].en)}</Badge> : <span className="text-xs text-muted-foreground">—</span>;

  const review = useMutation({
    mutationFn: async (v: { id: string; expectedVersion: number; decision: Decision; note?: string }) => {
      const res = await apiRequest("POST", `/api/transport-movement-requests/${encodeURIComponent(v.id)}/review`, {
        decision: v.decision,
        note: v.note?.trim() || undefined,
        expectedVersion: v.expectedVersion,
      });
      return { body: await res.json().catch(() => null), decision: v.decision };
    },
    onSuccess: ({ decision }) => {
      toast({
        variant: decision === "accept" ? "success" : decision === "reject" ? "destructive" : "default",
        title: decision === "accept" ? tr("ອະນຸມັດແລ້ວ", "Accepted") : decision === "reject" ? tr("ປະຕິເສດແລ້ວ", "Rejected") : tr("ຂໍໃຫ້ແກ້ໄຂ", "Changes requested"),
      });
      qc.invalidateQueries({ queryKey: inboxKey });
      setOpenId(null);
      setNote("");
      setNoteErr(false);
    },
    onError: (e) => {
      // 409 STALE_VERSION / already-decided → re-sync so the buttons reflect truth.
      toast({ variant: "destructive", title: tr("ດຳເນີນການບໍ່ສຳເລັດ", "Action failed"), description: errMsg(e) });
      detailQ.refetch();
      qc.invalidateQueries({ queryKey: inboxKey });
    },
  });

  const submit = (decision: Decision) => {
    if (!detail) return;
    if (decision !== "accept" && note.trim().length < 5) {
      setNoteErr(true);
      return;
    }
    review.mutate({ id: detail.id, expectedVersion: detail.lock_version, decision, note });
  };

  const rows = inboxQ.data ?? EMPTY_TRANSPORT_MOVEMENT_ROWS;

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-transport-movement-review"
      icon={TruckIcon}
      title={tr("ທົບທວນຄຳຮ້ອງຂໍເຄື່ອນຍ້າຍ (Flow 04)", "Transport Movement Review (Flow 04)")}
      subtitle={tr("ຄຳຮ້ອງທີ່ສົ່ງມາ → ອະນຸມັດ (ຮັກສາໂຄຕ້າ) / ປະຕິເສດ (ຄືນໂຄຕ້າ) / ຂໍໃຫ້ແກ້ໄຂ", "Submitted requests → accept (keeps the quota hold) / reject (releases it) / request changes")}
      toolbar={
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries({ queryKey: inboxKey })} disabled={inboxQ.isFetching}>
          <RefreshCwIcon className={`h-4 w-4 mr-1.5 ${inboxQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ໂຫຼດຄືນ", "Refresh")}
        </Button>
      }
    >

      {/* Inbox */}
      <Card className="p-4 space-y-3">
        <div className="text-sm font-semibold">{tr("ຄິວທົບທວນ", "Review queue")}</div>
        {inboxQ.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : inboxQ.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{tr("ໂຫຼດຄິວບໍ່ໄດ້ (ກວດ permission ‘transport_movement.review’ ຫຼື flag)", "Couldn't load the queue (check the 'transport_movement.review' permission or the flag).")}</AlertDescription>
          </Alert>
        ) : rows.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8 flex flex-col items-center gap-2">
            <CheckCircle2Icon className="h-8 w-8 text-emerald-500" />
            {tr("ບໍ່ມີຄຳຮ້ອງທີ່ລໍຖ້າທົບທວນ", "No requests awaiting review")}
          </div>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <button
                key={r.id}
                onClick={() => { setOpenId(r.id); setOpenHeld(r.held_qty ?? null); setNote(""); setNoteErr(false); }}
                className="w-full flex flex-wrap items-center gap-3 rounded-md border p-3 text-left hover:border-primary/50 transition"
              >
                <TruckIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm">{r.mineral ?? "—"} · {fmtQty(r.quantity)} {r.unit ?? ""}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <RouteIcon className="h-3 w-3" />
                    {r.origin ?? "—"} → {r.destination ?? "—"}
                    {r.held_qty != null && Number(r.held_qty) > 0 ? ` · ${tr("ຈອງ", "held")} ${fmtQty(r.held_qty)}` : ""}
                  </div>
                </div>
                <ScenarioBadge o={r.scenario_outcome} />
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Detail dialog */}
      <Dialog open={!!openId} onOpenChange={(o) => { if (!o && !review.isPending) { setOpenId(null); setOpenHeld(null); setNote(""); setNoteErr(false); } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TruckIcon className="h-5 w-5" />
              {tr("ຄຳຮ້ອງຂໍເຄື່ອນຍ້າຍ", "Movement request")}
              {detail && <ScenarioBadge o={detail.scenario_outcome} />}
            </DialogTitle>
          </DialogHeader>

          {detailQ.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : detailQ.isError || !detail ? (
            <Alert variant="destructive"><AlertDescription>{tr("ໂຫຼດຂໍ້ມູນຄຳຮ້ອງບໍ່ໄດ້", "Couldn't load this request.")}</AlertDescription></Alert>
          ) : detail.status !== "submitted" ? (
            <Alert>
              <AlertDescription>{tr(`ຄຳຮ້ອງນີ້ຖືກຕັດສິນແລ້ວ (ສະຖານະ: ${detail.status}) — ບໍ່ສາມາດທົບທວນຊ້ຳ`, `This request is already decided (status: ${detail.status}) — it can't be reviewed again.`)}</AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {/* Facts */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div className="text-muted-foreground">{tr("ແຮ່ທາດ", "Mineral")}</div><div>{detail.mineral ?? "—"}</div>
                <div className="text-muted-foreground">{tr("ປະລິມານ", "Quantity")}</div><div>{fmtQty(detail.quantity)} {detail.unit ?? ""}</div>
                <div className="text-muted-foreground">{tr("ເສັ້ນທາງ", "Route")}</div><div>{detail.origin ?? "—"} → {detail.destination ?? "—"}{detail.route ? ` (${detail.route})` : ""}</div>
                <div className="text-muted-foreground">{tr("ປາຍທາງ", "Destination type")}</div><div>{detail.destination_type ?? "—"}{detail.checkpoint_id ? ` · ${detail.checkpoint_id}` : ""}</div>
                <div className="text-muted-foreground">{tr("ຂົນສົ່ງ", "Transport")}</div><div>{detail.transport_mode ?? "—"}</div>
                <div className="text-muted-foreground">{tr("ວັນທີເຄື່ອນຍ້າຍ", "Movement date")}</div><div>{detail.movement_date ? new Date(detail.movement_date).toLocaleDateString() : "—"}</div>
                <div className="text-muted-foreground">{tr("ໂຄຕ້າທີ່ຈອງ", "Held quota")}</div><div>{fmtQty(openHeld)} {detail.unit ?? ""}</div>
                <div className="text-muted-foreground">{tr("ກົດເກນ", "Scenario rule")}</div><div className="font-mono text-xs">{detail.scenario_rule_key ?? "—"} v{detail.scenario_rule_version ?? "—"}</div>
              </div>

              {/* Scenario note */}
              <Alert>
                <AlertDescription className="text-xs">
                  {detail.scenario_outcome === "quality_required"
                    ? tr("ອະນຸມັດ → ຈະສ້າງຄຳຮ້ອງກວດຄຸນນະພາບ (Flow 02) ໂດຍໃຊ້ການຈອງໂຄຕ້າດຽວກັນ", "Accept → spawns a quality-inspection request (Flow 02) sharing this quota hold.")
                    : tr("ອະນຸມັດ → ໄປສາຍອອກໃບອະນຸຍາດໂດຍກົງ (ຄິດໄລ່ພາສີເຄື່ອນຍ້າຍ)", "Accept → routes to the direct-permit branch (transport-authorization tax).")}
                </AlertDescription>
              </Alert>

              {/* Revisions */}
              {(detailQ.data?.revisions ?? []).length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-muted-foreground mb-1">{tr("ປະຫວັດ", "History")}</div>
                  <div className="space-y-1">
                    {(detailQ.data?.revisions ?? []).map((rev) => (
                      <div key={rev.revision_no} className="text-xs flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        <span className="font-medium">#{rev.revision_no}</span>
                        <span className="text-muted-foreground">{rev.created_at ? new Date(rev.created_at).toLocaleString() : ""}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              {/* Decision */}
              <div className="space-y-2">
                <Textarea
                  rows={2}
                  placeholder={tr("ເຫດຜົນ (ຈຳເປັນສຳລັບ ປະຕິເສດ / ຂໍໃຫ້ແກ້ໄຂ)", "Reason (required for reject / request changes)")}
                  value={note}
                  onChange={(e) => { setNote(e.target.value); setNoteErr(false); }}
                  className={noteErr ? "border-red-500" : ""}
                />
                {noteErr && <div className="text-xs text-red-500">{tr("ກະລຸນາໃສ່ເຫດຜົນຢ່າງໜ້ອຍ 5 ໂຕອັກສອນ", "Please enter a reason (min 5 characters).")}</div>}
                <div className="flex flex-wrap gap-2">
                  <Button className="flex-1" disabled={review.isPending || detailQ.isFetching} onClick={() => submit("accept")}>
                    <CheckCircle2Icon className="h-4 w-4 mr-1.5" />{tr("ອະນຸມັດ", "Accept")}
                  </Button>
                  <Button variant="outline" className="flex-1 border-amber-500/40 text-amber-700 dark:text-amber-300" disabled={review.isPending || detailQ.isFetching} onClick={() => submit("request_changes")}>
                    <PenLineIcon className="h-4 w-4 mr-1.5" />{tr("ຂໍໃຫ້ແກ້ໄຂ", "Request changes")}
                  </Button>
                  <Button variant="outline" className="flex-1 border-red-500/40 text-red-700 dark:text-red-300" disabled={review.isPending || detailQ.isFetching} onClick={() => submit("reject")}>
                    <XCircleIcon className="h-4 w-4 mr-1.5" />{tr("ປະຕິເສດ", "Reject")}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </WorkflowAdminPageShell>
  );
}

export default TransportMovementReviewPage;
