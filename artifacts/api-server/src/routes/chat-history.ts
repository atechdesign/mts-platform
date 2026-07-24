import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { db, chatHistoryTable } from "../db";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();
router.use(requireAuth);

router.get("/chat-history", async (req, res) => {
  const userId = Number(req.user!.id);
  const limit = Math.min(Number(req.query.limit ?? 50), 200);
  const rows = await db
    .select()
    .from(chatHistoryTable)
    .where(eq(chatHistoryTable.userId, userId))
    .orderBy(desc(chatHistoryTable.createdAt))
    .limit(limit);
  // Return oldest-first for chat UI
  res.json({ data: rows.reverse() });
});

router.post("/chat-history", async (req, res) => {
  const b = req.body ?? {};
  if (!b.role || !b.content) {
    res.status(400).json({ error: "role + content required" });
    return;
  }
  const [row] = await db
    .insert(chatHistoryTable)
    .values({
      userId: Number(req.user!.id),
      role: String(b.role),
      content: String(b.content),
      metadata: b.metadata ?? null,
    })
    .returning();
  res.status(201).json({ data: row });
});

router.delete("/chat-history", async (req, res) => {
  await db
    .delete(chatHistoryTable)
    .where(eq(chatHistoryTable.userId, Number(req.user!.id)));
  res.json({ ok: true });
});

export default router;
