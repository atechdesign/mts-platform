import type { Request } from "express";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../db";
import { cache } from "./cache";

export type SortOrder = "asc" | "desc";

export interface PaginationParams {
  page: number;
  pageSize: number;
  offset: number;
  search?: string;
  sort?: string;
  order: SortOrder;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface ParsePaginationOptions {
  defaultPageSize?: number;
  maxPageSize?: number;
  sortable?: readonly string[];
  defaultSort?: string;
  defaultOrder?: SortOrder;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function toInt(value: unknown, fallback: number): number {
  if (Array.isArray(value)) value = value[0];
  if (value === undefined || value === null || value === "") return fallback;
  const n = parseInt(String(value), 10);
  return Number.isFinite(n) ? n : fallback;
}

function toStr(value: unknown): string | undefined {
  if (Array.isArray(value)) value = value[0];
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  return s.length === 0 ? undefined : s;
}

export function parsePagination(
  req: Request,
  opts: ParsePaginationOptions = {},
): PaginationParams {
  const {
    defaultPageSize = DEFAULT_PAGE_SIZE,
    maxPageSize = MAX_PAGE_SIZE,
    sortable,
    defaultSort,
    defaultOrder = "desc",
  } = opts;

  const rawPage = toInt(req.query.page, 1);
  const page = Math.max(1, rawPage);

  // Accept `limit` as an alias for `pageSize`. Several callers send `?limit=N`
  // by convention; without this that param was silently ignored and the page
  // collapsed to `defaultPageSize` (20) — a silent truncation. `pageSize` still
  // wins when both are present, and the value is clamped to `maxPageSize` below.
  const rawPageSize = toInt(
    req.query.pageSize ?? req.query.limit,
    defaultPageSize,
  );
  const pageSize = Math.min(maxPageSize, Math.max(1, rawPageSize));

  const offset = (page - 1) * pageSize;

  const search = toStr(req.query.search);

  const rawSort = toStr(req.query.sort);
  let sort = defaultSort;
  if (rawSort) {
    if (!sortable || sortable.includes(rawSort)) {
      sort = rawSort;
    }
  }

  const rawOrder = toStr(req.query.order)?.toLowerCase();
  const order: SortOrder = rawOrder === "asc" ? "asc" : defaultOrder;

  return { page, pageSize, offset, search, sort, order };
}

export function buildPaginationMeta(
  total: number,
  params: PaginationParams,
): PaginationMeta {
  const totalPages =
    params.pageSize > 0 ? Math.ceil(total / params.pageSize) : 0;
  return {
    page: params.page,
    pageSize: params.pageSize,
    total,
    totalPages,
    hasMore: params.page < totalPages,
  };
}

export interface PaginateCacheOpts {
  /** Tag for invalidation grouping (use a CACHE_TAGS constant). */
  tag: string;
  /** Key prefix — typically the resource name, e.g. "concession-projects". */
  keyPrefix: string;
  /** TTL in seconds. Default 60 — short enough that a missed
   *  invalidate self-heals within a minute. */
  ttl?: number;
  /**
   * Stable, serialized fingerprint of all extra filters the caller passes
   * to its query (e.g. year, tin, approvalStatus, companyId). Required
   * for any list that filters beyond `search`/`sort`/`order` — without it
   * two different filter sets produce the same cache key and clients
   * receive each other's data.
   *
   * Recommended: `JSON.stringify({ year: f.year ?? null, ... })`.
   * Omit only when the query has no extra filters.
   */
  filterKey?: string;
}

/**
 * Run a data query and a count query in parallel and build the standard
 * paginated response shape.
 *
 * `dataQuery` should NOT already have .limit()/.offset() applied —
 * paginate() applies them. `countQuery` should select `{ count: ... }`
 * over the SAME where-clause.
 *
 * Pass `cacheOpts` to wrap the whole pair in a Redis read-through cache.
 * Cache misses fall through transparently to the queries.
 */
export async function paginate<T>(
  dataQuery: any,
  countQuery: any,
  params: PaginationParams,
  cacheOpts?: PaginateCacheOpts,
): Promise<PaginatedResult<T>> {
  const run = async (): Promise<PaginatedResult<T>> => {
    const limited = dataQuery.limit(params.pageSize).offset(params.offset);
    const [rows, countRows] = await Promise.all([
      limited as Promise<T[]>,
      countQuery as Promise<Array<{ count: number }>>,
    ]);
    const total = Number(countRows[0]?.count ?? 0);
    return { data: rows, pagination: buildPaginationMeta(total, params) };
  };

  if (!cacheOpts) return run();

  const key = `mts:${cacheOpts.keyPrefix}:list:${cache.hashKey({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    sort: params.sort,
    order: params.order,
    // Include caller-supplied filter fingerprint so /quota-plans?year=2026
    // doesn't return the cached page from /quota-plans?year=2025. Empty
    // string when omitted — preserves cache keys for filterless callers.
    filterKey: cacheOpts.filterKey ?? "",
  })}`;
  return cache.getOrSet(key, run, {
    tags: [cacheOpts.tag],
    ttl: cacheOpts.ttl ?? 60,
  });
}

/**
 * Convenience helper when the only thing varying between data + count
 * is the where clause. Pass the Drizzle table and (optional) where SQL.
 */
export async function paginateTable<T>(
  table: any,
  where: SQL | undefined,
  orderBy: SQL | SQL[] | undefined,
  params: PaginationParams,
): Promise<PaginatedResult<T>> {
  const data = db.select().from(table);
  const count = db.select({ count: sql<number>`count(*)::int` }).from(table);

  const dataQuery = where ? data.where(where) : data;
  const countQuery = where ? count.where(where) : count;

  const ordered = orderBy
    ? Array.isArray(orderBy)
      ? dataQuery.orderBy(...orderBy)
      : dataQuery.orderBy(orderBy)
    : dataQuery;

  return paginate<T>(ordered, countQuery, params);
}
