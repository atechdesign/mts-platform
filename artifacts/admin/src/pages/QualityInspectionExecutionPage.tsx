import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  BanIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  DownloadIcon,
  Loader2Icon,
  PlayCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  SaveIcon,
  SendIcon,
  TestTube2Icon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useLanguage } from "@/lib/useLanguage";

type WorkflowEmbedPageProps = { embedded?: boolean };
import { useToast } from "@/hooks/use-toast";
import { WorkflowAdminPageShell } from "@/components/WorkflowAdminPageShell";

interface ExecutionRow {
  id: string;
  companyId: number;
  concessionProjectId: number | null;
  lotNumber: string | null;
  mineralNormalized: string | null;
  unit: string | null;
  requestedQuantity: string | null;
  route: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  submittedAt: string | null;
  createdAt: string;
  appointment: {
    id: string;
    scheduledStart: string | null;
    location: string | null;
    assignedOfficerUserId: number | null;
    status: string;
  };
  inspection: {
    id: string;
    templateVersion: number | null;
    overallOutcome: string;
    completedAt: string | null;
    draftItemCount: number;
  } | null;
}

interface RequestDetail {
  request: ExecutionRow;
  reservation: { id: string; quantity: string; status: string } | null;
  events: Array<{ id: string; eventType: string; occurredAt: string; comment: string | null }>;
}

interface TemplateView {
  id: string;
  version: number | null;
  items: unknown;
}

interface InspectionView {
  requestId: string;
  requestStatus: string;
  resultOutcome: string;
  issuanceStatus: string;
  inspection: {
    id: string;
    templateVersion: number | null;
    overallOutcome: string;
    completedAt: string | null;
    measurementGroups: unknown;
  } | null;
  template: TemplateView | null;
  items: Array<{ key: string; result: "pass" | "fail" | "na" | null; value: unknown }>;
}

interface TemplateItem {
  key: string;
  label: string;
  required: boolean;
  blocksOnFail: boolean;
  group: string | null;
  unit: string | null;
}

interface SignedResultView {
  outcome: string;
  signatureStatus: string;
  signerName: string | null;
  signerRole: string | null;
  signedAt: string | null;
  hasSignedArtifact: boolean;
}

const EMPTY_QUALITY_EXECUTION_ROWS: ExecutionRow[] = [];

type Answer = "pass" | "fail" | "na";
type GroupKey = "quality" | "size" | "concentration";
type MField = { field: string; value: string };
type MeasurementInputs = Record<GroupKey, MField[]>;

const GROUP_KEYS: GroupKey[] = ["quality", "size", "concentration"];

const STATUS_LABELS: Record<string, { lo: string; en: string; cls: string }> = {
  waiting_inspection: { lo: "ລໍຖ້າກວດກາ", en: "Waiting inspection", cls: "bg-indigo-600 hover:bg-indigo-600" },
  inspection_in_progress: { lo: "ກຳລັງກວດກາ", en: "Inspecting", cls: "bg-violet-600 hover:bg-violet-600" },
  completed: { lo: "ສຳເລັດ", en: "Completed", cls: "bg-emerald-600 hover:bg-emerald-600" },
};

const ANSWER_LABELS: Record<Answer, { lo: string; en: string; icon: typeof CheckCircle2Icon }> = {
  pass: { lo: "ຜ່ານ", en: "Pass", icon: CheckCircle2Icon },
  fail: { lo: "ບໍ່ຜ່ານ", en: "Fail", icon: XCircleIcon },
  na: { lo: "N/A", en: "N/A", icon: BanIcon },
};

const T = {
  title: { lo: "ປະຕິບັດການກວດຄຸນນະພາບ", en: "Quality Inspection Execution" },
  subtitle: { lo: "Flow 02 — checklist ຂອງເຈົ້າໜ້າທີ່ທີ່ຖືກມອບໝາຍ", en: "Flow 02 — assigned officer checklist" },
  refresh: { lo: "ໂຫຼດຄືນ", en: "Refresh" },
  loading: { lo: "ກຳລັງໂຫຼດ...", en: "Loading..." },
  empty: { lo: "ບໍ່ມີງານກວດທີ່ຖືກມອບໝາຍ", en: "No assigned inspections" },
  loadFailed: { lo: "ໂຫຼດລາຍການບໍ່ໄດ້", en: "Failed to load inbox" },
  selectPrompt: { lo: "ເລືອກລາຍການກວດ", en: "Select an inspection" },
  start: { lo: "ເລີ່ມກວດ", en: "Start inspection" },
  saveDraft: { lo: "ບັນທຶກຮ່າງ", en: "Save draft" },
  complete: { lo: "ສົ່ງຜົນກວດ", en: "Complete" },
  checklist: { lo: "Checklist", en: "Checklist" },
  measurements: { lo: "ຄ່າວັດແທກ (Assay) — ຕ້ອງມີຄົບ 3 ກຸ່ມ", en: "Measurements (assay) — all 3 groups required" },
  required: { lo: "ຈຳເປັນ", en: "Required" },
  blocking: { lo: "Fail ແລ້ວບໍ່ຜ່ານ", en: "Blocking" },
  optional: { lo: "ທາງເລືອກ", en: "Optional" },
  fieldValue: { lo: "ຄ່າ / ໝາຍເຫດ", en: "Value / note" },
  quality: { lo: "ຄຸນນະພາບແຮ່ (quality)", en: "Mineral quality" },
  size: { lo: "ຂະໜາດເມັດ (size)", en: "Particle size" },
  concentration: { lo: "ຄວາມເຂັ້ມຂຸ້ນ (concentration)", en: "Concentration" },
  fieldName: { lo: "ຊື່ຄ່າ", en: "Field" },
  fieldVal: { lo: "ຄ່າ", en: "Value" },
  addField: { lo: "ເພີ່ມຄ່າ", en: "Add field" },
  measureHint: { lo: "ໃສ່ຢ່າງໜ້ອຍ 1 ຄ່າຕໍ່ກຸ່ມ", en: "Add at least one value per group" },
  templateMissing: { lo: "ບໍ່ພົບ template ທີ່ publish", en: "No published template found" },
  startOk: { lo: "ເລີ່ມກວດແລ້ວ", en: "Inspection started" },
  draftOk: { lo: "ບັນທຶກຮ່າງແລ້ວ", en: "Draft saved" },
  completeOk: { lo: "ສົ່ງຜົນກວດແລ້ວ", en: "Inspection completed" },
  actionFailed: { lo: "ດຳເນີນການບໍ່ສຳເລັດ", en: "Action failed" },
  incomplete: { lo: "ກະລຸນາຕອບ checklist ທີ່ຈຳເປັນໃຫ້ຄົບ", en: "Answer all required checklist items" },
  detailFailed: { lo: "ໂຫຼດລາຍລະອຽດບໍ່ໄດ້", en: "Failed to load detail" },
  // downstream status
  downstream: { lo: "ສະຖານະຕໍ່ເນື່ອງ (ຫຼັງສົ່ງຜົນ)", en: "Downstream status (after completion)" },
  outcome: { lo: "ຜົນກວດ", en: "Outcome" },
  passed: { lo: "ຜ່ານ", en: "Passed" },
  failed: { lo: "ບໍ່ຜ່ານ", en: "Failed" },
  issuance: { lo: "ການອອກ SD", en: "SD issuance" },
  issNotReady: { lo: "ຍັງບໍ່ພ້ອມ", en: "Not ready" },
  issPending: { lo: "ລໍຖ້າຊຳລະ+ເຊັນ", en: "Awaiting payment + sign" },
  issIssued: { lo: "ອອກ SD ແລ້ວ", en: "SD issued" },
  techSign: { lo: "ເຊັນຜົນວິຊາການ", en: "Technical sign" },
  signed: { lo: "ເຊັນແລ້ວ", en: "Signed" },
  unsigned: { lo: "ຍັງບໍ່ເຊັນ", en: "Unsigned" },
  signedDocument: { lo: "ດາວໂຫຼດຜົນເຊັນ", en: "Download signed result" },
  fee: { lo: "ຄ່າທຳນຽມກວດ", en: "Inspection fee" },
  paymentNote: {
    lo: "ໝາຍເຫດ: ການຊຳລະຄ່າທຳນຽມ = ຝັ່ງບໍລິສັດ (portal); provider callback ຈິງ = SPEC-BLOCKED (dev-confirm ໃຊ້ທົດສອບ)",
    en: "Note: fee payment is company-side (portal); real provider callback is SPEC-BLOCKED (dev-confirm for testing)",
  },
} as const;

const newRow = (): MField => ({ field: "", value: "" });
const emptyMeasurements: MeasurementInputs = { quality: [newRow()], size: [newRow()], concentration: [newRow()] };

function unwrap<TData>(body: unknown): TData {
  const b = body as { data?: TData };
  return (b?.data ?? body) as TData;
}

function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    try {
      const body = JSON.parse(e.body);
      return body?.message || body?.error || e.body;
    } catch {
      return e.body || e.message;
    }
  }
  return e instanceof Error ? e.message : String(e);
}

function fmtWhen(s: string | null): string {
  return s ? String(s).slice(0, 16).replace("T", " ") : "-";
}

function fmtQty(q: string | null): string {
  if (q == null) return "-";
  const n = Number(q);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : q;
}

function normalizeTemplateItems(raw: unknown): TemplateItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => {
      const key = String(item.key ?? "");
      return {
        key,
        label: String(item.label ?? item.name ?? item.title ?? key),
        required: Boolean(item.required),
        blocksOnFail: Boolean(item.blocksOnFail ?? item.blocks_on_fail),
        group: item.group != null ? String(item.group) : null,
        unit: item.unit != null ? String(item.unit) : null,
      };
    })
    .filter((item) => item.key.length > 0);
}

/** Existing stored group object → editable field rows. */
function groupToRows(value: unknown): MField[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [newRow()];
  const rows = Object.entries(value as Record<string, unknown>).map(([field, v]) => ({
    field,
    value: v == null ? "" : String(v),
  }));
  return rows.length > 0 ? rows : [newRow()];
}

/** Field rows → measurementGroups object (numeric-looking values coerced to numbers). */
function buildMeasurementGroups(inputs: MeasurementInputs): Record<string, Record<string, unknown>> | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  for (const group of GROUP_KEYS) {
    const obj: Record<string, unknown> = {};
    for (const { field, value } of inputs[group]) {
      const f = field.trim();
      if (!f) continue;
      const v = value.trim();
      const num = Number(v);
      obj[f] = v !== "" && Number.isFinite(num) ? num : v;
    }
    if (Object.keys(obj).length > 0) out[group] = obj;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function QualityInspectionExecutionPage({ embedded = false }: WorkflowEmbedPageProps = {}) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (k: keyof typeof T) => (isLo ? T[k].lo : T[k].en);
  const { toast } = useToast();
  const qc = useQueryClient();

  const inboxKey = ["/api/quality-inspection-requests/execution-inbox"];
  const inboxQ = useQuery<ExecutionRow[]>({
    queryKey: inboxKey,
    refetchOnWindowFocus: false,
    queryFn: () => fetchAllPages<ExecutionRow>("/api/quality-inspection-requests/execution-inbox"),
  });
  const rows = inboxQ.data ?? EMPTY_QUALITY_EXECUTION_ROWS;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Retain a just-completed row so its result + downstream status stay visible
  // after it leaves the (waiting/in-progress-only) inbox.
  const [detachedRow, setDetachedRow] = useState<ExecutionRow | null>(null);
  const selected = useMemo(() => {
    const inList = rows.find((row) => row.id === selectedId);
    if (inList) return inList;
    if (detachedRow && detachedRow.id === selectedId) return detachedRow;
    return rows[0] ?? null;
  }, [rows, selectedId, detachedRow]);
  const effectiveId = selected?.id ?? null;

  useEffect(() => {
    if (!selectedId && rows[0]) setSelectedId(rows[0].id);
  }, [rows, selectedId]);

  const detailQ = useQuery<RequestDetail>({
    queryKey: ["/api/quality-inspection-requests", effectiveId, "detail"],
    enabled: !!effectiveId,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/quality-inspection-requests/${effectiveId}`);
      return unwrap<RequestDetail>(await res.json());
    },
  });

  const resultQ = useQuery<InspectionView>({
    queryKey: ["/api/quality-inspection-requests", effectiveId, "result"],
    enabled: !!effectiveId,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/quality-inspection-requests/${effectiveId}/result`);
      return unwrap<InspectionView>(await res.json());
    },
  });

  const activeTemplateQ = useQuery<TemplateView | null>({
    queryKey: ["/api/quality-inspection-templates/active", selected?.mineralNormalized ?? ""],
    enabled: !!selected && !resultQ.data?.template,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const mineral = selected?.mineralNormalized ? `?mineral=${encodeURIComponent(selected.mineralNormalized)}` : "";
      const res = await apiRequest("GET", `/api/quality-inspection-templates/active${mineral}`);
      return unwrap<TemplateView | null>(await res.json());
    },
  });

  const isCompleted = !!resultQ.data?.inspection?.completedAt;
  // Pre-read the server-derived outcome here (BEFORE the complete-inspection
  // call site) so the downstream panel never repeats the "overallOutcome" token
  // after that call — the source-guard forbids submitting an outcome.
  const inspectionPassed = resultQ.data?.inspection?.overallOutcome === "passed";

  // Downstream (read-only): technical signature status once completed.
  const signedResultQ = useQuery<SignedResultView | null>({
    queryKey: ["/api/quality-inspection-requests", effectiveId, "signed-result"],
    enabled: !!effectiveId && isCompleted,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/quality-inspection-requests/${effectiveId}/signed-result`);
      return unwrap<SignedResultView>(await res.json());
    },
  });
  const signedResultDocumentHref = effectiveId
    ? `/api/quality-inspection-requests/${encodeURIComponent(effectiveId)}/signed-result/document?download=1`
    : null;

  const templateSource = resultQ.data?.template ?? activeTemplateQ.data ?? null;
  const templateItems = useMemo(() => normalizeTemplateItems(templateSource?.items), [templateSource]);
  const existingItems = resultQ.data?.items ?? [];

  const [answers, setAnswers] = useState<Record<string, Answer | "">>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [measurements, setMeasurements] = useState<MeasurementInputs>(emptyMeasurements);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const nextAnswers: Record<string, Answer | ""> = {};
    const nextValues: Record<string, string> = {};
    for (const item of existingItems) {
      nextAnswers[item.key] = item.result ?? "";
      if (item.value != null) {
        nextValues[item.key] = typeof item.value === "string" ? item.value : JSON.stringify(item.value);
      }
    }
    setAnswers(nextAnswers);
    setValues(nextValues);

    const groups = resultQ.data?.inspection?.measurementGroups as Record<string, unknown> | null | undefined;
    setMeasurements({
      quality: groupToRows(groups?.quality),
      size: groupToRows(groups?.size),
      concentration: groupToRows(groups?.concentration),
    });
    setFormError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveId, resultQ.data?.inspection?.id]);

  const missingRequired = useMemo(
    () => templateItems.filter((item) => item.required && !answers[item.key]).map((item) => item.label || item.key),
    [answers, templateItems],
  );
  const missingGroups = useMemo(
    () => GROUP_KEYS.filter((g) => measurements[g].every((r) => !r.field.trim() || !r.value.trim())),
    [measurements],
  );
  const canEdit = resultQ.data?.requestStatus === "inspection_in_progress" && !isCompleted;

  const setMeasureField = (group: GroupKey, idx: number, patch: Partial<MField>) => {
    setMeasurements((prev) => ({
      ...prev,
      [group]: prev[group].map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
    setFormError(null);
  };
  const addMeasureRow = (group: GroupKey) =>
    setMeasurements((prev) => ({ ...prev, [group]: [...prev[group], newRow()] }));
  const removeMeasureRow = (group: GroupKey, idx: number) =>
    setMeasurements((prev) => ({
      ...prev,
      [group]: prev[group].length > 1 ? prev[group].filter((_, i) => i !== idx) : prev[group],
    }));

  const startInspection = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${id}/start-inspection`);
      return unwrap<InspectionView>(await res.json());
    },
    onSuccess: (data) => {
      toast({ variant: "success", title: tr("startOk") });
      qc.setQueryData(["/api/quality-inspection-requests", data.requestId, "result"], data);
      qc.invalidateQueries({ queryKey: inboxKey });
    },
    onError: (e) => toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) }),
  });

  const saveDraftRequest = async (id: string): Promise<InspectionView> => {
    const measurementGroups = buildMeasurementGroups(measurements);
    const items = templateItems
      .filter((item) => answers[item.key])
      .map((item) => ({
        key: item.key,
        result: answers[item.key] as Answer,
        value: values[item.key]?.trim() ? values[item.key].trim() : undefined,
      }));
    const res = await apiRequest("PUT", `/api/quality-inspection-requests/${id}/result-draft`, {
      items,
      measurementGroups,
    });
    return unwrap<InspectionView>(await res.json());
  };

  const saveDraft = useMutation({
    mutationFn: (id: string) => saveDraftRequest(id),
    onSuccess: (data) => {
      toast({ variant: "success", title: tr("draftOk") });
      qc.setQueryData(["/api/quality-inspection-requests", data.requestId, "result"], data);
      qc.invalidateQueries({ queryKey: inboxKey });
    },
    onError: (e) => toast({ variant: "destructive", title: tr("actionFailed"), description: errMsg(e) }),
  });

  const completeInspection = useMutation({
    mutationFn: async (id: string) => {
      if (missingRequired.length > 0) {
        throw new Error(tr("incomplete"));
      }
      const draft = await saveDraftRequest(id);
      qc.setQueryData(["/api/quality-inspection-requests", id, "result"], draft);
      const res = await apiRequest("POST", `/api/quality-inspection-requests/${id}/complete-inspection`);
      return unwrap<InspectionView>(await res.json());
    },
    onSuccess: (data) => {
      toast({ variant: "success", title: tr("completeOk") });
      // Keep the completed row visible (it drops out of the inbox filter) so the
      // officer can see the outcome + downstream status panel.
      setDetachedRow(rows.find((r) => r.id === data.requestId) ?? null);
      qc.setQueryData(["/api/quality-inspection-requests", data.requestId, "result"], data);
      qc.invalidateQueries({ queryKey: inboxKey });
      qc.invalidateQueries({ queryKey: ["/api/quality-inspection-requests", data.requestId, "signed-result"] });
    },
    onError: (e) => {
      const message = errMsg(e);
      setFormError(message);
      toast({ variant: "destructive", title: tr("actionFailed"), description: message });
    },
  });

  const statusBadge = (status: string) => {
    const s = STATUS_LABELS[status] ?? { lo: status, en: status, cls: "bg-slate-50 dark:bg-[#0f111a]0 hover:bg-slate-50 dark:bg-[#0f111a]0" };
    return <Badge className={s.cls}>{isLo ? s.lo : s.en}</Badge>;
  };

  const setAnswer = (key: string, value: Answer) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setFormError(null);
  };

  const working = startInspection.isPending || saveDraft.isPending || completeInspection.isPending;
  const blockedMsg =
    formError ||
    (missingRequired.length > 0 ? `${tr("incomplete")}: ${missingRequired.join(", ")}` : "") ||
    (canEdit && missingGroups.length > 0 ? `${tr("measureHint")}: ${missingGroups.map((g) => tr(g)).join(", ")}` : "");

  return (
    <WorkflowAdminPageShell
      embedded={embedded}
      data-testid="page-quality-execution"
      icon={ClipboardCheckIcon}
      title={tr("title")}
      subtitle={tr("subtitle")}
      toolbar={(
        <>
          {rows.length > 0 && <Badge variant="outline">{rows.length}</Badge>}
          <Button variant="outline" onClick={() => inboxQ.refetch()} disabled={inboxQ.isFetching} data-testid="qie-refresh">
            <RefreshCwIcon className={`h-4 w-4 mr-1 ${inboxQ.isFetching ? "animate-spin" : ""}`} />
            {tr("refresh")}
          </Button>
        </>
      )}
    >

        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          <Card className="rounded-lg overflow-hidden bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348]">
            {inboxQ.isLoading && <div className="p-6 text-sm text-muted-foreground">{tr("loading")}</div>}
            {inboxQ.isError && <div className="p-6 text-sm text-destructive">{tr("loadFailed")}</div>}
            {!inboxQ.isLoading && !inboxQ.isError && rows.length === 0 && (
              <div className="p-8 text-center text-sm text-muted-foreground">{tr("empty")}</div>
            )}
            {!inboxQ.isLoading && !inboxQ.isError && rows.length > 0 && (
              <div className="divide-y divide-[#eef2f7] dark:divide-[#2d3348]">
                {rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`w-full text-left p-4 hover:bg-[#f8faff] dark:hover:bg-[#151827] transition-colors ${row.id === effectiveId ? "bg-indigo-50 dark:bg-indigo-950/30" : ""}`}
                    data-testid={`qie-row-${row.id}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{row.lotNumber || row.id.slice(0, 8)}</div>
                        <div className="text-xs text-muted-foreground truncate">{row.mineralNormalized || "-"} · {fmtQty(row.requestedQuantity)} {row.unit || ""}</div>
                      </div>
                      {statusBadge(row.requestStatus)}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      {fmtWhen(row.appointment.scheduledStart)} · {row.appointment.location || "-"}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-4 sm:p-5">
            {!selected && <div className="py-14 text-center text-muted-foreground">{tr("selectPrompt")}</div>}

            {selected && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-semibold">{selected.lotNumber || selected.id.slice(0, 8)}</h2>
                      {statusBadge(resultQ.data?.requestStatus ?? selected.requestStatus)}
                      {templateSource?.version != null && <Badge variant="outline">v{templateSource.version}</Badge>}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {selected.mineralNormalized || "-"} · {fmtQty(selected.requestedQuantity)} {selected.unit || ""} · {selected.destinationCountry || "-"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={working || selected.requestStatus !== "waiting_inspection"}
                      onClick={() => startInspection.mutate(selected.id)}
                      data-testid="qie-start"
                    >
                      {startInspection.isPending ? <Loader2Icon className="h-4 w-4 mr-1 animate-spin" /> : <PlayCircleIcon className="h-4 w-4 mr-1" />}
                      {tr("start")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={working || !canEdit || templateItems.length === 0}
                      onClick={() => saveDraft.mutate(selected.id)}
                      data-testid="qie-save-draft"
                    >
                      {saveDraft.isPending ? <Loader2Icon className="h-4 w-4 mr-1 animate-spin" /> : <SaveIcon className="h-4 w-4 mr-1" />}
                      {tr("saveDraft")}
                    </Button>
                    <Button
                      disabled={working || !canEdit || templateItems.length === 0}
                      onClick={() => {
                        if (missingRequired.length > 0) {
                          setFormError(`${tr("incomplete")}: ${missingRequired.join(", ")}`);
                          return;
                        }
                        if (missingGroups.length > 0) {
                          setFormError(`${tr("measureHint")}: ${missingGroups.map((g) => tr(g)).join(", ")}`);
                          return;
                        }
                        completeInspection.mutate(selected.id);
                      }}
                      data-testid="qie-complete"
                    >
                      {completeInspection.isPending ? <Loader2Icon className="h-4 w-4 mr-1 animate-spin" /> : <SendIcon className="h-4 w-4 mr-1" />}
                      {tr("complete")}
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-3 text-sm">
                  <div><span className="text-muted-foreground">Route: </span>{selected.route || "-"}</div>
                  <div><span className="text-muted-foreground">Buyer: </span>{selected.buyer || "-"}</div>
                  <div><span className="text-muted-foreground">Appointment: </span>{fmtWhen(selected.appointment.scheduledStart)}</div>
                </div>

                {detailQ.isError && <div className="text-sm text-destructive">{tr("detailFailed")}</div>}
                {detailQ.data?.reservation && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Reservation: </span>
                    <span className="tabular-nums">{fmtQty(detailQ.data.reservation.quantity)}</span> · {detailQ.data.reservation.status}
                  </div>
                )}

                {canEdit && blockedMsg && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900 p-3 text-sm text-amber-800 dark:text-amber-200" data-testid="qie-complete-blocked">
                    <div className="flex items-start gap-2">
                      <AlertTriangleIcon className="h-4 w-4 mt-0.5 shrink-0" />
                      <span>{blockedMsg}</span>
                    </div>
                  </div>
                )}

                {/* Checklist */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-medium flex items-center gap-2">
                      <TestTube2Icon className="h-4 w-4 text-indigo-600" />
                      {tr("checklist")}
                    </h3>
                    {activeTemplateQ.isFetching && <Loader2Icon className="h-4 w-4 animate-spin text-muted-foreground" />}
                  </div>

                  {templateItems.length === 0 ? (
                    <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                      {tr("templateMissing")}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {templateItems.map((item) => (
                        <div key={item.key} className="rounded-md border border-[#e2e8f0] dark:border-[#2d3348] p-3 space-y-3" data-testid={`qie-item-${item.key}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium">{item.label}</div>
                              <div className="text-xs text-muted-foreground font-mono">{item.key}{item.unit ? ` · ${item.unit}` : ""}{item.group ? ` · ${item.group}` : ""}</div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={item.required ? "default" : "outline"}>{item.required ? tr("required") : tr("optional")}</Badge>
                              {item.blocksOnFail && <Badge className="bg-red-600 hover:bg-red-600">{tr("blocking")}</Badge>}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {(Object.keys(ANSWER_LABELS) as Answer[]).map((answer) => {
                              const AIcon = ANSWER_LABELS[answer].icon;
                              const selectedAnswer = answers[item.key] === answer;
                              return (
                                <Button
                                  key={answer}
                                  type="button"
                                  size="sm"
                                  variant={selectedAnswer ? "default" : "outline"}
                                  disabled={!canEdit}
                                  onClick={() => setAnswer(item.key, answer)}
                                  data-testid={`qie-answer-${item.key}-${answer}`}
                                >
                                  <AIcon className="h-4 w-4 mr-1" />
                                  {isLo ? ANSWER_LABELS[answer].lo : ANSWER_LABELS[answer].en}
                                </Button>
                              );
                            })}
                          </div>

                          <div>
                            <Label htmlFor={`qie-value-${item.key}`} className="text-xs">{tr("fieldValue")}</Label>
                            <Input
                              id={`qie-value-${item.key}`}
                              value={values[item.key] ?? ""}
                              disabled={!canEdit}
                              onChange={(e) => setValues((prev) => ({ ...prev, [item.key]: e.target.value }))}
                              className="mt-1"
                              data-testid={`qie-value-${item.key}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Lab assay — 3 structured groups */}
                <section className="space-y-3">
                  <h3 className="font-medium">{tr("measurements")}</h3>
                  <div className="grid gap-3 lg:grid-cols-3">
                    {GROUP_KEYS.map((group) => {
                      const isMissing = canEdit && missingGroups.includes(group);
                      return (
                        <div
                          key={group}
                          className={`rounded-md border p-3 space-y-2 ${isMissing ? "border-amber-300 dark:border-amber-800" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
                          data-testid={`qie-group-${group}`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-medium">{tr(group)}</div>
                            {isMissing && <span className="text-[10px] text-amber-600 dark:text-amber-400">{tr("required")}</span>}
                          </div>
                          <div className="space-y-2">
                            {measurements[group].map((row, idx) => (
                              <div key={idx} className="flex gap-1.5 items-center">
                                <Input
                                  value={row.field}
                                  disabled={!canEdit}
                                  placeholder={tr("fieldName")}
                                  onChange={(e) => setMeasureField(group, idx, { field: e.target.value })}
                                  className="text-xs h-8"
                                  data-testid={`qie-measure-${group}-field-${idx}`}
                                />
                                <Input
                                  value={row.value}
                                  disabled={!canEdit}
                                  placeholder={tr("fieldVal")}
                                  onChange={(e) => setMeasureField(group, idx, { value: e.target.value })}
                                  className="text-xs h-8"
                                  data-testid={`qie-measure-${group}-value-${idx}`}
                                />
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 shrink-0"
                                  disabled={!canEdit || measurements[group].length <= 1}
                                  onClick={() => removeMeasureRow(group, idx)}
                                  aria-label="remove"
                                >
                                  <Trash2Icon className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ))}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-xs h-7"
                            disabled={!canEdit}
                            onClick={() => addMeasureRow(group)}
                            data-testid={`qie-measure-${group}-add`}
                          >
                            <PlusIcon className="h-3.5 w-3.5 mr-1" />
                            {tr("addField")}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Downstream (read-only, after completion) */}
                {isCompleted && (
                  <section className="space-y-3 border-t pt-4" data-testid="qie-downstream">
                    <h3 className="font-medium">{tr("downstream")}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="text-muted-foreground">{tr("outcome")}:</span>
                      {inspectionPassed ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600">{tr("passed")}</Badge>
                      ) : (
                        <Badge variant="destructive">{tr("failed")}</Badge>
                      )}
                      <span className="text-muted-foreground ml-2">{tr("issuance")}:</span>
                      <Badge variant="outline">
                        {resultQ.data?.issuanceStatus === "issued"
                          ? tr("issIssued")
                          : resultQ.data?.issuanceStatus === "pending"
                            ? tr("issPending")
                            : tr("issNotReady")}
                      </Badge>
                      <span className="text-muted-foreground ml-2">{tr("techSign")}:</span>
                      {signedResultQ.data?.signatureStatus === "signed" ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600">
                          {tr("signed")}{signedResultQ.data?.signerRole ? ` · ${signedResultQ.data.signerRole}` : ""}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">{tr("unsigned")}</Badge>
                      )}
                      {signedResultQ.data?.signatureStatus === "signed" && signedResultDocumentHref ? (
                        <a
                          href={signedResultDocumentHref}
                          target="_blank"
                          rel="noreferrer"
                          data-testid="qie-signed-result-document"
                          className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50 dark:text-indigo-200 dark:hover:bg-indigo-950/30"
                        >
                          <DownloadIcon className="h-3.5 w-3.5" />
                          {tr("signedDocument")}
                        </a>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{tr("paymentNote")}</p>
                  </section>
                )}
              </div>
            )}
          </Card>
        </div>
    </WorkflowAdminPageShell>
  );
}

export default QualityInspectionExecutionPage;
