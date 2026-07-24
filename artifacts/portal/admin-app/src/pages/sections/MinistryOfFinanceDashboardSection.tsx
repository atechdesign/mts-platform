import {
  BrainCircuitIcon,
  LayoutDashboardIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  Building2Icon,
  ShieldCheckIcon,
  GitBranchIcon,
  LandmarkIcon,
  UserCogIcon,
  SettingsIcon,
  CalculatorIcon,
  PickaxeIcon,
  TruckIcon,
  DollarSignIcon,
  ShipIcon,
  MapIcon,
  FileBarChart2Icon,
  LeafIcon,
  CogIcon,
  BoxIcon,
  TestTubeIcon,
  FileTextIcon,
  ArrowRightLeftIcon,
  QrCodeIcon,
  CoinsIcon,
  AlertTriangleIcon,
  TreesIcon,
  EyeIcon,
  ScrollTextIcon,
  BarChart3Icon,
  FlaskConicalIcon,
  GaugeIcon,
  UsersIcon,
  ScaleIcon,
  GavelIcon,
  CalendarIcon,
  SatelliteIcon,
  RouteIcon,
  ReceiptIcon,
  PackageIcon,
  CameraIcon,
  MegaphoneIcon,
  GitCompareArrowsIcon,
  BellRingIcon,
  MapPinIcon,
  CpuIcon,
  LinkIcon,
  ClipboardListIcon,
  LockIcon,
  WifiIcon,
  PlaneIcon,
  TrendingUpIcon,
  WalletIcon,
  FileBarChartIcon,
  SendIcon,
  DatabaseIcon,
  NavigationIcon,
  LayersIcon,
  VideoIcon,
  WarehouseIcon,
  Map,
  ZapIcon,
  SirenIcon,
  ArrowLeftRightIcon,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { adminHomeUrl, adminNavHref } from "@admin/lib/portalView";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@admin/components/ui/button";
import { useLanguage } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";
import { ScrollArea } from "@admin/components/ui/scroll-area";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@admin/components/ui/hover-card";
import { useDynamicLogo } from "@admin/lib/useDynamicLogo";
import {
  getVisibleModules,
  getVisibleMenuItems,
  EVENT_NAME,
  syncConfigFromApi,
  type ModuleId,
} from "@admin/lib/moduleConfig";
import {
  useMenuBadgeCounts,
  badgeToneClasses,
  formatBadgeCount,
  markBadgeSeen,
  type BadgeInfo,
} from "@admin/lib/useMenuBadgeCounts";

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
}: {
  item: MenuItem;
  onNavigate?: () => void;
}) {
  // Auto-resolve badge from the global counts map (override allowed via item.badge)
  const { counts } = useMenuBadgeCounts();
  const badge = item.badge ?? counts[item.to];
  const showBadge = !!badge && badge.count > 0;

  // Auto-clear when user is already viewing this page (e.g., page refresh)
  useEffect(() => {
    if (item.isActive && showBadge) {
      markBadgeSeen(item.to);
    }
  }, [item.isActive, item.to, showBadge]);

  return (
    <Link to={adminNavHref(item.to)} onClick={onNavigate}>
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
      <Link to={adminNavHref(item.to)} className="flex-1 min-w-0" onClick={onNavigate}>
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

export const MinistryOfFinanceDashboardSection = ({
  onNavigate,
  minimized = false,
}: SidebarProps): JSX.Element => {
  const { language } = useLanguage();
  const s = translations.sidebar;
  const [location, setLocation] = useLocation();

  const { data: sysSettings } = useQuery<any>({
    queryKey: ["/api/system-config", "system_settings"],
    queryFn: () => {
      try {
        // TODO: migrate to /api/system-config — this queryFn still reads from LS instead of hitting the API
        // allowed: one-time legacy cleanup — mts_system_settings stale; real data is at /api/system-config (B.9)
        const raw = localStorage.getItem("mts_system_settings"); // allowed: one-time legacy cleanup
        if (raw) return JSON.parse(raw);
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
      return null;
    },
    staleTime: 60_000,
  });
  useEffect(() => {
    const handler = (e: Event) => {
      import("@admin/lib/queryClient").then(({ queryClient }) => {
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
  const [isGovRevenueOpen, setIsGovRevenueOpen] = useState(true);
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
    // Bump moduleVer once the sync settles so the visibility memos recompute
    // with the freshly-loaded per-role AND per-company menu overrides. Relying
    // only on the EVENT_NAME dispatch races the listener registration on first
    // mount (the event can fire before this effect subscribes), which left a
    // company's hidden menus visible until a hard refresh.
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
    return menuVis[route] !== false;
  };
  const canShowRevenueOverview =
    show("dashboard") ||
    show("rev_tax") ||
    show("rev_royalty") ||
    show("rev_resource") ||
    show("rev_fees") ||
    show("rev_concession_fee") ||
    show("rev_fines");

  const minimizedAdminItems = [
    {
      to: "/master-data",
      icon: ShieldCheckIcon,
      title: t(s.masterData, language),
      active: isActive("/master-data"),
    },
    {
      to: "/organization",
      icon: LandmarkIcon,
      title: t(s.organization, language),
      active: isActive("/organization"),
    },
    {
      to: "/user-settings",
      icon: UserCogIcon,
      title: t(s.userSettings, language),
      active: isActive("/user-settings"),
    },
    {
      to: "/quick-login-management",
      icon: ZapIcon,
      title: language === "lo" ? "ຈັດການ Quick Login" : "Quick Login",
      active: isActive("/quick-login-management"),
    },
    {
      to: "/module-management",
      icon: SettingsIcon,
      title: t(s.moduleManagement, language),
      active: isActive("/module-management"),
    },
    {
      to: "/formula-management",
      icon: CalculatorIcon,
      title: t(s.formulaManagement, language),
      active: isActive("/formula-management"),
    },
    {
      to: "/system-settings",
      icon: CogIcon,
      title: t(s.systemSettings, language),
      active: isActive("/system-settings"),
    },
  ].filter((item) => showMenu(item.to));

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
      tab: "users",
      isActive: isActive("/user-settings") && currentUserTab === "users",
    },
    {
      label: t(s.permissions, language),
      tab: "permissions",
      isActive: isActive("/user-settings") && currentUserTab === "permissions",
    },
  ];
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
      label: language === "lo" ? "ຄ່າທຳນຽມ & ຄ່າບໍລິການ" : "Fees & Services",
      tab: "fees",
      isActive: isActive("/fees-services"),
      to: "/fees-services",
      icon: ClipboardListIcon,
    },
    {
      label: language === "lo" ? "ຄ່າສຳປະທານ" : "Concession Fees",
      tab: "concession",
      isActive: isActive("/concession-fee"),
      to: "/concession-fee",
      icon: ScrollTextIcon,
    },
    {
      label:
        language === "lo" ? "ຄ່າປັບໃໝ & ລາຍຮັບອື່ນໆ" : "Fines & Other Rev.",
      tab: "fines",
      isActive: isActive("/fines-penalties"),
      to: "/fines-penalties",
      icon: AlertTriangleIcon,
    },
  ];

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

  const overviewModuleSubItems = [
    { id: "overview", label: "ພາບລວມທັງໝົດ", icon: "📊" },
    { id: "transport", label: "ຂົນສົ່ງ & ສົ່ງອອກ", icon: "🚛" },
  ];
  const isOverviewModulePage = location === "/";

  // ── ໝວດ 1: ບໍລິສັດ ແລະ ສຳປະທານ ──
  const companyInfoItems: MenuItem[] = [
    {
      label: t(s.companyDataManagement, language),
      to: "/company-management",
      icon: Building2Icon,
      isActive: isActive("/company-management"),
    },
  ];
  const concessionItems: MenuItem[] = [
    {
      label: t(s.concessionProjectManagement, language),
      to: "/concession-project",
      icon: CalendarIcon,
      isActive: isActive("/concession-project"),
    },
    {
      label: language === "lo" ? "ໃບອະນຸຍາດ" : "Licenses & Permits",
      to: "/licenses",
      icon: FileTextIcon,
      isActive: isActive("/licenses"),
    },
    {
      label: language === "lo" ? "ຈັດການແຮງງານ" : "Labor Management",
      to: "/labor-management",
      icon: UsersIcon,
      isActive: isActive("/labor-management"),
    },
    {
      label: language === "lo" ? "ຈັດການກະເປົາເງິນ" : "Company Wallet",
      to: "/company-wallet",
      icon: WalletIcon,
      isActive: isActive("/company-wallet"),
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
      label: language === "lo" ? "ໃບອະນຸຍາດ" : "Licenses & Permits",
      to: "/licenses",
      icon: FileTextIcon,
      isActive: isActive("/licenses"),
    },
    {
      label: language === "lo" ? "ຈັດການແຮງງານ" : "Labor Management",
      to: "/labor-management",
      icon: UsersIcon,
      isActive: isActive("/labor-management"),
    },
    {
      label: language === "lo" ? "ຈັດການກະເປົາເງິນ" : "Company Wallet",
      to: "/company-wallet",
      icon: WalletIcon,
      isActive: isActive("/company-wallet"),
    },
  ];

  // ── ໝວດ 2: ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ (merged) ──
  const quotaPermitItems: MenuItem[] = [
    {
      label:
        language === "lo"
          ? "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ"
          : "Quota & Sales Management",
      to: "/quota-management",
      icon: LayoutDashboardIcon,
      isActive:
        isActive("/quota-management") || isActive("/mineral-sales-declaration"),
    },
    {
      // ກວດຄຸນນະພາບແຮ່ທາດ — admin /mineral-quality-control design clone,
      // placed right below ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ (matches the 3003
      // sidebar grouping). Company-scoped via useSalesDeclarations.
      label:
        language === "lo" ? "ກວດຄຸນນະພາບແຮ່ທາດ" : "Mineral Quality Control",
      to: "/mineral-quality-control",
      icon: FlaskConicalIcon,
      isActive: isActive("/mineral-quality-control"),
    },
    {
      // Renamed ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ → ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ (2026-07);
      // stays right below ກວດຄຸນນະພາບແຮ່ທາດ.
      label:
        language === "lo"
          ? "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ"
          : "Mineral Movement Tracking",
      to: "/resource-calculation",
      icon: CalculatorIcon,
      isActive: isActive("/resource-calculation"),
    },
    {
      // ຕິດຕາມພາຫະນະຂົນສົ່ງ — admin /transport-manifest design clone
      // (QR manifest list + create), placed right below the mineral-movement
      // module per the 2026-07 portal-company menu spec.
      label:
        language === "lo" ? "ຕິດຕາມພາຫະນະຂົນສົ່ງ" : "Transport Manifest (QR)",
      to: "/transport-manifest",
      icon: QrCodeIcon,
      isActive: isActive("/transport-manifest"),
    },
    {
      label: language === "lo" ? "ຕິດຕາມການຜະລິດ" : "Production Monitoring",
      to: "/production-monitoring",
      icon: BarChart3Icon,
      isActive: isActive("/production-monitoring"),
    },
    {
      // Mineral Ledger — replaces the legacy "ຄັງແຮ່ທາດ / Inventory"
      // entry. Portal-side this is the company self-service ledger
      // (same admin design, but server-side scoped to the logged-in
      // company). /inventory still resolves via redirect in App.tsx so
      // old bookmarks keep working.
      label: language === "lo" ? "ບັນຊີແຮ່ທາດ" : "Mineral Ledger",
      to: "/mineral-ledger",
      icon: PackageIcon,
      isActive: isActive("/mineral-ledger"),
    },
    {
      label: language === "lo" ? "ລານພັກແຮ່ທາດ" : "Mineral Stockpiles",
      to: "/stockyard",
      icon: WarehouseIcon,
      isActive: isActive("/stockyard"),
    },
    {
      label: language === "lo" ? "ຄຸ້ມຄອງເຄື່ອງຈັກໜັກ" : "Heavy Machinery",
      to: "/heavy-machinery",
      icon: SettingsIcon,
      isActive: isActive("/heavy-machinery"),
    },
    // /mineral-quality and /mineral-market sidebar items removed (2026-05).
  ];

  // ── ໝວດ 4: ຄຸ້ມຄອງການຂົນສົ່ງ ──
  const logisticsItems: MenuItem[] = [
    {
      label: language === "lo" ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement",
      to: "/e-permit",
      icon: ArrowRightLeftIcon,
      isActive: isActive("/e-permit"),
    },
    {
      label: language === "lo" ? "ການແຈ້ງພາສີ" : "Tax Declaration",
      to: "/tax-declaration",
      icon: ReceiptIcon,
      isActive: isActive("/tax-declaration"),
    },
    {
      label: language === "lo" ? "ຄຸ້ມຄອງຍານພາຫະນະ" : "Fleet Management",
      to: "/machinery-tracking",
      icon: TruckIcon,
      isActive: isActive("/machinery-tracking"),
    },
    // /heavy-machinery moved up to the Mineral group (under Stockyard).
    // /checkpoint-officer removed (2026-05).
  ];
  // ການຕິດຕາມການຂຸດຄົ້ນ group removed (2026-05) — /fleet-management deleted;
  // /field-maps, /stockyard, /heavy-machinery moved to Company / Mineral groups.

  const operationsCalcItems: MenuItem[] = [
    {
      label:
        language === "lo" ? "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ" : "Resource Calculation",
      to: "/resource-calculation",
      icon: CalculatorIcon,
      isActive: isActive("/resource-calculation"),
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

  // Revenue & Budget Integration — sits between Field Monitoring and
  // Data Integration. CMS reconciles bank-transfer exports, LIFMIS
  // mirrors disbursement requests against the central financial system.
  const revenueIntegrationItems: MenuItem[] = [
    {
      label: language === "lo" ? "ເຊື່ອມລະບົບ CMS" : "CMS Integration",
      to: "/cms-integration",
      icon: ArrowLeftRightIcon,
      isActive: isActive("/cms-integration"),
    },
    {
      label: language === "lo" ? "ເຊື່ອມລະບົບ LIFMIS" : "LIFMIS Integration",
      to: "/lifmis-integration",
      icon: WalletIcon,
      isActive: isActive("/lifmis-integration"),
    },
  ];

  const dataIntegrationItems: MenuItem[] = [
    {
      label: t(s.internetStarlink, language),
      to: "/internet-starlink",
      icon: WifiIcon,
      isActive: isActive("/internet-starlink"),
    },
    {
      label: t(s.gpsIntegration, language),
      to: "/gps-integration",
      icon: SatelliteIcon,
      isActive: isActive("/gps-integration"),
    },
    {
      label: t(s.weighbridgeIntegration, language),
      to: "/weighbridge-integration",
      icon: ScaleIcon,
      isActive: isActive("/weighbridge-integration"),
    },
    {
      label: t(s.iotDevices, language),
      to: "/iot-devices",
      icon: CpuIcon,
      isActive: isActive("/iot-devices"),
    },
  ];

  const certificatesItems: MenuItem[] = [
    {
      label: language === "lo" ? "ລາຍເຊັນດິຈິຕອນ" : "E-Signature Approval",
      to: "/e-signature-approval",
      icon: ShieldCheckIcon,
      isActive: isActive("/e-signature-approval"),
    },
  ];

  const firstVisible = (items: MenuItem[]) =>
    items.filter((i) => showMenu(i.to))[0]?.to;

  const minimizedIcons: {
    to: string;
    icon: React.ElementType;
    title: string;
    isActive: boolean;
  }[] = [];
  if (show("dashboard")) {
    minimizedIcons.push({
      to: "/",
      icon: LayoutDashboardIcon,
      title: t(s.grpDashboard, language),
      isActive: isDashboardSection || isGovRevenueActive,
    });
  }
  if (show("company_concession")) {
    const visItems = allCompanyConcessionItems.filter((i) => showMenu(i.to));
    if (visItems.length > 0) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/company-management",
        icon: Building2Icon,
        title: t(s.grpCompanyConcession, language),
        isActive: allCompanyConcessionItems.some((i) => i.isActive),
      });
    }
  }

  if (show("quota_permit")) {
    const visItems = quotaPermitItems.filter((i) => showMenu(i.to));
    if (visItems.length > 0) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/quota-management",
        icon: PickaxeIcon,
        title:
          language === "lo"
            ? "ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ"
            : "Mineral & Mining",
        isActive: quotaPermitItems.some((i) => i.isActive),
      });
    }
  }
  if (show("logistics")) {
    const visItems = logisticsItems.filter((i) => showMenu(i.to));
    if (visItems.length > 0) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/machinery-tracking",
        icon: TruckIcon,
        title: t(s.grpLogisticsTransport, language),
        isActive: logisticsItems.some((i) => i.isActive),
      });
    }
  }
  if (show("revenue")) {
    const allRevenueItems = [...operationsCalcItems];
    const visItems = allRevenueItems.filter((i) => showMenu(i.to));
    const hasGovRevMin = showMenu("/government-revenue");
    if (visItems.length > 0 || hasGovRevMin) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/royalty-revenue",
        icon: CalculatorIcon,
        title: t(s.grpRevenueRoyalty, language),
        isActive: allRevenueItems.some((i) => i.isActive) || isGovRevenueActive,
      });
    }
  }
  if (show("analytics")) {
    const visItems = reportItems.filter((i) => showMenu(i.to));
    if (visItems.length > 0) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/reports",
        icon: BarChart3Icon,
        title: t(s.grpAnalyticsReporting, language),
        isActive: reportItems.some((i) => i.isActive),
      });
    }
  }
  if (show("data_integration")) {
    const visItems = dataIntegrationItems.filter((i) => showMenu(i.to));
    if (visItems.length > 0) {
      minimizedIcons.push({
        to: firstVisible(visItems) || "/gps-integration",
        icon: LinkIcon,
        title: t(s.grpDataIntegration, language),
        isActive: dataIntegrationItems.some((i) => i.isActive),
      });
    }
  }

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
            />
          </nav>
        </ScrollArea>
        <footer className="h-[46px] flex items-center justify-center px-0 py-3 bg-white dark:bg-[#16192a] border-r border-[#dbe5ff] dark:border-[#1e2235] pt-[14px] pb-[14px] mt-[7px] mb-[7px] ml-[-1px] mr-[-1px]">
          <p className="flex-1 text-center text-magic-workprimaryprimary-01  text-[11px] leading-3">
            {dynamicFooter}
          </p>
        </footer>
      </aside>
    );
  }

  // Hover guide for the minimized rail — a floating indigo pill naming the
  // module, portal-mounted via HoverCard so the ScrollArea can't clip it.
  const railHoverPill = (label: string) => (
    <HoverCardContent
      side="right"
      align="center"
      sideOffset={14}
      className="w-auto max-w-[260px] border-0 bg-[#1e40af] px-4 py-2.5 rounded-xl shadow-xl shadow-indigo-900/30"
    >
      <p className="text-[13px] font-semibold text-white whitespace-nowrap leading-none">
        {label}
      </p>
    </HoverCardContent>
  );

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
            {minimizedIcons.map((item) => (
              <HoverCard key={item.to} openDelay={60} closeDelay={100}>
                <HoverCardTrigger asChild>
                  <Link to={adminNavHref(item.to)} onClick={onNavigate}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={item.title}
                      className={`w-12 h-10 rounded-xl ${item.isActive ? activeClass : "bg-white dark:bg-[#16192a] hover:bg-[#f0eeff]"}`}
                    >
                      <item.icon
                        className={`w-5 h-5 ${item.isActive ? "text-[#4f46e5]" : ""}`}
                      />
                    </Button>
                  </Link>
                </HoverCardTrigger>
                {railHoverPill(item.title)}
              </HoverCard>
            ))}

            {minimizedAdminItems.length > 0 && (
              <>
                <div className="w-8 border-t border-[#e2e8f0] dark:border-[#2d3348] my-1" />
                {minimizedAdminItems.map((item) => (
                  <HoverCard key={item.to} openDelay={60} closeDelay={100}>
                    <HoverCardTrigger asChild>
                      <Link to={adminNavHref(item.to)} onClick={onNavigate}>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={item.title}
                          className={`w-12 h-10 rounded-xl ${item.active ? activeClass : "bg-white dark:bg-[#16192a] hover:bg-[#f0eeff]"}`}
                        >
                          <item.icon
                            className={`w-5 h-5 ${item.active ? "text-[#4f46e5]" : ""}`}
                          />
                        </Button>
                      </Link>
                    </HoverCardTrigger>
                    {railHoverPill(item.title)}
                  </HoverCard>
                ))}
              </>
            )}
          </nav>
        </ScrollArea>

        <footer className="h-[46px] flex items-center justify-center px-0 py-3 bg-white dark:bg-[#16192a] border-r border-[#dbe5ff] dark:border-[#1e2235]">
          <p className="text-center text-magic-workprimaryprimary-01  text-[10px] leading-3">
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
              // Read the active overview module from the URL directly (rather
              // than only from `currentOverviewModule` state) so the highlight
              // stays correct even when the user lands on /?module=overview
              // via browser reload / address-bar navigation — those code paths
              // never fire the click handler that updates the state, leaving
              // it stale at whatever the previous click set it to.
              const urlOverviewModule =
                typeof window !== "undefined"
                  ? new URLSearchParams(window.location.search).get("module") ||
                    "overview"
                  : currentOverviewModule;
              const isOvActive =
                isOverviewModulePage &&
                (urlOverviewModule === "overview" ||
                  currentOverviewModule === "overview");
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
                to: firstVisible(govRevenueSubItems) || "/tax-collection",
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
                      <ChevronRightIcon
                        className={`w-4 h-4 text-[#94a3b8] transition-transform duration-200 ${govRevenueOpen ? "rotate-90" : ""}`}
                      />
                    </Button>
                    {govRevenueOpen && (
                      <div className="flex flex-col gap-0.5 mt-0.5 mb-1">
                        {visGovRevSubItems.map((item, index) => (
                          <div
                            key={`gov-${index}`}
                            className="flex items-center pl-5"
                          >
                            <div className="w-px self-stretch mx-1.5 bg-[#e2e8f0] dark:bg-[#2d3348]" />
                            <a
                              href={item.to}
                              className="flex-1 min-w-0"
                              onClick={(e) => {
                                e.preventDefault();
                                setLocation(item.to);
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
                  />
                );
              return (
                <CollapsibleSection
                  title={language === "lo" ? "ພາບລວມ" : "Overview"}
                  defaultOpen={isOverviewModulePage}
                >
                  {overviewItem && (
                    <a
                      href={adminHomeUrl()}
                      className="w-full block"
                      onClick={(e) => {
                        e.preventDefault();
                        // Navigate straight to the marked URL. This used to go
                        // to a bare "/" and replaceState the marker back in on
                        // a 50ms timer — a second writer racing the website
                        // toggle, exactly the AI-275 bug. Wouter's location is
                        // pathname-only, so the query rides along untouched.
                        if (location !== "/") {
                          setLocation(adminHomeUrl());
                          // The event still fires on a tick so OverviewPage is
                          // mounted and listening by the time it lands.
                          setTimeout(() => {
                            window.dispatchEvent(
                              new CustomEvent("overview-module", {
                                detail: "overview",
                              }),
                            );
                          }, 50);
                        } else {
                          window.history.pushState({}, "", adminHomeUrl());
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
                        className={`${menuBtnBase} ${isOvActive ? activeGroupClass : inactiveClass}`}
                      >
                        <LayoutDashboardIcon
                          className={`w-[18px] h-[18px] shrink-0 ${isOvActive ? activeGroupText : "text-[#94a3b8]"}`}
                        />
                        <span
                          className={`flex-1 text-left ${menuTextBase} ${isOvActive ? activeGroupText : inactiveText}`}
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
                    />
                  ))}
                  {/* govRevBlock removed per user request — Government Revenue
                      sub-section hidden from the trimmed sidebar. */}
                  {false && govRevBlock}
                </CollapsibleSection>
              );
            })()}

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
                      ? "ບໍລິສັດ ແລະ ໂຄງການສຳປະທານ"
                      : "Company & Concession"
                  }
                  defaultOpen={isCompanyActive}
                  hasActive={isCompanyActive}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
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
                      ? "ຄຸ້ມຄອງແຮ່ທາດ ແລະ ການຂຸດຄົ້ນ"
                      : "Mineral & Mining"
                  }
                  defaultOpen={isQuotaActive}
                  hasActive={isQuotaActive}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {show("logistics") &&
            (() => {
              const fItems = logisticsItems.filter((i) => showMenu(i.to));
              if (fItems.length === 0) return null;
              return (
                <CollapsibleSection
                  title={t(s.grpLogisticsTransport, language)}
                  defaultOpen={fItems.some((i) => i.isActive)}
                  hasActive={fItems.some((i) => i.isActive)}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {/* Revenue & Budget Integration — sits between Field
              Monitoring and Data Integration. Gated on the same
              `revenue` module key as the existing revenue dashboards
              so it doesn't surface for users without revenue access. */}
          {false && show("revenue") &&
            (() => {
              const fItems = revenueIntegrationItems.filter((i) =>
                showMenu(i.to),
              );
              if (fItems.length === 0) return null;
              const isActive = fItems.some((i) => i.isActive);
              return (
                <CollapsibleSection
                  title={
                    language === "lo"
                      ? "ການເຊື່ອມໂຍງລາຍຮັບ"
                      : "Revenue Integration"
                  }
                  defaultOpen={isActive}
                  hasActive={isActive}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {false && show("data_integration") &&
            (() => {
              const fItems = dataIntegrationItems.filter((i) => showMenu(i.to));
              if (fItems.length === 0) return null;
              return (
                <CollapsibleSection
                  title={t(s.grpDataIntegration, language)}
                  defaultOpen={fItems.some((i) => i.isActive)}
                >
                  {fItems.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {false && show("internal_admin") &&
            (() => {
              const internalAdminItems: MenuItem[] = [
                {
                  // Top of the section — visual org chart drawing tree from the
                  // Organization + Staff data. Uses GitBranch as the hierarchy icon.
                  label: language === "lo" ? "ໂຄງຮ່າງການຈັດຕັ້ງ" : "Org Chart",
                  to: "/org-chart",
                  icon: GitBranchIcon,
                  isActive: isActive("/org-chart"),
                },
                // "ຈັດການອົງກອນ" was relocated to System Admin →
                // Master Data (Apr 2026). The Internal Admin section
                // keeps Org Chart and Staff Management.
                {
                  label: t(s.staffManagement, language),
                  to: "/staff-management",
                  icon: UsersIcon,
                  isActive: isActive("/staff-management"),
                },
              ];
              const visibleItems = internalAdminItems.filter((item) =>
                showMenu(item.to),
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
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {(() => {
              const fReports = reportItems.filter((i) => showMenu(i.to));
              if (fReports.length === 0) return null;
              return (
                <CollapsibleSection
                  title={language === "lo" ? "ການລາຍງານ" : "Reports"}
                  defaultOpen={fReports.some((i) => i.isActive)}
                  hasActive={fReports.some((i) => i.isActive)}
                >
                  {fReports.map((item) => (
                    <SidebarItem
                      key={item.to}
                      item={item}
                      onNavigate={onNavigate}
                    />
                  ))}
                </CollapsibleSection>
              );
            })()}

          {/* ການຕັ້ງຄ່າ (Settings) — company-portal user management. Shows the
              expandable "User Settings" group with two children: System Users
              (?tab=users) and Access Permissions (?tab=permissions). */}
          {canShowUserSettings && (
            <CollapsibleSection title={language === "lo" ? "ການຕັ້ງຄ່າ" : "Settings"}>
              {(() => {
                const userSettingsActive = isActive("/user-settings");
                // The visible open/closed state is driven ONLY by the manual
                // toggle so clicking the trigger always collapses an expanded
                // group, even while you're still on /user-settings. (The old
                // `|| userSettingsActive` ORing locked it open and made the
                // collapse click a no-op.)
                const userSettingsOpen = isUserSettingsOpen;
                return (
                  <div className="flex flex-col gap-0.5">
                    <Button
                      variant="ghost"
                      data-testid="sidebar-settings-user-settings-trigger"
                      className={`${menuBtnBase} ${userSettingsActive ? activeGroupClass : inactiveClass}`}
                      aria-expanded={userSettingsOpen}
                      data-state={userSettingsOpen ? "open" : "closed"}
                      onClick={() => {
                        setIsUserSettingsOpen((open) => !open);
                        if (!isActive("/user-settings")) {
                          setLocation("/user-settings");
                          setTimeout(() => {
                            window.dispatchEvent(
                              new CustomEvent("user-settings-tab", {
                                detail: "users",
                              }),
                            );
                          }, 50);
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
                      <ChevronRightIcon
                        className={`w-4 h-4 text-[#94a3b8] transition-transform duration-200 ${userSettingsOpen ? "rotate-90" : ""}`}
                      />
                    </Button>
                    {userSettingsOpen && (
                      <div className="flex flex-col p-0.5">
                        {userSettingsTabItems.map((item, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-1.5 pl-6"
                          >
                            <div className="w-px self-stretch bg-[#e2e8f0] dark:bg-[#2d3348]" />
                            <Link
                              to={`/user-settings?tab=${item.tab}`}
                              className={`flex-1 flex items-center gap-1.5 px-3 h-8 rounded-xl text-[14px] cursor-pointer ${item.isActive ? activeClass : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"}`}
                              data-testid={`sidebar-settings-user-settings-${item.tab}`}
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
                      </div>
                    )}
                  </div>
                );
              })()}
            </CollapsibleSection>
          )}

          {false && showSystemAdminSection && (
            <CollapsibleSection title={t(s.superAdmin, language)}>
              {systemAdminPrimaryItems.map((item) => (
                <SidebarItem
                  key={item.to}
                  item={item}
                  onNavigate={onNavigate}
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
                              setLocation("/user-settings");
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
                        <ChevronRightIcon
                          className={`w-4 h-4 text-[#94a3b8] transition-transform duration-200 ${userSettingsOpen ? "rotate-90" : ""}`}
                        />
                      </Button>
                      {userSettingsOpen && (
                        <div className="flex flex-col p-0.5">
                          {canShowUserSettings &&
                            userSettingsTabItems.map((item, index) => (
                              <div
                                key={index}
                                className="flex items-center gap-1.5 pl-6"
                              >
                                <div className="w-px self-stretch bg-[#e2e8f0] dark:bg-[#2d3348]" />
                                <Link
                                  to={`/user-settings?tab=${item.tab}`}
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
                                className={`flex-1 flex items-center gap-1.5 px-3 h-8 rounded-xl text-[14px] cursor-pointer ${
                                  isActive("/quick-login-management")
                                    ? activeClass
                                    : "hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"
                                }`}
                                data-testid="sidebar-quick-login-management"
                                onClick={() => {
                                  onNavigate?.();
                                }}
                              >
                                <ZapIcon
                                  className={`w-[14px] h-[14px] shrink-0 ${
                                    isActive("/quick-login-management")
                                      ? activeText
                                      : "text-[#94a3b8]"
                                  }`}
                                />
                                <span
                                  className={`${menuTextBase} text-[14px] ${
                                    isActive("/quick-login-management")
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
