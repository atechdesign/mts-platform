import { useCallback, useEffect, useState } from "react";
import type { ApprovalOtpDialogProps } from "@admin/components/approval/ApprovalOtpDialog";

interface OpenParams {
  docType: "calc" | "permit" | "quota";
  entityId: string;
  stepIndex: number;
  quotaType?: "quota_plan" | "quota_sale";
  comment?: string;
}

/**
 * Shared approval-signoff controller for the resource-calc and E-Permit detail
 * pages. Tracks whether the current user has enrolled an e-signature and owns
 * the OTP dialog's open/params state so a page just spreads `otpDialogProps`
 * into <ApprovalOtpDialog/> and calls `openOtp(...)` from its Approve button.
 */
export function useApprovalSignoff(onApproved: (updatedDoc: any) => void) {
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [params, setParams] = useState<OpenParams>({
    docType: "calc",
    entityId: "",
    stepIndex: 0,
  });

  const refreshEnrollment = useCallback(async () => {
    try {
      const res = await fetch("/api/me/signature", { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      setIsEnrolled(Boolean(data?.signatureImage));
    } catch {
      /* leave as-is on failure */
    }
  }, []);

  useEffect(() => {
    void refreshEnrollment();
  }, [refreshEnrollment]);

  const openOtp = useCallback((p: OpenParams) => {
    setParams(p);
    setOpen(true);
  }, []);

  const otpDialogProps: ApprovalOtpDialogProps = {
    open,
    onOpenChange: setOpen,
    docType: params.docType,
    entityId: params.entityId,
    stepIndex: params.stepIndex,
    isEnrolled,
    onApproved,
    quotaType: params.quotaType,
    comment: params.comment,
  };

  return { isEnrolled, openOtp, otpDialogProps, refreshEnrollment };
}
