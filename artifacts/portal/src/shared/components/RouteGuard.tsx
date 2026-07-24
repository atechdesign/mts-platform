"use client";

import { type ReactNode } from "react";

interface RouteGuardProps {
  children: ReactNode;
  publicRoutes?: string[];
}

/**
 * RouteGuard — UX-only wrapper for backoffice pages.
 *
 * ⚠️ This is NOT an authentication gate. The real gate is `middleware.ts`
 * at the project root, which checks the `mts_jwt` httpOnly cookie before
 * the page is rendered.
 *
 * This component previously did a client-side `atob` decode of the JWT
 * payload and checked for `user_id` — that is trivially bypassable by
 * setting `localStorage.auth_token = "x." + btoa('{"user_id":1}') + ".x"`
 * in the browser devtools. The check has been removed.
 *
 * Why keep this component at all?
 *   - Backwards compat with `(backoffice)/layout.tsx` which wraps in it.
 *   - Future: role-based UI rendering can read `localStorage.mts_auth`
 *     (the user profile blob) to hide/show menu items per role. That is
 *     a UX concern, not auth — the backend enforces real permissions.
 *
 * If you need conditional rendering by role, read `localStorage.mts_auth`
 * and use `parsed.roleKey` (canonical role id like "super_admin", "admin",
 * "officer", etc.) — see auth.ts for the mapping.
 */
export default function RouteGuard({ children }: Readonly<RouteGuardProps>) {
  // Render children directly. Middleware has already verified the cookie
  // by the time this component mounts. If the cookie was missing, the
  // user was redirected to /login server-side and this code never ran.
  return <>{children}</>;
}
