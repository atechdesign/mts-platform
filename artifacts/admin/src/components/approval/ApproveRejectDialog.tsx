import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/lib/useLanguage";

export type ActionMode = "approve" | "reject";

interface Props {
  open: boolean;
  mode: ActionMode;
  title?: { lo: string; en: string };
  description?: { lo: string; en: string };
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

const text = {
  defaultTitle: {
    approve: { lo: "ຢືນຢັນອະນຸມັດ", en: "Confirm Approval" },
    reject: { lo: "ປະຕິເສດ", en: "Reject" },
  },
  defaultDesc: {
    approve: {
      lo: "ໝາຍເຫດ (ບໍ່ບັງຄັບ)",
      en: "Optional comment for the approval log",
    },
    reject: {
      lo: "ກະລຸນາລະບຸເຫດຜົນ (ຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ)",
      en: "Provide a reason (minimum 10 characters)",
    },
  },
  approveBtn: { lo: "ອະນຸມັດ", en: "Approve" },
  rejectBtn: { lo: "ປະຕິເສດ", en: "Reject" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  placeholder: {
    approve: { lo: "ໝາຍເຫດສຳລັບການອະນຸມັດ...", en: "Approval note..." },
    reject: {
      lo: "ເຫດຜົນທີ່ປະຕິເສດ...",
      en: "Reason for rejection (min 10 chars)...",
    },
  },
};

export function ApproveRejectDialog({
  open,
  mode,
  title,
  description,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: Props) {
  const { language } = useLanguage();
  const lang = (language ?? "lo") as "lo" | "en";
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) setReason("");
  }, [open]);

  const isReject = mode === "reject";
  const minReasonLen = 10;
  const canSubmit = isReject ? reason.trim().length >= minReasonLen : true;

  const titleText = title ?? text.defaultTitle[mode];
  const descText = description ?? text.defaultDesc[mode];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle data-testid={`dialog-title-${mode}`}>
            {titleText[lang]}
          </DialogTitle>
          <DialogDescription>{descText[lang]}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="approval-reason">
            {isReject
              ? lang === "lo"
                ? "ເຫດຜົນ"
                : "Reason"
              : lang === "lo"
                ? "ໝາຍເຫດ"
                : "Comment"}
          </Label>
          <Textarea
            id="approval-reason"
            data-testid="approval-reason-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={text.placeholder[mode][lang]}
            rows={4}
            disabled={isSubmitting}
          />
          {isReject && reason.length > 0 && reason.length < minReasonLen && (
            <p className="text-xs text-destructive">
              {lang === "lo"
                ? `ຕ້ອງມີຢ່າງໜ້ອຍ ${minReasonLen} ຕົວອັກສອນ`
                : `Minimum ${minReasonLen} characters`}
            </p>
          )}
          {errorMessage && (
            <p className="text-xs text-destructive" data-testid="dialog-error">
              {errorMessage}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            data-testid="dialog-cancel"
          >
            {text.cancel[lang]}
          </Button>
          <Button
            variant={isReject ? "destructive" : "default"}
            onClick={() => onConfirm(reason.trim())}
            disabled={!canSubmit || isSubmitting}
            data-testid={`dialog-confirm-${mode}`}
          >
            {isReject ? text.rejectBtn[lang] : text.approveBtn[lang]}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
