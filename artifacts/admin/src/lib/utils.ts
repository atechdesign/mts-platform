import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a number with thousand separators, e.g. 15000 → "15,000".
 * - Shows up to `maxDecimals` decimals only when present (no forced ".00").
 * - Preserves 0 (returns "0", not the fallback).
 * - Returns `fallback` for null / undefined / "" / non-numeric input.
 *
 * Use for quantities, areas, weights, volumes, counts, and money amounts.
 * Do NOT use for years, IDs, TINs, phone numbers, codes, or map coordinates.
 */
export function formatNumber(
  value: number | string | null | undefined,
  options: { maxDecimals?: number; fallback?: string } = {},
): string {
  const { maxDecimals = 2, fallback = "—" } = options;
  if (value === null || value === undefined || value === "") return fallback;
  const n =
    typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) return typeof value === "string" ? value : fallback;
  return n.toLocaleString("en-US", { maximumFractionDigits: maxDecimals });
}
