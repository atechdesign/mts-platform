import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { QueryClient, QueryFunction } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { emitSessionExpired } from "./auth-events";

export const ACCESS_TOKEN_KEY = "mts_access_token";
export const REFRESH_TOKEN_KEY = "mts_refresh_token";

// SecureStore is unavailable on web (no Keychain/Keystore). Fall back to
// AsyncStorage there — web is dev-only and browser tokens already sit in JS
// memory accessible to extensions, so the threat model is different.
const useSecureStore = Platform.OS !== "web";

async function secureGet(key: string): Promise<string | null> {
  if (useSecureStore) return SecureStore.getItemAsync(key);
  return AsyncStorage.getItem(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (useSecureStore) return SecureStore.setItemAsync(key, value);
  return AsyncStorage.setItem(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (useSecureStore) return SecureStore.deleteItemAsync(key);
  return AsyncStorage.removeItem(key);
}

// One-time migration: copy any tokens previously stored in AsyncStorage into
// SecureStore, then delete the plaintext copies. Runs lazily on first read.
let migrationPromise: Promise<void> | null = null;
async function migrateLegacyTokens(): Promise<void> {
  if (!useSecureStore) return;
  if (!migrationPromise) {
    migrationPromise = (async () => {
      for (const key of [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]) {
        try {
          const legacy = await AsyncStorage.getItem(key);
          if (legacy) {
            await SecureStore.setItemAsync(key, legacy);
            await AsyncStorage.removeItem(key);
          }
        } catch {
          // best-effort migration; failures fall back to fresh login
        }
      }
    })();
  }
  return migrationPromise;
}

/**
 * Returns the API base URL (with trailing slash) for mts-api.
 *
 * Priority:
 *   1. EXPO_PUBLIC_API_URL — full URL incl. protocol (recommended)
 *   2. EXPO_PUBLIC_DOMAIN  — legacy: host[:port]; protocol inferred (https unless localhost)
 */
export function getApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) {
    return explicit.endsWith("/") ? explicit : explicit + "/";
  }
  const host = process.env.EXPO_PUBLIC_DOMAIN;
  if (host) {
    const protocol = host.includes("localhost") || host.startsWith("127.") ? "http" : "https";
    return `${protocol}://${host}/`;
  }
  throw new Error("EXPO_PUBLIC_API_URL is not set");
}

export async function getStoredAccessToken(): Promise<string | null> {
  try { await migrateLegacyTokens(); return await secureGet(ACCESS_TOKEN_KEY); } catch { return null; }
}

export async function getStoredRefreshToken(): Promise<string | null> {
  try { await migrateLegacyTokens(); return await secureGet(REFRESH_TOKEN_KEY); } catch { return null; }
}

export async function setStoredTokens(access: string, refresh?: string | null): Promise<void> {
  await secureSet(ACCESS_TOKEN_KEY, access);
  if (refresh) await secureSet(REFRESH_TOKEN_KEY, refresh);
}

export async function clearStoredTokens(): Promise<void> {
  await secureDelete(ACCESS_TOKEN_KEY);
  await secureDelete(REFRESH_TOKEN_KEY);
}

async function buildAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const token = await getStoredAccessToken();
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export class HttpError extends Error {
  readonly status: number;
  readonly body: string;
  constructor(status: number, body: string) {
    super(`${status}: ${body}`);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new HttpError(res.status, text);
  }
}

// Single-flight refresh: concurrent 401s share one /auth/refresh call.
let refreshInFlight: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const refresh = await getStoredRefreshToken();
  if (!refresh) return null;
  const url = new URL("/api/auth/refresh", getApiUrl()).toString();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: any; access_token?: string; refresh_token?: string };
    const payload = json.data ?? json;
    const newAccess: string | undefined = payload.access_token;
    const newRefresh: string | undefined = payload.refresh_token;
    if (!newAccess) return null;
    await setStoredTokens(newAccess, newRefresh ?? refresh);
    return newAccess;
  } catch {
    return null;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function apiRequest(
  method: string,
  route: string,
  data?: unknown | undefined,
): Promise<Response> {
  const baseUrl = getApiUrl();
  const url = new URL(route, baseUrl).toString();
  const makeHeaders = () =>
    buildAuthHeaders(data ? { "Content-Type": "application/json" } : undefined);

  const send = async () =>
    fetch(url, {
      method,
      headers: await makeHeaders(),
      body: data ? JSON.stringify(data) : undefined,
      // expo/fetch has no shared cookie jar on native — auth flows over the
      // Bearer header. On web we opt in so dev servers can set cookies.
      ...(Platform.OS === "web" ? { credentials: "include" as const } : {}),
    });

  let res = await send();

  // Don't try to refresh the refresh endpoint itself (infinite loop).
  if (res.status === 401 && !route.includes("/auth/refresh") && !route.includes("/auth/login")) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await send();
    } else {
      await clearStoredTokens();
      // Tokens gone and refresh failed → tell AuthProvider to sign out so the
      // route guard redirects to login (otherwise the UI stays "logged in"
      // while every request 401s — the zombie-session bug).
      emitSessionExpired();
    }
  }

  await throwIfResNotOk(res);
  return res;
}

// Build a URL path from a queryKey. Segments are joined with "/", except:
//   • a segment starting with "?" is appended to the previous segment as a
//     query string (e.g. ["/api/foo", "?year=2026"] → "/api/foo?year=2026")
//   • a segment starting with "&" extends the query string of the prior one
//
// Why: TanStack Query's cache invalidation matches on the FULL key array, so
// the query string must be its own segment — otherwise "/api/foo?year=2026"
// becomes one opaque string and invalidating ["/api/foo"] won't refetch the
// filtered query.
function buildUrlFromKey(queryKey: readonly unknown[]): string {
  let path = "";
  for (const segment of queryKey) {
    const s = String(segment ?? "");
    if (!s) continue;
    if (s.startsWith("?") || s.startsWith("&")) {
      path += s;
    } else if (path && !path.endsWith("/") && !s.startsWith("/")) {
      path += "/" + s;
    } else {
      path += s;
    }
  }
  return path;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const baseUrl = getApiUrl();
    const url = new URL(buildUrlFromKey(queryKey), baseUrl).toString();

    const send = async () =>
      fetch(url, {
        headers: await buildAuthHeaders(),
        ...(Platform.OS === "web" ? { credentials: "include" as const } : {}),
      });

    let res = await send();

    if (res.status === 401) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        res = await send();
      } else {
        await clearStoredTokens();
        // Refresh failed → sign out so the route guard redirects to login.
        emitSessionExpired();
      }
    }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      // Keep data fresh enough that returning to a screen after a few minutes
      // re-fetches, but not so aggressive that every focus thrashes the API.
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      retry: (failureCount, error) => {
        // Don't retry on client errors (4xx) — they're not transient.
        if (error instanceof HttpError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
    },
    mutations: {
      retry: false,
    },
  },
});
