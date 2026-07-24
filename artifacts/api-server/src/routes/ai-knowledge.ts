import { Router } from "express";
import { db } from "../db";
import {
  aiKnowledgeEntriesTable,
  aiUnansweredQuestionsTable,
  aiChatLogsTable,
} from "../db";
import { eq, and, desc, sql, or } from "drizzle-orm";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

const router = Router();

/**
 * Knowledge entry CRUD — backs the /ai-knowledge admin UI.
 * Replaces the old localStorage store. Anything saved here becomes
 * available to the chatbot via /api/ai/chat retrieval (Phase 3).
 */

// camelCase API <-> snake_case DB normalization
function fromDb(row: any) {
  return {
    id: String(row.id),
    title: row.title,
    titleEn: row.title_en ?? row.titleEn ?? "",
    category: row.category,
    targetRole: row.target_role ?? row.targetRole,
    content: row.content,
    referenceRoute: row.reference_route ?? row.referenceRoute ?? "",
    referenceLabel: row.reference_label ?? row.referenceLabel ?? "",
    attachedFiles: row.attached_files ?? row.attachedFiles ?? [],
    status: row.status,
    keywords: row.keywords ?? [],
    createdBy: row.created_by ?? row.createdBy ?? "",
    createdAt: (row.created_at ?? row.createdAt)?.getTime?.() ??
      Date.parse(row.created_at ?? row.createdAt ?? "") ??
      Date.now(),
    updatedAt: (row.updated_at ?? row.updatedAt)?.getTime?.() ??
      Date.parse(row.updated_at ?? row.updatedAt ?? "") ??
      Date.now(),
  };
}

router.get("/ai-knowledge", async (req, res) => {
  try {
    const { category, role, status, q } = req.query as Record<string, string>;
    const conds: any[] = [];

    if (category && category !== "all") {
      conds.push(eq(aiKnowledgeEntriesTable.category, category));
    }
    if (role && role !== "all") {
      // entries with targetRole == role OR targetRole == 'all'
      conds.push(
        or(
          eq(aiKnowledgeEntriesTable.targetRole, role),
          eq(aiKnowledgeEntriesTable.targetRole, "all"),
        ),
      );
    }
    if (status) {
      conds.push(eq(aiKnowledgeEntriesTable.status, status));
    }
    if (q?.trim()) {
      const like = `%${q.trim().toLowerCase()}%`;
      conds.push(
        sql`(LOWER(${aiKnowledgeEntriesTable.title}) LIKE ${like}
          OR LOWER(${aiKnowledgeEntriesTable.titleEn}) LIKE ${like}
          OR LOWER(${aiKnowledgeEntriesTable.content}) LIKE ${like})`,
      );
    }

    const where = conds.length ? and(...conds) : undefined;
    const rows = await db
      .select()
      .from(aiKnowledgeEntriesTable)
      .where(where)
      .orderBy(desc(aiKnowledgeEntriesTable.updatedAt))
      .limit(500);

    return res.json({ items: rows.map(fromDb), total: rows.length });
  } catch (e: any) {
    console.error("[ai-knowledge] GET failed:", e?.message);
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.get("/ai-knowledge/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "bad id" });
    const rows = await db
      .select()
      .from(aiKnowledgeEntriesTable)
      .where(eq(aiKnowledgeEntriesTable.id, id))
      .limit(1);
    if (!rows.length) return res.status(404).json({ error: "not found" });
    return res.json(fromDb(rows[0]));
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.post("/ai-knowledge", async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.content) {
      return res.status(400).json({ error: "title and content required" });
    }
    const inserted = await db
      .insert(aiKnowledgeEntriesTable)
      .values({
        title: String(b.title),
        titleEn: String(b.titleEn || ""),
        category: String(b.category || "other"),
        targetRole: String(b.targetRole || "all"),
        content: String(b.content),
        referenceRoute: String(b.referenceRoute || ""),
        referenceLabel: String(b.referenceLabel || ""),
        attachedFiles: Array.isArray(b.attachedFiles) ? b.attachedFiles : [],
        status: b.status === "published" ? "published" : "draft",
        keywords: Array.isArray(b.keywords) ? b.keywords : [],
        createdBy: String(b.createdBy || ""),
      })
      .returning();
    await cache.invalidate(CACHE_TAGS.AI_KNOWLEDGE);
    return res.status(201).json(fromDb(inserted[0]));
  } catch (e: any) {
    console.error("[ai-knowledge] POST failed:", e?.message);
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.put("/ai-knowledge/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "bad id" });
    const b = req.body || {};
    const patch: any = { updatedAt: new Date() };
    if (b.title !== undefined) patch.title = String(b.title);
    if (b.titleEn !== undefined) patch.titleEn = String(b.titleEn);
    if (b.category !== undefined) patch.category = String(b.category);
    if (b.targetRole !== undefined) patch.targetRole = String(b.targetRole);
    if (b.content !== undefined) patch.content = String(b.content);
    if (b.referenceRoute !== undefined)
      patch.referenceRoute = String(b.referenceRoute);
    if (b.referenceLabel !== undefined)
      patch.referenceLabel = String(b.referenceLabel);
    if (Array.isArray(b.attachedFiles)) patch.attachedFiles = b.attachedFiles;
    if (b.status !== undefined) patch.status = String(b.status);
    if (Array.isArray(b.keywords)) patch.keywords = b.keywords;

    const updated = await db
      .update(aiKnowledgeEntriesTable)
      .set(patch)
      .where(eq(aiKnowledgeEntriesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "not found" });
    await cache.invalidate(CACHE_TAGS.AI_KNOWLEDGE);
    return res.json(fromDb(updated[0]));
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.delete("/ai-knowledge/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "bad id" });
    const deleted = await db
      .delete(aiKnowledgeEntriesTable)
      .where(eq(aiKnowledgeEntriesTable.id, id))
      .returning();
    if (!deleted.length) return res.status(404).json({ error: "not found" });
    await cache.invalidate(CACHE_TAGS.AI_KNOWLEDGE);
    return res.json({ ok: true, id });
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.post("/ai-knowledge/:id/publish", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "bad id" });
    const status =
      req.body?.status === "draft" ? "draft" : "published";
    const updated = await db
      .update(aiKnowledgeEntriesTable)
      .set({ status, updatedAt: new Date() })
      .where(eq(aiKnowledgeEntriesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "not found" });
    await cache.invalidate(CACHE_TAGS.AI_KNOWLEDGE);
    return res.json(fromDb(updated[0]));
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

/**
 * Unanswered questions — logged when bot can't answer; admin reviews
 * via "ຕິດຕາມ & ຝຶກ AI" tab and converts into knowledge entries.
 */
router.get("/ai-knowledge/unanswered/list", async (req, res) => {
  try {
    const { status } = req.query as Record<string, string>;
    const conds: any[] = [];
    if (status) conds.push(eq(aiUnansweredQuestionsTable.status, status));
    const where = conds.length ? and(...conds) : undefined;
    const rows = await db
      .select()
      .from(aiUnansweredQuestionsTable)
      .where(where)
      .orderBy(desc(aiUnansweredQuestionsTable.askedAt))
      .limit(500);
    return res.json({
      items: rows.map((r: any) => ({
        id: String(r.id),
        question: r.question,
        role: r.role,
        userId: r.user_id ?? r.userId ?? "",
        userName: r.user_name ?? r.userName ?? "",
        page: r.page,
        status: r.status,
        askedAt: (r.asked_at ?? r.askedAt)?.getTime?.() ?? Date.now(),
        resolvedAt: r.resolved_at
          ? new Date(r.resolved_at).getTime()
          : undefined,
      })),
    });
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.post("/ai-knowledge/unanswered", async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.question) return res.status(400).json({ error: "question required" });
    const inserted = await db
      .insert(aiUnansweredQuestionsTable)
      .values({
        question: String(b.question),
        role: String(b.role || ""),
        userId: String(b.userId || ""),
        userName: String(b.userName || ""),
        page: String(b.page || ""),
        status: "pending",
      })
      .returning();
    return res.status(201).json(inserted[0]);
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

router.put("/ai-knowledge/unanswered/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: "bad id" });
    const b = req.body || {};
    const patch: any = {};
    if (b.status) patch.status = String(b.status);
    if (b.resolvedKnowledgeId !== undefined)
      patch.resolvedKnowledgeId = String(b.resolvedKnowledgeId);
    if (b.status === "resolved" || b.status === "dismissed") {
      patch.resolvedAt = new Date();
    }
    const updated = await db
      .update(aiUnansweredQuestionsTable)
      .set(patch)
      .where(eq(aiUnansweredQuestionsTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "not found" });
    return res.json(updated[0]);
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

/**
 * Chat log — used for analytics.
 */
router.post("/ai-knowledge/chat-log", async (req, res) => {
  try {
    const b = req.body || {};
    const inserted = await db
      .insert(aiChatLogsTable)
      .values({
        userId: String(b.userId || ""),
        userName: String(b.userName || ""),
        role: String(b.role || ""),
        page: String(b.page || ""),
        userMessage: String(b.userMessage || ""),
        assistantMessage: String(b.assistantMessage || ""),
        knowledgeUsed: Array.isArray(b.knowledgeUsed) ? b.knowledgeUsed : [],
        model: String(b.model || ""),
        feedback: String(b.feedback || ""),
        answered: b.answered !== false,
      })
      .returning();
    return res.status(201).json(inserted[0]);
  } catch (e: any) {
    return res.status(500).json({ error: "DB error", detail: e?.message });
  }
});

export default router;
