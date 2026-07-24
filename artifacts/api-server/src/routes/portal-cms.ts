import { Router } from "express";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { portalInfoTable, portalNewsTable } from "../db/schema";
import { isMissingTable } from "../lib/db-errors";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";

const router = Router();

// Write operations on portal CMS content are admin-only. The GET endpoints
// below are deliberately public (the landing page reads them while logged
// out), so this router is mounted ahead of the global db-admin/audit-log
// guards in routes/index.ts — meaning we must protect the mutations here
// per-route rather than relying on those leaky router-level guards.
const requireCmsAdmin = [requireAuth, requireRole(["super_admin", "admin"])];

// ─── GET /api/admin/portal ───────────────────────────────────────────────────
// Returns the public portal content blob (hero text, contact info, links).
// Aggregates all portal_info rows into a single { key: value } map so the
// landing page can read a single response.

router.get("/admin/portal", async (_req, res) => {
  try {
    const rows = await db.select().from(portalInfoTable);
    // Build the flat shape that the landing page's <About /> component
    // expects (see src/features/landing/components/About.tsx and the Portal
    // type in src/shared/types/landingPage.ts). Each portal_info row holds
    // a jsonb blob — if the blob is `{ value: "..." }` we unwrap it so the
    // scalar lands at the top level.
    const merged: Record<string, unknown> = {};
    for (const row of rows) {
      const v = row.value;
      if (
        v !== null &&
        typeof v === "object" &&
        !Array.isArray(v) &&
        Object.keys(v as Record<string, unknown>).length === 1 &&
        "value" in (v as Record<string, unknown>)
      ) {
        merged[row.key] = (v as { value: unknown }).value;
      } else {
        merged[row.key] = v;
      }
    }
    const latestTs = rows
      .map((r) => r.updatedAt?.toISOString?.() ?? null)
      .filter(Boolean)
      .sort()
      .pop();
    res.json({
      data: {
        id: 1,
        ...merged,
        created_at: latestTs,
        updated_at: latestTs,
      },
    });
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json({ data: {} });
      return;
    }
    console.error("[portal-cms] GET /admin/portal failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

const portalInfoUpsertSchema = z.object({
  key: z.string().min(1),
  value: z.any(),
});

router.put("/admin/portal", ...requireCmsAdmin, async (req, res) => {
  const parsed = portalInfoUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [existing] = await db
      .select()
      .from(portalInfoTable)
      .where(eq(portalInfoTable.key, parsed.data.key))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(portalInfoTable)
        .set({ value: parsed.data.value, updatedAt: new Date() })
        .where(eq(portalInfoTable.id, existing.id))
        .returning();
      res.json(updated);
      return;
    }

    const [created] = await db
      .insert(portalInfoTable)
      .values({ key: parsed.data.key, value: parsed.data.value })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    console.error("[portal-cms] PUT /admin/portal failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/admin/news ─────────────────────────────────────────────────────
// Public list. ?publish=true filters to only published articles (what the
// landing page calls).

router.get("/admin/news", async (req, res) => {
  const publishOnly = req.query.publish === "true";
  try {
    const baseQuery = db.select().from(portalNewsTable);
    const rows = publishOnly
      ? await baseQuery
          .where(and(eq(portalNewsTable.publish, true)))
          .orderBy(desc(portalNewsTable.publishAt), desc(portalNewsTable.id))
      : await baseQuery.orderBy(desc(portalNewsTable.id));
    // Reshape to the snake_case + bilingual field names the landing's
    // <CardNew /> component expects (see CardNew.tsx + the News type).
    const mapped = rows.map((r) => ({
      id: r.id,
      cover_image: r.coverImage ?? "",
      title_la: r.title,
      title_en: r.titleEn ?? r.title,
      content_la: r.body ?? r.summary ?? "",
      content_en: r.body ?? r.summary ?? "",
      publish: r.publish,
      publish_on: r.publishAt ?? r.createdAt,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    }));
    res.json({ data: mapped });
  } catch (e: any) {
    if (isMissingTable(e)) {
      res.json({ data: [] });
      return;
    }
    console.error("[portal-cms] GET /admin/news failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

const newsCreateSchema = z.object({
  title: z.string().min(1),
  title_en: z.string().optional(),
  summary: z.string().optional(),
  body: z.string().optional(),
  cover_image: z.string().optional(),
  publish: z.boolean().optional(),
  publish_at: z.string().datetime().optional(),
});

router.post("/admin/news", ...requireCmsAdmin, async (req, res) => {
  const parsed = newsCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [created] = await db
      .insert(portalNewsTable)
      .values({
        title: parsed.data.title,
        titleEn: parsed.data.title_en ?? null,
        summary: parsed.data.summary ?? null,
        body: parsed.data.body ?? null,
        coverImage: parsed.data.cover_image ?? null,
        publish: parsed.data.publish ?? false,
        publishAt: parsed.data.publish_at ? new Date(parsed.data.publish_at) : null,
      })
      .returning();
    res.status(201).json(created);
  } catch (e: any) {
    console.error("[portal-cms] POST /admin/news failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

router.get("/admin/news/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [row] = await db
      .select()
      .from(portalNewsTable)
      .where(eq(portalNewsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e: any) {
    console.error("[portal-cms] GET /admin/news/:id failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
