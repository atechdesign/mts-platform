// Sidebar primitives shared by the company-first shell. These mirror the
// tokens + components in MinistryOfFinanceDashboardSection.tsx 1:1 so the
// CompanySidebar is visually identical to the government sidebar (same indigo
// palette, same active/inactive states, same badge behaviour). Kept as a small
// standalone file rather than extracting from the 1700-line MoF component to
// avoid churning that file — if the MoF tokens change, mirror them here.

import { useEffect } from "react";
import { Link } from "wouter";
import { Button } from "@admin/components/ui/button";
import {
  useMenuBadgeCounts,
  badgeToneClasses,
  formatBadgeCount,
  markBadgeSeen,
  type BadgeInfo,
} from "@admin/lib/useMenuBadgeCounts";
import { adminNavHref } from "@admin/lib/portalView";

/**
 * The URL a company nav item navigates to. The rule is not company-specific —
 * see `adminNavHref`, which the government sidebar uses for its Overview item
 * too. Kept as a named re-export so the company call sites read locally.
 */
export const companyNavHref = adminNavHref;

// ── Tokens (copied verbatim from MinistryOfFinanceDashboardSection.tsx) ──
export const menuBtnBase =
  "w-full h-9 justify-start gap-2 px-3 rounded-xl text-[14px] min-w-0 overflow-hidden";
export const menuTextBase = " text-[14px] whitespace-nowrap";
export const activeClass =
  "bg-[#deddff] hover:bg-[#deddff] dark:bg-[#312e5f] dark:hover:bg-[#312e5f]";
export const inactiveClass =
  "bg-white dark:bg-transparent hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]";
export const activeText = "text-[#4f46e5] dark:text-[#a5b4fc]";
export const inactiveText = "text-[#475569] dark:text-[#94a3b8]";

export interface CompanyMenuItem {
  label: string;
  to: string;
  icon: React.ElementType;
  isActive: boolean;
  badge?: BadgeInfo;
}

export function CollapsibleSection({
  title,
  children,
  hasActive = false,
}: {
  title: string;
  children: React.ReactNode;
  hasActive?: boolean;
}) {
  // Static group header — no per-group expand/collapse control (removed by
  // request; the whole sidebar collapses via the header panel toggle instead).
  return (
    <section className="flex flex-col gap-0">
      <div className="px-3 flex items-center gap-1.5 py-1.5 select-none">
        {hasActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] shrink-0" />
        )}
        <span
          className={`text-[11px] font-normal flex-1 uppercase tracking-wider ${
            hasActive
              ? "text-[#4f46e5] dark:text-[#a5b4fc] font-semibold"
              : "text-[#777bd4]"
          }`}
        >
          {title}
        </span>
      </div>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
}

export function SidebarBadge({
  badge,
  mode = "inline",
  title,
}: {
  badge: BadgeInfo;
  mode?: "inline" | "dot";
  title?: string;
}) {
  if (!badge || badge.count <= 0) return null;
  const tone = badgeToneClasses[badge.tone];

  if (mode === "dot") {
    return (
      <span
        title={title ?? badge.hint}
        className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full ${tone} shadow-sm`}
      />
    );
  }
  return (
    <span
      title={title ?? badge.hint}
      className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold leading-none tabular-nums shrink-0 ${tone}`}
    >
      {formatBadgeCount(badge.count)}
    </span>
  );
}

export function SidebarItem({
  item,
  onNavigate,
}: {
  item: CompanyMenuItem;
  onNavigate?: () => void;
}) {
  const { counts } = useMenuBadgeCounts();
  const badge = item.badge ?? counts[item.to];
  const showBadge = !!badge && badge.count > 0;

  useEffect(() => {
    if (item.isActive && showBadge) markBadgeSeen(item.to);
  }, [item.isActive, item.to, showBadge]);

  return (
    <Link to={companyNavHref(item.to)} onClick={onNavigate}>
      <Button
        variant="ghost"
        className={`${menuBtnBase} ${item.isActive ? activeClass : inactiveClass}`}
        data-testid={`company-sidebar-${item.to.replace(/\//g, "").replace(/-/g, "_") || "home"}`}
        onClick={() => {
          if (showBadge) markBadgeSeen(item.to);
        }}
      >
        <span className="relative shrink-0">
          <item.icon
            className={`w-[18px] h-[18px] ${item.isActive ? activeText : "text-[#94a3b8]"}`}
          />
          {showBadge && <SidebarBadge badge={badge!} mode="dot" />}
        </span>
        <span
          className={`${menuTextBase} truncate flex-1 text-left ${item.isActive ? activeText : inactiveText}`}
        >
          {item.label}
        </span>
        {showBadge && <SidebarBadge badge={badge!} mode="inline" />}
      </Button>
    </Link>
  );
}
