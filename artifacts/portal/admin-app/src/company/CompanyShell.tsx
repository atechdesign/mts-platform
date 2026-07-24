// CompanyShell — the layout frame for company_user accounts. Structurally
// identical to admin-app/src/pages/Layout.tsx (fixed sidebar 280/72px + fixed
// topbar + MTSChatbot + scroll-to-top on route change) but mounts the
// company-first CompanySidebar instead of the government MoF sidebar. The
// topbar (SidebarMenuSection) is reused as-is — it is already company-branded
// ("AIDC Group" / ບໍລິສັດ) and carries search, notifications, language/theme
// toggles, and the profile menu.

import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { CompanySidebar } from "./CompanySidebar";
import { SidebarMenuSection } from "@admin/pages/sections/SidebarMenuSection";
import { MTSChatbot } from "@admin/components/MTSChatbot";

export const CompanyShell = ({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [location] = useLocation();

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [location]);

  // NOTE: this shell must never write to the URL. It used to re-stamp
  // ?module=company whenever it sat at the root route, which fought the
  // website toggle (portalView.ts pushes a bare "/" on purpose) and rewrote it
  // straight back to the admin. The nav links now carry the marker themselves
  // — see companyNavHref — so the URL has exactly one writer: navigation.

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sidebarOpen) closeSidebar();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, closeSidebar]);

  return (
    <div className="flex w-full min-h-screen bg-[#f8faff] dark:bg-[#0f111a]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-[1020] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`fixed left-0 top-0 h-screen z-[1030] transition-all duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <CompanySidebar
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
        {children}
      </div>

      <MTSChatbot />
    </div>
  );
};
