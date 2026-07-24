import { Router } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { WorkflowTemplatesController } from "../controllers/workflow-templates.controller";

const router = Router();

router.use(requireAuth);

router.get("/admin/workflow-templates", WorkflowTemplatesController.list);
router.get(
  "/admin/workflow-templates/:id",
  WorkflowTemplatesController.getOne,
);
router.post("/admin/workflow-templates", WorkflowTemplatesController.create);
router.patch(
  "/admin/workflow-templates/:id",
  WorkflowTemplatesController.update,
);
router.post(
  "/admin/workflow-templates/:id/set-default",
  WorkflowTemplatesController.setDefault,
);
router.delete(
  "/admin/workflow-templates/:id",
  WorkflowTemplatesController.remove,
);

export default router;
