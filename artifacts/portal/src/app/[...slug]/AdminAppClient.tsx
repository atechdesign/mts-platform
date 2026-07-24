"use client";

import { useEffect } from "react";
// The admin app's full bundle. This is the original Vite/Wouter SPA preserved
// intact under admin-app/src/. We import it here so that Next.js' dynamic()
// can code-split it into its own client chunk (ssr:false).
// (touch: force-rebuild trigger when admin-app/src changes don't HMR.)
import AdminApp from "@admin/App";
// NOTE: `@admin/index.css` is intentionally NOT imported here. It is imported
// eagerly by the route modules that mount this component (HomePageClient.tsx
// and [...slug]/page.tsx) so the stylesheet is in <head> before first paint.
// Importing it inside this ssr:false chunk made it inject late and caused
// intermittent unstyled panels (bg-slate-50 / bg-muted) until a hard reload.

export default function AdminAppClient() {
  // The admin app expects its host to provide the same set of guarantees as
  // index.html in the original Vite project (a `#root` element, fonts, etc.).
  // Next.js renders into the body via the App Router, so the admin App
  // component renders inline here — no separate root. Wouter handles routing
  // internally via the `/admin` base set inside admin-app/src/App.tsx.
  useEffect(() => {
    // Set body background to match the admin's expected light/dark surface.
    const prev = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "#f8faff";
    return () => {
      document.body.style.backgroundColor = prev;
    };
  }, []);

  return <AdminApp />;
}
