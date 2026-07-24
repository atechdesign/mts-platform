// Web version of the mobile checkpoint-duties inspection checklist
// (mts-app-v3 app/checkpoint-duties.tsx). Lets a checkpoint/government officer
// perform the truck inspection from /checkpoint-officer in the browser:
// loads the manifest document bundle + active checklist template, captures
// per-item pass/fail/na answers, observed weight/plate, and POSTs the same
// /api/transport-manifests/:id/inspections payload the app sends.
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FleetPlateFlag } from "@/components/PlateCountryFlag";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  CHECKPOINT_INSPECTIONS_QUERY_KEY,
  evaluateInspectionSubmitGate,
  fetchActiveCheckpointTemplate,
  fetchManifestDocumentBundle,
  submitManifestInspection,
  type CheckpointChecklistTemplate,
  type CheckpointInspectionResult,
  type ChecklistItemResult,
  type InspectionChecklistAnswer,
} from "@/lib/checkpointInspections";
import {
  TRANSPORT_MANIFESTS_BASE_KEY,
  type TransportManifestView,
} from "@/lib/transportManifests";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  FileTextIcon,
  Loader2Icon,
  MinusCircleIcon,
  PauseCircleIcon,
  ScaleIcon,
  TruckIcon,
  XCircleIcon,
} from "lucide-react";

type Lang = "lo" | "en";

type Props = {
  manifest: TransportManifestView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lang: Lang;
};

const ITEM_RESULT_OPTIONS: Array<{
  value: ChecklistItemResult;
  lo: string;
  en: string;
  color: string;
  activeCls: string;
  Icon: typeof CheckCircle2Icon;
}> = [
  {
    value: "pass",
    lo: "ຜ່ານ",
    en: "Pass",
    color: "#059669",
    activeCls: "border-[#059669] bg-[#ecfdf5] text-[#059669] dark:bg-[#0b3324]",
    Icon: CheckCircle2Icon,
  },
  {
    value: "fail",
    lo: "ບໍ່ຜ່ານ",
    en: "Fail",
    color: "#dc2626",
    activeCls: "border-[#dc2626] bg-[#fef2f2] text-[#dc2626] dark:bg-[#3f1d1d]",
    Icon: XCircleIcon,
  },
  {
    value: "na",
    lo: "N/A",
    en: "N/A",
    color: "#64748b",
    activeCls: "border-[#64748b] bg-[#f1f5f9] text-[#475569] dark:bg-[#1e2235] dark:text-[#94a3b8]",
    Icon: MinusCircleIcon,
  },
];

const OVERALL_OPTIONS: Array<{
  value: CheckpointInspectionResult;
  lo: string;
  en: string;
  activeCls: string;
  Icon: typeof CheckCircle2Icon;
}> = [
  {
    value: "pass",
    lo: "ຜ່ານ",
    en: "Pass",
    activeCls: "border-[#059669] bg-[#ecfdf5] text-[#059669] dark:bg-[#0b3324]",
    Icon: CheckCircle2Icon,
  },
  {
    value: "hold",
    lo: "ພັກລໍຖ້າກວດ",
    en: "Hold",
    activeCls: "border-[#d97706] bg-[#fffbeb] text-[#b45309] dark:bg-[#3f2d05]",
    Icon: PauseCircleIcon,
  },
  {
    value: "fail",
    lo: "ບໍ່ຜ່ານ",
    en: "Fail",
    activeCls: "border-[#dc2626] bg-[#fef2f2] text-[#dc2626] dark:bg-[#3f1d1d]",
    Icon: XCircleIcon,
  },
];

function text(value: unknown): string {
  const s = String(value ?? "").trim();
  return s || "";
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

// Admin has no AuthProvider — the logged-in profile lives in
// localStorage.mts_auth. Used as the officerName fallback the API accepts.
function currentUserName(): string | null {
  try {
    const raw = localStorage.getItem("mts_auth"); // allowed: auth profile read
    if (!raw) return null;
    const user = JSON.parse(raw);
    const name = String(user?.name ?? "").trim();
    return name || null;
  } catch {
    return null;
  }
}

function initialAnswers(
  template: CheckpointChecklistTemplate,
): Record<string, InspectionChecklistAnswer> {
  return Object.fromEntries(
    template.items.map((item) => [
      item.key,
      {
        key: item.key,
        result: "na" as ChecklistItemResult,
        value: item.inputType === "number" ? "" : null,
        notes: "",
      },
    ]),
  );
}

export function CheckpointInspectionDialog({
  manifest,
  open,
  onOpenChange,
  lang,
}: Props) {
  const lo = lang === "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const manifestId = manifest?.id ?? "";

  const {
    data: bundle,
    isLoading: bundleLoading,
    error: bundleError,
  } = useQuery({
    queryKey: ["/api/transport-manifests", manifestId, "document-bundle"],
    queryFn: () => fetchManifestDocumentBundle(manifestId),
    enabled: open && !!manifestId,
    staleTime: 0,
  });

  // The view model and the raw manifest carry the same checkpoint ref; prefer
  // the bundle's (authoritative) once loaded so the template matches the gate.
  const checkpointCode =
    text(bundle?.manifest?.checkpoint_id ?? bundle?.manifest?.checkpointId) ||
    text(manifest?.checkpointId) ||
    null;

  const {
    data: template,
    isLoading: templateLoading,
    error: templateError,
  } = useQuery({
    queryKey: [
      "/api/checkpoint-inspection/templates/active",
      checkpointCode ?? "",
    ],
    queryFn: () => fetchActiveCheckpointTemplate(checkpointCode),
    enabled: open && !!manifestId && !bundleLoading,
    staleTime: 60_000,
  });

  const [answers, setAnswers] = useState<
    Record<string, InspectionChecklistAnswer>
  >({});
  const [overallResult, setOverallResult] =
    useState<CheckpointInspectionResult>("hold");
  const [actualWeight, setActualWeight] = useState("");
  const [plateSeen, setPlateSeen] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Fresh answer sheet whenever the dialog opens on a manifest or the active
  // template (version) changes underneath it.
  useEffect(() => {
    if (!open || !template) return;
    setAnswers(initialAnswers(template));
    setOverallResult("hold");
    setNotes("");
  }, [open, manifestId, template]);

  useEffect(() => {
    if (!open) return;
    setActualWeight(
      text(
        bundle?.manifest?.actual_weight ?? bundle?.manifest?.actualWeight ?? "",
      ),
    );
    setPlateSeen(text(bundle?.manifest?.plate ?? manifest?.plate));
  }, [open, manifestId, bundle, manifest?.plate]);

  const updateAnswer = (
    key: string,
    patch: Partial<InspectionChecklistAnswer>,
  ) => {
    setAnswers((prev) => ({
      ...prev,
      [key]: {
        key,
        result: prev[key]?.result ?? "na",
        value: prev[key]?.value ?? null,
        notes: prev[key]?.notes ?? "",
        ...patch,
      },
    }));
  };

  const blockingFailure = useMemo(
    () =>
      !!template &&
      template.items.some(
        (item) =>
          item.blocksClearanceOnFail && answers[item.key]?.result === "fail",
      ),
    [template, answers],
  );

  const finalResult: CheckpointInspectionResult = blockingFailure
    ? "fail"
    : overallResult;

  const gate = useMemo(
    () =>
      evaluateInspectionSubmitGate({
        template: template ?? null,
        answers,
        finalResult,
        notes,
        lo,
      }),
    [template, answers, finalResult, notes, lo],
  );

  const previousInspections = bundle?.inspectionHistory?.length ?? 0;

  const submit = async () => {
    if (!manifest || !template || !gate.canSubmit || submitting) return;
    setSubmitting(true);
    try {
      await submitManifestInspection({
        manifestId: manifest.id,
        checkpointCode,
        checklistTemplateId: template.id,
        result: finalResult,
        actualWeight: numberOrNull(actualWeight),
        plateSeen: plateSeen.trim() || null,
        notes: notes.trim() || null,
        items: Object.values(answers),
        officerName: currentUserName(),
      });
      const resultLabel = OVERALL_OPTIONS.find((o) => o.value === finalResult);
      toast({
        title: lo ? "ບັນທຶກຜົນກວດແລ້ວ" : "Inspection saved",
        description: `${manifest.id} · ${lo ? resultLabel?.lo : resultLabel?.en}`,
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: CHECKPOINT_INSPECTIONS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: TRANSPORT_MANIFESTS_BASE_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["/api/transport-manifests", manifest.id, "document-bundle"],
        }),
      ]);
      onOpenChange(false);
    } catch (err: any) {
      toast({
        title: lo ? "ບັນທຶກຜົນກວດບໍ່ສຳເລັດ" : "Inspection save failed",
        description: String(err?.message ?? err),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const loading = bundleLoading || templateLoading;
  const loadError = bundleError || templateError;

  const fieldCls =
    "h-9 border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm";
  const labelCls =
    "text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8]";

  return (
    <Dialog open={open} onOpenChange={(v) => !submitting && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto font-['Noto_Sans_Lao','Inter',sans-serif] dark:bg-[#1a1d2e]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
            <span className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center">
              <ClipboardCheckIcon className="size-4 text-[#4f46e5] dark:text-[#a5b4fc]" />
            </span>
            {lo ? "ກວດລົດຕາມ Checklist ທີ່ດ່ານ" : "Checkpoint Inspection Checklist"}
            <span className="font-mono text-xs font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
              {manifestId}
            </span>
          </DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#64748b] dark:text-[#94a3b8]">
            <Loader2Icon className="size-4 animate-spin" />
            {lo ? "ກຳລັງໂຫຼດເອກະສານ ແລະ checklist..." : "Loading documents and checklist..."}
          </div>
        )}

        {!loading && loadError ? (
          <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] dark:bg-[#3f1d1d] dark:border-[#7f1d1d] p-4 text-sm text-[#b91c1c] dark:text-[#fca5a5]">
            {String((loadError as any)?.message ?? loadError)}
          </div>
        ) : null}

        {!loading && !loadError && manifest && (
          <div className="space-y-4">
            {/* Manifest summary */}
            <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] p-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-[12px]">
                <div>
                  <p className={labelCls}>{lo ? "ບໍລິສັດ" : "Company"}</p>
                  <p className="font-semibold text-[#1e293b] dark:text-white truncate">
                    {manifest.company || "—"}
                  </p>
                </div>
                <div>
                  <p className={labelCls}>{lo ? "ແຮ່ທາດ" : "Mineral"}</p>
                  <p className="font-semibold text-[#1e293b] dark:text-white truncate">
                    {manifest.mineral || "—"}
                  </p>
                </div>
                <div>
                  <p className={labelCls}>{lo ? "ທະບຽນລົດ" : "Plate"}</p>
                  <p className="flex items-center gap-1.5 font-mono font-semibold text-[#1e293b] dark:text-white">
                    <FleetPlateFlag plate={manifest.plate} size={13} />
                    <span>{manifest.plate || "—"}</span>
                  </p>
                </div>
                <div>
                  <p className={labelCls}>
                    {lo ? "ນ້ຳໜັກແຈ້ງ (ໂຕນ)" : "Declared (T)"}
                  </p>
                  <p className="font-semibold tabular-nums text-[#1e293b] dark:text-white">
                    {manifest.declaredWeight || "—"}
                  </p>
                </div>
              </div>
              {previousInspections > 0 && (
                <p className="mt-2 text-[11px] text-[#d97706] flex items-center gap-1">
                  <AlertTriangleIcon className="size-3" />
                  {lo
                    ? `ລົດຄັນນີ້ເຄີຍຖືກກວດແລ້ວ ${previousInspections} ຄັ້ງ`
                    : `Already inspected ${previousInspections} time(s)`}
                </p>
              )}
            </div>

            {/* Document presence from the bundle */}
            {bundle?.documents?.length ? (
              <div>
                <p className="text-[12px] font-bold text-[#1e293b] dark:text-white mb-1.5 flex items-center gap-1.5">
                  <FileTextIcon className="size-3.5 text-[#4f46e5]" />
                  {lo ? "ເອກະສານປະກອບ" : "Attached documents"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {bundle.documents.map((doc) => {
                    const chip = (
                      <span
                        key={doc.type}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          doc.present
                            ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d] dark:bg-[#0f3d22] dark:border-[#14532d] dark:text-[#86efac]"
                            : doc.required
                              ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c] dark:bg-[#3f1d1d] dark:border-[#7f1d1d] dark:text-[#fca5a5]"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#94a3b8] dark:bg-[#1e2235] dark:border-[#2d3348]"
                        }`}
                      >
                        {doc.present ? (
                          <CheckCircle2Icon className="size-3" />
                        ) : (
                          <XCircleIcon className="size-3" />
                        )}
                        {doc.labelLao || doc.type}
                        {doc.code ? ` · ${doc.code}` : ""}
                      </span>
                    );
                    return doc.url ? (
                      <a
                        key={doc.type}
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:opacity-80"
                      >
                        {chip}
                      </a>
                    ) : (
                      chip
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Observed at checkpoint */}
            <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3">
              <p className="text-[12px] font-bold text-[#1e293b] dark:text-white mb-2 flex items-center gap-1.5">
                <ScaleIcon className="size-3.5 text-[#4f46e5]" />
                {lo ? "ຂໍ້ມູນກວດພົບໜ້າດ່ານ" : "Observed at checkpoint"}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className={`${labelCls} mb-1`}>
                    {lo ? "ນ້ຳໜັກຊັ່ງຈິງ (ໂຕນ)" : "Actual weight (T)"}
                  </p>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={actualWeight}
                    onChange={(e) => setActualWeight(e.target.value)}
                    placeholder="0"
                    className={`${fieldCls} tabular-nums`}
                    data-testid="inspection-actual-weight"
                  />
                </div>
                <div>
                  <p className={`${labelCls} mb-1`}>
                    {lo ? "ທະບຽນທີ່ເຫັນ" : "Plate seen"}
                  </p>
                  <Input
                    value={plateSeen}
                    onChange={(e) => setPlateSeen(e.target.value)}
                    placeholder={manifest.plate || "—"}
                    className={`${fieldCls} font-mono`}
                    data-testid="inspection-plate-seen"
                  />
                </div>
              </div>
            </div>

            {/* Checklist items */}
            {template && (
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[12px] font-bold text-[#1e293b] dark:text-white flex items-center gap-1.5">
                    <ClipboardCheckIcon className="size-3.5 text-[#4f46e5]" />
                    {lo ? template.nameLao : template.nameEn || template.nameLao}
                  </p>
                  <span className="text-[10px] text-[#94a3b8]">
                    v{template.version} · {template.items.length}{" "}
                    {lo ? "ລາຍການ" : "items"}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {template.items.map((item, index) => {
                    const answer = answers[item.key];
                    const showValueInput =
                      item.inputType === "number" || item.inputType === "text";
                    return (
                      <div
                        key={item.key}
                        className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] p-2.5"
                        data-testid={`inspection-item-${item.key}`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="w-6 h-6 rounded-md bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-semibold text-[#1e293b] dark:text-white leading-snug">
                              {lo ? item.labelLao : item.labelEn || item.labelLao}
                            </p>
                            <div className="flex flex-wrap gap-2 mt-0.5">
                              {item.required && (
                                <span className="text-[10px] font-bold text-[#d97706]">
                                  {lo ? "ຕ້ອງກວດ" : "Required"}
                                </span>
                              )}
                              {item.blocksClearanceOnFail && (
                                <span className="text-[10px] font-bold text-[#dc2626]">
                                  {lo ? "Block ຖ້າ fail" : "Blocks on fail"}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            {ITEM_RESULT_OPTIONS.map((option) => {
                              const active = answer?.result === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() =>
                                    updateAnswer(item.key, {
                                      result: option.value,
                                    })
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors ${
                                    active
                                      ? option.activeCls
                                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
                                  }`}
                                  data-testid={`inspection-item-${item.key}-${option.value}`}
                                >
                                  <option.Icon className="size-3" />
                                  {lo ? option.lo : option.en}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div
                          className={`mt-2 grid gap-2 ${showValueInput ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}
                        >
                            {showValueInput && (
                              <Input
                                type={item.inputType === "number" ? "number" : "text"}
                                inputMode={
                                  item.inputType === "number" ? "decimal" : "text"
                                }
                                value={String(answer?.value ?? "")}
                                onChange={(e) =>
                                  updateAnswer(item.key, {
                                    value: e.target.value,
                                  })
                                }
                                placeholder={
                                  item.inputType === "number"
                                    ? "0"
                                    : lo
                                      ? "ຄ່າທີ່ກວດໄດ້"
                                      : "Observed value"
                                }
                                className="h-8 border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs"
                              />
                            )}
                            <Input
                              value={String(answer?.notes ?? "")}
                              onChange={(e) =>
                                updateAnswer(item.key, { notes: e.target.value })
                              }
                              placeholder={lo ? "ບັນທຶກລາຍການນີ້" : "Item note"}
                              className="h-8 border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs"
                            />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Overall result + notes */}
            <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3">
              <p className="text-[12px] font-bold text-[#1e293b] dark:text-white mb-2">
                {lo ? "ສະຫຼຸບຜົນກວດ" : "Overall result"}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {OVERALL_OPTIONS.map((option) => {
                  const active = finalResult === option.value;
                  const disabled = blockingFailure && option.value !== "fail";
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setOverallResult(option.value)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[12px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? option.activeCls
                          : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
                      }`}
                      data-testid={`inspection-overall-${option.value}`}
                    >
                      <option.Icon className="size-3.5" />
                      {lo ? option.lo : option.en}
                    </button>
                  );
                })}
              </div>
              {blockingFailure && (
                <p className="mt-2 text-[11px] text-[#dc2626] flex items-center gap-1">
                  <AlertTriangleIcon className="size-3" />
                  {lo
                    ? "ມີລາຍການ Block ບໍ່ຜ່ານ — ຜົນກວດຖືກບັງຄັບເປັນ ບໍ່ຜ່ານ"
                    : "A blocking item failed — result is forced to Fail"}
                </p>
              )}
              <div className="mt-3">
                <p className={`${labelCls} mb-1`}>
                  {lo ? "ບັນທຶກລວມ" : "Notes"}
                  {finalResult === "fail" && (
                    <span className="text-[#dc2626]">
                      {" "}
                      · {lo ? "ຕ້ອງລະບຸເມື່ອບໍ່ຜ່ານ" : "required on fail"}
                    </span>
                  )}
                </p>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    lo
                      ? "ເຫດຜົນ / ສິ່ງທີ່ກວດພົບ..."
                      : "Reason / findings..."
                  }
                  className="min-h-[64px] border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm"
                  data-testid="inspection-notes"
                />
              </div>
            </div>

            {/* Submit gate hint — mirrors the mobile inline hint (no Alert) */}
            {!gate.canSubmit && template && (
              <div
                className="rounded-xl border border-[#fde68a] bg-[#fffbeb] dark:bg-[#3f2d05] dark:border-[#a16207] p-3 text-[11px] text-[#a16207] dark:text-[#fcd34d]"
                data-testid="inspection-gate-hint"
              >
                {gate.missingRequired.length > 0 && (
                  <p>
                    {lo
                      ? `ຍັງບໍ່ໄດ້ກວດລາຍການທີ່ຕ້ອງກວດ ${gate.missingRequired.length} ລາຍການ: `
                      : `${gate.missingRequired.length} required item(s) unanswered: `}
                    {gate.missingRequired.slice(0, 3).join(", ")}
                    {gate.missingRequired.length > 3 ? " …" : ""}
                  </p>
                )}
                {gate.needsFailNote && (
                  <p>
                    {lo
                      ? "ຜົນກວດ ບໍ່ຜ່ານ ຕ້ອງລະບຸບັນທຶກລວມ"
                      : "A failed inspection requires an overall note"}
                  </p>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => onOpenChange(false)}
                className="h-9 px-4 text-xs font-semibold border-[#e2e8f0] dark:border-[#2d3348] font-['Noto_Sans_Lao','Inter',sans-serif]"
              >
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                type="button"
                disabled={!gate.canSubmit || submitting}
                onClick={() => void submit()}
                className="h-9 px-4 bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]"
                data-testid="inspection-submit"
              >
                {submitting ? (
                  <Loader2Icon className="size-3.5 mr-1.5 animate-spin" />
                ) : (
                  <TruckIcon className="size-3.5 mr-1.5" />
                )}
                {submitting
                  ? lo
                    ? "ກຳລັງບັນທຶກ..."
                    : "Saving..."
                  : lo
                    ? "ບັນທຶກຜົນກວດ"
                    : "Submit inspection"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default CheckpointInspectionDialog;
