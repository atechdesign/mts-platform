import { useMemo, useState } from "react";
import {
  useQuery,
  useQueries,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";
import {
  CheckCircle2Icon,
  XCircleIcon,
  PenLineIcon,
  RefreshCwIcon,
  MicroscopeIcon,
  CalendarClockIcon,
} from "lucide-react";

// ── API shapes (GET /api/quality-inspection-requests/inbox + /:id) ──────────
interface QiRow {
  id: string;
  companyId: number;
  concessionProjectId: number | null;
  lotNumber: string | null;
  mineralNormalized: string | null;
  unit: string | null;
  requestedQuantity: string | null;
  route: string | null;
  transportMode: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  lockVersion: number;
  currentRevisionNo: number;
  submittedAt: string | null;
  createdAt: string;
  decisionReason?: string | null;
}
interface Reservation {
  id: string;
  salesPlanId: number;
  quantity: string;
  status: string;
}
interface Appointment {
  id: string;
  scheduledStart: string | null;
  location: string | null;
  assignedOfficerUserId: number | null;
  status: string;
}
interface QiEventRow {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  comment: string | null;
  occurredAt: string;
}
interface RequestDetail {
  request: QiRow;
  revisions: Array<{ id: string; revisionNo: number; submittedAt: string }>;
  reservation: Reservation | null;
  appointment: Appointment | null;
  events: QiEventRow[];
}

const EMPTY_QUALITY_REVIEW_INBOX_ROWS: QiRow[] = [];

type Decision = "accept" | "reject" | "request_changes";

const REQ_STATUS: Record<string, { lo: string; en: string; cls: string }> = {
  draft: { lo: "ຮ່າງ", en: "Draft", cls: "bg-slate-400 hover:bg-slate-400" },
  pending_review: { lo: "ລໍຖ້າທົບທວນ", en: "Pending review", cls: "bg-amber-500 hover:bg-amber-500" },
  changes_requested: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Changes requested", cls: "bg-sky-600 hover:bg-sky-600" },
  waiting_inspection: { lo: "ລໍຖ້າກວດກາ", en: "Waiting inspection", cls: "bg-indigo-600 hover:bg-indigo-600" },
  inspection_in_progress: { lo: "ກຳລັງກວດກາ", en: "Inspecting", cls: "bg-violet-600 hover:bg-violet-600" },
  completed: { lo: "ສຳເລັດ", en: "Completed", cls: "bg-emerald-600 hover:bg-emerald-600" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", cls: "bg-red-600 hover:bg-red-600" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled", cls: "bg-slate-50 dark:bg-[#0f111a]0 hover:bg-slate-50 dark:bg-[#0f111a]0" },
};

const T = {
  title: { lo: "ທົບທວນຄຳຮ້ອງກວດກາຄຸນນະພາບ", en: "Quality Inspection Review" },
  subtitle: {
    lo: "ຄຳຮ້ອງທີ່ລໍຖ້າທົບທວນ (Flow 02) — ຮັບ+ນັດໝາຍ / ຂໍໃຫ້ແກ້ໄຂ / ປະຕິເສດ",
    en: "Requests awaiting review (Flow 02) — accept+schedule / request changes / reject",
  },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  pending: { lo: "ລໍຖ້າ", en: "pending" },
  empty: { lo: "ບໍ່ມີຄຳຮ້ອງທີ່ລໍຖ້າທົບທວນ", en: "No requests awaiting review" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading…" },
  error: { lo: "ໂຫຼດບໍ່ໄດ້ (ຕ້ອງສິດ quality_inspection.review)", en: "Failed to load (needs quality_inspection.review)" },
  colCompany: { lo: "ບໍລິສັດ / ລັອດ", en: "Company / Lot" },
  colMineral: { lo: "ແຮ່ / ຈຳນວນ", en: "Mineral / Qty" },
  colRoute: { lo: "ເສັ້ນທາງ", en: "Route" },
  colDest: { lo: "ປາຍທາງ", en: "Dest." },
  colSubmitted: { lo: "ສົ່ງເມື່ອ", en: "Submitted" },
  colStatus: { lo: "ສະຖານະ", en: "Status" },
  colAction: { lo: "ຈັດການ", en: "Action" },
  review: { lo: "ທົບທວນ", en: "Review" },
  detailTitle: { lo: "ລາຍລະອຽດຄຳຮ້ອງ", en: "Request detail" },
  loadingDetail: { lo: "ກຳລັງໂຫຼດລາຍລະອຽດ...", en: "Loading detail…" },
  detailLoadFailed: { lo: "ໂຫຼດລາຍລະອຽດບໍ່ໄດ້", en: "Couldn't load detail" },
  retry: { lo: "ລອງໃໝ່", en: "Retry" },
  mineral: { lo: "ແຮ່", en: "Mineral" },
  quantity: { lo: "ຈຳນວນທີ່ຂໍ", en: "Requested qty" },
  route: { lo: "ເສັ້ນທາງ", en: "Route" },
  destination: { lo: "ປະເທດປາຍທາງ", en: "Destination" },
  buyer: { lo: "ຜູ້ຊື້", en: "Buyer" },
  lot: { lo: "ເລກລັອດ", en: "Lot no." },
  reservation: { lo: "ການຈອງໂຄຕາ", en: "Quota reservation" },
  scheduleTitle: { lo: "ນັດໝາຍການກວດກາ (ສຳລັບ 'ຮັບ')", en: "Inspection appointment (for 'Accept')" },
  scheduledStart: { lo: "ວັນ-ເວລານັດ", en: "Scheduled time" },
  location: { lo: "ສະຖານທີ່", en: "Location" },
  officer: { lo: "ເຈົ້າໜ້າທີ່ກວດກາ (ID)", en: "Assigned officer (ID)" },
  reasonLabel: { lo: "ເຫດຜົນ (ສຳລັບ ປະຕິເສດ/ຂໍໃຫ້ແກ້ໄຂ)", en: "Reason (for reject / request changes)" },
  accept: { lo: "ຮັບ + ນັດໝາຍ", en: "Accept + schedule" },
  requestChanges: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Request changes" },
  reject: { lo: "ປະຕິເສດ", en: "Reject" },
  accepted: { lo: "ຮັບ ແລະ ນັດໝາຍແລ້ວ", en: "Accepted & scheduled" },
  changesRequested: { lo: "ສົ່ງກັບໄປແກ້ໄຂແລ້ວ", en: "Sent back for changes" },
  rejected: { lo: "ປະຕິເສດແລ້ວ", en: "Rejected" },
  actionFailed: { lo: "ດຳເນີນການບໍ່ສຳເລັດ", en: "Action failed" },
  scheduleRequired: { lo: "ໃສ່ວັນ-ເວລານັດ, ສະຖານທີ່ ແລະ ເຈົ້າໜ້າທີ່", en: "Enter time, location and officer" },
  reasonRequired: { lo: "ກະລຸນາລະບຸເຫດຜົນ (ຢ່າງໜ້ອຍ 5 ຕົວອັກສອນ)", en: "Please enter a reason (min 5 chars)" },
  history: { lo: "ປະຫວັດ", en: "History" },
} as const;

// Reservation status labels (quota reservation axis).
const RES_STATUS: Record<string, { lo: string; en: string }> = {
  held: { lo: "ຈອງໄວ້", en: "Held" },
  active: { lo: "ກຳລັງໃຊ້", en: "Active" },
  consumed: { lo: "ໃຊ້ແລ້ວ", en: "Consumed" },
  released: { lo: "ປ່ອຍຄືນ", en: "Released" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
};

const fmtQty = (q: string | null): string => {
  if (q == null) return "—";
  const n = Number(q);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : q;
};
const fmtWhen = (s: string | null): string => (s ? String(s).slice(0, 16).replace("T", " ") : "—");
/** Local 'YYYY-MM-DDTHH:mm' now, for a datetime-local `min` (blocks past picks). */
const nowLocalInput = (): string => {
  const d = new Date();
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const errMsg = (e: unknown): string => {
  if (e instanceof ApiError) {
    try { const b = JSON.parse(e.body); return b?.message || b?.error || e.body; } catch { return e.body || e.message; }
  }
  return e instanceof Error ? e.message : String(e);
};
const currentUserId = (): number | null => {
  try {
    const raw = localStorage.getItem("mts_auth"); // allowed: auth session state
    if (!raw) return null;
    const n = Number(JSON.parse(raw).id); // mts_auth.id may be a string
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

export function QualityInspectionReviewPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (k: keyof typeof T) => (isLo ? T[k].lo : T[k].en);
  const { toast } = useToast();
  const qc = useQueryClient();

  const inboxKey = ["/api/quality-inspection-requests/inbox"];
  const inboxQ = useQuery<QiRow[]>({
    queryKey: inboxKey,
    refetchOnWindowFocus: false,
    queryFn: () => fetchAllPages<QiRow>("/api/quality-inspection-requests/inbox"),
  });
  const rows = inboxQ.data ?? EMPTY_QUALITY_REVIEW_INBOX_ROWS;

  // Resolve concession holder names (rows carry only ids).
  const concessionIds = useMemo(
    () => Array.from(new Set(rows.map((r) => r.concessionProjectId).filter((x): x is number => x != null))),
    [rows],
  );
  const concessionQs = useQueries({
    queries: concessionIds.map((id) => ({
      queryKey: ["/api/concession-projects", id, "name"],
      staleTime: 5 * 60 * 1000,
      queryFn: async () => {
        const res = await apiRequest("GET", `/api/concession-projects/${id}`);
        const j = await res.json();
        return (j?.data ?? j) as { id: number; companyName?: string };
      },
    })),
  });
  const nameById = useMemo(() => {
    const m: Record<number, string> = {};
    concessionIds.forEach((id, i) => {
      const d = concessionQs[i]?.data as { companyName?: string } | undefined;
      if (d?.companyName) m[id] = d.companyName;
    });
    return m;
  }, [concessionIds, concessionQs]);
  const rowName = (r: QiRow) =>
    (r.concessionProjectId != null && nameById[r.concessionProjectId]) ||
    `${isLo ? "ບໍລິສັດ" : "Company"} #${r.companyId}`;

  // Detail dialog + scheduling/reason form state.
  const [openId, setOpenId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [scheduledStart, setScheduledStart] = useState("");
  const [location, setLocation] = useState("");
  const [officerId, setOfficerId] = useState<string>("");
  const [formErr, setFormErr] = useState<null | "schedule" | "reason">(null);

  const detailQ = useQuery<RequestDetail>({
    queryKey: ["/api/quality-inspection-requests", openId, "detail"],
    enabled: !!openId,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/quality-inspection-requests/${openId}`);
      const j = await res.json();
      return (j?.data ?? j) as RequestDetail;
    },
  });
  const detail = detailQ.data;

  const openReview = (id: string) => {
    setOpenId(id);
    setReason("");
    setScheduledStart("");
    setLocation("");
    setOfficerId(currentUserId() != null ? String(currentUserId()) : "");
    setFormErr(null);
  };
  const closeDialog = () => {
    if (review.isPending) return;
    setOpenId(null);
    setFormErr(null);
  };

  const review = useMutation({
    mutationFn: async (v: {
      id: string;
      expectedVersion: number;
      decision: Decision;
      reason?: string;
      scheduledStart?: string;
      location?: string;
      assignedOfficerUserId?: number;
    }) => {
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${v.id}/review`, {
        decision: v.decision,
        expectedVersion: v.expectedVersion,
        ...(v.decision === "accept"
          ? { scheduledStart: v.scheduledStart, location: v.location, assignedOfficerUserId: v.assignedOfficerUserId }
          : { reason: v.reason }),
      });
      const body = await res.json().catch(() => null);
      return { body, decision: v.decision };
    },
    onSuccess: ({ decision }) => {
      toast({
        variant: decision === "accept" ? "success" : decision === "reject" ? "destructive" : "default",
        title: decision === "accept" ? tr("accepted") : decision === "reject" ? tr("rejected") : tr("changesRequested"),
      });
      qc.invalidateQueries({ queryKey: inboxKey });
      setOpenId(null);
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) });
      detailQ.refetch();
      qc.invalidateQueries({ queryKey: inboxKey });
    },
  });

  const submit = (decision: Decision) => {
    if (!detail) return;
    if (decision === "accept") {
      const oid = Number(officerId);
      const startMs = scheduledStart ? new Date(scheduledStart).getTime() : NaN;
      if (
        !scheduledStart ||
        !Number.isFinite(startMs) ||
        startMs <= Date.now() ||
        !location.trim() ||
        !Number.isInteger(oid) ||
        oid <= 0
      ) {
        setFormErr("schedule");
        return;
      }
      setFormErr(null);
      review.mutate({
        id: detail.request.id,
        expectedVersion: detail.request.lockVersion,
        decision,
        scheduledStart: new Date(scheduledStart).toISOString(),
        location: location.trim(),
        assignedOfficerUserId: oid,
      });
      return;
    }
    if (reason.trim().length < 5) {
      setFormErr("reason");
      return;
    }
    setFormErr(null);
    review.mutate({ id: detail.request.id, expectedVersion: detail.request.lockVersion, decision, reason: reason.trim() });
  };

  const statusBadge = (status: string) => {
    const s = REQ_STATUS[status] ?? { lo: status, en: status, cls: "bg-slate-50 dark:bg-[#0f111a]0 hover:bg-slate-50 dark:bg-[#0f111a]0" };
    return <Badge className={s.cls} data-testid={`status-${status}`}>{isLo ? s.lo : s.en}</Badge>;
  };

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-quality-review"
      icon={MicroscopeIcon}
      title={<span data-testid="qir-title">{tr("title")}</span>}
      subtitle={tr("subtitle")}
      toolbar={(
        <>
          {rows.length > 0 && (
            <Badge variant="outline" data-testid="qir-count">{rows.length} {tr("pending")}</Badge>
          )}
          <Button variant="outline" onClick={() => inboxQ.refetch()} disabled={inboxQ.isFetching} data-testid="qir-refresh">
            <RefreshCwIcon className={`h-4 w-4 mr-1 ${inboxQ.isFetching ? "animate-spin" : ""}`} />
            {tr("refresh")}
          </Button>
        </>
      )}
    >

        {inboxQ.isLoading && <Card className="p-6 text-muted-foreground">{tr("loading")}</Card>}
        {inboxQ.isError && <Card className="p-6 text-destructive" data-testid="qir-error">{tr("error")}</Card>}

        {!inboxQ.isLoading && !inboxQ.isError && (
          <Card className="p-0 overflow-hidden rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
            {rows.length === 0 ? (
              <div className="p-10 text-center text-muted-foreground" data-testid="qir-empty">{tr("empty")}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-[#64748b] dark:text-[#94a3b8]">
                      <th className="text-left py-2.5 px-4 text-xs font-medium">{tr("colCompany")}</th>
                      <th className="text-left py-2.5 px-3 text-xs font-medium">{tr("colMineral")}</th>
                      <th className="text-left py-2.5 px-3 text-xs font-medium">{tr("colRoute")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colDest")}</th>
                      <th className="text-left py-2.5 px-3 text-xs font-medium">{tr("colSubmitted")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colStatus")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colAction")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#151827]" data-testid={`qir-row-${r.id}`}>
                        <td className="py-3 px-4">
                          <div className="font-medium">{rowName(r)}</div>
                          <div className="text-xs text-muted-foreground">{r.lotNumber || "—"}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium">{r.mineralNormalized || "—"}</div>
                          <div className="text-xs text-muted-foreground tabular-nums">{fmtQty(r.requestedQuantity)} {r.unit || ""}</div>
                        </td>
                        <td className="py-3 px-3 text-muted-foreground">{r.route || "—"}</td>
                        <td className="py-3 px-3 text-center">{r.destinationCountry || "—"}</td>
                        <td className="py-3 px-3 text-muted-foreground whitespace-nowrap">{fmtWhen(r.submittedAt)}</td>
                        <td className="py-3 px-3 text-center">{statusBadge(r.requestStatus)}</td>
                        <td className="py-3 px-3 text-center">
                          <Button size="sm" onClick={() => openReview(r.id)} data-testid={`qir-review-${r.id}`}>{tr("review")}</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

      <Dialog open={!!openId} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="qir-detail-dialog">
          <DialogHeader>
            <DialogTitle>{tr("detailTitle")}</DialogTitle>
            <DialogDescription>
              {detail
                ? `${rowName(detail.request)} · ${detail.request.lotNumber ?? ""}`
                : detailQ.isError
                  ? tr("detailLoadFailed")
                  : tr("loadingDetail")}
            </DialogDescription>
          </DialogHeader>

          {detailQ.isLoading && <div className="py-8 text-center text-muted-foreground">{tr("loadingDetail")}</div>}
          {detailQ.isError && (
            <div className="py-8 text-center space-y-3" data-testid="qir-detail-error">
              <p className="text-sm text-destructive">{tr("detailLoadFailed")}</p>
              <Button variant="outline" size="sm" onClick={() => detailQ.refetch()}>
                <RefreshCwIcon className="h-4 w-4 mr-1" />{tr("retry")}
              </Button>
            </div>
          )}

          {detail && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {statusBadge(detail.request.requestStatus)}
                <span className="text-muted-foreground">· {fmtWhen(detail.request.submittedAt)}</span>
              </div>

              {/* Request facts */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div><span className="text-muted-foreground">{tr("mineral")}: </span>{detail.request.mineralNormalized || "—"}</div>
                <div><span className="text-muted-foreground">{tr("quantity")}: </span><span className="tabular-nums">{fmtQty(detail.request.requestedQuantity)} {detail.request.unit || ""}</span></div>
                <div><span className="text-muted-foreground">{tr("route")}: </span>{detail.request.route || "—"}</div>
                <div><span className="text-muted-foreground">{tr("destination")}: </span>{detail.request.destinationCountry || "—"}</div>
                <div><span className="text-muted-foreground">{tr("buyer")}: </span>{detail.request.buyer || "—"}</div>
                <div><span className="text-muted-foreground">{tr("lot")}: </span>{detail.request.lotNumber || "—"}</div>
              </div>

              {detail.reservation && (
                <div className="text-sm">
                  <span className="text-muted-foreground">{tr("reservation")}: </span>
                  <span className="tabular-nums">{fmtQty(detail.reservation.quantity)}</span> ·{" "}
                  {RES_STATUS[detail.reservation.status]
                    ? isLo
                      ? RES_STATUS[detail.reservation.status].lo
                      : RES_STATUS[detail.reservation.status].en
                    : detail.reservation.status}
                </div>
              )}

              {detail.events.length > 0 && (
                <div>
                  <div className="font-medium mb-2 text-sm">{tr("history")}</div>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {detail.events.slice(-6).map((e) => (
                      <li key={e.id} className="flex gap-2">
                        <span className="tabular-nums">{fmtWhen(e.occurredAt)}</span>
                        <span className="font-mono">{e.eventType}</span>
                        {e.comment && <span>· {e.comment}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Review actions — only pending_review */}
              {detail.request.requestStatus === "pending_review" ? (
                <div className="border-t pt-4 space-y-4">
                  {/* Appointment scheduling (accept) */}
                  <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] p-3 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <CalendarClockIcon className="h-4 w-4 text-indigo-600" />
                      {tr("scheduleTitle")}
                    </div>
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <Label htmlFor="qir-when" className="text-xs">{tr("scheduledStart")}</Label>
                        <Input id="qir-when" type="datetime-local" value={scheduledStart} min={nowLocalInput()}
                          onChange={(e) => { setScheduledStart(e.target.value); if (formErr === "schedule") setFormErr(null); }}
                          className="mt-1" data-testid="qir-scheduled-start" />
                      </div>
                      <div>
                        <Label htmlFor="qir-loc" className="text-xs">{tr("location")}</Label>
                        <Input id="qir-loc" value={location}
                          onChange={(e) => { setLocation(e.target.value); if (formErr === "schedule") setFormErr(null); }}
                          className="mt-1" data-testid="qir-location" />
                      </div>
                      <div>
                        <Label htmlFor="qir-officer" className="text-xs">{tr("officer")}</Label>
                        <Input id="qir-officer" type="number" step="1" min="1" value={officerId}
                          onChange={(e) => { setOfficerId(e.target.value); if (formErr === "schedule") setFormErr(null); }}
                          className="mt-1" data-testid="qir-officer" />
                      </div>
                    </div>
                    {formErr === "schedule" && <p className="text-xs text-destructive" data-testid="qir-schedule-err">{tr("scheduleRequired")}</p>}
                  </div>

                  {/* Reason (reject / request-changes) */}
                  <div>
                    <Label htmlFor="qir-reason" className="text-sm">{tr("reasonLabel")}</Label>
                    <Textarea id="qir-reason" value={reason}
                      onChange={(e) => { setReason(e.target.value); if (formErr === "reason") setFormErr(null); }}
                      rows={2} className="mt-1" data-testid="qir-reason" />
                    {formErr === "reason" && <p className="text-xs text-destructive mt-1" data-testid="qir-reason-err">{tr("reasonRequired")}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button variant="outline" className="border-sky-300 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950"
                      disabled={review.isPending} onClick={() => submit("request_changes")} data-testid="qir-action-request_changes">
                      <PenLineIcon className="h-4 w-4 mr-1" />{tr("requestChanges")}
                    </Button>
                    <Button variant="outline" className="border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                      disabled={review.isPending} onClick={() => submit("reject")} data-testid="qir-action-reject">
                      <XCircleIcon className="h-4 w-4 mr-1" />{tr("reject")}
                    </Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={review.isPending} onClick={() => submit("accept")} data-testid="qir-action-accept">
                      <CheckCircle2Icon className="h-4 w-4 mr-1" />{tr("accept")}
                    </Button>
                  </div>
                </div>
              ) : (
                detail.request.decisionReason && (
                  <div className="border-t pt-4 text-sm">
                    <span className="text-muted-foreground">{tr("reasonLabel")}: </span>{detail.request.decisionReason}
                  </div>
                )
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </WorkflowAdminPageShell>
  );
}

export default QualityInspectionReviewPage;
