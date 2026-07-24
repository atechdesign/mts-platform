import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { MqcController } from "../controllers/mineral-quality-control.controller";

/**
 * Routes for the `mineral-quality-control` (ກວດຄຸນນະພາບແຮ່ທາດ) module — AI-265.
 * Mounted at /api/mineral-quality-control (see src/index.ts). All responses use
 * the shared { status, data } envelope. The 5-step wf_mqc lifecycle:
 *
 *   Step 1  POST   /requests                          company files a request
 *   Step 2  POST   /requests/:id/confirm-appointment  department confirms/rejects
 *   Step 3  POST   /requests/:id/quality-report       report quality + generate QR
 *   Step 4  POST   /payment-callback                  gateway settles the fee
 *   Step 5  POST   /requests/:id/issue-document       issue letter + auto-sign
 *   Ref     GET    /reference-data                    modal option lists
 */
const router = Router();

/**
 * Shared-secret guard for the payment callback (no JWT — the caller is the
 * gateway). If MQC_PAYMENT_WEBHOOK_SECRET is set, the `x-mqc-signature` header
 * must match. If unset: allowed in non-production (dev/test), rejected in
 * production (fail closed — the real BCEL/LAPNet signature scheme is a DevOps
 * task, see the AI-265 contract note).
 */
function paymentWebhookGuard(req: Request, res: Response, next: NextFunction): void {
  const secret = process.env.MQC_PAYMENT_WEBHOOK_SECRET;
  if (secret) {
    if (req.headers["x-mqc-signature"] === secret) {
      next();
      return;
    }
    res.status(401).json({ status: "error", message: "Invalid signature", code: "MQC_BAD_SIGNATURE" });
    return;
  }
  if (process.env.NODE_ENV === "production") {
    res.status(503).json({
      status: "error",
      message: "Payment webhook secret not configured",
      code: "MQC_WEBHOOK_UNCONFIGURED",
    });
    return;
  }
  next();
}

// ── Reference data (Step 6) ──
router.get("/mineral-quality-control/reference-data", requireAuth, MqcController.referenceData);

// ── Requests ──
router.post("/mineral-quality-control/requests", requireAuth, MqcController.create);
router.get("/mineral-quality-control/requests", requireAuth, MqcController.list);
router.get("/mineral-quality-control/requests/:id", requireAuth, MqcController.detail);

// Step 2 — department confirms / rejects the appointment.
router.post(
  "/mineral-quality-control/requests/:id/confirm-appointment",
  requireAuth,
  MqcController.confirmAppointment,
);
// Step 3 — quality report + generate the payment QR.
router.post(
  "/mineral-quality-control/requests/:id/quality-report",
  requireAuth,
  MqcController.reportQuality,
);
router.get(
  "/mineral-quality-control/requests/:id/payment",
  requireAuth,
  MqcController.getPayment,
);
// MOCKUP — simulate scanning + paying the QR (dev/test only; 404 in production).
router.post(
  "/mineral-quality-control/requests/:id/simulate-payment",
  (req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === "production") {
      res.status(404).json({ status: "error", message: "Not found", code: "MQC_NOT_FOUND" });
      return;
    }
    next();
  },
  requireAuth,
  MqcController.simulatePayment,
);
// Step 5 — issue ໜັງສືແຈ້ງຈຳໜ່າຍ with auto-signature.
router.post(
  "/mineral-quality-control/requests/:id/issue-document",
  requireAuth,
  MqcController.issueDocument,
);

// Step 4 — payment gateway callback (webhook; no JWT).
router.post(
  "/mineral-quality-control/payment-callback",
  paymentWebhookGuard,
  MqcController.paymentCallback,
);

export default router;
