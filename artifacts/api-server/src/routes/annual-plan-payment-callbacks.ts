import { Router, type Request, type Response } from "express";
import { ok } from "../lib/api-response";
import {
  ANNUAL_PLAN_PAYMENT_CALLBACK_SIGNATURE_HEADER,
  AnnualPlanPaymentCallbackError,
  handleAnnualPlanPaymentCallback,
} from "../services/annual-plan-payment-callback.service";

export const ANNUAL_PLAN_PAYMENT_CALLBACK_PATH =
  "/integrations/annual-plan/payment-callback";

const router = Router();

router.post("/", async (req: Request, res: Response) => {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(JSON.stringify(req.body ?? {}), "utf8");

  try {
    const result = await handleAnnualPlanPaymentCallback({
      rawBody,
      signatureHeader: req.get(ANNUAL_PLAN_PAYMENT_CALLBACK_SIGNATURE_HEADER),
    });
    res.json(ok(result));
  } catch (err) {
    if (err instanceof AnnualPlanPaymentCallbackError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    res.status(500).json({ error: "INTERNAL_ERROR", message: "Internal server error" });
  }
});

export default router;
