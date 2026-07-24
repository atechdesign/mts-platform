import { Router } from "express";
import { ConcessionProjectsController } from "../controllers/concessions.controller";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";

const router = Router();

router.get("/concession-projects", requireAuth, ConcessionProjectsController.getAll);
router.post("/concession-projects", requireAuth, ConcessionProjectsController.create);
router.get("/concession-projects/tin/:tin", requireAuth, ConcessionProjectsController.getByTin);
router.get("/concession-projects/:id", requireAuth, ConcessionProjectsController.getById);
router.put("/concession-projects/:id", requireAuth, ConcessionProjectsController.update);
router.delete("/concession-projects/:id", requireAuth, ConcessionProjectsController.remove);

// Approval workflow (ADR 0005 / Phase 2): company submits a draft; an approver
// (government role) approves/rejects. Approval enforces business-verification +
// mineral + polygon/coords preconditions in the service.
router.post(
  "/concession-projects/:id/submit",
  requireAuth,
  ConcessionProjectsController.submit,
);
router.post(
  "/concession-projects/:id/review",
  requireAuth,
  requireApprover(),
  ConcessionProjectsController.review,
);

export default router;
