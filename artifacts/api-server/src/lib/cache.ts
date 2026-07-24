import Redis from "ioredis";
import { createHash } from "crypto";
import { expandTags } from "./cache-tags";
import { logger } from "./logger";

/**
 * Redis-backed cache with tag-based invalidation.
 *
 * Reads:
 *   const value = await cache.getOrSet(
 *     "mts:companies:list:abc",
 *     () => db.select()...,
 *     { tags: [CACHE_TAGS.COMPANIES], ttl: 60 },
 *   );
 *
 * Writes:
 *   await db.update(companies)....;
 *   await cache.invalidate(CACHE_TAGS.COMPANIES);  // cascades per cache-tags.ts
 *
 * Bulk-script use:
 *   await cache.flushPrefix("mts:");
 *
 * If Redis is unavailable / errors, every operation falls back to the
 * underlying fetcher — requests never fail because of cache problems.
 */

const rawCacheEnabled = process.env.CACHE_ENABLED?.trim().toLowerCase();
const hasExplicitCacheEnabled = process.env.CACHE_ENABLED !== undefined;
const hasRedisUrl = Boolean(process.env.REDIS_URL?.trim());
const url = process.env.REDIS_URL?.trim() || "redis://localhost:6379";
const enabled = hasExplicitCacheEnabled
  ? rawCacheEnabled !== "false"
  : hasRedisUrl;

// Long TTL guard on tag sets so they can't outlive their members
// indefinitely if invalidate is never called. 2h is plenty given list
// TTLs are 60s and single-resource TTLs are 5min.
const TAG_SET_TTL_SECONDS = 7200;

export const redis = new Redis(url, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  reconnectOnError: () => true,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

let logged = false;
redis.on("error", (err) => {
  if (!logged) {
    logger.warn({ err }, "[cache] redis error");
    logged = true;
  }
});
redis.on("ready", () => {
  logger.info("[cache] redis ready");
  logged = false;
});

if (enabled) {
  // Connect in background; we don't await — getOrSet handles "not ready" gracefully
  redis.connect().catch((err) =>
    logger.warn({ err }, "[cache] initial connect failed"),
  );
}

function isReady(): boolean {
  return enabled && redis.status === "ready";
}

export interface CacheOpts {
  tags: string[];
  ttl: number; // seconds
}

/**
 * Read-through cache. Returns cached value if present; otherwise calls
 * fetcher, stores the result (fire-and-forget) under `key` plus the
 * specified tags, and returns the freshly-fetched value.
 *
 * Safe to call when Redis is down or CACHE_ENABLED=false — falls
 * through to fetcher.
 */
export async function getOrSet<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts: CacheOpts,
): Promise<T> {
  if (!isReady()) return fetcher();

  try {
    const hit = await redis.get(key);
    if (hit !== null) {
      try {
        return JSON.parse(hit) as T;
      } catch {
        // Corrupt entry — wipe and refetch
        await redis.del(key).catch(() => {});
      }
    }
  } catch (err: any) {
    logger.warn({ err }, "[cache] get failed");
    return fetcher();
  }

  const value = await fetcher();
  // Fire-and-forget write so a slow Redis doesn't slow the response
  void writeCache(key, value, opts).catch((err) => {
    logger.warn({ err }, "[cache] set failed");
  });
  return value;
}

async function writeCache<T>(
  key: string,
  value: T,
  opts: CacheOpts,
): Promise<void> {
  if (!isReady()) return;
  const payload = JSON.stringify(value);
  const pipeline = redis.multi();
  pipeline.set(key, payload, "EX", Math.max(1, Math.floor(opts.ttl)));
  for (const tag of opts.tags) {
    pipeline.sadd(`tag:${tag}`, key);
    pipeline.expire(`tag:${tag}`, TAG_SET_TTL_SECONDS);
  }
  await pipeline.exec();
}

/**
 * Invalidate one or more cache tags. Expands to include transitive
 * dependents (see TAG_DEPENDENCIES). For each effective tag, deletes
 * every key registered to it, then deletes the tag set itself.
 *
 * Safe to call when Redis is down — no-op.
 */
export async function invalidate(tag: string | string[]): Promise<void> {
  if (!isReady()) return;
  const tags = expandTags(tag);
  try {
    for (const t of tags) {
      const setKey = `tag:${t}`;
      const members = await redis.smembers(setKey);
      if (members.length > 0) {
        // pipeline DEL all keys + the tag set
        const pipeline = redis.multi();
        // Chunk to avoid huge single command for very large tag sets
        const CHUNK = 500;
        for (let i = 0; i < members.length; i += CHUNK) {
          pipeline.del(...members.slice(i, i + CHUNK));
        }
        pipeline.del(setKey);
        await pipeline.exec();
      } else {
        await redis.del(setKey).catch(() => {});
      }
    }
  } catch (err: any) {
    logger.warn({ err }, "[cache] invalidate failed");
  }
}

/**
 * Delete every key matching a prefix. Uses SCAN to avoid blocking
 * Redis on large keyspaces. Intended for bulk maintenance scripts —
 * NEVER call from a request handler.
 */
export async function flushPrefix(prefix: string): Promise<number> {
  if (!isReady()) return 0;
  let cursor = "0";
  let deleted = 0;
  try {
    do {
      const [next, batch] = await redis.scan(
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        500,
      );
      cursor = next;
      if (batch.length > 0) {
        deleted += batch.length;
        await redis.del(...batch);
      }
    } while (cursor !== "0");
    // Also clear any tag sets pointing to the wiped prefix range
    const tagCursor = await redis.scan("0", "MATCH", "tag:*", "COUNT", 500);
    const tagKeys = tagCursor[1];
    if (tagKeys.length > 0) await redis.del(...tagKeys);
  } catch (err: any) {
    logger.warn({ err }, "[cache] flushPrefix failed");
  }
  return deleted;
}

/**
 * Health probe. Returns latency in ms on success, or status:"down"
 * with the error message if anything goes wrong.
 */
export async function health(): Promise<{
  status: "ok" | "down" | "disabled";
  latencyMs?: number;
  error?: string;
}> {
  if (!enabled) return { status: "disabled" };
  if (redis.status !== "ready") {
    return { status: "down", error: `redis status: ${redis.status}` };
  }
  const start = Date.now();
  try {
    await redis.ping();
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (err: any) {
    return { status: "down", error: err?.message ?? String(err) };
  }
}

/**
 * Deterministic short hash of arbitrary input. Used to build cache
 * keys from query-param objects (so the same params always map to the
 * same key, but two different param sets get different keys).
 */
export function hashKey(input: unknown): string {
  const normalized = stableStringify(input);
  return createHash("sha1").update(normalized).digest("hex").slice(0, 12);
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return (
    "{" +
    keys
      .map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k]))
      .join(",") +
    "}"
  );
}

export const cache = {
  getOrSet,
  invalidate,
  flushPrefix,
  health,
  hashKey,
};
