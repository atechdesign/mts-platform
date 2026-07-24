import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  Loader2Icon,
  ScanLineIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type {
  SavedCalculation,
  SavedCalculationItem,
} from "@/lib/calculationStore";
import { scanCommitmentNotice, scanFile } from "@/lib/ocrScanner";
import {
  getCalculationDocumentNumbers,
  makeReferenceNumber,
} from "@/lib/documentNumber";
import ResourceCalcLetter from "@/components/ResourceCalcLetter";
import { CommitmentNoticeViewer } from "@/components/CommitmentNoticeViewer";
import { AddressPicker } from "@/components/AddressPicker";
import { MasterRefSelect } from "@/components/MasterRefSelect";

interface Props {
  calc: SavedCalculation;
  open: boolean;
  onClose: () => void;
  /**
   * When the modal was opened via the "Upload ໃບແຈ້ງມອບ" entry point, this
   * is the freshly-selected file. The modal auto-runs OCR on it, shows it in
   * the Doc C carousel slot, and passes it back through `onConfirm` so the
   * parent can persist it via attachCommitmentNoticeToStep().
   */
  commitmentFile?: File | null;
  onConfirm: (
    updatedCalc: SavedCalculation,
    commitmentFile?: File | null,
  ) => Promise<void>;
}

type DocIdx = 0 | 1 | 2;
const DOC_LABELS: Record<DocIdx, string> = {
  0: "ໜັງສືແຈ້ງຈຳໜ່າຍ",
  1: "ໜັງສືຄິດໄລ່",
  2: "ໃບແຈ້ງມອບ",
};

function cloneCalc(calc: SavedCalculation): SavedCalculation {
  return {
    ...calc,
    items: calc.items.map((it) => ({ ...it })),
  };
}

/** Local calendar date as YYYY-MM-DD for <input type="date"> defaults. */
function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * Coerce a stored date/datetime string into the YYYY-MM-DD shape an
 * `<input type="date">` requires. Payment dates (taxrisPaidAt) arrive as full
 * ISO datetimes ("2026-01-05T10:30:00Z") from the payment record, which the
 * date input can't render and would otherwise show blank. Handles ISO
 * datetimes, already-correct dates, and common DD/MM/YYYY. Returns "" when
 * the value is missing or unparseable so callers can fall back to a default.
 */
function toDateInput(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // ISO datetime — take the date portion as written (no timezone shift)
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s]/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  // DD/MM/YYYY (Lao convention, e.g. "05/01/2026")
  const dmy = trimmed.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  // Last resort — let Date parse it, then read local calendar parts
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${parsed.getFullYear()}-${m}-${d}`;
  }
  return "";
}

async function urlToFile(url: string): Promise<File> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`ດາວໂຫຼດໄຟລ໌ບໍ່ສຳເລັດ (${res.status})`);
  const blob = await res.blob();
  const name = url.split("/").pop() || "file";
  return new File([blob], name, { type: blob.type });
}

/**
 * Best-effort split of an OCR'd origin string into village / district /
 * province. Lao addresses commonly read "ບ້ານ X, ເມືອງ Y, ແຂວງ Z".
 * Returns whatever it can find; missing parts come back undefined.
 */
function parseLaoAddress(raw: string | undefined): {
  village?: string;
  district?: string;
  province?: string;
} {
  if (!raw) return {};
  const text = raw.replace(/\s+/g, " ");
  const grab = (kw: string) => {
    const re = new RegExp(`${kw}\\s*([^,;\\n]+?)(?=\\s*(?:,|;|ບ້ານ|ເມືອງ|ແຂວງ|$))`, "i");
    const m = text.match(re);
    return m?.[1]?.trim() || undefined;
  };
  return {
    village: grab("ບ້ານ"),
    district: grab("ເມືອງ"),
    province: grab("ແຂວງ"),
  };
}

export function ApprovalRecheckModal({
  calc,
  open,
  onClose,
  commitmentFile,
  onConfirm,
}: Props) {
  const { toast } = useToast();
  const [edited, setEdited] = useState<SavedCalculation>(() => cloneCalc(calc));
  const [docIdx, setDocIdx] = useState<DocIdx>(0);
  const [scanningA, setScanningA] = useState(false);
  const [scanningC, setScanningC] = useState(false);
  const [autoScanning, setAutoScanning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Holds the in-flight auto-scan controller so Submit/close can cancel it.
  const scanAbortRef = useRef<AbortController | null>(null);

  // When the modal opens with a fresh commitmentFile, build a blob URL so
  // the carousel can preview it before it's been uploaded to the server.
  const commitmentFileUrl = useMemo(() => {
    if (!commitmentFile) return "";
    return URL.createObjectURL(commitmentFile);
  }, [commitmentFile]);
  useEffect(() => {
    return () => {
      if (commitmentFileUrl) URL.revokeObjectURL(commitmentFileUrl);
    };
  }, [commitmentFileUrl]);

  // Reset local state every time the modal is reopened with a new calc
  useEffect(() => {
    if (open) {
      const base = cloneCalc(calc);
      const firstItem = base.items?.[0];

      // Pre-fill empty reference numbers / dates with editable defaults so the
      // modal opens populated instead of blank. Stored / OCR values always win
      // (we only fill the empty case), and the user can edit everything. Dates
      // are coerced to the date-input's YYYY-MM-DD shape and fall back to today
      // when missing or unparseable.
      //
      // §ໜັງສືແຈ້ງຈຳໜ່າຍ (Doc A) — ສະບັບເລກທີ + ລົງວັນທີ
      if (firstItem) {
        if (!firstItem.contractNumber) {
          firstItem.contractNumber = makeReferenceNumber("SD");
        }
        firstItem.date = toDateInput(firstItem.date) || todayISO();
      }
      // §ໜັງສືຄິດໄລ່ (Doc B) — the calc-letter number defaults to the official
      // system number when the officer hasn't entered one yet.
      if (!base.letterDocNumber) {
        const { calculationNumber } = getCalculationDocumentNumbers(base);
        if (calculationNumber) base.letterDocNumber = calculationNumber;
      }
      base.letterDocDate = toDateInput(base.letterDocDate) || todayISO();
      // §ໃບແຈ້ງມອບ (Doc C) — TRX barcode, receipt number + their dates.
      // taxrisPaidAt usually arrives as a full ISO datetime that the date input
      // can't render, so coercing it also fixes the blank-render case.
      if (!base.taxrisTrackingNumber) {
        base.taxrisTrackingNumber = makeReferenceNumber("TRX");
      }
      base.taxrisTrackingDate =
        toDateInput(base.taxrisTrackingDate) || todayISO();
      if (!base.taxrisPaymentRef) {
        base.taxrisPaymentRef = makeReferenceNumber("RCPT");
      }
      base.taxrisPaidAt = toDateInput(base.taxrisPaidAt) || todayISO();
      setEdited(base);
      // If opened via the upload flow, jump straight to Doc C so the user
      // sees the file they just picked.
      setDocIdx(commitmentFile ? 2 : 0);
    }
  }, [open, calc, commitmentFile]);

  // Auto-OCR a freshly-selected commitment notice as soon as the modal
  // opens so the Doc C fields are pre-filled before the user looks.
  // This is an OPTIONAL convenience pre-fill — all Doc C fields already have
  // editable defaults, so the scan must never block Submit. It's cancellable
  // (Submit/close aborts it) and capped at 60s so a slow/unreachable OCR
  // backend can't leave the badge spinning for the full 2-minute API timeout.
  useEffect(() => {
    if (!open || !commitmentFile) return;
    const controller = new AbortController();
    scanAbortRef.current = controller;
    let cancelled = false;
    setAutoScanning(true);
    scanCommitmentNotice(commitmentFile, undefined, {
      signal: controller.signal,
      timeoutMs: 60_000,
    })
      .then((result) => {
        if (cancelled || controller.signal.aborted) return;
        setEdited((prev) => ({
          ...prev,
          taxrisTrackingNumber:
            result.taxrisTrackingNumber || prev.taxrisTrackingNumber,
          taxrisPaymentRef:
            result.taxrisPaymentRef || prev.taxrisPaymentRef,
          taxrisPaidAt: result.taxrisPaidAt || prev.taxrisPaidAt,
          grandTotalNumeric: result.paidAmount
            ? Number(result.paidAmount)
            : prev.grandTotalNumeric,
        }));
      })
      .catch((err) => {
        // Aborts (Submit/close) are intentional — stay silent.
        if (cancelled || controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast({
          variant: "destructive",
          title: "Auto-scan ໃບແຈ້ງມອບ ບໍ່ສຳເລັດ",
          description: err instanceof Error ? err.message : "ກະລຸນາລອງ Re-scan",
        });
      })
      .finally(() => {
        if (!cancelled) setAutoScanning(false);
        if (scanAbortRef.current === controller) scanAbortRef.current = null;
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, commitmentFile, toast]);

  const docA = edited.uploadedFiles?.[0] || "";
  const commitmentStep = useMemo(
    () => (edited.workflowSteps ?? []).find((s) => s?.commitmentNotice?.url),
    [edited.workflowSteps],
  );
  // Prefer the just-selected file URL; fall back to the previously-saved one.
  const docC = commitmentFileUrl || commitmentStep?.commitmentNotice?.url || "";
  const docCFileName =
    commitmentFile?.name || commitmentStep?.commitmentNotice?.fileName || "";
  const { calculationNumber } = getCalculationDocumentNumbers(edited);

  const item: SavedCalculationItem | undefined = edited.items?.[0];

  const updateTop = <K extends keyof SavedCalculation>(
    key: K,
    value: SavedCalculation[K],
  ) => setEdited((prev) => ({ ...prev, [key]: value }));

  const updateItem = <K extends keyof SavedCalculationItem>(
    key: K,
    value: SavedCalculationItem[K],
  ) =>
    setEdited((prev) => {
      if (!prev.items?.length) return prev;
      const next = [...prev.items];
      next[0] = { ...next[0], [key]: value };
      return { ...prev, items: next };
    });

  const handleRescanA = async () => {
    if (!docA) return;
    setScanningA(true);
    try {
      const file = await urlToFile(docA);
      const result = await scanFile(file);
      const originParts = parseLaoAddress(result.origin);
      setEdited((prev) => {
        const items = prev.items?.length ? [...prev.items] : [];
        if (items[0]) {
          items[0] = {
            ...items[0],
            contractNumber: result.contractNumber || items[0].contractNumber,
            date: result.date || items[0].date,
            mineralType: result.mineralType || items[0].mineralType,
            quantity: result.quantity || items[0].quantity,
            quality: result.quality || items[0].quality,
            moisture: result.moisture || items[0].moisture,
          };
        }
        return {
          ...prev,
          company: result.companyName || prev.company,
          items,
          originVillage: originParts.village || prev.originVillage,
          originDistrict: originParts.district || prev.originDistrict,
          originProvince: originParts.province || prev.originProvince,
          exportCheckpoint:
            result.exportCheckpoint || prev.exportCheckpoint,
          transitCountry: result.transitCountry || prev.transitCountry,
          destinationCountry:
            result.destinationCountry ||
            result.destination ||
            prev.destinationCountry,
          // P2 supplemental fields — fall back to existing value so a
          // partial OCR pass doesn't wipe user edits.
          buyerName: result.buyerName || prev.buyerName,
          contractDate: result.contractDate || prev.contractDate,
          hsCode: result.hsCode || prev.hsCode,
          productSize: result.productSize || prev.productSize,
          productType: result.productType || prev.productType,
          projectName: result.projectName || prev.projectName,
          batchNumber:
            typeof result.batchNumber === "number"
              ? result.batchNumber
              : prev.batchNumber,
          concessionLicense:
            result.concessionLicense || prev.concessionLicense,
          concessionLicenseDate:
            result.concessionLicenseDate || prev.concessionLicenseDate,
        };
      });
      toast({
        variant: "success",
        title: "Re-scan ໜັງສືແຈ້ງຈຳໜ່າຍ ສຳເລັດ",
        description: "ກວດສອບຄ່າທີ່ດຶງມາໃນຟອມຊ້າຍ",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Re-scan ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
      });
    } finally {
      setScanningA(false);
    }
  };

  const handleRescanC = async () => {
    setScanningC(true);
    try {
      // Prefer the just-selected file (in-memory) over the saved URL so we
      // re-scan whatever the user is actually about to submit.
      const file = commitmentFile ?? (docC ? await urlToFile(docC) : null);
      if (!file) throw new Error("ບໍ່ມີໄຟລ໌ໃບແຈ້ງມອບ");
      const result = await scanCommitmentNotice(file);
      setEdited((prev) => ({
        ...prev,
        taxrisTrackingNumber:
          result.taxrisTrackingNumber || prev.taxrisTrackingNumber,
        taxrisPaymentRef: result.taxrisPaymentRef || prev.taxrisPaymentRef,
        taxrisPaidAt: result.taxrisPaidAt || prev.taxrisPaidAt,
        grandTotalNumeric: result.paidAmount
          ? Number(result.paidAmount)
          : prev.grandTotalNumeric,
      }));
      toast({
        variant: "success",
        title: "Re-scan ໃບແຈ້ງມອບ ສຳເລັດ",
        description: "ກວດສອບເລກອ້າງອີງ TaxRIS ໃນຟອມຊ້າຍ",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Re-scan ບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : "ກະລຸນາລອງໃໝ່",
      });
    } finally {
      setScanningC(false);
    }
  };

  const handleConfirm = async () => {
    // Submitting takes whatever's in the form now (defaults + any OCR that
    // already landed). Stop a still-running auto-scan so it can't linger or
    // clobber the values the user just chose to submit.
    scanAbortRef.current?.abort();
    setAutoScanning(false);
    setConfirming(true);
    try {
      await onConfirm(edited, commitmentFile);
    } finally {
      setConfirming(false);
    }
  };

  const slidePrev = () =>
    setDocIdx((i) => ((i + 2) % 3) as DocIdx);
  const slideNext = () =>
    setDocIdx((i) => ((i + 1) % 3) as DocIdx);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-6xl w-[95vw] h-[88vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
          <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white">
            {commitmentFile
              ? "ກວດສອບຂໍ້ມູນກ່ອນອັບໂຫຼດ ໃບແຈ້ງມອບ"
              : "ກວດສອບຄ່າກ່ອນອອກ ໃບຢັ້ງຢືນການມອບພັນທະ"}
          </DialogTitle>
          <p className="text-xs text-[#64748b] mt-1">
            {commitmentFile
              ? "ລະບົບ OCR ໃບແຈ້ງມອບໃຫ້ແລ້ວ — ກວດເບິ່ງ 3 ໄຟລ໌ດ້ານຂວາ ແລະ ແກ້ໄດ້ຖ້າຜິດ ກ່ອນກົດ Submit"
              : "ຕິດເບິ່ງຄ່າທີ່ດຶງມາຈາກ OCR ແລະ ລະບົບ — ແກ້ໄດ້ຖ້າຜິດ ກ່ອນກົດອະນຸມັດ"}
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-0">
          {/* ── LEFT: Editable form ── */}
          <div className="px-6 py-4 space-y-5 border-r border-[#e2e8f0] dark:border-[#2d3348] overflow-y-auto">
            {/* Section: Company */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ບໍລິສັດ
              </h3>
              <div className="grid grid-cols-1 gap-2">
                <Field label="ຊື່ບໍລິສັດ">
                  <Input
                    value={edited.company}
                    onChange={(e) => updateTop("company", e.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="TIN">
                    <Input
                      value={edited.companyTin}
                      onChange={(e) => updateTop("companyTin", e.target.value)}
                    />
                  </Field>
                  <Field label="ເບີໂທ">
                    <Input
                      value={edited.companyPhone}
                      onChange={(e) =>
                        updateTop("companyPhone", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Section: Doc A — sales notice (OCR) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5]">
                  ໜັງສືແຈ້ງຈຳໜ່າຍ (Doc A — OCR)
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={handleRescanA}
                  disabled={!docA || scanningA}
                >
                  {scanningA ? (
                    <Loader2Icon className="size-3 animate-spin" />
                  ) : (
                    <ScanLineIcon className="size-3" />
                  )}
                  Re-scan
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="ສະບັບເລກທີ">
                  <Input
                    value={item?.contractNumber ?? ""}
                    onChange={(e) => updateItem("contractNumber", e.target.value)}
                  />
                </Field>
                <Field label="ລົງວັນທີ">
                  <Input
                    type="date"
                    value={item?.date ?? ""}
                    onChange={(e) => updateItem("date", e.target.value)}
                  />
                </Field>
                <Field label="ປະເພດແຮ່">
                  <Input
                    value={item?.mineralLabel ?? ""}
                    onChange={(e) =>
                      updateItem("mineralLabel", e.target.value)
                    }
                  />
                </Field>
                <Field label="ຈຳນວນ">
                  <Input
                    value={item?.quantity ?? ""}
                    onChange={(e) => updateItem("quantity", e.target.value)}
                  />
                </Field>
                <Field label="ຄຸນະພາບ %">
                  <Input
                    value={item?.quality ?? ""}
                    onChange={(e) => updateItem("quality", e.target.value)}
                  />
                </Field>
                <Field label="ຄວາມຊຸ່ມ %">
                  <Input
                    value={item?.moisture ?? ""}
                    onChange={(e) => updateItem("moisture", e.target.value)}
                  />
                </Field>
                <Field label="ລາຄາແຕ່ ($/ໂຕນ)">
                  <Input
                    value={item?.marketPrice ?? ""}
                    onChange={(e) =>
                      updateItem("marketPrice", e.target.value)
                    }
                  />
                </Field>
              </div>
            </section>

            {/* Section: ຂໍ້ມູນຄິດໄລ່ຄ່າຊັບພະຍາກອນ */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ຂໍ້ມູນຄິດໄລ່ຄ່າຊັບພະຍາກອນ
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <Field label="ຄັ້ງທີ">
                  <Input
                    type="number"
                    min="1"
                    value={edited.letterCallNumber ?? 1}
                    onChange={(e) =>
                      updateTop(
                        "letterCallNumber",
                        parseInt(e.target.value, 10) || 1,
                      )
                    }
                  />
                </Field>
                <Field label="ສະບັບເລກທີ">
                  <Input
                    value={edited.letterDocNumber ?? ""}
                    onChange={(e) =>
                      updateTop("letterDocNumber", e.target.value)
                    }
                    placeholder={`(ລະບົບ: ${calculationNumber})`}
                  />
                </Field>
                <Field label="ລົງວັນທີ">
                  <Input
                    type="date"
                    value={edited.letterDocDate ?? ""}
                    onChange={(e) => updateTop("letterDocDate", e.target.value)}
                  />
                </Field>
                <Field label="ອັດຕາ %">
                  <Input
                    type="number"
                    step="0.01"
                    value={item?.rate ?? 0}
                    onChange={(e) =>
                      updateItem("rate", parseFloat(e.target.value) || 0)
                    }
                  />
                </Field>
                <Field label="ຄ່າທຳນຽມລວມ ($)">
                  <Input
                    type="number"
                    step="0.01"
                    value={edited.grandTotalNumeric || 0}
                    onChange={(e) =>
                      updateTop(
                        "grandTotalNumeric",
                        parseFloat(e.target.value) || 0,
                      )
                    }
                  />
                </Field>
              </div>
            </section>

            {/* Section: ຕົ້ນທາງ — master-data-backed searchable address
                picker (ບ້ານ / ເມືອງ / ແຂວງ) replacing the free-text inputs.
                Stores nameLao strings, so it's backward-compatible with the
                existing originVillage/District/Province fields and any
                OCR-prefilled values (shown as a "(legacy)" option if not in
                the master data). */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ຕົ້ນທາງ
              </h3>
              <AddressPicker
                province={edited.originProvince ?? ""}
                district={edited.originDistrict ?? ""}
                village={edited.originVillage ?? ""}
                onChange={(next) =>
                  setEdited((prev) => ({
                    ...prev,
                    originProvince: next.province,
                    originDistrict: next.district,
                    originVillage: next.village,
                  }))
                }
                testIdPrefix="recheck-origin"
              />
            </section>

            {/* Section: ການຂົນສົ່ງ */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ການຂົນສົ່ງ
              </h3>
              <div className="grid grid-cols-1 gap-2">
                <Field label="ສົ່ງອອກຜ່ານດ່ານ">
                  <MasterRefSelect
                    endpoint="/api/master-data/checkpoints"
                    value={edited.exportCheckpoint ?? ""}
                    onChange={(v) => updateTop("exportCheckpoint", v)}
                    placeholder="-- ເລືອກດ່ານ --"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="ຜ່ານປະເທດ">
                    <MasterRefSelect
                      endpoint="/api/master-data/countries"
                      value={edited.transitCountry ?? ""}
                      onChange={(v) => updateTop("transitCountry", v)}
                      placeholder="-- ເລືອກປະເທດ --"
                    />
                  </Field>
                  <Field label="ປະເທດທີ່ຈຳໜ່າຍ">
                    <MasterRefSelect
                      endpoint="/api/master-data/countries"
                      value={edited.destinationCountry ?? ""}
                      onChange={(v) => updateTop("destinationCountry", v)}
                      placeholder="-- ເລືອກປະເທດ --"
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Section: Mineral spec & buyer (P2 OCR fields) — surfaced
                so staff can verify what OCR extracted from
                ໜັງສືແຈ້ງການຈຳໜ່າຍ. All optional; legacy calcs without
                these values just show empty inputs. */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ຂໍ້ມູນຜະລິດຕະພັນ & ຜູ້ຊື້
              </h3>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Field label="HS code">
                    <Input
                      value={edited.hsCode ?? ""}
                      onChange={(e) => updateTop("hsCode", e.target.value)}
                      placeholder="26.01"
                    />
                  </Field>
                  <Field label="ຂະໜາດ (Product size)">
                    <Input
                      value={edited.productSize ?? ""}
                      onChange={(e) =>
                        updateTop("productSize", e.target.value)
                      }
                      placeholder="≤ 15 Cm"
                    />
                  </Field>
                </div>
                <Field label="ປະເພດຜະລິດຕະພັນ">
                  <Input
                    value={edited.productType ?? ""}
                    onChange={(e) => updateTop("productType", e.target.value)}
                    placeholder="ແຮ່ເຫຼັກນຳເຄາະຍາດ (Iron ore crushed)"
                  />
                </Field>
                <Field label="ຊື່ຜູ້ຮັບຊື້ (Foreign buyer)">
                  <Input
                    value={edited.buyerName ?? ""}
                    onChange={(e) => updateTop("buyerName", e.target.value)}
                    placeholder="ບໍລິສັດ ... co. LTD"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="ສັນຍາຊື້-ຂາຍ ລົງວັນທີ">
                    <Input
                      type="date"
                      value={edited.contractDate ?? ""}
                      onChange={(e) =>
                        updateTop("contractDate", e.target.value)
                      }
                    />
                  </Field>
                  <Field label="ຄັ້ງທີ (Batch)">
                    <Input
                      type="number"
                      min={1}
                      value={
                        typeof edited.batchNumber === "number"
                          ? String(edited.batchNumber)
                          : ""
                      }
                      onChange={(e) => {
                        const raw = parseInt(e.target.value, 10);
                        updateTop(
                          "batchNumber",
                          Number.isFinite(raw) && raw >= 1 ? raw : undefined,
                        );
                      }}
                      placeholder="1"
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Section: Concession reference (P2 OCR fields) */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-2">
                ຂໍ້ມູນສຳປະທານ
              </h3>
              <div className="space-y-2">
                <Field label="ໂຄງການ (Project name)">
                  <Input
                    value={edited.projectName ?? ""}
                    onChange={(e) => updateTop("projectName", e.target.value)}
                    placeholder="ໂຄງການຕິດດາວ"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="ໃບອະນຸຍາດສຳປະທານ">
                    <Input
                      value={edited.concessionLicense ?? ""}
                      onChange={(e) =>
                        updateTop("concessionLicense", e.target.value)
                      }
                      placeholder="001-24/ພນ.ກຄບ6"
                    />
                  </Field>
                  <Field label="ໃບອະນຸຍາດ ລົງວັນທີ">
                    <Input
                      type="date"
                      value={edited.concessionLicenseDate ?? ""}
                      onChange={(e) =>
                        updateTop("concessionLicenseDate", e.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Section: Doc C — commitment notice (OCR) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] flex items-center gap-2">
                  ໃບແຈ້ງມອບ (Doc C — OCR)
                  {autoScanning && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#0284c7] bg-[#e0f2fe] px-1.5 py-0.5 rounded">
                      <Loader2Icon className="size-2.5 animate-spin" />
                      ກຳລັງ scan...
                    </span>
                  )}
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={handleRescanC}
                  disabled={(!docC && !commitmentFile) || scanningC}
                >
                  {scanningC ? (
                    <Loader2Icon className="size-3 animate-spin" />
                  ) : (
                    <ScanLineIcon className="size-3" />
                  )}
                  Re-scan
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="ເລກບາໂຄດ ໃບແຈ້ງມອບ (TRX)">
                  <Input
                    value={edited.taxrisTrackingNumber ?? ""}
                    onChange={(e) =>
                      updateTop("taxrisTrackingNumber", e.target.value)
                    }
                    placeholder="TRX-2026-..."
                  />
                </Field>
                <Field label="ລົງວັນທີ (ໃບແຈ້ງມອບ)">
                  <Input
                    type="date"
                    value={edited.taxrisTrackingDate ?? ""}
                    onChange={(e) =>
                      updateTop("taxrisTrackingDate", e.target.value)
                    }
                  />
                </Field>
                <Field label="ເລກທີ ໃບຮັບເງິນ">
                  <Input
                    value={edited.taxrisPaymentRef ?? ""}
                    onChange={(e) =>
                      updateTop("taxrisPaymentRef", e.target.value)
                    }
                    placeholder="PAT-RCEL-..."
                  />
                </Field>
                <Field label="ວັນທີຊຳລະ (ໃບຮັບເງິນ)">
                  <Input
                    type="date"
                    value={edited.taxrisPaidAt ?? ""}
                    onChange={(e) =>
                      updateTop("taxrisPaidAt", e.target.value)
                    }
                  />
                </Field>
                <Field label="ມອບເປັນສະກຸນເງິນຕ່າງປະເທດ ($)">
                  <Input
                    type="number"
                    step="0.01"
                    value={edited.grandTotalNumeric || 0}
                    onChange={(e) =>
                      updateTop(
                        "grandTotalNumeric",
                        parseFloat(e.target.value) || 0,
                      )
                    }
                  />
                </Field>
              </div>
            </section>
          </div>

          {/* ── RIGHT: Document carousel ── */}
          <div className="px-6 py-4 bg-[#f8fafc] dark:bg-[#0f111a] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                {DOC_LABELS[docIdx]}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={slidePrev}
                  className="size-7 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] hover:bg-[#f1f5f9] flex items-center justify-center"
                  aria-label="Previous document"
                >
                  <ChevronLeftIcon className="size-4" />
                </button>
                <div className="flex gap-1.5">
                  {([0, 1, 2] as DocIdx[]).map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setDocIdx(i)}
                      className={`size-2 rounded-full transition-colors ${i === docIdx ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"
                        }`}
                      aria-label={`Document ${i + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={slideNext}
                  className="size-7 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] hover:bg-[#f1f5f9] flex items-center justify-center"
                  aria-label="Next document"
                >
                  <ChevronRightIcon className="size-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] p-3">
              {docIdx === 0 && <DocAPreview url={docA} />}
              {docIdx === 1 && <ResourceCalcLetter calc={edited} zoom={75} />}
              {docIdx === 2 && (
                docC ? (
                  <DocCPreview
                    url={docC}
                    fileName={docCFileName}
                    fileType={commitmentFile?.type}
                  />
                ) : (
                  <CommitmentNoticeViewer calc={edited} />
                )
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-end gap-2 shrink-0 bg-white dark:bg-[#1a1d2e]">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={confirming}
          >
            ຍົກເລີກ
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={confirming}
            className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-1.5"
          >
            {confirming && <Loader2Icon className="size-3.5 animate-spin" />}
            {commitmentFile
              ? autoScanning
                ? "Submit ໂດຍບໍ່ລໍ scan"
                : "Submit & ບັນທຶກ"
              : "Save & Approve"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-[#64748b]">{label}</Label>
      {children}
    </div>
  );
}

function DocAPreview({ url }: { url: string }) {
  if (!url) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-16 text-[#64748b]">
        <FileTextIcon className="size-14 text-[#cbd5e1] mb-4" />
        <p className="text-sm font-semibold mb-1">ບໍ່ມີໄຟລ໌ໜັງສືແຈ້ງຈຳໜ່າຍ</p>
        <p className="text-xs text-[#94a3b8] max-w-sm leading-relaxed">
          ຍັງບໍ່ໄດ້ອັບໂຫຼດໃນຂັ້ນຕອນສ້າງການຄິດໄລ່
        </p>
      </div>
    );
  }
  const isPdf = url.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    return (
      <iframe
        src={url}
        title="Doc A"
        className="w-full h-full border-0"
      />
    );
  }
  return (
    <div className="flex justify-center">
      <img
        src={url}
        alt="ໜັງສືແຈ້ງຈຳໜ່າຍ"
        className="max-w-full h-auto"
      />
    </div>
  );
}

/**
 * Renders the commitment notice. Works for both blob URLs (in-memory file
 * just selected) and saved URLs (already attached to the step).
 */
function DocCPreview({
  url,
  fileName,
  fileType,
}: {
  url: string;
  fileName: string;
  fileType?: string;
}) {
  const isPdf = fileType
    ? fileType === "application/pdf"
    : url.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    return (
      <div className="w-full h-full flex flex-col">
        <iframe
          src={url}
          title={fileName || "Doc C"}
          className="w-full flex-1 border-0"
        />
        {fileName && (
          <p className="text-xs text-[#64748b] mt-2 text-center shrink-0">
            {fileName}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <img src={url} alt={fileName || "ໃບແຈ້ງມອບ"} className="max-w-full h-auto" />
      {fileName && <p className="text-xs text-[#64748b]">{fileName}</p>}
    </div>
  );
}

export default ApprovalRecheckModal;
