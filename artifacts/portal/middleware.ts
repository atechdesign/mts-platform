import { NextRequest, NextResponse } from "next/server";

/**
 * Next.js middleware — Authentication gate for protected routes.
 *
 * This is the REAL auth gate for the portal. RouteGuard.tsx is a
 * UX-only client component (role-based rendering) and MUST NOT be
 * relied on for security — anyone can override localStorage in the
 * browser devtools.
 *
 * Strategy: check presence of the `mts_jwt` cookie set by mts-api-v3
 * on POST /api/auth/login. If absent, redirect to /login?returnUrl=...
 *
 * Why presence check only (no signature verify)?
 *   - The backend rejects invalid tokens on every API call. A forged
 *     cookie just buys the attacker a UI shell with no data.
 *   - Calling /api/auth/me from middleware would add ~50-200ms latency
 *     to every page navigation. Not worth it for a public-facing portal.
 *   - SameSite=Lax + httpOnly already blocks the easy attack vectors.
 *
 * The matcher excludes:
 *   - /api/*           — API routes handle their own auth
 *   - /_next/static    — Next.js static assets
 *   - /_next/image     — Next.js image optimizer
 *   - /favicon.ico     — favicon
 *   - /login           — login page itself (would cause redirect loop)
 *   - /register        — public registration flow
 *   - /document        — public document pages
 *   - /                — public landing page (handled by exact path check)
 *   - /images, /fonts  — static asset folders
 *   - common file extensions (svg, png, etc.) — public assets
 *
 * Everything else (including all `(backoffice)` routes and `/admin/*`
 * which mounts the Wouter SPA) requires the cookie.
 */

const PUBLIC_EXACT_PATHS = new Set<string>(["/", "/login", "/login/"]);

const PUBLIC_PREFIXES = [
  "/register",
  "/document",
  "/verify",
  "/forgot-password",
  "/reset-password",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Whitelist exact public paths (landing, login).
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // Whitelist public prefixes (register flow, public document pages).
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  // Auth check: presence of mts_jwt cookie set by mts-api-v3 on login.
  const token = request.cookies.get("mts_jwt")?.value;
  if (token) {
    return NextResponse.next();
  }

  // No cookie → redirect to the LANDING page (the standalone /login page was
  // removed; the landing renders the sign-in card inline). returnUrl lets the
  // inline login bounce back after a successful sign-in.
  const returnUrl = pathname + request.nextUrl.search;
  const loginUrl = new URL(
    `/?returnUrl=${encodeURIComponent(returnUrl)}`,
    request.url,
  );
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Run on everything EXCEPT api routes, Next.js internals, public
  // pages, and static asset folders/extensions. The login page is
  // explicitly excluded so the redirect target is reachable without
  // a cookie. Order in alternation does not matter for negative
  // lookaheads.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|login|register|document|verify|forgot-password|reset-password|images|fonts|mts-logo.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf|otf|map)$).*)",
  ],
};
