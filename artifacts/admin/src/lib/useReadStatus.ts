/**
 * useReadStatus — frontend-only "read/unread" tracking per module.
 * ─────────────────────────────────────────────────────────────────────
 * Backed by `user_preferences[read_status.<mod>]` (DB) with localStorage
 * cache under `mts_pref_read_status.<mod>` (managed by usePreference).
 * Stores a Set of seen item IDs, keyed by module ("calculations" | "permits"
 * | ...). Powers the sidebar notification badges and row-level "NEW" pill.
 *
 * Usage:
 *   const { isRead, markRead, unreadCount } =
 *     useReadStatus("calculations", listOfIds);
 *
 *   // in the row JSX:
 *   <tr className={isRead(row.id) ? "" : "bg-amber-50"} ... />
 *
 *   // on row click:
 *   markRead(row.id); navigate(...);
 *
 * Imperative helpers (usable outside React):
 *   markItemRead(mod, id)
 *   isItemRead(mod, id)
 *   getUnreadCount(mod, ids)
 */

import { useMemo, useCallback } from "react";
import { usePreference } from "@/hooks/usePreference";

export type ReadStatusModule =
  | "calculations"
  | "permits"
  | "concessions"
  | "sales"
  | "quotas"
  | "quota_annual"
  | "quota_sales"
  | "quota_declaration"
  | "companies"
  | "alerts"
  | "manifests"
  | "staff";

const LS_PREFIX = "mts_pref_";

// One-time migration: drop legacy mts_read_status_* keys
// allowed: one-time legacy cleanup — sweeps mts_read_status_* keys migrated to usePreference
if (typeof window !== "undefined") {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) { // allowed: one-time legacy cleanup
      const k = localStorage.key(i); // allowed: one-time legacy cleanup
      if (k?.startsWith("mts_read_status_")) {
        localStorage.removeItem(k); // allowed: one-time legacy cleanup
      }
    }
  } catch {
    /* ignore */
  }
}

function prefKey(mod: ReadStatusModule): string {
  return `${LS_PREFIX}read_status.${mod}`;
}

// ─── Imperative helpers (synchronous, read from LS cache) ───────────────────

function readSeenArray(mod: ReadStatusModule): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(prefKey(mod)); // allowed: usePreference fast-paint cache (read_status.*)
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(String);
  } catch {
    return [];
  }
}

function writeSeenArray(mod: ReadStatusModule, arr: string[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(prefKey(mod), JSON.stringify(arr)); // allowed: usePreference fast-paint cache (read_status.*)
  } catch {
    /* ignore quota errors */
  }
}

/** Imperative — usable outside React (e.g. inside a navigate callback). */
export function markItemRead(mod: ReadStatusModule, id: string | number): void {
  if (id === null || id === undefined || id === "") return;
  const arr = readSeenArray(mod);
  const key = String(id);
  if (arr.includes(key)) return;
  writeSeenArray(mod, [...arr, key]);
}

/** Imperative bulk read check. */
export function isItemRead(
  mod: ReadStatusModule,
  id: string | number,
): boolean {
  if (id === null || id === undefined || id === "") return true;
  return readSeenArray(mod).includes(String(id));
}

/** Imperative — count unread among a known list of IDs. */
export function getUnreadCount(
  mod: ReadStatusModule,
  ids: Array<string | number>,
): number {
  const arr = new Set(readSeenArray(mod));
  let n = 0;
  for (const id of ids) {
    if (id === null || id === undefined || id === "") continue;
    if (!arr.has(String(id))) n += 1;
  }
  return n;
}

// ─── React hook ─────────────────────────────────────────────────────────────

interface UseReadStatusReturn {
  isRead: (id: string | number) => boolean;
  markRead: (id: string | number) => void;
  unreadCount: number;
}

/**
 * React hook — re-renders whenever any consumer flips an ID for `mod`.
 * Pass the current list of IDs you care about so unreadCount stays
 * accurate without a separate useEffect on the caller side.
 */
export function useReadStatus(
  mod: ReadStatusModule,
  ids: Array<string | number> = [],
): UseReadStatusReturn {
  // Store the seen set as a string[] (JSON-serializable) in user_preferences
  const [seenArr, setSeenArr] = usePreference<string[]>(
    `read_status.${mod}`,
    [],
  );

  const seen = useMemo(() => new Set(seenArr), [seenArr]);

  const isRead = useCallback(
    (id: string | number) => {
      if (id === null || id === undefined || id === "") return true;
      return seen.has(String(id));
    },
    [seen],
  );

  const markRead = useCallback(
    (id: string | number) => {
      if (id === null || id === undefined || id === "") return;
      const key = String(id);
      if (seen.has(key)) return;
      setSeenArr([...seenArr, key]);
    },
    [seen, seenArr, setSeenArr],
  );

  const unreadCount = useMemo(() => {
    let n = 0;
    for (const id of ids) {
      if (id === null || id === undefined || id === "") continue;
      if (!seen.has(String(id))) n += 1;
    }
    return n;
  }, [seen, ids]);

  return { isRead, markRead, unreadCount };
}
