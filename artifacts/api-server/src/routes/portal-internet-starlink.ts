import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { starlinkSitesTable, starlinkUsageLogsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const siteSchema = z.object({
  site_name: z.string().min(1),
  terminal_id: z.string().optional(),
  company_id: z.number().int().optional(),
  status: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  signal_strength: z.number().optional(),
  monthly_usage_gb: z.number().optional(),
  notes: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

const usageSchema = z.object({
  terminal_id: z.string().min(1),
  download_mb: z.number().optional(),
  upload_mb: z.number().optional(),
  status: z.string().optional(),
  recorded_at: z.string().datetime().optional(),
});

router.get("/starlink/sites", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(starlinkSitesTable)
      .orderBy(desc(starlinkSitesTable.updatedAt));
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/starlink/sites", async (req, res) => {
  const parsed = siteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(starlinkSitesTable)
      .values({
        siteName: parsed.data.site_name,
        terminalId: parsed.data.terminal_id ?? null,
        companyId: parsed.data.company_id ?? null,
        status: parsed.data.status ?? "offline",
        lat: parsed.data.lat != null ? String(parsed.data.lat) : null,
        lng: parsed.data.lng != null ? String(parsed.data.lng) : null,
        signalStrength: parsed.data.signal_strength != null ? String(parsed.data.signal_strength) : null,
        monthlyUsageGb: parsed.data.monthly_usage_gb != null ? String(parsed.data.monthly_usage_gb) : null,
        notes: parsed.data.notes ?? null,
        metadata: parsed.data.metadata ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/starlink/sites/:terminalId", async (req, res) => {
  try {
    const [row] = await db
      .select()
      .from(starlinkSitesTable)
      .where(eq(starlinkSitesTable.terminalId, req.params.terminalId))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/starlink/usage", async (req, res) => {
  const parsed = usageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(starlinkUsageLogsTable)
      .values({
        terminalId: parsed.data.terminal_id,
        downloadMb: parsed.data.download_mb != null ? String(parsed.data.download_mb) : null,
        uploadMb: parsed.data.upload_mb != null ? String(parsed.data.upload_mb) : null,
        status: parsed.data.status ?? null,
        recordedAt: parsed.data.recorded_at ? new Date(parsed.data.recorded_at) : new Date(),
      })
      .returning();

    if (parsed.data.status) {
      await db
        .update(starlinkSitesTable)
        .set({
          status: parsed.data.status,
          lastOnlineAt: parsed.data.status === "online" ? new Date() : undefined,
          updatedAt: new Date(),
        })
        .where(eq(starlinkSitesTable.terminalId, parsed.data.terminal_id));
    }

    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/starlink/usage/:terminalId", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 1000);
  try {
    const rows = await db
      .select()
      .from(starlinkUsageLogsTable)
      .where(eq(starlinkUsageLogsTable.terminalId, req.params.terminalId))
      .orderBy(desc(starlinkUsageLogsTable.recordedAt))
      .limit(limit);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
