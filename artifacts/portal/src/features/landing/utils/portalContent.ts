import type { PortalLocalizedFeature } from "@/shared/types/landingPage";

type TextValue = string | number | null | undefined;

export function isEnglish(language: string | undefined): boolean {
  return language?.toLowerCase().startsWith("en") ?? false;
}

function normalizeText(value: TextValue): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

export function localizedText(
  language: string | undefined,
  lo: TextValue,
  en: TextValue,
  fallback: string,
): string {
  const primary = isEnglish(language) ? en : lo;
  const secondary = isEnglish(language) ? lo : en;
  return normalizeText(primary) || normalizeText(secondary) || fallback;
}

export function localizedFeatureText(
  language: string | undefined,
  feature: PortalLocalizedFeature,
  fallback: string,
): string {
  return localizedText(language, feature.lo, feature.en, fallback);
}

export function formatPortalNumber(value: TextValue): string {
  const normalized = normalizeText(value);
  if (!normalized) return "0";
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) return normalized;
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function formatKipCompact(value: TextValue): string {
  const normalized = normalizeText(value);
  if (!normalized) return "0 ₭";
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) return `${normalized} ₭`;
  return `${new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(numeric)} ₭`;
}

export function cleanOnlineSupport(value: TextValue): string {
  const normalized = normalizeText(value);
  if (!normalized) return "0";
  return normalized.replace(/available/gi, "").trim();
}

export function normalizeSocialUrl(value: TextValue): string {
  const normalized = normalizeText(value);
  if (!normalized) return "";
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return normalized;
  }
  if (normalized.startsWith("@")) {
    return `https://line.me/R/ti/p/${encodeURIComponent(normalized)}`;
  }
  return `https://${normalized}`;
}
