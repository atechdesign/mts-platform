import { Router } from "express";
import { eq, and } from "drizzle-orm";
import { db, userPreferencesTable } from "../db";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();
router.use(requireAuth);

// GET /api/user-preferences → { [key]: data } map for current user
router.get("/user-preferences", async (req, res) => {
  const userId = Number(req.user!.id);
  const rows = await db
    .select()
    .from(userPreferencesTable)
    .where(eq(userPreferencesTable.userId, userId));
  const out: Record<string, unknown> = {};
  for (const r of rows) out[r.key] = r.data;
  res.json(out);
});

// GET /api/user-preferences/:key → { data, updatedAt } or { data: null }
router.get("/user-preferences/:key", async (req, res) => {
  const userId = Number(req.user!.id);
  const [row] = await db
    .select()
    .from(userPreferencesTable)
    .where(and(
      eq(userPreferencesTable.userId, userId),
      eq(userPreferencesTable.key, req.params.key),
    ))
    .limit(1);
  res.json(row ? { data: row.data, updatedAt: row.updatedAt } : { data: null });
});

// PUT /api/user-preferences/:key — upsert. Body: { data: any }
router.put("/user-preferences/:key", async (req, res) => {
  const userId = Number(req.user!.id);
  const data = req.body?.data;
  if (data === undefined) {
    res.status(400).json({ error: "body.data required" });
    return;
  }
  const now = new Date();
  await db.insert(userPreferencesTable).values({
    userId,
    key: req.params.key,
    data,
    updatedAt: now,
  }).onConflictDoUpdate({
    target: [userPreferencesTable.userId, userPreferencesTable.key],
    set: { data, updatedAt: now },
  });
  res.json({ ok: true, updatedAt: now });
});

// DELETE /api/user-preferences/:key
router.delete("/user-preferences/:key", async (req, res) => {
  const userId = Number(req.user!.id);
  await db.delete(userPreferencesTable).where(and(
    eq(userPreferencesTable.userId, userId),
    eq(userPreferencesTable.key, req.params.key),
  ));
  res.json({ ok: true });
});

export default router;
