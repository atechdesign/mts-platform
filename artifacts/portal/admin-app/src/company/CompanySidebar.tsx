// CompanySidebar — the dedicated company-first navigation that replaces the
// government MoF sidebar for company_user accounts. Same visual frame as
// MinistryOfFinanceDashboardSection (280px / 72px minimized, logo header,
// scroll body, footer) but driven by the focused companyNav IA and scoped to
// the logged-in company (Company Profile always points at the user's own 360).

import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@admin/components/ui/button";
import { ScrollArea } from "@admin/components/ui/scroll-area";
import { useLanguage } from "@admin/lib/useLanguage";
import { useDynamicLogo } from "@admin/lib/useDynamicLogo";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import {
  isMenuItemVisible,
  EVENT_NAME,
  syncConfigFromApi,
} from "@admin/lib/moduleConfig";
import { buildCompanyNav, buildMinimizedCompanyNavItems } from "./companyNav";
import {
  CollapsibleSection,
  SidebarItem,
  activeClass,
  companyNavHref,
  type CompanyMenuItem,
} from "./sidebarPrimitives";

interface CompanySidebarProps {
  onNavigate?: () => void;
  minimized?: boolean;
}

export const CompanySidebar = ({
  onNavigate,
  minimized = false,
}: CompanySidebarProps): JSX.Element => {
  const { language } = useLanguage();
  const [location] = useLocation();
  const dynamicLogo = useDynamicLogo();
  const { companyId } = useMyCompany();

  // Re-render when the per-user/per-company menu override loads (sync) or
  // changes (EVENT_NAME), so the hardcoded company IA reflects hidden menus.
  const [moduleVer, setModuleVer] = useState(0);
  useEffect(() => {
    let alive = true;
    syncConfigFromApi().finally(() => {
      if (alive) setModuleVer((v) => v + 1);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const handler = () => setModuleVer((v) => v + 1);
    window.addEventListener(EVENT_NAME, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  // Filter the hardcoded company nav through isMenuItemVisible so per-company /
  // company-type menu overrides (e.g. transport = logistics-only) actually hide
  // routes here — not just block them at the RoutePermissionGuard. Strip a
  // trailing id (e.g. /company-management/:id → /company-management) before the
  // visibility check. Empty groups are dropped.
  const visibleGroups = useMemo(() => {
    const strip = (to: string) => to.replace(/\/[0-9]+$/, "");
    return buildCompanyNav(companyId)
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => isMenuItemVisible(strip(it.to))),
      }))
      .filter((g) => g.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, moduleVer]);
  const groups = visibleGroups;
  const minimizedItems = buildMinimizedCompanyNavItems(visibleGroups);

  // Root ("/") matches exactly; everything else matches itself + sub-routes so
  // detail pages keep their parent nav item highlighted.
  const isActive = (to: string) =>
    to === "/"
      ? location === "/" || location === ""
      : location === to || location.startsWith(to + "/");

  const label = (item: { labelLo: string; labelEn: string }) =>
    language === "lo" ? item.labelLo : item.labelEn;

  if (minimized) {
    return (
      <aside className="w-[72px] h-screen flex flex-col border-r border-[#dedcff] dark:border-[#1e2235] bg-white dark:bg-[#16192a] transition-all duration-300">
        <header className="h-[76px] flex items-center justify-center bg-white dark:bg-[#16192a]">
          <img
            src={dynamicLogo}
            alt="MTS Logo"
            className="w-12 h-12 rounded-xl object-contain"
          />
        </header>
        <ScrollArea className="flex-1 py-3 px-2">
          <nav className="flex flex-col items-center gap-1.5">
            {minimizedItems.map((item) => {
              const itemActive = isActive(item.to);
              const Icon = item.icon;
              return (
                <Link key={item.to} to={companyNavHref(item.to)} onClick={onNavigate}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`w-12 h-10 rounded-xl ${itemActive ? activeClass : "bg-white dark:bg-[#16192a] hover:bg-[#f0eeff]"}`}
                    title={label(item)}
                    data-testid={`company-sidebar-collapsed-${item.to.replace(/\//g, "").replace(/-/g, "_") || "home"}`}
                  >
                    <Icon className={`w-5 h-5 ${itemActive ? "text-[#4f46e5]" : ""}`} />
                  </Button>
                </Link>
              );
            })}
          </nav>
        </ScrollArea>
        <footer className="h-[46px] flex items-center justify-center bg-white dark:bg-[#16192a] border-r border-[#dbe5ff] dark:border-[#1e2235]">
          <p className="text-center text-[10px] leading-3 text-[#94a3b8]">MTS</p>
        </footer>
      </aside>
    );
  }

  return (
    <aside className="w-[280px] min-w-[280px] max-w-[280px] h-screen flex flex-col border-r border-[#dedcff] dark:border-[#1e2235] bg-white dark:bg-[#16192a] transition-all duration-300 overflow-hidden">
      <header className="h-[124px] flex flex-col items-center justify-center gap-1.5 bg-white dark:bg-[#16192a]">
        <img
          src={dynamicLogo}
          alt="MTS Logo"
          className="w-[76px] h-[76px] rounded-[20px] object-contain"
        />
      </header>
      <ScrollArea className="flex-1 px-2.5 pb-3 overflow-hidden">
        <nav className="flex flex-col gap-4 overflow-hidden">
          {groups.map((group) => {
            const items: CompanyMenuItem[] = group.items.map((it) => ({
              label: label(it),
              to: it.to,
              icon: it.icon,
              isActive: isActive(it.to),
            }));
            const groupActive = items.some((i) => i.isActive);
            return (
              <CollapsibleSection
                key={group.titleEn}
                title={language === "lo" ? group.titleLo : group.titleEn}
                hasActive={groupActive}
              >
                {items.map((item) => (
                  <SidebarItem key={item.to} item={item} onNavigate={onNavigate} />
                ))}
              </CollapsibleSection>
            );
          })}
        </nav>
      </ScrollArea>
      <footer className="h-[46px] flex items-center justify-center bg-white dark:bg-[#16192a] border-r border-[#dbe5ff] dark:border-[#1e2235] pt-[14px] pb-[14px] mt-[7px] mb-[7px] ml-[-1px] mr-[-1px]">
        <p className="flex-1 text-center text-[11px] leading-3 text-[#94a3b8]">
          {language === "lo" ? "ລະບົບຕິດຕາມແຮ່ທາດ" : "Mineral Tracking System"}
        </p>
      </footer>
    </aside>
  );
};
