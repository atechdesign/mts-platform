import { Router } from "express";
import { db } from "../db";
import { laofidaSyncLogsTable } from "../db/schema";
import { desc, eq } from "drizzle-orm";
import { syncTaxPayInfo } from "../lib/sync/syncTaxPayInfo.js";
import { syncSmartTax } from "../lib/sync/syncSmartTax.js";
import {
  isTaxPayInfoRunning,
  isSmartTaxRunning,
  setTaxPayInfoRunning,
  setSmartTaxRunning,
  getTaxPayInfoYears,
  getSmartTaxYears,
  getTaxPayInfoStages,
  getSmartTaxStages,
} from "../lib/laofida-scheduler.js";

const router = Router();

// POST /api/sync  — trigger sync job
// Body: { job_type: "tax-pay-info" | "smarttax" | "all", mode: "incremental" | "full" }
router.post("/sync", async (req, res) => {
  const { job_type, mode = "incremental" } = req.body as {
    job_type?: string;
    mode?: "incremental" | "full";
  };

  if (!job_type || !["tax-pay-info", "smarttax", "all"].includes(job_type)) {
    res
      .status(400)
      .json({ error: "job_type must be 'tax-pay-info', 'smarttax', or 'all'" });
    return;
  }

  const runTax = job_type === "tax-pay-info" || job_type === "all";
  const runSmartTax = job_type === "smarttax" || job_type === "all";

  if (runTax && isTaxPayInfoRunning()) {
    res.status(409).json({ error: "tax-pay-info sync is already running" });
    return;
  }
  if (runSmartTax && isSmartTaxRunning()) {
    res.status(409).json({ error: "smarttax sync is already running" });
    return;
  }

  const startedJobs: string[] = [];

  if (runTax) {
    const years = getTaxPayInfoYears();
    const stages = getTaxPayInfoStages();
    setTaxPayInfoRunning(true);
    startedJobs.push("tax-pay-info");
    syncTaxPayInfo("manual", years, stages, mode)
      .catch((err) => console.error("[Sync API] tax-pay-info error:", err))
      .finally(() => setTaxPayInfoRunning(false));
  }

  if (runSmartTax) {
    const years = getSmartTaxYears();
    const stages = getSmartTaxStages();
    setSmartTaxRunning(true);
    startedJobs.push("smarttax");
    syncSmartTax("manual", years, stages, mode)
      .catch((err) => console.error("[Sync API] smarttax error:", err))
      .finally(() => setSmartTaxRunning(false));
  }

  res.json({ message: "Sync started", job_type, mode, started: startedJobs });
});

// GET /api/sync  — return { is_running, current_job, history (last 20) }
router.get("/sync", async (_req, res) => {
  try {
    const history = await db
      .select()
      .from(laofidaSyncLogsTable)
      .orderBy(desc(laofidaSyncLogsTable.startedAt))
      .limit(20);

    const currentJob = history.find((r) => r.status === "running") ?? null;

    res.json({
      is_running: !!currentJob,
      current_job: currentJob,
      history,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sync/:id  — return single job progress (for polling)
router.get("/sync/:id", async (req, res) => {
  try {
    const id = parseInt(req.params["id"] ?? "", 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid job id" });
      return;
    }
    const [job] = await db
      .select()
      .from(laofidaSyncLogsTable)
      .where(eq(laofidaSyncLogsTable.id, id))
      .limit(1);

    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }
    res.json(job);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
