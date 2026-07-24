import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";

type WorkflowEmbedPageProps = { embedded?: boolean };
import {
  AlertTriangleIcon,
  FileTextIcon,
  QrCodeIcon,
  SearchIcon,
  ShieldCheckIcon,
  TruckIcon,
  RefreshCwIcon,
  LogInIcon,
  ClipboardCheckIcon,
  LogOutIcon,
  MapPinIcon,
  UserPlusIcon,
  XCircleIcon,
} from "lucide-react";

// ── API shapes (from GET /api/checkpoint-clearances/*) ──────────────────────
type ClearanceStatus = "approaching" | "awaiting_vehicle" | "arrived" | "inspecting" | "held" | "export_cleared" | "export_exited";
interface InboxRow {
  id: string;
  manifest_id: string;
  checkpoint_id: string | null;
  status: ClearanceStatus;
  attempt_no: number | null;
  hold_reason: string | null;
  arrived_at: string | null;
  cleared_at: string | null;
  updated_at: string | null;
}
interface ClearanceRow extends InboxRow {
  lock_version: number;
  exited_at: string | null;
}
interface ClearanceEvent { action: string; actor_user_id: number | null; occurred_at: string | null; payload: unknown }
interface Assignment { id: string; checkpoint_id: string; active: boolean; shift_start: string | null; shift_end: string | null }
interface AdminAssignment extends Assignment {
  officer_user_id: number;
  capability: string | null;
  reason: string | null;
  assigned_by_user_id: number | null;
  created_at: string | null;
}
interface TemplateItem { key: string; labelEn: string; labelLao: string; required: boolean; inputType: string; blocksClearanceOnFail: boolean }
interface CheckpointDossier {
  manifest: {
    id: string;
    plate: string | null;
    mineral: string | null;
    declaredWeight: string | number | null;
    checkpointId: string | null;
    status: string | null;
    movementStatus: string | null;
    originType: string | null;
    destinationType: string | null;
  };
  scenario: { outcome: string | null; ruleKey: string | null } | null;
  qualityRequirementStatus: "required" | "not_required" | "unknown";
  salesDeclaration: { id?: string; status?: string | null; approval_status?: string | null; volume?: string | number | null } | null;
  movementCase: { legalStatus: string | null; fiscalStatus: string | null; physicalStatus: string | null } | null;
  ePermit: {
    document_number?: string | null;
    status?: string | null;
    signer_name?: string | null;
    signer_role?: string | null;
    issued_at?: string | null;
    revoked_at?: string | null;
  } | null;
  tax: { amount?: string | number | null; paymentStatus?: string | null } | null;
  clearance: { status?: ClearanceStatus | string | null; attemptNo?: number | null; holdReason?: string | null } | null;
  advisoryAlerts: Array<{ severity?: string | null; rule_key?: string | null; status?: string | null; last_observed_at?: string | null }>;
}

type Answer = "pass" | "fail" | "na";
type AnswerState = Record<string, { result: Answer; notes: string; evidenceHash: string }>;

const EMPTY_CHECKPOINT_CLEARANCES: InboxRow[] = [];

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
const uuid = () => (globalThis.crypto?.randomUUID?.() ?? `k-${Date.now()}-${Math.round(Math.random() * 1e9)}`);

export function Flow06CheckpointClearancePage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const tr = (lo: string, en: string) => (language === "lo" ? lo : en);
  const { toast } = useToast();
  const qc = useQueryClient();
  const initialDossierToken = useMemo(
    () => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("token") ?? ""),
    [],
  );
  const [openManifest, setOpenManifest] = useState<string | null>(null);
  const [arrivalManifest, setArrivalManifest] = useState("");
  const [arrivalCheckpoint, setArrivalCheckpoint] = useState("");
  const [answers, setAnswers] = useState<AnswerState>({});
  const [dossierToken, setDossierToken] = useState(initialDossierToken);
  const [submittedDossierToken, setSubmittedDossierToken] = useState(initialDossierToken.trim());
  const [assignmentForm, setAssignmentForm] = useState({
    officerUserId: "",
    checkpointId: "",
    shiftStart: "",
    shiftEnd: "",
    capability: "release",
    reason: "",
  });

  const meQ = useQuery<{ assignments: Assignment[] }>({ queryKey: ["/api/checkpoint-officer-assignments/me"] });
  const inboxQ = useQuery<{ clearances: InboxRow[] }>({ queryKey: ["/api/checkpoint-clearances/inbox"], refetchInterval: 20_000 });
  const adminAssignmentsQ = useQuery<{ assignments: AdminAssignment[] }>({
    queryKey: ["/api/checkpoint-officer-assignments?active=true"],
    queryFn: async () => (await apiRequest("GET", "/api/checkpoint-officer-assignments?active=true")).json(),
  });
  const dossierQ = useQuery<CheckpointDossier>({
    queryKey: ["/api/checkpoint-clearances/dossier", submittedDossierToken],
    enabled: submittedDossierToken.length > 0,
    placeholderData: undefined,
    queryFn: async () =>
      (await apiRequest("GET", `/api/checkpoint-clearances/dossier?token=${encodeURIComponent(submittedDossierToken)}`)).json(),
  });

  const activeCheckpoints = useMemo(() => {
    // Mirror the server's authority window: active AND inside the shift (open-ended
    // = always in-window) — don't offer a checkpoint the officer can't act on.
    const now = Date.now();
    return (meQ.data?.assignments ?? [])
      .filter(
        (a) =>
          a.active &&
          (!a.shift_start || now >= new Date(a.shift_start).getTime()) &&
          (!a.shift_end || now < new Date(a.shift_end).getTime()),
      )
      .map((a) => a.checkpoint_id);
  }, [meQ.data]);
  // Default the arrival checkpoint to the officer's (only) active assignment.
  const effectiveArrivalCheckpoint = arrivalCheckpoint || (activeCheckpoints.length === 1 ? activeCheckpoints[0] : "");

  const STATUS_META: Record<ClearanceStatus, { cls: string; lo: string; en: string }> = {
    approaching: { cls: "bg-muted text-muted-foreground border-border", lo: "ກຳລັງມາ", en: "Approaching" },
    awaiting_vehicle: { cls: "bg-muted text-muted-foreground border-border", lo: "ລໍຖ້າລົດ", en: "Awaiting vehicle" },
    arrived: { cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30", lo: "ມາຮອດແລ້ວ", en: "Arrived" },
    inspecting: { cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30", lo: "ກຳລັງກວດ", en: "Inspecting" },
    held: { cls: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30", lo: "ຖືກກັກ", en: "Held" },
    export_cleared: { cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30", lo: "ຜ່ານແລ້ວ", en: "Cleared" },
    export_exited: { cls: "bg-slate-50 dark:bg-[#0f111a]0/15 text-slate-600 dark:text-slate-400 border-slate-500/30", lo: "ອອກແລ້ວ", en: "Exited" },
  };
  const StatusBadge = ({ s }: { s: ClearanceStatus }) => (
    <Badge variant="outline" className={`${STATUS_META[s]?.cls ?? ""} font-medium`}>{tr(STATUS_META[s]?.lo ?? s, STATUS_META[s]?.en ?? s)}</Badge>
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["/api/checkpoint-officer-assignments/me"] });
    qc.invalidateQueries({ queryKey: ["/api/checkpoint-officer-assignments?active=true"] });
    qc.invalidateQueries({ queryKey: ["/api/checkpoint-clearances/inbox"] });
    if (openManifest) qc.invalidateQueries({ queryKey: ["/api/checkpoint-clearances", openManifest] });
  };

  const createAssignment = useMutation({
    mutationFn: async () => {
      const officerUserId = Number(assignmentForm.officerUserId);
      if (!Number.isFinite(officerUserId) || officerUserId <= 0) {
        throw new Error(tr("ໃສ່ officer user id ໃຫ້ຖືກຕ້ອງ", "Enter a valid officer user id"));
      }
      if (!assignmentForm.checkpointId.trim()) {
        throw new Error(tr("ໃສ່ checkpoint id ກ່ອນ", "Enter checkpoint id"));
      }
      return (await apiRequest("POST", "/api/checkpoint-officer-assignments", {
        officerUserId,
        checkpointId: assignmentForm.checkpointId.trim(),
        shiftStart: assignmentForm.shiftStart || null,
        shiftEnd: assignmentForm.shiftEnd || null,
        capability: assignmentForm.capability.trim() || null,
        reason: assignmentForm.reason.trim() || null,
      })).json();
    },
    onSuccess: () => {
      toast({ variant: "success", title: tr("ມອບໝາຍດ່ານແລ້ວ", "Assignment created") });
      setAssignmentForm((prev) => ({ ...prev, officerUserId: "", checkpointId: "", reason: "" }));
      invalidate();
    },
    onError: (e) => toast({ variant: "destructive", title: tr("ມອບໝາຍບໍ່ໄດ້", "Assignment failed"), description: errMsg(e) }),
  });

  const endAssignment = useMutation({
    mutationFn: async (id: string) =>
      (await apiRequest("POST", `/api/checkpoint-officer-assignments/${id}/end`)).json(),
    onSuccess: () => {
      toast({ variant: "success", title: tr("ປິດ assignment ແລ້ວ", "Assignment ended") });
      invalidate();
    },
    onError: (e) => toast({ variant: "destructive", title: tr("ປິດ assignment ບໍ່ໄດ້", "End assignment failed"), description: errMsg(e) }),
  });

  const arrival = useMutation({
    mutationFn: async (v: { manifestId: string; checkpointId: string }) =>
      (await apiRequest("POST", `/api/checkpoint-clearances/${encodeURIComponent(v.manifestId)}/arrival`, {
        checkpointId: v.checkpointId,
        idempotencyKey: uuid(),
      })).json(),
    onSuccess: () => {
      toast({ variant: "success", title: tr("ບັນທຶກການມາຮອດແລ້ວ", "Arrival recorded") });
      setArrivalManifest("");
      invalidate();
    },
    onError: (e) => toast({ variant: "destructive", title: tr("ບັນທຶກບໍ່ໄດ້", "Failed"), description: errMsg(e) }),
  });

  const inspect = useMutation({
    mutationFn: async (v: { manifestId: string; checkpointId: string }) => {
      const payload = Object.fromEntries(
        Object.entries(answers).map(([k, a]) => [k, {
          result: a.result,
          notes: a.notes.trim() || undefined,
          evidenceHash: a.evidenceHash.trim() || undefined,
        }]),
      );
      return (await apiRequest("POST", `/api/checkpoint-clearances/${encodeURIComponent(v.manifestId)}/inspect`, {
        checkpointId: v.checkpointId,
        idempotencyKey: uuid(),
        answers: payload,
      })).json();
    },
    onSuccess: (data: { clearance?: { outcome?: string } }) => {
      const passed = data?.clearance?.outcome === "passed";
      toast({
        variant: passed ? "success" : "destructive",
        title: passed ? tr("ກວດຜ່ານ → ອະນຸຍາດອອກ", "Passed → cleared for exit") : tr("ບໍ່ຜ່ານ → ຖືກກັກ", "Failed → held"),
      });
      setAnswers({});
      invalidate();
    },
    onError: (e) => {
      toast({ variant: "destructive", title: tr("ສົ່ງຜົນກວດບໍ່ໄດ້", "Inspection failed"), description: errMsg(e) });
      invalidate();
    },
  });

  const exit = useMutation({
    mutationFn: async (v: { manifestId: string; checkpointId: string; expectedVersion: number }) =>
      (await apiRequest("POST", `/api/checkpoint-clearances/${encodeURIComponent(v.manifestId)}/exit`, {
        checkpointId: v.checkpointId,
        idempotencyKey: uuid(),
        expectedVersion: v.expectedVersion,
      })).json(),
    onSuccess: () => {
      toast({ variant: "success", title: tr("ບັນທຶກການອອກແລ້ວ", "Exit recorded") });
      invalidate();
    },
    onError: (e) => {
      // 409 (optimistic-lock / already-exited) → re-sync so buttons reflect truth.
      toast({ variant: "destructive", title: tr("ບັນທຶກການອອກບໍ່ໄດ້", "Exit failed"), description: errMsg(e) });
      invalidate();
    },
  });

  const busy = arrival.isPending || inspect.isPending || exit.isPending;
  const assignmentBusy = createAssignment.isPending || endAssignment.isPending;
  const clearances = inboxQ.data?.clearances ?? EMPTY_CHECKPOINT_CLEARANCES;
  const lookupDossier = () => {
    const token = dossierToken.trim();
    if (!token) {
      toast({ variant: "destructive", title: tr("ໃສ່ QR token ກ່ອນ", "Enter a QR token first") });
      return;
    }
    setSubmittedDossierToken(token);
  };

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-checkpoint-clearance"
      icon={ShieldCheckIcon}
      title={tr("ການກວດປ່ອຍໜ້າດ່ານສົ່ງອອກ (Flow 06)", "Export Checkpoint Clearance (Flow 06)")}
      subtitle={tr("ມາຮອດ → ກວດກາ → ຜ່ານ/ກັກ → ອອກ — ຕາມສິດປະຈຳດ່ານຂອງທ່ານ", "Arrive → inspect → cleared/held → exit — scoped to your checkpoint assignment")}
      toolbar={
        <Button variant="outline" size="sm" onClick={() => invalidate()} disabled={inboxQ.isFetching || meQ.isFetching}>
          <RefreshCwIcon className={`h-4 w-4 mr-1.5 ${inboxQ.isFetching || meQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ໂຫຼດຄືນ", "Refresh")}
        </Button>
      }
    >

      <DossierLookupCard
        tr={tr}
        token={dossierToken}
        setToken={setDossierToken}
        lookup={lookupDossier}
        dossierQ={dossierQ}
        StatusBadge={StatusBadge}
        onOpenClearance={() => {
          if (!dossierQ.data) return;
          setOpenManifest(dossierQ.data.manifest.id);
        }}
      />

      <AssignmentManagementCard
        tr={tr}
        form={assignmentForm}
        setForm={setAssignmentForm}
        assignmentsQ={adminAssignmentsQ}
        createAssignment={() => createAssignment.mutate()}
        endAssignment={(id) => endAssignment.mutate(id)}
        busy={assignmentBusy}
      />

      {/* My assignments */}
      <Card className="p-4">
        <div className="text-sm font-semibold mb-2 flex items-center gap-2">
          <MapPinIcon className="h-4 w-4 text-muted-foreground" />
          {tr("ດ່ານທີ່ຂ້ອຍຮັບຜິດຊອບ", "My assigned checkpoints")}
        </div>
        {meQ.isLoading ? (
          <Skeleton className="h-6 w-40" />
        ) : meQ.isError ? (
          // Distinct from "no assignment" — a failed fetch must not read as "unassigned".
          <Alert variant="destructive">
            <AlertDescription>{tr("ໂຫຼດສິດປະຈຳດ່ານບໍ່ໄດ້ — ກົດ ‘ໂຫຼດຄືນ’ ລອງໃໝ່", "Couldn't load your assignments — click 'Refresh' to retry.")}</AlertDescription>
          </Alert>
        ) : activeCheckpoints.length === 0 ? (
          <Alert variant="destructive">
            <AlertDescription>{tr("ທ່ານບໍ່ມີສິດປະຈຳດ່ານທີ່ເປີດຢູ່ — ຕິດຕໍ່ຜູ້ຄຸ້ມຄອງ", "You have no active checkpoint assignment — contact an administrator.")}</AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeCheckpoints.map((c) => (
              <Badge key={c} variant="outline" className="bg-primary/10 text-primary border-primary/30 font-mono">{c}</Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Record arrival */}
      <Card className="p-4 space-y-3">
        <div className="text-sm font-semibold flex items-center gap-2">
          <LogInIcon className="h-4 w-4 text-blue-500" />
          {tr("ບັນທຶກການມາຮອດ", "Record vehicle arrival")}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-muted-foreground">{tr("ລະຫັດໃບຂົນສົ່ງ (Manifest ID)", "Manifest ID")}</label>
            <Input value={arrivalManifest} onChange={(e) => setArrivalManifest(e.target.value)} placeholder="TM-…" />
          </div>
          {activeCheckpoints.length > 1 && (
            <div className="min-w-[160px]">
              <label className="text-xs text-muted-foreground">{tr("ດ່ານ", "Checkpoint")}</label>
              <select className="w-full h-9 rounded-md border bg-background px-2 text-sm" value={effectiveArrivalCheckpoint} onChange={(e) => setArrivalCheckpoint(e.target.value)}>
                <option value="">{tr("— ເລືອກດ່ານ —", "— select —")}</option>
                {activeCheckpoints.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}
          <Button
            disabled={busy || !arrivalManifest.trim() || !effectiveArrivalCheckpoint}
            onClick={() => arrival.mutate({ manifestId: arrivalManifest.trim(), checkpointId: effectiveArrivalCheckpoint })}
          >
            <LogInIcon className="h-4 w-4 mr-1.5" />
            {tr("ບັນທຶກມາຮອດ", "Record arrival")}
          </Button>
        </div>
      </Card>

      {/* Inbox */}
      <Card className="p-4 space-y-3">
        <div className="text-sm font-semibold flex items-center gap-2">
          <TruckIcon className="h-4 w-4 text-primary" />
          {tr("ຄິວການກວດປ່ອຍຂອງຂ້ອຍ", "My clearance queue")}
        </div>
        {inboxQ.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : inboxQ.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{tr("ໂຫຼດຄິວບໍ່ໄດ້ (ກວດ permission/flag)", "Couldn't load the queue (check the permission/flag).")}</AlertDescription>
          </Alert>
        ) : clearances.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8">{tr("ບໍ່ມີການກວດປ່ອຍໃນຄິວ — ບັນທຶກການມາຮອດເພື່ອເລີ່ມ", "No clearances in queue — record an arrival to start.")}</div>
        ) : (
          <div className="space-y-2">
            {clearances.map((c) => (
              <button
                key={c.id}
                onClick={() => { setOpenManifest(c.manifest_id); setAnswers({}); }}
                className="w-full flex flex-wrap items-center gap-3 rounded-md border p-3 text-left hover:border-primary/50 transition"
              >
                <TruckIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm">{c.manifest_id}</div>
                  <div className="text-xs text-muted-foreground">
                    <span className="font-mono">{c.checkpoint_id}</span>
                    {c.attempt_no ? ` · ${tr("ຄັ້ງທີ", "attempt")} ${c.attempt_no}` : ""}
                    {c.hold_reason ? ` · ${c.hold_reason}` : ""}
                  </div>
                </div>
                <StatusBadge s={c.status} />
              </button>
            ))}
          </div>
        )}
      </Card>

      {openManifest && (
        <ClearanceDetailDialog
          manifestId={openManifest}
          onClose={() => setOpenManifest(null)}
          tr={tr}
          language={language}
          StatusBadge={StatusBadge}
          answers={answers}
          setAnswers={setAnswers}
          arrival={arrival}
          inspect={inspect}
          exit={exit}
          busy={busy}
        />
      )}
    </WorkflowAdminPageShell>
  );
}

export default Flow06CheckpointClearancePage;

function formatMaybe(v: unknown): string {
  if (v == null || v === "") return "—";
  return String(v);
}

function DossierLookupCard(props: {
  tr: (lo: string, en: string) => string;
  token: string;
  setToken: (value: string) => void;
  lookup: () => void;
  dossierQ: ReturnType<typeof useQuery<CheckpointDossier>>;
  StatusBadge: (p: { s: ClearanceStatus }) => JSX.Element;
  onOpenClearance: () => void;
}) {
  const { tr, token, setToken, lookup, dossierQ, StatusBadge, onOpenClearance } = props;
  const dossier = dossierQ.data;
  const clearanceStatus = dossier?.clearance?.status as ClearanceStatus | undefined;
  const alertCount = dossier?.advisoryAlerts?.length ?? 0;

  return (
    <Card className="p-4 space-y-3" data-testid="flow06-dossier-lookup">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold flex items-center gap-2">
          <QrCodeIcon className="h-4 w-4 text-primary" />
          {tr("QR dossier ໜ້າດ່ານ", "Checkpoint QR dossier")}
        </div>
        {dossier && (
          <Badge variant="outline" className="font-mono bg-muted/60">
            {dossier.manifest.id}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[220px]">
          <label className="text-xs text-muted-foreground">{tr("QR token", "QR token")}</label>
          <Input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") lookup();
            }}
            placeholder="manifest:..."
            className="font-mono"
          />
        </div>
        <Button onClick={lookup} disabled={dossierQ.isFetching || !token.trim()}>
          <SearchIcon className={`h-4 w-4 mr-1.5 ${dossierQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ຄົ້ນຫາ dossier", "Lookup dossier")}
        </Button>
      </div>

      {dossierQ.isError && (
        <Alert variant="destructive">
          <AlertDescription>{errMsg(dossierQ.error)}</AlertDescription>
        </Alert>
      )}

      {dossierQ.isLoading && (
        <div className="grid gap-2 md:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      )}

      {dossier && (
        <div className="space-y-3">
          <div className="grid gap-2 md:grid-cols-3">
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{tr("Manifest", "Manifest")}</div>
              <div className="font-mono text-sm font-semibold">{dossier.manifest.id}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {formatMaybe(dossier.manifest.plate)} · {formatMaybe(dossier.manifest.mineral)}
              </div>
              <div className="text-xs text-muted-foreground">
                {tr("ນ້ຳໜັກ", "Weight")}: {formatMaybe(dossier.manifest.declaredWeight)}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{tr("Scenario", "Scenario")}</div>
              <div className="text-sm font-semibold">{formatMaybe(dossier.scenario?.outcome)}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {tr("Quality", "Quality")}: {dossier.qualityRequirementStatus}
              </div>
              <div className="text-xs text-muted-foreground">
                {tr("Rule", "Rule")}: {formatMaybe(dossier.scenario?.ruleKey)}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{tr("Clearance", "Clearance")}</div>
              <div className="mt-1">{clearanceStatus ? <StatusBadge s={clearanceStatus} /> : <span className="text-sm">—</span>}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {tr("ດ່ານ", "Checkpoint")}: {formatMaybe(dossier.manifest.checkpointId)}
              </div>
              <div className="text-xs text-muted-foreground">
                {tr("Attempt", "Attempt")}: {formatMaybe(dossier.clearance?.attemptNo)}
              </div>
            </div>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <FileTextIcon className="h-3.5 w-3.5" />
                {tr("E-Permit", "E-Permit")}
              </div>
              <div className="text-sm font-semibold">{formatMaybe(dossier.ePermit?.document_number)}</div>
              <div className="text-xs text-muted-foreground">{formatMaybe(dossier.ePermit?.status)}</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{tr("Movement lanes", "Movement lanes")}</div>
              <div className="text-xs mt-1">
                {tr("Legal", "Legal")}: {formatMaybe(dossier.movementCase?.legalStatus)}
              </div>
              <div className="text-xs">
                {tr("Fiscal", "Fiscal")}: {formatMaybe(dossier.movementCase?.fiscalStatus)}
              </div>
              <div className="text-xs">
                {tr("Physical", "Physical")}: {formatMaybe(dossier.movementCase?.physicalStatus)}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-xs text-muted-foreground">{tr("Tax / SD", "Tax / SD")}</div>
              <div className="text-xs mt-1">
                {tr("Tax", "Tax")}: {formatMaybe(dossier.tax?.amount)} · {formatMaybe(dossier.tax?.paymentStatus)}
              </div>
              <div className="text-xs">
                SD: {formatMaybe(dossier.salesDeclaration?.status ?? dossier.salesDeclaration?.approval_status)}
              </div>
            </div>
          </div>

          {alertCount > 0 && (
            <Alert className="border-amber-500/40 bg-amber-500/10">
              <AlertTriangleIcon className="h-4 w-4 text-amber-600" />
              <AlertDescription>
                <div className="font-medium text-amber-700 dark:text-amber-300">
                  {tr("ມີ alert ທີ່ຍັງເປີດຢູ່", "Open advisory alerts")}: {alertCount}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {dossier.advisoryAlerts.map((a, i) => (
                    <Badge key={`${a.rule_key ?? "alert"}-${i}`} variant="outline" className="bg-background/80">
                      {formatMaybe(a.severity)} · {formatMaybe(a.rule_key)} · {formatMaybe(a.status)}
                    </Badge>
                  ))}
                </div>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button variant="outline" onClick={onOpenClearance}>
              <ClipboardCheckIcon className="h-4 w-4 mr-1.5" />
              {tr("ເປີດຂັ້ນຕອນກວດປ່ອຍ", "Open clearance workflow")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function AssignmentManagementCard(props: {
  tr: (lo: string, en: string) => string;
  form: {
    officerUserId: string;
    checkpointId: string;
    shiftStart: string;
    shiftEnd: string;
    capability: string;
    reason: string;
  };
  setForm: React.Dispatch<React.SetStateAction<{
    officerUserId: string;
    checkpointId: string;
    shiftStart: string;
    shiftEnd: string;
    capability: string;
    reason: string;
  }>>;
  assignmentsQ: ReturnType<typeof useQuery<{ assignments: AdminAssignment[] }>>;
  createAssignment: () => void;
  endAssignment: (id: string) => void;
  busy: boolean;
}) {
  const { tr, form, setForm, assignmentsQ, createAssignment, endAssignment, busy } = props;
  const rows = assignmentsQ.data?.assignments ?? [];
  const set = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Card className="p-4 space-y-3" data-testid="flow06-assignment-management">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm font-semibold flex items-center gap-2">
          <UserPlusIcon className="h-4 w-4 text-primary" />
          {tr("ຈັດການ assignment ປະຈຳດ່ານ", "Checkpoint assignment management")}
        </div>
        <Button variant="outline" size="sm" onClick={() => assignmentsQ.refetch()} disabled={assignmentsQ.isFetching}>
          <RefreshCwIcon className={`h-4 w-4 mr-1.5 ${assignmentsQ.isFetching ? "animate-spin" : ""}`} />
          {tr("ໂຫຼດຄືນ", "Refresh")}
        </Button>
      </div>

      <div className="grid gap-2 lg:grid-cols-[120px_160px_1fr_1fr_140px_minmax(180px,1fr)_auto]">
        <div>
          <label className="text-xs text-muted-foreground">{tr("Officer ID", "Officer ID")}</label>
          <Input inputMode="numeric" value={form.officerUserId} onChange={(e) => set("officerUserId", e.target.value)} placeholder="17" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">{tr("ດ່ານ", "Checkpoint")}</label>
          <Input value={form.checkpointId} onChange={(e) => set("checkpointId", e.target.value)} placeholder="CKP-EXPORT-01" className="font-mono" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">{tr("ເລີ່ມກະ", "Shift start")}</label>
          <Input type="datetime-local" value={form.shiftStart} onChange={(e) => set("shiftStart", e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">{tr("ຈົບກະ", "Shift end")}</label>
          <Input type="datetime-local" value={form.shiftEnd} onChange={(e) => set("shiftEnd", e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">{tr("Capability", "Capability")}</label>
          <Input value={form.capability} onChange={(e) => set("capability", e.target.value)} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">{tr("ເຫດຜົນ", "Reason")}</label>
          <Input value={form.reason} onChange={(e) => set("reason", e.target.value)} />
        </div>
        <Button className="self-end" onClick={createAssignment} disabled={busy}>
          <UserPlusIcon className="h-4 w-4 mr-1.5" />
          {tr("ມອບໝາຍ", "Assign")}
        </Button>
      </div>

      {assignmentsQ.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{tr("ໂຫຼດ assignment ບໍ່ໄດ້ — ກວດ checkpoint.assignment.configure permission", "Couldn't load assignments — check checkpoint.assignment.configure permission.")}</AlertDescription>
        </Alert>
      ) : assignmentsQ.isLoading ? (
        <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          {tr("ບໍ່ມີ active assignment", "No active assignments")}
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
              <div className="min-w-[90px]">
                <div className="text-xs text-muted-foreground">Officer</div>
                <div className="font-mono text-sm">{a.officer_user_id}</div>
              </div>
              <div className="min-w-[150px]">
                <div className="text-xs text-muted-foreground">{tr("ດ່ານ", "Checkpoint")}</div>
                <div className="font-mono text-sm">{a.checkpoint_id}</div>
              </div>
              <div className="min-w-[180px] flex-1 text-xs text-muted-foreground">
                {formatMaybe(a.shift_start)} → {formatMaybe(a.shift_end)}
                {a.reason ? <div>{a.reason}</div> : null}
              </div>
              <Badge variant="outline" className={a.active ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : ""}>
                {a.active ? tr("ເປີດ", "Active") : tr("ປິດ", "Ended")}
              </Badge>
              {a.active && (
                <Button variant="outline" size="sm" onClick={() => endAssignment(a.id)} disabled={busy}>
                  <XCircleIcon className="h-4 w-4 mr-1.5" />
                  {tr("ປິດ", "End")}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Detail + inspect/exit dialog ────────────────────────────────────────────
function ClearanceDetailDialog(props: {
  manifestId: string;
  onClose: () => void;
  tr: (lo: string, en: string) => string;
  language: string;
  StatusBadge: (p: { s: ClearanceStatus }) => JSX.Element;
  answers: AnswerState;
  setAnswers: React.Dispatch<React.SetStateAction<AnswerState>>;
  arrival: ReturnType<typeof useMutation<any, unknown, { manifestId: string; checkpointId: string }>>;
  inspect: ReturnType<typeof useMutation<any, unknown, { manifestId: string; checkpointId: string }>>;
  exit: ReturnType<typeof useMutation<any, unknown, { manifestId: string; checkpointId: string; expectedVersion: number }>>;
  busy: boolean;
}) {
  const { manifestId, onClose, tr, StatusBadge, answers, setAnswers, arrival, inspect, exit, busy } = props;
  const detailQ = useQuery<{ clearance: ClearanceRow; events: ClearanceEvent[] }>({
    queryKey: ["/api/checkpoint-clearances", manifestId],
    // Explicit queryFn (not the default queryKey.join) so the manifestId is
    // URL-encoded — split-load ids like "QTM-2026-004-1/2" contain "/".
    queryFn: async () => (await apiRequest("GET", `/api/checkpoint-clearances/${encodeURIComponent(manifestId)}`)).json(),
  });
  const clearance = detailQ.data?.clearance;
  const checkpointId = clearance?.checkpoint_id ?? "";
  const canInspect = clearance && (clearance.status === "arrived" || clearance.status === "held" || clearance.status === "inspecting");
  const canExit = clearance?.status === "export_cleared";
  const isReinspection = clearance?.status === "held";

  const templateQ = useQuery<{ data: { items: TemplateItem[] } }>({
    queryKey: ["checkpoint-template", checkpointId],
    enabled: !!canInspect && !!checkpointId,
    queryFn: async () => (await apiRequest("GET", `/api/checkpoint-inspection/templates/active?checkpointCode=${encodeURIComponent(checkpointId)}`)).json(),
  });
  const items = templateQ.data?.data?.items ?? [];
  // Server default: an item is required unless explicitly required===false
  // (evaluateChecklist / findMissingRequired) — mirror that, don't treat absent as optional.
  const requiredKeys = items.filter((i) => i.required !== false).map((i) => i.key);
  const canArrive = clearance && (clearance.status === "awaiting_vehicle" || clearance.status === "approaching");
  const allRequiredAnswered = requiredKeys.every((k) => answers[k]?.result);
  // Backend rejects a 'fail' with no notes/evidence (evaluateChecklist.invalidFail),
  // so mirror that gate client-side instead of letting the submit 422.
  const failsNeedingEvidence = items.filter((i) => answers[i.key]?.result === "fail" && !answers[i.key]?.notes?.trim() && !answers[i.key]?.evidenceHash?.trim());
  const canSubmit = allRequiredAnswered && failsNeedingEvidence.length === 0;

  const setAns = (key: string, patch: Partial<{ result: Answer; notes: string; evidenceHash: string }>) =>
    setAnswers((prev) => ({ ...prev, [key]: { result: prev[key]?.result ?? "pass", notes: prev[key]?.notes ?? "", evidenceHash: prev[key]?.evidenceHash ?? "", ...patch } }));

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TruckIcon className="h-5 w-5" />
            {manifestId}
            {clearance && <StatusBadge s={clearance.status} />}
          </DialogTitle>
        </DialogHeader>

        {detailQ.isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        ) : detailQ.isError || !clearance ? (
          <Alert variant="destructive"><AlertDescription>{tr("ໂຫຼດຂໍ້ມູນການກວດປ່ອຍບໍ່ໄດ້", "Couldn't load this clearance.")}</AlertDescription></Alert>
        ) : (
          <div className="space-y-4">
            {/* Facts */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <div className="text-muted-foreground">{tr("ດ່ານ", "Checkpoint")}</div><div className="font-mono">{clearance.checkpoint_id}</div>
              <div className="text-muted-foreground">{tr("ຄັ້ງທີກວດ", "Attempt")}</div><div>{clearance.attempt_no ?? "—"}</div>
              {clearance.hold_reason && (<><div className="text-muted-foreground">{tr("ເຫດຜົນກັກ", "Hold reason")}</div><div className="text-red-600 dark:text-red-400">{clearance.hold_reason}</div></>)}
            </div>

            {/* Events timeline */}
            {(detailQ.data?.events ?? []).length > 0 && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground mb-1">{tr("ປະຫວັດ", "History")}</div>
                <div className="space-y-1">
                  {(detailQ.data?.events ?? []).map((e, i) => (
                    <div key={i} className="text-xs flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                      <span className="font-medium">{e.action}</span>
                      <span className="text-muted-foreground">{e.occurred_at ? new Date(e.occurred_at).toLocaleString() : ""}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Arrival (the vehicle hasn't been recorded at the gate yet) */}
            {canArrive && (
              <>
                <Separator />
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm text-muted-foreground">{tr("ລໍຖ້າລົດມາຮອດດ່ານ", "Awaiting the vehicle at the checkpoint")}</div>
                  <Button disabled={busy} onClick={() => arrival.mutate({ manifestId, checkpointId })}>
                    <LogInIcon className="h-4 w-4 mr-1.5" />
                    {tr("ບັນທຶກມາຮອດ", "Record arrival")}
                  </Button>
                </div>
              </>
            )}

            {/* Inspect */}
            {canInspect && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <ClipboardCheckIcon className="h-4 w-4 text-amber-500" />
                    {isReinspection ? tr("ກວດຊ້ຳຫຼັງຖືກກັກ", "Reinspection after hold") : tr("ລາຍການກວດກາ", "Inspection checklist")}
                  </div>
                  {isReinspection && (
                    <Alert className="mb-3 border-amber-500/40 bg-amber-500/10" data-testid="flow06-reinspection-banner">
                      <AlertTriangleIcon className="h-4 w-4 text-amber-600" />
                      <AlertDescription>
                        {tr("attempt ກ່ອນຖືກກັກ — ການສົ່ງຄັ້ງນີ້ຈະສ້າງ reinspection attempt ໃໝ່ ໂດຍບໍ່ແກ້ຫຼັກຖານເກົ່າ", "Previous attempt is held — this submission creates a new reinspection attempt without overwriting prior evidence.")}
                      </AlertDescription>
                    </Alert>
                  )}
                  {templateQ.isLoading ? (
                    <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
                  ) : items.length === 0 ? (
                    <Alert variant="destructive"><AlertDescription>{tr("ບໍ່ພົບແມ່ແບບລາຍການກວດ", "No active checklist template found.")}</AlertDescription></Alert>
                  ) : (
                    <div className="space-y-3">
                      {items.map((it) => {
                        const a = answers[it.key];
                        return (
                          <div key={it.key} className="rounded-md border p-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm">
                                {tr(it.labelLao, it.labelEn)}
                                {it.required && <span className="text-red-500 ml-1">*</span>}
                                {it.blocksClearanceOnFail && <span className="ml-1 text-[10px] uppercase text-amber-600 dark:text-amber-400">{tr("ບລັອກ", "blocking")}</span>}
                              </div>
                              <div className="flex gap-1 shrink-0">
                                {(["pass", "fail", "na"] as Answer[]).map((r) => (
                                  <button
                                    key={r}
                                    onClick={() => setAns(it.key, { result: r })}
                                    className={`px-2 py-0.5 rounded text-xs border ${a?.result === r
                                      ? r === "pass" ? "bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                                        : r === "fail" ? "bg-red-500/20 border-red-500 text-red-700 dark:text-red-300"
                                          : "bg-muted border-border"
                                      : "border-border text-muted-foreground hover:bg-muted"}`}
                                  >
                                    {r === "pass" ? tr("ຜ່ານ", "Pass") : r === "fail" ? tr("ບໍ່ຜ່ານ", "Fail") : "N/A"}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {a?.result === "fail" && (
                              <div className="mt-2 grid gap-2 md:grid-cols-2">
                                <Textarea
                                  className="text-xs"
                                  rows={2}
                                  placeholder={tr("ໝາຍເຫດ (ຫຼື evidence hash)", "Notes (or evidence hash)")}
                                  value={a?.notes ?? ""}
                                  onChange={(e) => setAns(it.key, { notes: e.target.value })}
                                />
                                <Input
                                  className="text-xs font-mono"
                                  placeholder={tr("Evidence hash / file ref", "Evidence hash / file ref")}
                                  value={a?.evidenceHash ?? ""}
                                  onChange={(e) => setAns(it.key, { evidenceHash: e.target.value })}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <Button
                        className="w-full"
                        disabled={busy || !canSubmit}
                        onClick={() => inspect.mutate({ manifestId, checkpointId })}
                      >
                        <ClipboardCheckIcon className="h-4 w-4 mr-1.5" />
                        {!allRequiredAnswered
                          ? tr("ຕອບໃຫ້ຄົບກ່ອນ", "Answer all required first")
                          : failsNeedingEvidence.length > 0
                            ? tr("ໃສ່ໝາຍເຫດ ຫຼື evidence hash ໃຫ້ລາຍການທີ່ບໍ່ຜ່ານ", "Add notes or evidence hash to failed items")
                            : isReinspection
                              ? tr("ສົ່ງຜົນກວດຊ້ຳ", "Submit reinspection")
                              : tr("ສົ່ງຜົນການກວດ", "Submit inspection")}
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Exit */}
            {canExit && (
              <>
                <Separator />
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm text-emerald-600 dark:text-emerald-400">{tr("ຜ່ານການກວດແລ້ວ — ພ້ອມບັນທຶກການອອກ", "Cleared — ready to record exit")}</div>
                  <Button
                    variant="outline"
                    className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                    disabled={busy}
                    onClick={() => exit.mutate({ manifestId, checkpointId, expectedVersion: clearance.lock_version })}
                  >
                    <LogOutIcon className="h-4 w-4 mr-1.5" />
                    {tr("ບັນທຶກການອອກ", "Record exit")}
                  </Button>
                </div>
              </>
            )}

            {clearance.status === "export_exited" && (
              <div className="text-center text-sm text-slate-500 py-2">{tr("ລົດໄດ້ອອກໄປແລ້ວ — ຈົບຂັ້ນຕອນ", "Vehicle has exited — workflow complete.")}</div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
