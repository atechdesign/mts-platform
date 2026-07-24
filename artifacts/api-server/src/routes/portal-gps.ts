import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { gpsDevicesTable, gpsPointsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const deviceSchema = z.object({
  device_id: z.string().min(1),
  label: z.string().optional(),
  vehicle_id: z.number().int().optional(),
  company_id: z.number().int().optional(),
  status: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

const pointSchema = z.object({
  device_id: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  speed_kph: z.number().optional(),
  heading_deg: z.number().optional(),
  recorded_at: z.string().datetime().optional(),
  raw: z.record(z.string(), z.any()).optional(),
});

router.get("/gps/devices", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(gpsDevicesTable)
      .orderBy(desc(gpsDevicesTable.lastSeenAt));
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/gps/devices", async (req, res) => {
  const parsed = deviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(gpsDevicesTable)
      .values({
        deviceId: parsed.data.device_id,
        label: parsed.data.label ?? null,
        vehicleId: parsed.data.vehicle_id ?? null,
        companyId: parsed.data.company_id ?? null,
        status: parsed.data.status ?? "active",
        metadata: parsed.data.metadata ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/gps/points", async (req, res) => {
  const parsed = pointSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(gpsPointsTable)
      .values({
        deviceId: parsed.data.device_id,
        lat: String(parsed.data.lat),
        lng: String(parsed.data.lng),
        speedKph: parsed.data.speed_kph != null ? String(parsed.data.speed_kph) : null,
        headingDeg: parsed.data.heading_deg != null ? String(parsed.data.heading_deg) : null,
        recordedAt: parsed.data.recorded_at ? new Date(parsed.data.recorded_at) : new Date(),
        raw: parsed.data.raw ?? null,
      })
      .returning();

    await db
      .update(gpsDevicesTable)
      .set({ lastSeenAt: new Date(), updatedAt: new Date() })
      .where(eq(gpsDevicesTable.deviceId, parsed.data.device_id));

    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/gps/points/:deviceId/latest", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(gpsPointsTable)
      .where(eq(gpsPointsTable.deviceId, req.params.deviceId))
      .orderBy(desc(gpsPointsTable.recordedAt))
      .limit(1);
    res.json(rows[0] ?? null);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/gps/points/:deviceId", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 1000);
  try {
    const rows = await db
      .select()
      .from(gpsPointsTable)
      .where(eq(gpsPointsTable.deviceId, req.params.deviceId))
      .orderBy(desc(gpsPointsTable.recordedAt))
      .limit(limit);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
