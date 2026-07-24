import { Request, Response } from "express";
import { CustomsService } from "../services/customs.service";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

export class CustomsController {
  private static parseId(raw: string | string[]): number {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return parseInt(value ?? "", 10);
  }

  static async getAll(req: Request, res: Response) {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const tin = req.query.tin as string | undefined;
      const search = req.query.search as string | undefined;
      const type = req.query.type as string | undefined;
      const isoDate = (v: unknown) =>
        typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())
          ? v.trim()
          : undefined;
      const startDate = isoDate(req.query.startDate);
      const endDate = isoDate(req.query.endDate);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

      const params = { year, tin, type, search, startDate, endDate, limit, offset };
      // Cache list results — changes once/day (LaoFIDA cron invalidates CUSTOMS).
      const { data, total } = await cache.getOrSet(
        `customs:list:${cache.hashKey(params)}`,
        () => CustomsService.getAll(params),
        { tags: [CACHE_TAGS.CUSTOMS], ttl: 86400 },
      );
      return res.json({ status: "ok", count: data.length, total, data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async getSummary(req: Request, res: Response) {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      const data = await CustomsService.getSummaryStats(year);
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const id = CustomsController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
      const data = await CustomsService.getById(id);
      if (!data) return res.status(404).json({ error: "Not found" });
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }

  static async getCustomsOverview(req: Request, res: Response) {
    try {
      const summary = await CustomsService.getCustomsOverview();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[CustomsController.getCustomsOverview] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getCustomsDashboard(req: Request, res: Response) {
    try {
      const summary = await CustomsService.getCustomsDashboard();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[CustomsController.getCustomsDashboard] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
