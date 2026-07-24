import { readPortalAuthToken } from "@admin/lib/authFetch";

/**
 * End the portal session and return to the public website.
 *
 * Shared by every surface that offers a log-out (the admin topbar profile menu
 * and the landing page's profile menu) so there is exactly one definition of
 * "logged out" — a second, drifting copy is how a surface ends up still looking
 * signed-in after the other one cleared the session.
 *
 * Unlike the website ⇄ admin toggle in `portalView.ts`, this one deliberately
 * does a full document load: dropping the auth state from a live React tree
 * would leave stale user data in every mounted query cache. The reload is also
 * what clears the React Query cache — there is no in-memory state left to leak.
 */

/**
 * Storage keys that survive a log-out. Everything else in localStorage /
 * sessionStorage is wiped, so a key does NOT need to be listed anywhere to be
 * cleared — the failure mode of a deny-list (a new key nobody remembers to add,
 * e.g. the `mts_company_verify:step_*` upload drafts) is a previous user's data
 * sitting on a shared machine.
 *
 * Only display preferences belong here: nothing user-identifying, nothing
 * session-bearing.
 */
const KEEP_ON_LOGOUT = new Set([
  // UI language. `mts_theme` is deliberately NOT kept — the previous log-out
  // already reset it so the next user starts at the light-mode default.
  "mts_language",
]);

function clearStorage(storage: Storage): void {
  try {
    const doomed = Object.keys(storage).filter((k) => !KEEP_ON_LOGOUT.has(k));
    doomed.forEach((k) => storage.removeItem(k));
  } catch (err) {
    // Private mode / quota — nothing we can do, but the document reload below
    // still drops every in-memory copy of the session.
    console.warn("[logout] storage clear failed:", err);
  }
}

export async function logoutAndReturnToWebsite(): Promise<void> {
  // Clear the server-side httpOnly `mts_jwt` cookie so BOTH the portal
  // middleware and the public landing page treat the session as ended. The
  // browser cannot delete that cookie itself (httpOnly), so this request is the
  // ONLY thing that can end the server-side session — if it silently fails, the
  // UI looks logged out while the cookie still authenticates every API call.
  //
  // Attach the bearer token explicitly rather than relying on the global fetch
  // wrapper from `installPortalAuthFetch()`: that wrapper is installed at module
  // scope in `App.tsx`, which is NOT in the tree when the landing page is loaded
  // directly (HomePageClient → PortalLanding), so a log-out from the landing
  // profile menu would otherwise go out with no Authorization header at all.
  const token = readPortalAuthToken();
  const refreshTokenBody = (() => {
    try {
      return localStorage.getItem("refresh_token");
    } catch {
      return null;
    }
  })();
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch("/api/v1/auth/logout", {
      method: "POST",
      headers,
      body: JSON.stringify(
        refreshTokenBody ? { refresh_token: refreshTokenBody } : {},
      ),
      credentials: "include",
    });
    // The endpoint clears the cookie on every path, so a non-OK response means
    // the request never reached it. We still tear down the client below (the
    // user asked to leave), but this must be visible rather than swallowed —
    // it means an httpOnly session cookie may have survived the log-out.
    if (!res.ok) {
      console.error(
        `[logout] server did not confirm logout (HTTP ${res.status}) — the mts_jwt cookie may still be set`,
      );
    }
  } catch (err) {
    console.error("[logout] logout request failed:", err);
  }

  // Wipe everything that is not on the keep-list: session keys (mts_auth,
  // auth_token, refresh_token), permission/menu caches, and any page-level
  // draft the previous user left behind.
  clearStorage(localStorage);
  clearStorage(sessionStorage);

  // Drop the .dark class so the login surface renders in light mode
  // immediately rather than staying dark until the user clicks the toggle.
  // (`mts_theme` is not on the keep-list, so the next session starts light.)
  try {
    document.documentElement.classList.remove("dark");
  } catch (err) {
    console.warn("[logout] theme reset failed:", err);
  }

  window.location.href = "/";
}
