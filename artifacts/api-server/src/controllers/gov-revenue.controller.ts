import { Request, Response } from "express";
import { GovRevenueService } from "../services/gov-revenue.service";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

export class GovRevenueController {
  // Cache list results — data changes once/day (LaoFIDA cron) so a long TTL is
  // safe; the cron also invalidates CACHE_TAGS.GOV_REVENUE after each sync.
  private static cached<T>(
    type: string,
    filters: unknown,
    fn: () => Promise<T>,
  ): Promise<T> {
    return cache.getOrSet(`gov-revenue:${type}:${cache.hashKey(filters)}`, fn, {
      tags: [CACHE_TAGS.GOV_REVENUE],
      ttl: 86400, // 24h — data changes once/day; cron invalidates + re-warms
    });
  }

  // Rich server-side aggregates for a revenue page (totals + by year/month/
  // category/province + top-10), cached. Replaces the old client-side "fetch
  // 10k rows and aggregate in the browser" path.
  private static async summaryFor(
    tableKey: "taxes" | "resources" | "fees" | "concession" | "fines",
    req: Request,
    res: Response,
  ) {
    try {
      const year = req.query.year
        ? parseInt(req.query.year as string)
        : undefined;
      const startDate = GovRevenueController.parseIsoDate(req.query.startDate);
      const endDate = GovRevenueController.parseIsoDate(req.query.endDate);
      const agg = await GovRevenueController.cached(
        `agg:${tableKey}`,
        { year, startDate, endDate },
        () => GovRevenueService.getAggregates(tableKey, { year, startDate, endDate }),
      );
      return res.json({ status: "ok", ...agg });
    } catch {
      return res.json({
        status: "ok",
        totals: { amount: 0, count: 0, companies: 0 },
        byYear: [],
        byMonth: [],
        byCategory: [],
        byProvince: [],
        topCompanies: [],
      });
    }
  }

  private static parsePositiveInt(
    value: unknown,
    max: number,
  ): number | undefined {
    if (typeof value !== "string" || value.trim() === "") return undefined;
    const parsed = parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
    return Math.min(parsed, max);
  }

  private static parseNonNegativeInt(value: unknown): number | undefined {
    if (typeof value !== "string" || value.trim() === "") return undefined;
    const parsed = parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return undefined;
    return parsed;
  }

  /** Accept only well-formed YYYY-MM-DD strings; reject anything else so a
   *  malformed query param can't widen/skew the date filter. */
  private static parseIsoDate(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const v = value.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  }

  private static sumAmounts(data: Array<{ amount?: number | string | null }>) {
    return data.reduce(
      (acc: number, curr: { amount?: number | string | null }) =>
        acc + Number(curr.amount || 0),
      0,
    );
  }

  private static parseParams(
    req: Request,
    options: { includePaging?: boolean } = {},
  ) {
    const includePaging = options.includePaging ?? true;
    const year = req.query.year ? parseInt(req.query.year as string) : undefined;
    const tin = req.query.tin as string | undefined;
    const search = req.query.search as string | undefined;
    const type = req.query.type as string | undefined;
    const startDate = GovRevenueController.parseIsoDate(req.query.startDate);
    const endDate = GovRevenueController.parseIsoDate(req.query.endDate);
    const paging = includePaging
      ? {
          limit: GovRevenueController.parsePositiveInt(req.query.limit, 10000),
          offset: GovRevenueController.parseNonNegativeInt(req.query.offset),
        }
      : {};
    return { year, tin, search, type, startDate, endDate, ...paging };
  }

  static async getTaxes(req: Request, res: Response) {
    try {
      const filters = GovRevenueController.parseParams(req);
      const data = await GovRevenueController.cached("taxes", filters, () =>
        GovRevenueService.getTaxes(filters),
      );
      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.json({ status: "ok", count: 0, data: [] });
    }
  }

  static async getConcessionFees(req: Request, res: Response) {
    try {
      const filters = GovRevenueController.parseParams(req);
      const data = await GovRevenueController.cached(
        "concession",
        filters,
        () => GovRevenueService.getConcessionFees(filters),
      );
      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.json({ status: "ok", count: 0, data: [] });
    }
  }

  static async getResources(req: Request, res: Response) {
    try {
      const filters = GovRevenueController.parseParams(req);
      const data = await GovRevenueController.cached("resources", filters, () =>
        GovRevenueService.getResources(filters),
      );
      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.json({ status: "ok", count: 0, data: [] });
    }
  }

  static async getFees(req: Request, res: Response) {
    try {
      const filters = GovRevenueController.parseParams(req);
      const data = await GovRevenueController.cached("fees", filters, () =>
        GovRevenueService.getFees(filters),
      );
      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.json({ status: "ok", count: 0, data: [] });
    }
  }

  static async getFines(req: Request, res: Response) {
    try {
      const filters = GovRevenueController.parseParams(req);
      const data = await GovRevenueController.cached("fines", filters, () =>
        GovRevenueService.getFines(filters),
      );
      return res.json({ status: "ok", count: data.length, data });
    } catch (err: any) {
      return res.json({ status: "ok", count: 0, data: [] });
    }
  }
  static async getSummary(req: Request, res: Response) {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      const data = await GovRevenueService.getSummaryStats(year);
      return res.json({ status: "ok", data });
    } catch (err: any) {
      return res.json({
        status: "ok",
        data: { taxes: 0, concessions: 0, resources: 0, fees: 0, fines: 0 },
      });
    }
  }

  static async getTaxesSummary(req: Request, res: Response) {
    return GovRevenueController.summaryFor("taxes", req, res);
  }

  static async getConcessionFeesSummary(req: Request, res: Response) {
    return GovRevenueController.summaryFor("concession", req, res);
  }

  static async getResourcesSummary(req: Request, res: Response) {
    return GovRevenueController.summaryFor("resources", req, res);
  }

  static async getFeesSummary(req: Request, res: Response) {
    return GovRevenueController.summaryFor("fees", req, res);
  }

  static async getFinesSummary(req: Request, res: Response) {
    return GovRevenueController.summaryFor("fines", req, res);
  }

  static async getTaxOverview(req: Request, res: Response) {
    try {
      const summary = await GovRevenueService.getTaxOverviewSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[GovRevenueController.getTaxOverview] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getAnalyticsAI(req: Request, res: Response) {
    try {
      const summary = await GovRevenueService.getAnalyticsAI();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[GovRevenueController.getAnalyticsAI] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getFeesOverview(req: Request, res: Response) {
    try {
      const summary = await GovRevenueService.getFeesOverview();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[GovRevenueController.getFeesOverview] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
