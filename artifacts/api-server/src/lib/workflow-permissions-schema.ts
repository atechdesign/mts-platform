import { pool, hasDatabase } from "../db";
import { logger } from "./logger";

/**
 * Self-heal for the additive Workflow v2 permission-key column (Task 0.3).
 *
 * Adds `role_permissions.permission_keys` (jsonb array of granted keys) and
 * `system_users.permission_keys` (per-user override) alongside the existing
 * `menu_access` / `module_access` — the granular action layer never replaces
 * the sidebar RBAC. Same idempotent-SQL self-heal idiom as the other ensure*().
 */
let ready: Promise<void> | null = null;

export function ensureWorkflowPermissionsSchema(): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    if (!hasDatabase) return;

    const run = async (label: string, sql: string) => {
      try {
        await pool.query(sql);
      } catch (err) {
        logger.warn({ err }, `[workflow-permissions-schema] ${label} failed (soft)`);
      }
    };

    await run(
      "role_permissions.permission_keys",
      `ALTER TABLE role_permissions
         ADD COLUMN IF NOT EXISTS permission_keys jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
    await run(
      "system_users.permission_keys",
      `ALTER TABLE system_users
         ADD COLUMN IF NOT EXISTS permission_keys jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );

    logger.info(
      "[workflow-permissions-schema] role_permissions/system_users permission_keys ensured",
    );
  })().catch((err) => {
    ready = null;
    logger.warn(
      { err },
      "[workflow-permissions-schema] ensureWorkflowPermissionsSchema failed (soft)",
    );
  });
  return ready;
}
