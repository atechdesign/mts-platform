import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { assetUrl } from "@admin/lib/assetUrl";
import mtsLogoAsset from "@admin/assets/mts-logo.png";

const mtsLogoPath = assetUrl(mtsLogoAsset);

const QUERY_KEY = ["/api/system-config/system_settings"];
const EVENT = "system-settings-changed";
const API_URL = "/api/system-config/system_settings";

/**
 * Validate that a value can actually be rendered as an <img src=…>.
 * Empty strings, whitespace, and obvious garbage all return false so
 * we never show a broken-image icon in the sidebar.
 */
function isValidLogoSrc(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const trimmed = v.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  );
}

export function useDynamicLogo(): string {
  const qc = useQueryClient();

  const { data } = useQuery<{ logoBase64?: string } | null>({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const res = await fetch(API_URL, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // 5 min — logo rarely changes
    retry: false,
  });

  // Re-fetch when another component fires the event
  useEffect(() => {
    const handler = () => {
      qc.invalidateQueries({ queryKey: QUERY_KEY });
    };
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
  }, [qc]);

  const logoBase64 = data?.logoBase64;
  return isValidLogoSrc(logoBase64) ? logoBase64 : mtsLogoPath;
}
