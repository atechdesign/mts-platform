import { Router } from "express";
import { CustomsController } from "../controllers/customs.controller";

const router = Router();

router.get("/customs", CustomsController.getAll);
router.get("/customs/dashboard", CustomsController.getCustomsDashboard);
router.get("/customs/summary", CustomsController.getSummary);
router.get("/customs/overview", CustomsController.getCustomsOverview);
router.get("/customs/:id", CustomsController.getById);

export default router;
