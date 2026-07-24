import { Router } from "express";
import { z } from "zod";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { weighbridgeGatesTable, weighbridgeRecordsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const gateSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  location: z.string().optional(),
  province: z.string().optional(),
  status: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

const recordSchema = z.object({
  gate_code: z.string().optional(),
  plate: z.string().optional(),
  permit_no: z.string().optional(),
  company_id: z.number().int().optional(),
  mineral: z.string().optional(),
  gross_kg: z.number().optional(),
  tare_kg: z.number().optional(),
  net_kg: z.number().optional(),
  scanned_at: z.string().datetime().optional(),
  photo_url: z.string().optional(),
  raw: z.record(z.string(), z.any()).optional(),
});

router.get("/weighbridge/gates", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(weighbridgeGatesTable)
      .orderBy(weighbridgeGatesTable.code);
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/weighbridge/gates", async (req, res) => {
  const parsed = gateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(weighbridgeGatesTable)
      .values({
        code: parsed.data.code,
        name: parsed.data.name,
        location: parsed.data.location ?? null,
        province: parsed.data.province ?? null,
        status: parsed.data.status ?? "active",
        metadata: parsed.data.metadata ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/weighbridge/records", async (req, res) => {
  const gate = req.query.gate as string | undefined;
  const limit = Math.min(Number(req.query.limit) || 200, 1000);
  try {
    const rows = gate
      ? await db
          .select()
          .from(weighbridgeRecordsTable)
          .where(eq(weighbridgeRecordsTable.gateCode, gate))
          .orderBy(desc(weighbridgeRecordsTable.scannedAt))
          .limit(limit)
      : await db
          .select()
          .from(weighbridgeRecordsTable)
          .orderBy(desc(weighbridgeRecordsTable.scannedAt))
          .limit(limit);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/weighbridge/records", async (req, res) => {
  const parsed = recordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  // Compute net weight if not provided but gross + tare are.
  let net = parsed.data.net_kg;
  if (net == null && parsed.data.gross_kg != null && parsed.data.tare_kg != null) {
    net = parsed.data.gross_kg - parsed.data.tare_kg;
  }
  try {
    const [created] = await db
      .insert(weighbridgeRecordsTable)
      .values({
        gateCode: parsed.data.gate_code ?? null,
        plate: parsed.data.plate ?? null,
        permitNo: parsed.data.permit_no ?? null,
        companyId: parsed.data.company_id ?? null,
        mineral: parsed.data.mineral ?? null,
        grossKg: parsed.data.gross_kg != null ? String(parsed.data.gross_kg) : null,
        tareKg: parsed.data.tare_kg != null ? String(parsed.data.tare_kg) : null,
        netKg: net != null ? String(net) : null,
        scannedAt: parsed.data.scanned_at ? new Date(parsed.data.scanned_at) : new Date(),
        photoUrl: parsed.data.photo_url ?? null,
        raw: parsed.data.raw ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/weighbridge/summary", async (_req, res) => {
  try {
    const [stats] = await db
      .select({
        totalRecords: sql<number>`count(*)::int`,
        totalNetKg: sql<string>`coalesce(sum(${weighbridgeRecordsTable.netKg}::numeric), 0)::text`,
      })
      .from(weighbridgeRecordsTable);
    res.json(stats);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
