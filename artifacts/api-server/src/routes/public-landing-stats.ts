import { Router, type Request } from "express";
import { eq, isNull, or, sql } from "drizzle-orm";
import { db, companiesTable } from "../db";
import { concessionProjectsTable } from "../db/schema";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { DashboardController } from "../controllers/dashboard.controller";

const router = Router();

// ── Blunt per-IP rate limit (in-memory, fail-open). ──────────────────────────
// Same pattern as public-verify.ts. A public financial endpoint should not be
// freely hammerable even though it only returns aggregate scalars.
const WINDOW_MS = 60_000;
const MAX_HITS = 40;
const ipHits = new Map<string, { count: number; resetAt: number }>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 5000) ipHits.clear();
  const e = ipHits.get(ip);
  if (!e || now >= e.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_HITS;
}
function clientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0];
  return first?.trim() || req.socket.remoteAddress || "unknown";
}

/**
 * GET /public/landing-stats
 *
 * Anonymous, read-only aggregate feed for the public MTS landing page's
 * LandingStatsBar. The landing page is UNAUTHENTICATED, so it must never
 * hit the admin dashboard/company endpoints directly. This route exposes
 * ONLY three scalar totals — no company/project rows, no per-TIN breakdown,
 * no revenue-category detail:
 *
 *   • stateRevenueKip — grand total of ລວມລາຍຮັບທັງໝົດ (sum of the 8
 *     revenue categories) for the requested year. Computed by the SAME
 *     DashboardController.computeRevenueByCategory the overview box uses,
 *     so the tile matches /?module=overview to the kip.
 *   • companiesCount — count of active (non-deleted) companies, the same
 *     population behind the "ບໍລິສັດທັງໝົດ" tile on /company-management.
 *   • concessionProjectsCount — total number of concession projects, the
 *     same population behind the "ໂຄງການທັງໝົດ" tile on the gov
 *     concession-project page (concession_projects has no soft-delete
 *     column, so this is a plain full-table count).
 *
 * Mounted in app.ts BEFORE the auth-gated main router so anonymous callers
 * reach it. Rate-limited per IP + cached (60s) to keep landing traffic off
 * the DB.
 */
router.get("/public/landing-stats", async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    return res.status(429).json({ status: "error", message: "Too many requests" });
  }
  try {
    // Clamp year to a narrow, sane window (currentYear-10 .. currentYear+1).
    // Collapses the cache key space from ~1,099 possible values to ~12 and
    // rejects absurd inputs before they reach the aggregator.
    const now = new Date();
    const currentYear = now.getFullYear();
    const requested = req.query.year
      ? parseInt(req.query.year as string, 10)
      : currentYear;
    const safeYear = Number.isFinite(requested)
      ? Math.min(currentYear + 1, Math.max(currentYear - 10, requested))
      : currentYear;

    const cacheKey = `mts:public:landing-stats:${safeYear}`;
    const payload = await cache.getOrSet(
      cacheKey,
      async () => {
        const companiesNotDeleted = or(
          eq(companiesTable.deleted, false),
          isNull(companiesTable.deleted),
        );

        const [{ totalLak }, companyRows, concessionRows] = await Promise.all([
          // Reuse the overview aggregator (single source of truth).
          DashboardController.computeRevenueByCategory({ year: safeYear }),
          // Same active-company population as GET /companies/count and the
          // /company-management "ບໍລິສັດທັງໝົດ" tile.
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(companiesTable)
            .where(companiesNotDeleted),
          // Total concession projects — matches the "ໂຄງການທັງໝົດ" tile.
          // concession_projects has no soft-delete column, so a plain count.
          db
            .select({ count: sql<number>`count(*)::int` })
            .from(concessionProjectsTable),
        ]);

        return {
          stateRevenueKip: Math.round(Number(totalLak) || 0),
          companiesCount: Number(companyRows[0]?.count ?? 0),
          concessionProjectsCount: Number(concessionRows[0]?.count ?? 0),
          year: safeYear,
        };
      },
      { tags: [CACHE_TAGS.COMPANIES], ttl: 60 },
    );

    return res.json({
      status: "ok",
      data: {
        ...payload,
        currency: "LAK",
        asOf: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    // Log server-side; do NOT leak the error message to anonymous callers.
    console.error("GET /public/landing-stats error:", err);
    // Soft-fail with nulls so the landing page can fall back to CMS values
    // rather than breaking the whole stats bar.
    return res.json({
      status: "error",
      data: {
        stateRevenueKip: null,
        companiesCount: null,
        concessionProjectsCount: null,
        year: new Date().getFullYear(),
        currency: "LAK",
        asOf: new Date().toISOString(),
      },
    });
  }
});

export default router;
