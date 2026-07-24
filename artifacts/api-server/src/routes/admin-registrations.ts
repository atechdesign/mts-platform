import { Router } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { AdminRegistrationsController } from "../controllers/admin-registrations.controller";

const router = Router();

// All routes require an authenticated session. Per-action gating is done in
// the controllers / service layer — we don't enforce a strict role allowlist
// here because the admin frontend uses a flexible permission system
// (custom_<dept>_<id> role names) that doesn't map cleanly to a hard list.

router.use(requireAuth);

router.get("/admin/regis-requests", AdminRegistrationsController.list);
router.get(
  "/admin/regis-requests/pending-count",
  AdminRegistrationsController.pendingCount,
);
router.get(
  "/admin/regis-requests/statistics",
  AdminRegistrationsController.statistics,
);
router.get(
  "/admin/regis-requests/:id",
  AdminRegistrationsController.getOne,
);
router.get(
  "/admin/regis-requests/:id/approvals",
  AdminRegistrationsController.getApprovals,
);
router.patch(
  "/admin/regis-requests/:id/approve",
  AdminRegistrationsController.approve,
);
router.patch(
  "/admin/regis-requests/:id/reject",
  AdminRegistrationsController.reject,
);
router.post(
  "/admin/regis-requests/bulk-approve",
  AdminRegistrationsController.bulkApprove,
);
router.post(
  "/admin/regis-requests/bulk-reject",
  AdminRegistrationsController.bulkReject,
);

export default router;
