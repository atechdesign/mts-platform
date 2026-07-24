import { Router } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { AdminVerificationsController } from "../controllers/admin-verifications.controller";

const router = Router();

// All routes require an authenticated session. See admin-registrations.ts
// for rationale on not using requireRole/requireApprover.

router.use(requireAuth);

router.get(
  "/admin/company-verifications",
  AdminVerificationsController.list,
);
router.get(
  "/admin/company-verifications/pending-count",
  AdminVerificationsController.pendingCount,
);
router.get(
  "/admin/company-verifications/statistics",
  AdminVerificationsController.statistics,
);
router.get(
  "/admin/company-verifications/:id",
  AdminVerificationsController.getOne,
);
router.get(
  "/admin/company-verifications/:id/approvals",
  AdminVerificationsController.getApprovals,
);
router.patch(
  "/admin/company-verifications/:id/sections/approve",
  AdminVerificationsController.approveSection,
);
router.patch(
  "/admin/company-verifications/:id/sections/reject",
  AdminVerificationsController.rejectSection,
);
router.patch(
  "/admin/company-verifications/:id/approve",
  AdminVerificationsController.approveFinal,
);
router.patch(
  "/admin/company-verifications/:id/reject",
  AdminVerificationsController.rejectFinal,
);
router.post(
  "/admin/company-verifications/bulk-approve",
  AdminVerificationsController.bulkFinalApprove,
);
router.post(
  "/admin/company-verifications/bulk-reject",
  AdminVerificationsController.bulkFinalReject,
);

export default router;
