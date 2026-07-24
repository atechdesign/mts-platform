import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useDebouncedValue } from "./useDebouncedValue";

export type SortOrder = "asc" | "desc";

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PaginatedEnvelope<T> {
  status: "ok";
  data: T[];
  pagination: PaginationMeta;
}

export interface UsePaginatedQueryOptions<T> {
  /** API endpoint, e.g. "/api/companies". Pagination params appended via query string. */
  endpoint: string;
  /** Initial page size. Default 20. */
  defaultPageSize?: number;
  /** Initial search string. Default empty. */
  defaultSearch?: string;
  /** Initial sort column. */
  defaultSort?: string;
  /** Initial sort order. Default desc. */
  defaultOrder?: SortOrder;
  /** Search debounce in ms. Default 300. */
  debounceSearch?: number;
  /** Sync state to URL query string. Default false. */
  syncToUrl?: boolean;
  /** Extra query params merged into every request. */
  extraParams?: Record<string, string | number | boolean | undefined>;
  /** Disable the query entirely (e.g. while auth loading). */
  enabled?: boolean;
  /** Transform/select fn applied to envelope before returning. */
  select?: (envelope: PaginatedEnvelope<T>) => PaginatedEnvelope<T>;
  /** TanStack stale time override. */
  staleTime?: number;
}

interface UrlState {
  page: number;
  pageSize: number;
  search: string;
  sort?: string;
  order: SortOrder;
}

function readUrlState(): Partial<UrlState> {
  if (typeof window === "undefined") return {};
  const p = new URLSearchParams(window.location.search);
  const page = p.get("page");
  const pageSize = p.get("pageSize");
  const search = p.get("search");
  const sort = p.get("sort") ?? undefined;
  const order = p.get("order");
  return {
    page: page ? parseInt(page, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    search: search ?? undefined,
    sort,
    order:
      order === "asc" || order === "desc" ? (order as SortOrder) : undefined,
  };
}

function writeUrlState(state: UrlState) {
  if (typeof window === "undefined") return;
  const p = new URLSearchParams(window.location.search);
  p.set("page", String(state.page));
  p.set("pageSize", String(state.pageSize));
  if (state.search) p.set("search", state.search);
  else p.delete("search");
  if (state.sort) p.set("sort", state.sort);
  else p.delete("sort");
  p.set("order", state.order);
  const next = `${window.location.pathname}?${p.toString()}${window.location.hash}`;
  window.history.replaceState(null, "", next);
}

function buildQueryUrl(
  endpoint: string,
  state: UrlState,
  extra?: Record<string, string | number | boolean | undefined>,
): string {
  const p = new URLSearchParams();
  p.set("page", String(state.page));
  p.set("pageSize", String(state.pageSize));
  if (state.search) p.set("search", state.search);
  if (state.sort) p.set("sort", state.sort);
  p.set("order", state.order);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
    }
  }
  return `${endpoint}?${p.toString()}`;
}

/**
 * Server-paginated query hook built on TanStack Query.
 *
 * Backend must accept `?page=N&pageSize=N&search=&sort=&order=` and
 * respond with `{ status: "ok", data: T[], pagination: { ... } }`.
 *
 * - `search` is debounced (default 300ms) before triggering a refetch.
 * - Changing search / pageSize / sort / order resets to page 1.
 * - `keepPreviousData` keeps the old page visible while the new one loads.
 * - `syncToUrl` mirrors state into the URL so back/forward + reload work.
 */
export function usePaginatedQuery<T = unknown>(
  opts: UsePaginatedQueryOptions<T>,
) {
  const {
    endpoint,
    defaultPageSize = 20,
    defaultSearch = "",
    defaultSort,
    defaultOrder = "desc",
    debounceSearch = 300,
    syncToUrl = false,
    extraParams,
    enabled = true,
    select,
    staleTime,
  } = opts;

  const initial = useMemo<UrlState>(() => {
    const fromUrl = syncToUrl ? readUrlState() : {};
    return {
      page: fromUrl.page ?? 1,
      pageSize: fromUrl.pageSize ?? defaultPageSize,
      search: fromUrl.search ?? defaultSearch,
      sort: fromUrl.sort ?? defaultSort,
      order: fromUrl.order ?? defaultOrder,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [page, setPage] = useState<number>(initial.page);
  const [pageSize, setPageSizeRaw] = useState<number>(initial.pageSize);
  const [searchInput, setSearchInput] = useState<string>(initial.search);
  const [sort, setSortRaw] = useState<string | undefined>(initial.sort);
  const [order, setOrderRaw] = useState<SortOrder>(initial.order);

  const debouncedSearch = useDebouncedValue(searchInput, debounceSearch);

  // Reset page to 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, pageSize, sort, order]);

  // URL sync
  useEffect(() => {
    if (!syncToUrl) return;
    writeUrlState({
      page,
      pageSize,
      search: debouncedSearch,
      sort,
      order,
    });
  }, [syncToUrl, page, pageSize, debouncedSearch, sort, order]);

  const url = buildQueryUrl(
    endpoint,
    { page, pageSize, search: debouncedSearch, sort, order },
    extraParams,
  );

  const query = useQuery<PaginatedEnvelope<T>>({
    queryKey: [
      endpoint,
      { page, pageSize, search: debouncedSearch, sort, order, extraParams },
    ],
    queryFn: async () => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`${res.status}: ${text || res.statusText}`);
      }
      const json = (await res.json()) as PaginatedEnvelope<T>;
      return select ? select(json) : json;
    },
    placeholderData: keepPreviousData,
    enabled,
    staleTime,
  });

  const setPageSize = useCallback((s: number) => setPageSizeRaw(s), []);
  const setSort = useCallback((s: string | undefined) => setSortRaw(s), []);
  const setOrder = useCallback((o: SortOrder) => setOrderRaw(o), []);
  const setSearch = useCallback((s: string) => setSearchInput(s), []);

  // Flush the debounce (e.g. on Enter keypress)
  const flushSearch = useCallback(() => {
    // setting the same value again is a no-op for the debounced effect,
    // so we manipulate via the next tick + immediate page reset:
    setPage(1);
  }, []);

  const data = query.data?.data ?? [];
  const pagination = query.data?.pagination ?? {
    page,
    pageSize,
    total: 0,
    totalPages: 0,
    hasMore: false,
  };

  return {
    // data
    data,
    pagination,

    // query state
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,

    // controls
    page,
    setPage,
    pageSize,
    setPageSize,
    search: searchInput,
    debouncedSearch,
    setSearch,
    flushSearch,
    sort,
    setSort,
    order,
    setOrder,
  };
}
