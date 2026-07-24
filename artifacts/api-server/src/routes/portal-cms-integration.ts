import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { cmsContentTable, cmsSyncLogsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";

const router = Router();

const upsertSchema = z.object({
  page_key: z.string().min(1),
  title: z.string().optional(),
  content: z.record(z.string(), z.any()).optional(),
  external_id: z.string().optional(),
  version: z.string().optional(),
  published: z.boolean().optional(),
});

router.get("/cms/content", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(cmsContentTable)
      .orderBy(desc(cmsContentTable.updatedAt));
    res.json(rows);
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json([]);
      return;
    }
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/cms/content/:pageKey", async (req, res) => {
  try {
    const [row] = await db
      .select()
      .from(cmsContentTable)
      .where(eq(cmsContentTable.pageKey, req.params.pageKey))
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

router.put("/cms/content", async (req, res) => {
  const parsed = upsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [existing] = await db
      .select()
      .from(cmsContentTable)
      .where(eq(cmsContentTable.pageKey, parsed.data.page_key))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(cmsContentTable)
        .set({
          title: parsed.data.title ?? existing.title,
          content: parsed.data.content ?? existing.content,
          externalId: parsed.data.external_id ?? existing.externalId,
          version: parsed.data.version ?? existing.version,
          published: parsed.data.published ?? existing.published,
          updatedAt: new Date(),
        })
        .where(eq(cmsContentTable.id, existing.id))
        .returning();
      res.json(updated);
      return;
    }

    const [created] = await db
      .insert(cmsContentTable)
      .values({
        pageKey: parsed.data.page_key,
        title: parsed.data.title ?? null,
        content: parsed.data.content ?? null,
        externalId: parsed.data.external_id ?? null,
        version: parsed.data.version ?? null,
        published: parsed.data.published ?? false,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// Stub endpoint — external CMS adapter not yet wired. Same pattern as
// /api/lifmis/sync — writes a log row but no actual content sync happens.
// Frontend should check `stub: true` to display a "demo only" badge.
router.post("/cms/sync", async (req, res) => {
  const pageKey = (req.body?.page_key as string) || null;
  try {
    const [log] = await db
      .insert(cmsSyncLogsTable)
      .values({ pageKey, status: "started", message: "Manual sync triggered" })
      .returning();

    const [updated] = await db
      .update(cmsSyncLogsTable)
      .set({
        status: "ok",
        finishedAt: new Date(),
        message: "Stub sync — wire to external CMS adapter when ready",
      })
      .where(eq(cmsSyncLogsTable.id, log.id))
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

router.get("/cms/sync/logs", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(cmsSyncLogsTable)
      .orderBy(desc(cmsSyncLogsTable.startedAt))
      .limit(100);
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
