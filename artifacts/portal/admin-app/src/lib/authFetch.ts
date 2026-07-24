import { appendCompanyScopeToUrl } from "@admin/lib/companyScope";

declare global {
  interface Window {
    __mtsPortalAuthFetchInstalled?: boolean;
  }
}

const AUTH_CHANNEL_NAME = "mts_portal_auth";

type TokenRotationMessage = {
  type: "token-rotation";
  access_token: string;
  refresh_token?: string;
};

let authChannel: BroadcastChannel | null = null;
let authSyncInstalled = false;

function isSameOriginApi(url: string): boolean {
  if (url.startsWith("/api/")) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

function readStoredAuth(): Record<string, unknown> {
  try {
    const raw = window.localStorage.getItem("mts_auth");
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function readPortalAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const direct = window.localStorage.getItem("auth_token")?.trim();
    if (direct) return direct;

    const stored = readStoredAuth();
    const token =
      typeof stored.token === "string"
        ? stored.token
        : typeof stored.access_token === "string"
          ? stored.access_token
          : typeof stored.accessToken === "string"
            ? stored.accessToken
            : "";

    const trimmed = token.trim();
    if (!trimmed) return null;
    window.localStorage.setItem("auth_token", trimmed);
    return trimmed;
  } catch {
    return null;
  }
}

export function hasPortalAuthSession(): boolean {
  return !!readPortalAuthToken();
}

function readRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const direct = window.localStorage.getItem("refresh_token")?.trim();
    if (direct) return direct;
    const stored = readStoredAuth();
    const t =
      typeof stored.refresh_token === "string"
        ? stored.refresh_token
        : typeof stored.refreshToken === "string"
          ? stored.refreshToken
          : "";
    return t.trim() || null;
  } catch {
    return null;
  }
}

function syncStoredAuthToken(access: string): void {
  try {
    const raw = window.localStorage.getItem("mts_auth");
    if (!raw) return;
    const stored = JSON.parse(raw);
    if (!stored || typeof stored !== "object") return;
    stored.token = access;
    window.localStorage.setItem("mts_auth", JSON.stringify(stored));
  } catch {
    // private mode / quota — the in-memory token still works for this tab.
  }
}

function persistRefreshedTokens(access: string, refresh: string): void {
  try {
    window.localStorage.setItem("auth_token", access);
    if (refresh) window.localStorage.setItem("refresh_token", refresh);
    syncStoredAuthToken(access);
  } catch {
    // private mode / quota — the in-memory token still works for this tab.
  }
}

function adoptRotatedTokens(access: string, refresh?: string): void {
  persistRefreshedTokens(access, refresh || "");
}

function broadcastTokenRotation(access: string, refresh?: string): void {
  if (!authChannel) return;
  try {
    authChannel.postMessage({
      type: "token-rotation",
      access_token: access,
      refresh_token: refresh,
    } satisfies TokenRotationMessage);
  } catch {
    // ignore
  }
}

function setupCrossTabAuthSync(): void {
  if (typeof window === "undefined") return;
  if (authSyncInstalled) return;
  authSyncInstalled = true;

  if (!authChannel && typeof BroadcastChannel !== "undefined") {
    try {
      authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      authChannel.onmessage = (event: MessageEvent<TokenRotationMessage>) => {
        const data = event.data;
        if (!data || data.type !== "token-rotation" || !data.access_token) return;
        adoptRotatedTokens(data.access_token, data.refresh_token);
      };
    } catch {
      authChannel = null;
    }
  }

  window.addEventListener("storage", (event) => {
    if (event.key === "auth_token" && event.newValue) {
      syncStoredAuthToken(event.newValue);
    }
  });
}

function clearAuthAndRedirectToLogin(): void {
  try {
    window.localStorage.removeItem("mts_auth");
    window.localStorage.removeItem("auth_token");
    window.localStorage.removeItem("refresh_token");
  } catch {
    // ignore
  }
  // Full reload to the root so App re-inits with no token → renders LoginPage.
  // Guard against looping if we somehow trigger this from the login screen.
  if (typeof window !== "undefined" && !window.location.pathname.endsWith("/login")) {
    window.location.replace("/");
  }
}

// Single-flight refresh: a burst of 401s (dashboard firing several queries at
// once) must mint exactly ONE new token, then every caller retries with it.
let refreshPromise: Promise<string | null> | null = null;

async function requestRefresh(
  originalFetch: typeof window.fetch,
  refresh_token: string,
): Promise<string | null> {
  try {
    // Call the un-wrapped fetch so this request never recurses through the
    // 401-refresh logic below.
    const res = await originalFetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token }),
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as
      | { access_token?: string; accessToken?: string; refresh_token?: string; refreshToken?: string }
      | null;
    const access = (data?.access_token ?? data?.accessToken ?? "").trim();
    const refresh = (data?.refresh_token ?? data?.refreshToken ?? "").trim();
    if (!access) return null;
    persistRefreshedTokens(access, refresh);
    broadcastTokenRotation(access, refresh);
    return access;
  } catch {
    return null;
  }
}

function refreshAccessToken(
  originalFetch: typeof window.fetch,
): Promise<string | null> {
  setupCrossTabAuthSync();
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refresh_token = readRefreshToken();
    if (!refresh_token) return null;

    const access = await requestRefresh(originalFetch, refresh_token);
    if (access) return access;

    const latestRefresh = readRefreshToken();
    const latestAccess = readPortalAuthToken();
    if (latestRefresh && latestRefresh !== refresh_token && latestAccess) {
      return latestAccess;
    }

    return null;
  })();
  refreshPromise.finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/**
 * Portal login stores the JWT in localStorage. Many legacy admin-app pages use
 * plain fetch("/api/...") with cookies only, so they fail when the httpOnly
 * cookie is absent/stale even though the session token is valid. Install one
 * same-origin API wrapper so every company backoffice page authenticates the
 * same way as apiRequest()/getQueryFn().
 */
export function installPortalAuthFetch(): void {
  if (typeof window === "undefined") return;
  if (window.__mtsPortalAuthFetchInstalled) return;

  setupCrossTabAuthSync();

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (!isSameOriginApi(url)) {
      return originalFetch(input, init);
    }

    const method = String(
      init?.method ?? (input instanceof Request ? input.method : "GET"),
    ).toUpperCase();
    const scopedUrl =
      method === "GET" || method === "HEAD"
        ? appendCompanyScopeToUrl(url)
        : url;
    const fetchInput =
      scopedUrl !== url
        ? scopedUrl
        : input;

    const pathname = (() => {
      try {
        return new URL(url, window.location.origin).pathname;
      } catch {
        return url;
      }
    })();
    // Never run the refresh dance on the auth endpoints themselves —
    // /login and /refresh legitimately return 401 and must not loop.
    const isAuthEndpoint = /\/api\/(v1\/)?auth\/(login|refresh)\/?$/.test(
      pathname,
    );

    const baseInit = (token: string | null, forceAuth: boolean): RequestInit => {
      const headers = new Headers(
        init?.headers ?? (input instanceof Request ? input.headers : undefined),
      );
      if (token && (forceAuth || !headers.has("Authorization"))) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return {
        ...init,
        method:
          init?.method ?? (input instanceof Request ? input.method : undefined),
        headers,
        credentials:
          init?.credentials ??
          (input instanceof Request ? input.credentials : "include"),
      };
    };

    const res = await originalFetch(
      fetchInput,
      baseInit(readPortalAuthToken(), false),
    );

    // Happy path, or a 401 we must not retry (auth endpoints).
    if (res.status !== 401 || isAuthEndpoint) return res;

    // Access token expired → mint a fresh one (single-flight) and retry once.
    const newToken = await refreshAccessToken(originalFetch);
    if (!newToken) {
      // Refresh token is gone/expired/revoked — the session is unrecoverable.
      clearAuthAndRedirectToLogin();
      return res;
    }

    // Only replay requests whose body is safe to re-send. A streamed body is
    // one-shot and already consumed by the first attempt; surface the 401
    // rather than throwing on a spent stream.
    const bodyConsumed =
      init?.body instanceof ReadableStream ||
      (input instanceof Request && input.bodyUsed);
    if (bodyConsumed) return res;

    return originalFetch(fetchInput, baseInit(newToken, true));
  };

  window.__mtsPortalAuthFetchInstalled = true;
}
