import axios from "axios";
import { notification } from "@/shared/hooks/global";

/**
 * Shared single-flight access-token refresh for the Next.js-side axios clients
 * (ApiClient, ApiBaseAdmin, axios).
 *
 * Why this module exists: each axios client used to own its OWN refresh logic
 * guarded only by a per-request `_retry` flag — so a burst of concurrent 401s
 * (a dashboard firing several queries at once) fired N parallel POSTs to
 * /api/auth/refresh. The backend ROTATES refresh tokens (revokes the old jti on
 * every refresh), so parallel refreshes race: the first wins and revokes the
 * token the others are still using, the losers get "Refresh token has been
 * revoked" and the user is bounced to login. Centralising a single-flight
 * promise here means a burst of 401s mints exactly ONE new token and every
 * caller retries with it.
 *
 * The admin-app Vite SPA has its own copy of this contract in
 * admin-app/src/lib/authFetch.ts — the two bundles can't share a module, but
 * both implement the same single-flight behaviour.
 */

const AUTH_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const AUTH_CHANNEL_NAME = "mts_portal_auth";

let refreshPromise: Promise<string | null> | null = null;
let sessionExpiredShown = false;
let authChannel: BroadcastChannel | null = null;
let authSyncInstalled = false;

type TokenRotationMessage = {
  type: "token-rotation";
  access_token: string;
  refresh_token?: string;
};

/** Auth endpoints legitimately return 401 — never run the refresh dance on them. */
export function isAuthEndpoint(url?: string | null): boolean {
  if (!url) return false;
  return /\/api\/(v1\/)?auth\/(login|refresh)\/?$/.test(url);
}

export function readAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  setupCrossTabAuthSync();
  return localStorage.getItem("auth_token");
}

function syncStoredAuthToken(access: string): void {
  try {
    const raw = localStorage.getItem("mts_auth");
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        obj.token = access;
        localStorage.setItem("mts_auth", JSON.stringify(obj));
      }
    }
  } catch {
    // private mode / quota — the returned token still works for this request.
  }
}

function persistRefreshedTokens(access: string, refresh: string): void {
  try {
    localStorage.setItem("auth_token", access);
    if (refresh) localStorage.setItem("refresh_token", refresh);
    syncStoredAuthToken(access);
  } catch {
    // private mode / quota — the returned token still works for this request.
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
  if (authSyncInstalled || typeof window === "undefined") return;
  authSyncInstalled = true;

  if (typeof BroadcastChannel !== "undefined") {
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

async function requestRefresh(refresh_token: string): Promise<string | null> {
  try {
    const { data } = await axios.post(
      `${AUTH_BASE}/api/auth/refresh`,
      { refresh_token },
      { timeout: 10000 },
    );
    const access = (data?.access_token ?? "").trim();
    const refresh = (data?.refresh_token ?? "").trim();
    if (!access) return null;
    persistRefreshedTokens(access, refresh);
    broadcastTokenRotation(access, refresh);
    return access;
  } catch {
    return null;
  }
}

/**
 * Single-flight refresh. A burst of parallel 401s triggers exactly ONE
 * POST /api/auth/refresh; every caller awaits the same promise and retries with
 * the resulting token. Returns the new access token, or null when the refresh
 * token is missing / expired / revoked. Uses the bare `axios` (not an
 * intercepted instance) so it can never recurse through a 401 interceptor.
 */
export function refreshAccessToken(): Promise<string | null> {
  setupCrossTabAuthSync();
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refresh_token =
      typeof window !== "undefined"
        ? localStorage.getItem("refresh_token")
        : null;
    if (!refresh_token) return null;

    const access = await requestRefresh(refresh_token);
    if (access) return access;

    // Another tab may have won the rotation race and written a fresh pair
    // while this tab was still using the old refresh token. If so, adopt the
    // current access token instead of treating the session as expired.
    const latestRefresh =
      typeof window !== "undefined"
        ? localStorage.getItem("refresh_token")
        : null;
    const latestAccess = readAuthToken();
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
 * The refresh token is unrecoverable (missing / expired / revoked) → end the
 * session. Clears ONLY the auth keys (NEVER localStorage.clear(), which would
 * also wipe user preferences + the post-login redirect) and bounces to /login
 * with a single friendly toast.
 */
export function clearAuthAndRedirect(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("mts_auth");
    localStorage.removeItem("user");
  } catch {
    // ignore
  }
  // Already on the login screen — nothing to bounce to.
  if (window.location.pathname === "/") return;
  if (!sessionExpiredShown) {
    sessionExpiredShown = true;
    void notification("warning", "ໝົດເວລາໃຊ້ງານ ກະລຸນາເຂົ້າສູ່ລະບົບໃໝ່", 1500);
    setTimeout(() => {
      window.location.href = "/";
    }, 1500);
  } else {
    window.location.href = "/";
  }
}
