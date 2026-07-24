"use client";

import { useState } from "react";

export interface TaxrisPaymentSummary {
  ok: true;
  token: string;
  status: "pending" | "paid" | "expired";
  paymentUrl: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  paymentRef: string | null;
  barcode: string | null;
  payment?: {
    type: string;
    title: string;
    purpose: string;
    entityType: string;
    orderId: string;
  };
  calculation: {
    id: string;
    documentNumber: string | null;
    company: string | null;
    companyTin: string | null;
    mineral: string | null;
    taxrisStatus: string | null;
    taxrisPaidAt: string | null;
  };
  workflowAdvanced?: boolean;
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

function isTaxrisPaymentSummary(value: unknown): value is TaxrisPaymentSummary {
  return Boolean(
    value &&
      typeof value === "object" &&
      (value as { ok?: unknown }).ok === true,
  );
}

function nestedPayment(value: unknown): TaxrisPaymentSummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const payment = (value as { payment?: unknown }).payment;
  return isTaxrisPaymentSummary(payment) ? payment : undefined;
}

function responseError(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const error = (value as { error?: unknown }).error;
  return typeof error === "string" && error.trim() ? error : null;
}

export default function ConfirmTaxrisPaymentButton({
  initialPayment,
}: {
  initialPayment: TaxrisPaymentSummary;
}) {
  const [payment, setPayment] = useState(initialPayment);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (payment.status !== "pending") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/public/taxris-payments/${encodeURIComponent(payment.token)}/confirm`,
        { method: "POST" },
      );
      const data = (await res.json().catch(() => null)) as unknown;
      if (!res.ok) {
        const maybePayment = nestedPayment(data);
        if (maybePayment) setPayment(maybePayment);
        throw new Error(responseError(data) || `Payment confirm HTTP ${res.status}`);
      }
      if (!isTaxrisPaymentSummary(data)) {
        throw new Error("Invalid payment response");
      }
      setPayment(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ຢືນຢັນບໍ່ສຳເລັດ");
    } finally {
      setLoading(false);
    }
  };

  if (payment.status === "paid") {
    return (
      <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-4 text-[#14532d]">
        <p className="text-sm font-bold">ຊຳລະສຳເລັດແລ້ວ</p>
        <p className="mt-1 text-xs">
          ເລກອ້າງອີງ:{" "}
          <span className="font-mono font-bold">
            {payment.paymentRef || "—"}
          </span>
        </p>
        <p className="mt-1 text-xs">
          ເວລາຢືນຢັນ: {formatDateTime(payment.confirmedAt)}
        </p>
      </div>
    );
  }

  if (payment.status === "expired") {
    return (
      <div className="rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-4 py-4 text-[#9a3412]">
        <p className="text-sm font-bold">QR ໝົດອາຍຸແລ້ວ</p>
        <p className="mt-1 text-xs">
          ກະລຸນາກັບໄປໃຫ້ເຈົ້າໜ້າທີ່ສ້າງ QR ໃໝ່.
        </p>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={confirm}
        disabled={loading}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-[#16a34a] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#15803d] disabled:cursor-wait disabled:bg-[#86efac]"
      >
        {loading ? "ກຳລັງຢືນຢັນ..." : "ຢືນຢັນການຊຳລະເງິນ"}
      </button>
      <p className="mt-2 text-center text-[11px] leading-5 text-[#64748b]">
        Demo payment: ປຸ່ມນີ້ຈະອັບເດດສະຖານະການຊຳລະໃນລະບົບ MTS.
      </p>
    </div>
  );
}
