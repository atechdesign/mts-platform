import type { Metadata } from "next";
import ConfirmTaxrisPaymentButton, {
  type TaxrisPaymentSummary,
} from "./ConfirmTaxrisPaymentButton";

export const metadata: Metadata = {
  title: "TaxRIS QR Payment · MTS",
  robots: { index: false, follow: false },
};

const API_BASE = process.env.MTS_API_URL || "http://localhost:5001";
const LAO_FONT =
  "'Noto Sans Lao','Phetsarath OT','Saysettha OT',system-ui,sans-serif";

type FetchOutcome =
  | { status: "ok"; payment: TaxrisPaymentSummary }
  | { status: "notfound" }
  | { status: "ratelimited" }
  | { status: "error" };

async function getPayment(token: string): Promise<FetchOutcome> {
  try {
    const res = await fetch(
      `${API_BASE}/api/public/taxris-payments/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (res.status === 429) return { status: "ratelimited" };
    if (res.status === 404) return { status: "notfound" };
    if (!res.ok) return { status: "error" };
    const data = (await res.json()) as TaxrisPaymentSummary;
    return data?.ok ? { status: "ok", payment: data } : { status: "notfound" };
  } catch {
    return { status: "error" };
  }
}

function formatAmount(amount: number, currency: string): string {
  const code = String(currency || "LAK").toUpperCase();
  const digits = code === "LAK" || code === "KIP" ? 0 : 2;
  return `${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${code}`;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("lo-LA", {
      dateStyle: "medium",
      timeZone: "Asia/Vientiane",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("lo-LA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Vientiane",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export default async function TaxrisPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const outcome = await getPayment(token);

  return (
    <main
      style={{ fontFamily: LAO_FONT }}
      className="min-h-screen bg-[#f5f7fb] text-[#0f172a]"
    >
      <header className="border-b border-[#e2e8f0] bg-white">
        <div className="h-1 bg-[#2C277F]" />
        <div className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 py-4">
          <img
            src="/mts-logo.png"
            alt="MTS"
            className="size-11 rounded-xl border border-[#e5e7eb] bg-white p-1"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1e293b]">
              Mineral Tracking System
            </p>
            <p className="text-xs text-[#64748b]">
              TaxRIS QR Payment Confirmation
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-xl px-4 py-5">
        {outcome.status === "ok" ? (
          <PaymentCard payment={outcome.payment} />
        ) : (
          <ErrorState status={outcome.status} />
        )}
      </div>
    </main>
  );
}

function PaymentCard({ payment }: { payment: TaxrisPaymentSummary }) {
  const paid = payment.status === "paid";
  const paymentTitle = payment.payment?.title || "ຢືນຢັນການຊຳລະຄ່າຊັບພະຍາກອນ";
  const isGenericPaymentOrder = Boolean(payment.payment);
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_18px_45px_-28px_rgba(15,23,42,0.35)]">
      <div className="border-b border-[#e2e8f0] px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-[#64748b]">
              {isGenericPaymentOrder ? "MTS Payment" : "TaxRIS Payment"}
            </p>
            <h1 className="mt-1 text-lg font-bold leading-7 text-[#111827]">
              {paymentTitle}
            </h1>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              paid
                ? "bg-[#dcfce7] text-[#15803d]"
                : payment.status === "expired"
                  ? "bg-[#ffedd5] text-[#c2410c]"
                  : "bg-[#dbeafe] text-[#1d4ed8]"
            }`}
          >
            {paid
              ? "Paid"
              : payment.status === "expired"
                ? "Expired"
                : "Pending"}
          </span>
        </div>
      </div>

      <div className="px-5 py-5">
        <div className="rounded-2xl bg-[#f8fafc] px-4 py-5 text-center">
          <p className="text-xs text-[#64748b]">ຍອດທີ່ຕ້ອງຊຳລະ</p>
          <p className="mt-2 text-3xl font-bold tracking-normal text-[#0f172a]">
            {formatAmount(payment.amount, payment.currency)}
          </p>
        </div>

        <div className="mt-5 divide-y divide-[#e2e8f0] rounded-xl border border-[#e2e8f0]">
          {!isGenericPaymentOrder ? (
            <>
              <DetailRow label="ບໍລິສັດ" value={payment.calculation.company || "—"} />
              <DetailRow label="TIN" value={payment.calculation.companyTin || "—"} />
            </>
          ) : null}
          <DetailRow
            label="ເອກະສານ"
            value={payment.calculation.documentNumber || payment.calculation.id}
          />
          {!isGenericPaymentOrder ? (
            <DetailRow label="ແຮ່ທາດ" value={payment.calculation.mineral || "—"} />
          ) : null}
          <DetailRow label="Barcode" value={payment.barcode || "—"} mono />
          <DetailRow label="Payment Ref" value={payment.paymentRef || "—"} mono />
          <DetailRow label="ກຳນົດຊຳລະ" value={formatDate(payment.dueDate)} />
          <DetailRow label="QR ໝົດອາຍຸ" value={formatDateTime(payment.expiresAt)} />
        </div>

        <div className="mt-5">
          <ConfirmTaxrisPaymentButton initialPayment={payment} />
        </div>
      </div>

      <footer className="border-t border-[#e2e8f0] bg-[#fafafa] px-5 py-3">
        <p className="text-[11px] leading-5 text-[#64748b]">
          ໜ້ານີ້ເປັນ demo confirmation ສຳລັບ QR payment. ການຢືນຢັນຈະຖືກ
          ບັນທຶກກັບ MTS ແລະສະແດງສະຖານະໃນ workflow ຂອງເຈົ້າໜ້າທີ່.
        </p>
      </footer>
    </section>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 px-3 py-3 text-sm">
      <div className="text-xs text-[#64748b]">{label}</div>
      <div
        className={`min-w-0 break-words text-right font-semibold text-[#1e293b] ${
          mono ? "font-mono text-xs" : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function ErrorState({ status }: { status: Exclude<FetchOutcome["status"], "ok"> }) {
  const title =
    status === "notfound"
      ? "ບໍ່ພົບ QR payment"
      : status === "ratelimited"
        ? "ລອງໃໝ່ພາຍຫຼັງ"
        : "ເຊື່ອມຕໍ່ບໍ່ສຳເລັດ";
  const body =
    status === "notfound"
      ? "Token ນີ້ບໍ່ຖືກຕ້ອງ ຫຼື ບໍ່ມີໃນລະບົບ."
      : status === "ratelimited"
        ? "ມີການເປີດ/ກວດສອບຖີ່ເກີນໄປ. ກະລຸນາລອງອີກຄັ້ງ."
        : "ບໍ່ສາມາດໂຫຼດຂໍ້ມູນການຊຳລະໄດ້.";
  return (
    <section className="rounded-2xl border border-[#fee2e2] bg-white px-5 py-8 text-center shadow-sm">
      <p className="text-base font-bold text-[#991b1b]">{title}</p>
      <p className="mt-2 text-sm leading-6 text-[#64748b]">{body}</p>
    </section>
  );
}
