import {
  CheckCircle2Icon,
  CreditCardIcon,
  Loader2Icon,
  QrCodeIcon,
  RefreshCwIcon,
  ZapIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { RealQrCode } from "@/components/RealQrCode";

export type WorkflowPaymentAction = {
  label?: string;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  testId?: string;
};

type WorkflowPaymentStepCardProps = {
  title: string;
  subtitle?: string;
  description: string;
  providerLabel?: string;
  providerBadge?: string;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  reference?: string | null;
  paidAt?: string | null;
  qrValue?: string | null;
  language?: "lo" | "en";
  allowDevConfirm?: boolean;
  generateAction?: WorkflowPaymentAction | null;
  checkAction?: WorkflowPaymentAction | null;
  simulateAction?: WorkflowPaymentAction | null;
  className?: string;
};

const isDevRuntime =
  typeof window === "undefined" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

function label(lo: string, en: string, language: "lo" | "en"): string {
  return language === "lo" ? lo : en;
}

function displayAmount(amount: string | number | null | undefined, currency?: string | null): string | null {
  if (amount == null || amount === "") return null;
  const num = Number(amount);
  const rendered = Number.isFinite(num) ? num.toLocaleString() : String(amount);
  return `${rendered} ${currency || "LAK"}`;
}

function statusClass(status: string): string {
  if (status === "paid") return "bg-emerald-100 text-emerald-700";
  if (status === "failed" || status === "cancelled" || status === "rejected") {
    return "bg-red-100 text-red-700";
  }
  if (status === "pending" || status === "created") return "bg-amber-100 text-amber-700";
  return "bg-[#dbeafe] text-[#1e40af]";
}

function ActionButton({
  action,
  fallbackLabel,
  icon,
}: {
  action?: WorkflowPaymentAction | null;
  fallbackLabel: string;
  icon: ReactNode;
}) {
  if (!action?.onClick) return null;
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      data-testid={action.testId}
      disabled={action.disabled || action.loading}
      onClick={action.onClick}
      className="h-8 gap-1.5 border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] text-[#1e40af] hover:bg-[#eff6ff]"
    >
      {action.loading ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" /> : icon}
      {action.label || fallbackLabel}
    </Button>
  );
}

export function WorkflowPaymentStepCard({
  title,
  subtitle,
  description,
  providerLabel = "Payment API",
  providerBadge = "API",
  status,
  amount,
  currency,
  reference,
  paidAt,
  qrValue,
  language = "lo",
  allowDevConfirm = isDevRuntime,
  generateAction,
  checkAction,
  simulateAction,
  className = "",
}: WorkflowPaymentStepCardProps) {
  const normalizedStatus = String(status || "not_created");
  const paid = normalizedStatus === "paid";
  const amountText = displayAmount(amount, currency);
  const safeQr = qrValue || reference || title;
  const canShowSimulate = allowDevConfirm && simulateAction?.onClick;

  return (
    <div
      data-testid="workflow-payment-step-card"
      className={`rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3 text-sm ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#1e40af] text-white">
            <ZapIcon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-[#1e293b] dark:text-white">{providerLabel}</p>
            <p className="text-xs font-semibold text-[#1e40af]">{title}</p>
            {subtitle && <p className="mt-0.5 text-[11px] text-[#64748b]">{subtitle}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-bold text-[#1e40af]">
            {providerBadge}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(normalizedStatus)}`}>
            {paid ? "Paid" : normalizedStatus}
          </span>
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-[#bfdbfe] bg-white/70 dark:bg-[#12141f]/70 px-3 py-2">
        <p className="text-xs leading-5 text-[#1e40af]">{description}</p>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-[132px_1fr]">
        <div className="flex min-h-[132px] items-center justify-center rounded-xl border border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] p-2">
          {qrValue ? (
            <div className="rounded-lg border border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] p-1">
              <RealQrCode value={qrValue} size={108} fg="#1e40af" bg="#ffffff" ecc="M" />
            </div>
          ) : (
            <div className="flex size-[108px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#bfdbfe] bg-[#f8fbff] text-center text-[10px] text-[#1e40af]">
              {paid ? <CheckCircle2Icon className="size-5 text-emerald-600" /> : <QrCodeIcon className="size-5" />}
              <span className="max-w-[92px] truncate font-mono">{safeQr}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[#bfdbfe] bg-white/80 p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#64748b]">
                {label("ຍອດຊຳລະ", "Amount", language)}
              </p>
              <p className="truncate text-xs font-semibold text-[#1e293b] dark:text-white">{amountText || "-"}</p>
            </div>
            <div className="rounded-lg border border-[#bfdbfe] bg-white/80 p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#64748b]">
                {label("ເລກອ້າງອີງ", "Reference", language)}
              </p>
              <p className="truncate font-mono text-xs font-semibold text-[#1e293b] dark:text-white">{reference || "-"}</p>
            </div>
            <div className="rounded-lg border border-[#bfdbfe] bg-white/80 p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#64748b]">
                {label("ເວລາຊຳລະ", "Paid at", language)}
              </p>
              <p className="truncate text-xs font-semibold text-[#1e293b] dark:text-white">{paidAt || "-"}</p>
            </div>
            <div className="rounded-lg border border-[#bfdbfe] bg-white/80 p-2">
              <p className="text-[10px] uppercase tracking-wide text-[#64748b]">
                {label("ຜູ້ໃຫ້ບໍລິການ", "Provider", language)}
              </p>
              <p className="truncate text-xs font-semibold text-[#1e293b] dark:text-white">{providerBadge}</p>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <ActionButton
              action={generateAction}
              fallbackLabel={label("ສ້າງ QR", "Generate QR", language)}
              icon={<QrCodeIcon className="h-3.5 w-3.5" />}
            />
            <ActionButton
              action={checkAction}
              fallbackLabel={label("ກວດສະຖານະ", "Check status", language)}
              icon={<RefreshCwIcon className="h-3.5 w-3.5" />}
            />
            {canShowSimulate ? (
              <ActionButton
                action={simulateAction}
                fallbackLabel={label("ຈຳລອງຊຳລະ", "Simulate paid", language)}
                icon={<CreditCardIcon className="h-3.5 w-3.5" />}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
