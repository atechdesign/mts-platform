import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { iotDevicesTable, iotTelemetryTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const deviceSchema = z.object({
  device_id: z.string().min(1),
  type: z.string().min(1),
  label: z.string().optional(),
  site_id: z.number().int().optional(),
  company_id: z.number().int().optional(),
  location: z.string().optional(),
  status: z.string().optional(),
  config: z.record(z.string(), z.any()).optional(),
});

const telemetrySchema = z.object({
  device_id: z.string().min(1),
  metric: z.string().min(1),
  value: z.union([z.string(), z.number()]).optional(),
  unit: z.string().optional(),
  payload: z.record(z.string(), z.any()).optional(),
  recorded_at: z.string().datetime().optional(),
});

router.get("/iot/devices", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(iotDevicesTable)
      .orderBy(desc(iotDevicesTable.lastSeenAt));
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/iot/devices", async (req, res) => {
  const parsed = deviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(iotDevicesTable)
      .values({
        deviceId: parsed.data.device_id,
        type: parsed.data.type,
        label: parsed.data.label ?? null,
        siteId: parsed.data.site_id ?? null,
        companyId: parsed.data.company_id ?? null,
        location: parsed.data.location ?? null,
        status: parsed.data.status ?? "active",
        config: parsed.data.config ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/iot/telemetry", async (req, res) => {
  const parsed = telemetrySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(iotTelemetryTable)
      .values({
        deviceId: parsed.data.device_id,
        metric: parsed.data.metric,
        value: parsed.data.value != null ? String(parsed.data.value) : null,
        unit: parsed.data.unit ?? null,
        payload: parsed.data.payload ?? null,
        recordedAt: parsed.data.recorded_at ? new Date(parsed.data.recorded_at) : new Date(),
      })
      .returning();

    await db
      .update(iotDevicesTable)
      .set({ lastSeenAt: new Date(), updatedAt: new Date() })
      .where(eq(iotDevicesTable.deviceId, parsed.data.device_id));

    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/iot/telemetry/:deviceId", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 1000);
  try {
    const rows = await db
      .select()
      .from(iotTelemetryTable)
      .where(eq(iotTelemetryTable.deviceId, req.params.deviceId))
      .orderBy(desc(iotTelemetryTable.recordedAt))
      .limit(limit);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
