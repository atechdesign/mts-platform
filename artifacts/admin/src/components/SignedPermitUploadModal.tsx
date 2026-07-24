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

// Editable default for the hand-written cert number (top-right corner of the
// signed document, e.g. "0312"). The officer overwrites it with the real
// number printed on the signed PDF — this is just a starting value so the
// field opens pre-filled rather than blank.
function makeCertRefNumber(): string {
  return String(Math.floor(Math.random() * 9999) + 1).padStart(4, "0");
}

interface Props {
  open: boolean;
  signedFile: File | null;
  initialCertRefNumber?: string;
  initialCertRefDate?: string;
  onClose: () => void;
  onConfirm: (
    signedFile: File,
    certRefNumber: string,
    certRefDate: string,
  ) => Promise<void>;
}

export function SignedPermitUploadModal({
  open,
  signedFile,
  initialCertRefNumber,
  initialCertRefDate,
  onClose,
  onConfirm,
}: Props) {
  const [certRefNumber, setCertRefNumber] = useState("");
  const [certRefDate, setCertRefDate] = useState("");
  const [confirming, setConfirming] = useState(false);

  const fileUrl = useMemo(() => {
    if (!signedFile) return "";
    return URL.createObjectURL(signedFile);
  }, [signedFile]);
  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  useEffect(() => {
    if (open) {
      // Auto-fill the cert number when there isn't an existing one so the
      // field opens pre-populated; the officer corrects it to match the
      // number hand-written on the signed document. An existing value wins.
      setCertRefNumber(initialCertRefNumber || makeCertRefNumber());
      setCertRefDate(initialCertRefDate ?? "");
    }
  }, [open, initialCertRefNumber, initialCertRefDate]);

  const handleConfirm = async () => {
    if (!signedFile) return;
    setConfirming(true);
    try {
      await onConfirm(signedFile, certRefNumber.trim(), certRefDate.trim());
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
            ກວດສອບເລກທີ ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍແຮ່ທາດ ກ່ອນອັບໂຫຼດ
          </DialogTitle>
          <p className="text-xs text-[#64748b] mt-1">
            ຕື່ມເລກທີ ແລະ ວັນທີ ທີ່ຂຽນດ້ວຍມືຢູ່ມຸມຂວາເທິງຂອງເອກະສານທີ່ເຊັນ —
            ຂໍ້ມູນຈະຖືກບັນທຶກລົງລະບົບ ແລະ ສະແດງໃນຕາຕະລາງ
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-0">
          <div className="px-6 py-4 space-y-5 border-r border-[#e2e8f0] dark:border-[#2d3348] overflow-y-auto">
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#4f46e5] mb-3">
                ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍແຮ່ທາດ
              </h3>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-[#64748b]">
                    ເລກທີ (ມຸມຂວາເທິງຂອງເອກະສານ)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={certRefNumber}
                      onChange={(e) => setCertRefNumber(e.target.value)}
                      placeholder="ເຊັ່ນ 0312"
                      autoFocus
                    />
                    <span className="text-sm text-[#475569] font-semibold">
                      /ກສອ
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-[#64748b]">ລົງວັນທີ</Label>
                  <Input
                    type="date"
                    value={certRefDate}
                    onChange={(e) => setCertRefDate(e.target.value)}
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
                  title={signedFile?.name ?? "Signed permit"}
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="flex justify-center">
                  <img
                    src={fileUrl}
                    alt={signedFile?.name ?? "Signed permit"}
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
            disabled={confirming || !certRefNumber.trim() || !signedFile}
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

export default SignedPermitUploadModal;
