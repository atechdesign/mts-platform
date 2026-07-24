import { Router } from "express";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import crypto from "crypto";
import { db } from "../db";
import { monthlyReportsTable } from "../db/schema";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";

const router = Router();

function computeHash(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload ?? {}))
    .digest("hex");
}

const sectionsSchema = z.object({
  sections: z.record(z.string(), z.any()),
});

const createSchema = z.object({
  company_id: z.number().int().optional(),
  period_year: z.number().int(),
  period_month: z.number().int().min(1).max(12),
  sections: z.record(z.string(), z.any()).optional(),
});

const rejectSchema = z.object({
  reason: z.string().min(1),
});

// ─── GET /api/monthly-reports ────────────────────────────────────────────────

router.get("/monthly-reports", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(monthlyReportsTable)
      .orderBy(desc(monthlyReportsTable.periodYear), desc(monthlyReportsTable.periodMonth));
    res.json(rows);
  } catch (e: any) {
    console.error("[monthly-reports] GET / failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── POST /api/monthly-reports ───────────────────────────────────────────────

router.post("/monthly-reports", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(monthlyReportsTable)
      .values({
        companyId: parsed.data.company_id ?? null,
        periodYear: parsed.data.period_year,
        periodMonth: parsed.data.period_month,
        sections: parsed.data.sections ?? null,
        status: "draft",
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    console.error("[monthly-reports] POST / failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/monthly-reports/hash/:id ───────────────────────────────────────
// Note: declared before /:id so the literal "hash" segment is not captured as
// the id parameter.

router.get("/monthly-reports/hash/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [row] = await db
      .select()
      .from(monthlyReportsTable)
      .where(eq(monthlyReportsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const hash = row.docHash || computeHash(row.sections);
    res.json({ id, hash });
  } catch (e: any) {
    console.error("[monthly-reports] GET /hash failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/monthly-reports/:id ────────────────────────────────────────────

router.get("/monthly-reports/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [row] = await db
      .select()
      .from(monthlyReportsTable)
      .where(eq(monthlyReportsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e: any) {
    console.error("[monthly-reports] GET /:id failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── PATCH /api/monthly-reports/:id/sections ─────────────────────────────────

router.patch("/monthly-reports/:id/sections", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = sectionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const docHash = computeHash(parsed.data.sections);
    const [updated] = await db
      .update(monthlyReportsTable)
      .set({
        sections: parsed.data.sections,
        docHash,
        updatedAt: new Date(),
      })
      .where(eq(monthlyReportsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    console.error("[monthly-reports] PATCH /:id/sections failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

async function transitionStatus(
  req: any,
  res: any,
  next: string,
  extra: Record<string, any> = {},
) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [updated] = await db
      .update(monthlyReportsTable)
      .set({
        status: next,
        reviewedAt: next === "approved" || next === "rejected" ? new Date() : null,
        updatedAt: new Date(),
        ...extra,
      })
      .where(eq(monthlyReportsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    console.error(`[monthly-reports] transition to ${next} failed:`, e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
}

// approve/reject/cancel are state transitions that change a report's status
// — gate them behind requireApprover() so only ministry roles can act.
router.patch(
  "/monthly-reports/:id/approve",
  requireAuth,
  requireApprover(),
  (req, res) => transitionStatus(req, res, "approved"),
);

router.patch(
  "/monthly-reports/:id/reject",
  requireAuth,
  requireApprover(),
  (req, res) => {
    const parsed = rejectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
      return;
    }
    void transitionStatus(req, res, "rejected", {
      rejectReason: parsed.data.reason,
    });
  },
);

router.patch(
  "/monthly-reports/:id/cancel",
  requireAuth,
  requireApprover(),
  (req, res) => transitionStatus(req, res, "cancelled"),
);

// ─── DELETE /api/monthly-reports/:id ─────────────────────────────────────────

router.delete("/monthly-reports/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const deleted = await db
      .delete(monthlyReportsTable)
      .where(eq(monthlyReportsTable.id, id))
      .returning({ id: monthlyReportsTable.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ success: true, id });
  } catch (e: any) {
    console.error("[monthly-reports] DELETE /:id failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
