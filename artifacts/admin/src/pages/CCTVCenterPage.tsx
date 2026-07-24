import { useState, useEffect, useCallback, useMemo } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { normalizeSearchText } from "@/lib/searchText";
import "leaflet/dist/leaflet.css";
import {
  VideoIcon,
  WifiOffIcon,
  SearchIcon,
  RefreshCwIcon,
  MaximizeIcon,
  PlayCircleIcon,
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LayoutGridIcon,
  Grid3x3Icon,
  MonitorIcon,
  FilterIcon,
  XIcon,
  DownloadIcon,
  ShieldAlertIcon,
  ClockIcon,
  EyeIcon,
  ChevronDownIcon,
  MapIcon,
  SquareIcon,
  BellRingIcon,
  AlertTriangleIcon,
  HardHatIcon,
  WarehouseIcon,
  GaugeIcon,
  FactoryIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


/* ══════════════════════════════════════════════════════════════
  DARK MODE HOOK
══════════════════════════════════════════════════════════════ */
function useDark() {
  const [dark, setDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark"),
  );
  useEffect(() => {
    const obs = new MutationObserver(() =>
      setDark(document.documentElement.classList.contains("dark")),
    );
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);
  return dark;
}

/* ══════════════════════════════════════════════════════════════
  STATIC DATA
══════════════════════════════════════════════════════════════ */
const PROJECTS = [
  {
    id: "sepon",
    lo: "ບໍ່ທອງແດງ ເຊໂປນ",
    en: "Sepon Copper Mine",
    province: "ສາວັນນະເຂດ",
    lat: 17.0,
    lng: 105.4,
  },
  {
    id: "phos",
    lo: "ບໍ່ໂປຕັດ ຟ໌ອສ ລາວ",
    en: "Phosa Lao Potash",
    province: "ຄຳມ່ວນ",
    lat: 17.45,
    lng: 104.55,
  },
  {
    id: "gold",
    lo: "ບໍ່ຄຳ ດຳລົງ",
    en: "Damlong Gold Mine",
    province: "ວຽງຈັນ",
    lat: 18.1,
    lng: 102.6,
  },
  {
    id: "iron",
    lo: "ບໍ່ທາດເຫຼັກ ຜົ້ງສາລີ",
    en: "Phongsali Iron Mine",
    province: "ຜົ້ງສາລີ",
    lat: 21.55,
    lng: 102.05,
  },
  {
    id: "coal",
    lo: "ບໍ່ຖ່ານຫີນ ຊຽງຂວາງ",
    en: "Xiengkhouang Coal",
    province: "ຊຽງຂວາງ",
    lat: 19.6,
    lng: 103.15,
  },
];

interface Camera {
  id: string;
  projectId: string;
  province: string;
  nameLo: string;
  nameEn: string;
  installType: "wim" | "stockyard" | "pithead" | "gate" | "processing";
  online: boolean;
  fps: number;
  resolution: string;
  bg1: string;
  bg2: string;
  alert?: "intrusion" | "motion" | null;
  lat: number;
  lng: number;
}

const CAMERAS: Camera[] = [
  {
    id: "CAM-01",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ດ່ານຊັ່ງ A",
    nameEn: "WIM Gate A",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#0f2027",
    bg2: "#203a43",
    alert: null,
    lat: 17.002,
    lng: 105.401,
  },
  {
    id: "CAM-02",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ດ່ານຊັ່ງ B",
    nameEn: "WIM Gate B",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#1a1a2e",
    bg2: "#16213e",
    alert: "motion",
    lat: 17.001,
    lng: 105.403,
  },
  {
    id: "CAM-03",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ລານພັກທອງແດງ A",
    nameEn: "Copper Stockyard A",
    installType: "stockyard",
    online: true,
    fps: 30,
    resolution: "1080p",
    bg1: "#0d1b2a",
    bg2: "#1b2838",
    alert: null,
    lat: 17.005,
    lng: 105.398,
  },
  {
    id: "CAM-04",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ລານພັກທອງແດງ B",
    nameEn: "Copper Stockyard B",
    installType: "stockyard",
    online: false,
    fps: 0,
    resolution: "1080p",
    bg1: "#181818",
    bg2: "#282828",
    alert: null,
    lat: 17.004,
    lng: 105.396,
  },
  {
    id: "CAM-05",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ປາກບໍ່ທໍ່ລົງ",
    nameEn: "South Pit Head",
    installType: "pithead",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#12100e",
    bg2: "#2b2b2b",
    alert: "intrusion",
    lat: 16.998,
    lng: 105.405,
  },
  {
    id: "CAM-06",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ປະຕູໂຄງການ",
    nameEn: "Main Project Gate",
    installType: "gate",
    online: true,
    fps: 30,
    resolution: "4K",
    bg1: "#0f2027",
    bg2: "#1a3a4a",
    alert: null,
    lat: 17.008,
    lng: 105.4,
  },
  {
    id: "CAM-07",
    projectId: "phos",
    province: "ຄຳມ່ວນ",
    nameLo: "ດ່ານຊັ່ງໂປຕັດ 1",
    nameEn: "Potash WIM 1",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#1a0a2e",
    bg2: "#2d1b69",
    alert: null,
    lat: 17.452,
    lng: 104.553,
  },
  {
    id: "CAM-08",
    projectId: "phos",
    province: "ຄຳມ່ວນ",
    nameLo: "ດ່ານຊັ່ງໂປຕັດ 2",
    nameEn: "Potash WIM 2",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "1080p",
    bg1: "#0a1a2e",
    bg2: "#1b2d4f",
    alert: null,
    lat: 17.451,
    lng: 104.555,
  },
  {
    id: "CAM-09",
    projectId: "phos",
    province: "ຄຳມ່ວນ",
    nameLo: "ລານພັກໂປຕັດ N",
    nameEn: "Potash Stockyard N",
    installType: "stockyard",
    online: true,
    fps: 30,
    resolution: "4K",
    bg1: "#0d2218",
    bg2: "#1a3a2a",
    alert: null,
    lat: 17.455,
    lng: 104.549,
  },
  {
    id: "CAM-10",
    projectId: "phos",
    province: "ຄຳມ່ວນ",
    nameLo: "ລານພັກໂປຕັດ S",
    nameEn: "Potash Stockyard S",
    installType: "stockyard",
    online: false,
    fps: 0,
    resolution: "1080p",
    bg1: "#181818",
    bg2: "#282828",
    alert: null,
    lat: 17.448,
    lng: 104.547,
  },
  {
    id: "CAM-11",
    projectId: "gold",
    province: "ວຽງຈັນ",
    nameLo: "ດ່ານຊັ່ງ ດຳລົງ",
    nameEn: "Damlong WIM Gate",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#2a1a00",
    bg2: "#4a2f00",
    alert: null,
    lat: 18.102,
    lng: 102.603,
  },
  {
    id: "CAM-12",
    projectId: "gold",
    province: "ວຽງຈັນ",
    nameLo: "ລານພັກຄຳ",
    nameEn: "Gold Stockyard",
    installType: "stockyard",
    online: true,
    fps: 30,
    resolution: "1080p",
    bg1: "#1a2a00",
    bg2: "#2a4a00",
    alert: "motion",
    lat: 18.098,
    lng: 102.598,
  },
  {
    id: "CAM-13",
    projectId: "gold",
    province: "ວຽງຈັນ",
    nameLo: "ປາກບໍ່ຄຳ ຕ.ໃຕ້",
    nameEn: "Gold Pit South",
    installType: "pithead",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#1a0010",
    bg2: "#2d0020",
    alert: null,
    lat: 18.105,
    lng: 102.607,
  },
  {
    id: "CAM-14",
    projectId: "iron",
    province: "ຜົ້ງສາລີ",
    nameLo: "ດ່ານຊັ່ງ ຜົ້ງສາລີ",
    nameEn: "Phongsali WIM",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#001a2a",
    bg2: "#002d4a",
    alert: null,
    lat: 21.553,
    lng: 102.052,
  },
  {
    id: "CAM-15",
    projectId: "iron",
    province: "ຜົ້ງສາລີ",
    nameLo: "ລານພັກທາດເຫຼັກ",
    nameEn: "Iron Stockyard",
    installType: "stockyard",
    online: false,
    fps: 0,
    resolution: "1080p",
    bg1: "#181818",
    bg2: "#282828",
    alert: null,
    lat: 21.548,
    lng: 102.045,
  },
  {
    id: "CAM-16",
    projectId: "coal",
    province: "ຊຽງຂວາງ",
    nameLo: "ດ່ານຊັ່ງຖ່ານຫີນ",
    nameEn: "Coal WIM Gate",
    installType: "wim",
    online: true,
    fps: 25,
    resolution: "1080p",
    bg1: "#1a0a0a",
    bg2: "#2d1a1a",
    alert: null,
    lat: 19.602,
    lng: 103.153,
  },
  {
    id: "CAM-17",
    projectId: "coal",
    province: "ຊຽງຂວາງ",
    nameLo: "ລານພັກຖ່ານ A",
    nameEn: "Coal Stockyard A",
    installType: "stockyard",
    online: true,
    fps: 30,
    resolution: "4K",
    bg1: "#0a1a0a",
    bg2: "#1a2d1a",
    alert: null,
    lat: 19.598,
    lng: 103.148,
  },
  {
    id: "CAM-18",
    projectId: "coal",
    province: "ຊຽງຂວາງ",
    nameLo: "ປາກບໍ່ຖ່ານ",
    nameEn: "Coal Pit Head",
    installType: "pithead",
    online: true,
    fps: 25,
    resolution: "4K",
    bg1: "#0a0a1a",
    bg2: "#1a1a2d",
    alert: null,
    lat: 19.605,
    lng: 103.158,
  },
  {
    id: "CAM-19",
    projectId: "sepon",
    province: "ສາວັນນະເຂດ",
    nameLo: "ໂຮງງານປຸງແຕ່ງ A",
    nameEn: "Processing Plant A",
    installType: "processing",
    online: true,
    fps: 30,
    resolution: "4K",
    bg1: "#0a2010",
    bg2: "#1a4020",
    alert: null,
    lat: 16.995,
    lng: 105.408,
  },
  {
    id: "CAM-20",
    projectId: "phos",
    province: "ຄຳມ່ວນ",
    nameLo: "ໂຮງງານໂປຕັດ",
    nameEn: "Potash Plant",
    installType: "processing",
    online: true,
    fps: 30,
    resolution: "1080p",
    bg1: "#200a10",
    bg2: "#401a20",
    alert: null,
    lat: 17.46,
    lng: 104.558,
  },
];

const INSTALL_LABELS: Record<
  string,
  { lo: string; en: string; icon: React.ElementType; color: string }
> = {
  wim: {
    lo: "ດ່ານຊັ່ງ (WIM)",
    en: "Checkpoints (WIM)",
    icon: GaugeIcon,
    color: "#0891b2",
  },
  gate: { lo: "ດ່ານກວດ", en: "Gate", icon: ShieldAlertIcon, color: "#7c3aed" },
  stockyard: {
    lo: "ລານພັກ",
    en: "Stockyard",
    icon: WarehouseIcon,
    color: "#d97706",
  },
  pithead: {
    lo: "ໜ້າວຽກ/ປາກບໍ່",
    en: "Mining Site",
    icon: HardHatIcon,
    color: "#059669",
  },
  processing: {
    lo: "ໂຮງງານ",
    en: "Processing Plant",
    icon: FactoryIcon,
    color: "#dc2626",
  },
};

const GRID_OPTIONS = [
  { cols: 1, icon: SquareIcon, label: "1×1" },
  { cols: 2, icon: LayoutGridIcon, label: "2×2" },
  { cols: 3, icon: Grid3x3Icon, label: "3×3" },
  { cols: 4, icon: MonitorIcon, label: "4×4" },
];

/* category card light/dark gradient pairs */
const CAT_GRADIENTS = [
  {
    light: "from-[#eef2ff] to-[#e0e7ff]",
    dark: "from-[#1e1b4b] to-[#312e81]",
    border: "border-[#4f46e5]/25",
  },
  {
    light: "from-[#f0fdf4] to-[#dcfce7]",
    dark: "from-[#064e3b] to-[#065f46]",
    border: "border-[#059669]/25",
  },
  {
    light: "from-[#fffbeb] to-[#fef3c7]",
    dark: "from-[#451a03] to-[#78350f]",
    border: "border-[#d97706]/25",
  },
  {
    light: "from-[#ecfeff] to-[#cffafe]",
    dark: "from-[#0c4a6e] to-[#075985]",
    border: "border-[#0891b2]/25",
  },
  {
    light: "from-[#fef2f2] to-[#fee2e2]",
    dark: "from-[#450a0a] to-[#7f1d1d]",
    border: "border-[#dc2626]/25",
  },
];

/* ── Live clock ── */
function useClock() {
  const [t, setT] = useState(new Date());
  useEffect(() => {
    const i = setInterval(() => setT(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  return t;
}

/* ══════════════════════════════════════════════════════════════
  CAMERA FEED CARD (always dark — simulates a video display)
══════════════════════════════════════════════════════════════ */
function CameraFeed({
  cam,
  isLo,
  onFullscreen,
  projectName,
}: {
  cam: Camera;
  isLo: boolean;
  onFullscreen: (id: string) => void;
  projectName: string;
}) {
  const [hov, setHov] = useState(false);
  const [flash, setFlash] = useState(false);
  const clock = useClock();
  const timeStr = clock.toLocaleTimeString("lo-LA", { hour12: false });
  const alertClr =
    cam.alert === "intrusion"
      ? "#ef4444"
      : cam.alert === "motion"
        ? "#f59e0b"
        : null;
  const doSnapshot = () => {
    setFlash(true);
    setTimeout(() => setFlash(false), 450);
  };
  const locLabel = INSTALL_LABELS[cam.installType];

  return (
    <div
      className="relative rounded-xl overflow-hidden select-none"
      style={{
        background: `linear-gradient(135deg, ${cam.bg1} 0%, ${cam.bg2} 100%)`,
        boxShadow: alertClr
          ? `0 0 0 2px ${alertClr}90, 0 6px 28px rgba(0,0,0,0.55)`
          : "0 4px 20px rgba(0,0,0,0.4)",
        aspectRatio: "16/9",
      }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,0,0,0.12) 3px,rgba(0,0,0,0.12) 4px)",
          opacity: 0.5,
        }}
      />

      {cam.online ? (
        <>
          <div className="absolute top-2 left-2 w-5 h-5 border-t-[1.5px] border-l-[1.5px] border-white/20 rounded-tl-lg pointer-events-none" />
          <div className="absolute top-2 right-2 w-5 h-5 border-t-[1.5px] border-r-[1.5px] border-white/20 rounded-tr-lg pointer-events-none" />
          <div className="absolute bottom-8 left-2 w-5 h-5 border-b-[1.5px] border-l-[1.5px] border-white/20 rounded-bl-lg pointer-events-none" />
          <div className="absolute bottom-8 right-2 w-5 h-5 border-b-[1.5px] border-r-[1.5px] border-white/20 rounded-br-lg pointer-events-none" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className="w-12 h-12 rounded-full border border-white/8 animate-ping"
              style={{ animationDuration: "4s" }}
            />
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70">
          <WifiOffIcon className="w-7 h-7 text-[#ef4444]/50" />
          <span className="text-[#ef4444]/60 text-[11px] ">
            {isLo ? "ສັນຍານຂາດ" : "Signal Lost"}
          </span>
        </div>
      )}

      {alertClr && cam.online && (
        <div
          className="absolute top-0 inset-x-0 flex items-center gap-1.5 px-2.5 py-[5px] pointer-events-none"
          style={{ background: alertClr + "e0" }}
        >
          <ShieldAlertIcon className="w-3 h-3 text-white shrink-0" />
          <span className="text-white text-[10px] font-semibold ">
            {cam.alert === "intrusion"
              ? isLo
                ? "⚠ ກວດພົບການລ່ວງລ້ຳ"
                : "⚠ Intrusion Detected"
              : isLo
                ? "⚠ ກວດພົບການເຄື່ອນໄຫວ"
                : "⚠ Motion Detected"}
          </span>
          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white dark:bg-[#1a1d2e] animate-pulse" />
        </div>
      )}

      <div
        className="absolute bottom-0 inset-x-0 px-2.5 py-2 flex items-end justify-between pointer-events-none"
        style={{
          background:
            "linear-gradient(to top, rgba(0,0,0,0.92) 0%, transparent 100%)",
        }}
      >
        <div className="min-w-0">
          <p className="text-white/50 text-[9px] leading-tight mb-0.5">
            {projectName} · {isLo ? locLabel.lo : locLabel.en}
          </p>
          <p className="text-white text-[11px] font-semibold truncate leading-tight">
            {isLo ? cam.nameLo : cam.nameEn}
          </p>
          <p className="text-white/40 text-[9px] ">
            {cam.id} · {cam.resolution}
            {cam.online ? ` · ${cam.fps}fps` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-0.5 shrink-0">
          <div className="flex items-center gap-1">
            <div
              className={`w-1.5 h-1.5 rounded-full ${cam.online ? "bg-[#22c55e] animate-pulse" : "bg-[#ef4444]"}`}
            />
            <span
              className={`text-[9px] font-bold ${cam.online ? "text-[#22c55e]" : "text-[#ef4444]"}`}
            >
              {cam.online ? "LIVE" : "OFF"}
            </span>
          </div>
          {cam.online && (
            <span className="text-white/35 text-[9px] ">{timeStr}</span>
          )}
        </div>
      </div>

      {hov && cam.online && (
        <div className="absolute inset-0 flex items-center justify-center gap-2.5 bg-black/42 backdrop-blur-[1px]">
          {[
            {
              icon: MaximizeIcon,
              lo: "ເຕັມຈໍ",
              en: "Fullscreen",
              fn: () => onFullscreen(cam.id),
            },
            {
              icon: PlayCircleIcon,
              lo: "ຍ້ອນຫຼັງ",
              en: "Playback",
              fn: () => {},
            },
            {
              icon: DownloadIcon,
              lo: "Snapshot",
              en: "Snapshot",
              fn: doSnapshot,
            },
          ].map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.en}
                onClick={(e) => {
                  e.stopPropagation();
                  a.fn();
                }}
                className="flex flex-col items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="text-[9px] ">{isLo ? a.lo : a.en}</span>
              </button>
            );
          })}
        </div>
      )}
      {flash && (
        <div className="absolute inset-0 bg-white/75 pointer-events-none" />
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
  TREE SIDEBAR
══════════════════════════════════════════════════════════════ */
function TreeSidebar({
  isLo,
  onFilterProject,
  onFilterInstall,
  activeProjectId,
  activeInstallType,
}: {
  isLo: boolean;
  onSelectCamera: (id: string) => void;
  onFilterProject: (id: string) => void;
  onFilterInstall: (type: string) => void;
  activeProjectId: string;
  activeInstallType: string;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(
    PROJECTS.reduce(
      (a, p) => ({ ...a, [p.id]: true }),
      {} as Record<string, boolean>,
    ),
  );
  const toggle = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="h-full overflow-y-auto py-2 px-2">
      <p className="text-[#94a3b8] dark:text-[#4a6a8a] text-[10px] font-semibold uppercase tracking-widest mb-2 px-2">
        {isLo ? "ໂຄງການ / ຈຸດຕິດຕັ້ງ" : "Projects / Install Points"}
      </p>

      {/* All */}
      <button
        onClick={() => {
          onFilterProject("all");
          onFilterInstall("all");
        }}
        className={`flex items-center gap-2 w-full px-2 py-1.5 rounded-lg mb-1 text-left transition-colors ${
          activeProjectId === "all"
            ? "bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 text-[#4f46e5] dark:text-[#818cf8]"
            : "text-[#475569] dark:text-[#7a9ab4] hover:bg-[#f1f5f9] dark:hover:bg-[#182030]"
        }`}
      >
        <VideoIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[11px] font-semibold ">
          {isLo ? "ທຸກໂຄງການ" : "All Projects"}
        </span>
        <span className="ml-auto text-[10px] opacity-60">{CAMERAS.length}</span>
      </button>

      {PROJECTS.map((proj) => {
        const projCams = CAMERAS.filter((c) => c.projectId === proj.id);
        const allOnline = projCams.every((c) => c.online);
        const anyOff = projCams.some((c) => !c.online);
        const isExp = expanded[proj.id];
        const typeGroups: Record<string, Camera[]> = {};
        projCams.forEach((c) => {
          if (!typeGroups[c.installType]) typeGroups[c.installType] = [];
          typeGroups[c.installType].push(c);
        });

        return (
          <div key={proj.id} className="mb-0.5">
            <button
              onClick={() => {
                toggle(proj.id);
                onFilterProject(proj.id);
                onFilterInstall("all");
              }}
              className={`flex items-center gap-2 w-full px-2 py-1.5 rounded-lg text-left transition-colors ${
                activeProjectId === proj.id
                  ? "bg-[#4f46e5]/10 dark:bg-[#4f46e5]/15 text-[#4f46e5] dark:text-[#818cf8]"
                  : "text-[#475569] dark:text-[#7a9ab4] hover:bg-[#f1f5f9] dark:hover:bg-[#182030]"
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full shrink-0 ${allOnline ? "bg-[#22c55e]" : anyOff ? "bg-[#ef4444]" : "bg-[#22c55e]"} ${allOnline ? "animate-pulse" : ""}`}
              />
              <span className="text-[11px] font-semibold flex-1 min-w-0 truncate">
                {isLo ? proj.lo : proj.en}
              </span>
              <span className="text-[10px] opacity-50">{projCams.length}</span>
              <ChevronDownIcon
                className={`w-3 h-3 shrink-0 transition-transform ${isExp ? "" : "-rotate-90"}`}
              />
            </button>

            {isExp && (
              <div className="ml-3 border-l border-[#e2e8f0] dark:border-[#1e3050] pl-2 mt-0.5 space-y-0.5">
                {Object.entries(typeGroups).map(([type, cams]) => {
                  const info = INSTALL_LABELS[type];
                  if (!info) return null;
                  const offCount = cams.filter((c) => !c.online).length;
                  const TypeIcon = info.icon;
                  return (
                    <button
                      key={type}
                      onClick={(e) => {
                        e.stopPropagation();
                        onFilterProject(proj.id);
                        onFilterInstall(type);
                      }}
                      className={`flex items-center gap-1.5 w-full px-1.5 py-1 rounded-lg text-left transition-colors ${
                        activeProjectId === proj.id &&
                        activeInstallType === type
                          ? "bg-[#eef2ff] dark:bg-[#182030] text-[#4f46e5] dark:text-white"
                          : "text-[#64748b] dark:text-[#4a6a8a] hover:bg-[#f1f5f9] dark:hover:bg-[#182030] hover:text-[#374151] dark:hover:text-[#7a9ab4]"
                      }`}
                    >
                      <TypeIcon
                        className="w-3 h-3 shrink-0"
                        style={{ color: info.color }}
                      />
                      <span className="text-[10px] flex-1 truncate">
                        {isLo ? info.lo : info.en}
                      </span>
                      <span
                        className="text-[10px] "
                        style={{ color: info.color }}
                      >
                        {cams.length}
                      </span>
                      {offCount > 0 && (
                        <span className="text-[9px] bg-[#ef4444]/15 text-[#ef4444] px-1 rounded ">
                          {formatNumber(offCount)} off
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
  MAIN PAGE
══════════════════════════════════════════════════════════════ */
export function CCTVCenterPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const isDark = useDark();

  const [projectId, setProjectId] = useState("all");
  const [installType, setInstallType] = useState("all");
  // Area tabs — quick split between mine-area cameras (stockyard / pithead /
  // processing) and checkpoint-front cameras (WIM gates / inspection gates).
  const [areaTab, setAreaTab] = useState<"all" | "mine" | "gate">("all");
  const [gridCols, setGridCols] = useState(3);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [fullscreenId, setFullscreenId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [alertsDismissed, setAlertsDismissed] = useState<Set<string>>(
    new Set(),
  );
  const clock = useClock();

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(t);
  }, []);

  // installType buckets backing the two area tabs.
  const MINE_TYPES = ["stockyard", "pithead", "processing"];
  const GATE_TYPES = ["wim", "gate"];

  const filtered = useMemo(
    () =>
      CAMERAS.filter((c) => {
        if (projectId !== "all" && c.projectId !== projectId) return false;
        if (installType !== "all" && c.installType !== installType)
          return false;
        if (areaTab === "mine" && !MINE_TYPES.includes(c.installType))
          return false;
        if (areaTab === "gate" && !GATE_TYPES.includes(c.installType))
          return false;
        if (search) {
          const q = normalizeSearchText(search);
          return (
            c.nameLo.includes(search) ||
            normalizeSearchText(c.nameEn).includes(q) ||
            normalizeSearchText(c.id).includes(q)
          );
        }
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectId, installType, areaTab, search],
  );

  const totalOnline = CAMERAS.filter((c) => c.online).length;
  const totalOffline = CAMERAS.filter((c) => !c.online).length;
  const totalAlerts = CAMERAS.filter((c) => c.alert && c.online).length;
  const countByType = (types: string[]) =>
    CAMERAS.filter((c) => types.includes(c.installType)).length;
  const onlineByType = (types: string[]) =>
    CAMERAS.filter((c) => types.includes(c.installType) && c.online).length;

  const alertNotifs = useMemo(
    () =>
      CAMERAS.filter(
        (c) =>
          !c.online &&
          ["wim", "gate", "stockyard"].includes(c.installType) &&
          !alertsDismissed.has(c.id),
      ),
    [alertsDismissed],
  );

  const fsCamera = fullscreenId
    ? CAMERAS.find((c) => c.id === fullscreenId)
    : null;

  const getProjectName = (pid: string, lo: boolean) => {
    const p = PROJECTS.find((p) => p.id === pid);
    return p ? (lo ? p.lo : p.en) : pid;
  };
  const resetFilters = () => {
    setProjectId("all");
    setInstallType("all");
    setAreaTab("all");
    setSearch("");
  };

  const categoryCards = [
    {
      lo: "ກ້ອງທັງໝົດ",
      en: "Total Cameras",
      types: ["wim", "gate", "stockyard", "pithead", "processing"],
      total: CAMERAS.length,
      online: totalOnline,
      icon: CameraIcon,
      color: "#4f46e5",
    },
    {
      lo: "ໜ້າວຽກຂຸດຄົ້ນ",
      en: "Mining Sites",
      types: ["pithead"],
      total: countByType(["pithead"]),
      online: onlineByType(["pithead"]),
      icon: HardHatIcon,
      color: "#059669",
    },
    {
      lo: "ລານພັກແຮ່",
      en: "Stockyards",
      types: ["stockyard"],
      total: countByType(["stockyard"]),
      online: onlineByType(["stockyard"]),
      icon: WarehouseIcon,
      color: "#d97706",
    },
    {
      lo: "ດ່ານກວດກາ",
      en: "Checkpoints",
      types: ["wim", "gate"],
      total: countByType(["wim", "gate"]),
      online: onlineByType(["wim", "gate"]),
      icon: GaugeIcon,
      color: "#0891b2",
    },
    {
      lo: "ໂຮງງານປຸງແຕ່ງ",
      en: "Processing Plants",
      types: ["processing"],
      total: countByType(["processing"]),
      online: onlineByType(["processing"]),
      icon: FactoryIcon,
      color: "#dc2626",
    },
  ];

  /* inline chip colours — different for light vs dark */
  const chipCfg = isDark
    ? [
        { clr: "#818cf8", bg: "#1e1b4b80" },
        { clr: "#22c55e", bg: "#052e1680" },
        { clr: "#ef4444", bg: "#450a0a80" },
        { clr: "#fbbf24", bg: "#451a0380" },
      ]
    : [
        { clr: "#4f46e5", bg: "#eef2ff" },
        { clr: "#15803d", bg: "#dcfce7" },
        { clr: "#dc2626", bg: "#fee2e2" },
        { clr: "#b45309", bg: "#fef3c7" },
      ];

  return (
    <div className="pt-[64px] bg-[#f1f5f9] dark:bg-[#080f1e] min-h-screen flex flex-col text-[#1e293b] dark:text-white">
      {/* ── STICKY HEADER ── */}
      <header className="sticky top-[64px] z-20 bg-[#f1f5f9] dark:bg-[#080f1e] px-4 sm:px-6 pt-4 pb-3 flex flex-col gap-2.5">
        {/* Title row */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shadow-lg shrink-0">
              <VideoIcon className="w-[18px] h-[18px] text-white" />
            </div>
            <div>
              {/* Breadcrumb — MTS standard: text-sm text-[#64748b],
                  active crumb violet + font-medium. The old design
                  used text-[10px] which was unreadably small. */}
              <nav className="flex items-center gap-1.5 text-sm text-[#64748b] dark:text-[#94a3b8] mb-0.5">
                <span>ໜ້າຫຼັກ</span>
                <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                  &gt;
                </span>
                <span>ການຕິດຕາມ</span>
                <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
                  &gt;
                </span>
                <span className="text-[#4f46e5] dark:text-[#818cf8] font-medium">
                  ສູນລວມກ້ອງວົງຈອນປິດ
                </span>
              </nav>
              <h1 className="text-[#1e293b] dark:text-white font-bold text-[15px] leading-tight ">
                {isLo ? "ສູນລວມກ້ອງວົງຈອນປິດ" : "CCTV Control Center"}
              </h1>
            </div>
          </div>

          {/* Clock + chips + LIVE + toggle */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-emerald-600 dark:text-[#22c55e] text-sm font-bold ">
              {clock.toLocaleTimeString("lo-LA", { hour12: false })}
            </span>

            {[
              { lo: "ທັງໝົດ", en: "Total", val: CAMERAS.length },
              { lo: "Online", en: "Online", val: totalOnline },
              { lo: "Offline", en: "Offline", val: totalOffline },
              { lo: "Alert", en: "Alert", val: totalAlerts },
            ].map((s, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs"
                style={{
                  background: chipCfg[i]?.bg,
                  borderColor: chipCfg[i]?.clr + "40",
                }}
              >
                <span className="font-bold " style={{ color: chipCfg[i]?.clr }}>
                  {s.val}
                </span>
                <span className="text-[#64748b] dark:text-[#7a9ab4] ">
                  {isLo ? s.lo : s.en}
                </span>
              </div>
            ))}

            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-500/30">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              <span className="text-emerald-700 dark:text-emerald-400 text-xs font-bold tracking-wide">
                LIVE
              </span>
            </div>

            {/* Grid / Map toggle */}
            <div className="flex bg-white dark:bg-[#0a1628] border border-[#e2e8f0] dark:border-[#182030] rounded-lg p-0.5">
              {[
                {
                  mode: "grid" as const,
                  Icon: Grid3x3Icon,
                  lo: "ກຣິດ",
                  en: "Grid",
                },
                {
                  mode: "map" as const,
                  Icon: MapIcon,
                  lo: "ແຜນທີ່",
                  en: "Map",
                },
              ].map((b) => (
                <button
                  key={b.mode}
                  onClick={() => setViewMode(b.mode)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-colors ${
                    viewMode === b.mode
                      ? "bg-[#4f46e5] text-white"
                      : "text-[#94a3b8] dark:text-[#4a6a8a] hover:text-[#64748b] dark:hover:text-[#7a9ab4]"
                  }`}
                >
                  <b.Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isLo ? b.lo : b.en}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Area tabs — mine-area cameras vs checkpoint-front cameras */}
        <div className="flex items-center gap-1 border-b border-[#e2e8f0] dark:border-[#182030]">
          {(
            [
              { key: "all" as const, lo: "ທັງໝົດ", en: "All cameras" },
              {
                key: "mine" as const,
                lo: "ກ້ອງວົງຈອນປິດຢູ່ບໍລິເວນບໍ່",
                en: "Mine-area cameras",
              },
              {
                key: "gate" as const,
                lo: "ກ້ອງວົງຈອນປິດທີ່ຢູ່ໜ້າດ່ານ",
                en: "Checkpoint cameras",
              },
            ] as const
          ).map((tab) => {
            const count =
              tab.key === "all"
                ? CAMERAS.length
                : CAMERAS.filter((c) =>
                    (tab.key === "mine" ? MINE_TYPES : GATE_TYPES).includes(
                      c.installType,
                    ),
                  ).length;
            const active = areaTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setAreaTab(tab.key)}
                data-testid={`cctv-area-tab-${tab.key}`}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium -mb-px border-b-2 transition-colors ${
                  active
                    ? "border-[#4f46e5] text-[#4f46e5] dark:text-[#818cf8]"
                    : "border-transparent text-[#64748b] dark:text-[#4a6a8a] hover:text-[#4f46e5] dark:hover:text-[#818cf8]"
                }`}
              >
                {isLo ? tab.lo : tab.en}
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    active
                      ? "bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc]"
                      : "bg-[#f1f5f9] dark:bg-[#182030] text-[#94a3b8]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter row — grid mode only */}
        {viewMode === "grid" && (
          <div className="flex flex-wrap items-center gap-2">
            <FilterIcon className="w-3.5 h-3.5 text-[#94a3b8] dark:text-[#3d5878] shrink-0" />
            <div className="relative">
              <SearchIcon className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#94a3b8] dark:text-[#3d5878]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isLo ? "ຄົ້ນຫາກ້ອງ..." : "Search cameras..."}
                className="pl-7 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0a1628] border border-[#e2e8f0] dark:border-[#182030] text-[#374151] dark:text-[#7a9ab4] placeholder-[#94a3b8] dark:placeholder-[#3d5878] focus:outline-none focus:border-[#4f46e5]/50 "
              />
            </div>
            <button
              onClick={resetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#182030] bg-white dark:bg-[#0a1628] text-[#64748b] dark:text-[#4a6a8a] hover:text-[#4f46e5] dark:hover:text-[#818cf8] hover:border-[#4f46e5]/40 text-xs transition-colors"
            >
              <RefreshCwIcon className="w-3 h-3" />
              {isLo ? "ລ້າງ" : "Reset"}
            </button>

            {/* Grid size picker */}
            <div className="flex items-center gap-0.5 bg-white dark:bg-[#0a1628] border border-[#e2e8f0] dark:border-[#182030] rounded-lg p-0.5 ml-auto">
              {GRID_OPTIONS.map((g) => {
                const Icon = g.icon;
                return (
                  <button
                    key={g.cols}
                    onClick={() => setGridCols(g.cols)}
                    title={g.label}
                    className={`p-1.5 rounded-md transition-colors ${
                      gridCols === g.cols
                        ? "bg-[#4f46e5] text-white"
                        : "text-[#94a3b8] dark:text-[#4a6a8a] hover:text-[#4f46e5] dark:hover:text-[#818cf8]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* ── LOCATION STATUS BAR ── */}
      <div className="px-4 sm:px-6 py-3 bg-[#f1f5f9] dark:bg-[#080f1e] border-b border-[#e2e8f0] dark:border-[#182030]">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {categoryCards.map((c, i) => {
            const Icon = c.icon;
            const offCnt = c.total - c.online;
            const grad = CAT_GRADIENTS[i];
            return (
              <button
                key={i}
                onClick={() => {
                  if (i === 0) resetFilters();
                  else {
                    setProjectId("all");
                    setInstallType("all");
                  }
                }}
                className={`relative rounded-xl bg-gradient-to-br ${isDark ? grad.dark : grad.light} border ${grad.border} p-3 text-left transition-all hover:scale-[1.02] active:scale-[0.98]`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-7 h-7 rounded-lg bg-black/10 dark:bg-black/30 flex items-center justify-center">
                    <Icon className="w-4 h-4" style={{ color: c.color }} />
                  </div>
                  {offCnt > 0 && (
                    <span className="text-[9px] bg-[#ef4444]/15 text-[#ef4444] border border-[#ef4444]/25 px-1.5 py-0.5 rounded-full ">
                      {offCnt} off
                    </span>
                  )}
                </div>
                <p
                  className="text-2xl font-black leading-none mb-0.5"
                  style={{ color: c.color }}
                >
                  {formatNumber(c.total)}
                </p>
                <p className="text-[10px] text-[#475569] dark:text-white/50 truncate">
                  {isLo ? c.lo : c.en}
                </p>
                <div className="mt-1.5 h-1 rounded-full bg-[#e2e8f0]/80 dark:bg-black/30">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${c.total > 0 ? (c.online / c.total) * 100 : 0}%`,
                      backgroundColor: c.color,
                    }}
                  />
                </div>
                <p className="text-[9px] text-[#64748b] dark:text-white/30 mt-0.5 ">
                  {c.online}/{formatNumber(c.total)} online
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── ALERT BANNER ── */}
      {alertNotifs.length > 0 && (
        <div className="mx-4 sm:mx-6 my-3">
          <div
            className="bg-[#fff5f5] dark:bg-[#450a0a]/60 rounded-xl flex items-center gap-4 flex-wrap px-4 py-3 border border-[#fecaca] border-l-4 border-l-[#ef4444]"
          >
            {/* Icon + Text */}
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <AlertTriangleIcon className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[#b91c1c] dark:text-[#fca5a5] font-bold text-sm leading-snug">
                  {isLo
                    ? `ພົບກ້ອງວົງຈອນປິດທີ່ຂາດການເຊື່ອມຕໍ່`
                    : `CCTV Connection Lost Detected`}
                </p>
                <p className="text-[#dc2626]/75 dark:text-[#fca5a5]/70 text-xs mt-0.5 leading-relaxed">
                  {isLo
                    ? `ມີທັງໝົດ ${alertNotifs.length} ກ້ອງ (${alertNotifs
                        .map((c) => c.nameLo)
                        .slice(0, 3)
                        .join(
                          ", ",
                        )}${alertNotifs.length > 3 ? `...` : ""}) ທີ່ຂາດສັນຍານ ຕ້ອງໄດ້ຮັບການດຳເນີນການ.`
                    : `${alertNotifs.length} camera(s) (${alertNotifs
                        .map((c) => c.nameEn)
                        .slice(0, 3)
                        .join(
                          ", ",
                        )}${alertNotifs.length > 3 ? "..." : ""}) offline. Immediate action required.`}
                </p>
              </div>
            </div>
            {/* Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#ef4444] text-[#ef4444] dark:text-[#fca5a5] text-xs font-semibold hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] transition-colors ">
                <EyeIcon className="w-3.5 h-3.5" />
                {isLo ? "ເບິ່ງລາຍລະອຽດ" : "View Details"}
              </button>
              <button
                onClick={() =>
                  setAlertsDismissed(new Set(CAMERAS.map((c) => c.id)))
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-semibold transition-colors shadow-sm "
              >
                <BellRingIcon className="w-3.5 h-3.5" />
                {isLo ? "ຕັ້ງການແຈ້ງເຕືອນດ່ວນ" : "Set Urgent Alert"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN BODY ── */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* ── TREE SIDEBAR ── */}
        {viewMode === "grid" && (
          <>
            <div
              className={`flex-shrink-0 bg-white dark:bg-[#050c17] border-r border-[#e2e8f0] dark:border-[#182030] transition-all duration-300 ${sidebarOpen ? "w-56" : "w-0 overflow-hidden"}`}
            >
              <div className="min-w-[220px] h-full">
                <TreeSidebar
                  isLo={isLo}
                  onSelectCamera={setFullscreenId}
                  onFilterProject={setProjectId}
                  onFilterInstall={setInstallType}
                  activeProjectId={projectId}
                  activeInstallType={installType}
                />
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              className="absolute z-20 w-5 h-12 flex items-center justify-center rounded-r-lg bg-white dark:bg-[#0a1628] border border-[#e2e8f0] dark:border-[#182030] border-l-0 text-[#94a3b8] dark:text-[#3d5878] hover:text-[#4f46e5] dark:hover:text-[#818cf8] hover:bg-[#f8faff] dark:hover:bg-[#182030] transition-colors"
              style={{
                left: sidebarOpen ? "224px" : "0px",
                top: "50%",
                transform: "translateY(-50%)",
                transition: "left 0.3s",
              }}
            >
              {sidebarOpen ? (
                <ChevronLeftIcon className="w-3 h-3" />
              ) : (
                <ChevronRightIcon className="w-3 h-3" />
              )}
            </button>
          </>
        )}

        {/* ── VIDEO GRID ── */}
        {viewMode === "grid" && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#f1f5f9] dark:bg-[#080f1e]">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-64 gap-5">
                <div className="relative w-16 h-16">
                  <div className="absolute inset-0 rounded-full border-2 border-[#4f46e5]/15 animate-ping" />
                  <div className="absolute inset-2 rounded-full border-2 border-t-[#4f46e5] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                  <VideoIcon className="absolute inset-0 m-auto w-6 h-6 text-[#4f46e5]" />
                </div>
                <div className="text-center">
                  <p className="text-[#64748b] dark:text-[#7a9ab4] text-sm ">
                    {isLo
                      ? "ກຳລັງເຊື່ອມຕໍ່ສັນຍານກ້ອງ..."
                      : "Connecting to camera feeds..."}
                  </p>
                  <p className="text-[#94a3b8] dark:text-[#3d5878] text-[11px] mt-1 ">
                    Establishing secure streams · {CAMERAS.length} cameras
                  </p>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 gap-3">
                <EyeIcon className="w-10 h-10 text-[#cbd5e1] dark:text-[#1e3050]" />
                <p className="text-[#94a3b8] dark:text-[#3d5878] text-sm ">
                  {isLo
                    ? "ບໍ່ພົບກ້ອງທີ່ຕົງກັບເງື່ອນໄຂ"
                    : "No cameras match your filters"}
                </p>
                <button
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#182030] text-[#4f46e5] dark:text-[#818cf8] text-xs hover:bg-[#eef2ff] dark:hover:bg-[#182030] transition-colors"
                >
                  {isLo ? "ລ້າງ Filter" : "Clear filters"}
                </button>
              </div>
            ) : (
              <>
                {gridCols === 1 ? (
                  <div className="max-w-2xl mx-auto space-y-4">
                    {filtered.map((cam) => (
                      <CameraFeed
                        key={cam.id}
                        cam={cam}
                        isLo={isLo}
                        onFullscreen={setFullscreenId}
                        projectName={getProjectName(cam.projectId, isLo)}
                      />
                    ))}
                  </div>
                ) : (
                  <div
                    className="grid gap-3"
                    style={{
                      gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
                    }}
                  >
                    {filtered.map((cam) => (
                      <CameraFeed
                        key={cam.id}
                        cam={cam}
                        isLo={isLo}
                        onFullscreen={setFullscreenId}
                        projectName={getProjectName(cam.projectId, isLo)}
                      />
                    ))}
                  </div>
                )}
                <div className="mt-4 flex items-center justify-between text-[10px] text-[#94a3b8] dark:text-[#3d5878]">
                  <span>
                    {isLo
                      ? `ສະແດງ ${filtered.length} / ${CAMERAS.length} ກ້ອງ`
                      : `Showing ${filtered.length} / ${CAMERAS.length} cameras`}
                  </span>
                  <span className="flex items-center gap-1 ">
                    <ClockIcon className="w-3 h-3" />
                    {isLo ? "ອັບເດດ Real-time" : "Real-time feed"}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── GIS MAP VIEW ── */}
        {viewMode === "map" && (
          <div className="flex-1 relative">
            <MapContainer
              center={[18.0, 103.5]}
              zoom={6}
              style={{
                height: "100%",
                width: "100%",
                background: isDark ? "#080f1e" : "#e8eef7",
              }}
              zoomControl={true}
            >
              <TileLayer
                url={
                  isDark
                    ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                    : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                }
                attribution='&copy; <a href="https://carto.com/">CARTO</a>'
              />
              {PROJECTS.map((proj) => {
                const projCams = CAMERAS.filter((c) => c.projectId === proj.id);
                const onlineCnt = projCams.filter((c) => c.online).length;
                const hasAlert = projCams.some((c) => c.alert && c.online);
                const allOnline = projCams.every((c) => c.online);
                const markerColor = hasAlert
                  ? "#f59e0b"
                  : allOnline
                    ? "#22c55e"
                    : "#ef4444";
                return (
                  <CircleMarker
                    key={proj.id}
                    center={[proj.lat, proj.lng]}
                    radius={22}
                    pathOptions={{
                      color: markerColor,
                      fillColor: markerColor,
                      fillOpacity: 0.25,
                      weight: 2,
                    }}
                  >
                    <Popup>
                      <div style={{ minWidth: "200px" }}>
                        <p
                          style={{
                            fontWeight: "bold",
                            marginBottom: "6px",
                            color: "#1e293b",
                          }}
                        >
                          {isLo ? proj.lo : proj.en}
                        </p>
                        <p style={{ fontSize: "12px", color: "#64748b" }}>
                          {proj.province}
                        </p>
                        <div style={{ marginTop: "8px", fontSize: "12px" }}>
                          <span
                            style={{ color: "#22c55e", fontWeight: "bold" }}
                          >
                            {onlineCnt}
                          </span>
                          <span style={{ color: "#64748b" }}>
                            {" "}
                            / {projCams.length}{" "}
                            {isLo ? "ກ້ອງ Online" : "cameras online"}
                          </span>
                        </div>
                        {projCams.map((c) => (
                          <div
                            key={c.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              marginTop: "4px",
                              fontSize: "11px",
                            }}
                          >
                            <span
                              style={{
                                width: "6px",
                                height: "6px",
                                borderRadius: "50%",
                                background: c.online ? "#22c55e" : "#ef4444",
                                display: "inline-block",
                                flexShrink: 0,
                              }}
                            />
                            <span>
                              {c.id} — {isLo ? c.nameLo : c.nameEn}
                            </span>
                          </div>
                        ))}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
              {CAMERAS.map((cam) => {
                const hasAlert = !!(cam.alert && cam.online);
                const markerColor = hasAlert
                  ? "#f59e0b"
                  : cam.online
                    ? "#22c55e"
                    : "#ef4444";
                return (
                  <CircleMarker
                    key={cam.id}
                    center={[cam.lat, cam.lng]}
                    radius={7}
                    pathOptions={{
                      color: markerColor,
                      fillColor: markerColor,
                      fillOpacity: 0.85,
                      weight: 1.5,
                    }}
                  >
                    <Popup>
                      <div style={{ fontSize: "12px", minWidth: "160px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            marginBottom: "6px",
                          }}
                        >
                          <span
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "50%",
                              background: markerColor,
                              display: "inline-block",
                            }}
                          />
                          <strong>{cam.id}</strong>
                        </div>
                        <p
                          style={{
                            color: "#1e293b",
                            fontWeight: "500",
                            marginBottom: "2px",
                          }}
                        >
                          {isLo ? cam.nameLo : cam.nameEn}
                        </p>
                        <p style={{ color: "#64748b" }}>
                          {cam.resolution} ·{" "}
                          {cam.online ? `${cam.fps}fps · Online` : "Offline"}
                        </p>
                        {hasAlert && (
                          <p
                            style={{
                              color: "#f59e0b",
                              fontWeight: "bold",
                              marginTop: "4px",
                            }}
                          >
                            ⚠{" "}
                            {cam.alert === "intrusion"
                              ? isLo
                                ? "ກວດພົບການລ່ວງລ້ຳ"
                                : "Intrusion Detected"
                              : isLo
                                ? "ກວດພົບການເຄື່ອນໄຫວ"
                                : "Motion Detected"}
                          </p>
                        )}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>

            {/* Map Legend */}
            <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-[#050c17]/90 backdrop-blur-sm border border-[#e2e8f0] dark:border-[#182030] rounded-xl px-3 py-2 z-[1000]">
              <p className="text-[#64748b] dark:text-[#4a6a8a] text-[9px] uppercase tracking-wider mb-1.5 font-semibold">
                Legend
              </p>
              {[
                { color: "#22c55e", lo: "Online", en: "Online" },
                { color: "#ef4444", lo: "Offline", en: "Offline" },
                { color: "#f59e0b", lo: "Alert", en: "Alert" },
              ].map((l) => (
                <div key={l.en} className="flex items-center gap-2 mb-1">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: l.color }}
                  />
                  <span className="text-[10px] text-[#374151] dark:text-[#7a9ab4] ">
                    {isLo ? l.lo : l.en}
                  </span>
                </div>
              ))}
              <div className="border-t border-[#e2e8f0] dark:border-[#182030] mt-2 pt-2 space-y-1">
                <div className="flex items-center gap-2">
                  <div
                    className="w-4 h-4 rounded-full border-2 opacity-40"
                    style={{ borderColor: "#22c55e" }}
                  />
                  <span className="text-[10px] text-[#64748b] dark:text-[#7a9ab4]">
                    {isLo ? "ກຸ່ມໂຄງການ" : "Project cluster"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ background: "#22c55e" }}
                  />
                  <span className="text-[10px] text-[#64748b] dark:text-[#7a9ab4]">
                    {isLo ? "ກ້ອງລາຍໜ່ວຍ" : "Individual camera"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── FULLSCREEN MODAL — always dark (video player) ── */}
      {fsCamera && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex flex-col"
          onClick={() => setFullscreenId(null)}
        >
          <div
            className="flex items-center justify-between px-6 py-3 border-b border-[#182030] bg-[#050c17]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-2 h-2 rounded-full ${fsCamera.online ? "bg-[#22c55e] animate-pulse" : "bg-[#ef4444]"}`}
              />
              <span className="text-white font-bold ">
                {isLo ? fsCamera.nameLo : fsCamera.nameEn}
              </span>
              <span className="text-[#3d5878] text-sm ">
                {fsCamera.id} · {fsCamera.resolution}
                {fsCamera.online ? ` · ${fsCamera.fps}fps` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {[
                { icon: PlayCircleIcon, lo: "ຍ້ອນຫຼັງ", en: "Playback" },
                { icon: DownloadIcon, lo: "Snapshot", en: "Snapshot" },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <button
                    key={b.en}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a1628] hover:bg-[#182030] text-[#4a6a8a] text-xs transition-colors "
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {isLo ? b.lo : b.en}
                  </button>
                );
              })}
              <button
                onClick={() => setFullscreenId(null)}
                className="w-8 h-8 rounded-lg bg-[#0a1628] hover:bg-[#ef4444]/20 text-[#4a6a8a] hover:text-[#ef4444] flex items-center justify-center transition-colors"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 p-8" onClick={(e) => e.stopPropagation()}>
            <CameraFeed
              cam={fsCamera}
              isLo={isLo}
              onFullscreen={() => {}}
              projectName={getProjectName(fsCamera.projectId, isLo)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
