/**
 * fetchAllPages — fetch every page of a paginated `/api/*` list endpoint
 * **concurrently** instead of one page at a time.
 *
 * Why this exists
 * ───────────────
 * The API caps `pageSize` at 100 (mts-api-v3 `lib/pagination.ts:MAX_PAGE_SIZE`),
 * so any screen that needs the whole list must fetch `ceil(total / 100)` pages.
 * The original pattern walked them serially:
 *
 *     let page = 1;
 *     while (true) {
 *       const json = await (await fetch(`...&page=${page}`)).json();
 *       all.push(...json.data);
 *       if (!json.pagination.hasMore) break;
 *       page += 1;
 *     }
 *
 * Each `await` blocks on the previous response, so the wall-clock cost grows
 * linearly with row count — 30 pages ≈ 30 sequential round-trips (~1.3s of
 * pure network) before the page can render. As the concession/quota tables
 * grew, this produced the request "staircase" visible in the Network tab and
 * made every affected page feel slow to load.
 *
 * This helper instead fetches page 1 to learn `pagination.totalPages`, then
 * fires pages 2..N in parallel (bounded pool). Wall-clock collapses to ~2
 * round-trips regardless of how many pages there are.
 *
 * Assumed response shape (uniform across the paginated list endpoints):
 *   { data: T[], pagination: { totalPages: number, hasMore: boolean, ... } }
 *
 * `baseUrl` may already carry filter query params (e.g. `?tin=X&year=Y`);
 * `pageSize` + `page` are appended automatically. Callers must NOT include
 * their own `page`/`pageSize` — the API caps pageSize at 100 anyway, so a
 * caller-supplied `pageSize=500` was silently clamped and only made the old
 * serial walk do *more* round-trips.
 */

/** Must match mts-api-v3 `lib/pagination.ts:MAX_PAGE_SIZE`. */
const PAGE_SIZE = 100;

export interface FetchAllPagesOptions {
  /**
   * Max pages fetched at once (default 8). Browsers already cap ~6 concurrent
   * requests per host; this simply bounds how many we queue on very large
   * tables so the tab stays responsive.
   */
  concurrency?: number;
  /** Forwarded to every underlying `fetch` so callers can cancel. */
  signal?: AbortSignal;
}

function pageUrl(baseUrl: string, page: number): string {
  const sep = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${sep}pageSize=${PAGE_SIZE}&page=${page}`;
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<any> {
  const res = await fetch(url, { credentials: "include", signal });
  if (!res.ok) {
    throw new Error(`fetchAllPages: HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

function pageData<T>(json: any): T[] {
  return Array.isArray(json?.data) ? (json.data as T[]) : [];
}

export async function fetchAllPages<T = any>(
  baseUrl: string,
  options: FetchAllPagesOptions = {},
): Promise<T[]> {
  const { concurrency = 8, signal } = options;

  const first = await fetchJson(pageUrl(baseUrl, 1), signal);
  const firstData = pageData<T>(first);
  const totalPages = Number(first?.pagination?.totalPages);

  // Fast path — the API told us exactly how many pages exist, so fetch the
  // rest in parallel.
  if (Number.isFinite(totalPages) && totalPages >= 1) {
    if (totalPages <= 1) return firstData;

    const pages: number[] = [];
    for (let p = 2; p <= totalPages; p += 1) pages.push(p);

    const batches: T[][] = new Array(pages.length);
    let cursor = 0;
    const worker = async () => {
      while (true) {
        const i = cursor;
        cursor += 1;
        if (i >= pages.length) return;
        batches[i] = pageData<T>(await fetchJson(pageUrl(baseUrl, pages[i]), signal));
      }
    };
    const poolSize = Math.max(1, Math.min(concurrency, pages.length));
    await Promise.all(Array.from({ length: poolSize }, worker));

    return firstData.concat(...batches);
  }

  // Fallback — endpoint didn't report `totalPages`; walk serially via
  // `hasMore` (matches the original behaviour) so correctness never depends
  // on the parallel fast path.
  if (!first?.pagination?.hasMore) return firstData;
  const all = [...firstData];
  let page = 2;
  while (true) {
    const json = await fetchJson(pageUrl(baseUrl, page), signal);
    all.push(...pageData<T>(json));
    if (!json?.pagination?.hasMore) break;
    page += 1;
  }
  return all;
}
