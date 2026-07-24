/**
 * Normalize a string for substring search comparisons.
 *
 * Handles common reasons a "looks-the-same" search query fails to match:
 *  - Unicode form differences (NFC vs. NFD vs. compatibility forms) — e.g. Lao
 *    text pasted from different sources can render identically but compare as
 *    different code-point sequences.
 *  - Invisible / formatting characters: zero-width space, zero-width
 *    non/joiner, BOM.
 *  - Inconsistent whitespace (multiple spaces, tabs, NBSPs collapsed to a
 *    single regular space).
 *  - Letter case (everything is lowercased).
 *
 * Use this for BOTH the user's search query and each row's field value before
 * calling `.includes()` so the comparison is symmetric.
 */
export function normalizeSearchText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Convenience: returns true if `haystack` contains `needle` after both are
 * normalized via `normalizeSearchText`. Empty or whitespace-only `needle`
 * always returns true (i.e. matches everything) so callers can use it as a
 * predicate without an explicit early-return.
 */
export function searchTextIncludes(
  haystack: unknown,
  needle: unknown,
): boolean {
  const n = normalizeSearchText(needle);
  if (!n) return true;
  return normalizeSearchText(haystack).includes(n);
}

export function compactNormalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\s\-–—_.·/,]+/g, "")
    .toLowerCase();
}

export function compactIncludes(
  haystack: unknown,
  needle: unknown,
  minLength = 6,
): boolean {
  const n = compactNormalize(needle);
  if (n.length < minLength) return false;
  const h = compactNormalize(haystack);
  if (h.length < minLength) return false;
  return h.includes(n) || n.includes(h);
}
