import { useEffect, useMemo, useState } from "react";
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
import { Label } from "@/components/ui/label";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { WorkflowPaymentStepCard } from "@/components/workflow/WorkflowPaymentStepCard";
import { AnnualPlanLaneBoard } from "@/components/annual-plan/AnnualPlanLaneBoard";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";
import {
  CheckCircle2Icon,
  XCircleIcon,
  PenLineIcon,
  RefreshCwIcon,
  ClipboardListIcon,
} from "lucide-react";

// ── API shapes (from GET /api/annual-plan-applications/inbox + /:id) ────────
interface InboxRow {
  id: string;
  companyId: number;
  concessionProjectId: number;
  planYear: number;
  currentRevisionNo: number;
  lockVersion: number;
  reviewStatus: string;
  submittedAt: string | null;
  submittedByUserId: number | null;
  createdAt: string;
}
interface Allocation {
  id: string;
  mineralNormalized: string;
  mineralLabel: string | null;
  unit: string;
  periodId: string;
  requestedQuantity: string;
  approvedQuantity: string | null;
  active: boolean;
}
interface WorkflowEventRow {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorRole: string | null;
  comment: string | null;
  occurredAt: string;
}
interface ApplicationDetail {
  application: InboxRow & { decisionReason: string | null };
  revisions: Array<{ id: string; revisionNo: number; changeSummary: string | null; submittedAt: string }>;
  allocations: Allocation[];
  events: WorkflowEventRow[];
  // Certificate axis — feeds the 3-lane board's step-4 (Ministry auto-signature).
  certificate?: { status: string } | null;
}
interface PaymentView {
  id: string;
  status: string;
  amount: string;
  currency: string;
  qrPayload: string | null;
  expiresAt: string | null;
  paidAt: string | null;
}

const EMPTY_ANNUAL_PLAN_INBOX_ROWS: InboxRow[] = [];

type Decision = "approve" | "reject" | "request_changes";

// ── Review-status display (annual_plan review axis) ─────────────────────────
const REVIEW_STATUS: Record<string, { lo: string; en: string; cls: string }> = {
  pending_review: { lo: "ລໍຖ້າທົບທວນ", en: "Pending review", cls: "bg-amber-500 hover:bg-amber-500" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved", cls: "bg-emerald-600 hover:bg-emerald-600" },
  changes_requested: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Changes requested", cls: "bg-sky-600 hover:bg-sky-600" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", cls: "bg-red-600 hover:bg-red-600" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled", cls: "bg-slate-50 dark:bg-[#0f111a]0 hover:bg-slate-50 dark:bg-[#0f111a]0" },
};

const T = {
  title: { lo: "ທົບທວນແຜນຄວາມຕ້ອງການປະຈຳປີ", en: "Annual Plan Review" },
  subtitle: {
    lo: "ຄຳຮ້ອງທີ່ລໍຖ້າການທົບທວນ (Flow 01) — ອະນຸມັດ / ຂໍໃຫ້ແກ້ໄຂ / ປະຕິເສດ",
    en: "Applications awaiting review (Flow 01) — approve / request changes / reject",
  },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  pending: { lo: "ລໍຖ້າ", en: "pending" },
  empty: { lo: "ບໍ່ມີຄຳຮ້ອງທີ່ລໍຖ້າທົບທວນ", en: "No applications awaiting review" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading…" },
  error: {
    lo: "ໂຫຼດບໍ່ໄດ້ (ຕ້ອງສິດ annual_plan.review)",
    en: "Failed to load (needs the annual_plan.review permission)",
  },
  colCompany: { lo: "ບໍລິສັດ / ສຳປະທານ", en: "Company / Concession" },
  colYear: { lo: "ປີແຜນ", en: "Plan year" },
  colRev: { lo: "ສະບັບ", en: "Rev" },
  colSubmitted: { lo: "ສົ່ງເມື່ອ", en: "Submitted" },
  colStatus: { lo: "ສະຖານະ", en: "Status" },
  colAction: { lo: "ຈັດການ", en: "Action" },
  review: { lo: "ທົບທວນ", en: "Review" },
  detailTitle: { lo: "ລາຍລະອຽດຄຳຮ້ອງ", en: "Application detail" },
  allocations: { lo: "ລາຍການແຮ່ທີ່ຂໍ", en: "Requested minerals" },
  mineral: { lo: "ແຮ່", en: "Mineral" },
  unit: { lo: "ຫົວໜ່ວຍ", en: "Unit" },
  period: { lo: "ໄລຍະ", en: "Period" },
  requested: { lo: "ຈຳນວນທີ່ຂໍ", en: "Requested" },
  history: { lo: "ປະຫວັດ", en: "History" },
  reasonLabel: { lo: "ໝາຍເຫດ / ເຫດຜົນ", en: "Note / reason" },
  reasonHint: {
    lo: "ບັງຄັບໃສ່ເຫດຜົນເມື່ອປະຕິເສດ ຫຼື ຂໍໃຫ້ແກ້ໄຂ (ຢ່າງໜ້ອຍ 5 ຕົວອັກສອນ)",
    en: "Reason required for reject / request changes (min 5 chars)",
  },
  approve: { lo: "ອະນຸມັດ", en: "Approve" },
  requestChanges: { lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Request changes" },
  reject: { lo: "ປະຕິເສດ", en: "Reject" },
  approved: { lo: "ອະນຸມັດສຳເລັດ", en: "Approved" },
  changesRequested: { lo: "ສົ່ງກັບໄປແກ້ໄຂແລ້ວ", en: "Sent back for changes" },
  rejected: { lo: "ປະຕິເສດແລ້ວ", en: "Rejected" },
  actionFailed: { lo: "ດຳເນີນການບໍ່ສຳເລັດ", en: "Action failed" },
  reasonRequired: { lo: "ກະລຸນາລະບຸເຫດຜົນ (ຢ່າງໜ້ອຍ 5 ຕົວອັກສອນ)", en: "Please enter a reason (min 5 chars)" },
  loadingDetail: { lo: "ກຳລັງໂຫຼດລາຍລະອຽດ...", en: "Loading detail…" },
  detailLoadFailed: { lo: "ໂຫຼດລາຍລະອຽດບໍ່ໄດ້", en: "Couldn't load detail" },
  retry: { lo: "ລອງໃໝ່", en: "Retry" },
} as const;

/** Extract a human message from an ApiError body (JSON {message|error}) or Error. */
const errMsg = (e: unknown): string => {
  if (e instanceof ApiError) {
    try {
      const b = JSON.parse(e.body);
      return b?.message || b?.error || e.body;
    } catch {
      return e.body || e.message;
    }
  }
  return e instanceof Error ? e.message : String(e);
};

const fmtQty = (q: string | null): string => {
  if (q == null) return "—";
  const n = Number(q);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : q;
};
const fmtWhen = (s: string | null): string => (s ? String(s).slice(0, 16).replace("T", " ") : "—");

export function AnnualPlanReviewPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (k: keyof typeof T) => (isLo ? T[k].lo : T[k].en);
  const { toast } = useToast();
  const qc = useQueryClient();

  const inboxKey = ["/api/annual-plan-applications/inbox"];
  // Walk ALL pending pages (the endpoint paginates at pageSize 20) so the queue
  // never silently truncates and the count reflects the true total.
  const inboxQ = useQuery<InboxRow[]>({
    queryKey: inboxKey,
    refetchOnWindowFocus: false,
    queryFn: () => fetchAllPages<InboxRow>("/api/annual-plan-applications/inbox"),
  });
  const rows = inboxQ.data ?? EMPTY_ANNUAL_PLAN_INBOX_ROWS;

  // Resolve concession holder names (the inbox rows are raw ids). One cached
  // by-id query per distinct concession — the inbox is small.
  const concessionIds = useMemo(
    () => Array.from(new Set(rows.map((r) => r.concessionProjectId))),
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

  // Detail dialog state.
  const [openId, setOpenId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState(false);

  // Deep-link support: /annual-plan-review?open=<applicationId> (used by the
  // "new annual quota plan" notification) opens that application's review
  // detail straight away. Runs once on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const openParam = new URLSearchParams(window.location.search).get("open");
    if (openParam) setOpenId(openParam);
  }, []);

  const detailQ = useQuery<ApplicationDetail>({
    queryKey: ["/api/annual-plan-applications", openId, "detail"],
    enabled: !!openId,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/annual-plan-applications/${openId}`);
      const j = await res.json();
      return (j?.data ?? j) as ApplicationDetail;
    },
  });
  const detail = detailQ.data;

  const paymentQ = useQuery<PaymentView | null>({
    queryKey: ["/api/annual-plan-applications", openId, "payment"],
    enabled: Boolean(openId && detail?.application.reviewStatus === "approved"),
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!openId) return null;
      try {
        const res = await apiRequest("GET", `/api/annual-plan-applications/${openId}/payment`);
        const j = await res.json();
        return (j?.data ?? j) as PaymentView;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
  const payment = paymentQ.data ?? null;

  const review = useMutation({
    mutationFn: async (v: { id: string; expectedVersion: number; decision: Decision; reason?: string }) => {
      // apiRequest throws ApiError on non-2xx (and auto-refreshes on 401 →
      // global logout/redirect if refresh fails).
      const res = await apiRequest("POST", `/api/annual-plan-applications/${v.id}/review`, {
        expectedVersion: v.expectedVersion,
        decision: v.decision,
        reason: v.reason && v.reason.trim() ? v.reason.trim() : undefined,
      });
      const body = await res.json().catch(() => null);
      return { body, decision: v.decision };
    },
    onSuccess: ({ body, decision }) => {
      toast({
        variant: decision === "approve" ? "success" : decision === "reject" ? "destructive" : "default",
        title:
          decision === "approve" ? tr("approved") : decision === "reject" ? tr("rejected") : tr("changesRequested"),
      });
      const nextDetail = body?.data ?? body;
      if (decision === "approve" && nextDetail?.application?.id) {
        qc.invalidateQueries({ queryKey: inboxKey });
        qc.setQueryData(
          ["/api/annual-plan-applications", nextDetail.application.id, "detail"],
          nextDetail,
        );
        qc.invalidateQueries({ queryKey: ["/api/annual-plan-applications", openId, "payment"] });
        setReason("");
        setReasonErr(false);
        return;
      }
      qc.invalidateQueries({ queryKey: inboxKey });
      setOpenId(null);
      setReason("");
      setReasonErr(false);
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) });
      // Re-sync so a 409 (STALE_VERSION / already-decided) can't loop on a stale
      // expectedVersion: refresh the open detail (fresh lockVersion + reviewStatus,
      // which hides the action buttons if it's no longer pending) and the inbox.
      detailQ.refetch();
      qc.invalidateQueries({ queryKey: inboxKey });
    },
  });

  const createPayment = useMutation({
    mutationFn: async () => {
      if (!openId) throw new Error("No annual plan application selected");
      const res = await apiRequest("POST", `/api/annual-plan-applications/${openId}/payment-session`);
      const j = await res.json();
      return (j?.data ?? j) as PaymentView;
    },
    onSuccess: (view) => {
      qc.setQueryData(["/api/annual-plan-applications", openId, "payment"], view);
      qc.invalidateQueries({ queryKey: ["/api/annual-plan-applications", openId, "payment"] });
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) });
    },
  });

  const confirmPayment = useMutation({
    mutationFn: async () => {
      if (!payment?.id) throw new Error("Payment QR has not been created");
      const res = await apiRequest("POST", `/api/dev/payment-orders/${payment.id}/confirm`);
      const j = await res.json();
      return j?.data ?? j;
    },
    onSuccess: () => {
      toast({
        variant: "success",
        title: isLo ? "ຊຳລະສຳເລັດ" : "Payment confirmed",
      });
      qc.invalidateQueries({ queryKey: ["/api/annual-plan-applications", openId, "payment"] });
      qc.invalidateQueries({ queryKey: ["/api/annual-plan-applications", openId, "detail"] });
      qc.invalidateQueries({ queryKey: ["/api/annual-plan-certificates/register"] });
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) });
    },
  });

  const submit = (decision: Decision) => {
    if (!detail) return;
    if (decision !== "approve" && reason.trim().length < 5) {
      setReasonErr(true);
      return;
    }
    setReasonErr(false);
    review.mutate({
      id: detail.application.id,
      expectedVersion: detail.application.lockVersion,
      decision,
      reason,
    });
  };

  const statusBadge = (status: string) => {
    const s = REVIEW_STATUS[status] ?? { lo: status, en: status, cls: "bg-slate-50 dark:bg-[#0f111a]0 hover:bg-slate-50 dark:bg-[#0f111a]0" };
    return <Badge className={s.cls} data-testid={`status-${status}`}>{isLo ? s.lo : s.en}</Badge>;
  };

  const closeDialog = () => {
    if (review.isPending) return;
    setOpenId(null);
    setReason("");
    setReasonErr(false);
  };

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-annual-plan-review"
      icon={ClipboardListIcon}
      title={<span data-testid="apr-title">{tr("title")}</span>}
      subtitle={tr("subtitle")}
      toolbar={(
        <>
          {rows.length > 0 && (
            <Badge variant="outline" data-testid="apr-count">{rows.length} {tr("pending")}</Badge>
          )}
          <Button
            variant="outline"
            onClick={() => inboxQ.refetch()}
            disabled={inboxQ.isFetching}
            data-testid="apr-refresh"
          >
            <RefreshCwIcon className={`h-4 w-4 mr-1 ${inboxQ.isFetching ? "animate-spin" : ""}`} />
            {tr("refresh")}
          </Button>
        </>
      )}
    >

        {inboxQ.isLoading && <Card className="p-6 text-muted-foreground">{tr("loading")}</Card>}
        {inboxQ.isError && <Card className="p-6 text-destructive" data-testid="apr-error">{tr("error")}</Card>}

        {!inboxQ.isLoading && !inboxQ.isError && (
          <Card className="p-0 overflow-hidden rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
            {rows.length === 0 ? (
              <div className="p-10 text-center text-muted-foreground" data-testid="apr-empty">{tr("empty")}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-[#64748b] dark:text-[#94a3b8]">
                      <th className="text-left py-2.5 px-4 text-xs font-medium">{tr("colCompany")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colYear")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colRev")}</th>
                      <th className="text-left py-2.5 px-3 text-xs font-medium">{tr("colSubmitted")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colStatus")}</th>
                      <th className="text-center py-2.5 px-3 text-xs font-medium">{tr("colAction")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#151827]"
                        data-testid={`apr-row-${r.id}`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-medium">{nameById[r.concessionProjectId] ?? `${isLo ? "ບໍລິສັດ" : "Company"} #${r.companyId}`}</div>
                          <div className="text-xs text-muted-foreground">
                            {isLo ? "ສຳປະທານ" : "Concession"} #{r.concessionProjectId}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">{r.planYear}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{r.currentRevisionNo}</td>
                        <td className="py-3 px-3 text-muted-foreground whitespace-nowrap">{fmtWhen(r.submittedAt)}</td>
                        <td className="py-3 px-3 text-center">{statusBadge(r.reviewStatus)}</td>
                        <td className="py-3 px-3 text-center">
                          <Button
                            size="sm"
                            onClick={() => { setOpenId(r.id); setReason(""); setReasonErr(false); }}
                            data-testid={`apr-review-${r.id}`}
                          >
                            {tr("review")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}

      {/* Detail + review dialog */}
      <Dialog open={!!openId} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="apr-detail-dialog">
          <DialogHeader>
            <DialogTitle>{tr("detailTitle")}</DialogTitle>
            <DialogDescription>
              {detail
                ? `${nameById[detail.application.concessionProjectId] ?? `${isLo ? "ບໍລິສັດ" : "Company"} #${detail.application.companyId}`} · ${isLo ? "ປີ" : "Year"} ${detail.application.planYear}`
                : detailQ.isError
                  ? tr("detailLoadFailed")
                  : tr("loadingDetail")}
            </DialogDescription>
          </DialogHeader>

          {detailQ.isLoading && <div className="py-8 text-center text-muted-foreground">{tr("loadingDetail")}</div>}
          {detailQ.isError && (
            <div className="py-8 text-center space-y-3" data-testid="apr-detail-error">
              <p className="text-sm text-destructive">{tr("detailLoadFailed")}</p>
              <Button variant="outline" size="sm" onClick={() => detailQ.refetch()}>
                <RefreshCwIcon className="h-4 w-4 mr-1" />
                {tr("retry")}
              </Button>
            </div>
          )}

          {detail && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {statusBadge(detail.application.reviewStatus)}
                <span className="text-muted-foreground">
                  {isLo ? "ສະບັບ" : "Rev"} {detail.application.currentRevisionNo}
                </span>
                <span className="text-muted-foreground">· {fmtWhen(detail.application.submittedAt)}</span>
              </div>

              {/* Flow-01 three-lane approval board + 4-step workflow tracker.
                  This is the diagram visualization (On-Click vs Auto, per-lane
                  status, version history + audit trail). The interactive
                  department actuators live in the reason + button row below. */}
              <AnnualPlanLaneBoard detail={detail} payment={payment} isLo={isLo} />

              {/* Allocations */}
              <div>
                <div className="font-medium mb-2">{tr("allocations")}</div>
                <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-[#64748b] dark:text-[#94a3b8] bg-[#f8faff] dark:bg-[#151827]">
                        <th className="text-left py-2 px-3 text-xs">{tr("mineral")}</th>
                        <th className="text-left py-2 px-3 text-xs">{tr("period")}</th>
                        <th className="text-right py-2 px-3 text-xs">{tr("requested")}</th>
                        <th className="text-left py-2 px-3 text-xs">{tr("unit")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.allocations.map((a) => (
                        <tr key={a.id} className="border-b last:border-0 border-[#f1f5f9] dark:border-[#1e293b]" data-testid={`apr-alloc-${a.id}`}>
                          <td className="py-2 px-3 font-medium">{a.mineralLabel || a.mineralNormalized}</td>
                          <td className="py-2 px-3 text-muted-foreground">{a.periodId}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{fmtQty(a.requestedQuantity)}</td>
                          <td className="py-2 px-3 text-muted-foreground">{a.unit}</td>
                        </tr>
                      ))}
                      {detail.allocations.length === 0 && (
                        <tr><td colSpan={4} className="py-3 px-3 text-center text-muted-foreground">—</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Review reason — required for reject / request-changes. The
                  department action buttons live in the lane board above (they
                  read this field via the shared submit() handler). */}
              {detail.application.reviewStatus === "pending_review" ? (
                <div className="border-t pt-4 space-y-3">
                  <div>
                    <Label htmlFor="apr-reason" className="text-sm">{tr("reasonLabel")}</Label>
                    <Textarea
                      id="apr-reason"
                      value={reason}
                      onChange={(e) => { setReason(e.target.value); if (reasonErr) setReasonErr(false); }}
                      placeholder={tr("reasonHint")}
                      rows={2}
                      className="mt-1"
                      data-testid="apr-reason"
                    />
                    {reasonErr && <p className="text-xs text-destructive mt-1" data-testid="apr-reason-err">{tr("reasonRequired")}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <Button
                      variant="outline"
                      className="border-sky-300 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950"
                      disabled={review.isPending}
                      onClick={() => submit("request_changes")}
                      data-testid="apr-action-request_changes"
                    >
                      <PenLineIcon className="h-4 w-4 mr-1" />
                      {tr("requestChanges")}
                    </Button>
                    <Button
                      variant="outline"
                      className="border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                      disabled={review.isPending}
                      onClick={() => submit("reject")}
                      data-testid="apr-action-reject"
                    >
                      <XCircleIcon className="h-4 w-4 mr-1" />
                      {tr("reject")}
                    </Button>
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      disabled={review.isPending}
                      onClick={() => submit("approve")}
                      data-testid="apr-action-approve"
                    >
                      <CheckCircle2Icon className="h-4 w-4 mr-1" />
                      {tr("approve")}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {detail.application.reviewStatus === "approved" && (
                    <WorkflowPaymentStepCard
                      title="Annual Plan fee"
                      providerLabel={isLo ? "Payment API" : "Payment API"}
                      providerBadge="DEV"
                      status={payment?.status ?? "not_created"}
                      amount={payment?.amount ?? null}
                      currency={payment?.currency ?? "LAK"}
                      reference={payment?.id ?? null}
                      paidAt={payment?.paidAt ?? null}
                      qrValue={payment?.qrPayload ?? null}
                      language={isLo ? "lo" : "en"}
                      description={
                        isLo
                          ? "ຫຼັງອະນຸມັດແຜນປະຈຳປີ ບໍລິສັດຕ້ອງສ້າງ QR ແລະ ຊຳລະຄ່າທຳນຽມກ່ອນ. ເມື່ອ paid ແລ້ວ ລະບົບຈະລົງລາຍເຊັນ/ປະທັບຕາລັດຖະມົນຕີກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ ໃນໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ."
                          : "After annual plan approval, the company must generate QR and pay the annual fee first. Once paid, the system applies the Minister of Industry and Commerce signature/stamp to the annual quota-plan approval document."
                      }
                      generateAction={{
                        onClick: () => createPayment.mutate(),
                        loading: createPayment.isPending,
                        disabled: createPayment.isPending || payment?.status === "paid",
                        testId: "apr-payment-generate",
                      }}
                      checkAction={{
                        onClick: () => paymentQ.refetch(),
                        loading: paymentQ.isFetching,
                        testId: "apr-payment-check",
                      }}
                      simulateAction={{
                        onClick: () => confirmPayment.mutate(),
                        loading: confirmPayment.isPending,
                        disabled: !payment?.id || payment.status === "paid",
                        testId: "apr-payment-confirm",
                      }}
                    />
                  )}
                  {detail.application.decisionReason && (
                    <div className="border-t pt-4 text-sm">
                      <span className="text-muted-foreground">{tr("reasonLabel")}: </span>
                      {detail.application.decisionReason}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </WorkflowAdminPageShell>
  );
}

export default AnnualPlanReviewPage;
