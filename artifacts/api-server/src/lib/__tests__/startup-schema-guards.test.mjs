import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const libDir = dirname(__dirname);

const workflowSchema = readFileSync(
  join(libDir, "workflow-schema.ts"),
  "utf8",
);
const laofidaScheduler = readFileSync(
  join(libDir, "laofida-scheduler.ts"),
  "utf8",
);
const flow03Schema = readFileSync(
  join(libDir, "flow03-schema.ts"),
  "utf8",
);
const qualityInspectionSchema = readFileSync(
  join(libDir, "quality-inspection-schema.ts"),
  "utf8",
);
const cache = readFileSync(join(libDir, "cache.ts"), "utf8");

assert.match(
  workflowSchema,
  /to_regclass\('public\.mineral_ledger_transactions'\)/,
  "workflow schema should skip mineral ledger self-heal/index SQL when the optional ledger table is absent",
);

assert.match(
  workflowSchema,
  /to_regclass\('public\.tax_declarations'\)/,
  "workflow schema should skip tax declaration self-heal/index SQL when the optional tax table is absent",
);

assert.match(
  workflowSchema,
  /column_name = 'status'[\s\S]*column_name = 'plate'[\s\S]*column_name = 'company_id'/,
  "legacy MNF cleanup should check transport_manifests columns before referencing status/plate/company_id",
);

assert.match(
  laofidaScheduler,
  /async function ensureLaofidaSchedulerConfigSchema\(\)[\s\S]*CREATE TABLE IF NOT EXISTS "laofida_scheduler_config"/,
  "LaoFIDA scheduler should self-heal its config table before loading persisted settings",
);

assert.match(
  laofidaScheduler,
  /await ensureLaofidaSchedulerConfigSchema\(\);[\s\S]*db\.select\(\)\.from\(laofidaSchedulerConfigTable\)/,
  "LaoFIDA scheduler should ensure config schema before selecting from laofida_scheduler_config",
);

assert.match(
  flow03Schema,
  /to_regclass\('public\.gps_points'\)/,
  "Flow03 schema should skip gps_points ALTER/index SQL when the optional GPS points table is absent",
);

assert.match(
  flow03Schema,
  /to_regclass\('public\.gps_devices'\)/,
  "Flow03 schema should skip gps_devices ALTER SQL when the optional GPS device table is absent",
);

assert.match(
  qualityInspectionSchema,
  /to_regclass\('public\.tasks'\)/,
  "quality inspection schema should skip tasks linkage SQL when the optional tasks table is absent",
);

assert.match(
  cache,
  /const hasExplicitCacheEnabled = process\.env\.CACHE_ENABLED !== undefined/,
  "cache should distinguish explicit CACHE_ENABLED from the default dev environment",
);

assert.match(
  cache,
  /const enabled = hasExplicitCacheEnabled[\s\S]*: hasRedisUrl/,
  "cache should only auto-enable Redis when REDIS_URL is configured",
);

console.log("Startup schema guard source checks passed");
