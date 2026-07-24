import { Router } from "express";
import { TaxController } from "../controllers/tax.controller";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();

// Gov tax-overview dashboard data — consumed only by authenticated admin
// pages. No global auth middleware upstream, so gate the router here.
router.use(requireAuth);

router.get("/overview", TaxController.getTaxOverview);

export default router;
