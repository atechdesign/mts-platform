import {
  BrainCircuitIcon,
  LayoutDashboardIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ChevronsDownUpIcon,
  Building2Icon,
  ShieldCheckIcon,
  GitBranchIcon,
  LandmarkIcon,
  UserCogIcon,
  SettingsIcon,
  CalculatorIcon,
  PickaxeIcon,
  PackageIcon,
  TruckIcon,
  DollarSignIcon,
  ShipIcon,
  MapIcon,
  FileBarChart2Icon,
  ClipboardCheckIcon,
  LeafIcon,
  CogIcon,
  BoxIcon,
  TestTubeIcon,
  FileTextIcon,
  FileCodeIcon,
  CoinsIcon,
  SearchCheckIcon,
  AlertTriangleIcon,
  TreesIcon,
  EyeIcon,
  ScrollTextIcon,
  BarChart3Icon,
  UsersIcon,
  ScaleIcon,
  GavelIcon,
  CalendarIcon,
  QrCodeIcon,
  RouteIcon,
  ShieldAlertIcon,
  BanknoteIcon,
  ReceiptIcon,
  PiggyBankIcon,
  CameraIcon,
  MegaphoneIcon,
  GitCompareArrowsIcon,
  BellRingIcon,
  MapPinIcon,
  HistoryIcon,
  ClipboardListIcon,
  MonitorSmartphoneIcon,
  LockIcon,
  GlobeIcon,
  PlaneIcon,
  TargetIcon,
  WalletIcon,
  SendIcon,
  DatabaseIcon,
  NavigationIcon,
  LayersIcon,
  VideoIcon,
  WarehouseIcon,
  Map,
  ZapIcon,
  ForkliftIcon,
  BriefcaseIcon,
  WorkflowIcon,
  ActivityIcon,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useDynamicLogo } from "@/lib/useDynamicLogo";
import {
  getVisibleModules,
  getVisibleMenuItems,
  normalizeMenuRoute,
  EVENT_NAME,
  syncConfigFromApi,
  type ModuleId,
} from "@/lib/moduleConfig";
import {
  useMenuBadgeCounts,
  badgeToneClasses,
  formatBadgeCount,
  markBadgeSeen,
  type BadgeInfo,
  type MenuBadgeMap,
} from "@/lib/useMenuBadgeCounts";
import { buildUserSettingsHref } from "@/lib/userSettingsDeepLinks";

interface SidebarProps {
  onNavigate?: () => void;
  minimized?: boolean;
}

const sectionHeaderClass =
  "px-3  text-[12px] font-semibold text-[#312e81] dark:text-[#a5b4fc] uppercase tracking-wider";
const menuBtnBase =
  "w-full h-9 justify-start gap-2 px-3 rounded-xl text-[14px] min-w-0 overflow-hidden";
const menuTextBase = " text-[14px] whitespace-nowrap";
const activeClass =
  "bg-[#deddff] hover:bg-[#deddff] dark:bg-[#312e5f] dark:hover:bg-[#312e5f]";
const activeGroupClass =
  "bg-[#f5f4ff] hover:bg-[#f5f4ff] dark:bg-[#1e1c3a] dark:hover:bg-[#1e1c3a]";
const inactiveClass =
  "bg-white dark:bg-transparent hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]";
const activeText = "text-[#4f46e5] dark:text-[#a5b4fc]";
const activeGroupText = "text-[#9490d4] dark:text-[#7a7bb0]";
const inactiveText = "text-[#475569] dark:text-[#94a3b8]";

function CollapsibleSection({
  title,
  children,
  hasActive = false,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  hasActive?: boolean;
  // Section-level badges intentionally suppressed — badges are shown
  // only on the individual menu items inside the section.
  badge?: number;
  badgeTone?: "red" | "amber" | "blue" | "emerald";
}) {
  return (
    <section className="flex flex-col gap-0">
      <div
        className={`${sectionHeaderClass} flex items-center gap-1.5 py-1.5 select-none`}
        data-testid={`section-toggle-${title}`}
      >
        {hasActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] shrink-0" />
        )}
        <span
          className={`text-[11px] font-normal flex-1 ${hasActive ? "text-[#4f46e5] dark:text-[#a5b4fc] font-semibold" : "text-[#777bd4]"}`}
        >
          {title}
        </span>
      </div>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );
}

interface MenuItem {
  label: string;
  to: string;
  icon: React.ElementType;
  isActive: boolean;
  badge?: BadgeInfo;
}

/**
 * Small pill rendered on the right side of a sidebar menu item / icon.
 * `mode="inline"` → shown next to the label (full sidebar)
 * `mode="dot"`    → shown as a tiny dot on the icon (collapsed sidebar)
 */
function SidebarBadge({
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

function SidebarItem({
  item,
  onNavigate,
  badgeCounts,
}: {
  item: MenuItem;
  onNavigate?: () => void;
  badgeCounts: MenuBadgeMap;
}) {
  // Auto-resolve badge from the global counts map (override allowed via item.badge)
  const badge = item.badge ?? badgeCounts[item.to];
  const showBadge = !!badge && badge.count > 0;

  // Auto-clear when user is already viewing this page (e.g., page refresh)
  useEffect(() => {
    if (item.isActive && showBadge) {
      markBadgeSeen(item.to);
    }
  }, [item.isActive, item.to, showBadge]);

  return (
    <Link to={item.to} onClick={onNavigate}>
      <Button
        variant="ghost"
        className={`${menuBtnBase} ${item.isActive ? activeClass : inactiveClass}`}
        data-testid={`sidebar-${item.to.replace(/\//g, "").replace(/-/g, "_") || "home"}`}
        onClick={() => {
          // Clear the "new request" badge when the user opens the page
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

function SubItem({
  item,
  onNavigate,
}: {
  item: { label: string; to: string; isActive: boolean };
  onNavigate?: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 pl-6">
      <div className="w-px self-stretch bg-[#e2e8f0] dark:bg-[#2d3348]" />
      <Link to={item.to} className="flex-1 min-w-0" onClick={onNavigate}>
        <Button
          variant="ghost"
          className={`w-full h-8 justify-start gap-1.5 px-3 rounded-xl text-[14px] ${item.isActive ? activeClass : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`}
        >
          <span
            className={`${menuTextBase} text-[14px] truncate ${item.isActive ? activeText : inactiveText}`}
          >
            {item.label}
          </span>
        </Button>
      </Link>
    </div>
  );
}

/** Admin app base path (e.g. "/admin"). Used to prefix window.history
 *  calls and raw href attributes that bypass wouter's base-aware router. */
const ADMIN_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const MinistryOfFinanceDashboardSection = ({
  onNavigate,
  minimized = false,
}: SidebarProps): JSX.Element => {
  const { language } = useLanguage();
  const s = translations.sidebar;
  const [location, setLocation] = useLocation();

  const { data: sysSettings } = useQuery<any>({
    queryKey: ["/api/system-config", "system_settings"],
    queryFn: async () => {
      const res = await fetch("/api/system-config/system_settings", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60_000,
  });
  useEffect(() => {
    const handler = (e: Event) => {
      import("@/lib/queryClient").then(({ queryClient }) => {
        const newSettings = (e as CustomEvent).detail;
        if (newSettings) {
          queryClient.setQueryData(
            ["/api/system-config", "system_settings"],
            newSettings,
          );
        } else {
          queryClient.invalidateQueries({
            queryKey: ["/api/system-config", "system_settings"],
          });
        }
      });
    };
    window.addEventListener("system-settings-changed", handler);
    return () => window.removeEventListener("system-settings-changed", handler);
  }, []);
  const dynamicLogo = useDynamicLogo();
  const { counts: badgeCounts } = useMenuBadgeCounts();
  const dynamicFooter =
    sysSettings?.footerTextLo && sysSettings?.footerTextEn
      ? language === "en"
        ? sysSettings.footerTextEn
        : sysSettings.footerTextLo
      : t(s.copyright, language);

  const isActive = (path: string) =>
    location === path || location.startsWith(path + "/");

  const [currentUserTab, setCurrentUserTab] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("tab");
      return p || "users";
    }
    return "users";
  });
  const [currentGovTab, setCurrentGovTab] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("tab");
      return p || "customs";
    }
    return "customs";
  });
  useEffect(() => {
    const syncTab = () => {
      const p = new URLSearchParams(window.location.search).get("tab");
      setCurrentUserTab(p || "users");
      if (location === "/government-revenue") {
        setCurrentGovTab(p || "concession");
      }
    };
    syncTab();
  }, [location]);
  useEffect(() => {
    const handler = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (tab) setCurrentUserTab(tab);
    };
    const govHandler = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (tab) setCurrentGovTab(tab);
    };
    window.addEventListener("user-settings-tab", handler);
    window.addEventListener("gov-revenue-tab", govHandler);
    return () => {
      window.removeEventListener("user-settings-tab", handler);
      window.removeEventListener("gov-revenue-tab", govHandler);
    };
  }, []);

  const [currentOverviewModule, setCurrentOverviewModule] = useState<string>(
    () => {
      if (typeof window !== "undefined") {
        const p = new URLSearchParams(window.location.search).get("module");
        if (
          p &&
          ["overview", "transport", "sales", "analytics", "alarm"].includes(p)
        )
          return p;
      }
      return "overview";
    },
  );
  useEffect(() => {
    const moduleHandler = (e: Event) => {
      const mod = (e as CustomEvent).detail;
      if (mod) setCurrentOverviewModule(mod);
    };
    window.addEventListener("overview-module", moduleHandler);
    return () => window.removeEventListener("overview-module", moduleHandler);
  }, []);
  // ລາຍຮັບພາກລັດ category — collapsed by default to save sidebar
  // real estate. The user's preference is persisted to localStorage so
  // an explicit toggle survives navigation. We also auto-open it on
  // first render when one of its child routes is active so the user
  // doesn't lose context.
  // Manual-open flag only — NOT persisted. The group is collapsed by default
  // and stays expanded ONLY while one of its child routes is active. A manual
  // open is reset the moment the user navigates off the revenue pages (see the
  // effect after govRevenueSubItems), so it never lingers open across nav.
  const [isGovRevenueOpen, setIsGovRevenueOpen] = useState(false);
  const [isUserSettingsOpen, setIsUserSettingsOpen] = useState(true);

  const isSuperAdmin = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) return JSON.parse(stored).role === "Super Admin";
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    return false;
  })();

  // Robust super-admin signal for gating admin-only nav that is NOT in
  // ALL_MENU_ITEMS (so showMenu can't resolve it). `isSuperAdmin` above keys on
  // the DISPLAY label "Super Admin"; the canonical role is "super_admin" and the
  // login payload also carries roleKey — accept any of them. Used ONLY as an
  // additive allowance for the Workflow v2 ops routes below; it never widens
  // showMenu for the rest of the sidebar.
  const isSuperAdminRole = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (!stored) return false;
      const u = JSON.parse(stored);
      return (
        u?.role === "super_admin" ||
        u?.role === "Super Admin" ||
        u?.roleKey === "super_admin"
      );
    } catch {
      return false;
    }
  })();

  // Detail-only operational routes absent from ALL_MENU_ITEMS (showMenu fails
  // closed for them). Menu routes belong in ALL_MENU_ITEMS + role menu_access
  // so they can be managed from Access Control.
  const superAdminOnlyNavRoutes = new Set([
    // Flow 06 QR dossier scan/read before clearance actions.
    "/checkpoint-clearance/dossier",
  ]);
  const canShowNav = (route: string) =>
    showMenu(route) ||
    (superAdminOnlyNavRoutes.has(route) && isSuperAdminRole);

  const isMinister = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) return JSON.parse(stored).role === "ລັດຖະມົນຕີ";
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    return false;
  })();

  const [moduleVer, setModuleVer] = useState(0);
  useEffect(() => {
    syncConfigFromApi();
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

  // Re-sync permissions when user returns to tab (catches admin changes from other tabs/machines)
  useEffect(() => {
    const onFocus = async () => {
      await syncConfigFromApi();
    };
    const onVisibility = () => {
      if (!document.hidden) onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const vis = useMemo(() => getVisibleModules(), [moduleVer]);
  const menuVis = useMemo(() => getVisibleMenuItems(), [moduleVer]);

  const show = (id: ModuleId) => {
    if (isSuperAdmin) return true;
    return vis[id];
  };
  const showMenu = (route: string) => {
    if (isSuperAdmin) return true;
    // Fast path: memoized lookup keyed by canonical routes from ALL_MENU_ITEMS.
    if (route in menuVis) return menuVis[route] !== false;
    // Aliased route not in the memoized dict (e.g. /royalty-revenue is an
    // alias for /royalty-calculation). Normalize and retry the dict.
    const canonical = normalizeMenuRoute(route);
    if (canonical in menuVis) return menuVis[canonical] !== false;
    // Sidebar menus must be manageable from the Access Control matrix. A
    // route that is not in ALL_MENU_ITEMS cannot be unticked there, so it
    // must never render as a menu — fail CLOSED. (isMenuItemVisible stays
    // fail-open for unknown routes because RoutePermissionGuard uses it for
    // every page, including detail routes that are not menus.)
    return false;
  };
  const canShowRevenueOverview =
    show("dashboard") ||
    show("rev_tax") ||
    show("rev_royalty") ||
    show("rev_resource") ||
    show("rev_fees") ||
    show("rev_concession_fee") ||
    show("rev_fines");

  const systemAdminPrimaryItems = [
    {
      label: t(s.masterData, language),
      to: "/master-data",
      icon: ShieldCheckIcon,
      isActive: isActive("/master-data"),
    },
    // Organisation Management lives under Master Data because the
    // org tree (ministries → departments → divisions → sections →
    // positions → staff) IS the master data backbone of the system.
    {
      label: t(s.organization, language),
      to: "/organization",
      icon: LandmarkIcon,
      isActive: isActive("/organization"),
    },
    {
      label: t(s.moduleManagement, language),
      to: "/module-management",
      icon: SettingsIcon,
      isActive: isActive("/module-management"),
    },
    {
      label: t(s.approvalWorkflow, language),
      to: "/approval-workflow",
      icon: GitBranchIcon,
      isActive: isActive("/approval-workflow"),
    },
    {
      label: language === "lo" ? "ຈັດການເທັມເພຼດເອກະສານ" : "Document Templates",
      to: "/document-templates",
      icon: FileCodeIcon,
      isActive: isActive("/document-templates"),
    },
    {
      label: t(s.formulaManagement, language),
      to: "/formula-management",
      icon: CalculatorIcon,
      isActive: isActive("/formula-management"),
    },
    {
      label: t(s.aiKnowledgeManagement, language),
      to: "/ai-knowledge",
      icon: BrainCircuitIcon,
      isActive: isActive("/ai-knowledge"),
    },
    {
      label: language === "lo" ? "ແຜນຜັງລະບົບ" : "System Flow Diagram",
      to: "/system-flow",
      icon: WorkflowIcon,
      isActive: isActive("/system-flow"),
    },
  ].filter((item) => showMenu(item.to));

  const systemAdminTrailingItems = [
    {
      label: t(s.auditLog, language),
      to: "/audit-log",
      icon: ScrollTextIcon,
      isActive: isActive("/audit-log"),
    },
    {
      label: t(s.systemSettings, language),
      to: "/system-settings",
      icon: CogIcon,
      isActive: isActive("/system-settings"),
    },
  ].filter((item) => showMenu(item.to));

  const canShowUserSettings = showMenu("/user-settings");
  const canShowQuickLogin = showMenu("/quick-login-management");
  const userSettingsTabItems = [
    {
      label: t(s.systemUsers, language),
      tab: "users" as const,
      isActive: isActive("/user-settings") && currentUserTab === "users",
    },
    {
      label: t(s.permissions, language),
      tab: "permissions" as const,
      isActive: isActive("/user-settings") && currentUserTab === "permissions",
    },
  ];
  const userSettingsHrefForTab = (
    tab: (typeof userSettingsTabItems)[number]["tab"],
  ) =>
    tab === "permissions"
      ? buildUserSettingsHref({ tab, scope: "internal" })
      : buildUserSettingsHref({ tab, group: "admin" });
  // Collapsed-rail admin icons — derived from the SAME source arrays the
  // expanded sidebar renders (systemAdminPrimaryItems + user-settings /
  // quick-login + systemAdminTrailingItems) so the two states can never
  // drift apart. Adding an admin menu item in one place now surfaces in
  // both the full sidebar and the minimized rail automatically.
  const minimizedAdminItems = [
    ...systemAdminPrimaryItems,
    ...(canShowUserSettings
      ? [
          {
            label: t(s.userSettings, language),
            to: userSettingsHrefForTab("users"),
            icon: UserCogIcon,
            isActive: isActive("/user-settings"),
          },
        ]
      : []),
    ...(canShowQuickLogin
      ? [
          {
            label: language === "lo" ? "ຈັດການ Quick Login" : "Quick Login",
            to: "/quick-login-management",
            icon: ZapIcon,
            isActive: isActive("/quick-login-management"),
          },
        ]
      : []),
    ...systemAdminTrailingItems,
  ].map((item) => ({
    to: item.to,
    icon: item.icon,
    title: item.label,
    active: item.isActive,
  }));

  const showSystemAdminSection =
    minimizedAdminItems.length > 0 ||
    systemAdminPrimaryItems.length > 0 ||
    systemAdminTrailingItems.length > 0 ||
    canShowUserSettings ||
    canShowQuickLogin ||
    isSuperAdmin;

  const isGovRevenueActive = isActive("/government-revenue");

  const govRevenueSubItems = [
    {
      label: language === "lo" ? "ພາສີ" : "Customs Duty",
      tab: "customs",
      isActive: isActive("/customs"),
      to: "/customs",
      icon: ShipIcon,
    },
    {
      label: language === "lo" ? "ອາກອນ" : "Tax",
      tab: "tax",
      isActive: isActive("/tax-collection"),
      to: "/tax-collection",
      icon: ReceiptIcon,
    },
    {
      label: language === "lo" ? "ຄ່າຊັບພະຍາກອນ" : "Resource Royalty",
      tab: "resource",
      isActive: isActive("/royalty-revenue"),
      to: "/royalty-revenue",
      icon: CoinsIcon,
    },
    {
      label: language === "lo" ? "ຄ່າທຳນຽມ" : "Fees",
      tab: "fees",
      isActive: isActive("/fees-services"),
      to: "/fees-services",
      icon: ClipboardListIcon,
    },
    {
      label: language === "lo" ? "ຄ່າບໍລິການ" : "Services",
      tab: "services",
      isActive: isActive("/services"),
      to: "/services",
      icon: BriefcaseIcon,
    },
    {
      label: language === "lo" ? "ຄ່າສຳປະທານ" : "Concession Fees",
      tab: "concession",
      isActive: isActive("/concession-fee"),
      to: "/concession-fee",
      icon: ScrollTextIcon,
    },
    {
      label: language === "lo" ? "ຄ່າປັບໃໝ" : "Fines",
      tab: "fines",
      isActive: isActive("/fines-penalties"),
      to: "/fines-penalties",
      icon: AlertTriangleIcon,
    },
    {
      label: language === "lo" ? "ລາຍຮັບອື່ນໆ" : "Other Revenue",
      tab: "other-revenue",
      isActive: isActive("/other-revenue"),
      to: "/other-revenue",
      icon: PiggyBankIcon,
    },
  ];

  const govRevenueChildActive =
    isGovRevenueActive || govRevenueSubItems.some((i) => i.isActive);
  // Collapse a manual open as soon as we navigate off the revenue pages, so
  // the group is expanded ONLY when an inner item is active.
  useEffect(() => {
    if (!govRevenueChildActive) setIsGovRevenueOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const isDashboardSection =
    location === "/" || isActive("/government-revenue");

  const dashboardItems: MenuItem[] = [
    {
      label: t(s.systemOverview, language),
      to: "/",
      icon: LayoutDashboardIcon,
      isActive: location === "/",
    },
  ];

  const isOverviewModulePage = location === "/";

  // ── ໜ່ວຍງານປະຕິບັດງານ (Operations Hub) — gov officer working desk ──
  // Two sibling surfaces:
  //   · My Tasks         — personal command center (pending actions etc.)
  //   · Approval         — queue awaiting officer review
  // Renamed from "My Workspace" per PM brief — Operations Hub is the
  // ERP-standard label and reads as more official for gov use.
  // Icons per PM brief — each menu item should be visually distinct
  // and semantically match its module:
  //   · Task           → ClipboardListIcon (clipboard with lines =
  //                      "list of work to do")
  //   · Approval       → ClipboardCheckIcon (clipboard with check =
  //                      "reviewed / approved")
  // The previous design used ClipboardCheckIcon for both Task and
  // Approval, which made them visually identical.
  const myWorkspaceItems: MenuItem[] = [
    {
      label: language === "lo" ? "ໜ້າວຽກ" : "Task",
      to: "/tasks",
      icon: ClipboardListIcon,
      isActive: isActive("/tasks") || isActive("/my-workspace"),
    },
    {
      label: language === "lo" ? "ການອະນຸມັດ" : "Approval Management",
      to: "/approval-management",
      icon: ClipboardCheckIcon,
      isActive:
        isActive("/approval-management") ||
        isActive("/annual-plan-review") ||
        isActive("/annual-plan-certificate-register"),
    },
  ];

  const allCompanyConcessionItems: MenuItem[] = [
    {
      label: t(s.companyDataManagement, language),
      to: "/company-management",
      icon: Building2Icon,
      isActive: isActive("/company-management"),
    },
    {
      label: t(s.concessionProjectManagement, language),
      to: "/concession-project",
      icon: CalendarIcon,
      isActive: isActive("/concession-project"),
    },
    {
      label: language === "lo" ? "ແຜນທີ່ GIS ໂຄງການ" : "Project GIS Maps",
      to: "/field-maps",
      icon: LayersIcon,
      isActive: isActive("/field-maps") || isActive("/digital-map"),
    },
    {
      label: language === "lo" ? "ຈັດການແຮງງານ" : "Labor Management",
      to: "/labor-management",
      icon: UsersIcon,
      isActive: isActive("/labor-management"),
    },
    {
      label: language === "lo" ? "ຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ" : "Property and Equipment",
      to: "/heavy-machinery",
      icon: ForkliftIcon,
      isActive: isActive("/heavy-machinery"),
    },
    {
      label: language === "lo" ? "ຈັດການກະເປົາເງິນ" : "Company Wallet",
      to: "/company-wallet",
      icon: WalletIcon,
      isActive: isActive("/company-wallet"),
    },
  ];

  // ── ໝວດ 2 (NEW): ການຜະລິດ ແລະ ຄັງແຮ່ (Production & Inventory Lifecycle) ──
  // Variable keeps its legacy name `quotaPermitItems` for blast-radius
  // reasons — the rendering blocks below reference it — but the items
  // here are the Production-side modules only. Quota/Sales/Resource-calc
  // moved to the new Revenue group, Mineral-Quality stays here.
  const quotaPermitItems: MenuItem[] = [
    {
      label: language === "lo" ? "ບັນຊີແຮ່ທາດ" : "Mineral Ledger",
      to: "/mineral-ledger",
      icon: PackageIcon,
      isActive: isActive("/mineral-ledger") || isActive("/inventory"),
    },
    {
      label: language === "lo" ? "ລານພັກແຮ່ທາດ" : "Mineral Stockyard",
      to: "/stockyard",
      icon: WarehouseIcon,
      isActive: isActive("/stockyard"),
    },
  ];

  // ── ໝວດ 3 (NEW): ການຈຳໜ່າຍ ແລະ ພາສີ (Revenue, Sales & Tax) ──
  // Variable keeps its legacy name `logisticsItems` for blast-radius
  // reasons — rendering blocks below reference it — but the items here
  // are now the Sales / Tax / Movement-document set. Order matches the
  // commercial flow: quota allocation → sales declaration → movement
  // permit → resource valuation → tax obligation → transport manifest,
  // with global market prices as the reference rail.
  const logisticsItems: MenuItem[] = [
    {
      label:
        language === "lo"
          ? "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ"
          : "Quota & Sales Management",
      to: "/quota-management",
      icon: LayoutDashboardIcon,
      isActive:
        isActive("/quota-management") ||
        isActive("/mineral-sales-declaration"),
    },
    {
      label:
        language === "lo"
          ? "ກວດຄຸນນະພາບແຮ່ທາດ"
          : "Mineral Quality Control",
      to: "/mineral-quality-control",
      icon: FileTextIcon,
      isActive:
        isActive("/mineral-quality-control") ||
        isActive("/sales-declaration") ||
        isActive("/quality-inspection-review") ||
        isActive("/quality-inspection-execution"),
    },
    {
      // Moved above /e-permit per request — resource-calc represents
      // the valuation step that drives the export-tax obligation, so
      // it makes sense to sit before the movement-permit step.
      label:
        language === "lo"
          ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ"
          : "Mineral Movement Tracking",
      to: "/resource-calculation",
      icon: CalculatorIcon,
      isActive:
        isActive("/resource-calculation") ||
        isActive("/workflow-monitoring") ||
        isActive("/workflow-v2-ops") ||
        isActive("/workflow-v2-readiness"),
    },
    {
      label:
        language === "lo" ? "ຕິດຕາມພາຫະນະຂົນສົ່ງ" : "Transport Manifest (QR)",
      to: "/transport-manifest",
      icon: QrCodeIcon,
      isActive:
        isActive("/transport-manifest") || isActive("/transport-movement-review"),
    },
    // /monitoring-inspection removed from the admin (2026-07).
  ];

  // ── ໝວດ 4 (NEW): ການຕິດຕາມ ແລະ ກວດກາ (Oversight & Monitoring) ──
  // Variable keeps legacy name `fieldMonitoringItems`. Adds the
  // checkpoint-officer + vehicle-management modules that previously
  // lived in the Logistics group — they belong with oversight.
  const fieldMonitoringItems: MenuItem[] = [
    {
      // Renamed ໜ້າທີ່ດ່ານກວດ → ຕິດຕາມການສົ່ງອອກ (2026-07) and moved above
      // the WIM weigh-station entry per the oversight-menu re-ordering.
      label: language === "lo" ? "ຕິດຕາມການສົ່ງອອກ" : "Export Tracking",
      to: "/checkpoint-officer",
      icon: ShieldCheckIcon,
      isActive:
        isActive("/checkpoint-officer") ||
        isActive("/checkpoint-clearance") ||
        isActive("/checkpoint-clearance/dossier"),
    },
    {
      label: language === "lo" ? "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM" : "WIM Weigh Station",
      to: "/iot-monitoring",
      icon: ScaleIcon,
      isActive: isActive("/iot-monitoring"),
    },
    {
      label: language === "lo" ? "ສູນລວມກ້ອງວົງຈອນປິດ" : "CCTV Control Center",
      to: "/cctv-center",
      icon: VideoIcon,
      isActive: isActive("/cctv-center"),
    },
    {
      label:
        language === "lo"
          ? "ຕິດຕາມການຂຸດຄົ້ນດ້ວຍ Drone"
          : "Drone Monitoring Hub",
      to: "/drone-monitoring",
      icon: PlaneIcon,
      isActive: isActive("/drone-monitoring"),
    },
    {
      label:
        language === "lo"
          ? "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ"
          : "Transport Route Tracking",
      to: "/transport-route-tracking",
      icon: NavigationIcon,
      isActive: isActive("/transport-route-tracking"),
    },
    {
      label: language === "lo" ? "ຄຸ້ມຄອງພາຫະນະ" : "Vehicle & Driver Management",
      to: "/fleet-management",
      icon: TruckIcon,
      isActive:
        isActive("/fleet-management") ||
        isActive("/machinery-tracking") ||
        isActive("/field-gps"),
    },
  ];

  const reportItems: MenuItem[] = [
    {
      label: t(s.reportsMenu, language),
      to: "/reports",
      icon: FileBarChart2Icon,
      isActive: isActive("/reports"),
    },
  ];

  // ── Collapsed rail / hover-flyout source of truth ─────────────────
  // Internal Admin items lifted to component scope (previously inline in
  // the expanded render) so the collapsed rail can reuse the exact set.
  const internalAdminItems: MenuItem[] = [
    {
      // Visual org chart drawing tree from the Organization + Staff data.
      label: language === "lo" ? "ໂຄງຮ່າງການຈັດຕັ້ງ" : "Org Chart",
      to: "/org-chart",
      icon: GitBranchIcon,
      isActive: isActive("/org-chart"),
    },
    {
      label: t(s.staffManagement, language),
      to: "/staff-management",
      icon: UsersIcon,
      isActive: isActive("/staff-management"),
    },
  ];

  // Government-revenue children visible to this user (super-admin sees all).
  const visGovRevSubItems = isSuperAdmin
    ? govRevenueSubItems
    : govRevenueSubItems.filter((i) => showMenu(i.to));

  // navGroups — ONE entry per expanded-sidebar group, in the SAME order.
  // The collapsed rail renders these as a single parent icon each, with the
  // group's child items shown in a hover flyout. Built from the exact same
  // *Items arrays the expanded sidebar maps over, so the two views can never
  // drift: a route lives in exactly one group, so at most one parent icon
  // highlights at a time (previously /resource-calculation lit two icons).
  type RailChild = {
    to: string;
    label: string;
    icon: React.ElementType;
    isActive: boolean;
    // When set, the flyout item runs this instead of a plain Link navigation.
    // Used for module/tab sub-views that are driven by events + query params
    // (e.g. the alarm dashboard module, user-settings tabs) rather than a
    // standalone route — mirrors the expanded sidebar's custom handlers.
    onClick?: () => void;
  };
  type RailGroup = {
    key: string;
    title: string;
    icon: React.ElementType;
    items: RailChild[];
    active: boolean;
  };
  const railChildren = (items: MenuItem[]): RailChild[] =>
    items
      .filter((i) => canShowNav(i.to))
      .map((i) => ({
        to: i.to,
        label: i.label,
        icon: i.icon,
        isActive: i.isActive,
      }));

  const navGroups: RailGroup[] = [];
  const pushGroup = (
    visible: boolean,
    key: string,
    title: string,
    icon: React.ElementType,
    items: RailChild[],
    extraActive = false,
  ) => {
    if (visible && items.length > 0) {
      navGroups.push({
        key,
        title,
        icon,
        items,
        active: extraActive || items.some((i) => i.isActive),
      });
    }
  };

  // 1. Overview (system dashboard + Government Revenue children)
  pushGroup(
    canShowRevenueOverview,
    "overview",
    language === "lo" ? "ພາບລວມ" : "Overview",
    LayoutDashboardIcon,
    [
      ...railChildren(dashboardItems),
      ...visGovRevSubItems.map((i) => ({
        to: i.to,
        label: i.label,
        icon: i.icon,
        isActive: i.isActive,
      })),
    ],
    location === "/" || isGovRevenueActive,
  );

  // 2. Operations Hub (Task / Approval / Operations Report)
  pushGroup(
    true,
    "operations",
    language === "lo" ? "ໜ່ວຍງານປະຕິບັດງານ" : "Operations Hub",
    BriefcaseIcon,
    railChildren(myWorkspaceItems),
  );

  // 3. Corporate & Project Governance
  pushGroup(
    show("company_concession"),
    "company",
    language === "lo"
      ? "ການຄຸ້ມຄອງບໍລິສັດ ແລະ ໂຄງການ"
      : "Corporate & Project Governance",
    Building2Icon,
    railChildren(allCompanyConcessionItems),
  );

  // 4. Production & Inventory
  pushGroup(
    show("quota_permit"),
    "production",
    language === "lo" ? "ການຜະລິດ ແລະ ຄັງແຮ່ທາດ" : "Production & Inventory",
    PickaxeIcon,
    railChildren(quotaPermitItems),
  );

  // 5. Revenue, Sales & Tax  (legacy var name `logisticsItems`)
  // Guard: logistics OR quota_permit — /quota-management belongs to the
  // quota_permit module in ALL_MENU_ITEMS even though it lives in this
  // section.  Gating on logistics alone hides it for roles that only have
  // quota_permit access.  Per-item showMenu() filtering still applies.
  pushGroup(
    show("logistics") || show("quota_permit"),
    "revenue-sales-tax",
    language === "lo" ? "ການຈຳໜ່າຍ ແລະ ພາສີ" : "Revenue, Sales & Tax",
    ReceiptIcon,
    railChildren(logisticsItems),
  );

  // 6. Oversight & Monitoring  (legacy var name `fieldMonitoringItems`)
  pushGroup(
    show("logistics"),
    "oversight",
    language === "lo" ? "ການຕິດຕາມ ແລະ ກວດກາ" : "Oversight & Monitoring",
    ShieldCheckIcon,
    railChildren(fieldMonitoringItems),
  );

  // 7. Internal Admin
  pushGroup(
    show("internal_admin"),
    "internal-admin",
    t(s.grpInternalAdmin, language),
    UsersIcon,
    railChildren(internalAdminItems),
  );

  // 8. Analytics & Reporting (reports + standalone Analytics page + alarm)
  pushGroup(
    show("analytics"),
    "analytics",
    t(s.grpAnalyticsReporting, language),
    BarChart3Icon,
    [
      ...railChildren(reportItems),
      // ລະບົບແຈ້ງເຕືອນ — a dashboard module-view (/?module=alarm), not a
      // standalone route, so it uses the same event-driven handler as the
      // expanded sidebar rather than a plain Link.
      ...(showMenu("/alarm")
        ? [
            {
              to: "/?module=alarm",
              label: language === "lo" ? "ລະບົບແຈ້ງເຕືອນ" : "Alarm System",
              icon: BellRingIcon,
              isActive:
                isOverviewModulePage && currentOverviewModule === "alarm",
              onClick: () => {
                if (location !== "/") {
                  setLocation("/");
                  setTimeout(() => {
                    window.history.replaceState({}, "", `${ADMIN_BASE}/?module=alarm`);
                    window.dispatchEvent(
                      new CustomEvent("overview-module", { detail: "alarm" }),
                    );
                  }, 50);
                } else {
                  window.history.pushState({}, "", `${ADMIN_BASE}/?module=alarm`);
                  window.dispatchEvent(
                    new CustomEvent("overview-module", { detail: "alarm" }),
                  );
                }
                setCurrentOverviewModule("alarm");
              },
            },
          ]
        : []),
    ],
  );

  // 9. Website Management
  pushGroup(
    showMenu("/website-management"),
    "website",
    language === "lo" ? "ການຈັດການເວັບໄຊທ໌" : "Website Management",
    GlobeIcon,
    [
      {
        to: "/website-management",
        label: language === "lo" ? "ຈັດການເວັບໄຊທ໌" : "Website Management",
        icon: GlobeIcon,
        isActive: isActive("/website-management"),
      },
    ],
  );

  // 10. System Admin / Settings — built to mirror the expanded section
  // exactly: primary items → user-settings tabs (ຜູ້ໃຊ້ລະບົບ / ສິດເຂົ້າໃຊ້ງານ)
  // → Quick Login → trailing items (audit-log, system-settings).
  pushGroup(
    showSystemAdminSection,
    "system-admin",
    t(s.superAdmin, language),
    SettingsIcon,
    [
      ...systemAdminPrimaryItems.map((i) => ({
        to: i.to,
        label: i.label,
        icon: i.icon,
        isActive: i.isActive,
      })),
      ...(canShowUserSettings
        ? userSettingsTabItems.map((tab) => ({
            to: userSettingsHrefForTab(tab.tab),
            label: tab.label,
            icon: UserCogIcon,
            isActive: tab.isActive,
            onClick: () => {
              setCurrentUserTab(tab.tab);
              setLocation(userSettingsHrefForTab(tab.tab));
              window.dispatchEvent(
                new CustomEvent("user-settings-tab", { detail: tab.tab }),
              );
            },
          }))
        : []),
      ...(canShowQuickLogin
        ? [
            {
              to: "/quick-login-management",
              label: language === "lo" ? "ຈັດການ Quick Login" : "Quick Login",
              icon: ZapIcon,
              isActive: isActive("/quick-login-management"),
            },
          ]
        : []),
      ...systemAdminTrailingItems.map((i) => ({
        to: i.to,
        label: i.label,
        icon: i.icon,
        isActive: i.isActive,
      })),
    ],
  );

  if (isMinister) {
    const isOverviewActive = location === "/";
    return (
      <aside className="w-[280px] min-w-[280px] max-w-[280px] h-screen flex flex-col border-r border-[#dedcff] dark:border-[#1e2235] bg-white dark:bg-[#16192a] transition-all duration-300 overflow-hidden">
        <header className="h-[76px] flex items-center gap-2 px-4 bg-white dark:bg-[#16192a] border-b border-[#dedcff] dark:border-[#1e2235]">
          <img
            src={dynamicLogo}
            alt="MTS Logo"
            className="w-12 h-12 rounded-xl object-contain"
          />
          <div className="min-w-0">
            <p className="font-bold text-[#312e81] dark:text-[#a5b4fc] text-[13px]  leading-tight">
              ກະຊວງການເງິນ
            </p>
            <p className="text-[10px] text-[#94a3b8] ">ລະບົບຕິດຕາມແຮ່ທາດ</p>
          </div>
        </header>
        <ScrollArea className="flex-1 py-3 px-3">
          <nav className="flex flex-col gap-1">
            <SidebarItem
              item={{
                label: t(s.systemOverview, language),
                to: "/",
                icon: LayoutDashboardIcon,
                isActive: isOverviewActive,
              }}
              onNavigate={onNavigate}
              badgeCounts={badgeCounts}
            />
          </nav>
        </ScrollArea>
        {/* Footer — single-line copyright strip. Previously this
            stacked h-[46px] + py-3 + pt-[14px] pb-[14px] + mt-[7px]
            mb-[7px] which produced ~60px of vertical waste for one
            line of 11px text. Trimmed to a tight 28px row with a
            small top border so it still reads as a footer. */}
        <footer className="h-7 flex items-center justify-center px-2 bg-white dark:bg-[#16192a] border-t border-[#e2e8f0] dark:border-[#1e2235]">
          <p className="text-center text-magic-workprimaryprimary-01 text-[11px] leading-none">
            {dynamicFooter}
          </p>
        </footer>
      </aside>
    );
  }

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
            {navGroups.map((group) => (
              <HoverCard key={group.key} openDelay={60} closeDelay={120}>
                <HoverCardTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={group.title}
                    title={group.title}
                    className={`w-12 h-10 rounded-xl ${group.active ? activeClass : "bg-white dark:bg-[#16192a] hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`}
                    onClick={() => {
                      const dest = group.items[0]?.to;
                      if (dest) {
                        setLocation(dest);
                        onNavigate?.();
                      }
                    }}
                  >
                    <group.icon
                      className={`w-5 h-5 ${group.active ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                    />
                  </Button>
                </HoverCardTrigger>
                <HoverCardContent
                  side="right"
                  align="start"
                  sideOffset={10}
                  className="w-60 p-1.5"
                >
                  <p className="mx-1 mt-0.5 mb-1.5 rounded-lg bg-[#1e40af] px-3 py-1.5 text-[12px] font-semibold text-white">
                    {group.title}
                  </p>
                  <div className="flex flex-col gap-0.5">
                    {group.items.map((item) => {
                      const itemCls = `w-full h-9 justify-start gap-2 px-2.5 rounded-lg text-[13px] ${item.isActive ? activeClass : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`;
                      const itemInner = (
                        <>
                          <item.icon
                            className={`w-4 h-4 shrink-0 ${item.isActive ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                          />
                          <span
                            className={`truncate ${item.isActive ? activeText : inactiveText}`}
                          >
                            {item.label}
                          </span>
                        </>
                      );
                      // Event-driven sub-views (alarm module, user-settings
                      // tabs) navigate via their handler, not a plain Link.
                      return item.onClick ? (
                        <Button
                          key={item.to}
                          variant="ghost"
                          className={itemCls}
                          onClick={() => {
                            item.onClick!();
                            onNavigate?.();
                          }}
                        >
                          {itemInner}
                        </Button>
                      ) : (
                        <Link key={item.to} to={item.to} onClick={onNavigate}>
                          <Button variant="ghost" className={itemCls}>
                            {itemInner}
                          </Button>
                        </Link>
                      );
                    })}
                  </div>
                </HoverCardContent>
              </HoverCard>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer (minimized rail variant) — matched to the expanded
            sidebar trim. Was h-[46px] py-3; now h-7 with a single
            border-top divider so the rail keeps a clean baseline. */}
        <footer className="h-7 flex items-center justify-center px-1 bg-white dark:bg-[#16192a] border-t border-[#e2e8f0] dark:border-[#1e2235]">
          <p className="text-center text-magic-workprimaryprimary-01 text-[10px] leading-none">
            {dynamicFooter}
          </p>
        </footer>
      </aside>
    );
  }

  return (
    <aside className="w-[280px] min-w-[280px] max-w-[280px] h-screen flex flex-col border-r border-[#dedcff] dark:border-[#1e2235] bg-white dark:bg-[#16192a] transition-all duration-300 overflow-hidden">
      <header className="h-[124px] flex flex-col items-center justify-center gap-1 bg-white dark:bg-[#16192a]">
        <img
          src={dynamicLogo}
          alt="MTS Logo"
          className="w-[92px] h-[92px] rounded-[22px] object-contain"
        />
      </header>
      <ScrollArea className="flex-1 px-2.5 pb-3 overflow-hidden">
        <nav className="flex flex-col gap-4 overflow-hidden">
          {canShowRevenueOverview &&
            (() => {
              const fDash = dashboardItems.filter((i) => showMenu(i.to));
              const overviewItem = fDash.find((i) => i.to === "/");
              const otherDashboardItems = fDash.filter((i) => i.to !== "/");
              const isOvActive =
                isOverviewModulePage && currentOverviewModule === "overview";
              const canShowGovRevenueParent = showMenu("/government-revenue");
              const visGovRevSubItems = isSuperAdmin
                ? govRevenueSubItems
                : govRevenueSubItems.filter((item) => showMenu(item.to));
              const isGovAnyActive = visGovRevSubItems.some((i) => i.isActive);
              const showGovRev =
                canShowGovRevenueParent || visGovRevSubItems.length > 0;
              if (
                !overviewItem &&
                otherDashboardItems.length === 0 &&
                !showGovRev
              )
                return null;
              const govRevenueMenuItem: MenuItem = {
                label:
                  language === "lo" ? "ລາຍຮັບພາກລັດ" : "Government Revenue",
                // The standalone /government-revenue page was removed; when this
                // parent has no expandable children it falls back to a plain
                // link, so point it at its first existing child route instead
                // of the dead route (which would hit the dev 404 card).
                to: "/customs",
                icon: WalletIcon,
                isActive: isGovRevenueActive || isGovAnyActive,
              };
              const govRevenueOpen =
                isGovRevenueOpen || isGovRevenueActive || isGovAnyActive;
              const govRevBlock =
                !showGovRev ? null : visGovRevSubItems.length > 0 ? (
                  <div className="flex flex-col gap-0.5">
                    <Button
                      variant="ghost"
                      className={`${menuBtnBase} ${isGovAnyActive ? activeGroupClass : inactiveClass}`}
                      data-testid="sidebar-gov-revenue-parent"
                      aria-expanded={govRevenueOpen}
                      data-state={govRevenueOpen ? "open" : "closed"}
                      onClick={() => setIsGovRevenueOpen((open) => !open)}
                    >
                      <WalletIcon
                        className={`w-[18px] h-[18px] shrink-0 ${isGovAnyActive ? "text-[#4f46e5] dark:text-[#a5b4fc]" : "text-[#94a3b8]"}`}
                      />
                      <span className="flex-1 text-left  text-[14px] text-[#475569] dark:text-[#94a3b8] font-normal">
                        {language === "lo"
                          ? "ລາຍຮັບພາກລັດ"
                          : "Government Revenue"}
                      </span>
                      <span className="grid place-items-center transition-transform duration-300 active:scale-90">
                        {govRevenueOpen ? (
                          <ChevronsDownUpIcon className="w-4 h-4 text-[#94a3b8]" />
                        ) : (
                          <ChevronsUpDownIcon className="w-4 h-4 text-[#94a3b8]" />
                        )}
                      </span>
                    </Button>
                    {govRevenueOpen && (
                      <div className="flex flex-col gap-0.5 mt-0.5 mb-1 animate-in fade-in slide-in-from-top-1 duration-200">
                        {visGovRevSubItems.map((item, index) => (
                          <div
                            key={`gov-${index}`}
                            className="flex items-center pl-5"
                          >
                            <div className="w-px self-stretch mx-1.5 bg-[#e2e8f0] dark:bg-[#2d3348]" />
                            <a
                              href={
                                item.to ?? `/government-revenue?tab=${item.tab}`
                              }
                              className="flex-1 min-w-0"
                              onClick={(e) => {
                                e.preventDefault();
                                if (item.to) {
                                  setLocation(item.to);
                                  onNavigate?.();
                                  return;
                                }
                                if (location !== "/government-revenue") {
                                  setLocation("/government-revenue");
                                  setTimeout(() => {
                                    window.history.replaceState(
                                      {},
                                      "",
                                      `/government-revenue?tab=${item.tab}`,
                                    );
                                    window.dispatchEvent(
                                      new CustomEvent("gov-revenue-tab", {
                                        detail: item.tab,
                                      }),
                                    );
                                  }, 50);
                                } else {
                                  window.history.pushState(
                                    {},
                                    "",
                                    `/government-revenue?tab=${item.tab}`,
                                  );
                                  window.dispatchEvent(
                                    new CustomEvent("gov-revenue-tab", {
                                      detail: item.tab,
                                    }),
                                  );
                                }
                                setCurrentGovTab(item.tab);
                                onNavigate?.();
                              }}
                              data-testid={`sidebar-gov-revenue-${item.tab}`}
                            >
                              <Button
                                variant="ghost"
                                className={`w-full h-8 justify-start gap-2 px-2.5 rounded-xl text-[14px] ${item.isActive ? activeClass : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`}
                              >
                                <item.icon
                                  className={`w-3.5 h-3.5 shrink-0 ${item.isActive ? "text-[#4f46e5] dark:text-[#a5b4fc]" : "text-[#b0aee8] dark:text-[#6b6fa0]"}`}
                                />
                                <span
                                  className={` text-[14px] truncate ${item.isActive ? "font-semibold " + activeText : "font-normal " + inactiveText}`}
                                >
                                  {item.label}
                                </span>
                              </Button>
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <SidebarItem
                    item={govRevenueMenuItem}
                    onNavigate={onNavigate}
                    badgeCounts={badgeCounts}
                  />
                );
              return (
                <CollapsibleSection
                  title={language === "lo" ? "ພາບລວມ" : "Overview"}
                  defaultOpen={isOverviewModulePage}
                >
                  {overviewItem && (
                    <a
                      href={`${ADMIN_BASE}/?module=overview`}
                      className="w-full block"
                      onClick={(e) => {
                        e.preventDefault();
                        if (location !== "/") {
                          setLocation("/");
                          setTimeout(() => {
                            window.history.replaceState(
                              {},
                              "",
                              `${ADMIN_BASE}/?module=overview`,
                            );
                            window.dispatchEvent(
                              new CustomEvent("overview-module", {
                                detail: "overview",
                              }),
                            );
                          }, 50);
                        } else {
                          window.history.pushState({}, "", `${ADMIN_BASE}/?module=overview`);
                          window.dispatchEvent(
                            new CustomEvent("overview-module", {
                              detail: "overview",
                            }),
                          );
                        }
                        setCurrentOverviewModule("overview");
                        onNavigate?.();
                      }}
                      data-testid="sidebar-overview-overview"
                    >
                      <Button
                        variant="ghost"
                        className={`${menuBtnBase} ${isOvActive ? activeClass : inactiveClass}`}
                      >
                        <LayoutDashboardIcon
                          className={`w-[18px] h-[18px] shrink-0 ${isOvActive ? activeText : "text-[#94a3b8]"}`}
                        />
                        <span
                          className={`flex-1 text-left ${menuTextBase} ${isOvActive ? activeText : inactiveText}`}
                        >
                          {language === "lo"
                            ? "ພາບລວມທັງໝົດ"
                            : "Executive Dashboard"}
                        </span>
                      </Button>
                    </a>
                  )}
                  {otherDashboardItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                  {govRevBlock}
                </CollapsibleSection>
              );
            })()}

          {/* ໜ່ວຍງານປະຕິບັດງານ (Operations Hub) — sits directly under
              Overview so the officer's daily desk is the first thing
              they see after the Dashboard. Always rendered (no
              permission gate). */}
          {(() => {
            const fItems = myWorkspaceItems.filter((i) => showMenu(i.to));
            if (fItems.length === 0) return null;
            const isWorkspaceActive = myWorkspaceItems.some((i) => i.isActive);
            return (
              <CollapsibleSection
                title={
                  language === "lo"
                    ? "ໜ່ວຍງານປະຕິບັດງານ"
                    : "Operations Hub"
                }
                defaultOpen={isWorkspaceActive}
                hasActive={isWorkspaceActive}
              >
                {fItems.map((item) => (
                  <SidebarItem
                    key={item.to}
                    item={item}
                    onNavigate={onNavigate}
                    badgeCounts={badgeCounts}
                  />
                ))}
              </CollapsibleSection>
            );
          })()}

          {/* The standalone Approval Management collapsible section was
              removed — its item now lives under "ໜ່ວຍງານປະຕິບັດງານ" /
              Operations Hub as a sub-item, alongside My Tasks and
              Operations Report. */}

          {show("company_concession") &&
            (() => {
              const fItems = allCompanyConcessionItems.filter((i) =>
                showMenu(i.to),
              );
              if (fItems.length === 0) return null;
              const isCompanyActive = allCompanyConcessionItems.some(
                (i) => i.isActive,
              );
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການຄຸ້ມຄອງບໍລິສັດ ແລະ ໂຄງການ"
                      : "Corporate & Project Governance"
                  }
                  defaultOpen={isCompanyActive}
                  hasActive={isCompanyActive}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {show("quota_permit") &&
            (() => {
              const fItems = quotaPermitItems.filter((i) => showMenu(i.to));
              if (fItems.length === 0) return null;
              const isQuotaActive = fItems.some((i) => i.isActive);
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການຜະລິດ ແລະ ຄັງແຮ່ທາດ"
                      : "Production & Inventory"
                  }
                  defaultOpen={isQuotaActive}
                  hasActive={isQuotaActive}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {/* Mining Operations Monitoring — moved directly under the
              Mineral & Mining group (was previously bundled below the
              Logistics section). */}
          {/* ─ ໝວດ 3: Revenue, Sales & Tax — rendered BEFORE Oversight
              so the 4 main workflow groups read top-to-bottom:
              Corporate → Production → Revenue → Oversight. ─ */}
          {(show("logistics") || show("quota_permit")) &&
            (() => {
              const fItems = logisticsItems.filter((i) => showMenu(i.to));
              if (fItems.length === 0) return null;
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການຈຳໜ່າຍ ແລະ ພາສີ"
                      : "Revenue, Sales & Tax"
                  }
                  defaultOpen={fItems.some((i) => i.isActive)}
                  hasActive={fItems.some((i) => i.isActive)}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {/* ─ ໝວດ 4: Oversight & Monitoring ─ */}
          {show("logistics") &&
            (() => {
              const fMonitorItems = fieldMonitoringItems.filter((i) =>
                showMenu(i.to),
              );
              if (fMonitorItems.length === 0) return null;
              const isFieldActive = fMonitorItems.some((i) => i.isActive);
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການຕິດຕາມ ແລະ ກວດກາ"
                      : "Oversight & Monitoring"
                  }
                  defaultOpen={isFieldActive}
                  hasActive={isFieldActive}
                >
                  {fMonitorItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {show("internal_admin") &&
            (() => {
              const visibleItems = internalAdminItems.filter((item) =>
                canShowNav(item.to),
              );
              if (visibleItems.length === 0) return null;
              return (
                <CollapsibleSection
                  title={t(s.grpInternalAdmin, language)}
                  defaultOpen={visibleItems.some((item) => item.isActive)}
                  hasActive={visibleItems.some((item) => item.isActive)}
                >
                  {visibleItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {show("analytics") &&
            (() => {
              const fReports = reportItems.filter((i) => showMenu(i.to));
              const showAnalyticsEntry = false; // /analytics page removed
              const showAlarmEntry = showMenu("/alarm");
              if (
                fReports.length === 0 &&
                !showAnalyticsEntry &&
                !showAlarmEntry
              )
                return null;
              const isAnalyticsActive =
                isOverviewModulePage && currentOverviewModule === "analytics";
              const isAlarmActive =
                isOverviewModulePage && currentOverviewModule === "alarm";
              return (
                <CollapsibleSection
                  title={t(s.grpAnalyticsReporting, language)}
                  defaultOpen={
                    fReports.some((i) => i.isActive) ||
                    isAnalyticsActive ||
                    isAlarmActive
                  }
                  hasActive={
                    fReports.some((i) => i.isActive) ||
                    isAnalyticsActive ||
                    isAlarmActive
                  }
                >
                  {fReports.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                      badgeCounts={badgeCounts}
                    />
                  ))}
                  {showAlarmEntry &&
                    (() => {
                      const alarmBadge = badgeCounts["/?module=alarm"];
                      const showAlarmBadge =
                        !!alarmBadge && alarmBadge.count > 0;
                      return (
                        <a
                          href={`${ADMIN_BASE}/?module=alarm`}
                          className="w-full block"
                          onClick={(e) => {
                            e.preventDefault();
                            if (location !== "/") {
                              setLocation("/");
                              setTimeout(() => {
                                window.history.replaceState(
                                  {},
                                  "",
                                  `${ADMIN_BASE}/?module=alarm`,
                                );
                                window.dispatchEvent(
                                  new CustomEvent("overview-module", {
                                    detail: "alarm",
                                  }),
                                );
                              }, 50);
                            } else {
                              window.history.pushState(
                                {},
                                "",
                                `${ADMIN_BASE}/?module=alarm`,
                              );
                              window.dispatchEvent(
                                new CustomEvent("overview-module", {
                                  detail: "alarm",
                                }),
                              );
                            }
                            setCurrentOverviewModule("alarm");
                            onNavigate?.();
                          }}
                          data-testid="sidebar-alarm-standalone"
                        >
                          <Button
                            variant="ghost"
                            className={`${menuBtnBase} ${isAlarmActive ? activeGroupClass : inactiveClass}`}
                          >
                            <span className="relative shrink-0">
                              <BellRingIcon
                                className={`w-[18px] h-[18px] ${isAlarmActive ? activeGroupText : "text-[#94a3b8]"}`}
                              />
                              {showAlarmBadge && (
                                <SidebarBadge badge={alarmBadge!} mode="dot" />
                              )}
                            </span>
                            <span
                              className={`flex-1 text-left ${menuTextBase} ${isAlarmActive ? activeGroupText : inactiveText}`}
                            >
                              ລະບົບແຈ້ງເຕືອນ
                            </span>
                            {showAlarmBadge && (
                              <SidebarBadge badge={alarmBadge!} mode="inline" />
                            )}
                          </Button>
                        </a>
                      );
                    })()}
                </CollapsibleSection>
              );
            })()}

          {/* ──  ການຈັດການເວັບໄຊທ໌ (Website Management / CMS) ──
              Sits as its OWN top-level sidebar section just ABOVE the
              ການຕັ້ງຄ່າ group so PR / content editors can find it without
              navigating the system-admin tree. */}
          {showMenu("/website-management") &&
            (() => {
              const websiteActive = isActive("/website-management");
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການຈັດການເວັບໄຊທ໌"
                      : "Website Management"
                  }
                  defaultOpen={websiteActive}
                  hasActive={websiteActive}
                >
                  <SidebarItem
                    item={{
                      label:
                        language === "lo"
                          ? "ຈັດການເນື້ອຫາເວັບໄຊທ໌"
                          : "Manage Website Content",
                      to: "/website-management",
                      icon: GlobeIcon,
                      isActive: websiteActive,
                    }}
                    onNavigate={onNavigate}
                    badgeCounts={badgeCounts}
                  />
                </CollapsibleSection>
              );
            })()}

          {showSystemAdminSection && (
            <CollapsibleSection title={t(s.superAdmin, language)}>
              {systemAdminPrimaryItems.map((item) => (
                <SidebarItem
                  key={item.to}
                  item={item}
                  onNavigate={onNavigate}
                  badgeCounts={badgeCounts}
                />
              ))}

              {(canShowUserSettings || canShowQuickLogin) &&
                (() => {
                  const userSettingsActive =
                    isActive("/user-settings") ||
                    isActive("/quick-login-management");
                  const userSettingsOpen =
                    isUserSettingsOpen || userSettingsActive;

                  return (
                    <div className="flex flex-col gap-0.5">
                      <Button
                        variant="ghost"
                        data-testid="sidebar-user-settings-trigger"
                        className={`${menuBtnBase} ${userSettingsActive ? activeGroupClass : inactiveClass}`}
                        aria-expanded={userSettingsOpen}
                        data-state={userSettingsOpen ? "open" : "closed"}
                        onClick={() => {
                          setIsUserSettingsOpen((open) => !open);
                          if (!isActive("/user-settings")) {
                            if (canShowUserSettings) {
                              setLocation(userSettingsHrefForTab("users"));
                              setTimeout(() => {
                                window.dispatchEvent(
                                  new CustomEvent("user-settings-tab", {
                                    detail: "users",
                                  }),
                                );
                              }, 50);
                            } else if (canShowQuickLogin) {
                              setLocation("/quick-login-management");
                            }
                          }
                        }}
                      >
                        <UserCogIcon
                          className={`w-[18px] h-[18px] shrink-0 ${userSettingsActive ? activeGroupText : "text-[#94a3b8]"}`}
                        />
                        <span
                          className={`flex-1 text-left ${menuTextBase} ${userSettingsActive ? activeGroupText : inactiveText}`}
                        >
                          {t(s.userSettings, language)}
                        </span>
                        <span className="grid place-items-center transition-transform duration-300 active:scale-90">
                          {userSettingsOpen ? (
                            <ChevronsDownUpIcon className="w-4 h-4 text-[#94a3b8]" />
                          ) : (
                            <ChevronsUpDownIcon className="w-4 h-4 text-[#94a3b8]" />
                          )}
                        </span>
                      </Button>
                      {userSettingsOpen && (
                        <div className="flex flex-col p-0.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          {canShowUserSettings &&
                            userSettingsTabItems.map((item, index) => (
                              <div
                                key={index}
                                className="flex items-center gap-1.5 pl-6"
                              >
                                <div className="w-px self-stretch bg-[#e2e8f0] dark:bg-[#2d3348]" />
                                <Link
                                  to={userSettingsHrefForTab(item.tab)}
                                  className={`flex-1 flex items-center gap-1.5 px-3 h-8 rounded-xl text-[14px] cursor-pointer ${item.isActive ? activeClass : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`}
                                  data-testid={`sidebar-user-settings-${item.tab}`}
                                  onClick={() => {
                                    setCurrentUserTab(item.tab);
                                    window.dispatchEvent(
                                      new CustomEvent("user-settings-tab", {
                                        detail: item.tab,
                                      }),
                                    );
                                    onNavigate?.();
                                  }}
                                >
                                  <span
                                    className={`${menuTextBase} text-[14px] ${item.isActive ? activeText : inactiveText}`}
                                  >
                                    {item.label}
                                  </span>
                                </Link>
                              </div>
                            ))}
                          {/* Quick Login Management — sibling of the
                              user-settings tabs but routes to its own page. */}
                          {canShowQuickLogin && (
                            <div className="flex items-center gap-1.5 pl-6">
                              <div className="w-px self-stretch bg-[#e2e8f0] dark:bg-[#2d3348]" />
                              <Link
                                to="/quick-login-management"
                                className={`flex-1 flex items-center gap-1.5 px-3 h-8 rounded-xl text-[14px] cursor-pointer ${isActive("/quick-login-management")
                                  ? activeClass
                                  : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"
                                  }`}
                                data-testid="sidebar-quick-login-management"
                                onClick={() => {
                                  onNavigate?.();
                                }}
                              >
                                <ZapIcon
                                  className={`w-[14px] h-[14px] shrink-0 ${isActive("/quick-login-management")
                                    ? activeText
                                    : "text-[#94a3b8]"
                                    }`}
                                />
                                <span
                                  className={`${menuTextBase} text-[14px] ${isActive("/quick-login-management")
                                    ? activeText
                                    : inactiveText
                                    }`}
                                >
                                  {language === "lo"
                                    ? "ຈັດການ Quick Login"
                                    : "Quick Login"}
                                </span>
                              </Link>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {systemAdminTrailingItems.map((item) => (
                <SidebarItem
                  key={item.to}
                  item={item}
                  onNavigate={onNavigate}
                  badgeCounts={badgeCounts}
                />
              ))}
            </CollapsibleSection>
          )}
        </nav>
      </ScrollArea>
      <footer className="h-[46px] flex items-center justify-center px-0 py-3 bg-white dark:bg-[#16192a] border-r border-[#dbe5ff] dark:border-[#1e2235] pt-[14px] pb-[14px] mt-[7px] mb-[7px] ml-[-1px] mr-[-1px]">
        <p className="flex-1 text-center text-magic-workprimaryprimary-01  text-[11px] leading-3">
          {dynamicFooter}
        </p>
      </footer>
    </aside>
  );
};
