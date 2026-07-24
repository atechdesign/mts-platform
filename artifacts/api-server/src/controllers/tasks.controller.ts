import { Request, Response } from "express";
import { TasksService, type TaskSource } from "../services/tasks.service";

function ownerEmail(req: Request): string | undefined {
  const e = req.user?.email;
  return e ? e.toLowerCase() : undefined;
}

export class TasksController {
  static async list(req: Request, res: Response) {
    try {
      const sourceRaw = String(req.query.source || "all");
      const source = (
        ["all", "manual", "system:approval", "system:alert"].includes(sourceRaw)
          ? sourceRaw
          : "all"
      ) as TaskSource | "all";
      const status = req.query.status
        ? String(req.query.status)
        : undefined;
      const rows = await TasksService.list({
        ownerEmail: ownerEmail(req),
        source,
        status,
      });
      return res.json({ status: "ok", data: rows });
    } catch (err: any) {
      console.error("[TasksController.list] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const row = await TasksService.create(req.body || {}, ownerEmail(req));
      return res.status(201).json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[TasksController.create] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "Invalid id" });
      }
      const row = await TasksService.update(id, req.body || {});
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[TasksController.update] Error:", err);
      const code = /not found/i.test(err.message) ? 404 : 500;
      return res.status(code).json({ status: "error", message: err.message });
    }
  }

  static async remove(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "Invalid id" });
      }
      const out = await TasksService.remove(id);
      return res.json({ status: "ok", data: out });
    } catch (err: any) {
      console.error("[TasksController.remove] Error:", err);
      const code = /not found/i.test(err.message) ? 404 : 500;
      return res.status(code).json({ status: "error", message: err.message });
    }
  }
}
