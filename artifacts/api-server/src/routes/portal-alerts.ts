import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { alertsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";
import { ok } from "../lib/api-response";
import { AlertsOverviewService } from "../services/alerts-overview.service";

const router = Router();

const createSchema = z.object({
  type: z.string().min(1),
  severity: z.enum(["info", "warning", "critical"]).default("info"),
  title: z.string().min(1),
  message: z.string().optional(),
  source: z.string().optional(),
  target_role: z.string().optional(),
  target_user_id: z.number().int().optional(),
  data: z.record(z.string(), z.any()).optional(),
});

router.get("/alerts", async (req, res) => {
  const status = req.query.status as string | undefined;
  try {
    const rows = status
      ? await db
          .select()
          .from(alertsTable)
          .where(eq(alertsTable.status, status))
          .orderBy(desc(alertsTable.createdAt))
      : await db.select().from(alertsTable).orderBy(desc(alertsTable.createdAt));
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/alerts/overview", async (_req, res) => {
  try {
    const overview = await AlertsOverviewService.getOverview();
    res.json(ok(overview));
  } catch (e: any) {
    console.error("[alerts] GET /alerts/overview failed:", e.message);
    res.status(500).json({
      status: "error",
      message: "Failed to load alerts overview",
      detail: e.message,
    });
  }
});

router.post("/alerts", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(alertsTable)
      .values({
        type: parsed.data.type,
        severity: parsed.data.severity,
        title: parsed.data.title,
        message: parsed.data.message ?? null,
        source: parsed.data.source ?? null,
        targetRole: parsed.data.target_role ?? null,
        targetUserId: parsed.data.target_user_id ?? null,
        data: parsed.data.data ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.patch("/alerts/:id/ack", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [updated] = await db
      .update(alertsTable)
      .set({ status: "acknowledged", acknowledgedAt: new Date(), updatedAt: new Date() })
      .where(eq(alertsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.patch("/alerts/:id/resolve", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [updated] = await db
      .update(alertsTable)
      .set({ status: "resolved", resolvedAt: new Date(), updatedAt: new Date() })
      .where(eq(alertsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.delete("/alerts/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const deleted = await db
      .delete(alertsTable)
      .where(eq(alertsTable.id, id))
      .returning({ id: alertsTable.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
