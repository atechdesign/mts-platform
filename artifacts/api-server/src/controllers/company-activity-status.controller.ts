import type { Request, Response } from "express";

import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { CompanyActivityStatusService } from "../services/company-activity-status.service";

function parseActivityYear(raw: unknown): number | null {
  if (raw == null || raw === "") return new Date().getFullYear();
  if (Array.isArray(raw)) return parseActivityYear(raw[0]);
  const text = String(raw).trim();
  if (!/^\d{4}$/.test(text)) return null;
  const year = Number(text);
  return Number.isInteger(year) ? year : null;
}

export const CompanyActivityStatusController = {
  async getActivityStatus(req: Request, res: Response) {
    const year = parseActivityYear(req.query.year);
    if (!year) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "year must be a four-digit number",
      });
    }

    try {
      const result = await cache.getOrSet(
        `companies:activity-status:${year}`,
        () => CompanyActivityStatusService.getCompanyActivityStatus(year),
        {
          tags: [CACHE_TAGS.COMPANIES, CACHE_TAGS.GOV_REVENUE, CACHE_TAGS.CUSTOMS],
          ttl: 300,
        },
      );

      return res.json({
        status: "ok",
        ...result,
      });
    } catch (err) {
      console.error("GET /companies/activity-status error:", err);
      return res.status(500).json({
        error: "INTERNAL_ERROR",
        message: "Unable to load company activity status",
      });
    }
  },
};
