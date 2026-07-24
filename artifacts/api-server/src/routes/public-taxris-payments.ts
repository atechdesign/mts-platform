import { Router, type Request } from "express";
import {
  buildTaxrisPaymentUrl,
  confirmTaxrisQrPayment,
  getTaxrisQrPayment,
} from "../lib/taxris-qr-payment";
import { settleCalculationAfterPayment } from "./permits";
import type { PaymentOrder } from "../db/schema/workflow-runtime";
import {
  getPaymentOrder,
  getPaymentOrderByPublicToken,
} from "../services/payment-orders.service";
import { confirmDevPayment } from "../services/annual-plan-payment.service";

const router = Router();

const WINDOW_MS = 60_000;
const MAX_HITS = 60;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0];
  return first?.trim() || req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 5000) ipHits.clear();
  const current = ipHits.get(ip);
  if (!current || now >= current.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_HITS;
}

function publicStatus(order: PaymentOrder): "pending" | "paid" | "expired" {
  if (order.status === "paid") return "paid";
  if (order.status === "expired") return "expired";
  if (order.expiresAt && new Date(order.expiresAt).getTime() < Date.now()) {
    return "expired";
  }
  return "pending";
}

function purposeTitle(order: PaymentOrder): string {
  if (order.purpose === "annual_plan_fee") return "Annual Plan fee";
  return order.purpose
    .split("_")
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function summarizePaymentOrder(order: PaymentOrder) {
  const title = purposeTitle(order);
  return {
    ok: true,
    token: order.id,
    status: publicStatus(order),
    paymentUrl: order.qrUrl || buildTaxrisPaymentUrl(order.id),
    amount: Number(order.amount || 0),
    currency: order.currency || "LAK",
    dueDate: null,
    expiresAt: order.expiresAt || order.updatedAt || order.createdAt,
    confirmedAt: order.paidAt ?? null,
    paymentRef: order.providerReference || order.providerEventId || order.id,
    barcode: order.qrPayload || order.id,
    payment: {
      type: "payment_order",
      title,
      purpose: order.purpose,
      entityType: order.entityType,
      orderId: order.id,
    },
    calculation: {
      id: order.entityId,
      documentNumber: title,
      company: null,
      companyTin: null,
      mineral: title,
      taxrisStatus: order.status,
      taxrisPaidAt: order.paidAt ?? null,
    },
  };
}

router.get("/public/taxris-payments/:token", async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    res.status(429).json({ ok: false, error: "Too many requests" });
    return;
  }
  try {
    const payment = await getTaxrisQrPayment(req.params.token);
    if (payment) {
      res.json(payment);
      return;
    }

    const paymentOrder = await getPaymentOrderByPublicToken(req.params.token);
    if (!paymentOrder) {
      res.status(404).json({ ok: false, error: "Payment session not found" });
      return;
    }
    res.json(summarizePaymentOrder(paymentOrder));
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Server error",
    });
  }
});

router.post("/public/taxris-payments/:token/confirm", async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    res.status(429).json({ ok: false, error: "Too many requests" });
    return;
  }
  try {
    const payment = await confirmTaxrisQrPayment(req.params.token);
    if (payment) {
      if (payment.status === "expired") {
        res.status(410).json({ ok: false, error: "Payment session expired", payment });
        return;
      }
      // Payment succeeded → auto-settle the tail of the workflow (OBL certificate
      // + E-Permit movement letter auto-approved with the director's e-signature).
      // Best-effort: never fail the payment response if the cascade errors.
      if (payment.status === "paid") {
        try {
          await settleCalculationAfterPayment(payment.calculation.id);
        } catch (err) {
          console.error("Auto-settle after QR payment failed:", err);
        }
      }
      res.json(payment);
      return;
    }

    const paymentOrder = await getPaymentOrderByPublicToken(req.params.token);
    if (!paymentOrder) {
      res.status(404).json({ ok: false, error: "Payment session not found" });
      return;
    }
    const current = summarizePaymentOrder(paymentOrder);
    if (current.status === "expired") {
      res.status(410).json({ ok: false, error: "Payment session expired", payment: current });
      return;
    }

    if (process.env.NODE_ENV === "production" || paymentOrder.provider !== "manual_dev") {
      res.status(403).json({ ok: false, error: "Payment confirmation unavailable" });
      return;
    }

    if (
      paymentOrder.purpose !== "annual_plan_fee" ||
      paymentOrder.entityType !== "annual_plan_application"
    ) {
      res.status(403).json({ ok: false, error: "Unsupported public payment order" });
      return;
    }

    await confirmDevPayment(paymentOrder.id);
    const updated = await getPaymentOrder(paymentOrder.id);
    res.json(summarizePaymentOrder(updated ?? paymentOrder));
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : "Server error",
    });
  }
});

export default router;
