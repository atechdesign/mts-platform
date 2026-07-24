import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  normalizeProviderStatus,
  PaymentOrderStatus,
  type PaymentOrderStatusValue,
} from "../lib/payment-orders-policy";
import { getPaymentOrder, recordProviderEvent } from "./payment-orders.service";
import { onAnnualPlanPaid } from "./annual-plan-payment.service";

export const ANNUAL_PLAN_PAYMENT_CALLBACK_SECRET =
  "ANNUAL_PLAN_PAYMENT_CALLBACK_SECRET";
export const ANNUAL_PLAN_PAYMENT_CALLBACK_SIGNATURE_HEADER = "x-mts-signature";

const callbackPayloadSchema = z
  .object({
    paymentOrderId: z.string().uuid(),
    providerEventId: z.string().trim().min(1).max(160).optional(),
    providerTransactionRef: z.string().trim().min(1).max(160).optional(),
    status: z.string().trim().min(1).max(80),
    amount: z.union([z.string().trim().min(1), z.number().finite()]).optional(),
    currency: z.string().trim().min(3).max(8).optional(),
    occurredAt: z.string().datetime({ offset: true }).optional(),
  })
  .passthrough()
  .refine((v) => v.providerEventId || v.providerTransactionRef, {
    message: "providerEventId or providerTransactionRef is required",
    path: ["providerEventId"],
  });

type AnnualPlanPaymentCallbackPayload = z.infer<typeof callbackPayloadSchema>;

export class AnnualPlanPaymentCallbackError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface AnnualPlanPaymentCallbackResult {
  paymentOrderId: string;
  applicationId: string;
  status: PaymentOrderStatusValue;
  applied: boolean;
}

export function verifyAnnualPlanPaymentCallbackSignature(
  rawBody: Buffer,
  signatureHeader: string | null | undefined,
  secret: string,
): boolean {
  const supplied = normalizeSignature(signatureHeader);
  if (!supplied) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const suppliedBuffer = Buffer.from(supplied, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  return (
    suppliedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(suppliedBuffer, expectedBuffer)
  );
}

export async function handleAnnualPlanPaymentCallback(input: {
  rawBody: Buffer;
  signatureHeader?: string | null;
  secret?: string | null;
}): Promise<AnnualPlanPaymentCallbackResult> {
  const secret = input.secret ?? process.env[ANNUAL_PLAN_PAYMENT_CALLBACK_SECRET] ?? "";
  if (!secret) {
    throw new AnnualPlanPaymentCallbackError(
      503,
      "PAYMENT_CALLBACK_SECRET_MISSING",
      "Annual Plan payment callback secret is not configured",
    );
  }
  if (!verifyAnnualPlanPaymentCallbackSignature(input.rawBody, input.signatureHeader, secret)) {
    throw new AnnualPlanPaymentCallbackError(
      401,
      "PAYMENT_CALLBACK_SIGNATURE_INVALID",
      "Invalid payment callback signature",
    );
  }

  const payload = parsePayload(input.rawBody);
  const normalized = normalizeProviderStatus(payload.status);
  if (normalized === "unknown") {
    throw new AnnualPlanPaymentCallbackError(
      422,
      "PAYMENT_CALLBACK_STATUS_UNKNOWN",
      `Unknown provider status '${payload.status}'`,
    );
  }

  const order = await getPaymentOrder(payload.paymentOrderId);
  if (!order) {
    throw new AnnualPlanPaymentCallbackError(
      404,
      "PAYMENT_ORDER_NOT_FOUND",
      "Payment order not found",
    );
  }

  const payloadHash = createHash("sha256").update(input.rawBody).digest("hex");
  if (order.purpose !== "annual_plan_fee" || order.entityType !== "annual_plan_application") {
    await recordRejectedProviderEvent(payload, normalized, payloadHash);
    throw new AnnualPlanPaymentCallbackError(
      409,
      "PAYMENT_CALLBACK_WRONG_PURPOSE",
      "Payment order is not an Annual Plan fee order",
    );
  }

  if (payload.amount != null && !sameAmount(payload.amount, order.amount)) {
    await recordRejectedProviderEvent(payload, normalized, payloadHash);
    throw new AnnualPlanPaymentCallbackError(
      422,
      "PAYMENT_CALLBACK_AMOUNT_MISMATCH",
      "Callback amount does not match the payment order",
    );
  }

  if (
    payload.currency &&
    payload.currency.trim().toUpperCase() !== String(order.currency).toUpperCase()
  ) {
    await recordRejectedProviderEvent(payload, normalized, payloadHash);
    throw new AnnualPlanPaymentCallbackError(
      422,
      "PAYMENT_CALLBACK_CURRENCY_MISMATCH",
      "Callback currency does not match the payment order",
    );
  }

  const result = await recordProviderEvent({
    paymentOrderId: payload.paymentOrderId,
    source: "callback",
    providerEventId: payload.providerEventId ?? null,
    providerTransactionRef: payload.providerTransactionRef ?? null,
    normalizedStatus: normalized,
    verificationResult: "verified",
    payloadHash,
    amount: payload.amount ?? null,
    currency: payload.currency ?? null,
  });

  if (result.order.status === PaymentOrderStatus.PAID) {
    await onAnnualPlanPaid(result.order.entityId, result.order.id);
  }

  return {
    paymentOrderId: result.order.id,
    applicationId: result.order.entityId,
    status: result.order.status as PaymentOrderStatusValue,
    applied: result.applied,
  };
}

function parsePayload(rawBody: Buffer): AnnualPlanPaymentCallbackPayload {
  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new AnnualPlanPaymentCallbackError(
      400,
      "PAYMENT_CALLBACK_INVALID_JSON",
      "Invalid callback JSON",
    );
  }
  const parsed = callbackPayloadSchema.safeParse(body);
  if (!parsed.success) {
    throw new AnnualPlanPaymentCallbackError(
      400,
      "PAYMENT_CALLBACK_VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid callback payload",
    );
  }
  return parsed.data;
}

async function recordRejectedProviderEvent(
  payload: AnnualPlanPaymentCallbackPayload,
  normalizedStatus: PaymentOrderStatusValue,
  payloadHash: string,
): Promise<void> {
  await recordProviderEvent({
    paymentOrderId: payload.paymentOrderId,
    source: "callback",
    providerEventId: payload.providerEventId ?? null,
    providerTransactionRef: payload.providerTransactionRef ?? null,
    normalizedStatus,
    verificationResult: "rejected",
    payloadHash,
    amount: payload.amount ?? null,
    currency: payload.currency ?? null,
  });
}

function normalizeSignature(signatureHeader: string | null | undefined): string | null {
  if (!signatureHeader) return null;
  const trimmed = signatureHeader.trim();
  const value = trimmed.startsWith("sha256=") ? trimmed.slice("sha256=".length) : trimmed;
  return /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : null;
}

function sameAmount(left: string | number, right: string | number): boolean {
  const a = Number(left);
  const b = Number(right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return a.toFixed(2) === b.toFixed(2);
}
