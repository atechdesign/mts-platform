import { Router } from "express";
import { z } from "zod";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  lifmisSettingsTable,
  lifmisSyncLogsTable,
  lifmisReceiptsTable,
} from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const settingSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
});

const receiptSchema = z.object({
  receipt_no: z.string().min(1),
  tin: z.string().optional(),
  amount: z.string().optional(),
  currency: z.string().optional(),
  payment_date: z.string().optional(),
  description: z.string().optional(),
  raw: z.record(z.string(), z.any()).optional(),
});

router.get("/lifmis/settings", async (_req, res) => {
  try {
    const rows = await db.select().from(lifmisSettingsTable);
    const merged: Record<string, string | null> = {};
    for (const row of rows) merged[row.key] = row.value;
    res.json(merged);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json({});
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.put("/lifmis/settings", async (req, res) => {
  const parsed = settingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [existing] = await db
      .select()
      .from(lifmisSettingsTable)
      .where(eq(lifmisSettingsTable.key, parsed.data.key))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(lifmisSettingsTable)
        .set({ value: parsed.data.value, updatedAt: new Date() })
        .where(eq(lifmisSettingsTable.id, existing.id))
        .returning();
      res.json(updated);
      return;
    }

    const [created] = await db
      .insert(lifmisSettingsTable)
      .values({ key: parsed.data.key, value: parsed.data.value })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/lifmis/logs", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(lifmisSyncLogsTable)
      .orderBy(desc(lifmisSyncLogsTable.startedAt))
      .limit(100);
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/lifmis/sync", async (req, res) => {
  // Stub — actual LIFMIS adapter not yet wired. Writes a sync log entry so
  // the UI can confirm the round-trip works, but no real data flow. Response
  // includes `stub: true` so the frontend can show a "demo only" badge.
  const syncType = (req.body?.sync_type as string) || "manual";
  try {
    const [log] = await db
      .insert(lifmisSyncLogsTable)
      .values({ syncType, status: "started" })
      .returning();
    const [updated] = await db
      .update(lifmisSyncLogsTable)
      .set({
        status: "ok",
        finishedAt: new Date(),
        message: "Stub sync — wire to LIFMIS adapter when ready",
        recordsProcessed: "0",
      })
      .where(eq(lifmisSyncLogsTable.id, log.id))
      .returning();
    res.json({ ...updated, stub: true });
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json({ stub: true, status: "ok", message: "Stub — table missing" });
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/lifmis/receipts", async (req, res) => {
  const tin = req.query.tin as string | undefined;
  const limit = Math.min(Number(req.query.limit) || 200, 1000);
  try {
    const rows = tin
      ? await db
          .select()
          .from(lifmisReceiptsTable)
          .where(eq(lifmisReceiptsTable.tin, tin))
          .orderBy(desc(lifmisReceiptsTable.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(lifmisReceiptsTable)
          .orderBy(desc(lifmisReceiptsTable.createdAt))
          .limit(limit);
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.post("/lifmis/receipts", async (req, res) => {
  const parsed = receiptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(lifmisReceiptsTable)
      .values({
        receiptNo: parsed.data.receipt_no,
        tin: parsed.data.tin ?? null,
        amount: parsed.data.amount ?? null,
        currency: parsed.data.currency ?? "LAK",
        paymentDate: parsed.data.payment_date ?? null,
        description: parsed.data.description ?? null,
        raw: parsed.data.raw ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/lifmis/dashboard-summary", async (_req, res) => {
  try {
    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        matched: sql<number>`count(*) filter (where ${lifmisReceiptsTable.matched} = true)::int`,
        unmatched: sql<number>`count(*) filter (where ${lifmisReceiptsTable.matched} = false)::int`,
      })
      .from(lifmisReceiptsTable);
    res.json(stats);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
