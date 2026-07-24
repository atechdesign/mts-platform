import { Router } from "express";
import { GovRevenueController } from "../controllers/gov-revenue.controller";

const router = Router();

router.get("/gov-revenue/taxes", GovRevenueController.getTaxes);
router.get("/gov-revenue/concession-fees", GovRevenueController.getConcessionFees);
router.get("/gov-revenue/resources", GovRevenueController.getResources);
router.get("/gov-revenue/fees", GovRevenueController.getFees);
router.get("/gov-revenue/fines", GovRevenueController.getFines);

router.get("/gov-revenue/summary", GovRevenueController.getSummary);
router.get("/gov-revenue/overview", GovRevenueController.getTaxOverview);
router.get("/gov-revenue/analytics-ai", GovRevenueController.getAnalyticsAI);
router.get("/gov-revenue/fees-overview", GovRevenueController.getFeesOverview);

router.get("/gov-revenue/taxes/summary", GovRevenueController.getTaxesSummary);
router.get("/gov-revenue/concession-fees/summary", GovRevenueController.getConcessionFeesSummary);
router.get("/gov-revenue/resources/summary", GovRevenueController.getResourcesSummary);
router.get("/gov-revenue/fees/summary", GovRevenueController.getFeesSummary);
router.get("/gov-revenue/fines/summary", GovRevenueController.getFinesSummary);

export default router;
