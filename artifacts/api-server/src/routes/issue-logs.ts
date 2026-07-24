import { Router } from "express";
import { eq, sql } from "drizzle-orm";
import { db, issueLogsTable } from "../db";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();
router.use(requireAuth);

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

router.get("/issue-logs", async (req, res) => {
  const moduleKey = req.query.module as string | undefined;
  const rows = moduleKey
    ? await db.select().from(issueLogsTable).where(eq(issueLogsTable.moduleKey, moduleKey)).orderBy(sql`created_at DESC`)
    : await db.select().from(issueLogsTable).orderBy(sql`created_at DESC`);
  res.json({ data: rows });
});

router.post("/issue-logs", async (req, res) => {
  const b = req.body ?? {};
  if (!b.moduleKey) { res.status(400).json({ error: "moduleKey required" }); return; }
  if (!b.title) { res.status(400).json({ error: "title required" }); return; }
  const [row] = await db.insert(issueLogsTable).values({
    id: newId(),
    moduleKey: String(b.moduleKey),
    title: String(b.title),
    description: String(b.description || ""),
    status: "open",
    priority: String(b.priority || "medium"),
    createdBy: String(b.createdBy || req.user!.email),
    createdByUserId: Number(req.user!.id),
    comments: [],
  }).returning();
  res.status(201).json({ data: row });
});

router.patch("/issue-logs/:id", async (req, res) => {
  const b = req.body ?? {};
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of ["status", "priority", "title", "description"] as const) {
    if (b[k] !== undefined) updates[k] = b[k];
  }
  const [row] = await db.update(issueLogsTable).set(updates as any).where(eq(issueLogsTable.id, req.params.id)).returning();
  if (!row) { res.status(404).json({ error: "not found" }); return; }
  res.json({ data: row });
});

router.post("/issue-logs/:id/comments", async (req, res) => {
  const text = String(req.body?.text || "").trim();
  if (!text) { res.status(400).json({ error: "text required" }); return; }
  const [existing] = await db.select().from(issueLogsTable).where(eq(issueLogsTable.id, req.params.id)).limit(1);
  if (!existing) { res.status(404).json({ error: "not found" }); return; }
  const comment = {
    id: newId(),
    text,
    author: req.user!.email,
    createdAt: new Date().toISOString(),
  };
  const comments = Array.isArray(existing.comments) ? [...(existing.comments as any[]), comment] : [comment];
  const [row] = await db.update(issueLogsTable)
    .set({ comments, updatedAt: new Date() })
    .where(eq(issueLogsTable.id, req.params.id)).returning();
  res.status(201).json({ data: row });
});

router.delete("/issue-logs/:id", async (req, res) => {
  await db.delete(issueLogsTable).where(eq(issueLogsTable.id, req.params.id));
  res.json({ ok: true });
});

export default router;
