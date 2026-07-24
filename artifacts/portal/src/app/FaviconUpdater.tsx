"use client";

// Keeps the browser-tab favicon in sync with the logo configured in the
// admin's System Settings. The logo is drawn onto a canvas with rounded
// corners (app-icon style) and swapped into every icon <link>. Renders
// nothing; mounted once from the root layout so every portal page gets it.
import { useEffect } from "react";
import { useSystemLogo } from "@/shared/hooks/useSystemLogo";

export default function FaviconUpdater(): null {
  const logo = useSystemLogo();

  useEffect(() => {
    if (!logo) return;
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
        /* keep the static favicon on any canvas failure */
      }
    };
    img.src = logo;
  }, [logo]);

  return null;
}
