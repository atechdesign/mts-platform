"use client";

// Admin design-system stylesheet (the SPA's Tailwind v4 build + shadcn theme).
// Imported here at the EAGER route boundary — NOT inside the ssr:false
// AdminAppClient chunk — so it lands in <head> before first paint. When it
// lived in the lazy chunk it was injected after the page had already painted,
// so on some loads utilities like `bg-slate-50` / `bg-muted` had no stylesheet
// yet and the gray stat panels rendered flat until a hard reload.
import "@admin/index.css";
import dynamic from "next/dynamic";

/**
 * Root catch-all → mounts the admin SPA for any non-root, non-specific path
 * (e.g. /company-management, /reports, /quota-management) so direct loads and
 * refreshes work without the old `/admin` prefix.
 *
 * The SPA's Wouter base is "" at the root (see admin-app/src/App.tsx
 * `getWouterBase` — it only returns "/admin" when the path starts with
 * /admin), so all internal links/URLs are clean: `/company-management`, etc.
 *
 * `/` itself is handled by app/page.tsx → HomePageClient (landing for guests,
 * SPA for logged-in users). Specific Next routes (/login, /register,
 * /dashboard, ...) take precedence over this catch-all.
 */
const AdminApp = dynamic(() => import("./AdminAppClient"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(135deg, #1e1b4b 0%, #272463 50%, #312e81 100%)",
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          border: "3px solid rgba(255,255,255,0.3)",
          borderTopColor: "#fff",
          borderRadius: "50%",
          animation: "spin 1s linear infinite",
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  ),
});

export default function PortalCatchAllPage() {
  return <AdminApp />;
}
