import {
  QueryClient,
  QueryCache,
  MutationCache,
  QueryFunction,
  keepPreviousData,
} from "@tanstack/react-query";

/**
 * ApiError — error type that carries the HTTP status alongside the message
 * so global handlers (e.g. the 401 redirect) can branch on `error.status`
 * instead of regex-matching the message body.
 */
export class ApiError extends Error {
  status: number;
  body: string;
  constructor(status: number, body: string) {
    super(`${status}: ${body}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new ApiError(res.status, text);
  }
}

const AUTH_ENDPOINTS = ["/api/auth/login", "/api/auth/refresh", "/api/auth/logout"];
function isAuthEndpoint(url: string): boolean {
  return AUTH_ENDPOINTS.some((p) => url.includes(p));
}

// Decode the `exp` claim from a JWT without verifying the signature. Browser-
// side reads are fine because we only use the value as a scheduling hint; the
// server still authoritatively rejects expired tokens.
function decodeJwtExp(token: string): number | null {
  try {
    const payloadB64 = token.split(".")[1];
    if (!payloadB64) return null;
    const padded = payloadB64
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(payloadB64.length + ((4 - (payloadB64.length % 4)) % 4), "=");
    const json = atob(padded);
    const parsed = JSON.parse(json) as { exp?: number };
    return typeof parsed.exp === "number" ? parsed.exp : null;
  } catch {
    return null;
  }
}

// Proactive refresh — schedule tryRefreshToken to run ~60s before the access
// token expires so the user never sees a 401 in the console (and the cookie
// is rotated before any background fetch can hit it expired). Stores exp in
// localStorage so a cold page load can rebuild the schedule without needing
// to peek at the httpOnly cookie.
let proactiveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleProactiveRefreshFromExp(expSec: number): void {
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
  // Fire 60s before expiry, clamped to [5s, 24h]. Tokens shorter than 65s
  // get refreshed nearly immediately, which is fine — we'd rather over-
  // refresh than under-refresh and surface a 401 to the user.
  const msUntilFire = Math.max(5_000, Math.min(86_400_000, expSec * 1000 - Date.now() - 60_000));
  proactiveTimer = setTimeout(() => {
    proactiveTimer = null;
    void tryRefreshToken();
  }, msUntilFire);
}

export function scheduleProactiveRefresh(accessToken: string): void {
  const exp = decodeJwtExp(accessToken);
  if (exp == null) return;
  try {
    localStorage.setItem("mts_access_exp", String(exp)); // allowed: auth session state — must be local
  } catch {
    /* ignore */
  }
  scheduleProactiveRefreshFromExp(exp);
}

export function cancelProactiveRefresh(): void {
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
  try {
    localStorage.removeItem("mts_access_exp"); // allowed: auth session state — must be local
  } catch {
    /* ignore */
  }
}

function readStoredAccessExp(): number | null {
  try {
    const expStr = localStorage.getItem("mts_access_exp"); // allowed: auth session state — must be local
    if (!expStr) return null;
    const exp = Number(expStr);
    return Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}

// ── Cross-tab auth coordination ───────────────────────────────────────────
// The server ROTATES refresh tokens (revokes the old jti) on every
// /api/auth/refresh. With 2+ tabs open, both read the same mts_refresh_token
// and would refresh near-simultaneously — the loser gets a "revoked" 401 and
// the user is bounced roughly every access-token lifetime. To avoid that, a
// tab that refreshes successfully broadcasts the new pair; sibling tabs adopt
// it (write the auth keys + reschedule their proactive timer) instead of
// refreshing themselves.

type TokenRotationMessage = {
  type: "token-rotation";
  access_token: string | null;
  refresh_token: string | null;
  exp: number | null;
};

const AUTH_CHANNEL_NAME = "mts_auth";
let authChannel: BroadcastChannel | null = null;
let crossTabSyncInstalled = false;

// Adopt a rotation produced by another tab: persist the new refresh token,
// re-arm the proactive timer from the new exp, and DON'T trigger our own
// refresh. We deliberately do not touch mts_auth (the user profile) here —
// only the session token + expiry change on a rotation.
function adoptRotatedTokens(msg: {
  access_token: string | null;
  refresh_token: string | null;
  exp: number | null;
}): void {
  try {
    if (msg.refresh_token) {
      localStorage.setItem("mts_refresh_token", msg.refresh_token); // allowed: auth session state — must be local
    }
  } catch {
    /* ignore */
  }
  // Prefer rescheduling from the access token (also re-persists mts_access_exp);
  // fall back to the broadcast exp if the token itself wasn't shared.
  if (msg.access_token) {
    scheduleProactiveRefresh(msg.access_token);
  } else if (msg.exp != null) {
    try {
      localStorage.setItem("mts_access_exp", String(msg.exp)); // allowed: auth session state — must be local
    } catch {
      /* ignore */
    }
    scheduleProactiveRefreshFromExp(msg.exp);
  }
}

function broadcastTokenRotation(payload: {
  access_token: string | null;
  refresh_token: string | null;
  exp: number | null;
}): void {
  if (!authChannel) return;
  try {
    const msg: TokenRotationMessage = { type: "token-rotation", ...payload };
    authChannel.postMessage(msg);
  } catch {
    /* ignore */
  }
}

// Wire up both coordination channels once. BroadcastChannel is the primary
// path; a `storage` event listener is the fallback for browsers/contexts where
// BroadcastChannel is unavailable (it also catches the case where the channel
// silently no-ops). Both end in adoptRotatedTokens — never a self-refresh —
// so two tabs can't revoke each other.
function setupCrossTabAuthSync(): void {
  if (crossTabSyncInstalled || typeof window === "undefined") return;
  crossTabSyncInstalled = true;

  if (typeof BroadcastChannel !== "undefined") {
    try {
      authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      authChannel.onmessage = (event: MessageEvent) => {
        const data = event.data as TokenRotationMessage | null;
        if (!data || data.type !== "token-rotation") return;
        adoptRotatedTokens(data);
      };
    } catch {
      authChannel = null;
    }
  }

  // Fallback (and belt-and-braces): another tab writing the refresh token /
  // exp fires a `storage` event here. The new value lives in event.newValue;
  // we re-read both keys so the adopt path has the full pair.
  try {
    window.addEventListener("storage", (event: StorageEvent) => {
      if (
        event.key !== "mts_refresh_token" &&
        event.key !== "mts_access_exp"
      ) {
        return;
      }
      // A removal means the session was cleared elsewhere (logout) — leave that
      // to the normal auth-error flow; only react to fresh values.
      if (event.key === "mts_refresh_token" && event.newValue == null) return;
      adoptRotatedTokens({
        access_token: null,
        refresh_token: readStoredRefreshToken(),
        exp: readStoredAccessExp(),
      });
    });
  } catch {
    /* ignore */
  }
}

// Called once on app mount. If the previous session stored an exp that's
// still in the future, rebuild the proactive timer. If it's already past,
// trigger an immediate refresh attempt so the user can keep working without
// having to interact first. Also installs cross-tab auth coordination so
// multiple open tabs don't revoke each other's rotating refresh tokens.
export function resumeProactiveRefreshIfNeeded(): void {
  setupCrossTabAuthSync();
  try {
    const exp = readStoredAccessExp();
    if (exp == null) return;
    if (exp * 1000 - Date.now() <= 60_000) {
      // Less than a minute left (or already expired) — refresh now.
      void tryRefreshToken();
    } else {
      scheduleProactiveRefreshFromExp(exp);
    }
  } catch {
    /* ignore */
  }
}

function readStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem("mts_refresh_token"); // allowed: auth session state — must be local
  } catch {
    return null;
  }
}

// One /api/auth/refresh round-trip with an explicit token. Returns "ok" on a
// successful rotation, "fail" otherwise. On success it persists the new
// refresh token, re-arms the proactive timer, and tells sibling tabs about the
// rotation so they adopt the new pair instead of refreshing (and revoking)
// behind us.
type RefreshOutcome = "ok" | "fail";

async function performRefresh(token: string): Promise<RefreshOutcome> {
  try {
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: token }),
      credentials: "include",
    });
    if (!res.ok) return "fail";
    const data = await res.json().catch(() => null);
    if (!data?.success) return "fail";
    if (data.refresh_token) {
      try {
        localStorage.setItem("mts_refresh_token", data.refresh_token); // allowed: auth session state — must be local
      } catch {
        /* ignore */
      }
    }
    // Re-arm the proactive timer with the new access token's exp so the chain
    // self-perpetuates as long as the user is actively using the app.
    if (data.access_token) {
      scheduleProactiveRefresh(data.access_token);
    }
    // Hand the freshly-minted pair to other tabs so they adopt it rather than
    // racing their own refresh against the now-rotated token.
    broadcastTokenRotation({
      access_token: data.access_token ?? null,
      refresh_token: data.refresh_token ?? null,
      exp: readStoredAccessExp(),
    });
    return "ok";
  } catch {
    return "fail";
  }
}

// Single-flight refresh: parallel 401s share one /api/auth/refresh call so we
// don't stampede the backend. Cleared on the next tick so subsequent expiries
// can try again.
let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const stored = readStoredRefreshToken();
    if (!stored) return false;

    const outcome = await performRefresh(stored);
    if (outcome === "ok") return true;

    // Cross-tab rotation race: the server revokes the old jti on every
    // refresh, so if a sibling tab refreshed in parallel our token is now
    // "revoked" and we lost the race. Before treating this as fatal, re-read
    // the refresh token — the winning tab may have just written a fresh one —
    // and retry once with it.
    const latest = readStoredRefreshToken();
    if (latest && latest !== stored) {
      return (await performRefresh(latest)) === "ok";
    }
    return false;
  })().finally(() => {
    setTimeout(() => {
      refreshPromise = null;
    }, 0);
  });

  return refreshPromise;
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const doFetch = () =>
    fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
    });

  let res = await doFetch();
  if (res.status === 401 && !isAuthEndpoint(url)) {
    const refreshed = await tryRefreshToken();
    if (refreshed) res = await doFetch();
  }

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const url = queryKey.join("/") as string;
    const doFetch = () => fetch(url, { credentials: "include" });

    let res = await doFetch();
    if (res.status === 401 && !isAuthEndpoint(url)) {
      const refreshed = await tryRefreshToken();
      if (refreshed) res = await doFetch();
    }

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/**
 * Global auth-error handler. When any TanStack Query or mutation throws a
 * genuine ApiError(401), clear the locally cached profile and bounce the user
 * back to the login page. This avoids the silent-stale-UI failure mode that
 * used to happen when the JWT cookie expired mid-session.
 *
 * We branch ONLY on `ApiError.status === 401` (the HTTP status carried by our
 * fetch helpers) — never on the message body. A business endpoint whose
 * response text merely contains the word "unauthorized" must not be able to
 * nuke the session.
 */
function handleAuthError(error: unknown): void {
  const isUnauthorized = error instanceof ApiError && error.status === 401;
  if (!isUnauthorized) return;
  // Cancel any pending proactive refresh — the chain is broken, so further
  // timer firings would just hit /api/auth/refresh and get another 401.
  cancelProactiveRefresh();
  try {
    localStorage.removeItem("mts_auth"); // allowed: auth session state — must be local
    localStorage.removeItem("mts_refresh_token"); // allowed: auth session state — must be local
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined" && window.location.pathname !== "/") {
    window.location.href = "/";
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleAuthError }),
  mutationCache: new MutationCache({ onError: handleAuthError }),
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
      placeholderData: keepPreviousData,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
