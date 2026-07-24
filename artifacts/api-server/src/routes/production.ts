import { Router } from "express";
import { ProductionController } from "../controllers/production.controller";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";
import { requireVerifiedCompany } from "../middlewares/require-verified-company";

const router = Router();

router.use(requireAuth);

router.get("/vs-plan", ProductionController.getVsPlanSummary);
router.get("/plans", ProductionController.getProductionPlans);
router.post("/plans", ProductionController.createProductionPlan);
router.put("/plans/:id", ProductionController.updateProductionPlan);
router.patch(
  "/plans/:id/decision",
  requireApprover(),
  ProductionController.decideProductionPlan,
);
router.get("/actuals", ProductionController.getProductionActuals);
router.post("/actuals", ProductionController.createProductionActual);
router.patch(
  "/actuals/:id/decision",
  requireApprover(),
  ProductionController.decideProductionActual,
);
router.get("/mineral-quality", ProductionController.getMineralQuality);
router.post("/mineral-quality", ProductionController.createMineralQuality);
router.patch(
  "/mineral-quality/:id/decision",
  requireApprover(),
  ProductionController.decideMineralQuality,
);
router.get("/sales-declarations", ProductionController.getSalesDeclarations);
router.get("/sales-declarations/rows", ProductionController.getSalesDeclarationRows);
// Gated: company must have an approved business verification (ส່ວນທີ 1B).
router.post(
  "/sales-declarations",
  requireVerifiedCompany,
  ProductionController.createSalesDeclaration,
);
router.put("/sales-declarations/:id", ProductionController.updateSalesDeclaration);
router.delete("/sales-declarations/:id", ProductionController.deleteSalesDeclaration);
// Decision endpoint — body { decision: "approve" | "reject", comment?: string }.
// Role enforcement lives inside the service against the workflow's current step.
router.patch(
  "/sales-declarations/:id/decision",
  ProductionController.decideSalesDeclaration,
);

export { router as productionRouter };
