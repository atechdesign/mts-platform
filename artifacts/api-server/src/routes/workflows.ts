import { Router } from "express";
import { WorkflowsService } from "../services/workflows.service";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover, requireRole } from "../middlewares/require-role";
import { syncWorkflowApproverPermissions } from "../lib/workflowPermissions";
import { writeAuditLog } from "./audit-logs";

const router = Router();

/**
 * Approval workflow templates — used by the admin /approval-workflow page.
 * Public list/get so the portal can render step indicators without auth.
 * Mutations require approver-level role.
 */

router.get("/approval-workflows", async (req, res) => {
  try {
    const moduleId =
      typeof req.query.moduleId === "string" ? req.query.moduleId : undefined;
    const isActive =
      req.query.isActive == null
        ? undefined
        : String(req.query.isActive) === "true";
    const rows = await WorkflowsService.list({ moduleId, isActive });
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    console.error("[workflows] GET / failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.get("/approval-workflows/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const row = await WorkflowsService.getById(id);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ status: "ok", data: row });
  } catch (e: any) {
    console.error("[workflows] GET /:id failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.post("/approval-workflows", requireAuth, requireApprover(), async (req, res) => {
  try {
    const { moduleId, nameLao, nameEn, steps, isActive } = req.body as any;
    if (!moduleId || !nameLao || !Array.isArray(steps)) {
      res.status(400).json({
        error: "moduleId, nameLao, and steps[] are required",
      });
      return;
    }
    const row = await WorkflowsService.create({
      moduleId,
      nameLao,
      nameEn,
      steps,
      isActive,
    });
    writeAuditLog(
      {
        userId: req.user?.id || "system",
        userName: req.user?.email || "system",
        action: "CREATE",
        moduleName: "ApprovalWorkflows",
        moduleLabel: "Approval Workflows",
        recordId: String(row.id),
        fieldName: "module_id",
        oldValue: "",
        newValue: moduleId,
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );
    res.status(201).json({ status: "ok", data: row });
  } catch (e: any) {
    console.error("[workflows] POST / failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.put("/approval-workflows/:id", requireAuth, requireApprover(), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const row = await WorkflowsService.update(id, req.body ?? {});
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    writeAuditLog(
      {
        userId: req.user?.id || "system",
        userName: req.user?.email || "system",
        action: "UPDATE",
        moduleName: "ApprovalWorkflows",
        moduleLabel: "Approval Workflows",
        recordId: String(id),
        fieldName: "steps",
        oldValue: "",
        newValue: JSON.stringify(req.body?.steps ?? []).slice(0, 500),
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );
    res.json({ status: "ok", data: row });
  } catch (e: any) {
    console.error("[workflows] PUT /:id failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.delete(
  "/approval-workflows/:id",
  requireAuth,
  requireRole(["super_admin", "Super Admin"]),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const row = await WorkflowsService.remove(id);
      if (!row) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "DELETE",
          moduleName: "ApprovalWorkflows",
          moduleLabel: "Approval Workflows",
          recordId: String(id),
          fieldName: "",
          oldValue: row.nameLao,
          newValue: "",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
      res.json({ status: "ok", data: row });
    } catch (e: any) {
      console.error("[workflows] DELETE /:id failed:", e.message);
      res.status(500).json({ error: e.message });
    }
  },
);

// Auto-grant the required menu permissions to every approver role
// referenced by this workflow. Wraps the existing
// `syncWorkflowApproverPermissions` helper.
router.post(
  "/approval-workflows/:id/sync-permissions",
  requireAuth,
  requireRole(["super_admin", "Super Admin"]),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const grant =
        req.body?.dryRun === true ? false : req.body?.doGrant !== false;
      const result = await syncWorkflowApproverPermissions(id, grant);
      res.json({ status: "ok", data: result });
    } catch (e: any) {
      console.error(
        "[workflows] POST /:id/sync-permissions failed:",
        e.message,
      );
      res.status(500).json({ error: e.message });
    }
  },
);

export default router;
