/**
 * useReadStatus — frontend-only "read/unread" tracking per module.
 * ─────────────────────────────────────────────────────────────────────
 * Stores a Set of seen item IDs in localStorage, keyed by module
 * ("calculations" | "permits"). Designed to power the sidebar
 * notification badges and the row-level "NEW" pill on the
 * resource-calculation and e-permit list pages without requiring any
 * `is_read` column in the database.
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
 * All instances of the hook receive a re-render via a window
 * CustomEvent whenever any consumer calls markRead / clearAll.
 */

import { useEffect, useMemo, useState, useCallback } from "react";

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

const STORAGE_PREFIX = "mts_read_status_";
const EVENT_NAME = "mts-read-status-changed";

function storageKey(mod: ReadStatusModule): string {
  return `${STORAGE_PREFIX}${mod}`;
}

function readSeenSet(mod: ReadStatusModule): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey(mod)); // allowed: usePreference fast-paint cache — per-module read-status set
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map(String));
  } catch {
    return new Set();
  }
}

function writeSeenSet(mod: ReadStatusModule, set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem( // allowed: usePreference fast-paint cache — per-module read-status set
      storageKey(mod),
      JSON.stringify(Array.from(set)),
    );
    window.dispatchEvent(
      new CustomEvent(EVENT_NAME, { detail: { module: mod } }),
    );
  } catch {
    /* ignore quota errors */
  }
}

/** Imperative — usable outside React (e.g. inside a navigate callback). */
export function markItemRead(mod: ReadStatusModule, id: string | number): void {
  if (id === null || id === undefined || id === "") return;
  const seen = readSeenSet(mod);
  const key = String(id);
  if (seen.has(key)) return;
  seen.add(key);
  writeSeenSet(mod, seen);
}

/** Imperative bulk read check. */
export function isItemRead(
  mod: ReadStatusModule,
  id: string | number,
): boolean {
  if (id === null || id === undefined || id === "") return true;
  return readSeenSet(mod).has(String(id));
}

/** Imperative — count unread among a known list of IDs. */
export function getUnreadCount(
  mod: ReadStatusModule,
  ids: Array<string | number>,
): number {
  const seen = readSeenSet(mod);
  let n = 0;
  for (const id of ids) {
    if (id === null || id === undefined || id === "") continue;
    if (!seen.has(String(id))) n += 1;
  }
  return n;
}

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
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail || detail.module === mod) {
        setTick((t) => t + 1);
      }
    };
    window.addEventListener(EVENT_NAME, handler);
    // Cross-tab sync — localStorage `storage` event fires on other tabs only,
    // but we listen anyway in case the user has multiple windows open.
    const storageHandler = (e: StorageEvent) => {
      if (e.key === storageKey(mod)) setTick((t) => t + 1);
    };
    window.addEventListener("storage", storageHandler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      window.removeEventListener("storage", storageHandler);
    };
  }, [mod]);

  const seen = useMemo(() => {
    // tick dependency forces a fresh read on every event
    void tick;
    return readSeenSet(mod);
  }, [mod, tick]);

  const isRead = useCallback(
    (id: string | number) => {
      if (id === null || id === undefined || id === "") return true;
      return seen.has(String(id));
    },
    [seen],
  );

  const markRead = useCallback(
    (id: string | number) => {
      markItemRead(mod, id);
    },
    [mod],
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
