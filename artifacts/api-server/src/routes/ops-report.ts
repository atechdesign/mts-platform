import { Router, type Request, type Response } from "express";
import { sql, type SQL } from "drizzle-orm";
import { db, pool } from "../db";
import {
  registerRequestsTable,
  companyVerificationsTable,
  quotaPlansTable,
  quotaSalesTable,
  salesDeclarationsTable,
} from "../db/schema";
import { ok } from "../lib/api-response";
import { requireAuth } from "../middlewares/require-auth";

/**
 * Operations Report — throughput summary for the operations unit
 * (ໜ່ວຍງານປະຕິບັດງານ). Aggregates the SAME approval domains the
 * /approval-management inbox acts on, so the report and the inbox stay
 * in agreement:
 *   registration · company_verification · quota_plan · quota_sale ·
 *   sale_declaration · resource_calculation
 *
 * GET /api/ops-report?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 *   - window defaults to the current calendar month.
 *   - `processed` / `approved` / `rejected` / `avgDecisionHours` are
 *     scoped to the window by each domain's DECISION timestamp.
 *   - `pending` is the CURRENT backlog (not window-scoped) — it answers
 *     "how many are waiting right now".
 *   - `throughputByMonth` is a fixed 6-month trend for the bar chart.
 *
 * Decision-timestamp semantics (verified against the write paths):
 *   - registration:        decided = updated_at,  status   IN (approved|rejected)
 *   - company_verification:decided = reviewed_at, status   IN (approved|rejected)
 *   - quota_plan / sale:   decided = approved_at, approval_status approved|rejected
 *     (both approve AND reject stamp approved_at — see quotas-db.service
 *      reject branch — so rejected decisions are window-timed too.)
 *   - sale_declaration:    decided = approved_at, approval_status approved|rejected
 *     (reject DOES stamp approved_at here, so both are window-timed.)
 *   - resource_calculation: calculation rows currently have only created_at
 *     for this report grain, so pending backlog is exact while processed trend
 *     is counted by created_at until a final decision timestamp lands.
 */

const router = Router();
router.use(requireAuth);

const RESOURCE_CALC_PENDING_STATUSES = [
  "pending",
  "pending_director",
  "pending_payment",
  "pending_commitment_approval",
  "pending_permit",
];

interface DomainDef {
  key: string;
  labelLo: string;
  labelEn: string;
  table: any;
  decidedAt: SQL; // decision timestamp column
  receivedAt: SQL; // received/submitted timestamp (for decision-time)
  approvedExpr: SQL; // row is approved
  rejectedExpr: SQL; // row is rejected
  pendingExpr: SQL; // row is currently awaiting a decision
}

function buildDomains(): DomainDef[] {
  const reg = registerRequestsTable;
  const ver = companyVerificationsTable;
  const qp = quotaPlansTable;
  const qs = quotaSalesTable;
  const sd = salesDeclarationsTable;
  return [
    {
      key: "registration",
      labelLo: "ການລົງທະບຽນ",
      labelEn: "Registration",
      table: reg,
      decidedAt: sql`${reg.updatedAt}`,
      receivedAt: sql`${reg.createdAt}`,
      approvedExpr: sql`${reg.status} = 'approved'`,
      rejectedExpr: sql`${reg.status} = 'rejected'`,
      pendingExpr: sql`${reg.status} = 'pending'`,
    },
    {
      key: "company_verification",
      labelLo: "ກວດສອບຂໍ້ມູນບໍລິສັດ",
      labelEn: "Company Verification",
      table: ver,
      decidedAt: sql`${ver.reviewedAt}`,
      receivedAt: sql`coalesce(${ver.submittedAt}, ${ver.createdAt})`,
      approvedExpr: sql`${ver.status} = 'approved'`,
      rejectedExpr: sql`${ver.status} = 'rejected'`,
      pendingExpr: sql`${ver.status} NOT IN ('approved', 'rejected')`,
    },
    {
      key: "quota_plan",
      labelLo: "ແຜນໂຄຕ້າປະຈຳປີ",
      labelEn: "Annual Quota Plan",
      table: qp,
      decidedAt: sql`${qp.approvedAt}`,
      receivedAt: sql`coalesce(${qp.submittedAt}, ${qp.createdAt})`,
      approvedExpr: sql`${qp.approvalStatus} = 'approved'`,
      rejectedExpr: sql`${qp.approvalStatus} = 'rejected'`,
      pendingExpr: sql`${qp.approvalStatus} = 'pending_review'`,
    },
    {
      key: "quota_sale",
      labelLo: "ແຜນການຈຳໜ່າຍ",
      labelEn: "Sales Plan",
      table: qs,
      decidedAt: sql`${qs.approvedAt}`,
      receivedAt: sql`coalesce(${qs.submittedAt}, ${qs.createdAt})`,
      approvedExpr: sql`${qs.approvalStatus} = 'approved'`,
      rejectedExpr: sql`${qs.approvalStatus} = 'rejected'`,
      pendingExpr: sql`${qs.approvalStatus} = 'pending_review'`,
    },
    {
      key: "sale_declaration",
      labelLo: "ແຜນການແຈ້ງຈຳໜ່າຍ",
      labelEn: "Sales Declaration",
      table: sd,
      decidedAt: sql`${sd.approvedAt}`,
      receivedAt: sql`coalesce(${sd.submittedAt}, ${sd.createdAt})`,
      approvedExpr: sql`${sd.approvalStatus} = 'approved'`,
      rejectedExpr: sql`${sd.approvalStatus} = 'rejected'`,
      pendingExpr: sql`${sd.approvalStatus} = 'pending_review'`,
    },
  ];
}

// Parse a YYYY-MM-DD query param into a local Date, or null if absent/invalid.
function parseDay(raw: unknown, endOfDay: boolean): Date | null {
  if (typeof raw !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const [, y, mo, d] = m;
  const dt = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0,
  );
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function ymKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

async function buildResourceCalculationReport(
  start: Date,
  end: Date,
  trendStart: Date,
) {
  const { rows: aggRows } = await pool.query(
    `
      SELECT
        count(*) FILTER (
          WHERE status = 'approved'
            AND created_at >= $1
            AND created_at <= $2
        )::int AS approved,
        count(*) FILTER (
          WHERE status = 'rejected'
            AND created_at >= $1
            AND created_at <= $2
        )::int AS rejected,
        count(*) FILTER (
          WHERE status = ANY($3::text[])
        )::int AS pending
      FROM calculations
    `,
    [start, end, RESOURCE_CALC_PENDING_STATUSES],
  );

  const { rows: monthlyRows } = await pool.query(
    `
      SELECT
        to_char(date_trunc('month', created_at), 'YYYY-MM') AS ym,
        count(*)::int AS cnt
      FROM calculations
      WHERE status IN ('approved', 'rejected')
        AND created_at >= $1
        AND created_at <= $2
      GROUP BY date_trunc('month', created_at)
    `,
    [trendStart, end],
  );

  const approved = Number(aggRows[0]?.approved ?? 0);
  const rejected = Number(aggRows[0]?.rejected ?? 0);
  const pending = Number(aggRows[0]?.pending ?? 0);
  const monthly: Record<string, number> = {};
  for (const row of monthlyRows) {
    if (row.ym) monthly[row.ym] = Number(row.cnt);
  }

  return {
    key: "resource_calculation",
    labelLo: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    labelEn: "Resource Calculation",
    processed: approved + rejected,
    approved,
    rejected,
    pending,
    avgDecisionHours: null,
    _decSecSum: 0,
    _decSecCnt: 0,
    _monthly: monthly,
  };
}

router.get("/ops-report", async (req: Request, res: Response) => {
  try {
    // Window — default to the current calendar month.
    const now = new Date();
    const defStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const start = parseDay(req.query.startDate, false) ?? defStart;
    const end = parseDay(req.query.endDate, true) ?? now;

    // Trend window — last 6 calendar months ending with the month of `end`.
    const trendStart = new Date(end.getFullYear(), end.getMonth() - 5, 1, 0, 0, 0, 0);
    const months: string[] = [];
    for (let i = 0; i < 6; i++) {
      months.push(ymKey(new Date(end.getFullYear(), end.getMonth() - 5 + i, 1)));
    }

    const domains = buildDomains();

    const baseByType = await Promise.all(
      domains.map(async (dm) => {
        const decidedInWindow = sql`${dm.decidedAt} >= ${start} AND ${dm.decidedAt} <= ${end}`;

        const [agg] = await db
          .select({
            approved: sql<number>`count(*) filter (where ${dm.approvedExpr} and ${decidedInWindow})`,
            rejected: sql<number>`count(*) filter (where ${dm.rejectedExpr} and ${decidedInWindow})`,
            pending: sql<number>`count(*) filter (where ${dm.pendingExpr})`,
            // Decision-duration sum/count for the average. Guard
            // `decided >= received` so dirty rows (imported/seeded with
            // updated_at predating created_at — see project memory on
            // MTS dirty data) don't drag the mean negative.
            decSecSum: sql<
              string | null
            >`sum(extract(epoch from (${dm.decidedAt} - ${dm.receivedAt}))) filter (where ${dm.approvedExpr} and ${decidedInWindow} and ${dm.receivedAt} is not null and ${dm.decidedAt} >= ${dm.receivedAt})`,
            decSecCnt: sql<number>`count(*) filter (where ${dm.approvedExpr} and ${decidedInWindow} and ${dm.receivedAt} is not null and ${dm.decidedAt} >= ${dm.receivedAt})`,
          })
          .from(dm.table);

        // Monthly throughput (decided = approved or rejected) for the trend.
        const monthlyRows = await db
          .select({
            ym: sql<string>`to_char(date_trunc('month', ${dm.decidedAt}), 'YYYY-MM')`,
            cnt: sql<number>`count(*)`,
          })
          .from(dm.table)
          .where(
            sql`(${dm.approvedExpr} or ${dm.rejectedExpr}) and ${dm.decidedAt} >= ${trendStart} and ${dm.decidedAt} <= ${end}`,
          )
          .groupBy(sql`date_trunc('month', ${dm.decidedAt})`);

        const approved = Number(agg?.approved ?? 0);
        const rejected = Number(agg?.rejected ?? 0);
        const pending = Number(agg?.pending ?? 0);
        const decSecCnt = Number(agg?.decSecCnt ?? 0);
        const decSecSum = agg?.decSecSum != null ? Number(agg.decSecSum) : 0;
        const avgDecisionHours =
          decSecCnt > 0 ? decSecSum / decSecCnt / 3600 : null;

        const monthly: Record<string, number> = {};
        for (const r of monthlyRows) {
          if (r.ym) monthly[r.ym] = Number(r.cnt);
        }

        return {
          key: dm.key,
          labelLo: dm.labelLo,
          labelEn: dm.labelEn,
          processed: approved + rejected,
          approved,
          rejected,
          pending,
          avgDecisionHours,
          _decSecSum: decSecSum,
          _decSecCnt: decSecCnt,
          _monthly: monthly,
        };
      }),
    );
    const resourceCalculation = await buildResourceCalculationReport(
      start,
      end,
      trendStart,
    );
    const byType = [...baseByType, resourceCalculation];

    // Totals (avg is a weighted mean across domains, not an avg-of-avgs).
    const totalDecSecSum = byType.reduce((a, b) => a + b._decSecSum, 0);
    const totalDecSecCnt = byType.reduce((a, b) => a + b._decSecCnt, 0);
    const approved = byType.reduce((a, b) => a + b.approved, 0);
    const rejected = byType.reduce((a, b) => a + b.rejected, 0);
    const pending = byType.reduce((a, b) => a + b.pending, 0);
    const processed = approved + rejected;

    const throughputByMonth = months.map((ym) => ({
      month: ym,
      processed: byType.reduce((a, b) => a + (b._monthly[ym] ?? 0), 0),
    }));

    // Strip the private accumulators before returning.
    const cleanByType = byType.map(
      ({ _decSecSum, _decSecCnt, _monthly, ...rest }) => rest,
    );

    return res.json(
      ok({
        window: {
          start: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
          end: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`,
        },
        totals: {
          processed,
          approved,
          rejected,
          pending,
          avgDecisionHours:
            totalDecSecCnt > 0
              ? totalDecSecSum / totalDecSecCnt / 3600
              : null,
          approvalRate: processed > 0 ? approved / processed : null,
        },
        byType: cleanByType,
        throughputByMonth,
      }),
    );
  } catch (err) {
    console.error("[ops-report] failed:", err);
    return res
      .status(500)
      .json({ status: "error", message: "Failed to build operations report" });
  }
});

export default router;
