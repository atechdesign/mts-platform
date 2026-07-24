import { Router } from "express";
import { DashboardController } from "../controllers/dashboard.controller";

const router = Router();

router.get("/dashboard-v2/summary", DashboardController.getSummary);
// Single-call aggregator for the overview's Revenue-by-Category chart
// (replaces the 6 parallel client-side fetches). Returns
// { totalLak, byCategory:[{key,lak,share}] } for the 6 revenue buckets.
router.get(
  "/dashboard/revenue-by-category",
  DashboardController.getRevenueByCategory,
);

export default router;
