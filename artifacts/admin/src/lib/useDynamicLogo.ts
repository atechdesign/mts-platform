import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import mtsLogoPath from "@assets/mts-logo.png";

const QUERY_KEY = ["/api/system-config/system_settings"];
const EVENT = "system-settings-changed";
const API_URL = "/api/system-config/system_settings";

// One-time cleanup of legacy localStorage key
if (typeof window !== "undefined") {
  try { localStorage.removeItem("mts_system_settings"); } catch { /* ignore */ } // allowed: one-time legacy cleanup
}

export function useDynamicLogo(): string {
  const qc = useQueryClient();

  const { data } = useQuery<{ logoBase64?: string } | null>({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const res = await fetch(API_URL, { credentials: "include" });
      // THROW (don't `return null`) on HTTP errors. A returned null is cached as
      // a successful result for `staleTime`, which previously let a transient
      // failure (or a pre-public-endpoint 401 on the /login page) poison the
      // shared query cache and blank the logo everywhere for up to 5 min. An
      // error instead triggers `retry` and is never served as stale data.
      if (!res.ok) throw new Error(`system_settings HTTP ${res.status}`);
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // 5 min — logo rarely changes
    retry: 2, // ride out transient blips (large ~1MB payload, slow networks)
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    // Keep the last successfully-loaded settings on screen during a refetch or
    // error instead of flashing back to the placeholder logo.
    placeholderData: (prev) => prev,
  });

  // Re-fetch when another component (SystemSettingsPage) fires the event
  useEffect(() => {
    const handler = () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
    };
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, [qc]);

  const logoBase64 = data?.logoBase64;

  // Keep the browser-tab favicon in sync with the configured logo. Rounded
  // on a canvas so the tab icon matches the app-icon style; falls back to
  // the static favicon files when no logo is configured.
  useEffect(() => {
    if (logoBase64 && logoBase64.length > 0) applyRoundedFavicon(logoBase64);
  }, [logoBase64]);

  return logoBase64 && logoBase64.length > 0 ? logoBase64 : mtsLogoPath;
}

let lastFaviconSrc = "";
function applyRoundedFavicon(src: string): void {
  if (typeof document === "undefined" || src === lastFaviconSrc) return;
  lastFaviconSrc = src;
  const img = new Image();
  img.onload = () => {
    try {
      const size = 64;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const r = size * 0.22;
      ctx.beginPath();
      // rounded-rect clip (manual path — Safari roundRect support varies)
      ctx.moveTo(r, 0);
      ctx.lineTo(size - r, 0);
      ctx.arcTo(size, 0, size, r, r);
      ctx.lineTo(size, size - r);
      ctx.arcTo(size, size, size - r, size, r);
      ctx.lineTo(r, size);
      ctx.arcTo(0, size, 0, size - r, r);
      ctx.lineTo(0, r);
      ctx.arcTo(0, 0, r, 0, r);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, 0, 0, size, size);
      const url = c.toDataURL("image/png");
      document
        .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
        .forEach((l) => l.setAttribute("href", url));
    } catch {
      /* tainted canvas or draw failure — keep the static favicon */
    }
  };
  img.src = src;
}
