import { pool } from "../db";
import { logger } from "./logger";

/**
 * Workflow v2 feature flags (Phase 0 / Task 0.3).
 *
 * Separate read / write / action flags per module so a flow can be opened for
 * read while writes stay closed. Config lives in `system_config` under key
 * `workflow_feature_flags`; each rule carries EXPLICIT company/project allowlists
 * (no random or global-only canary). Precedence:
 *   1. an environment kill switch disables a flag (or all) regardless of DB;
 *   2. otherwise the DB rule + allowlist decides.
 * Everything is OFF by default (no row → all disabled) — the Phase 0 state.
 *
 * NOTE: provider callbacks / reconciliation for already-issued sessions must NOT
 * gate on the *write* flag — they keep settling until done. Those call sites skip
 * the flag check by design; this evaluator is for user-initiated read/write/action.
 */

export const WORKFLOW_FLAGS = {
  ANNUAL_PLAN_V2_READ: "annual_plan_v2_read_enabled",
  ANNUAL_PLAN_V2_WRITE: "annual_plan_v2_write_enabled",
  ANNUAL_PLAN_PAYMENT_SESSION: "annual_plan_payment_session_enabled",
  QUALITY_INSPECTION_V2_READ: "quality_inspection_v2_read_enabled",
  QUALITY_INSPECTION_V2_WRITE: "quality_inspection_v2_write_enabled",
  QUALITY_INSPECTION_OFFLINE: "quality_inspection_offline_enabled",
  MOVEMENT_CASE_V2_READ: "movement_case_v2_read_enabled",
  MOVEMENT_CASE_V2_WRITE: "movement_case_v2_write_enabled",
  MOVEMENT_PHYSICAL: "movement_physical_enabled",
  MOVEMENT_GPS: "movement_gps_enabled",
  // Flow 04 — Conditional Transport Authorization
  TRANSPORT_SCENARIO_V2_READ: "transport_scenario_v2_read_enabled",
  TRANSPORT_SCENARIO_V2_WRITE: "transport_scenario_v2_write_enabled",
  // Flow 05 — Three-dimension Monitoring
  MONITORING_V2_READ: "monitoring_v2_read_enabled",
  MONITORING_ALERT_ACTIONS: "monitoring_alert_actions_enabled",
  // Flow 06 — Export Checkpoint Verification. Dossier/read, checklist writes and
  // the final online exit can canary/rollback independently.
  CHECKPOINT_CLEARANCE_V2_READ: "checkpoint_clearance_v2_read_enabled",
  CHECKPOINT_INSPECTION_V2_WRITE: "checkpoint_inspection_v2_write_enabled",
  CHECKPOINT_EXPORT_EXIT_ACTION: "checkpoint_export_exit_action_enabled",
} as const;

export type WorkflowFlagKey = (typeof WORKFLOW_FLAGS)[keyof typeof WORKFLOW_FLAGS];

const SYSTEM_CONFIG_KEY = "workflow_feature_flags";
const TRUE_TOKENS = new Set(["1", "true", "yes", "on"]);

export interface FlagRule {
  enabled?: boolean;
  companyAllowlist?: number[];
  projectAllowlist?: number[];
  allowedActions?: string[];
}
export type WorkflowFlagConfig = Record<string, FlagRule>;

export interface FlagContext {
  companyId?: number | null;
  projectId?: number | null;
}

export interface FlagDecision {
  enabled: boolean;
  source: "env_kill" | "db" | "default";
  allowedActions: string[];
}

/** Pure: is this flag killed by env? A global kill disables everything. */
export function isKilledByEnv(
  flagKey: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const truthy = (v: unknown) => TRUE_TOKENS.has(String(v ?? "").toLowerCase());
  if (truthy(env.WORKFLOW_V2_KILL_SWITCH)) return true;
  return truthy(env[`WORKFLOW_KILL_${flagKey.toUpperCase()}`]);
}

/** Pure: evaluate a single rule against a context + kill state. */
export function evaluateFlagRule(
  rule: FlagRule | undefined,
  ctx: FlagContext,
  killed: boolean,
): FlagDecision {
  if (killed) return { enabled: false, source: "env_kill", allowedActions: [] };
  if (!rule) return { enabled: false, source: "default", allowedActions: [] };
  if (rule.enabled !== true) {
    return { enabled: false, source: "db", allowedActions: [] };
  }
  if (rule.companyAllowlist && rule.companyAllowlist.length > 0) {
    if (ctx.companyId == null || !rule.companyAllowlist.includes(ctx.companyId)) {
      return { enabled: false, source: "db", allowedActions: [] };
    }
  }
  if (rule.projectAllowlist && rule.projectAllowlist.length > 0) {
    if (ctx.projectId == null || !rule.projectAllowlist.includes(ctx.projectId)) {
      return { enabled: false, source: "db", allowedActions: [] };
    }
  }
  return { enabled: true, source: "db", allowedActions: rule.allowedActions ?? [] };
}

let cache: { config: WorkflowFlagConfig; expires: number } | null = null;
const TTL_MS = 30_000;

/** Load (cached) the flag config from system_config; default {} (all off). */
export async function getFlagConfig(): Promise<WorkflowFlagConfig> {
  const now = Date.now();
  if (cache && cache.expires > now) return cache.config;
  let config: WorkflowFlagConfig = {};
  try {
    const res = await pool.query(
      `SELECT data FROM system_config WHERE key = $1 LIMIT 1`,
      [SYSTEM_CONFIG_KEY],
    );
    const data = res.rows[0]?.data;
    if (data && typeof data === "object" && !Array.isArray(data)) {
      config = data as WorkflowFlagConfig;
    }
  } catch (err) {
    logger.warn({ err }, "[workflow-flags] config load failed (default all-off)");
    config = {};
  }
  cache = { config, expires: now + TTL_MS };
  return config;
}

export function clearFlagCache(): void {
  cache = null;
}

/** Evaluate a flag for a context (env kill + DB rule + allowlist). */
export async function evaluateFlag(
  flagKey: string,
  ctx: FlagContext = {},
): Promise<FlagDecision> {
  const killed = isKilledByEnv(flagKey);
  const config = await getFlagConfig();
  return evaluateFlagRule(config[flagKey], ctx, killed);
}

export async function isFlagEnabled(
  flagKey: string,
  ctx: FlagContext = {},
): Promise<boolean> {
  return (await evaluateFlag(flagKey, ctx)).enabled;
}

/** Replace the whole flag config (ops) + bust the cache. */
export async function setFlagConfig(config: WorkflowFlagConfig): Promise<void> {
  await pool.query(
    `INSERT INTO system_config (key, data, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET data = $2::jsonb, updated_at = now()`,
    [SYSTEM_CONFIG_KEY, JSON.stringify(config ?? {})],
  );
  clearFlagCache();
}
