import {
  CheckCircle2Icon,
  CreditCardIcon,
  ExternalLinkIcon,
  Loader2Icon,
  QrCodeIcon,
  RefreshCwIcon,
  ZapIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@admin/components/ui/button";
import { RealQrCode } from "@admin/components/RealQrCode";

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
  paymentLink?: string | null;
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
      className="h-8 gap-1.5 border-[#bfdbfe] bg-white text-[#1e40af] hover:bg-[#eff6ff]"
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
  paymentLink,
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
  const safeQr = paymentLink || qrValue || reference || title;
  const hasPaymentQr =
    normalizedStatus !== "not_created" && Boolean(paymentLink || qrValue || reference);
  const canShowSimulate = allowDevConfirm && simulateAction?.onClick;
  const showProviderBadge = Boolean(
    providerBadge && providerBadge !== "DEV" && providerBadge !== "API",
  );
  const readableStatus = paid
    ? label("ຊຳລະແລ້ວ", "Paid", language)
    : normalizedStatus === "pending"
      ? label("ລໍຖ້າຊຳລະ", "Pending", language)
      : normalizedStatus;

  return (
    <div
      data-testid="workflow-payment-step-card"
      className={`rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3 text-sm shadow-[0_18px_45px_-35px_rgba(30,64,175,0.45)] ${className}`}
    >
      <div className="rounded-lg border border-[#dbeafe] bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#1e40af] text-white">
              {paid ? <CheckCircle2Icon className="size-5" /> : <ZapIcon className="size-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase text-[#64748b]">{providerLabel}</p>
              <h3 className="mt-0.5 text-base font-bold leading-6 text-[#0f172a]">{title}</h3>
              {subtitle ? <p className="mt-0.5 text-xs text-[#64748b]">{subtitle}</p> : null}
              <p className="mt-1 max-w-3xl text-xs leading-5 text-[#475569]">{description}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {showProviderBadge ? (
              <span className="rounded-full bg-[#dbeafe] px-2.5 py-1 text-[11px] font-bold text-[#1e40af]">
                {providerBadge}
              </span>
            ) : null}
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass(normalizedStatus)}`}>
              {readableStatus}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[176px_1fr]">
          <div className="rounded-xl border border-[#dbeafe] bg-[#f8fbff] p-3">
            <div className="flex min-h-[152px] items-center justify-center rounded-lg bg-white p-3">
              {paid ? (
                <div className="flex flex-col items-center gap-2 text-center text-emerald-700">
                  <CheckCircle2Icon className="size-10" />
                  <span className="text-xs font-bold">
                    {label("ຊຳລະແລ້ວ", "Paid", language)}
                  </span>
                </div>
              ) : hasPaymentQr ? (
                <span data-testid="workflow-payment-qr-code">
                  <RealQrCode
                    value={safeQr}
                    size={132}
                    fg="#1e40af"
                    bg="#ffffff"
                    className="rounded"
                  />
                </span>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center text-[#1e40af]">
                  <QrCodeIcon className="size-9" />
                  <span className="text-xs font-bold">
                    {label("ລໍຖ້າສ້າງ QR", "QR not created", language)}
                  </span>
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] font-semibold text-[#1e40af]">
              {hasPaymentQr
                ? label("ສະແກນເພື່ອຊຳລະ", "Scan to pay", language)
                : label("ກົດສ້າງ QR ກ່ອນ", "Generate QR first", language)}
            </p>
          </div>

          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <p className="text-[11px] font-semibold text-[#64748b]">
                  {label("ຍອດຊຳລະ", "Amount", language)}
                </p>
                <p className="mt-1 text-lg font-bold text-[#0f172a]">{amountText || "-"}</p>
              </div>
              <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <p className="text-[11px] font-semibold text-[#64748b]">
                  {label("ເລກອ້າງອີງ", "Reference", language)}
                </p>
                <p className="mt-1 truncate font-mono text-sm font-semibold text-[#1e293b]">
                  {reference || "-"}
                </p>
              </div>
              {paidAt ? (
                <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                  <p className="text-[11px] font-semibold text-[#64748b]">
                    {label("ເວລາຊຳລະ", "Paid at", language)}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#1e293b]">{paidAt}</p>
                </div>
              ) : null}
              {paymentLink ? (
                <a
                  href={paymentLink}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="workflow-payment-link"
                  className="inline-flex min-h-[70px] items-center justify-between gap-3 rounded-lg border border-[#bfdbfe] bg-white px-3 py-2 text-sm font-bold text-[#1e40af] hover:bg-[#eff6ff]"
                >
                  <span className="min-w-0 truncate">
                    {label("ເປີດລິ້ງຊຳລະ", "Open payment link", language)}
                  </span>
                  <ExternalLinkIcon className="size-4 shrink-0" />
                </a>
              ) : null}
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
    </div>
  );
}
