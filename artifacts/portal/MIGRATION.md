# MIGRATION.md

How to evolve `mts-unified` after the initial scaffold. The current setup
**wraps** the Wouter-based admin SPA inside a Next.js catch-all route. Every
admin page works without rewrite, but you give up SSR/SEO and pay a single
large client bundle on first load of `/admin/*`.

This doc covers two paths:

1. [Wire a real backend](#1-wire-a-real-backend) — quickest unlock.
2. [Migrate admin pages to native Next.js routes](#2-migrate-admin-pages-to-native-nextjs-routes) — the long-term play if SSR/SEO matter for any admin pages.

---

## 1. Wire a real backend

The mock API lives at `src/app/api/`. Two ways to replace it:

### A. Proxy via `next.config.ts` rewrites (recommended)

Delete (or move) the mock route handlers and add a rewrite:

```ts
// next.config.ts
async rewrites() {
  return [
    {
      source: "/api/:path*",
      destination: "https://api.mts.example/:path*", // your backend
    },
  ];
}
```

Pros: zero code in `src/app/api/`. Cons: same-origin only — cookies pass
through cleanly, but the backend must accept Lao mining auth.

### B. Forward each route handler

Keep the structure under `src/app/api/`, replace each handler's body with a
`fetch()` to the upstream backend.

### Auth

The current login handler (`src/app/api/v1/auth/login/route.ts`) returns a
fake token. Replace it with a real call. Make sure the response shape stays
the same (`{ data: { access_token, refresh_token, user } }`) so
`src/shared/hooks/auth.ts` keeps working without changes.

---

## 2. Migrate admin pages to native Next.js routes

You only need to do this for pages where you want server rendering, SEO, or
streaming. For internal dashboards, the wrap approach is usually fine —
don't migrate just for the sake of it.

### Per-page checklist

For each admin page, e.g. `admin-app/src/pages/CompanyManagementPage.tsx`:

1. **Pick a Next.js URL.** The Wouter route `path="/company-management"` has
   been served at `/admin/company-management` via the catch-all. Decide where
   the native route should live. Common pattern: keep the same URL by
   placing the file at `src/app/admin/company-management/page.tsx`.
2. **Create the file** as a Server Component if possible:
   ```tsx
   // src/app/admin/company-management/page.tsx
   import dynamic from "next/dynamic";
   const CompanyManagementPage = dynamic(
     () => import("@admin/pages/CompanyManagementPage").then((m) => ({
       default: m.CompanyManagementPage,
     })),
     { ssr: false } // flip to true once the page is SSR-safe
   );
   export default function Page() {
     return <CompanyManagementPage />;
   }
   ```
3. **Wrap in the admin shell.** The Wouter app puts every page inside
   `<Layout>`. To get the same sidebar/topbar in Next.js, create
   `src/app/admin/layout.tsx`:
   ```tsx
   "use client";
   import { Layout } from "@admin/pages/Layout";
   export default function AdminLayout({ children }: { children: React.ReactNode }) {
     return <Layout>{children}</Layout>;
   }
   ```
   Once this exists, **the catch-all stops getting hit for routes that have
   their own page file** — Next.js prefers the more specific route. Wouter
   routes still work for everything you haven't migrated, because the
   catch-all picks them up.
4. **Replace Wouter primitives** in the page itself (only the page — leave
   internal components alone if they use Wouter):
   - `import { useLocation } from "wouter"` →
     `import { usePathname, useRouter } from "next/navigation"`
   - `setLoc("/foo")` → `router.push("/admin/foo")`
   - `<Link href="/foo">` → `<Link href="/admin/foo">` (use `next/link`)
5. **Convert `:id` params.** Wouter `useRoute("/company/:id")` becomes Next's
   dynamic segments — file at `src/app/admin/company/[id]/page.tsx`,
   read via `useParams()`.
6. **Test side-by-side.** Visit `/admin/company-management` (now native) and
   confirm the page renders. The sidebar, which still links via Wouter
   internally, will trigger a full Next.js navigation when targeting a
   migrated route — that's expected.

### Order of attack

A pragmatic order if you decide to migrate everything:

1. **Top-level dashboards first.** OverviewPage, MofDashboardScreen,
   ExecDashboardPage, ProductionDashboardPage. These get the most SSR
   benefit.
2. **Public-ish pages.** Anything you might link to from outside the admin
   (printable certificates, e-permit documents).
3. **High-traffic CRUD.** CompanyManagementPage, ResourceCalculationPage —
   benefits from streaming and faster TTFB.
4. **Everything else.** Honestly, leave it on Wouter. The wrap approach is
   fine for low-traffic admin tooling.

### Things you'll hit

- `import.meta.env` — already replaced with `process.env.NEXT_PUBLIC_*` by the
  initial migration script. New code must use `process.env.NEXT_PUBLIC_*`.
- **`window` access at module scope** — wrap in `if (typeof window !== "undefined")` or move into `useEffect`.
- **Leaflet, jspdf, tesseract.js** — keep their pages as `dynamic(..., { ssr: false })`. They reference `window` / `document` at import time.
- **`localStorage`-based auth** — works under the hood, but consider moving
  to HTTP-only cookies for real production. The mock cookie is already
  in place; just make the admin code read from cookie via a server hook
  when you migrate Layout to a Server Component.

### Cleanup, eventually

When every admin page has been migrated:

1. Delete `src/app/admin/[[...slug]]/`.
2. Delete `admin-app/src/App.tsx` (the Wouter root) — the Next.js layout
   does its job now.
3. Move `admin-app/src/pages/*` into `src/app/admin/*` if you want a single
   `src/` tree, OR keep them under `admin-app/src/pages/*` and just import
   from there. The path alias still resolves.
4. Drop `wouter` from `package.json`.

---

## Common gotchas (cheat sheet)

| Symptom | Likely cause | Fix |
|---|---|---|
| `Module not found: @/foo` from inside `admin-app/` | A new file added with the wrong alias | Use `@admin/foo`, not `@/foo` |
| Hydration mismatch on `/admin/...` | Something in admin reads `window` during render | Confirm catch-all still uses `ssr: false`; if you migrated to a native route, wrap in `dynamic({ ssr: false })` |
| Tailwind classes from admin not applying on `/login` | Login is in `src/app/login/`, fine | If you used a class only defined by `tw-animate-css`, ensure it's imported in `globals.css` (currently only imported by `admin/index.css`) |
| `useQuery` data is empty | Hitting the catch-all mock | Either point `NEXT_PUBLIC_MTS_API_BASE` at a real backend, or add a specific route handler under `src/app/api/` |
| 404 on `/admin/something-new` | Catch-all only matches what Wouter has a Route for; if you haven't added a Wouter `<Route>`, the page won't render | Add a route in `admin-app/src/App.tsx` |
