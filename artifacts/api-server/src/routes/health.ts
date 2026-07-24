import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "../schemas";
import { cache } from "../lib/cache";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/health/cache", async (_req, res) => {
  res.json(await cache.health());
});

export default router;
