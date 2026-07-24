import { Router } from "express";
import { eq, sql } from "drizzle-orm";
import { db, incidentReportsTable } from "../db";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();
router.use(requireAuth);

router.get("/incident-reports", async (req, res) => {
  const ministry = (req.query.ministry as string | undefined) || undefined;
  const rows = ministry
    ? await db
        .select()
        .from(incidentReportsTable)
        .where(eq(incidentReportsTable.ministryId, ministry))
        .orderBy(sql`created_at DESC`)
    : await db
        .select()
        .from(incidentReportsTable)
        .orderBy(sql`created_at DESC`);
  res.json({ data: rows });
});

router.post("/incident-reports", async (req, res) => {
  const b = req.body ?? {};
  const id = `inc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const [row] = await db
    .insert(incidentReportsTable)
    .values({
      id,
      reportedBy: String(b.reportedBy || req.user!.email),
      reportedByEmail: b.reportedByEmail ?? req.user!.email ?? null,
      reportedByUserId: Number(req.user!.id),
      type: String(b.type || "other"),
      urgency: String(b.urgency || "normal"),
      status: "pending",
      description: String(b.description || ""),
      location: b.location ?? null,
      locationLabel: b.locationLabel ?? null,
      companyId: b.companyId != null ? String(b.companyId) : null,
      companyName: b.companyName ?? null,
      projectId: b.projectId ?? null,
      projectName: b.projectName ?? null,
      ministryId: b.ministryId ?? null,
      photoUrls: Array.isArray(b.photoUrls) ? b.photoUrls : [],
      readBy: {},
    })
    .returning();
  res.status(201).json({ data: row });
});

router.patch("/incident-reports/:id", async (req, res) => {
  const b = req.body ?? {};
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of [
    "status",
    "urgency",
    "description",
    "locationLabel",
    "companyName",
    "projectName",
  ] as const) {
    if (b[k] !== undefined) updates[k] = b[k];
  }
  if (b.photoUrls !== undefined) updates.photoUrls = b.photoUrls;
  const [row] = await db
    .update(incidentReportsTable)
    .set(updates as any)
    .where(eq(incidentReportsTable.id, req.params.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json({ data: row });
});

// Mark-read by current user's email (email derived from JWT server-side).
router.patch("/incident-reports/:id/read", async (req, res) => {
  const email = req.user!.email;
  const [existing] = await db
    .select()
    .from(incidentReportsTable)
    .where(eq(incidentReportsTable.id, req.params.id))
    .limit(1);
  if (!existing) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const readBy: Record<string, string> = (existing.readBy as any) || {};
  readBy[email] = new Date().toISOString();
  const [row] = await db
    .update(incidentReportsTable)
    .set({ readBy, updatedAt: new Date() })
    .where(eq(incidentReportsTable.id, req.params.id))
    .returning();
  res.json({ data: row });
});

router.delete("/incident-reports/:id", async (req, res) => {
  await db
    .delete(incidentReportsTable)
    .where(eq(incidentReportsTable.id, req.params.id));
  res.json({ ok: true });
});

export default router;
