import { Skeleton } from "@/components/ui/skeleton";

/**
 * RouteSkeleton — lightweight, non-blocking placeholder shown briefly
 * while a route/page's own content mounts.
 * ─────────────────────────────────────────────────────────────────
 * Replaces the old full-screen `LoadingJsonOverlay`, which blurred and
 * dimmed the *entire* app (sidebar + header included) on every route
 * change and every background query fetch. That made the app feel
 * slow even when data was already cached, because the whole UI froze
 * behind a blur for ~150ms+ on every navigation.
 *
 * This renders only inside the content area (sidebar/header stay
 * fully interactive and visible) and mimics the shape of a generic
 * page — a title bar plus a few content blocks — so the transition
 * reads as "content is arriving" rather than "the app is stuck".
 */
export function RouteSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
