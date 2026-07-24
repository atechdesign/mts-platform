import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { MinistryOfFinanceDashboardSection } from "./sections/MinistryOfFinanceDashboardSection";
import { SidebarMenuSection } from "./sections/SidebarMenuSection";
import { MTSChatbot } from "@/components/MTSChatbot";
import { RouteSkeleton } from "@/components/RouteSkeleton";
import { ChartScrollAnimator } from "@/components/effects/ChartScrollAnimator";

/**
 * True for a brief window right after the route changes. Used only to
 * show a lightweight content-area skeleton (see `RouteSkeleton`) so
 * navigation feels responsive — NOT to block the whole app behind a
 * full-screen overlay. Background query fetches (`useIsFetching`) no
 * longer trigger any global indicator: with data cached, most
 * navigations don't need one, and firing on every background refetch
 * was what made the app feel sluggish.
 */
function useRouteTransition(durationMs = 150) {
  const [location] = useLocation();
  const [active, setActive] = useState(false);
  const prev = useRef(location);
  useEffect(() => {
    if (prev.current === location) return;
    prev.current = location;
    setActive(true);
    const t = setTimeout(() => setActive(false), durationMs);
    return () => clearTimeout(t);
  }, [location, durationMs]);
  return active;
}

export const Layout = ({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const transitioning = useRouteTransition();

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sidebarOpen) closeSidebar();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, closeSidebar]);

  return (
    <div className="flex w-full min-h-screen bg-[#f8faff] dark:bg-[#0f111a]">
      <ChartScrollAnimator />
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-[1020] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`fixed left-0 top-0 h-screen z-[1030] transition-all duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <MinistryOfFinanceDashboardSection
          onNavigate={() => setSidebarOpen(false)}
          minimized={minimized}
        />
      </div>

      <div
        className={`flex flex-col flex-1 min-w-0 transition-all duration-300 ${minimized ? "lg:ml-[72px]" : "lg:ml-[280px]"}`}
      >
        <div
          className={`fixed top-0 right-0 z-[1010] transition-all duration-300 left-0 ${minimized ? "lg:left-[72px]" : "lg:left-[280px]"}`}
        >
          <SidebarMenuSection
            onMenuToggle={() => setSidebarOpen(!sidebarOpen)}
            onMinimizeToggle={() => setMinimized(!minimized)}
            minimized={minimized}
          />
        </div>
        {transitioning ? <RouteSkeleton /> : children}
      </div>

      <MTSChatbot />
    </div>
  );
};
