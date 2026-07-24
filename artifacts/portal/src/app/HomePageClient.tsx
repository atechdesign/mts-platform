"use client";

// Admin design-system stylesheet — the public landing and the admin SPA both
// live in the admin-app bundle, so its Tailwind/theme must be in <head> before
// paint. globals.css sets the body font/background as UNLAYERED `!important`
// rules, which win over this file's `@layer base` body rules.
import "@admin/index.css";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { isWebsiteView, subscribeViewChange } from "@admin/lib/portalView";

function Spinner() {
  return (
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
  );
}

// Same dynamic admin chunk used by the root catch-all ([...slug]) — re-using it
// here keeps a single bundle for the whole admin SPA whether the user lands on
// `/` (logged-in) or a deep link like `/company-management`.
const AdminApp = dynamic(() => import("./[...slug]/AdminAppClient"), {
  ssr: false,
  loading: Spinner,
});

// Public marketing landing — the admin-app's LandingPage is now the portal's
// public home page. Its "Sign in" surfaces route to the portal's /login page.
const AdminLanding = dynamic(
  () => import("@admin/pages/PortalLanding").then((m) => m.PortalLanding),
  { ssr: false, loading: Spinner },
);

/**
 * Public landing OR admin portal — decided client-side from the URL.
 *
 *   /                           → public marketing landing
 *   /?module=overview           → admin portal mounted at root (post-login)
 *   /?module=quota-management   → admin portal, Wouter routes to /quota-management
 *
 * The decision is live, not just initial: the profile menus on both surfaces
 * toggle between them with `history.pushState` + a view-change event (see
 * admin-app/src/lib/portalView.ts), so this component re-reads the URL and
 * swaps chunks in place. No document load means no lost session — the user
 * stays signed in, scoped to the same company, in both directions.
 */
export default function HomePageClient() {
  // Resolve synchronously from window.location on first client render so we
  // never flash a blank page. On the server `window` is undefined →
  // isWebsiteView() is false there, so default to the public landing.
  const [showAdmin, setShowAdmin] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return !isWebsiteView();
  });

  useEffect(() => {
    const sync = () => setShowAdmin(!isWebsiteView());
    sync();
    return subscribeViewChange(sync);
  }, []);

  return showAdmin ? <AdminApp /> : <AdminLanding />;
}
