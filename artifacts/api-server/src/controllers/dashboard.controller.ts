import { Request, Response } from "express";
import { GovRevenueService } from "../services/gov-revenue.service";
import { CustomsService } from "../services/customs.service";
import { QuotasDbService } from "../services/quotas-db.service";

export class DashboardController {
  static async getSummary(req: Request, res: Response) {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();

      const [revenueStats, customsStats, quotaSales] = await Promise.all([
        GovRevenueService.getSummaryStats(year),
        CustomsService.getSummaryStats(year),
        QuotasDbService.getSales({ year })
      ]);

      const totalQuotaSalesDomestic = quotaSales.reduce(
        (acc: number, curr: any) => acc + Number(curr.qtyDomestic || 0),
        0,
      );
      const totalQuotaSalesExport = quotaSales.reduce(
        (acc: number, curr: any) => acc + Number(curr.qtyExport || 0),
        0,
      );

      const summaryData = {
        ...revenueStats,
        customs: customsStats.totalTax,
        quotas: {
          domestic: totalQuotaSalesDomestic,
          export: totalQuotaSalesExport,
        }
      };

      return res.json({ status: "ok", data: summaryData });
    } catch (err: any) {
      return res.json({
        status: "ok",
        data: {
          taxes: 0,
          concessions: 0,
          resources: 0,
          fees: 0,
          fines: 0,
          customs: 0,
          quotas: { domestic: 0, export: 0 },
        },
      });
    }
  }

  /**
   * GET /api/dashboard/revenue-by-category?year=2026
   *
   * Single-call replacement for the client-side parallel fetches that the
   * overview's "Revenue by Category" bar chart + donut were doing. Returns
   * the same 6-bucket shape (customs / taxes / royalty / fees / concession
   * / fines_others) plus pre-computed share percentages and the grand
   * total. The frontend can render the chart from one endpoint instead of
   * 6 round-trips.
   *
   * customs total uses the same coalesce(invoice_amount_nmu, total_tax,
   * cd+vat+exc+exd+bt+edr) resolver the CustomsService.getSummaryStats
   * already uses — matching what the /customs page card shows.
   */
  /**
   * Shared revenue-by-category aggregator — single source of truth for the
   * "ລວມລາຍຮັບທັງໝົດ" grand total shown on /?module=overview.
   *
   * Reused by BOTH the authenticated GET /dashboard/revenue-by-category
   * (chart) AND the anonymous public landing stats endpoint, so the public
   * revenue tile is guaranteed to match the overview box to the kip. No
   * row-level data leaves this method — only the 8-category totals + grand
   * total.
   */
  static async computeRevenueByCategory(filters: {
    year?: number;
    startDate?: string;
    endDate?: string;
  }) {
    const [revenueStats, customsStats] = await Promise.all([
      GovRevenueService.getSummaryStatsDetailed(filters),
      CustomsService.getSummaryStats(filters),
    ]);

    // Normalize all amounts to LAK numbers up-front so we can compute
    // the grand total and per-category share with one pass.
    const amounts = {
      customs: Number(customsStats.totalTax || 0),
      taxes: Number((revenueStats as any).taxes || 0),
      royalty: Number((revenueStats as any).resources || 0),
      fees: Number((revenueStats as any).fees || 0),
      services: Number((revenueStats as any).services || 0),
      concession: Number((revenueStats as any).concessions || 0),
      fines: Number((revenueStats as any).fines || 0),
      others: Number((revenueStats as any).others || 0),
    };

    const totalLak =
      amounts.customs +
      amounts.taxes +
      amounts.royalty +
      amounts.fees +
      amounts.services +
      amounts.concession +
      amounts.fines +
      amounts.others;

    const share = (v: number) => (totalLak > 0 ? (v / totalLak) * 100 : 0);

    // Category order matches the 8 cards on /?module=overview so the
    // frontend can index by key without re-sorting (chart still sorts
    // by value descending for its own presentation).
    const byCategory = [
      { key: "customs", lak: amounts.customs, share: share(amounts.customs) },
      { key: "taxes", lak: amounts.taxes, share: share(amounts.taxes) },
      { key: "royalty", lak: amounts.royalty, share: share(amounts.royalty) },
      { key: "fees", lak: amounts.fees, share: share(amounts.fees) },
      { key: "services", lak: amounts.services, share: share(amounts.services) },
      {
        key: "concession",
        lak: amounts.concession,
        share: share(amounts.concession),
      },
      { key: "fines", lak: amounts.fines, share: share(amounts.fines) },
      { key: "others", lak: amounts.others, share: share(amounts.others) },
      // Legacy combined bucket — kept so older dashboard builds that still
      // read "fines_others" keep rendering a value.
      {
        key: "fines_others",
        lak: amounts.fines + amounts.others,
        share: share(amounts.fines + amounts.others),
      },
    ];

    return { totalLak, byCategory };
  }

  static async getRevenueByCategory(req: Request, res: Response) {
    try {
      const isoDate = (v: unknown) =>
        typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())
          ? v.trim()
          : undefined;
      const startDate = isoDate(req.query.startDate);
      const endDate = isoDate(req.query.endDate);
      // Year is used only when no explicit date range is supplied (so a
      // date-range request isn't silently narrowed to a single year).
      const year =
        startDate || endDate
          ? undefined
          : req.query.year
            ? parseInt(req.query.year as string)
            : new Date().getFullYear();

      const { totalLak, byCategory } =
        await DashboardController.computeRevenueByCategory({
          year,
          startDate,
          endDate,
        });

      return res.json({
        status: "ok",
        data: { year, totalLak, byCategory },
      });
    } catch (err: any) {
      // Soft-fail with empty buckets so the chart doesn't blow up — the
      // frontend has a fallback to dashboardData.fees_and_taxes anyway.
      return res.json({
        status: "ok",
        data: {
          year: req.query.year
            ? parseInt(req.query.year as string)
            : new Date().getFullYear(),
          totalLak: 0,
          byCategory: [
            { key: "customs", lak: 0, share: 0 },
            { key: "taxes", lak: 0, share: 0 },
            { key: "royalty", lak: 0, share: 0 },
            { key: "fees", lak: 0, share: 0 },
            { key: "services", lak: 0, share: 0 },
            { key: "concession", lak: 0, share: 0 },
            { key: "fines", lak: 0, share: 0 },
            { key: "others", lak: 0, share: 0 },
            { key: "fines_others", lak: 0, share: 0 },
          ],
          error: err?.message ?? String(err),
        },
      });
    }
  }
}
