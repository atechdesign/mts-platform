import { Router } from "express";
import { db, hasDatabase } from "../db";
import {
  laofidaFilingInfoTable,
  laofidaSmartTaxTable,
  laofidaSyncLogsTable,
  laofidaCompanyInfoTable,
  laofidaTaxDetailTable,
  companiesTable,
} from "../db/schema";
import { desc, eq, count, sql, and } from "drizzle-orm";
import { syncSmartTax, syncTaxPayInfo } from "../lib/laofida-sync.js";
import { checkGatewayHealth } from "../lib/laofida-page-sync.js";
import {
  isTaxPayInfoRunning,
  isSmartTaxRunning,
  setTaxPayInfoRunning,
  setSmartTaxRunning,
  isTaxPayInfoAutoEnabled,
  isSmartTaxAutoEnabled,
  setTaxPayInfoAutoEnabled,
  setSmartTaxAutoEnabled,
  getTaxPayInfoYears,
  getSmartTaxYears,
  getTaxPayInfoSchedule,
  getSmartTaxSchedule,
  getTaxPayInfoStages,
  getSmartTaxStages,
  updateTaxPayInfoSettings,
  updateSmartTaxSettings,
  isPageSyncRunning,
  isPageSyncAutoEnabled,
  setPageSyncAutoEnabled,
  triggerPageSyncNow,
  triggerCustomsBackfill,
  getPageSyncLastRun,
} from "../lib/laofida-scheduler.js";

const router = Router();

function formatScheduleLabel(hour: number, minute: number) {
  const h = String(hour).padStart(2, "0");
  const m = String(minute).padStart(2, "0");
  return `ທຸກຄືນ ${h}:${m}`;
}

// GET /api/laofida/status
router.get("/laofida/status", async (_req, res) => {
  try {
    const [
      logs,
      filingCountRes,
      smarttaxCountRes,
      companyInfoCountRes,
      taxDetailCountRes,
    ] = await Promise.allSettled([
      db
        .select()
        .from(laofidaSyncLogsTable)
        .orderBy(desc(laofidaSyncLogsTable.startedAt))
        .limit(20),
      db.select({ count: count() }).from(laofidaFilingInfoTable),
      db.select({ count: count() }).from(laofidaSmartTaxTable),
      db.select({ count: count() }).from(laofidaCompanyInfoTable),
      db.select({ count: count() }).from(laofidaTaxDetailTable),
    ]);

    const tpiSched = getTaxPayInfoSchedule();
    const stSched = getSmartTaxSchedule();

    res.json({
      jobs: {
        taxPayInfo: {
          running: isTaxPayInfoRunning(),
          autoEnabled: isTaxPayInfoAutoEnabled(),
          schedule: formatScheduleLabel(tpiSched.hour, tpiSched.minute),
          scheduleHour: tpiSched.hour,
          scheduleMinute: tpiSched.minute,
          years: getTaxPayInfoYears(),
          stages: getTaxPayInfoStages(),
        },
        smartTax: {
          running: isSmartTaxRunning(),
          autoEnabled: isSmartTaxAutoEnabled(),
          schedule: formatScheduleLabel(stSched.hour, stSched.minute),
          scheduleHour: stSched.hour,
          scheduleMinute: stSched.minute,
          years: getSmartTaxYears(),
          stages: getSmartTaxStages(),
        },
      },
      records: {
        companyInfo:
          companyInfoCountRes.status === "fulfilled"
            ? (companyInfoCountRes.value[0]?.count ?? 0)
            : 0,
        filingInfo:
          filingCountRes.status === "fulfilled"
            ? (filingCountRes.value[0]?.count ?? 0)
            : 0,
        smarttax:
          smarttaxCountRes.status === "fulfilled"
            ? (smarttaxCountRes.value[0]?.count ?? 0)
            : 0,
        taxDetail:
          taxDetailCountRes.status === "fulfilled"
            ? (taxDetailCountRes.value[0]?.count ?? 0)
            : 0,
      },
      recentLogs: logs.status === "fulfilled" ? logs.value : [],
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/laofida/concession-stages  — list distinct stages in companies table
router.get("/laofida/concession-stages", async (_req, res) => {
  try {
    const rows = await db.execute(sql`
      SELECT stage, COUNT(*) as company_count, COUNT(CASE WHEN tin IS NOT NULL AND tin != '' THEN 1 END) as with_tin
      FROM companies WHERE deleted = false AND stage IS NOT NULL AND stage != ''
      GROUP BY stage ORDER BY company_count DESC
    `);
    res.json({
      stages: rows.rows.map((r: any) => ({
        stage: r.stage,
        count: Number(r.company_count),
        withTin: Number(r.with_tin),
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/laofida/settings  — get schedule + years + stages config for both jobs
router.get("/laofida/settings", (_req, res) => {
  const tpiSched = getTaxPayInfoSchedule();
  const stSched = getSmartTaxSchedule();
  res.json({
    taxPayInfo: {
      hour: tpiSched.hour,
      minute: tpiSched.minute,
      years: getTaxPayInfoYears(),
      stages: getTaxPayInfoStages(),
    },
    smartTax: {
      hour: stSched.hour,
      minute: stSched.minute,
      years: getSmartTaxYears(),
      stages: getSmartTaxStages(),
    },
  });
});

// POST /api/laofida/settings  — update schedule + years + stages config
// body: { job: "tax-pay-info"|"smarttax", hour?: number, minute?: number, years?: number[], stages?: string[] }
router.post("/laofida/settings", (req, res) => {
  const { job, hour, minute, years, stages } = req.body as {
    job: string;
    hour?: number;
    minute?: number;
    years?: number[];
    stages?: string[];
  };

  if (!job) {
    res.status(400).json({ error: "job is required" });
    return;
  }

  const opts: {
    hour?: number;
    minute?: number;
    years?: number[];
    stages?: string[];
  } = {};
  if (hour !== undefined && Number.isInteger(hour) && hour >= 0 && hour <= 23)
    opts.hour = hour;
  if (
    minute !== undefined &&
    Number.isInteger(minute) &&
    minute >= 0 &&
    minute <= 59
  )
    opts.minute = minute;
  if (Array.isArray(years) && years.length > 0)
    opts.years = years.map(Number).filter((y) => y >= 2020 && y <= 2030);
  if (Array.isArray(stages))
    opts.stages = stages.filter((s) => typeof s === "string" && s.trim());

  if (job === "tax-pay-info") {
    updateTaxPayInfoSettings(opts);
    const sched = getTaxPayInfoSchedule();
    res.json({
      job,
      ...sched,
      years: getTaxPayInfoYears(),
      stages: getTaxPayInfoStages(),
    });
  } else if (job === "smarttax") {
    updateSmartTaxSettings(opts);
    const sched = getSmartTaxSchedule();
    res.json({
      job,
      ...sched,
      years: getSmartTaxYears(),
      stages: getSmartTaxStages(),
    });
  } else {
    res
      .status(400)
      .json({ error: "Unknown job. Use 'tax-pay-info' or 'smarttax'" });
  }
});

// GET /api/laofida/auto-sync  — get current enabled state
router.get("/laofida/auto-sync", (_req, res) => {
  res.json({
    taxPayInfo: isTaxPayInfoAutoEnabled(),
    smartTax: isSmartTaxAutoEnabled(),
  });
});

// POST /api/laofida/auto-sync  — toggle enabled state
// body: { job: "tax-pay-info" | "smarttax", enabled: boolean }
router.post("/laofida/auto-sync", (req, res) => {
  const { job, enabled } = req.body as { job: string; enabled: boolean };
  if (job === "tax-pay-info") {
    setTaxPayInfoAutoEnabled(!!enabled);
  } else if (job === "smarttax") {
    setSmartTaxAutoEnabled(!!enabled);
  } else {
    res
      .status(400)
      .json({ error: "Unknown job. Use 'tax-pay-info' or 'smarttax'" });
    return;
  }
  console.log(`[LaoFIDA] auto-sync for ${job} set to ${enabled}`);
  res.json({ job, enabled: !!enabled });
});

// POST /api/laofida/sync/tax-pay-info  (manual trigger)
router.post("/laofida/sync/tax-pay-info", async (_req, res) => {
  if (isTaxPayInfoRunning()) {
    res.status(409).json({ error: "tax-pay-info sync is already running" });
    return;
  }
  const years = getTaxPayInfoYears();
  const stages = getTaxPayInfoStages();
  setTaxPayInfoRunning(true);
  res.json({
    message: "tax-pay-info sync started in background",
    years,
    stages,
  });

  syncTaxPayInfo("manual", years, stages)
    .catch((err: unknown) =>
      console.error("[LaoFIDA] manual tax-pay-info error:", err),
    )
    .finally(() => setTaxPayInfoRunning(false));
});

// POST /api/laofida/sync/smarttax  (manual trigger)
router.post("/laofida/sync/smarttax", async (_req, res) => {
  if (isSmartTaxRunning()) {
    res.status(409).json({ error: "smarttax sync is already running" });
    return;
  }
  const years = getSmartTaxYears();
  const stages = getSmartTaxStages();
  setSmartTaxRunning(true);
  res.json({ message: "smarttax sync started in background", years, stages });

  syncSmartTax("manual", years, stages)
    .catch((err) => console.error("[LaoFIDA] manual smarttax error:", err))
    .finally(() => setSmartTaxRunning(false));
});

// GET /api/laofida/filing-info?tin=&year=&limit=
router.get("/laofida/filing-info", async (req, res) => {
  const { tin, year, limit = "100" } = req.query as Record<string, string>;
  const conditions = [];
  if (tin) conditions.push(eq(laofidaFilingInfoTable.tin, tin));
  if (year) conditions.push(eq(laofidaFilingInfoTable.year, parseInt(year)));

  const rows = await db
    .select()
    .from(laofidaFilingInfoTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(laofidaFilingInfoTable.fetchedAt))
    .limit(Math.min(parseInt(limit), 500));

  res.json({ data: rows, total: rows.length });
});

// GET /api/laofida/smarttax?tin=&type=&limit=
router.get("/laofida/smarttax", async (req, res) => {
  const { tin, type, limit = "100" } = req.query as Record<string, string>;
  const conditions = [];
  if (tin) conditions.push(eq(laofidaSmartTaxTable.tin, tin));
  if (type) conditions.push(eq(laofidaSmartTaxTable.type, type));

  const rows = await db
    .select()
    .from(laofidaSmartTaxTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(laofidaSmartTaxTable.fetchedAt))
    .limit(Math.min(parseInt(limit), 500));

  res.json({ data: rows, total: rows.length });
});

// GET /api/laofida/company-info?tin=
router.get("/laofida/company-info", async (req, res) => {
  const { tin, limit = "100" } = req.query as Record<string, string>;
  const condition = tin ? eq(laofidaCompanyInfoTable.tin, tin) : undefined;

  const rows = await db
    .select()
    .from(laofidaCompanyInfoTable)
    .where(condition)
    .orderBy(desc(laofidaCompanyInfoTable.updatedAt))
    .limit(Math.min(parseInt(limit), 500));

  res.json({ data: rows, total: rows.length });
});

// GET /api/laofida/logs
router.get("/laofida/logs", async (req, res) => {
  const { limit = "50" } = req.query as Record<string, string>;
  const rows = await db
    .select()
    .from(laofidaSyncLogsTable)
    .orderBy(desc(laofidaSyncLogsTable.startedAt))
    .limit(Math.min(parseInt(limit), 200));

  res.json({ data: rows, total: rows.length });
});

// GET /api/laofida/dashboard-summary
router.get("/laofida/dashboard-summary", async (_req, res) => {
  try {
    const [
    companies,
    byStage,
    byProvince,
    filingOverall,
    byYear,
    byFilingType,
    monthly,
    topCompanies,
    smarttaxOverall,
    smarttaxByType,
    smarttaxByCuo,
    smarttaxTopTax,
    smarttaxMonthly,
    smarttaxByImportType,
    syncLogs,
  ] = await Promise.all([
    db.execute(
      sql`SELECT COUNT(*) as total, COUNT(DISTINCT province) as provinces FROM companies`,
    ),
    db.execute(
      sql`SELECT stage, COUNT(*) as cnt FROM companies WHERE stage IS NOT NULL AND stage != '' GROUP BY stage ORDER BY cnt DESC`,
    ),
    db.execute(
      sql`SELECT province, COUNT(*) as cnt FROM companies WHERE province IS NOT NULL GROUP BY province ORDER BY cnt DESC LIMIT 17`,
    ),
    db.execute(sql`
      SELECT
        COUNT(*) as total_records,
        COUNT(DISTINCT tin) as companies_with_data,
        COALESCE(SUM(pay_amt),0) as total_amount,
        MIN(payment_date) as earliest_date,
        MAX(payment_date) as latest_date
      FROM laofida_filing_info`),
    db.execute(sql`
      SELECT year,
        COUNT(*) as records,
        COUNT(DISTINCT tin) as companies,
        COALESCE(SUM(pay_amt),0) as total_amount
      FROM laofida_filing_info WHERE year IS NOT NULL
      GROUP BY year ORDER BY year`),
    db.execute(sql`
      SELECT filing_type,
        COUNT(*) as records,
        COALESCE(SUM(pay_amt),0) as total_amount
      FROM laofida_filing_info WHERE filing_type IS NOT NULL
      GROUP BY filing_type ORDER BY total_amount DESC LIMIT 8`),
    db.execute(sql`
      SELECT TO_CHAR(payment_date,'YYYY-MM') as month,
        COUNT(*) as records,
        COALESCE(SUM(pay_amt),0) as total_amount
      FROM laofida_filing_info
      WHERE payment_date >= '2024-01-01' AND payment_date IS NOT NULL
      GROUP BY 1 ORDER BY 1`),
    db.execute(sql`
      SELECT f.tin, c.name_lao,
        COALESCE(SUM(f.pay_amt),0) as total_paid,
        COUNT(*) as records
      FROM laofida_filing_info f
      LEFT JOIN companies c ON c.tin = f.tin
      GROUP BY f.tin, c.name_lao
      ORDER BY total_paid DESC LIMIT 10`),
    // SmartTax (customs) aggregates
    db.execute(sql`
      SELECT
        COUNT(*) as total_records,
        COUNT(DISTINCT tin) as companies_with_data,
        COALESCE(SUM(totaltax),0) as total_tax,
        COALESCE(SUM(vat),0) as total_vat,
        COALESCE(SUM(cd),0) as total_cd,
        COALESCE(SUM(exc),0) as total_exc
      FROM laofida_smarttax`),
    db.execute(sql`
      SELECT ide_typ_sad as type,
        COUNT(*) as records,
        COUNT(DISTINCT tin) as companies,
        COALESCE(SUM(totaltax),0) as total_tax
      FROM laofida_smarttax WHERE ide_typ_sad IS NOT NULL
      GROUP BY ide_typ_sad ORDER BY total_tax DESC`),
    db.execute(sql`
      SELECT ide_cuo_cod as cuo_cod, ide_cuo_nam as cuo_nam,
        COUNT(*) as records,
        COALESCE(SUM(totaltax),0) as total_tax
      FROM laofida_smarttax WHERE ide_cuo_cod IS NOT NULL
      GROUP BY ide_cuo_cod, ide_cuo_nam ORDER BY total_tax DESC LIMIT 10`),
    db.execute(sql`
      SELECT s.tin, c.name_lao,
        COUNT(*) as records,
        COALESCE(SUM(s.totaltax),0) as total_tax,
        COALESCE(SUM(s.vat),0) as total_vat
      FROM laofida_smarttax s
      LEFT JOIN companies c ON c.tin = s.tin
      GROUP BY s.tin, c.name_lao
      ORDER BY total_tax DESC LIMIT 10`),
    // SmartTax monthly trend
    db.execute(sql`
      SELECT TO_CHAR(ide_rcp_dat,'YYYY-MM') as month,
        COUNT(*) as records,
        COALESCE(SUM(totaltax),0) as total_tax,
        COALESCE(SUM(cd),0) as total_cd,
        COALESCE(SUM(vat),0) as total_vat,
        COALESCE(SUM(exc),0) as total_exc
      FROM laofida_smarttax
      WHERE ide_rcp_dat >= '2024-01-01' AND ide_rcp_dat IS NOT NULL
      GROUP BY 1 ORDER BY 1`),
    // SmartTax by import/export type
    db.execute(sql`
      SELECT type,
        COUNT(*) as records,
        COALESCE(SUM(totaltax),0) as total_tax,
        COALESCE(SUM(cd),0) as total_cd,
        COALESCE(SUM(vat),0) as total_vat,
        COALESCE(SUM(exc),0) as total_exc
      FROM laofida_smarttax WHERE type IS NOT NULL
      GROUP BY type ORDER BY total_tax DESC`),
    db.execute(sql`
      SELECT job_type, status, processed_tins, total_tins, success_count, error_count, started_at, finished_at
      FROM laofida_sync_logs ORDER BY started_at DESC LIMIT 6`),
  ]);

  res.json({
    companies: {
      total: Number((companies.rows[0] as any).total),
      provinces: Number((companies.rows[0] as any).provinces),
      byStage: byStage.rows.map((r: any) => ({
        stage: r.stage,
        count: Number(r.cnt),
      })),
      byProvince: byProvince.rows.map((r: any) => ({
        province: r.province,
        count: Number(r.cnt),
      })),
    },
    taxFiling: {
      totalRecords: Number((filingOverall.rows[0] as any).total_records),
      companiesWithData: Number(
        (filingOverall.rows[0] as any).companies_with_data,
      ),
      totalAmount: Number((filingOverall.rows[0] as any).total_amount),
      earliestDate: (filingOverall.rows[0] as any).earliest_date,
      latestDate: (filingOverall.rows[0] as any).latest_date,
      byYear: byYear.rows.map((r: any) => ({
        year: r.year,
        records: Number(r.records),
        companies: Number(r.companies),
        totalAmount: Number(r.total_amount),
      })),
      byFilingType: byFilingType.rows.map((r: any) => ({
        filingType: r.filing_type,
        records: Number(r.records),
        totalAmount: Number(r.total_amount),
      })),
      monthly: monthly.rows.map((r: any) => ({
        month: r.month,
        records: Number(r.records),
        totalAmount: Number(r.total_amount),
      })),
      topCompanies: topCompanies.rows.map((r: any) => ({
        tin: r.tin,
        nameLao: r.name_lao,
        totalPaid: Number(r.total_paid),
        records: Number(r.records),
      })),
    },
    customs: {
      totalRecords: Number((smarttaxOverall.rows[0] as any).total_records),
      companiesWithData: Number(
        (smarttaxOverall.rows[0] as any).companies_with_data,
      ),
      totalTax: Number((smarttaxOverall.rows[0] as any).total_tax),
      totalVat: Number((smarttaxOverall.rows[0] as any).total_vat),
      totalCd: Number((smarttaxOverall.rows[0] as any).total_cd),
      totalExc: Number((smarttaxOverall.rows[0] as any).total_exc),
      byType: smarttaxByType.rows.map((r: any) => ({
        type: r.type,
        records: Number(r.records),
        companies: Number(r.companies),
        totalTax: Number(r.total_tax),
      })),
      byCuo: smarttaxByCuo.rows.map((r: any) => ({
        cuoCod: r.cuo_cod,
        cuoNam: r.cuo_nam,
        records: Number(r.records),
        totalTax: Number(r.total_tax),
      })),
      topCompanies: smarttaxTopTax.rows.map((r: any) => ({
        tin: r.tin,
        nameLao: r.name_lao,
        records: Number(r.records),
        totalTax: Number(r.total_tax),
        totalVat: Number(r.total_vat),
      })),
      monthly: smarttaxMonthly.rows.map((r: any) => ({
        month: r.month,
        records: Number(r.records),
        totalTax: Number(r.total_tax),
        totalCd: Number(r.total_cd),
        totalVat: Number(r.total_vat),
        totalExc: Number(r.total_exc),
      })),
      byImportExportType: smarttaxByImportType.rows.map((r: any) => ({
        type: r.type,
        records: Number(r.records),
        totalTax: Number(r.total_tax),
        totalCd: Number(r.total_cd),
        totalVat: Number(r.total_vat),
        totalExc: Number(r.total_exc),
      })),
    },
    syncLogs: syncLogs.rows.map((r: any) => ({
      jobType: r.job_type,
      status: r.status,
      processedTins: r.processed_tins,
      totalTins: r.total_tins,
      successCount: r.success_count,
      errorCount: r.error_count,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
    })),
  });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/laofida/tax-detail/:tin — ລາຍລະອຽດພາສີທັງໝົດຂອງ TIN
router.get("/laofida/tax-detail/:tin", async (req, res) => {
  try {
    const { tin } = req.params;
    const yearParam = req.query.year ? Number(req.query.year) : undefined;

    const conditions = [eq(laofidaTaxDetailTable.tin, tin)];
    if (yearParam) conditions.push(eq(laofidaTaxDetailTable.year, yearParam));

    const rows = await db
      .select()
      .from(laofidaTaxDetailTable)
      .where(and(...conditions))
      .orderBy(desc(laofidaTaxDetailTable.createdAt));

    res.json({ success: true, data: rows });
  } catch (err: any) {
    console.error("[laofida] GET tax-detail error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/laofida/tax-detail/:tin/:barcd — ລາຍລະອຽດພາສີຕາມ barcode
router.get("/laofida/tax-detail/:tin/:barcd", async (req, res) => {
  try {
    const { tin, barcd } = req.params;
    const rows = await db
      .select()
      .from(laofidaTaxDetailTable)
      .where(
        and(
          eq(laofidaTaxDetailTable.tin, tin),
          eq(laofidaTaxDetailTable.barcd, barcd),
        ),
      )
      .orderBy(desc(laofidaTaxDetailTable.createdAt));

    res.json({ success: true, data: rows });
  } catch (err: any) {
    console.error("[laofida] GET tax-detail by barcd error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/laofida/tax-detail-summary/:tin — ສຸດ_ທ້າຍ ສະຫຼຸບລາຍລະອຽດ ຕາມ tin
router.get("/laofida/tax-detail-summary/:tin", async (req, res) => {
  try {
    const { tin } = req.params;
    const rows = await db
      .select({
        year: laofidaTaxDetailTable.year,
        taxTypeCode: laofidaTaxDetailTable.taxTypeCode,
        taxTypeName: laofidaTaxDetailTable.taxTypeName,
        totalTaxAmount: sql<string>`SUM(${laofidaTaxDetailTable.taxAmount}::numeric)`,
        totalPenalty: sql<string>`SUM(${laofidaTaxDetailTable.penaltyAmount}::numeric)`,
        totalInterest: sql<string>`SUM(${laofidaTaxDetailTable.interestAmount}::numeric)`,
        grandTotal: sql<string>`SUM(${laofidaTaxDetailTable.totalAmount}::numeric)`,
        recordCount: count(),
      })
      .from(laofidaTaxDetailTable)
      .where(eq(laofidaTaxDetailTable.tin, tin))
      .groupBy(
        laofidaTaxDetailTable.year,
        laofidaTaxDetailTable.taxTypeCode,
        laofidaTaxDetailTable.taxTypeName,
      )
      .orderBy(desc(laofidaTaxDetailTable.year));

    res.json({ success: true, data: rows });
  } catch (err: any) {
    console.error("[laofida] GET tax-detail-summary error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Page-table sync (customs_declarations + gov_revenue_*) — feeds the 6 pages
// ---------------------------------------------------------------------------

// GET /api/laofida/page-sync/status — row counts of the 6 page tables + state
router.get("/laofida/page-sync/status", async (_req, res) => {
  try {
    const r = await db.execute(sql`
      SELECT 'customs_declarations' AS t, count(*)::int AS n FROM customs_declarations
      UNION ALL SELECT 'gov_revenue_taxes', count(*)::int FROM gov_revenue_taxes
      UNION ALL SELECT 'gov_revenue_resources', count(*)::int FROM gov_revenue_resources
      UNION ALL SELECT 'gov_revenue_fees', count(*)::int FROM gov_revenue_fees
      UNION ALL SELECT 'gov_revenue_concession_fees', count(*)::int FROM gov_revenue_concession_fees
      UNION ALL SELECT 'gov_revenue_fines', count(*)::int FROM gov_revenue_fines
    `);
    const recentRuns = await db
      .select({
        id: laofidaSyncLogsTable.id,
        status: laofidaSyncLogsTable.status,
        successCount: laofidaSyncLogsTable.successCount,
        errorCount: laofidaSyncLogsTable.errorCount,
        triggeredBy: laofidaSyncLogsTable.triggeredBy,
        startedAt: laofidaSyncLogsTable.startedAt,
        finishedAt: laofidaSyncLogsTable.finishedAt,
        errorDetails: laofidaSyncLogsTable.errorDetails,
      })
      .from(laofidaSyncLogsTable)
      .where(eq(laofidaSyncLogsTable.jobType, "page-sync"))
      .orderBy(desc(laofidaSyncLogsTable.startedAt))
      .limit(8);

    res.json({
      running: isPageSyncRunning(),
      autoEnabled: isPageSyncAutoEnabled(),
      schedule: "23:57",
      ...getPageSyncLastRun(),
      counts: Object.fromEntries(
        (r.rows as any[]).map((x) => [x.t, Number(x.n)]),
      ),
      recentRuns,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/laofida/page-sync/health — live ping both LaoFIDA APIs (on-demand)
router.get("/laofida/page-sync/health", async (_req, res) => {
  try {
    const h = await checkGatewayHealth();
    res.json(h);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/laofida/page-sync/run — manual daily incremental (idempotent upsert)
router.post("/laofida/page-sync/run", (_req, res) => {
  if (isPageSyncRunning()) {
    res.status(409).json({ error: "page-sync already running" });
    return;
  }
  triggerPageSyncNow();
  res.json({ message: "page-table sync started in background" });
});

// POST /api/laofida/page-sync/backfill  body { fromDate, toDate } (YYYY-MM-DD)
// Re-pulls customs for an explicit date range — recovers days a scheduled run
// missed. Idempotent upsert, never truncates.
router.post("/laofida/page-sync/backfill", (req, res) => {
  const { fromDate, toDate } = req.body as {
    fromDate?: string;
    toDate?: string;
  };
  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  if (
    !fromDate ||
    !toDate ||
    !isoDate.test(fromDate) ||
    !isoDate.test(toDate)
  ) {
    res
      .status(400)
      .json({ error: "fromDate and toDate are required (YYYY-MM-DD)" });
    return;
  }
  const from = new Date(`${fromDate}T00:00:00Z`);
  const to = new Date(`${toDate}T00:00:00Z`);
  if (isNaN(from.getTime()) || isNaN(to.getTime()) || from > to) {
    res.status(400).json({ error: "invalid date range (fromDate must be <= toDate)" });
    return;
  }
  const MAX_DAYS = 92;
  const spanDays = Math.floor((to.getTime() - from.getTime()) / 86400000) + 1;
  if (spanDays > MAX_DAYS) {
    res
      .status(400)
      .json({ error: `range too large (max ${MAX_DAYS} days); use the CLI backfill script for longer spans` });
    return;
  }
  if (isPageSyncRunning()) {
    res.status(409).json({ error: "a sync is already running" });
    return;
  }
  triggerCustomsBackfill(fromDate, toDate);
  res.json({
    message: `customs backfill ${fromDate}..${toDate} started in background`,
    days: spanDays,
  });
});

// POST /api/laofida/page-sync/auto  body { enabled: boolean }
router.post("/laofida/page-sync/auto", (req, res) => {
  const { enabled } = req.body as { enabled: boolean };
  setPageSyncAutoEnabled(!!enabled);
  res.json({ autoEnabled: !!enabled });
});

export default router;
