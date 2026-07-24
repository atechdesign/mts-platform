import cron from "node-cron";
import { lt } from "drizzle-orm";
import { db } from "../db";
import { revokedRefreshTokensTable } from "../db/schema/admin";
import { logger } from "./logger";

let task: ReturnType<typeof cron.schedule> | null = null;

// Daily purge of `revoked_refresh_tokens` rows whose JWT exp has already
// passed — those tokens can no longer pass `verifyToken` anyway, so the
// revocation entry is dead weight after that point.
export function startAuthCleanupScheduler(): void {
  if (task) task.stop();
  // Run at 03:00 UTC (~10:00 LAO) — off-peak window matching the existing
  // notification-scheduler precedent.
  task = cron.schedule("0 3 * * *", async () => {
    try {
      const deleted = await db
        .delete(revokedRefreshTokensTable)
        .where(lt(revokedRefreshTokensTable.expiresAt, new Date()))
        .returning({ jti: revokedRefreshTokensTable.jti });
      logger.info(
        `[Auth Cleanup] Purged ${deleted.length} expired revoked-refresh-token rows`,
      );
    } catch (err) {
      logger.error({ err }, "[Auth Cleanup] Failed to purge expired entries");
    }
  });
  logger.info("[Auth Cleanup] Started — daily purge at 03:00 UTC");
}

export function stopAuthCleanupScheduler(): void {
  if (task) {
    task.stop();
    task = null;
  }
}
