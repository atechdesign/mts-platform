import { useEffect, useMemo, useState } from "react";
import { FileTextIcon, Loader2Icon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SavedCalculation } from "@/lib/calculationStore";

// Today in local time as YYYY-MM-DD — the format <input type="date"> expects.
// Avoids the UTC shift that toISOString() introduces for late-evening dates.
function todayLocalISODate(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

interface Props {
  calc: SavedCalculation;
  open: boolean;
  signedFile: File | null;
  onClose: () => void;
  onConfirm: (
    signedFile: File,
    certDocNumber: string,
    certDocDate: string,
  ) => Promise<void>;
}

/**
 * Captures the ເລກທີ + ວັນທີ that staff hand-writes on the signed/stamped
 * ໃບຢັ້ງຢືນການມອບພັນທະ before they upload it back. Without this modal those
 * numbers would never make it into the system (OCR isn't reliable enough on
 * the scanned signed copy).
 */
export function SignedCertUploadModal({
  calc,
  open,
  signedFile,
  onClose,
  onConfirm,
}: Props) {
  const [certDocNumber, setCertDocNumber] = useState("");
  const [certDocDate, setCertDocDate] = useState("");
  const [confirming, setConfirming] = useState(false);

  // Build a blob URL for the just-selected file so we can preview it without
  // uploading first. Revoked when the file changes / modal closes.
  const fileUrl = useMemo(() => {
    if (!signedFile) return "";
    return URL.createObjectURL(signedFile);
  }, [signedFile]);
  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  // Re-seed inputs from the calc record every time we open — preserves any
  // previously-saved values so staff can re-upload + correct. Falls back to
  // today's date (local) so ລົງວັນທີ defaults to today on first upload.
  useEffect(() => {
    if (open) {
      setCertDocNumber(calc.certDocNumber ?? "");
      setCertDocDate(calc.certDocDate || todayLocalISODate());
    }
  }, [open, calc.certDocNumber, calc.certDocDate]);

  const handleConfirm = async () => {
    if (!signedFile) return;
    setConfirming(true);
    try {
      await onConfirm(signedFile, certDocNumber.trim(), certDocDate.trim());
    } finally {
      setConfirming(false);
    }
  };

  const isPdf = signedFile?.type === "application/pdf";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] h-[80vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
          <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white">
            ກວດສອບເລກທີ ໃບຢັ້ງຢືນ ກ່ອນອັບໂຫຼດ
          </DialogTitle>
          <p className="text-xs text-[#64748b] mt-1">
            ຕື່ມເລກທີ ແລະ ວັນທີ ທີ່ຂຽນດ້ວຍມືຢູ່ມຸມຂວາເທິງຂອງເອກະສານທີ່ເຊັນ —
            ຂໍ້ມູນຈະຖືກບັນທຶກລົງລະບົບ ແລະ ສະແດງໃນເອກະສານ ແລະ ຕາຕະລາງ
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-0">
          {/* ── LEFT: Form ── */}
          <div className="px-6 py-4 space-y-5 border-r border-[#e2e8f0] dark:border-[#2d3348] overflow-y-auto">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-3">
                ໃບຢັ້ງຢືນການມອບພັນທະ
              </h3>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-[#64748b]">
                    ເລກທີ (ມຸມຂວາເທິງຂອງເອກະສານ)
                  </Label>
                  {/* Free-text — staff types the FULL reference exactly as
                      it appears on the stamped cert (e.g. "0312/ກສອ" or a
                      different agency code). Previously a hard-coded
                      "/ກສອ" suffix was rendered next to the input and
                      auto-appended on display; removed so officers can
                      input the actual ref without surprises. Display
                      formatter `formatCertRef()` keeps legacy rows (just
                      numeric) backward-compatible. */}
                  <Input
                    value={certDocNumber}
                    onChange={(e) => setCertDocNumber(e.target.value)}
                    placeholder="ເຊັ່ນ 0312/ກສອ"
                    autoFocus
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-[#64748b]">ລົງວັນທີ</Label>
                  <Input
                    type="date"
                    value={certDocDate}
                    onChange={(e) => setCertDocDate(e.target.value)}
                  />
                </div>
              </div>
            </section>

            {signedFile && (
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569] mb-2">
                  ໄຟລ໌ທີ່ຈະອັບໂຫຼດ
                </h3>
                <div className="bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3 space-y-1">
                  <p className="text-xs font-semibold text-[#1e293b] dark:text-white truncate">
                    {signedFile.name}
                  </p>
                  <p className="text-[11px] text-[#64748b]">
                    {(signedFile.size / 1024).toFixed(0)} KB · {signedFile.type}
                  </p>
                </div>
              </section>
            )}
          </div>

          {/* ── RIGHT: Preview ── */}
          <div className="px-6 py-4 bg-[#f8fafc] dark:bg-[#0f111a] flex flex-col overflow-hidden">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569] mb-3">
              ໃບຢັ້ງຢືນທີ່ເຊັນແລ້ວ
            </h3>
            <div className="flex-1 overflow-y-auto bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] p-3">
              {!fileUrl ? (
                <div className="flex flex-col items-center justify-center text-center py-16 text-[#64748b]">
                  <FileTextIcon className="size-14 text-[#cbd5e1] mb-4" />
                  <p className="text-sm font-semibold">ບໍ່ມີໄຟລ໌</p>
                </div>
              ) : isPdf ? (
                <iframe
                  src={fileUrl}
                  title={signedFile?.name ?? "Signed cert"}
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="flex justify-center">
                  <img
                    src={fileUrl}
                    alt={signedFile?.name ?? "Signed cert"}
                    className="max-w-full h-auto"
                  />
                </div>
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
            disabled={confirming || !certDocNumber.trim() || !signedFile}
            className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-1.5"
          >
            {confirming && <Loader2Icon className="size-3.5 animate-spin" />}
            Submit & ບັນທຶກ
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default SignedCertUploadModal;
