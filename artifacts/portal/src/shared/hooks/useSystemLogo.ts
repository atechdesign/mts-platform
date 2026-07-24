"use client";

// System logo from admin System Settings (GET /api/system-config/system_settings
// — public read, same source the admin's useDynamicLogo consumes). Returns the
// configured base64 logo, or null while loading / when none is configured so
// callers can fall back to the bundled static asset.
import { useEffect, useState } from "react";

export function useSystemLogo(): string | null {
  const [logo, setLogo] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/system-config/system_settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        const b64 = String(d.logoBase64 || "");
        if (b64.startsWith("data:image/")) setLogo(b64);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return logo;
}
