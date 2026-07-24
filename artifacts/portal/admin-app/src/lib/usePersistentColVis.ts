import { usePreference } from "@admin/hooks/usePreference";

/**
 * useState replacement that mirrors the column-visibility object in
 * user_preferences[col_vis.<storageKey>] (DB) with localStorage cache
 * under mts_pref_col_vis.<storageKey>, so toggles survive page refresh,
 * navigation, and are synced across devices.
 *
 * Missing keys in saved state fall back to `fallback` so adding a new
 * column later doesn't leave it stuck invisible for users who saved old state.
 *
 * Signature is backward-compatible: [state, setState] tuple.
 */

// One-time migration: sweep old bare storageKey entries → drop them.
// The new mts_pref_col_vis.* keys will be written fresh by usePreference.
// allowed: one-time legacy cleanup — sweeps old col_vis keys migrated to usePreference
if (typeof window !== "undefined") {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) { // allowed: one-time legacy cleanup
      const k = localStorage.key(i); // allowed: one-time legacy cleanup
      if (
        k &&
        (k.startsWith("mts_quota_") ||
          k.startsWith("mts_resource_calc_") ||
          k.startsWith("mts_col_vis_")) &&
        !k.startsWith("mts_pref_")
      ) {
        localStorage.removeItem(k); // allowed: one-time legacy cleanup
      }
    }
  } catch {
    /* ignore */
  }
}

export function usePersistentColVis<T extends Record<string, boolean>>(
  storageKey: string,
  fallback: T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [saved, setSaved] = usePreference<T>(
    `col_vis.${storageKey}`,
    fallback,
  );

  // Merge saved state with fallback so new columns added after user saved
  // their preferences are visible by default.
  const merged: T = { ...fallback };
  if (saved && typeof saved === "object") {
    for (const k of Object.keys(saved)) {
      if (k in merged) (merged as Record<string, boolean>)[k] = Boolean((saved as Record<string, boolean>)[k]);
    }
  }

  const setState = (next: T | ((prev: T) => T)) => {
    if (typeof next === "function") {
      setSaved((next as (p: T) => T)(merged));
    } else {
      setSaved(next);
    }
  };

  return [merged, setState];
}
