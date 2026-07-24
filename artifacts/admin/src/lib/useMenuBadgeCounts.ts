/**
 * useMenuBadgeCounts
 * ─────────────────────────────────────────────────────────────
 * Notification badges for sidebar menu items, with **delta detection**:
 *
 *   ─ Backend reports a "raw count" of pending items per route.
 *   ─ When the user opens a page, we record `lastSeenCount = rawCount`.
 *   ─ The displayed badge = `rawCount - lastSeenCount` (only NEW items
 *     since the user's last visit). When delta ≤ 0, no badge shows.
 *   ─ If raw count later drops (e.g., a colleague handled some), we
 *     rebase `lastSeenCount` so the next increment is detected
 *     correctly.
 *
 * Result: badge appears only when something **new** comes in after
 * the user's last visit — not every render.
 *
 *   const { counts } = useMenuBadgeCounts();
 *   counts["/resource-calculation"]   // → { count: 2, tone: "amber" } only if 2 NEW
 *
 *   markBadgeSeen("/resource-calculation");        // user opened the page
 *   simulateNewRequest("/resource-calculation", 3); // mock: pretend 3 new arrived
 *   resetAllBadges();                   // wipe persistence (demo)
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { playNotificationSound } from "./notificationSettings";

/* ─────────────────────────────────────────────────────────────
   Lightweight read-status reader — mirrors apps/web/src/lib/useReadStatus.ts
   but kept inline to avoid a circular import. Both files use the same
   localStorage keys and event name, so they stay in sync.
───────────────────────────────────────────────────────────── */
const READ_STORAGE_PREFIX = "mts_read_status_";
const READ_EVENT_NAME = "mts-read-status-changed";
function readSeenSetSafe(mod: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(`${READ_STORAGE_PREFIX}${mod}`); // allowed: usePreference fast-paint cache (read_status.*)
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map(String));
  } catch {
    return new Set();
  }
}

export type BadgeTone = "red" | "amber" | "blue" | "emerald";

export interface BadgeInfo {
  count: number;
  tone: BadgeTone;
  /** Optional human-readable hint shown in tooltip */
  hint?: string;
}

export type MenuBadgeMap = Record<string, BadgeInfo>;

/* ─────────────────────────────────────────────────────────────
   Raw counts — what the system currently reports as pending.
   In production this comes from `/api/menu-badge-counts`.
   We use a `let` so demo helpers (simulateNewRequest) can mutate
   it; in production the API response replaces it on each refetch.
───────────────────────────────────────────────────────────── */
let RAW_BADGE_COUNTS: MenuBadgeMap = {
  "/resource-calculation": {
    count: 5,
    tone: "blue",
    hint: "ການຄຳນວນ ແລະ E-Permit ໃໝ່",
  },
};

function getRawCounts(): MenuBadgeMap {
  return RAW_BADGE_COUNTS;
}

/* ─────────────────────────────────────────────────────────────
   localStorage persistence — tracks the count the user already
   saw on each route. Anything beyond that is "new".
───────────────────────────────────────────────────────────── */
const SEEN_KEY = "mts_menu_badges_seen";
const SEEN_EVENT = "mts-menu-badges-seen";
/** Legacy key from the previous "cleared set" implementation. */
const LEGACY_CLEARED_KEY = "mts_menu_badges_cleared";

interface SeenRecord {
  /** The raw count value the user had visible the last time they opened this page. */
  lastSeenCount: number;
  /** ISO timestamp — useful for debugging / analytics. */
  lastSeenAt: string;
}
type SeenMap = Record<string, SeenRecord>;

function readSeen(): SeenMap {
  if (typeof window === "undefined") return {};
  try {
    // Migrate legacy "cleared set" format → new "seen map" format
    const legacy = localStorage.getItem(LEGACY_CLEARED_KEY); // allowed: one-time legacy cleanup
    if (legacy) {
      const arr: string[] = JSON.parse(legacy);
      const migrated: SeenMap = {};
      const raw = getRawCounts();
      for (const route of arr) {
        // Treat legacy clears as "seen at the current raw count" (best effort)
        migrated[route] = {
          lastSeenCount: raw[route]?.count ?? Number.MAX_SAFE_INTEGER,
          lastSeenAt: new Date().toISOString(),
        };
      }
      localStorage.setItem(SEEN_KEY, JSON.stringify(migrated)); // allowed: usePreference fast-paint cache (menu badge seen map)
      localStorage.removeItem(LEGACY_CLEARED_KEY); // allowed: one-time legacy cleanup
      return migrated;
    }
    const raw = localStorage.getItem(SEEN_KEY); // allowed: usePreference fast-paint cache (menu badge seen map)
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch (err) {
    console.warn("[useMenuBadgeCounts] failed to read seen map", err);
    return {};
  }
}

function writeSeen(map: SeenMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(map)); // allowed: usePreference fast-paint cache (menu badge seen map)
    window.dispatchEvent(new CustomEvent(SEEN_EVENT));
  } catch (err) {
    console.warn("[useMenuBadgeCounts] failed to write seen map", err);
  }
}

/**
 * Mark the current raw count of `route` as "seen" by the user.
 * Subsequent renders won't show a badge until a NEW item arrives
 * (i.e. raw count > lastSeenCount).
 */
export function markBadgeSeen(route: string): void {
  const raw = getRawCounts();
  const currentCount = raw[route]?.count ?? 0;
  const seen = readSeen();
  const prev = seen[route];
  // Idempotent: nothing changes if already at or above the current count
  if (prev && prev.lastSeenCount >= currentCount) return;
  seen[route] = {
    lastSeenCount: currentCount,
    lastSeenAt: new Date().toISOString(),
  };
  writeSeen(seen);
}

/** Backward-compat alias: previous code called this "clearBadge". */
export function clearBadge(route: string): void {
  markBadgeSeen(route);
}

/**
 * Demo helper: pretend `n` new pending items just came in for `route`.
 * Bumps the raw count and triggers a re-render across all consumers.
 *
 * Try in browser console:
 *   import("/src/lib/useMenuBadgeCounts.ts")
 *     .then(m => m.simulateNewRequest("/resource-calculation", 5));
 */
export function simulateNewRequest(route: string, n: number = 1): void {
  const current = RAW_BADGE_COUNTS[route];
  if (!current) {
    console.warn(`[simulateNewRequest] unknown route: ${route}`);
    return;
  }
  RAW_BADGE_COUNTS = {
    ...RAW_BADGE_COUNTS,
    [route]: { ...current, count: current.count + n },
  };
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SEEN_EVENT));
  }
}

/** Wipe seen-state and restore original raw counts (demo/debug). */
export function resetAllBadges(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SEEN_KEY); // allowed: usePreference fast-paint cache (menu badge seen map)
  localStorage.removeItem(LEGACY_CLEARED_KEY); // allowed: one-time legacy cleanup
  // Restore the original mock counts (for demo)
  RAW_BADGE_COUNTS = {
    "/resource-calculation": {
      count: 5,
      tone: "blue",
      hint: "ການຄຳນວນ ແລະ E-Permit ໃໝ່",
    },
  };
  window.dispatchEvent(new CustomEvent(SEEN_EVENT));
}

/* ─────────────────────────────────────────────────────────────
   Compose: raw counts × seen map → effective (delta) badge map
───────────────────────────────────────────────────────────── */
function composeEffectiveCounts(): MenuBadgeMap {
  const raw = getRawCounts();
  const seen = readSeen();
  const result: MenuBadgeMap = {};
  let mutatedSeen = false;

  for (const [route, info] of Object.entries(raw)) {
    if (!info) continue;
    const rec = seen[route];
    const lastSeenCount = rec?.lastSeenCount ?? 0;

    // Raw count dropped below what the user last saw (someone else handled
    // items). Rebase so the next increment is detected correctly.
    if (info.count < lastSeenCount) {
      seen[route] = {
        lastSeenCount: info.count,
        lastSeenAt: new Date().toISOString(),
      };
      mutatedSeen = true;
      continue; // no badge — there's nothing new
    }

    const delta = info.count - lastSeenCount;
    if (delta <= 0) continue;
    result[route] = { ...info, count: delta };
  }

  if (mutatedSeen) {
    // Persist rebases (without firing another event — we're already in compose)
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); // allowed: usePreference fast-paint cache (menu badge seen map)
      } catch (err) {
        console.warn("[useMenuBadgeCounts] failed to persist rebase", err);
      }
    }
  }
  return result;
}

interface UseMenuBadgeCountsResult {
  counts: MenuBadgeMap;
  totalUnread: number;
  totalCritical: number;
  isLoading: boolean;
}

const QUERY_KEY = ["/api/menu-badge-counts"] as const;

export function useMenuBadgeCounts(): UseMenuBadgeCountsResult {
  const queryClient = useQueryClient();
  const [badgeQueryEnabled, setBadgeQueryEnabled] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setBadgeQueryEnabled(true), 1_500);
    return () => window.clearTimeout(id);
  }, []);

  const { data, isLoading } = useQuery<MenuBadgeMap>({
    queryKey: QUERY_KEY,
    enabled: badgeQueryEnabled,
    queryFn: async () => {
      // Frontend-only unread tracking: fetch each module's list endpoint
      // and count items whose id isn't yet in the per-module localStorage
      // "seen" set (managed by `useReadStatus`).
      interface ModuleConfig {
        moduleKey: string;
        route: string;
        url: string;
        hint: string;
        /** Optional dotted-path to the array inside the response. Default
         *  is `data` (fallback to top-level if it's already an array). */
        arrayPath?: string;
        /** Used when the API returns an empty list — pages like AlertSystem
         *  fall back to a hardcoded default list, so the badge should too. */
        fallbackIds?: string[];
      }
      const MODULES: ModuleConfig[] = [
        {
          moduleKey: "calculations",
          route: "/resource-calculation",
          url: "/api/calculations",
          hint: "ການຄຳນວນໃໝ່ ລໍຖ້າກວດສອບ",
        },
        {
          moduleKey: "permits",
          route: "/resource-calculation",
          url: "/api/permits",
          hint: "E-Permit ລໍຖ້າອະນຸມັດ",
        },
        {
          moduleKey: "concessions",
          route: "/concession-project",
          url: "/api/concession-projects",
          hint: "ໂຄງການສຳປະທານໃໝ່",
        },
        {
          moduleKey: "sales",
          route: "/mineral-sales-declaration",
          url: "/api/production/sales-declarations",
          hint: "ໃບສັນຍາຂາຍແຮ່ໃໝ່",
        },
        // Quota Management has 3 tabs (Annual / Sales Plan / Declaration);
        // each tracks its own seen-set, but the sidebar pill sums all three
        // because they share the same `/quota-management` route. URLs below
        // match the endpoints the QuotaManagementPage itself queries, so
        // counts on the sidebar and per-tab pills stay in sync.
        {
          moduleKey: "quota_annual",
          route: "/quota-management",
          url: "/api/quota-summary",
          arrayPath: "data",
          hint: "ແຜນໂຄຕ້າປະຈຳປີ",
        },
        {
          moduleKey: "quota_sales",
          route: "/quota-management",
          // Badge is a "recent unseen" heuristic — one page of the newest
          // rows. `?limit=1000` was ignored by the API and collapsed to 20;
          // pageSize=100 is the API max and makes the cap explicit.
          url: "/api/quota-sales?pageSize=100",
          arrayPath: "data",
          hint: "ແຜນການຈຳໜ່າຍ",
        },
        {
          moduleKey: "quota_declaration",
          route: "/quota-management",
          url: "/api/production/sales-declarations/rows",
          arrayPath: "data",
          hint: "ໜັງສືແຈ້ງຈຳໜ່າຍ",
        },
        {
          moduleKey: "companies",
          route: "/company-management",
          url: "/api/companies",
          hint: "ບໍລິສັດໃໝ່",
        },
        // Alarm / notification system — reads the same DB-backed overview
        // endpoint as AlertSystemPage. No fallback ids here; if no live alerts
        // exist, the sidebar should stay quiet instead of counting demo rows.
        {
          moduleKey: "alerts",
          route: "/?module=alarm",
          url: "/api/alerts/overview",
          arrayPath: "data.alerts",
          hint: "ການແຈ້ງເຕືອນໃໝ່",
        },
        // Transport manifests — counted from the transport_manifests DB table
        // (the canonical source /transport-manifest + /checkpoint-officer use).
        // The old transport_manifest_page blob froze when the manifest page
        // moved to the table, so the badge under-reported.
        {
          moduleKey: "manifests",
          route: "/transport-manifest",
          url: "/api/transport-manifests",
          hint: "ໃບກຳກັບການຂົນສົ່ງໃໝ່",
        },
      ];

      const extractList = (raw: any, path?: string): any[] => {
        if (path && raw && typeof raw === "object") {
          const inner = path
            .split(".")
            .reduce((acc, key) => (acc == null ? acc : acc[key]), raw);
          if (Array.isArray(inner)) return inner;
        }
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
      };

      try {
        const responses = await Promise.all(
          MODULES.map((m) =>
            fetch(m.url, { credentials: "include" })
              .then((r) => (r.ok ? r.json() : []))
              .catch(() => []),
          ),
        );

        const result: MenuBadgeMap = {};
        MODULES.forEach((mod, idx) => {
          // Approval-pending endpoints return {status:"ok", data:{count}} —
          // surface that count directly instead of falling through extractList.
          if (mod.url.endsWith("/pending-count")) {
            const payload = responses[idx];
            const count = Number(payload?.data?.count ?? payload?.count ?? 0);
            if (count > 0) {
              result[mod.route] = {
                count,
                tone: "amber",
                hint: mod.hint,
              };
            }
            return;
          }
          let list = extractList(responses[idx], mod.arrayPath);
          // If API returned nothing but the module has a fallback list
          // (e.g. the AlertSystem page's hardcoded default alerts), use
          // those ids so the badge still reflects what the user will see.
          if (list.length === 0 && mod.fallbackIds && mod.fallbackIds.length) {
            list = mod.fallbackIds.map((id) => ({ id }));
          }
          const seen = readSeenSetSafe(mod.moduleKey);
          const count = list.reduce(
            (n, it) =>
              it?.id != null && !seen.has(String(it.id)) ? n + 1 : n,
            0,
          );
          if (count <= 0) return;
          // When several modules share the same sidebar route (e.g. the
          // three Quota Management tabs all point to /quota-management),
          // sum their counts and merge their hints into a single pill.
          const existing = result[mod.route];
          if (existing) {
            existing.count += count;
          } else {
            result[mod.route] = {
              count,
              tone: "red",
              hint: mod.hint,
            };
          }
        });
        return result;
      } catch {
        return {};
      }
    },
    staleTime: 30_000,
    refetchInterval: badgeQueryEnabled ? 120_000 : false,
    refetchOnWindowFocus: badgeQueryEnabled,
  });

  // Re-compose whenever the seen map or raw counts change (cross-component sync).
  useEffect(() => {
    const handler = () => {
      queryClient.setQueryData(QUERY_KEY, composeEffectiveCounts());
    };
    window.addEventListener(SEEN_EVENT, handler);
    return () => window.removeEventListener(SEEN_EVENT, handler);
  }, [queryClient]);

  // When useReadStatus marks a row as read, refetch the badge counts so
  // the sidebar number drops without waiting for the polling interval.
  useEffect(() => {
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    };
    window.addEventListener(READ_EVENT_NAME, handler);
    return () => window.removeEventListener(READ_EVENT_NAME, handler);
  }, [queryClient]);

  const counts = data ?? {};
  let totalUnread = 0;
  let totalCritical = 0;
  for (const key of Object.keys(counts)) {
    const b = counts[key];
    if (!b) continue;
    totalUnread += b.count;
    if (b.tone === "red") totalCritical += b.count;
  }

  // Play notification sound when the unread count grows. We compare against
  // the previous render's total — increases mean a new item arrived between
  // polling ticks (or a different tab cleared a row, etc.). The first render
  // is silent (prevTotal starts as null) so we don't beep on page-load.
  const prevTotalRef = useRef<number | null>(null);
  useEffect(() => {
    if (isLoading) return;
    const prev = prevTotalRef.current;
    if (prev !== null && totalUnread > prev) {
      playNotificationSound();
    }
    prevTotalRef.current = totalUnread;
  }, [totalUnread, isLoading]);

  return { counts, totalUnread, totalCritical, isLoading };
}

/* ─────────────────────────────────────────────────────────────
   Tailwind class maps for tones — exported for SidebarItem use
───────────────────────────────────────────────────────────── */
export const badgeToneClasses: Record<BadgeTone, string> = {
  red: "bg-red-500 text-white ring-2 ring-white dark:ring-[#0f111a]",
  amber: "bg-amber-500 text-white ring-2 ring-white dark:ring-[#0f111a]",
  blue: "bg-blue-500 text-white ring-2 ring-white dark:ring-[#0f111a]",
  emerald: "bg-emerald-500 text-white ring-2 ring-white dark:ring-[#0f111a]",
};

/** Returns formatted count text (caps at 99+) */
export function formatBadgeCount(n: number): string {
  if (n <= 0) return "";
  if (n > 99) return "99+";
  return String(n);
}

/* ─────────────────────────────────────────────────────────────
   Dev helpers — exposed on window for easy console testing
───────────────────────────────────────────────────────────── */
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__menuBadges = {
    simulateNewRequest,
    markBadgeSeen,
    resetAllBadges,
    getRawCounts: () => ({ ...getRawCounts() }),
    getSeen: () => readSeen(),
  };
}
