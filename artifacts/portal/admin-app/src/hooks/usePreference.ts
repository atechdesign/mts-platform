import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

// allowed: usePreference fast-paint cache — all keys under mts_pref_* are write-through caches
// for /api/user-preferences/:key. localStorage is only the "no-flash" layer.
const LS_PREFIX = "mts_pref_";
const PREFERENCE_CHANGE_EVENT = "mts-preference-changed";

type PreferenceChangeDetail = {
  key: string;
};

function readCache<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(LS_PREFIX + key); // allowed: usePreference fast-paint cache
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeCache<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value)); // allowed: usePreference fast-paint cache
  } catch {
    /* quota exceeded — drop silently */
  }
}

function emitPreferenceChange(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent<PreferenceChangeDetail>(PREFERENCE_CHANGE_EVENT, {
        detail: { key },
      }),
    );
  } catch {
    /* ignore browsers that cannot construct CustomEvent */
  }
}

function isPreferenceChangeForKey(event: Event, key: string): boolean {
  return (event as CustomEvent<PreferenceChangeDetail>).detail?.key === key;
}

interface UsePreferenceOpts {
  /** When true, do not sync to server (use only as ephemeral local cache). */
  localOnly?: boolean;
}

/**
 * Hybrid storage hook:
 *   - First paint reads localStorage cache (no flash).
 *   - On mount, queries /api/user-preferences/:key; if differs, updates cache.
 *   - On setValue: writes cache + PUT /api/user-preferences/:key.
 *   - Cross-tab sync via storage event.
 */
export function usePreference<T>(
  key: string,
  defaultValue: T,
  opts: UsePreferenceOpts = {},
): [T, (next: T) => void, { isLoading: boolean }] {
  const [value, setValue] = useState<T>(() => readCache(key, defaultValue));
  const qc = useQueryClient();

  const { data, isLoading } = useQuery<{ data: T | null }>({
    queryKey: ["/api/user-preferences", key],
    queryFn: async () => {
      const res = await fetch(`/api/user-preferences/${encodeURIComponent(key)}`, {
        credentials: "include",
      });
      if (!res.ok) return { data: null };
      return res.json();
    },
    enabled: !opts.localOnly,
    staleTime: 60_000,
  });

  // Sync server → local
  useEffect(() => {
    if (opts.localOnly) return;
    if (data?.data == null) return;
    const cached = readCache<T>(key, defaultValue);
    if (JSON.stringify(cached) !== JSON.stringify(data.data)) {
      writeCache(key, data.data);
      setValue(data.data);
      emitPreferenceChange(key);
    }
  }, [data, key, defaultValue, opts.localOnly]);

  // Cross-tab sync via storage event; same-tab sync via custom event.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== LS_PREFIX + key) return;
      setValue(readCache(key, defaultValue));
    }
    function onPreferenceChange(e: Event) {
      if (!isPreferenceChangeForKey(e, key)) return;
      setValue(readCache(key, defaultValue));
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener(PREFERENCE_CHANGE_EVENT, onPreferenceChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(PREFERENCE_CHANGE_EVENT, onPreferenceChange);
    };
  }, [key, defaultValue]);

  const set = useCallback(
    (next: T) => {
      writeCache(key, next);
      setValue(next);
      emitPreferenceChange(key);
      if (!opts.localOnly) {
        void fetch(`/api/user-preferences/${encodeURIComponent(key)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ data: next }),
        })
          .then((res) => {
            if (res.ok) {
              qc.invalidateQueries({ queryKey: ["/api/user-preferences", key] });
            }
          })
          .catch(() => { /* swallow — local cache is source of truth in the UI */ });
      }
    },
    [key, opts.localOnly, qc],
  );

  return [value, set, { isLoading }];
}
