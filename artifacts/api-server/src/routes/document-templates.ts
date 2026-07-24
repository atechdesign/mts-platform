import { Router } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../db";
import { documentTemplatesTable } from "../db/schema/document-templates";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";
import { writeAuditLog } from "./audit-logs";

const router = Router();

// ── ຈັດການເທັມເພຼດເອກະສານ (Document Templates) ──────────────────────────────
// CRUD for the admin document/certificate layout builder. List/get are
// auth-only (any signed-in staff can browse); create/update/delete are
// restricted to admin-tier roles, mirroring the Public-Works platform's
// /document-templates API this module was cloned from.
const MANAGE_ROLES = ["super_admin", "admin"];

router.get("/document-templates", requireAuth, async (req, res) => {
  try {
    const moduleFilter =
      typeof req.query.module === "string" ? req.query.module : undefined;
    const activeOnly = req.query.active === "1" || req.query.active === "true";

    const conditions = [];
    if (moduleFilter) conditions.push(eq(documentTemplatesTable.moduleType, moduleFilter));
    if (activeOnly) conditions.push(eq(documentTemplatesTable.isActive, true));

    const rows = await db
      .select()
      .from(documentTemplatesTable)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(documentTemplatesTable.updatedAt));

    res.json({ data: rows });
  } catch (e: any) {
    console.error("[document-templates] GET / failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.get("/document-templates/:id", requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id);
    const [row] = await db
      .select()
      .from(documentTemplatesTable)
      .where(eq(documentTemplatesTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Template not found" });
      return;
    }
    res.json({ data: row });
  } catch (e: any) {
    console.error("[document-templates] GET /:id failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.post(
  "/document-templates",
  requireAuth,
  requireRole(MANAGE_ROLES),
  async (req, res) => {
    try {
      const { templateName, moduleType, filePathOrHtml, paperSize, orientation, isActive } =
        req.body ?? {};
      if (!templateName || !moduleType) {
        res.status(400).json({ error: "templateName and moduleType are required" });
        return;
      }
      const [row] = await db
        .insert(documentTemplatesTable)
        .values({
          templateName: String(templateName),
          moduleType: String(moduleType),
          filePathOrHtml: filePathOrHtml != null ? String(filePathOrHtml) : "",
          paperSize: paperSize != null ? String(paperSize) : "A4",
          orientation: orientation != null ? String(orientation) : "portrait",
          isActive: isActive !== false,
        })
        .returning();
      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "CREATE",
          moduleName: "DocumentTemplates",
          moduleLabel: "Document Templates",
          recordId: row.id,
          fieldName: "",
          oldValue: "",
          newValue: row.templateName,
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
      res.status(201).json({ data: row });
    } catch (e: any) {
      console.error("[document-templates] POST / failed:", e.message);
      res.status(500).json({ error: e.message });
    }
  },
);

router.put(
  "/document-templates/:id",
  requireAuth,
  requireRole(MANAGE_ROLES),
  async (req, res) => {
    try {
      const id = String(req.params.id);
      const [existing] = await db
        .select()
        .from(documentTemplatesTable)
        .where(eq(documentTemplatesTable.id, id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      const { templateName, moduleType, filePathOrHtml, paperSize, orientation, isActive } =
        req.body ?? {};
      const [row] = await db
        .update(documentTemplatesTable)
        .set({
          templateName: templateName != null ? String(templateName) : existing.templateName,
          moduleType: moduleType != null ? String(moduleType) : existing.moduleType,
          filePathOrHtml:
            filePathOrHtml != null ? String(filePathOrHtml) : existing.filePathOrHtml,
          paperSize: paperSize != null ? String(paperSize) : existing.paperSize,
          orientation: orientation != null ? String(orientation) : existing.orientation,
          isActive: isActive != null ? Boolean(isActive) : existing.isActive,
          updatedAt: new Date(),
        })
        .where(eq(documentTemplatesTable.id, id))
        .returning();

      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "UPDATE",
          moduleName: "DocumentTemplates",
          moduleLabel: "Document Templates",
          recordId: id,
          fieldName: "",
          oldValue: existing.templateName,
          newValue: row.templateName,
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
      res.json({ data: row });
    } catch (e: any) {
      console.error("[document-templates] PUT /:id failed:", e.message);
      res.status(500).json({ error: e.message });
    }
  },
);

router.delete(
  "/document-templates/:id",
  requireAuth,
  requireRole(MANAGE_ROLES),
  async (req, res) => {
    try {
      const id = String(req.params.id);
      const rows = await db
        .delete(documentTemplatesTable)
        .where(eq(documentTemplatesTable.id, id))
        .returning();
      if (!rows.length) {
        res.status(404).json({ error: "Template not found" });
        return;
      }

      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "DELETE",
          moduleName: "DocumentTemplates",
          moduleLabel: "Document Templates",
          recordId: id,
          fieldName: "",
          oldValue: rows[0].templateName,
          newValue: "",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
      res.json({ ok: true });
    } catch (e: any) {
      console.error("[document-templates] DELETE /:id failed:", e.message);
      res.status(500).json({ error: e.message });
    }
  },
);

export default router;
