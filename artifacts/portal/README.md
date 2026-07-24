# mts-unified

Unified MTS frontend that merges two upstream projects:

| Source | Provides | Now lives at |
|---|---|---|
| `mts-portal-production` (Next.js 15) | Landing, `/login`, `/register` | `src/app/page.tsx`, `src/app/login`, `src/app/register` |
| `MTS \| Web Admin Portal` / `apps/web` (Vite + Wouter) | Full admin portal (~150 pages) | `admin-app/src/`, mounted under `/admin/*` |

## Routing model

Next.js handles the outer shell and authentication pages. Everything under
`/admin/*` is a **catch-all route** (`src/app/admin/[[...slug]]/page.tsx`)
that mounts the original Wouter SPA in a client-only boundary. Wouter handles
all sub-route navigation internally, so the existing pages keep working with
no rewrite.

```
/                          → Landing (Next.js, Server Component)
/login                     → Login   (Next.js, MUI)
/register                  → Register (Next.js, MUI)
/admin                     → Admin SPA (Wouter, mounted client-side)
/admin/dashboard           →   ↳ Wouter route
/admin/company-management  →   ↳ Wouter route
/admin/<anything>          →   ↳ Wouter route
/api/v1/auth/login         → Mock auth endpoint
/api/v1/*                  → Mock catch-all (returns empty success)
```

## Auth flow (mocked)

1. Landing page → "Get Started" → `/login`
2. User submits any credentials → `POST /api/v1/auth/login` returns a fake
   JWT pair and sets an `mts_auth` cookie.
3. Client stores the token in `localStorage` under both `auth_token` and
   `mts_auth` (the key the admin app reads on mount).
4. Client navigates to `/admin`. Next.js renders the catch-all, the admin
   client chunk loads, the Wouter app reads `mts_auth` from `localStorage`,
   and renders the full portal.

There is **no real backend**. All admin-side `useQuery` calls hit the mock
catch-all and receive empty success payloads — most pages will render their
loading/empty states. To wire a real backend, replace the route handlers in
`src/app/api/` (or proxy via `next.config.ts` rewrites).

## Stack notes

- **Two UI libraries coexist**: MUI (landing/login/register) and shadcn/ui +
  Radix UI (admin). They don't fight because they target different DOM
  subtrees and both use Tailwind v4.
- **Tailwind v4** throughout. Theme tokens are defined in
  `src/shared/styles/globals.css` (`@theme {…}`) and `admin-app/src/index.css`.
- **TanStack Query** powers admin data fetching. **Redux** powers the
  landing/login state.
- Admin-side imports use the `@admin/*` path alias (mapped to
  `admin-app/src/*`). Next.js code uses `@/*` (mapped to `src/*`).

## Local dev

```bash
npm install     # or pnpm install
npm run dev     # starts on http://localhost:3000
```

Visit:
- `http://localhost:3000/` → landing page
- `http://localhost:3000/login` → log in with any email + 8-char password
- After login → `http://localhost:3000/admin` → admin portal

## Differences from the two source projects

What was changed during the merge (everything else is byte-identical):

1. **`admin-app/src/`**: All `@/...` imports rewritten to `@admin/...` to
   avoid colliding with the Next.js `@/` alias. Vite-only references
   replaced:
   - `import.meta.env.BASE_URL` → `"/admin/"`
   - `import.meta.env.VITE_MTS_API_BASE` → `process.env.NEXT_PUBLIC_MTS_API_BASE`
2. **`src/shared/hooks/auth.ts`**: After successful login, redirects to
   `/admin` (was `/dashboard`) and writes `mts_auth` to localStorage in the
   shape the admin app expects.
3. **`tailwind.config.js`**: `content` array extended to scan `admin-app/src`.
4. **`tsconfig.json`**: Added `@admin/*` path alias.
5. **`next.config.ts`**: Added `@admin` webpack alias and Node-only fallback
   stubs (`fs`, `path`, `crypto` → `false`) for browser-only admin deps.
6. **`postcss.config.js`**: Replaced legacy v3 plugin set with
   `@tailwindcss/postcss` so it agrees with `postcss.config.mjs`.
7. **`package.json`**: Merged dependency sets. React 18 retained for MUI v6
   compatibility (admin's pnpm catalog wanted React 19; both work in
   practice).

## Known gaps / next steps

See [`MIGRATION.md`](./MIGRATION.md) for the full punch list.

- No real API — pages that require live data will show loading/empty states.
- Admin uses Wouter not Next.js routing — no SSR/SEO benefit on `/admin/*`.
  Migrate page-by-page to native Next.js routes if SSR matters.
- No CI / lint cleanup — many warnings in the admin source remain.
- The original `(backoffice)` route group from `mts-portal-production` is
  retained but unreachable; delete it when you're sure you don't need it.
