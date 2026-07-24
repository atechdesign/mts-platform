import { useLocation } from "wouter";
import {
  MapPinnedIcon,
  PlaneIcon,
  RouteIcon,
  ScaleIcon,
  ShieldCheckIcon,
  TruckIcon,
  VideoIcon,
} from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import type { LucideIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IoTMonitoringPage } from "@/pages/IoTMonitoringPage";
import { CCTVCenterPage } from "@/pages/CCTVCenterPage";
import DroneMonitoringPage from "@/pages/DroneMonitoringPage";
import FleetManagementPage from "@/pages/FleetManagementPage";
import ShipmentTrackingPage from "@/pages/ShipmentTrackingPage";
import { useLanguage } from "@/lib/useLanguage";
import { cn } from "@/lib/utils";

type MonitoringMainTabId = "mine-area" | "in-transit" | "checkpoint";
type MonitoringContentId = "drone" | "cctv" | "vehicle" | "weight" | "shipment" | "wim";

type MonitoringContentOption = {
  id: MonitoringContentId;
  labelLo: string;
  labelEn: string;
  icon: LucideIcon;
  component: ComponentType;
  contentOnlyClassName: string;
};

type MonitoringMainTab = {
  id: MonitoringMainTabId;
  labelLo: string;
  labelEn: string;
  icon: LucideIcon;
  content: MonitoringContentOption[];
};

type MonitoringSelection = {
  mainTabId: MonitoringMainTabId;
  contentId: MonitoringContentId;
};

const defaultMainTabId: MonitoringMainTabId = "mine-area";

// Embedded pages ship with their own fixed-header top offset (pt-[64px]/pt-[82px])
// plus their own page chrome. Inside the monitoring shell the tab bar replaces that
// chrome and the shell already clears the fixed header, so we hide the page's own
// header and swap its big top offset for a compact gap — while KEEPING the page's
// own horizontal + bottom padding so content doesn't sit flush against the edges.
const stripDirectHeader =
  "[&>div>*:first-child]:hidden [&>div]:!min-h-0 [&>div]:!bg-transparent [&>div]:!pt-4";
const stripWimHeader =
  "[&>div]:!min-h-0 [&>div]:!bg-transparent [&>div]:!pt-0 [&>div>div>*:first-child]:hidden";
const stripCctvHeader =
  "[&>div]:!min-h-0 [&>div]:!bg-transparent [&>div]:!pt-0 [&>div>header]:hidden";

const droneContent: MonitoringContentOption = {
  id: "drone",
  labelLo: "ຕິດຕາມການຂຸດຄົ້ນດ້ວຍ Drone",
  labelEn: "Drone Monitoring",
  icon: PlaneIcon,
  component: DroneMonitoringPage,
  contentOnlyClassName: stripDirectHeader,
};

const cctvContent: MonitoringContentOption = {
  id: "cctv",
  labelLo: "ກ້ອງວົງຈອນປິດ",
  labelEn: "CCTV",
  icon: VideoIcon,
  component: CCTVCenterPage,
  contentOnlyClassName: stripCctvHeader,
};

const vehicleContent: MonitoringContentOption = {
  id: "vehicle",
  labelLo: "ຄຸ້ມຄອງພາຫະນະ",
  labelEn: "Vehicle Management",
  icon: TruckIcon,
  component: FleetManagementPage,
  contentOnlyClassName: stripDirectHeader,
};

const weightContent: MonitoringContentOption = {
  id: "weight",
  labelLo: "ຕິດຕາມນ້ຳໜັກ",
  labelEn: "Weight Monitoring",
  icon: ScaleIcon,
  component: IoTMonitoringPage,
  contentOnlyClassName: stripWimHeader,
};

const shipmentContent: MonitoringContentOption = {
  id: "shipment",
  labelLo: "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ",
  labelEn: "Shipment Route Tracking",
  icon: RouteIcon,
  component: ShipmentTrackingPage,
  contentOnlyClassName: stripDirectHeader,
};

const wimContent: MonitoringContentOption = {
  id: "wim",
  labelLo: "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM",
  labelEn: "WIM Control Center",
  icon: ScaleIcon,
  component: IoTMonitoringPage,
  contentOnlyClassName: stripWimHeader,
};

const monitoringTabs: MonitoringMainTab[] = [
  {
    id: "mine-area",
    labelLo: "ຕິດຕາມບໍລິເວນບໍ່",
    labelEn: "Mine Area Monitoring",
    icon: MapPinnedIcon,
    content: [droneContent, cctvContent, vehicleContent, weightContent],
  },
  {
    id: "in-transit",
    labelLo: "ຕິດຕາມລະຫວ່າງທາງ",
    labelEn: "In-Transit Monitoring",
    icon: RouteIcon,
    content: [shipmentContent, wimContent],
  },
  {
    id: "checkpoint",
    labelLo: "ຕິດຕາມໜ້າດ່ານ",
    labelEn: "Checkpoint Monitoring",
    icon: ShieldCheckIcon,
    content: [cctvContent, weightContent],
  },
];

function isMonitoringMainTabId(value: string | null): value is MonitoringMainTabId {
  return monitoringTabs.some((tab) => tab.id === value);
}

function findContent(
  tab: MonitoringMainTab,
  contentId: string | null,
): MonitoringContentOption {
  return tab.content.find((item) => item.id === contentId) ?? tab.content[0];
}

function findMainTab(tabId: MonitoringMainTabId): MonitoringMainTab {
  return monitoringTabs.find((tab) => tab.id === tabId) ?? monitoringTabs[0];
}

function readMonitoringSelection(): MonitoringSelection {
  const searchParams = new URLSearchParams(window.location.search);
  const requestedTabId = searchParams.get("tab");
  const mainTabId = isMonitoringMainTabId(requestedTabId)
    ? requestedTabId
    : defaultMainTabId;
  const mainTab = findMainTab(mainTabId);
  const contentId = findContent(mainTab, searchParams.get("content")).id;

  return { mainTabId, contentId };
}

export default function MonitoringInspectionPage() {
  const [, setLocation] = useLocation();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const tr = (lo: string, en: string) => (isLo ? lo : en);
  const [selection, setSelection] = useState(readMonitoringSelection);
  const activeMainTabId = selection.mainTabId;
  const activeMainTab = findMainTab(activeMainTabId);
  const activeContent = findContent(activeMainTab, selection.contentId);
  const ActiveContent = activeContent.component;

  function setActiveMainTabId(nextTabId: MonitoringMainTabId) {
    setSelection((current) => ({ ...current, mainTabId: nextTabId }));
  }

  function setActiveContentId(nextContentId: MonitoringContentId) {
    setSelection((current) => ({ ...current, contentId: nextContentId }));
  }

  useEffect(() => {
    function handlePopState() {
      setSelection(readMonitoringSelection());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function handleMainTabChange(nextTabId: string) {
    if (!isMonitoringMainTabId(nextTabId)) return;
    const nextTab = findMainTab(nextTabId);
    const nextContentId = nextTab?.content[0]?.id;
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.set("tab", nextTabId);
    if (nextContentId) {
      setActiveMainTabId(nextTabId);
      setActiveContentId(nextContentId);
      searchParams.set("content", nextContentId);
    }
    setLocation(`/monitoring-inspection?${searchParams.toString()}`);
  }

  function handleContentChange(nextContentId: MonitoringContentId) {
    const nextContent = activeMainTab.content.find((item) => item.id === nextContentId);
    if (!nextContent) return;
    const searchParams = new URLSearchParams(window.location.search);
    searchParams.set("tab", activeMainTabId);
    setActiveContentId(nextContentId);
    searchParams.set("content", nextContentId);
    setLocation(`/monitoring-inspection?${searchParams.toString()}`);
  }

  return (
    <div className="min-h-screen bg-background pt-[82px] font-['Noto_Sans_Lao','Inter',sans-serif]">
      <Tabs value={activeMainTabId} onValueChange={handleMainTabChange} className="w-full">
        <div
          data-testid="monitoring-control-bar"
          className="sticky top-[64px] z-30 border-b bg-background/95 px-4 pb-3 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[18px] font-medium leading-tight text-violet-500">
              {tr("ການຕິດຕາມ ແລະ ກວດກາ", "Monitoring & Inspection")}
            </p>
          </div>

          <div data-testid="monitoring-main-tab-list" className="min-w-0 overflow-x-auto pb-1">
            <TabsList
              data-testid="monitoring-tab-rail"
              className="flex h-auto max-w-full flex-nowrap items-center justify-start gap-1 rounded-xl border bg-white dark:bg-[#1a1d2e] p-1 w-fit shadow-none dark:border-[#2d3348] dark:bg-[#1a1d2e]"
            >
              {monitoringTabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    data-testid={`monitoring-main-tab-${tab.id}`}
                    className="group flex min-h-[34px] items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium leading-tight text-[#64748b] shadow-none transition-all hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:text-[#1e293b] dark:text-white data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:shadow-sm dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="min-w-0 whitespace-nowrap">
                      {tr(tab.labelLo, tab.labelEn)}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <div
            role="tablist"
            aria-label={tr("ເນື້ອຫາການຕິດຕາມ", "Monitoring content")}
            data-testid="monitoring-content-tab-list"
            className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {activeMainTab.content.map((option) => {
              const Icon = option.icon;
              const active = option.id === activeContent.id;
              return (
                <button
                  key={`${activeMainTab.id}-${option.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`monitoring-content-option-${option.id}`}
                  onClick={() => handleContentChange(option.id)}
                  className={cn(
                    "flex min-h-[38px] shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-semibold leading-snug transition",
                    active
                      ? "border-slate-300 bg-slate-100 text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50"
                      : "border-transparent text-slate-500 hover:border-slate-200 dark:border-[#2d3348] hover:bg-slate-50 dark:bg-[#0f111a] hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-slate-50",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-slate-400" />
                  <span className="min-w-0">{tr(option.labelLo, option.labelEn)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <section
          data-testid="monitoring-active-content"
          className={cn("relative z-0 isolate min-w-0 w-full", activeContent.contentOnlyClassName)}
        >
          <ActiveContent />
        </section>
      </Tabs>
    </div>
  );
}
