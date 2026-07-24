import cron from "node-cron";
import { runDueDateCheck } from "../routes/notifications.js";
import { cache } from "./cache";
import { CACHE_TAGS } from "./cache-tags";
import { logger } from "./logger";

let task: ReturnType<typeof cron.schedule> | null = null;

export function startNotificationScheduler() {
  if (task) task.stop();
  // Run every day at 08:00 Lao time (UTC+7 = 01:00 UTC)
  task = cron.schedule("0 1 * * *", () => {
    logger.info("[Notification Scheduler] Running daily due-date check...");
    runDueDateCheck()
      .then(async (result) => {
        await cache.invalidate(CACHE_TAGS.NOTIFICATIONS);
        logger.info(
          `[Notification Scheduler] Check complete — ${result.checked} pending notices, ${result.smsTriggered} SMS sent`,
        );
      })
      .catch((err) => {
        logger.error(
          { err },
          "[Notification Scheduler] Error during due-date check",
        );
      });
  });
  logger.info(
    "[Notification Scheduler] Started — daily check at 08:00 LAO (01:00 UTC)",
  );
}

export function stopNotificationScheduler() {
  if (task) {
    task.stop();
    task = null;
  }
}
