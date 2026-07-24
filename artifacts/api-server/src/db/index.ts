import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { logger } from "../lib/logger";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;
export const hasDatabase = Boolean(connectionString);

if (!hasDatabase) {
  logger.warn(
    "[db] DATABASE_URL is not set. Starting in fallback mode; DB-backed routes will use their JSON/file fallbacks where implemented.",
  );
} else {
  // Log DB connection info (mask password for safety)
  try {
    const url = new URL(connectionString!);
    const masked = `${url.protocol}//${url.username}:****@${url.host}${url.pathname}${url.search}`;
    logger.info(`[db] Connecting to: ${masked}`);
  } catch {
    logger.info("[db] DATABASE_URL is set (unable to parse URL for display)");
  }
}

export const pool = new Pool(
  connectionString ? { connectionString } : undefined,
);
export const db = drizzle(pool, { schema });

export * from "./schema";
