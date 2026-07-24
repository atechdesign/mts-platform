import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/lib/useLanguage";
import {
  Loader2Icon,
  ShieldCheckIcon,
  MailIcon,
  SmartphoneIcon,
  PenLineIcon,
  SendIcon,
} from "lucide-react";

type OtpChannel = "sms" | "email";

interface ContactProfile {
  email: string;
  phone: string;
}

export interface ApprovalOtpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  docType: "calc" | "permit" | "quota";
  entityId: string;
  stepIndex: number;
  isEnrolled: boolean;
  onApproved: (updatedDoc: any) => void;
  /** docType === "quota" only — which table the entityId belongs to. */
  quotaType?: "quota_plan" | "quota_sale";
  /** docType === "quota" only — the reviewer's comment, submitted together
   *  with the OTP so approval-and-sign happens in a single request. */
  comment?: string;
}

const RESEND_COOLDOWN = 60;

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function readStoredAuthContact(): ContactProfile {
  try {
    const raw =
      localStorage.getItem("mts_auth") || localStorage.getItem("mts_user");
    if (!raw) return { email: "", phone: "" };
    const user = JSON.parse(raw);
    return {
      email: String(user?.email ?? "").trim(),
      phone: String(user?.phone ?? "").trim(),
    };
  } catch {
    return { email: "", phone: "" };
  }
}

async function loadCurrentContact(): Promise<ContactProfile> {
  const fallback = readStoredAuthContact();
  try {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    if (!res.ok) return fallback;
    const data = await res.json().catch(() => ({}));
    const user = data?.user ?? data;
    return {
      email: String(user?.email ?? fallback.email ?? "").trim(),
      phone: String(user?.phone ?? fallback.phone ?? "").trim(),
    };
  } catch {
    return fallback;
  }
}

function approvalErrorMessage(
  errorCode: string | undefined,
  serverMessage: string | undefined,
  lo: boolean,
  status?: number,
  attemptsLeft?: number,
): string {
  if (errorCode === "otp_invalid") {
    return lo
      ? `ລະຫັດບໍ່ຖືກຕ້ອງ (ເຫຼືອ ${attemptsLeft ?? 0} ຄັ້ງ)`
      : `Wrong code (${attemptsLeft ?? 0} attempts left)`;
  }

  const labels: Record<string, { lo: string; en: string }> = {
    otp_expired: {
      lo: "ລະຫັດໝົດອາຍຸ — ກົດສົ່ງໃໝ່",
      en: "Code expired — resend",
    },
    otp_too_many_attempts: {
      lo: "ໃສ່ຜິດຫຼາຍເກີນໄປ — ກົດສົ່ງໃໝ່",
      en: "Too many attempts — resend",
    },
    otp_no_challenge: {
      lo: "ບໍ່ພົບ OTP — ກົດສົ່ງໃໝ່",
      en: "No active OTP — resend",
    },
    signature_not_enrolled: {
      lo: "ທ່ານຍັງບໍ່ໄດ້ລົງທະບຽນລາຍເຊັນ",
      en: "You have not enrolled a signature yet",
    },
    taxris_unpaid: {
      lo: "ຕ້ອງຊຳລະ TaxRIS ໃຫ້ສຳເລັດກ່ອນອອກໃບອະນຸຍາດ",
      en: "TaxRIS payment must be completed before issuing the permit",
    },
    not_awaiting: {
      lo: "ໃບນີ້ບໍ່ໄດ້ຢູ່ສະຖານະລໍຖ້າອະນຸມັດ/ອອກໃບແລ້ວ",
      en: "This document is not waiting for approval or permit issuing",
    },
    not_found: {
      lo: "ບໍ່ພົບເອກະສານນີ້",
      en: "Document not found",
    },
    step_already_completed: {
      lo: "ຂັ້ນຕອນນີ້ອະນຸມັດແລ້ວ",
      en: "This step has already been approved",
    },
    step_not_active: {
      lo: "ຂັ້ນຕອນນີ້ຍັງບໍ່ແມ່ນຂັ້ນຕອນທີ່ກຳລັງລໍຖ້າ",
      en: "This is not the active approval step",
    },
    not_assigned_approver: {
      lo: "ບັນຊີນີ້ບໍ່ແມ່ນຜູ້ອະນຸມັດຂອງຂັ້ນຕອນນີ້",
      en: "This account is not assigned to approve this step",
    },
  };

  if (errorCode && labels[errorCode]) {
    return lo ? labels[errorCode].lo : labels[errorCode].en;
  }
  if (serverMessage) return serverMessage;
  if (errorCode) return errorCode;
  if (status) {
    return lo
      ? `ອະນຸມັດບໍ່ສຳເລັດ (HTTP ${status})`
      : `Approval failed (HTTP ${status})`;
  }
  return lo ? "ອະນຸມັດບໍ່ສຳເລັດ" : "Approval failed";
}

export function ApprovalOtpDialog({
  open,
  onOpenChange,
  docType,
  entityId,
  stepIndex,
  isEnrolled,
  onApproved,
  quotaType,
  comment,
}: ApprovalOtpDialogProps) {
  const { lo } = useLanguage();
  const [, navigate] = useLocation();
  const [loadingContact, setLoadingContact] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(
    null,
  );
  const [channel, setChannel] = useState<OtpChannel | null>(null);
  const [contact, setContact] = useState<ContactProfile>({
    email: "",
    phone: "",
  });
  const [contactDisplay, setContactDisplay] = useState("");
  const [contactMasked, setContactMasked] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  const hasSms = Boolean(contact.phone);
  const hasEmail = Boolean(contact.email);
  const selectedDestination =
    selectedChannel === "sms"
      ? contact.phone
      : selectedChannel === "email"
        ? contact.email
        : "";

  const deliveryOptions = useMemo(
    () => [
      {
        channel: "sms" as const,
        enabled: hasSms,
        label: lo ? "ສົ່ງຜ່ານ SMS" : "Send by SMS",
        value: contact.phone || (lo ? "ບໍ່ມີເບີໂທ" : "No phone number"),
        Icon: SmartphoneIcon,
      },
      {
        channel: "email" as const,
        enabled: hasEmail,
        label: lo ? "ສົ່ງຜ່ານອີເມລ" : "Send by email",
        value: contact.email || (lo ? "ບໍ່ມີອີເມລ" : "No email address"),
        Icon: MailIcon,
      },
    ],
    [contact.email, contact.phone, hasEmail, hasSms, lo],
  );

  const resetOtpState = useCallback(() => {
    setSelectedChannel(null);
    setChannel(null);
    setContactDisplay("");
    setContactMasked("");
    setDevCode(null);
    setCode("");
    setError(null);
    setResendIn(0);
  }, []);

  const chooseChannel = useCallback(
    (next: OtpChannel) => {
      if (sending || verifying || resendIn > 0) return;
      setSelectedChannel(next);
      setError(null);
      if (channel) {
        setChannel(null);
        setContactDisplay("");
        setContactMasked("");
        setDevCode(null);
        setCode("");
      }
    },
    [channel, resendIn, sending, verifying],
  );

  const requestOtp = useCallback(async () => {
    if (!selectedChannel || !selectedDestination) {
      setError(
        lo
          ? "ກະລຸນາເລືອກຊ່ອງທາງຮັບ OTP ກ່ອນ"
          : "Choose where to send the OTP first",
      );
      return;
    }

    setSending(true);
    setError(null);
    setDevCode(null);
    const { ok, data } = await postJson("/api/approvals/otp", {
      docType,
      entityId,
      stepIndex,
      channel: selectedChannel,
      ...(docType === "quota" ? { quotaType } : {}),
    });
    setSending(false);
    if (ok) {
      setChannel(data.channel);
      setContactDisplay(data.contact || selectedDestination);
      setContactMasked(data.contactMasked || "");
      setDevCode(data.devCode ?? null);
      setResendIn(RESEND_COOLDOWN);
      return;
    }
    if (data.error === "signature_not_enrolled") {
      setError("not_enrolled");
    } else if (data.error === "no_delivery_channel") {
      setError(
        lo
          ? "ບັນຊີນີ້ບໍ່ມີຊ່ອງທາງນີ້ — ກວດເບີໂທ/ອີເມລໃນ user settings"
          : "This account does not have that delivery channel — check phone/email in user settings",
      );
    } else if (data.error === "invalid_channel") {
      setError(lo ? "ຊ່ອງທາງ OTP ບໍ່ຖືກຕ້ອງ" : "Invalid OTP channel");
    } else if (data.error === "otp_cooldown") {
      setResendIn(data.retryAfterSec || RESEND_COOLDOWN);
      setError(
        lo
          ? "ຫາກໍສົ່ງ OTP ໄປແລ້ວ — ລໍຖ້າກ່ອນສົ່ງໃໝ່"
          : "OTP just sent — wait before resending",
      );
    } else {
      setError(
        data.error || (lo ? "ສົ່ງ OTP ບໍ່ສຳເລັດ" : "Failed to send OTP"),
      );
    }
  }, [docType, entityId, lo, quotaType, selectedChannel, selectedDestination, stepIndex]);

  // Load the approver's full delivery destinations when the dialog opens.
  useEffect(() => {
    let cancelled = false;
    if (open && isEnrolled) {
      setLoadingContact(true);
      void loadCurrentContact()
        .then((next) => {
          if (cancelled) return;
          setContact(next);
          if (next.phone && !next.email) {
            setSelectedChannel("sms");
          } else if (!next.phone && next.email) {
            setSelectedChannel("email");
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingContact(false);
        });
    }
    if (!open) {
      cancelled = true;
      setContact({ email: "", phone: "" });
      resetOtpState();
      setLoadingContact(false);
    }
    return () => {
      cancelled = true;
    };
  }, [open, isEnrolled, resetOtpState]);

  // Resend cooldown ticker.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const handleCodeChange = useCallback((nextCode: string) => {
    setCode(nextCode);
    setError(null);
  }, []);

  const submit = async () => {
    if (code.length !== 6 || !channel) return;
    setVerifying(true);
    setError(null);
    const { ok, status, data } = await postJson("/api/approvals/approve", {
      docType,
      entityId,
      stepIndex,
      otp: code,
      ...(docType === "quota" ? { quotaType, comment } : {}),
    });
    setVerifying(false);
    if (ok) {
      onApproved(data.calc ?? data.permit ?? data.quota ?? data);
      onOpenChange(false);
      return;
    }
    setCode("");
    setError(
      approvalErrorMessage(
        data.error,
        data.message,
        lo,
        status,
        data.attemptsLeft,
      ),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheckIcon className="w-5 h-5 text-primary" />
            {lo ? "ອະນຸມັດ ແລະ ເຊັນ" : "Approve & Sign"}
          </DialogTitle>
          <DialogDescription>
            {lo
              ? "ເລືອກຊ່ອງທາງຮັບ OTP ກ່ອນລະບົບໃສ່ລາຍເຊັນຂອງທ່ານລົງເອກະສານ."
              : "Choose where to receive the OTP before your signature is applied."}
          </DialogDescription>
        </DialogHeader>

        {error === "not_enrolled" || !isEnrolled ? (
          <div className="space-y-4">
            <Alert>
              <PenLineIcon className="h-4 w-4" />
              <AlertDescription>
                {lo
                  ? "ທ່ານຍັງບໍ່ໄດ້ລົງທະບຽນລາຍເຊັນ. ກະລຸນາເພີ່ມລາຍເຊັນກ່ອນອະນຸມັດ."
                  : "You haven't enrolled a signature yet. Add one before approving."}
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button
                onClick={() => {
                  onOpenChange(false);
                  navigate("/my-signature");
                }}
              >
                {lo ? "ໄປລົງທະບຽນລາຍເຊັນ" : "Enroll signature"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground">
                {lo ? "ເລືອກຊ່ອງທາງສົ່ງ OTP" : "Choose OTP delivery"}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {deliveryOptions.map(({ channel: option, enabled, label, value, Icon }) => {
                  const active = selectedChannel === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={!enabled || sending || verifying || resendIn > 0}
                      onClick={() => chooseChannel(option)}
                      className={[
                        "min-h-[86px] rounded-md border p-3 text-left transition",
                        active
                          ? "border-primary bg-primary/5 text-foreground shadow-sm"
                          : "border-border bg-background hover:border-primary/50",
                        !enabled || sending || verifying || resendIn > 0
                          ? "cursor-not-allowed opacity-60"
                          : "cursor-pointer",
                      ].join(" ")}
                      data-testid={`otp-channel-${option}`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={[
                            "inline-flex h-8 w-8 items-center justify-center rounded-md",
                            active
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                          ].join(" ")}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-semibold">{label}</span>
                      </div>
                      <div className="mt-2 break-all pl-10 text-sm text-foreground">
                        {loadingContact ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                            {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
                          </span>
                        ) : (
                          value
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-md border bg-muted/35 p-3 text-sm text-muted-foreground">
              {sending ? (
                <span className="flex items-center gap-2">
                  <Loader2Icon className="w-4 h-4 animate-spin" />
                  {lo ? "ກຳລັງສົ່ງ OTP..." : "Sending OTP..."}
                </span>
              ) : channel ? (
                <span>
                  {lo ? "ສົ່ງ OTP ໄປທີ່ " : "OTP sent to "}
                  <b className="break-all text-foreground">
                    {contactDisplay || contactMasked}
                  </b>
                  {channel === "sms"
                    ? lo
                      ? " (SMS)"
                      : " (SMS)"
                    : lo
                      ? " (ອີເມລ)"
                      : " (email)"}
                </span>
              ) : (
                <span>
                  {lo
                    ? "ຈະສົ່ງ OTP ໄປຫາຊ່ອງທາງທີ່ທ່ານເລືອກດ້ານເທິງ"
                    : "The OTP will be sent to the selected destination above."}
                </span>
              )}
            </div>

            {devCode && (
              <Alert>
                <AlertDescription className="font-mono text-xs">
                  DEV OTP: <b>{devCode}</b>
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-center py-2">
              <InputOTP
                maxLength={6}
                value={code}
                onChange={handleCodeChange}
                inputMode="numeric"
                disabled={!channel}
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            {error && error !== "not_enrolled" && (
              <p className="text-sm text-red-500 text-center">{error}</p>
            )}

            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant={channel ? "ghost" : "default"}
                size="sm"
                disabled={
                  resendIn > 0 ||
                  sending ||
                  loadingContact ||
                  !selectedChannel ||
                  !selectedDestination
                }
                onClick={() => void requestOtp()}
              >
                {sending ? (
                  <Loader2Icon className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <SendIcon className="mr-1.5 h-4 w-4" />
                )}
                {resendIn > 0
                  ? lo
                    ? `ສົ່ງໃໝ່ (${resendIn}s)`
                    : `Resend (${resendIn}s)`
                  : channel
                    ? lo
                      ? "ສົ່ງ OTP ໃໝ່"
                      : "Resend OTP"
                    : lo
                      ? "ສົ່ງ OTP"
                      : "Send OTP"}
              </Button>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                onClick={submit}
                disabled={code.length !== 6 || verifying || !channel}
              >
                {verifying && (
                  <Loader2Icon className="w-4 h-4 mr-1.5 animate-spin" />
                )}
                {lo ? "ຢືນຢັນ & ອະນຸມັດ" : "Confirm & Approve"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
