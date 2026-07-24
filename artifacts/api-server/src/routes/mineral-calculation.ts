import { Router } from "express";
import { MineralCalculationController } from "../controllers/mineral-calculation.controller";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();

router.get("/rates", MineralCalculationController.listRates);
router.get("/rates/:code", MineralCalculationController.getRate);
router.patch("/rates/:code/visibility", requireAuth, MineralCalculationController.setVisibility);
router.patch("/rates/:code", requireAuth, MineralCalculationController.patchRate);
router.get("/special-conditions", MineralCalculationController.listSpecialConditions);
router.get("/price-sources", MineralCalculationController.listPriceSources);
router.get("/coal-tiers", MineralCalculationController.listCoalTiers);
router.get("/coal-tier", MineralCalculationController.getCoalTier);
router.post("/calculate", MineralCalculationController.calculate);

export default router;
