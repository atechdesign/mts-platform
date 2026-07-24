import cron from "node-cron";
import type { ScheduledTask } from "node-cron";
import { db, hasDatabase, pool } from "../db";
import { eq } from "drizzle-orm";
import {
  laofidaSchedulerConfigTable,
  laofidaSyncLogsTable,
} from "../db/schema";
import { syncSmartTax, syncTaxPayInfo } from "./laofida-sync.js";
import { runDailyPageSync, syncCustoms } from "./laofida-page-sync.js";
import { cache } from "./cache";
import { CACHE_TAGS } from "./cache-tags";
import { logger } from "./logger";

let taxPayInfoRunning = false;
let smartTaxRunning = false;
let taxPayInfoAutoEnabled = true;
let smartTaxAutoEnabled = true;

// Configurable schedule time
let taxPayInfoHour = 2;
let taxPayInfoMinute = 0;
let smartTaxHour = 3;
let smartTaxMinute = 0;

// Configurable sync years
let taxPayInfoYears: number[] = [2024, 2025, 2026];
let smartTaxYears: number[] = [2024, 2025, 2026];

// Stage filter: empty = all stages, otherwise sync only matching stages
let taxPayInfoStages: string[] = [];
let smartTaxStages: string[] = [];

// Active cron task handles so we can restart them
let taxPayInfoTask: ScheduledTask | null = null;
let smartTaxTask: ScheduledTask | null = null;

// ---------------------------------------------------------------------------
// Persistence layer
// ---------------------------------------------------------------------------
// Settings are mirrored into the `laofida_scheduler_config` table so they
// survive API restarts. Reads happen once at startup; writes happen
// fire-and-forget after every settings mutation. If the DB is unavailable
// we fall back to in-memory defaults so the scheduler still runs.

type JobType = "tax-pay-info" | "smarttax";

async function ensureLaofidaSchedulerConfigSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "laofida_scheduler_config" (
      "job_type" text PRIMARY KEY NOT NULL,
      "auto_enabled" boolean NOT NULL DEFAULT true,
      "schedule_hour" integer NOT NULL DEFAULT 2,
      "schedule_minute" integer NOT NULL DEFAULT 0,
      "years" jsonb NOT NULL DEFAULT '[2024,2025,2026]'::jsonb,
      "stages" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "updated_at" timestamp NOT NULL DEFAULT now()
    );

    INSERT INTO "laofida_scheduler_config" ("job_type", "schedule_hour", "schedule_minute")
    VALUES
      ('tax-pay-info', 2, 0),
      ('smarttax', 3, 0)
    ON CONFLICT ("job_type") DO NOTHING;
  `);
}

async function loadConfigFromDb(): Promise<void> {
  if (!hasDatabase) {
    logger.info(
      "[LaoFIDA Scheduler] No DATABASE_URL — using in-memory defaults",
    );
    return;
  }
  try {
    await ensureLaofidaSchedulerConfigSchema();
    const rows = await db.select().from(laofidaSchedulerConfigTable);
    for (const row of rows) {
      if (row.jobType === "tax-pay-info") {
        taxPayInfoAutoEnabled = row.autoEnabled;
        taxPayInfoHour = row.scheduleHour;
        taxPayInfoMinute = row.scheduleMinute;
        if (Array.isArray(row.years) && row.years.length > 0) {
          taxPayInfoYears = row.years as number[];
        }
        if (Array.isArray(row.stages)) {
          taxPayInfoStages = row.stages as string[];
        }
      } else if (row.jobType === "smarttax") {
        smartTaxAutoEnabled = row.autoEnabled;
        smartTaxHour = row.scheduleHour;
        smartTaxMinute = row.scheduleMinute;
        if (Array.isArray(row.years) && row.years.length > 0) {
          smartTaxYears = row.years as number[];
        }
        if (Array.isArray(row.stages)) {
          smartTaxStages = row.stages as string[];
        }
      }
    }
    logger.info(
      `[LaoFIDA Scheduler] Loaded config from DB (${rows.length} row${rows.length === 1 ? "" : "s"})`,
    );
  } catch (err) {
    logger.error(
      { err },
      "[LaoFIDA Scheduler] Failed to load config from DB, using defaults",
    );
  }
}

function persistJobConfig(job: JobType): void {
  if (!hasDatabase) return;
  const values =
    job === "tax-pay-info"
      ? {
          jobType: "tax-pay-info",
          autoEnabled: taxPayInfoAutoEnabled,
          scheduleHour: taxPayInfoHour,
          scheduleMinute: taxPayInfoMinute,
          years: taxPayInfoYears,
          stages: taxPayInfoStages,
          updatedAt: new Date(),
        }
      : {
          jobType: "smarttax",
          autoEnabled: smartTaxAutoEnabled,
          scheduleHour: smartTaxHour,
          scheduleMinute: smartTaxMinute,
          years: smartTaxYears,
          stages: smartTaxStages,
          updatedAt: new Date(),
        };

  // Fire-and-forget; we don't want a transient DB hiccup to fail the API
  // request that triggered the change. The in-memory state is still correct
  // either way, and the next successful write will catch it back up.
  db.insert(laofidaSchedulerConfigTable)
    .values(values)
    .onConflictDoUpdate({
      target: laofidaSchedulerConfigTable.jobType,
      set: {
        autoEnabled: values.autoEnabled,
        scheduleHour: values.scheduleHour,
        scheduleMinute: values.scheduleMinute,
        years: values.years,
        stages: values.stages,
        updatedAt: values.updatedAt,
      },
    })
    .catch((err) => {
      logger.error(
        { err, job },
        `[LaoFIDA Scheduler] Failed to persist ${job} config`,
      );
    });
}

// ---------------------------------------------------------------------------
// Cron scheduling
// ---------------------------------------------------------------------------

function scheduleTaxPayInfo() {
  if (taxPayInfoTask) taxPayInfoTask.stop();
  const expr = `${taxPayInfoMinute} ${taxPayInfoHour} * * *`;
  taxPayInfoTask = cron.schedule(expr, async () => {
    if (!taxPayInfoAutoEnabled) {
      return;
    }
    if (taxPayInfoRunning) {
      return;
    }
    taxPayInfoRunning = true;
    logger.info(
      `[LaoFIDA Scheduler] Starting scheduled tax-pay-info sync (years: ${taxPayInfoYears}, stages: ${taxPayInfoStages.length ? taxPayInfoStages.join(",") : "all"})`,
    );
    try {
      await syncTaxPayInfo("scheduler", taxPayInfoYears, taxPayInfoStages);
      await cache.invalidate(CACHE_TAGS.LAOFIDA);
    } catch (err) {
      logger.error({ err }, "[LaoFIDA Scheduler] tax-pay-info error");
    } finally {
      taxPayInfoRunning = false;
    }
  });
  logger.info(
    `[LaoFIDA Scheduler] tax-pay-info scheduled @ ${String(taxPayInfoHour).padStart(2, "0")}:${String(taxPayInfoMinute).padStart(2, "0")}`,
  );
}

function scheduleSmartTax() {
  if (smartTaxTask) smartTaxTask.stop();
  const expr = `${smartTaxMinute} ${smartTaxHour} * * *`;
  smartTaxTask = cron.schedule(expr, async () => {
    if (!smartTaxAutoEnabled) {
      return;
    }
    if (smartTaxRunning) {
      return;
    }
    smartTaxRunning = true;
    logger.info(
      `[LaoFIDA Scheduler] Starting scheduled smarttax sync (years: ${smartTaxYears}, stages: ${smartTaxStages.length ? smartTaxStages.join(",") : "all"})`,
    );
    try {
      await syncSmartTax("scheduler", smartTaxYears, smartTaxStages);
      await cache.invalidate(CACHE_TAGS.LAOFIDA);
    } catch (err) {
      logger.error({ err }, "[LaoFIDA Scheduler] smarttax error");
    } finally {
      smartTaxRunning = false;
    }
  });
  logger.info(
    `[LaoFIDA Scheduler] smarttax scheduled @ ${String(smartTaxHour).padStart(2, "0")}:${String(smartTaxMinute).padStart(2, "0")}`,
  );
}

// ---------------------------------------------------------------------------
// Page-table sync (customs_declarations + gov_revenue_*) — daily @ 23:57.
// Incremental upsert: today's customs + current-year revenue. Idempotent, so
// re-runs never duplicate. The one-time 3-year backfill is a separate script.
// ---------------------------------------------------------------------------
let pageSyncRunning = false;
// 3-year backfill done + verified 2026-06-12 → daily incremental enabled.
// Daily @ 23:57: today's customs (blank-tin) + current-year revenue, idempotent upsert.
let pageSyncAutoEnabled = true;
let pageSyncTask: ScheduledTask | null = null;
let pageSyncLastRunAt: string | null = null;
let pageSyncLastResult: {
  customs?: unknown;
  revenue?: Record<string, number>;
  error?: string;
  triggeredBy?: string;
} | null = null;

// Pre-populate the page-table list caches (the slow cold-load queries) right
// after a sync invalidation, so users never pay the first-load cost. Hits the
// endpoints internally with the same default query the pages send on load.
async function warmPageCaches() {
  const port = process.env["PORT"] || "5001";
  const base = `http://127.0.0.1:${port}/api`;
  const types = ["taxes", "resources", "fees", "concession-fees", "fines"];
  const urls = [
    // pages now fetch the aggregate summary + a 500-row table slice
    ...types.map((t) => `${base}/gov-revenue/${t}/summary`),
    ...types.map((t) => `${base}/gov-revenue/${t}?limit=500`),
    `${base}/customs?limit=10000`,
  ];
  for (const u of urls) {
    try {
      await fetch(u, { signal: AbortSignal.timeout(60000) });
    } catch (e) {
      logger.warn({ e }, "[LaoFIDA Scheduler] cache warm failed");
    }
  }
  logger.info("[LaoFIDA Scheduler] page caches warmed");
}

async function runPageSyncJob(triggeredBy: string) {
  if (pageSyncRunning) return;
  pageSyncRunning = true;
  let logId: number | null = null;
  if (hasDatabase) {
    try {
      const [row] = await db
        .insert(laofidaSyncLogsTable)
        .values({
          jobType: "page-sync",
          status: "running",
          totalTins: 0,
          processedTins: 0,
          successCount: 0,
          errorCount: 0,
          triggeredBy,
        })
        .returning({ id: laofidaSyncLogsTable.id });
      logId = row?.id ?? null;
    } catch (e) {
      logger.error({ e }, "[LaoFIDA Scheduler] failed to open page-sync log");
    }
  }
  logger.info(`[LaoFIDA Scheduler] Starting page-table sync (${triggeredBy})`);
  try {
    const r = await runDailyPageSync();
    const revenue = Object.fromEntries(
      Object.entries(r.revenue.perBucket).map(([k, v]) => [k, v.rows]),
    );
    const written =
      (r.customs.rowsWritten ?? 0) +
      Object.values(revenue).reduce((a, b) => a + (b as number), 0);
    const errors = (r.customs.errors ?? 0) + (r.revenue.errors ?? 0);
    pageSyncLastResult = { customs: r.customs, revenue, triggeredBy };
    logger.info(
      { customs: r.customs, revenue },
      "[LaoFIDA Scheduler] page-table sync done",
    );
    if (logId != null) {
      await db
        .update(laofidaSyncLogsTable)
        .set({
          status: errors > 0 ? "completed_with_errors" : "completed",
          successCount: written,
          errorCount: errors,
          finishedAt: new Date(),
        })
        .where(eq(laofidaSyncLogsTable.id, logId))
        .catch(() => {});
    }
    await cache.invalidate([
      CACHE_TAGS.LAOFIDA,
      CACHE_TAGS.GOV_REVENUE,
      CACHE_TAGS.CUSTOMS,
    ]);
    await warmPageCaches();
  } catch (err: any) {
    pageSyncLastResult = { error: String(err?.message || err), triggeredBy };
    logger.error({ err }, "[LaoFIDA Scheduler] page-table sync error");
    if (logId != null) {
      await db
        .update(laofidaSyncLogsTable)
        .set({
          status: "failed",
          errorDetails: String(err?.message || err).slice(0, 500),
          finishedAt: new Date(),
        })
        .where(eq(laofidaSyncLogsTable.id, logId))
        .catch(() => {});
    }
  } finally {
    pageSyncLastRunAt = new Date().toISOString();
    pageSyncRunning = false;
  }
}

function schedulePageSync() {
  if (pageSyncTask) pageSyncTask.stop();
  pageSyncTask = cron.schedule("57 23 * * *", async () => {
    if (!pageSyncAutoEnabled) return;
    await runPageSyncJob("scheduler");
  });
  logger.info("[LaoFIDA Scheduler] page-table sync scheduled @ 23:57");
}

export function isPageSyncRunning() {
  return pageSyncRunning;
}
export function isPageSyncAutoEnabled() {
  return pageSyncAutoEnabled;
}
export function setPageSyncAutoEnabled(v: boolean) {
  pageSyncAutoEnabled = v;
}
export function triggerPageSyncNow() {
  // fire-and-forget manual run
  void runPageSyncJob("manual");
}
export function getPageSyncLastRun() {
  return { lastRunAt: pageSyncLastRunAt, lastResult: pageSyncLastResult };
}

// ---------------------------------------------------------------------------
// Manual backfill of a customs date range (recovers days a scheduled run
// missed). Uses the same blank-tin-per-day path as the daily sync, so it is
// idempotent (ON CONFLICT) and NEVER truncates — safe to layer over existing
// data. Shares the pageSyncRunning guard + sync-log + cache invalidation so it
// shows up in the same "recent runs" history (triggeredBy="backfill").
// ---------------------------------------------------------------------------
async function runCustomsBackfillJob(fromDate: string, toDate: string) {
  if (pageSyncRunning) return;
  pageSyncRunning = true;
  const triggeredBy = `backfill ${fromDate}..${toDate}`;
  let logId: number | null = null;
  if (hasDatabase) {
    try {
      const [row] = await db
        .insert(laofidaSyncLogsTable)
        .values({
          jobType: "page-sync",
          status: "running",
          totalTins: 0,
          processedTins: 0,
          successCount: 0,
          errorCount: 0,
          triggeredBy,
        })
        .returning({ id: laofidaSyncLogsTable.id });
      logId = row?.id ?? null;
    } catch (e) {
      logger.error({ e }, "[LaoFIDA Scheduler] failed to open backfill log");
    }
  }
  logger.info(
    `[LaoFIDA Scheduler] Starting customs backfill ${fromDate}..${toDate}`,
  );
  try {
    const customs = await syncCustoms({ fromDate, toDate });
    const written = customs.rowsWritten ?? 0;
    const errors = customs.errors ?? 0;
    pageSyncLastResult = { customs, revenue: {}, triggeredBy };
    logger.info(
      { customs },
      "[LaoFIDA Scheduler] customs backfill done",
    );
    if (logId != null) {
      await db
        .update(laofidaSyncLogsTable)
        .set({
          status: errors > 0 ? "completed_with_errors" : "completed",
          successCount: written,
          errorCount: errors,
          finishedAt: new Date(),
        })
        .where(eq(laofidaSyncLogsTable.id, logId))
        .catch(() => {});
    }
    await cache.invalidate([CACHE_TAGS.LAOFIDA, CACHE_TAGS.CUSTOMS]);
    await warmPageCaches();
  } catch (err: any) {
    pageSyncLastResult = { error: String(err?.message || err), triggeredBy };
    logger.error({ err }, "[LaoFIDA Scheduler] customs backfill error");
    if (logId != null) {
      await db
        .update(laofidaSyncLogsTable)
        .set({
          status: "failed",
          errorDetails: String(err?.message || err).slice(0, 500),
          finishedAt: new Date(),
        })
        .where(eq(laofidaSyncLogsTable.id, logId))
        .catch(() => {});
    }
  } finally {
    pageSyncLastRunAt = new Date().toISOString();
    pageSyncRunning = false;
  }
}

/** Fire-and-forget manual customs backfill for an explicit YYYY-MM-DD range. */
export function triggerCustomsBackfill(fromDate: string, toDate: string) {
  void runCustomsBackfillJob(fromDate, toDate);
}

export async function startLaofidaScheduler(): Promise<void> {
  // Load persisted config first so the cron expressions are scheduled with
  // the user's saved times, not the in-memory defaults.
  await loadConfigFromDb();
  scheduleTaxPayInfo();
  scheduleSmartTax();
  schedulePageSync();
  logger.info(
    `[LaoFIDA Scheduler] Started: tax-pay-info @ ${String(taxPayInfoHour).padStart(2, "0")}:${String(taxPayInfoMinute).padStart(2, "0")} (auto=${taxPayInfoAutoEnabled}), smarttax @ ${String(smartTaxHour).padStart(2, "0")}:${String(smartTaxMinute).padStart(2, "0")} (auto=${smartTaxAutoEnabled})`,
  );
}

// Reload config from DB without restarting cron (used after external writes,
// e.g. a different API instance updated the row). Currently unused but exposed
// for future multi-instance deployments.
export async function reloadLaofidaConfig(): Promise<void> {
  await loadConfigFromDb();
  scheduleTaxPayInfo();
  scheduleSmartTax();
}

export function isTaxPayInfoRunning() {
  return taxPayInfoRunning;
}
export function isSmartTaxRunning() {
  return smartTaxRunning;
}
export function setTaxPayInfoRunning(v: boolean) {
  taxPayInfoRunning = v;
}
export function setSmartTaxRunning(v: boolean) {
  smartTaxRunning = v;
}

export function isTaxPayInfoAutoEnabled() {
  return taxPayInfoAutoEnabled;
}
export function isSmartTaxAutoEnabled() {
  return smartTaxAutoEnabled;
}
export function setTaxPayInfoAutoEnabled(v: boolean) {
  taxPayInfoAutoEnabled = v;
  persistJobConfig("tax-pay-info");
}
export function setSmartTaxAutoEnabled(v: boolean) {
  smartTaxAutoEnabled = v;
  persistJobConfig("smarttax");
}

export function getTaxPayInfoYears() {
  return [...taxPayInfoYears];
}
export function getSmartTaxYears() {
  return [...smartTaxYears];
}
export function getTaxPayInfoSchedule() {
  return { hour: taxPayInfoHour, minute: taxPayInfoMinute };
}
export function getSmartTaxSchedule() {
  return { hour: smartTaxHour, minute: smartTaxMinute };
}
export function getTaxPayInfoStages() {
  return [...taxPayInfoStages];
}
export function getSmartTaxStages() {
  return [...smartTaxStages];
}

export function updateTaxPayInfoSettings(opts: {
  hour?: number;
  minute?: number;
  years?: number[];
  stages?: string[];
}) {
  if (opts.hour !== undefined) taxPayInfoHour = opts.hour;
  if (opts.minute !== undefined) taxPayInfoMinute = opts.minute;
  if (opts.years !== undefined && opts.years.length > 0)
    taxPayInfoYears = opts.years;
  if (opts.stages !== undefined) taxPayInfoStages = opts.stages; // allow empty to mean "all"
  scheduleTaxPayInfo();
  persistJobConfig("tax-pay-info");
}

export function updateSmartTaxSettings(opts: {
  hour?: number;
  minute?: number;
  years?: number[];
  stages?: string[];
}) {
  if (opts.hour !== undefined) smartTaxHour = opts.hour;
  if (opts.minute !== undefined) smartTaxMinute = opts.minute;
  if (opts.years !== undefined && opts.years.length > 0)
    smartTaxYears = opts.years;
  if (opts.stages !== undefined) smartTaxStages = opts.stages; // allow empty to mean "all"
  scheduleSmartTax();
  persistJobConfig("smarttax");
}
