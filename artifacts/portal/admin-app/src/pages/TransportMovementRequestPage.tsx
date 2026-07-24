import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TruckIcon, PlusIcon, RefreshCwIcon, SendIcon, PencilIcon } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { Input } from "@admin/components/ui/input";
import { Badge } from "@admin/components/ui/badge";
import { Skeleton } from "@admin/components/ui/skeleton";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import { apiJson, fetchAllPages, toDisplayNumber, formatDate } from "@admin/lib/companyCompliance";
import { WorkflowPaymentStepCard } from "@admin/components/workflow/WorkflowPaymentStepCard";

// ── API shapes (Flow 04 /api/transport-movement-requests) ───────────────────
interface RequestRow {
  id: string;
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
  sales_plan_id: number | null;
  scenario_outcome: string | null;
  held_qty: string | number | null;
  // Latest gov review outcome (present when a request was reviewed).
  review_decision: string | null;
  review_note: string | null;
  // Post-acceptance direct-permit fiscal state.
  payment_order_id: string | null;
  permit_id: string | null;
  tax_amount: string | number | null;
  tax_currency: string | null;
  tax_status: string | null;
  tax_paid_at: string | null;
  lock_version: number;
  created_at: string;
}
interface PlanRow {
  id: number;
  mineralType?: string | null;
  mineral_type?: string | null;
  unit?: string | null;
  qtyTotal?: string | number | null;
  qty_total?: string | number | null;
  year?: number | null;
}

const planMineral = (p: PlanRow) => p.mineralType ?? p.mineral_type ?? "";
const planUnit = (p: PlanRow) => p.unit ?? "";
const planQty = (p: PlanRow) => p.qtyTotal ?? p.qty_total ?? null;

// The E-Permit is minted asynchronously by the outbox worker after the tax is
// paid. Fast-poll for it, but only for a bounded window — if it never lands (e.g.
// a mis-seeded env with no signer, so the job dead-letters) we must stop hammering
// the endpoint and show a "delayed" state instead of an eternal "issuing…".
const PERMIT_ISSUE_WINDOW_MS = 120_000;
const isPermitIssuing = (r: RequestRow): boolean =>
  r.status === "accepted" && r.scenario_outcome === "direct_permit" && r.tax_status === "paid" && !r.permit_id;
const permitIssuingRecently = (r: RequestRow): boolean => {
  if (!isPermitIssuing(r)) return false;
  const t = r.tax_paid_at ? Date.parse(r.tax_paid_at) : NaN;
  return Number.isNaN(t) || Date.now() - t < PERMIT_ISSUE_WINDOW_MS;
};

export default function TransportMovementRequestPage() {
  const { language } = useLanguage();
  const tr = (lo: string, en: string) => (language === "lo" ? lo : en);
  const { toast } = useToast();
  const { companyName } = useMyCompany();
  const qc = useQueryClient();

  const [salesPlanId, setSalesPlanId] = useState("");
  const [mineral, setMineral] = useState("");
  const [unit, setUnit] = useState("");
  const [quantity, setQuantity] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [route, setRoute] = useState("");
  const [transportMode, setTransportMode] = useState("truck");
  // If create succeeds but submit fails, remember the draft so a retry SUBMITS it
  // (instead of creating a second draft). Cleared on success or a material edit.
  const [pendingDraft, setPendingDraft] = useState<{ id: string; version: number } | null>(null);
  // When set, the top form is EDITING an existing request (a changes_requested /
  // draft row loaded via "Edit") rather than creating a new one. On save it PATCHes
  // that request then resubmits it, instead of creating a fresh draft.
  const [reviseId, setReviseId] = useState<string | null>(null);
  const [reviseNote, setReviseNote] = useState<string | null>(null);
  // The lock_version the row was LOADED from — used as the PATCH expectedVersion so
  // a concurrent same-company edit is rejected (409) instead of silently overwritten.
  const [reviseVersion, setReviseVersion] = useState<number>(0);
  // If the PATCH succeeded but the submit failed, remember the post-PATCH version so
  // a retry only re-submits (never re-PATCHes with a now-stale version).
  const [pendingResubmit, setPendingResubmit] = useState<{ id: string; version: number } | null>(null);

  const plansQ = useQuery<PlanRow[]>({
    queryKey: ["/api/quota-sales", "for-movement"],
    // fetchAllPages walks pagination (the API clamps pageSize to 100) — a single
    // apiJson() would return only the first 20 plans and hide the rest.
    queryFn: () => fetchAllPages<PlanRow>("/api/quota-sales"),
    staleTime: 60_000,
  });
  const plans = plansQ.data ?? [];

  const mineQ = useQuery<RequestRow[]>({
    queryKey: ["/api/transport-movement-requests", "mine"],
    queryFn: async () => {
      const r = await apiJson<{ data?: RequestRow[] } | RequestRow[]>("/api/transport-movement-requests");
      return Array.isArray(r) ? r : r.data ?? [];
    },
    // Poll fast ONLY for a bounded window after payment while a permit is being
    // minted (so a never-issued permit can't poll every 3s forever); otherwise idle
    // at 30s. Background too, so the "issuing…" → "issued" flip lands even if the
    // user switched tabs — but the window bound keeps a stuck row from draining the
    // backgrounded tab indefinitely.
    refetchInterval: (q) => {
      const rows = (q.state.data as RequestRow[] | undefined) ?? [];
      return rows.some(permitIssuingRecently) ? 3000 : 30000;
    },
    refetchIntervalInBackground: true,
  });
  const mine = mineQ.data ?? [];

  // Picking a plan pre-fills mineral+unit (the scenario resolves on the request).
  // A material edit discards any pending draft so a fresh one is created.
  const onPickPlan = (id: string) => {
    setSalesPlanId(id);
    setPendingDraft(null);
    const p = plans.find((x) => String(x.id) === id);
    if (p) {
      setMineral(planMineral(p));
      setUnit(planUnit(p));
    }
  };
  const onQuantity = (v: string) => { setQuantity(v); setPendingDraft(null); };

  const resetForm = () => {
    setSalesPlanId(""); setMineral(""); setUnit(""); setQuantity("");
    setOrigin(""); setDestination(""); setRoute(""); setTransportMode("truck");
    setPendingDraft(null);
  };
  // Load a changes_requested / draft row into the top form to edit + resubmit it.
  const enterEdit = (r: RequestRow) => {
    // Don't silently clobber unsaved create-mode input: confirm before discarding it.
    const dirtyCreate =
      !reviseId &&
      !!(salesPlanId || quantity || mineral.trim() || origin.trim() || destination.trim() || route.trim());
    if (
      dirtyCreate &&
      typeof window !== "undefined" &&
      !window.confirm(
        tr(
          "ຟອມມີຂໍ້ມູນທີ່ຍັງບໍ່ໄດ້ບັນທຶກ. ລຶບຖິ້ມ ແລ້ວແກ້ໄຂຄຳຮ້ອງນີ້ບໍ?",
          "The form has unsaved input. Discard it and edit this request instead?",
        )
      )
    ) {
      return;
    }
    setReviseId(r.id);
    setReviseNote(r.review_note ?? null);
    setReviseVersion(r.lock_version);
    setPendingDraft(null);
    setPendingResubmit(null);
    setSalesPlanId(r.sales_plan_id != null ? String(r.sales_plan_id) : "");
    setMineral(r.mineral ?? "");
    setUnit(r.unit ?? "");
    setQuantity(r.quantity != null ? String(r.quantity) : "");
    setOrigin(r.origin ?? "");
    setDestination(r.destination ?? "");
    setRoute(r.route ?? "");
    setTransportMode(r.transport_mode ?? "truck");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const exitEdit = () => { setReviseId(null); setReviseNote(null); setPendingResubmit(null); resetForm(); };

  const STATUS: Record<string, { cls: string; lo: string; en: string }> = {
    draft: { cls: "bg-muted text-muted-foreground border-border", lo: "ຮ່າງ", en: "Draft" },
    submitted: { cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30", lo: "ສົ່ງແລ້ວ", en: "Submitted" },
    accepted: { cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30", lo: "ອະນຸມັດ", en: "Accepted" },
    rejected: { cls: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30", lo: "ປະຕິເສດ", en: "Rejected" },
    changes_requested: { cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30", lo: "ຂໍໃຫ້ແກ້ໄຂ", en: "Changes requested" },
    cancelled: { cls: "bg-slate-500/15 text-slate-500 border-slate-500/30", lo: "ຍົກເລີກ", en: "Cancelled" },
  };
  const StatusBadge = ({ s }: { s: string }) => (
    <Badge variant="outline" className={`${STATUS[s]?.cls ?? ""} font-medium`}>{tr(STATUS[s]?.lo ?? s, STATUS[s]?.en ?? s)}</Badge>
  );

  const valid = useMemo(
    () => Number(salesPlanId) > 0 && Number(quantity) > 0 && origin.trim() && destination.trim(),
    [salesPlanId, quantity, origin, destination],
  );

  const invalidateMine = () => qc.invalidateQueries({ queryKey: ["/api/transport-movement-requests", "mine"] });

  // Shared payload of the editable business fields (create + revise send the same).
  const formPayload = () => ({
    salesPlanId: Number(salesPlanId),
    quantity: Number(quantity),
    mineral: mineral.trim() || null,
    unit: unit.trim() || null,
    origin: origin.trim(),
    destination: destination.trim(),
    destinationType: "export_checkpoint",
    route: route.trim() || null,
    transportMode: transportMode.trim() || null,
  });

  const create = useMutation({
    mutationFn: async () => {
      // EDIT + RESUBMIT: PATCH the edited fields onto an existing request, then
      // resubmit it. The PATCH's expectedVersion is the version the form was LOADED
      // from (reviseVersion) — NOT a fresh re-read — so a concurrent same-company
      // edit is rejected (409) instead of silently overwritten. If a prior attempt
      // already PATCHed (submit then failed), skip the PATCH and only re-submit,
      // using the remembered post-PATCH version so the retry can't 409 on staleness.
      if (reviseId) {
        let versionForSubmit: number;
        if (pendingResubmit && pendingResubmit.id === reviseId) {
          versionForSubmit = pendingResubmit.version;
        } else {
          const patched = await apiJson<{ request: { lock_version: number } }>(
            `/api/transport-movement-requests/${encodeURIComponent(reviseId)}`,
            { method: "PATCH", json: { ...formPayload(), expectedVersion: reviseVersion } },
          );
          versionForSubmit = patched.request.lock_version ?? reviseVersion + 1;
          setPendingResubmit({ id: reviseId, version: versionForSubmit });
        }
        const submitted = await apiJson<{ request: { status: string; scenario_outcome: string | null } }>(
          `/api/transport-movement-requests/${encodeURIComponent(reviseId)}/submit`,
          { method: "POST", json: { expectedVersion: versionForSubmit } },
        );
        return submitted.request;
      }
      // Resume a draft stranded by a prior submit failure instead of creating a
      // second one; else create a fresh draft. Then submit (scenario + capacity).
      let id = pendingDraft?.id;
      let version = pendingDraft?.version ?? 0;
      if (!id) {
        const created = await apiJson<{ request: { id: string; lock_version: number } }>(
          "/api/transport-movement-requests",
          { method: "POST", json: formPayload() },
        );
        id = created.request.id;
        version = created.request.lock_version ?? 0;
        setPendingDraft({ id, version }); // remember it BEFORE submit so a failure is resumable
      }
      const submitted = await apiJson<{ request: { status: string; scenario_outcome: string | null } }>(
        `/api/transport-movement-requests/${encodeURIComponent(id)}/submit`,
        { method: "POST", json: { expectedVersion: version } },
      );
      return submitted.request;
    },
    onSuccess: (req) => {
      const wasRevise = reviseId != null;
      toast({
        title: wasRevise ? tr("ສົ່ງຄືນຄຳຮ້ອງແລ້ວ", "Request resubmitted") : tr("ສົ່ງຄຳຮ້ອງແລ້ວ", "Request submitted"),
        description: req?.scenario_outcome ? tr(`ສະຖານະການ: ${req.scenario_outcome}`, `Scenario: ${req.scenario_outcome}`) : undefined,
      });
      setReviseId(null); setReviseNote(null); setPendingResubmit(null);
      resetForm();
      invalidateMine();
    },
    onError: (e) => {
      const msg = (e as Error)?.message || "";
      // A resubmit whose success response was lost re-fires and 409s because the row
      // already left the editable set — which means the earlier attempt DID commit.
      // Treat that as success rather than trapping the user in a "failed" retry loop.
      if (reviseId && /from status '(submitted|accepted|rejected|cancelled)'/.test(msg)) {
        toast({ title: tr("ສົ່ງຄືນຄຳຮ້ອງແລ້ວ", "Request resubmitted") });
        setReviseId(null); setReviseNote(null); setPendingResubmit(null);
        resetForm();
        invalidateMine();
        return;
      }
      // Surface the stranded draft immediately (it may already be in the list).
      toast({
        variant: "destructive",
        title: reviseId ? tr("ສົ່ງຄືນບໍ່ສຳເລັດ", "Resubmit failed") : tr("ສົ່ງບໍ່ສຳເລັດ", "Submit failed"),
        description: msg,
      });
      invalidateMine();
    },
  });

  // Per-draft recovery for any stranded draft in the list: submit or cancel it.
  const rowAction = useMutation({
    mutationFn: async (v: { id: string; version: number; action: "submit" | "cancel" }) =>
      apiJson(`/api/transport-movement-requests/${encodeURIComponent(v.id)}/${v.action}`, {
        method: "POST",
        json: { expectedVersion: v.version },
      }),
    onSuccess: (_d, v) => {
      toast({ title: v.action === "submit" ? tr("ສົ່ງແລ້ວ", "Submitted") : tr("ຍົກເລີກແລ້ວ", "Cancelled") });
      if (pendingDraft?.id === v.id) setPendingDraft(null);
      invalidateMine();
    },
    onError: (e) => { toast({ variant: "destructive", title: tr("ດຳເນີນການບໍ່ສຳເລັດ", "Action failed"), description: (e as Error)?.message }); invalidateMine(); },
  });

  // Map the backend's terse error codes/messages to something a company user can
  // act on (apiJson keeps only payload.message||payload.error, so we match text).
  const friendlyFiscalError = (raw: string): string => {
    const m = (raw || "").toLowerCase();
    if (m.includes("not_found") || m.includes("dev_confirm"))
      return tr("ການຊຳລະທົດລອງບໍ່ເປີດໃຊ້ໃນສະພາບແວດລ້ອມນີ້", "Dev payment isn't enabled in this environment");
    if (m.includes("config_missing") || m.includes("no published"))
      return tr("ຍັງບໍ່ໄດ້ຕັ້ງຄ່າສູດຄິດໄລ່ພາສີ — ຕິດຕໍ່ຜູ້ດູແລ", "The tax formula isn't configured yet — contact an administrator");
    if (m.includes("no_transport_tax_order"))
      return tr("ຕ້ອງປະເມີນພາສີກ່ອນຊຳລະ", "Assess the tax before paying");
    if (m.includes("not_accepted"))
      return tr("ຄຳຮ້ອງຍັງບໍ່ໄດ້ຮັບການອະນຸມັດ", "The request isn't accepted yet");
    if (m.includes("not_direct_permit") || m.includes("not_applicable"))
      return tr("ພາສີນີ້ບໍ່ນຳໃຊ້ກັບຄຳຮ້ອງນີ້", "This tax doesn't apply to this request");
    if (m.includes("forbidden"))
      return tr("ບໍ່ມີສິດດຳເນີນການນີ້", "You aren't permitted to do this");
    return tr("ດຳເນີນການບໍ່ສຳເລັດ ລອງໃໝ່ອີກຄັ້ງ", "The action couldn't be completed — please try again");
  };

  // Post-acceptance fiscal actions on a direct_permit request: assess the
  // transport-authorization tax, then dev-confirm payment (the outbox worker then
  // mints the E-Permit — the fast-poll refetchInterval picks up permit_id).
  const fiscalAction = useMutation({
    mutationFn: async (v: { id: string; action: "assess-tax" | "tax/dev-confirm" }) =>
      apiJson(`/api/transport-movement-requests/${encodeURIComponent(v.id)}/${v.action}`, { method: "POST" }),
    onSuccess: (_d, v) => {
      toast({
        title: v.action === "assess-tax"
          ? tr("ປະເມີນພາສີແລ້ວ", "Tax assessed")
          : tr("ຊຳລະແລ້ວ — ກຳລັງອອກໃບອະນຸຍາດ", "Paid — issuing permit"),
      });
      invalidateMine();
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("ດຳເນີນການບໍ່ສຳເລັດ", "Action failed"), description: friendlyFiscalError((e as Error)?.message) });
      invalidateMine();
    },
  });

  return (
    <div className="pt-[64px] p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TruckIcon className="h-6 w-6 text-primary" />
            {tr("ຄຳຮ້ອງຂໍເຄື່ອນຍ້າຍແຮ່ (Flow 04)", "Transport Movement Requests (Flow 04)")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {companyName ? `${companyName} · ` : ""}
            {tr("ສ້າງ ແລະ ສົ່ງຄຳຮ້ອງເຄື່ອນຍ້າຍ → ລໍຖ້າລັດຖະບານທົບທວນ", "Create + submit a movement request → awaits government review")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries({ queryKey: ["/api/transport-movement-requests", "mine"] })} disabled={mineQ.isFetching}>
          <RefreshCwIcon className={`h-4 w-4 mr-1.5 ${mineQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ໂຫຼດຄືນ", "Refresh")}
        </Button>
      </div>

      {/* Create / edit form */}
      <Card className={`p-4 space-y-3 ${reviseId ? "border-amber-500/40 ring-1 ring-amber-500/20" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-semibold flex items-center gap-2">
            <PlusIcon className="h-4 w-4 text-primary" />
            {reviseId ? tr(`ແກ້ໄຂ ແລະ ສົ່ງຄືນ #${reviseId.slice(0, 8)}`, `Edit & resubmit #${reviseId.slice(0, 8)}`) : tr("ຄຳຮ້ອງໃໝ່", "New request")}
          </div>
          {reviseId && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={exitEdit} disabled={create.isPending}>
              {tr("ຍົກເລີກການແກ້ໄຂ", "Cancel edit")}
            </Button>
          )}
        </div>
        {reviseId && (
          <div className="text-xs rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-2">
            <span className="font-medium">{tr("ເຫດຜົນຈາກຜູ້ທົບທວນ", "Reviewer note")}: </span>
            {reviseNote?.trim() ? reviseNote : tr("(ບໍ່ມີໝາຍເຫດ)", "(no note provided)")}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="text-xs text-muted-foreground">{tr("ແຜນຈຳໜ່າຍ (Sales plan)", "Sales plan")}</label>
            {plansQ.isLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : plans.length > 0 ? (
              <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={salesPlanId} onChange={(e) => onPickPlan(e.target.value)}>
                <option value="">{tr("— ເລືອກແຜນ —", "— select a plan —")}</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>#{p.id} · {planMineral(p) || "—"} · {toDisplayNumber(planQty(p))} {planUnit(p)}</option>
                ))}
              </select>
            ) : (
              <Input type="number" placeholder={tr("ໃສ່ລະຫັດແຜນ (ເຊັ່ນ 1)", "Sales plan ID (e.g. 1)")} value={salesPlanId} onChange={(e) => { setSalesPlanId(e.target.value); setPendingDraft(null); }} />
            )}
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ແຮ່ທາດ", "Mineral")}</label>
            <Input value={mineral} onChange={(e) => setMineral(e.target.value)} placeholder={tr("ແຮ່ທາດ", "Mineral")} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ປະລິມານ", "Quantity")}{unit ? ` (${unit})` : ""}</label>
            <Input type="number" value={quantity} onChange={(e) => onQuantity(e.target.value)} placeholder="0" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ຕົ້ນທາງ", "Origin")}</label>
            <Input value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder={tr("ຕົ້ນທາງ", "Origin")} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ປາຍທາງ (ດ່ານສົ່ງອອກ)", "Destination (export checkpoint)")}</label>
            <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={tr("ດ່ານ", "Checkpoint")} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ເສັ້ນທາງ", "Route")}</label>
            <Input value={route} onChange={(e) => setRoute(e.target.value)} placeholder="LPB → SVK" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{tr("ຮູບແບບຂົນສົ່ງ", "Transport mode")}</label>
            <Input value={transportMode} onChange={(e) => setTransportMode(e.target.value)} placeholder="truck" />
          </div>
        </div>
        <Button className="w-full" disabled={!valid || create.isPending} onClick={() => create.mutate()}>
          <SendIcon className="h-4 w-4 mr-1.5" />
          {create.isPending
            ? tr("ກຳລັງສົ່ງ…", "Submitting…")
            : reviseId
              ? tr("ບັນທຶກ ແລະ ສົ່ງຄືນ", "Save & resubmit")
              : tr("ສ້າງ ແລະ ສົ່ງຄຳຮ້ອງ", "Create & submit")}
        </Button>
      </Card>

      {/* My requests */}
      <Card className="p-4 space-y-3">
        <div className="text-sm font-semibold">{tr("ຄຳຮ້ອງຂອງຂ້ອຍ", "My requests")}</div>
        {mineQ.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : mineQ.isError ? (
          <Card className="p-3 text-sm text-red-600 dark:text-red-400 border-red-500/30">
            {tr("ໂຫຼດຄຳຮ້ອງບໍ່ໄດ້", "Couldn't load your requests.")}
          </Card>
        ) : mine.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8">{tr("ຍັງບໍ່ມີຄຳຮ້ອງ — ສ້າງອັນໃໝ່ຂ້າງເທິງ", "No requests yet — create one above.")}</div>
        ) : (
          <div className="space-y-2">
            {mine.map((r) => {
              const isDraft = r.status === "draft";
              const isReturned = r.status === "changes_requested";
              const showReason =
                (r.status === "changes_requested" || r.status === "rejected") &&
                (r.review_note != null || r.review_decision != null);
              const editingThis = reviseId === r.id;
              // Post-acceptance direct-permit fiscal lane (assess tax → pay → permit).
              const isAcceptedDirect = r.status === "accepted" && r.scenario_outcome === "direct_permit";
              const permitIssued = !!r.permit_id;
              const taxPaid = r.tax_status === "paid";
              const hasTaxOrder = r.tax_amount != null;
              const issuingRecently = permitIssuingRecently(r);
              return (
                <div key={r.id} className="rounded-md border p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <TruckIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm">{r.mineral ?? "—"} · {toDisplayNumber(r.quantity)} {r.unit ?? ""}</div>
                      <div className="text-xs text-muted-foreground">
                        {(r.origin ?? "—")} → {(r.destination ?? "—")}
                        {r.scenario_outcome ? ` · ${r.scenario_outcome}` : ""}
                        {r.created_at ? ` · ${formatDate(r.created_at)}` : ""}
                      </div>
                    </div>
                    <StatusBadge s={r.status} />
                  </div>

                  {showReason && (
                    <div className={`text-xs rounded-md border px-2.5 py-2 ${
                      r.status === "rejected"
                        ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    }`}>
                      <span className="font-medium">{tr("ເຫດຜົນຈາກຜູ້ທົບທວນ", "Reviewer note")}: </span>
                      {r.review_note?.trim() ? r.review_note : tr("(ບໍ່ມີໝາຍເຫດ)", "(no note provided)")}
                    </div>
                  )}

                  {/* Accepted direct-permit fiscal lane: assess the authorization
                      tax → pay (dev) → the outbox worker mints the E-Permit. */}
                  {isAcceptedDirect && (
                    <WorkflowPaymentStepCard
                      title="Transport authorization tax"
                      providerLabel={tr("Payment API", "Payment API")}
                      providerBadge="DEV"
                      status={permitIssued || taxPaid ? "paid" : hasTaxOrder ? String(r.tax_status || "pending") : "not_created"}
                      amount={r.tax_amount ?? null}
                      currency={r.tax_currency ?? "LAK"}
                      reference={r.permit_id ?? r.payment_order_id ?? r.id}
                      paidAt={r.tax_paid_at ? formatDate(r.tax_paid_at) : null}
                      qrValue={String(r.payment_order_id || r.id)}
                      language={language === "en" ? "en" : "lo"}
                      description={
                        permitIssued
                          ? tr("ຊຳລະແລ້ວ ແລະ E-Permit ອອກແລ້ວ", "Paid and E-Permit issued")
                          : taxPaid && issuingRecently
                            ? tr("ຊຳລະພາສີແລ້ວ · ກຳລັງອອກໃບອະນຸຍາດ", "Tax paid · issuing permit")
                            : tr(
                                "ປະເມີນພາສີ → ສ້າງ QR → ຈຳລອງຊຳລະໃນ dev → ລະບົບອອກ E-Permit",
                                "Assess tax → generate QR → simulate payment in dev → system issues E-Permit",
                              )
                      }
                      generateAction={
                        !hasTaxOrder
                          ? {
                              loading: fiscalAction.isPending,
                              disabled: fiscalAction.isPending,
                              onClick: () => fiscalAction.mutate({ id: r.id, action: "assess-tax" }),
                            }
                          : null
                      }
                      checkAction={{
                        disabled: mineQ.isFetching,
                        onClick: invalidateMine,
                      }}
                      simulateAction={
                        hasTaxOrder && !taxPaid && !permitIssued
                          ? {
                              loading: fiscalAction.isPending,
                              disabled: fiscalAction.isPending,
                              onClick: () => fiscalAction.mutate({ id: r.id, action: "tax/dev-confirm" }),
                            }
                          : null
                      }
                    />
                  )}

                  {/* draft: recover a stranded draft (create-ok / submit-failed).
                      changes_requested: respond to the review — edit or resubmit. */}
                  {(isDraft || isReturned) && !editingThis && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isReturned && (
                        <Button size="sm" variant="outline" disabled={create.isPending || rowAction.isPending}
                          onClick={() => enterEdit(r)}>
                          <PencilIcon className="h-3.5 w-3.5 mr-1" />{tr("ແກ້ໄຂ", "Edit")}
                        </Button>
                      )}
                      <Button size="sm" variant={isReturned ? "ghost" : "outline"} disabled={rowAction.isPending || create.isPending}
                        onClick={() => rowAction.mutate({ id: r.id, version: r.lock_version, action: "submit" })}>
                        <SendIcon className="h-3.5 w-3.5 mr-1" />{isReturned ? tr("ສົ່ງຄືນຕາມເດີມ", "Resubmit as-is") : tr("ສົ່ງ", "Submit")}
                      </Button>
                      <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={rowAction.isPending || create.isPending}
                        onClick={() => rowAction.mutate({ id: r.id, version: r.lock_version, action: "cancel" })}>
                        {tr("ຍົກເລີກ", "Cancel")}
                      </Button>
                    </div>
                  )}
                  {editingThis && (
                    <div className="text-xs text-amber-600 dark:text-amber-400">
                      {tr("ກຳລັງແກ້ໄຂຢູ່ຟອມຂ້າງເທິງ ↑", "Editing in the form above ↑")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
