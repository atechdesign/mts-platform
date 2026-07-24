import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { isGovernmentRole, resolveCompanyForUser } from "../lib/resolve-company";
import { logger } from "../lib/logger";
import {
  buildCompanyDashboard,
  emptyDashboardData,
  resolveYear,
  type Queryable,
} from "../lib/company-dashboard";

/**
 * GET /api/companies/:id/dashboard?year=YYYY
 * ---------------------------------------------------------------------------
 * Company-scoped overview dashboard for the portal's /?module=company page.
 * Aggregates ONLY the given company's data, for ONE year:
 *   - quotas            ← quota_plans (+ recent sales_declarations as declarations)
 *   - productionVsSales ← production_actuals⋈production_plans (produced) vs
 *                          sales_declarations (declared), by month
 *   - royaltyTrends     ← monthly sales value (sales_declarations.total_value),
 *                          in billions LAK (mineral_resource_fees has no month col)
 *   - salesByMonth / salesToday ← declared value, split export vs domestic
 *
 * `year` defaults to the current calendar year; a junk or out-of-range value
 * falls back to it rather than failing the request.
 *
 * Defensive by design: a section that throws degrades to an empty result
 * instead of 500-ing the whole dashboard — but the degradation is now REPORTED
 * in `data.sections[...] = "error"`, so the client can tell "query failed"
 * apart from "no data". Company-role users may only read their OWN company
 * (same rule as GET /companies/:id).
 *
 * The aggregation itself lives in lib/company-dashboard.ts.
 */
const router = Router();

router.get("/companies/:id/dashboard", requireAuth, async (req, res) => {
  const raw = String(req.params.id);
  const year = resolveYear(req.query.year, new Date().getFullYear());
  let id: number;

  // `/companies/me/dashboard` — resolve the caller's OWN company server-side.
  // The portal company hub uses this so it never has to know the numeric id
  // (and so legacy users whose system_users.company_id is null still resolve
  // via the email / name fallback in resolveCompanyForUser).
  // companyTin is kept alongside id so quota plans stored by TIN only
  // (nullable company_id) are not silently dropped from the dashboard.
  let companyTin: string | null = null;

  if (raw === "me") {
    const c = req.user ? await resolveCompanyForUser(req.user.id) : null;
    if (!c) {
      // Not linked to a company (e.g. a government / super-admin account).
      // Empty-but-valid payload so the dashboard renders cleanly. Every
      // section is "ok" — the dataset is genuinely empty, nothing failed.
      res.json({ status: "ok", data: emptyDashboardData(year) });
      return;
    }
    id = c.id;
    companyTin = c.tin ?? null;
  } else {
    id = parseInt(raw, 10);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    // Company-role users can only read their own company.
    try {
      if (req.user && !isGovernmentRole(req.user.role)) {
        const c = await resolveCompanyForUser(req.user.id);
        if (!c) {
          res.status(400).json({
            error: "User is not linked to a company",
            code: "COMPANY_NOT_RESOLVED",
          });
          return;
        }
        if (c.id !== id) {
          res.status(403).json({ error: "Forbidden", code: "FORBIDDEN" });
          return;
        }
        companyTin = c.tin ?? null;
      } else {
        // Government user accessing a specific company by numeric id — look up TIN.
        const r = await pool.query(
          "SELECT tin FROM companies WHERE id=$1 LIMIT 1",
          [id],
        );
        companyTin = r.rows[0]?.tin ?? null;
      }
    } catch {
      /* TIN stays null — dashboard degrades to company_id-only lookup */
    }
  }

  const query: Queryable = (sql, params) => pool.query(sql, params as any[]);

  const data = await buildCompanyDashboard(query, id, year, companyTin, (section, err) => {
    logger.error(
      { err, section, companyId: id, year },
      "company dashboard section failed",
    );
  });

  res.json({ status: "ok", data });
});

export default router;
