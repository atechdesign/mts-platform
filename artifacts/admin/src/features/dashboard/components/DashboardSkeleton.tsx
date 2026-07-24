import React from "react";

/* ── Shared dashboard loading placeholders ──
 * Every dashboard section used to fall back to a single flat
 * `animate-pulse bg-white dark:bg-[#1a1d2e]` box while its data loaded. On the light
 * dashboard background that reads as an empty card, not a loading one —
 * hence these lightweight shimmer primitives: a soft moving highlight
 * sweep (`.skeleton-shimmer`, defined in index.css) plus a few placeholder
 * bars shaped like the real content (title, value, chart area) so the
 * loading state is unmistakable at a glance. */

export function SkeletonBar({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-full ${className}`} />;
}

/** A KPI/stat-card-shaped placeholder — icon chip + label bar + big value bar. */
export function SkeletonStatCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-2 mb-4">
        <SkeletonBar className="h-3 w-16" />
        <div className="skeleton-shimmer size-8 rounded-xl shrink-0" />
      </div>
      <SkeletonBar className="h-5 w-20 mb-2" />
      <SkeletonBar className="h-1.5 w-full" />
    </div>
  );
}

/** A large chart/panel-shaped placeholder — header bars over a blank canvas. */
export function SkeletonPanel({
  className = "",
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { className?: string }) {
  return (
    <div
      className={`rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 sm:p-6 flex flex-col ${className}`}
      {...rest}
    >
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="space-y-2">
          <SkeletonBar className="h-4 w-40" />
          <SkeletonBar className="h-2.5 w-28" />
        </div>
        <SkeletonBar className="h-5 w-16 shrink-0" />
      </div>
      <div className="skeleton-shimmer flex-1 min-h-[120px] rounded-2xl" />
    </div>
  );
}

/** Grid of `count` stat-card placeholders. */
export function SkeletonStatGrid({
  count = 4,
  className = "grid grid-cols-2 sm:grid-cols-4 gap-3",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  );
}
