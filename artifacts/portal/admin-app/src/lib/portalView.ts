import { isCompanyRoleKey } from "@admin/lib/moduleConfig";
import { getStoredRoleKey } from "@admin/lib/activeRole";

/**
 * Public website (LandingPage) ⇄ admin SPA switching.
 *
 * Both surfaces ship in the same bundle and mount in the same React tree, so
 * the switch is a history push plus a re-render — never a document load. That
 * matters: `mts_auth` / `auth_token` stay in localStorage and the React Query
 * cache stays in module scope, so the company the user signed in as is still
 * the company the landing page is scoped to after the round trip.
 *
 * The URL is the single source of truth:
 *   /                    → public website
 *   /?module=overview    → admin SPA, government shell
 *   /?module=company     → admin SPA, company shell
 *   /<any-other-path>    → admin SPA (deep link, e.g. /quota-management)
 *
 * Two components read that URL — `HomePageClient` (the Next.js `/` route) and
 * `App` (mounted by the `[...slug]` catch-all on deep links). Only one of them
 * is ever in the tree, so both subscribe to `subscribeViewChange` and both
 * branch on `isWebsiteView()`; whichever one is mounted handles the toggle.
 * We cannot use next/navigation here — admin-app must not import from `next/*`.
 */

/** Fired by our own toggles; `popstate` covers the browser's back/forward. */
export const VIEW_CHANGE_EVENT = "mts:view-change";

/** True when the current URL asks for the public website rather than the SPA. */
export function isWebsiteView(): boolean {
  if (typeof window === "undefined") return false;
  const { pathname, search } = window.location;
  const atRoot = pathname === "/" || pathname === "";
  return atRoot && !new URLSearchParams(search).has("module");
}

/**
 * Where "go to the admin portal" lands this account. Mirrors the post-login
 * redirect in `App`/`InlineLogin`: company roles get the company-first shell,
 * everyone else the shared overview.
 *
 * This is also the href every "ໜ້າຫຼັກ / Home" link INSIDE the admin shell must
 * use — sidebar items, page breadcrumbs, empty-state buttons. A bare `/` means
 * the public website, so a home link pointing at `/` silently logs the user out
 * of the portal on the next refresh. The shells used to paper over that by
 * re-stamping `?module=` back into the URL from an effect, which then fought
 * the website toggle; the fix is that navigation writes the right URL in the
 * first place (AI-275).
 *
 * The exception is deliberate: log-out and unauthenticated bounces DO want a
 * bare `/` — leaving the portal for the public site is the whole point there.
 */
export function adminHomeUrl(): string {
  return isCompanyRoleKey(getStoredRoleKey())
    ? "/?module=company"
    : "/?module=overview";
}

/**
 * The href for a nav item inside the admin shell.
 *
 * Sidebar items keep their bare route (`/`) as their identity — Wouter's
 * location is pathname-only, so active state, badge keys and test ids all match
 * on it — but the link has to navigate to the marked URL. Both shells use this:
 * the company Dashboard and the government Overview are the same item wearing
 * different labels.
 */
export function adminNavHref(to: string): string {
  return to === "/" || to === "" ? adminHomeUrl() : to;
}

function switchTo(url: string): void {
  window.history.pushState({}, "", url);
  window.dispatchEvent(new Event(VIEW_CHANGE_EVENT));
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

/** Admin SPA → public website. */
export function goToWebsite(): void {
  switchTo("/");
}

/** Public website → admin SPA, on the shell this account belongs to. */
export function goToAdminPortal(): void {
  switchTo(adminHomeUrl());
}

/**
 * Public website → a specific admin page (e.g. `/profile`). Any non-root path
 * means "admin SPA", so Wouter takes over routing once the SPA is mounted.
 */
export function goToAdminRoute(path: string): void {
  switchTo(path.startsWith("/") ? path : `/${path}`);
}

/** Re-run `cb` whenever the website/admin choice may have changed. */
export function subscribeViewChange(cb: () => void): () => void {
  window.addEventListener(VIEW_CHANGE_EVENT, cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener(VIEW_CHANGE_EVENT, cb);
    window.removeEventListener("popstate", cb);
  };
}
