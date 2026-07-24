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
    .replace(/[​-‍﻿]/g, "")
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

/**
 * Aggressive normalization for matching company / proper-noun names whose
 * formatting varies between data sources.
 *
 * Real-world case this exists for: the same company is stored as
 *   companies.name_lao  = "ບໍລິສັດ ບໍ່ຄຳ ຄຳເກີດແສນອຸດົມ ຈຳກັດ"          (master)
 *   quota_sales.company_name = "ບໍລິສັດ ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ"  (operational)
 *
 * /quota-management displays the operational variant; when a user copies that
 * value into the /resource-calculation/create search box, a plain substring
 * match against the master row fails because of the differing whitespace,
 * hyphen, and suffix. Stripping those characters lets the shared *shape* of
 * the name match in either direction.
 *
 * On top of `normalizeSearchText` (NFKC + zero-width strip + lowercase) this:
 *  - removes ALL whitespace (not just collapses)
 *  - removes connecting punctuation: -, –, —, _, ., ·, /, ,
 *
 * Use via `compactIncludes` rather than calling `.includes` directly —
 * `compactIncludes` enforces a minimum length so short queries don't degenerate
 * into "matches everything".
 */
export function compactNormalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[​-‍﻿]/g, "")
    .replace(/[\s\-–—_.·/,]+/g, "")
    .toLowerCase();
}

/**
 * Bidirectional compact-substring match — returns true if either side embeds
 * the other after `compactNormalize`. Bidirectional because the user-pasted
 * query may be LONGER than the master name (operational variant has extra
 * suffix "ຜູ້ດຽວ") OR shorter (user typed just part of the name).
 *
 * `minLength` guards against degenerate short queries matching everything;
 * defaults to 6 which is roughly two short Lao syllables.
 */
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
