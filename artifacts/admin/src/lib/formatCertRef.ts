/**
 * Display formatter for cert / obligation / permit reference numbers
 * stored in `certDocNumber` (and the equivalent fields on permits +
 * concession documents).
 *
 * History: until 2026-05-27 the SignedCertUploadModal rendered a
 * hard-coded "/ກສອ" suffix next to the input and every display site
 * appended "/ກສອ" to the stored value. Officers wanted full control
 * over the printed ref (different agencies, different suffixes), so
 * the auto-append was removed. This helper provides backward
 * compatibility: legacy rows that stored just the numeric part
 * ("0312") still render as "0312/ກສອ", while new rows that already
 * carry the suffix ("0312/ກສອ", "0312/XYZ") render as-is.
 *
 * The heuristic — "value contains a slash" — is intentionally simple.
 * It catches every modern entry (which the modal hint nudges officers
 * toward) and leaves only purely-numeric legacy rows in the
 * auto-append branch.
 */
const DEFAULT_AGENCY_SUFFIX = "ກສອ";

export function formatCertRef(
  value: string | null | undefined,
  options?: { defaultSuffix?: string },
): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "";
  // Already qualified (any slash anywhere) → user-controlled, render as-is.
  if (trimmed.includes("/")) return trimmed;
  // Legacy bare number → append default agency code for backward compat.
  const suffix = options?.defaultSuffix ?? DEFAULT_AGENCY_SUFFIX;
  return `${trimmed}/${suffix}`;
}
