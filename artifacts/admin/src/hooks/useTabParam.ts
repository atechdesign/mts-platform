import { useEffect } from "react";
import { useSearchParams } from "wouter";

/**
 * Drive an active tab from the `?tab=<slug>` query param so tabs are
 * deep-linkable and survive browser Back/Forward.
 *
 * Behaviour:
 *  - reads the active tab from the URL (exact match against `slugs`)
 *  - `setTab(next)` writes the slug back with a history push, so Back/Forward
 *    step through the tabs the user visited
 *  - on first load (or an unknown / missing value) it normalises the URL to
 *    `slugs[0]` with `replace`, e.g. `/page` → `/page?tab=<first>`, without
 *    leaving the bare URL in history
 *
 * The slug values double as the tab keys, so a page can pass its existing
 * union-typed keys and keep every `tab === "..."` / `setTab("...")` call site
 * untouched. `slugs[0]` is the default tab.
 *
 * Pass a stable (module-level) array to keep referential identity.
 */
export function useTabParam<T extends string>(
  slugs: readonly T[],
  param = "tab",
): readonly [T, (next: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(param) ?? "";
  const idx = (slugs as readonly string[]).indexOf(raw);
  const active = (idx >= 0 ? slugs[idx] : slugs[0]) as T;

  const setTab = (next: T) => {
    const sp = new URLSearchParams(searchParams);
    sp.set(param, next);
    setSearchParams(sp); // push → own history entry
  };

  useEffect(() => {
    if (idx < 0) {
      const sp = new URLSearchParams(searchParams);
      sp.set(param, slugs[0]);
      setSearchParams(sp, { replace: true });
    }
    // Keyed on `idx` only: once normalised, idx flips to 0 and this no-ops,
    // so there is no update loop. searchParams/setSearchParams are stable
    // enough that re-running on their identity is unnecessary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  return [active, setTab] as const;
}
