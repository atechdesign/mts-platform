import { useState, useEffect, useRef, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  Circle,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  TruckIcon,
  MapPinIcon,
  NavigationIcon,
  ActivityIcon,
  RefreshCwIcon,
  AlertTriangleIcon,
  WifiOffIcon,
  BellRingIcon,
  XIcon,
  GaugeIcon,
  ZapIcon,
  DropletIcon,
  PhoneIcon,
  PlayCircleIcon,
  ClockIcon,
  ShieldAlertIcon,
  RouteIcon,
  CheckCircleIcon,
  UserIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  LayersIcon,
  EyeIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";

const font = "";
const LAOS_CENTER: [number, number] = [17.9757, 102.6331];
const SPEED_LIMIT = 80;

/* ══════════════════════════════════════════════════════════════
  DATA TYPES & STATIC DATA
══════════════════════════════════════════════════════════════ */
type TruckStatus = "moving" | "stopped" | "idle" | "offline" | "alert";

interface TruckData {
  id: string;
  plateNo: string;
  driver: string;
  driverPhone: string;
  mineral: string;
  status: TruckStatus;
  speed: number;
  lat: number;
  lng: number;
  heading: number;
  lastUpdate: string;
  routeHistory: [number, number][];
  plannedRoute: [number, number][];
  weight: number;
  permit: string;
  fuelLevel: number;
  engineOn: boolean;
  outOfRoute: boolean;
  geofenceEvents: { zone: string; action: "enter" | "exit"; time: string }[];
}

interface GeofenceZone {
  id: string;
  nameLo: string;
  nameEn: string;
  lat: number;
  lng: number;
  radius: number;
  color: string;
}

const GEOFENCES: GeofenceZone[] = [
  {
    id: "gf1",
    nameLo: "ເຂດໂຄງການຄຳ",
    nameEn: "Gold Mine Zone",
    lat: 17.9757,
    lng: 102.6331,
    radius: 8000,
    color: "#4f46e5",
  },
  {
    id: "gf2",
    nameLo: "ດ່ານຊັ່ງ ນ.ຄ",
    nameEn: "Vientiane WIM Gate",
    lat: 17.82,
    lng: 102.55,
    radius: 3000,
    color: "#059669",
  },
  {
    id: "gf3",
    nameLo: "ເຂດໂຄງການທອງແດງ",
    nameEn: "Copper Mine Zone",
    lat: 18.11,
    lng: 102.78,
    radius: 7000,
    color: "#d97706",
  },
  {
    id: "gf4",
    nameLo: "ດ່ານຊັ່ງ ຊຽງຂວາງ",
    nameEn: "Xiengkhouang Gate",
    lat: 18.25,
    lng: 103.0,
    radius: 3500,
    color: "#dc2626",
  },
];

const INITIAL_TRUCKS: TruckData[] = [
  {
    id: "T001",
    plateNo: "ນຄ-0001",
    driver: "ທ. ສົມຈິດ ພົມມາ",
    driverPhone: "020 9911 2233",
    mineral: "ທອງຄຳ",
    status: "moving",
    speed: 72,
    lat: 17.9757,
    lng: 102.6331,
    heading: 45,
    lastUpdate: new Date().toISOString(),
    weight: 25.4,
    permit: "EP-2026-0241",
    fuelLevel: 68,
    engineOn: true,
    outOfRoute: false,
    routeHistory: [
      [17.95, 102.6],
      [17.96, 102.615],
      [17.968, 102.625],
      [17.9757, 102.6331],
    ],
    plannedRoute: [
      [17.95, 102.6],
      [17.964, 102.615],
      [17.975, 102.629],
      [17.985, 102.642],
      [17.995, 102.655],
    ],
    geofenceEvents: [
      {
        zone: "ເຂດໂຄງການຄຳ",
        action: "exit",
        time: new Date(Date.now() - 25 * 60000).toISOString(),
      },
    ],
  },
  {
    id: "T002",
    plateNo: "ນຄ-0042",
    driver: "ທ. ວິໄລ ລາດທະວົງ",
    driverPhone: "020 5544 6677",
    mineral: "ທອງແດງ",
    status: "alert",
    speed: 94,
    lat: 18.11,
    lng: 102.78,
    heading: 120,
    lastUpdate: new Date().toISOString(),
    weight: 32.1,
    permit: "EP-2026-0238",
    fuelLevel: 42,
    engineOn: true,
    outOfRoute: true,
    routeHistory: [
      [18.06, 102.72],
      [18.08, 102.745],
      [18.095, 102.762],
      [18.11, 102.78],
    ],
    plannedRoute: [
      [18.06, 102.72],
      [18.075, 102.735],
      [18.09, 102.75],
      [18.105, 102.765],
      [18.12, 102.78],
    ],
    geofenceEvents: [
      {
        zone: "ດ່ານຊັ່ງ ນ.ຄ",
        action: "exit",
        time: new Date(Date.now() - 45 * 60000).toISOString(),
      },
      {
        zone: "ເຂດໂຄງການທອງແດງ",
        action: "enter",
        time: new Date(Date.now() - 10 * 60000).toISOString(),
      },
    ],
  },
  {
    id: "T003",
    plateNo: "ນຄ-0088",
    driver: "ທ. ບຸນຊ່ວຍ ສີລາ",
    driverPhone: "030 7788 9900",
    mineral: "ແຮ່ເຫຼັກ",
    status: "stopped",
    speed: 0,
    lat: 17.82,
    lng: 102.55,
    heading: 0,
    lastUpdate: new Date(Date.now() - 5 * 60000).toISOString(),
    weight: 48.0,
    permit: "EP-2026-0220",
    fuelLevel: 55,
    engineOn: true,
    outOfRoute: false,
    routeHistory: [
      [17.78, 102.51],
      [17.795, 102.525],
      [17.81, 102.538],
      [17.82, 102.55],
    ],
    plannedRoute: [
      [17.78, 102.51],
      [17.795, 102.526],
      [17.81, 102.54],
      [17.825, 102.555],
      [17.84, 102.57],
    ],
    geofenceEvents: [
      {
        zone: "ດ່ານຊັ່ງ ນ.ຄ",
        action: "enter",
        time: new Date(Date.now() - 6 * 60000).toISOString(),
      },
    ],
  },
  {
    id: "T004",
    plateNo: "ນຄ-0112",
    driver: "ທ. ດາວ ສິງທອງ",
    driverPhone: "021 3344 5566",
    mineral: "ຖ່ານຫີນ",
    status: "idle",
    speed: 0,
    lat: 18.25,
    lng: 103.0,
    heading: 270,
    lastUpdate: new Date(Date.now() - 20 * 60000).toISOString(),
    weight: 55.2,
    permit: "EP-2026-0215",
    fuelLevel: 88,
    engineOn: false,
    outOfRoute: false,
    routeHistory: [[18.25, 103.0]],
    plannedRoute: [
      [18.25, 103.0],
      [18.24, 103.02],
      [18.23, 103.04],
    ],
    geofenceEvents: [],
  },
  {
    id: "T005",
    plateNo: "ນຄ-0055",
    driver: "ທ. ຄຳໄຊ ໄຊຍາ",
    driverPhone: "020 1122 3344",
    mineral: "ໂປຕັດ",
    status: "offline",
    speed: 0,
    lat: 17.45,
    lng: 104.55,
    heading: 180,
    lastUpdate: new Date(Date.now() - 2 * 3600000).toISOString(),
    weight: 40.0,
    permit: "EP-2026-0199",
    fuelLevel: 30,
    engineOn: false,
    outOfRoute: false,
    routeHistory: [
      [17.42, 104.52],
      [17.435, 104.535],
      [17.45, 104.55],
    ],
    plannedRoute: [
      [17.42, 104.52],
      [17.435, 104.54],
      [17.45, 104.56],
      [17.465, 104.58],
    ],
    geofenceEvents: [],
  },
];

/* ══════════════════════════════════════════════════════════════
  STATUS CONFIG
══════════════════════════════════════════════════════════════ */
const STATUS_CFG: Record<
  TruckStatus,
  {
    lo: string;
    en: string;
    color: string;
    bg: string;
    darkBg: string;
    iconColor: string;
  }
> = {
  moving: {
    lo: "ກຳລັງແລ່ນ",
    en: "Moving",
    color: "#15803d",
    bg: "#dcfce7",
    darkBg: "#052e16",
    iconColor: "#22c55e",
  },
  stopped: {
    lo: "ຈອດຊົ່ວຄາວ",
    en: "Parked",
    color: "#1d4ed8",
    bg: "#dbeafe",
    darkBg: "#1e3a8a",
    iconColor: "#3b82f6",
  },
  idle: {
    lo: "ບໍ່ເຄື່ອນໄຫວ",
    en: "Idle",
    color: "#64748b",
    bg: "#f1f5f9",
    darkBg: "#1e293b",
    iconColor: "#94a3b8",
  },
  offline: {
    lo: "ຂາດສັນຍານ",
    en: "Offline",
    color: "#6b7280",
    bg: "#f9fafb",
    darkBg: "#111827",
    iconColor: "#9ca3af",
  },
  alert: {
    lo: "ຜິດປົກກະຕິ",
    en: "Alert",
    color: "#b91c1c",
    bg: "#fee2e2",
    darkBg: "#450a0a",
    iconColor: "#ef4444",
  },
};

const MINERAL_COLORS: Record<string, string> = {
  ທອງຄຳ: "#f59e0b",
  ທອງແດງ: "#ef4444",
  ແຮ່ເຫຼັກ: "#6b7280",
  ຖ່ານຫີນ: "#374151",
  ໂປຕັດ: "#8b5cf6",
};

/* ══════════════════════════════════════════════════════════════
  TRUCK ICON
══════════════════════════════════════════════════════════════ */
function makeTruckIcon(truck: TruckData, selected: boolean) {
  const c = truck.outOfRoute
    ? "#f97316"
    : truck.status === "alert"
      ? "#ef4444"
      : truck.status === "moving"
        ? "#22c55e"
        : truck.status === "stopped"
          ? "#3b82f6"
          : truck.status === "offline"
            ? "#9ca3af"
            : "#94a3b8";
  const size = selected ? 50 : 40;
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">
   <circle cx="24" cy="24" r="22" fill="${selected ? "#4f46e5" : c}" opacity="${selected ? 1 : 0.92}" stroke="white" stroke-width="3" filter="drop-shadow(0 2px 6px rgba(0,0,0,0.35))"/>
   <g transform="translate(24,24) rotate(${truck.heading}) translate(-12,-12)">
    <rect x="4" y="10" width="16" height="12" fill="white" rx="1"/>
    <path d="M16 10l4 5v7h-4z" fill="white" opacity="0.75"/>
    <circle cx="8" cy="23" r="2.5" fill="${c}" stroke="white" stroke-width="1"/>
    <circle cx="16" cy="23" r="2.5" fill="${c}" stroke="white" stroke-width="1"/>
    <rect x="5" y="12" width="6" height="4" fill="${selected ? "#4f46e5" : c}" rx="0.5"/>
   </g>
   ${truck.status === "moving" ? `<circle cx="24" cy="24" r="22" fill="none" stroke="${c}" stroke-width="2" opacity="0.45"><animate attributeName="r" values="22;32;22" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.45;0;0.45" dur="2s" repeatCount="indefinite"/></circle>` : ""}
   ${truck.outOfRoute ? `<circle cx="38" cy="10" r="7" fill="#f97316" stroke="white" stroke-width="1.5"/><text x="38" y="14" text-anchor="middle" font-size="9" fill="white" font-weight="bold">!</text>` : ""}
  </svg>`;
  return L.divIcon({
    html: svg,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/* ══════════════════════════════════════════════════════════════
  MAP HELPERS
══════════════════════════════════════════════════════════════ */
function MapFlyTo({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 13, { duration: 1.2 });
  }, [lat, lng, map]);
  return null;
}
function MapInit() {
  const map = useMap();
  useEffect(() => {
    map.setView(LAOS_CENTER, 7);
  }, [map]);
  return null;
}

/* ══════════════════════════════════════════════════════════════
  FUEL GAUGE
══════════════════════════════════════════════════════════════ */
function FuelBar({ pct }: { pct: number }) {
  const clr = pct > 50 ? "#22c55e" : pct > 25 ? "#f59e0b" : "#ef4444";
  return (
    <div className="w-full h-2 bg-[#e2e8f0] dark:bg-[#1e2235] rounded-full overflow-hidden">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${pct}%`, background: clr }}
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
  MAIN PAGE
══════════════════════════════════════════════════════════════ */
export function FieldGpsPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const isLo = lang === "lo";

  const [trucks, setTrucks] = useState<TruckData[]>(INITIAL_TRUCKS);
  const [selectedId, setSelectedId] = useState<string | null>("T001");
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [showGeofences, setShowGeofences] = useState(true);
  const [showPlanned, setShowPlanned] = useState(true);
  const [notifDismissed, setNotifDismissed] = useState<Set<string>>(new Set());
  const [detailTab, setDetailTab] = useState<"info" | "route" | "geofence">(
    "info",
  );
  const [statusFilter, setStatusFilter] = useState<TruckStatus | null>(null);
  const [mapTile, setMapTile] = useState<"street" | "satellite">("street");
  const [showReplay, setShowReplay] = useState(false);
  const tickRef = useRef(0);

  /* Simulate real-time GPS updates */
  useEffect(() => {
    const iv = setInterval(() => {
      tickRef.current += 1;
      setTrucks((prev) =>
        prev.map((truck) => {
          if (truck.status !== "moving" && truck.status !== "alert")
            return truck;
          const angle = (truck.heading * Math.PI) / 180;
          const spd = (truck.speed * 0.001) / 3600;
          const newLat = truck.lat + Math.cos(angle) * spd * 2;
          const newLng = truck.lng + Math.sin(angle) * spd * 2;
          const newHistory = [
            ...truck.routeHistory,
            [newLat, newLng] as [number, number],
          ].slice(-30);
          const speedJitter = truck.speed + (Math.random() - 0.5) * 6;
          return {
            ...truck,
            lat: newLat,
            lng: newLng,
            speed: Math.max(0, Math.min(130, speedJitter)),
            routeHistory: newHistory,
            lastUpdate: new Date().toISOString(),
          };
        }),
      );
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  const selected = trucks.find((t) => t.id === selectedId);

  /* KPI counts */
  const kpis = useMemo(
    () => ({
      moving: trucks.filter((t) => t.status === "moving").length,
      stopped: trucks.filter((t) => t.status === "stopped").length,
      idle: trucks.filter((t) => t.status === "idle").length,
      offline: trucks.filter((t) => t.status === "offline").length,
      alert: trucks.filter((t) => t.status === "alert").length,
    }),
    [trucks],
  );

  /* Active notifications */
  const notifications = useMemo(
    () =>
      trucks
        .flatMap((t) => {
          const notifs: {
            id: string;
            msgLo: string;
            msgEn: string;
            clr: string;
          }[] = [];
          if (t.outOfRoute)
            notifs.push({
              id: `${t.id}-route`,
              msgLo: `${t.plateNo} ອອກນອກເສັ້ນທາງ!`,
              msgEn: `${t.plateNo} out of route!`,
              clr: "#f97316",
            });
          if (t.speed > SPEED_LIMIT && t.status === "moving")
            notifs.push({
              id: `${t.id}-speed`,
              msgLo: `${t.plateNo} ຂັບໄວ ${t.speed.toFixed(0)} km/h!`,
              msgEn: `${t.plateNo} speeding ${t.speed.toFixed(0)} km/h!`,
              clr: "#ef4444",
            });
          if (t.status === "offline")
            notifs.push({
              id: `${t.id}-offline`,
              msgLo: `${t.plateNo} ຂາດສັນຍານ GPS`,
              msgEn: `${t.plateNo} GPS offline`,
              clr: "#6b7280",
            });
          if (t.fuelLevel < 30 && t.status !== "offline")
            notifs.push({
              id: `${t.id}-fuel`,
              msgLo: `${t.plateNo} ນ້ຳມັນໃກ້ຈະໝົດ (${t.fuelLevel}%)`,
              msgEn: `${t.plateNo} low fuel (${t.fuelLevel}%)`,
              clr: "#d97706",
            });
          return notifs;
        })
        .filter((n) => !notifDismissed.has(n.id)),
    [trucks, notifDismissed],
  );

  function fmtTime(iso: string) {
    try {
      const diff = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
      if (diff < 60) return isLo ? `${diff} ວິ` : `${diff}s ago`;
      if (diff < 3600)
        return isLo
          ? `${Math.floor(diff / 60)} ນທ`
          : `${Math.floor(diff / 60)}m ago`;
      return isLo
        ? `${Math.floor(diff / 3600)} ຊມ`
        : `${Math.floor(diff / 3600)}h ago`;
    } catch {
      return "—";
    }
  }

  function fmtDateTime(iso: string) {
    try {
      const d = new Date(iso);
      return `${d.toLocaleDateString("lo-LA")} ${d.toLocaleTimeString("lo-LA", { hour12: false })}`;
    } catch {
      return "—";
    }
  }

  return (
    <div
      className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] flex flex-col h-screen overflow-hidden ${font}`}
    >
      {/* ══ Toolbar ══ */}
      <div
        className={`shrink-0 flex flex-col gap-1.5 px-4 pt-2 pb-2 bg-[#f8faff] dark:bg-[#0f111a] ${font}`}
      >
        {/* Row 1: icon + title + subtitle | tile toggle + geofence + route */}
        <div className="flex items-center gap-3">
          {/* icon + title */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shadow-sm">
              <NavigationIcon className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <p
                className={`text-[13px] font-bold text-[#1e293b] dark:text-white leading-none ${font}`}
              >
                {isLo ? "ຕິດຕາມ GPS ຍານພາຫະນະ" : "GPS Fleet Tracking"}
              </p>
              <p
                className={`text-[10px] text-[#94a3b8] leading-none mt-0.5 ${font}`}
              >
                Real-time ·{" "}
                {isLo
                  ? `ທຸກ 3 ວິ · ${trucks.length} ຄັນ`
                  : `every 3s · ${trucks.length} vehicles`}
              </p>
            </div>
          </div>

          {/* spacer */}
          <div className="flex-1" />

          {/* Tile toggle */}
          <div className="flex items-center bg-[#f1f5f9] dark:bg-[#1a1f2e] rounded-lg p-0.5 shrink-0">
            {(["street", "satellite"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMapTile(t)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${font} ${mapTile === t ? "bg-white dark:bg-[#252b3b] text-[#4f46e5] shadow-sm" : "text-[#64748b] dark:text-[#94a3b8]"}`}
              >
                {t === "street"
                  ? isLo
                    ? "ຖະໜົນ"
                    : "Street"
                  : isLo
                    ? "ດາວທຽມ"
                    : "Satellite"}
              </button>
            ))}
          </div>

          {/* Geofence */}
          <button
            onClick={() => setShowGeofences((p) => !p)}
            className={`flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[12px] font-medium shrink-0 ${font} transition-colors ${
              showGeofences
                ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5] dark:bg-[#4f46e5]/20"
                : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5]"
            }`}
          >
            <LayersIcon className="w-3.5 h-3.5" />
            Geofence
          </button>

          {/* Route */}
          <button
            onClick={() => setShowPlanned((p) => !p)}
            className={`flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[12px] font-medium shrink-0 ${font} transition-colors ${
              showPlanned
                ? "border-[#0ea5e9] bg-[#e0f2fe] text-[#0ea5e9] dark:bg-[#0ea5e9]/20"
                : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] hover:bg-[#e0f2fe] hover:text-[#0ea5e9]"
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            {isLo ? "ເສັ້ນທາງ" : "Route"}
          </button>
        </div>

        {/* Row 2: KPI filter chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {/* All */}
          <button
            onClick={() => setStatusFilter(null)}
            className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-all ${font} ${
              statusFilter === null
                ? "bg-[#4f46e5] border-[#4f46e5] text-white"
                : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:border-[#4f46e5]/40 hover:text-[#4f46e5]"
            }`}
          >
            <TruckIcon className="w-3 h-3" />
            {isLo ? "ທັງໝົດ" : "All"}
            <span
              className={`text-[10px] font-black ${statusFilter === null ? "text-white/80" : "text-[#4f46e5]"}`}
            >
              {trucks.length}
            </span>
          </button>

          <div className="w-px h-5 bg-[#e2e8f0] dark:bg-[#2d3348] shrink-0" />

          {[
            {
              status: "moving" as TruckStatus,
              icon: NavigationIcon,
              cnt: kpis.moving,
            },
            {
              status: "stopped" as TruckStatus,
              icon: TruckIcon,
              cnt: kpis.stopped,
            },
            { status: "idle" as TruckStatus, icon: ClockIcon, cnt: kpis.idle },
            {
              status: "offline" as TruckStatus,
              icon: WifiOffIcon,
              cnt: kpis.offline,
            },
            {
              status: "alert" as TruckStatus,
              icon: AlertTriangleIcon,
              cnt: kpis.alert,
            },
          ].map(({ status, icon: Icon, cnt }) => {
            const cfg = STATUS_CFG[status];
            const active = statusFilter === status;
            return (
              <button
                key={status}
                onClick={() => setStatusFilter(active ? null : status)}
                className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-all ${font} ${active ? "text-white border-transparent" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}
                style={
                  active
                    ? { background: cfg.iconColor, borderColor: cfg.iconColor }
                    : {}
                }
              >
                <Icon
                  className="w-3 h-3"
                  style={{ color: active ? "#fff" : cfg.iconColor }}
                />
                <span style={{ color: active ? "#fff" : cfg.color }}>
                  {isLo ? cfg.lo : cfg.en}
                </span>
                <span
                  className="text-[10px] font-black "
                  style={{
                    color: active ? "rgba(255,255,255,0.8)" : cfg.iconColor,
                  }}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── ALERT BANNER ── */}
      {notifications.length > 0 && (
        <div className="mx-4 sm:mx-6 my-3">
          <div
            className={`bg-[#fff5f5] dark:bg-[#450a0a]/60 rounded-xl flex items-center gap-4 flex-wrap px-4 py-3 border border-[#fecaca] border-l-4 border-l-[#ef4444] ${font}`}
          >
            {/* Icon + Text */}
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <AlertTriangleIcon className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[#b91c1c] dark:text-[#fca5a5] font-bold text-sm leading-snug">
                  {isLo
                    ? `ພົບລາຍການຍານພາຫະນະທີ່ຜິດປົກກະຕິ`
                    : `Vehicle Alerts Detected`}
                </p>
                <p className="text-[#dc2626]/75 dark:text-[#fca5a5]/70 text-xs mt-0.5 leading-relaxed">
                  {isLo
                    ? `ມີທັງໝົດ ${formatNumber(notifications.length)} ລາຍການ (${notifications.filter((n) => n.id.includes("speed")).length} ໄວເກີນ, ${notifications.filter((n) => n.id.includes("offline")).length} ຂາດສັນຍານ) ທີ່ຕ້ອງໄດ້ຮັບການດຳເນີນການ.`
                    : `Total ${notifications.length} alerts (${notifications.filter((n) => n.id.includes("speed")).length} overspeed, ${notifications.filter((n) => n.id.includes("offline")).length} offline) require action.`}
                </p>
              </div>
            </div>
            {/* Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#ef4444] text-[#ef4444] dark:text-[#fca5a5] text-xs font-semibold hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] transition-colors ${font}`}
              >
                <EyeIcon className="w-3.5 h-3.5" />
                {isLo ? "ເບິ່ງລາຍລະອຽດ" : "View Details"}
              </button>
              <button
                onClick={() =>
                  setNotifDismissed(new Set(notifications.map((n) => n.id)))
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-semibold transition-colors shadow-sm ${font}`}
              >
                <BellRingIcon className="w-3.5 h-3.5" />
                {isLo ? "ຕັ້ງການແຈ້ງເຕືອນດ່ວນ" : "Set Urgent Alert"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SPLIT SCREEN BODY ── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── LEFT PANEL: Vehicle List ── */}
        <div className="w-[280px] min-w-[280px] flex flex-col border-r border-[#e2e8f0] dark:border-[#1e2235] bg-white dark:bg-[#16192a] overflow-y-auto">
          <div className="px-3 py-2.5 border-b border-[#f1f5f9] dark:border-[#1e2235] flex items-center justify-between">
            <p
              className={`text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider ${font}`}
            >
              {isLo ? "ລາຍຊື່ຍານພາຫະນະ" : "Fleet List"} ({trucks.length})
            </p>
            <RefreshCwIcon
              className="w-3.5 h-3.5 text-[#94a3b8] animate-spin"
              style={{ animationDuration: "4s" }}
            />
          </div>
          {statusFilter && (
            <div className="px-3 py-1.5 border-b border-[#f1f5f9] dark:border-[#1e2235] flex items-center gap-1.5">
              <span
                className={`text-[10px] text-[#64748b] dark:text-[#94a3b8] ${font}`}
              >
                {isLo ? "ກອງ:" : "Filter:"}
              </span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${font}`}
                style={{
                  background: STATUS_CFG[statusFilter]?.iconColor + "20",
                  color: STATUS_CFG[statusFilter]?.iconColor,
                }}
              >
                {isLo
                  ? STATUS_CFG[statusFilter]?.lo
                  : STATUS_CFG[statusFilter]?.en}
              </span>
              <button
                onClick={() => setStatusFilter(null)}
                className="ml-auto text-[#94a3b8] hover:text-[#ef4444] transition-colors"
              >
                <XIcon className="w-3 h-3" />
              </button>
            </div>
          )}
          <div className="flex flex-col gap-1 p-2">
            {trucks
              .filter((t) => !statusFilter || t.status === statusFilter)
              .map((truck) => {
                const st = STATUS_CFG[truck.status];
                const isActive = truck.id === selectedId;
                return (
                  <button
                    key={truck.id}
                    onClick={() => {
                      setSelectedId(truck.id);
                      setFlyTarget({ lat: truck.lat, lng: truck.lng });
                    }}
                    className={`w-full text-left rounded-xl p-3 transition-all border ${
                      isActive
                        ? "bg-[#eef2ff] dark:bg-[#312e5f] border-[#c7d2fe] dark:border-[#4338ca]"
                        : "border-transparent hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{
                            background:
                              (MINERAL_COLORS[truck.mineral] || "#94a3b8") +
                              "25",
                          }}
                        >
                          <TruckIcon
                            className="w-3.5 h-3.5"
                            style={{
                              color: MINERAL_COLORS[truck.mineral] || "#94a3b8",
                            }}
                          />
                        </div>
                        <div>
                          <p
                            className={`text-[13px] font-bold text-[#1e293b] dark:text-white ${font}`}
                          >
                            {truck.plateNo}
                          </p>
                          <p
                            className={`text-[10px] text-[#64748b] dark:text-[#94a3b8] ${font}`}
                          >
                            {truck.mineral}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-0.5">
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${font}`}
                          style={{ color: st.color, background: st.bg }}
                        >
                          {isLo ? st.lo : st.en}
                        </span>
                        {truck.outOfRoute && (
                          <span
                            className={`text-[9px] font-bold text-[#f97316] bg-orange-50 px-1.5 py-0.5 rounded-full ${font}`}
                          >
                            {isLo ? "ນອກເສັ້ນທາງ" : "Off-Route"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 mb-1.5">
                      <div>
                        <p className={`text-[9px] text-[#94a3b8] ${font}`}>
                          {isLo ? "ຄວາມໄວ" : "Speed"}
                        </p>
                        <p
                          className={`text-[11px] font-bold ${truck.speed > SPEED_LIMIT ? "text-[#ef4444]" : "text-[#1e293b] dark:text-white"} ${font}`}
                        >
                          {truck.speed.toFixed(0)} km/h
                          {truck.speed > SPEED_LIMIT && " ⚠"}
                        </p>
                      </div>
                      <div>
                        <p className={`text-[9px] text-[#94a3b8] ${font}`}>
                          {isLo ? "ນ້ຳມັນ" : "Fuel"}
                        </p>
                        <p
                          className={`text-[11px] font-bold ${truck.fuelLevel < 30 ? "text-[#ef4444]" : truck.fuelLevel < 50 ? "text-[#f59e0b]" : "text-[#1e293b] dark:text-white"} ${font}`}
                        >
                          {truck.fuelLevel}%
                        </p>
                      </div>
                      <div>
                        <p className={`text-[9px] text-[#94a3b8] ${font}`}>
                          {isLo ? "ອັບເດດ" : "Updated"}
                        </p>
                        <p
                          className={`text-[11px] font-bold text-[#1e293b] dark:text-white ${font}`}
                        >
                          {fmtTime(truck.lastUpdate)}
                        </p>
                      </div>
                    </div>

                    {/* Fuel mini-bar */}
                    <FuelBar pct={truck.fuelLevel} />
                  </button>
                );
              })}
          </div>
        </div>

        {/* ── CENTER: GIS MAP ── */}
        <div className="flex-1 relative">
          <MapContainer
            center={LAOS_CENTER}
            zoom={7}
            style={{ width: "100%", height: "100%" }}
            zoomControl={true}
          >
            <MapInit />
            {flyTarget && <MapFlyTo lat={flyTarget.lat} lng={flyTarget.lng} />}

            {/* Base tile */}
            {mapTile === "street" ? (
              <TileLayer
                key="street"
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://carto.com/">CARTO</a>'
              />
            ) : (
              <TileLayer
                key="satellite"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution="&copy; Esri — Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP"
              />
            )}

            {/* Geofence zones */}
            {showGeofences &&
              GEOFENCES.map((gf) => (
                <Circle
                  key={gf.id}
                  center={[gf.lat, gf.lng]}
                  radius={gf.radius}
                  pathOptions={{
                    color: gf.color,
                    fillColor: gf.color,
                    fillOpacity: 0.07,
                    weight: 2,
                    dashArray: "6 4",
                  }}
                >
                  <Popup>
                    <div style={{ fontSize: "12px" }}>
                      <p style={{ fontWeight: "bold", color: "#1e293b" }}>
                        {isLo ? gf.nameLo : gf.nameEn}
                      </p>
                      <p style={{ color: "#64748b", marginTop: "2px" }}>
                        {isLo ? "ເຂດ Geofence" : "Geofence Zone"} ·{" "}
                        {(gf.radius / 1000).toFixed(1)} km
                      </p>
                    </div>
                  </Popup>
                </Circle>
              ))}

            {/* Planned routes */}
            {showPlanned &&
              trucks.map((truck) => (
                <Polyline
                  key={`plan-${truck.id}`}
                  positions={truck.plannedRoute}
                  pathOptions={{
                    color: "#94a3b8",
                    weight: 2,
                    opacity: 0.5,
                    dashArray: "8 6",
                  }}
                />
              ))}

            {/* Actual routes */}
            {trucks.map((truck) => (
              <Polyline
                key={`route-${truck.id}`}
                positions={truck.routeHistory}
                pathOptions={{
                  color: truck.outOfRoute
                    ? "#f97316"
                    : truck.id === selectedId
                      ? "#4f46e5"
                      : STATUS_CFG[truck.status]?.iconColor,
                  weight: truck.id === selectedId ? 3.5 : 2,
                  opacity: truck.id === selectedId ? 0.85 : 0.35,
                  dashArray:
                    truck.status !== "moving" && truck.status !== "alert"
                      ? "6 4"
                      : undefined,
                }}
              />
            ))}

            {/* Truck markers */}
            {trucks.map((truck) => (
              <Marker
                key={truck.id}
                position={[truck.lat, truck.lng]}
                icon={makeTruckIcon(truck, truck.id === selectedId)}
                eventHandlers={{
                  click: () => {
                    setSelectedId(truck.id);
                    setFlyTarget({ lat: truck.lat, lng: truck.lng });
                  },
                }}
              >
                <Popup>
                  <div style={{ minWidth: "200px", padding: "2px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "8px",
                      }}
                    >
                      <span
                        style={{
                          fontWeight: "bold",
                          fontSize: "14px",
                          color: "#1e293b",
                        }}
                      >
                        {truck.plateNo}
                      </span>
                      <span
                        style={{
                          fontSize: "10px",
                          padding: "2px 6px",
                          borderRadius: "999px",
                          background: STATUS_CFG[truck.status]?.bg,
                          color: STATUS_CFG[truck.status]?.color,
                          fontWeight: "bold",
                        }}
                      >
                        {isLo
                          ? STATUS_CFG[truck.status]?.lo
                          : STATUS_CFG[truck.status]?.en}
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#64748b",
                        marginBottom: "6px",
                      }}
                    >
                      {truck.driver}
                    </p>
                    {[
                      [
                        isLo ? "ຄວາມໄວ" : "Speed",
                        `${truck.speed.toFixed(0)} km/h${truck.speed > SPEED_LIMIT ? " ⚠" : ""}`,
                      ],
                      [isLo ? "ນ້ຳມັນ" : "Fuel", `${truck.fuelLevel}%`],
                      [
                        isLo ? "ຈັກ" : "Engine",
                        truck.engineOn
                          ? isLo
                            ? "ຕິດ"
                            : "On"
                          : isLo
                            ? "ດັບ"
                            : "Off",
                      ],
                      [isLo ? "ໜັກ" : "Weight", `${truck.weight.toFixed(1)} t`],
                      ["Permit", truck.permit],
                    ].map(([k, v]) => (
                      <div
                        key={k as string}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "11px",
                          marginBottom: "3px",
                        }}
                      >
                        <span style={{ color: "#94a3b8" }}>{k}</span>
                        <span style={{ fontWeight: "600", color: "#374151" }}>
                          {v}
                        </span>
                      </div>
                    ))}
                    {truck.outOfRoute && (
                      <div
                        style={{
                          marginTop: "6px",
                          padding: "4px 8px",
                          background: "#fff7ed",
                          borderRadius: "6px",
                          fontSize: "11px",
                          color: "#c2410c",
                          fontWeight: "bold",
                        }}
                      >
                        ⚠ {isLo ? "ອອກນອກເສັ້ນທາງ!" : "Out of planned route!"}
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>

          {/* Map legend */}
          <div className="absolute bottom-4 left-4 z-[1000] bg-white/92 dark:bg-[#16192a]/92 backdrop-blur-sm rounded-xl shadow-lg border border-[#e2e8f0] dark:border-[#1e2235] p-3">
            <p
              className={`text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] mb-2 uppercase tracking-wide ${font}`}
            >
              {isLo ? "ຄຳອະທິບາຍ" : "Legend"}
            </p>
            {[
              { color: "#22c55e", lo: "ກຳລັງແລ່ນ", en: "Moving" },
              { color: "#3b82f6", lo: "ຈອດຊົ່ວຄາວ", en: "Parked" },
              { color: "#94a3b8", lo: "ບໍ່ເຄື່ອນໄຫວ", en: "Idle" },
              { color: "#9ca3af", lo: "ຂາດສັນຍານ", en: "Offline" },
              { color: "#ef4444", lo: "ຜິດປົກກະຕິ", en: "Alert" },
              { color: "#f97316", lo: "ນອກເສັ້ນທາງ", en: "Off-Route" },
            ].map((i) => (
              <div key={i.en} className="flex items-center gap-2 mb-1">
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ background: i.color }}
                />
                <span
                  className={`text-[10px] text-[#374151] dark:text-[#e2e8f0] ${font}`}
                >
                  {isLo ? i.lo : i.en}
                </span>
              </div>
            ))}
            <div className="border-t border-[#e2e8f0] dark:border-[#1e2235] mt-1.5 pt-1.5">
              <div className="flex items-center gap-2">
                <div className="w-5 h-0.5 border-t-2 border-dashed border-[#94a3b8]" />
                <span
                  className={`text-[10px] text-[#64748b] dark:text-[#94a3b8] ${font}`}
                >
                  {isLo ? "ເສັ້ນທາງວາງ" : "Planned Route"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL: Vehicle Telemetry Details ── */}
        {selected &&
          (() => {
            const st = STATUS_CFG[selected.status];
            const isOverspeed = selected.speed > SPEED_LIMIT;
            return (
              <div className="w-[270px] min-w-[270px] flex flex-col border-l border-[#e2e8f0] dark:border-[#1e2235] bg-white dark:bg-[#16192a] overflow-y-auto">
                {/* Header */}
                <div
                  className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#1e2235]"
                  style={{ background: st.bg + "cc" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide ${font}`}
                      style={{ color: st.color }}
                    >
                      {isLo ? "ລາຍລະອຽດຍານພາຫະນະ" : "Vehicle Telemetry"}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${font}`}
                      style={{ background: st.bg, color: st.color }}
                    >
                      {isLo ? st.lo : st.en}
                    </span>
                  </div>
                  <p
                    className={`text-lg font-black text-[#1e293b] dark:text-white ${font}`}
                  >
                    {selected.plateNo}
                  </p>
                  {selected.outOfRoute && (
                    <div
                      className={`flex items-center gap-1 mt-1 text-[10px] text-[#f97316] font-bold ${font}`}
                    >
                      <RouteIcon className="w-3 h-3" />
                      {isLo ? "ອອກນອກເສັ້ນທາງ!" : "Out of planned route!"}
                    </div>
                  )}
                </div>

                {/* Tab bar */}
                <div className="flex border-b border-[#e2e8f0] dark:border-[#1e2235]">
                  {(["info", "route", "geofence"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDetailTab(t)}
                      className={`flex-1 py-2 text-[11px] font-semibold transition-colors ${font} ${
                        detailTab === t
                          ? "text-[#4f46e5] border-b-2 border-[#4f46e5]"
                          : "text-[#94a3b8] hover:text-[#64748b]"
                      }`}
                    >
                      {t === "info"
                        ? isLo
                          ? "ຂໍ້ມູນ"
                          : "Info"
                        : t === "route"
                          ? isLo
                            ? "ເສັ້ນທາງ"
                            : "Route"
                          : isLo
                            ? "Geofence"
                            : "Geofence"}
                    </button>
                  ))}
                </div>

                {/* Tab content */}
                <div className="flex-1 p-3 space-y-3 overflow-y-auto">
                  {detailTab === "info" && (
                    <>
                      {/* Driver */}
                      <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-3 space-y-1.5">
                        <p
                          className={`text-[9px] uppercase tracking-wider text-[#94a3b8] font-bold mb-1.5 ${font}`}
                        >
                          {isLo ? "ຂໍ້ມູນຄົນຂັບ" : "Driver Info"}
                        </p>
                        <div className="flex items-center gap-2">
                          <UserIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
                          <p
                            className={`text-[12px] font-semibold text-[#1e293b] dark:text-white ${font}`}
                          >
                            {selected.driver}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <PhoneIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
                          <p
                            className={`text-[11px] text-[#64748b] dark:text-[#94a3b8] `}
                          >
                            {selected.driverPhone}
                          </p>
                        </div>
                      </div>

                      {/* Speed */}
                      <div
                        className={`rounded-xl p-3 ${isOverspeed ? "bg-[#fef2f2] dark:bg-[#450a0a]/50 border border-[#ef4444]/30" : "bg-[#f8faff] dark:bg-[#0f111a]"}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <GaugeIcon
                              className={`w-3.5 h-3.5 ${isOverspeed ? "text-[#ef4444]" : "text-[#4f46e5]"}`}
                            />
                            <p
                              className={`text-[9px] uppercase tracking-wider font-bold ${isOverspeed ? "text-[#ef4444]" : "text-[#94a3b8]"} ${font}`}
                            >
                              {isLo ? "ຄວາມໄວ" : "Speed"}{" "}
                              {isOverspeed &&
                                (isLo ? "— ໄວເກີນກຳນົດ!" : "— OVERSPEED!")}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] ${font}`}
                            style={{ color: "#94a3b8" }}
                          >
                            {isLo ? "ຈຳກັດ" : "Limit"} {SPEED_LIMIT} km/h
                          </span>
                        </div>
                        <p
                          className={`text-2xl font-black ${isOverspeed ? "text-[#ef4444]" : "text-[#4f46e5]"}`}
                        >
                          {selected.speed.toFixed(0)}{" "}
                          <span className="text-sm font-normal text-[#94a3b8]">
                            km/h
                          </span>
                        </p>
                        {/* Speed bar */}
                        <div className="mt-2 h-1.5 bg-[#e2e8f0] dark:bg-[#1e2235] rounded-full">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, (selected.speed / 120) * 100)}%`,
                              background: isOverspeed ? "#ef4444" : "#4f46e5",
                            }}
                          />
                        </div>
                      </div>

                      {/* Engine & Fuel */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-2.5">
                          <div className="flex items-center gap-1 mb-1">
                            <ZapIcon className="w-3 h-3 text-[#94a3b8]" />
                            <p
                              className={`text-[9px] text-[#94a3b8] uppercase tracking-wide ${font}`}
                            >
                              {isLo ? "ຈັກ" : "Engine"}
                            </p>
                          </div>
                          <p
                            className={`text-[12px] font-bold ${selected.engineOn ? "text-[#22c55e]" : "text-[#ef4444]"} ${font}`}
                          >
                            {selected.engineOn
                              ? isLo
                                ? "ຕິດ (ON)"
                                : "ON"
                              : isLo
                                ? "ດັບ (OFF)"
                                : "OFF"}
                          </p>
                        </div>
                        <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-2.5">
                          <div className="flex items-center gap-1 mb-1">
                            <DropletIcon className="w-3 h-3 text-[#94a3b8]" />
                            <p
                              className={`text-[9px] text-[#94a3b8] uppercase tracking-wide ${font}`}
                            >
                              {isLo ? "ນ້ຳມັນ" : "Fuel"}
                            </p>
                          </div>
                          <p
                            className={`text-[12px] font-bold ${selected.fuelLevel < 30 ? "text-[#ef4444]" : selected.fuelLevel < 50 ? "text-[#f59e0b]" : "text-[#22c55e]"} ${font}`}
                          >
                            {selected.fuelLevel}%
                          </p>
                          <FuelBar pct={selected.fuelLevel} />
                        </div>
                      </div>

                      {/* Telemetry info grid */}
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          {
                            label: isLo ? "ແຮ່ທາດ" : "Mineral",
                            value: selected.mineral,
                            color:
                              MINERAL_COLORS[selected.mineral] || "#374151",
                          },
                          {
                            label: isLo ? "ນ້ຳໜັກ" : "Weight",
                            value: `${selected.weight.toFixed(1)} t`,
                            color: "#374151",
                          },
                          {
                            label: "Permit",
                            value: selected.permit,
                            color: "#4f46e5",
                          },
                          {
                            label: "GPS",
                            value: `${selected.lat.toFixed(3)},${selected.lng.toFixed(3)}`,
                            color: "#374151",
                          },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-2.5"
                          >
                            <p
                              className={`text-[9px] text-[#94a3b8] uppercase tracking-wide mb-1 ${font}`}
                            >
                              {item.label}
                            </p>
                            <p
                              className={`text-[11px] font-bold truncate ${font}`}
                              style={{ color: item.color }}
                            >
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Focus button */}
                      <button
                        onClick={() =>
                          setFlyTarget({ lat: selected.lat, lng: selected.lng })
                        }
                        className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold transition-colors ${font}`}
                      >
                        <MapPinIcon className="w-3.5 h-3.5" />
                        {isLo ? "ສຸມໃສ່ຢູ່ແຜນທີ່" : "Focus on Map"}
                      </button>
                    </>
                  )}

                  {detailTab === "route" && (
                    <>
                      <div className="flex items-center justify-between">
                        <p
                          className={`text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] ${font}`}
                        >
                          {isLo ? "ປະຫວັດ GPS" : "Route History"} (
                          {selected.routeHistory.length} {isLo ? "ຈຸດ" : "pts"})
                        </p>
                        {/* Route compliance badge */}
                        <div
                          className={`flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${font} ${
                            selected.outOfRoute
                              ? "bg-orange-100 dark:bg-orange-900/30 text-orange-600"
                              : "bg-green-100 dark:bg-green-900/30 text-green-700"
                          }`}
                        >
                          {selected.outOfRoute ? (
                            <>
                              <RouteIcon className="w-3 h-3" />
                              {isLo ? "ນອກເສັ້ນ" : "Off-Route"}
                            </>
                          ) : (
                            <>
                              <CheckCircleIcon className="w-3 h-3" />
                              {isLo ? "ຢູ່ໃນເສັ້ນ" : "On-Route"}
                            </>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                        {selected.routeHistory
                          .slice(-10)
                          .reverse()
                          .map((pt, i) => (
                            <div
                              key={i}
                              className="flex items-center gap-2 py-1 border-b border-[#f1f5f9] dark:border-[#1e2235]"
                            >
                              <div
                                className={`w-2 h-2 rounded-full shrink-0 ${i === 0 ? "bg-[#4f46e5]" : "bg-[#e2e8f0] dark:bg-[#2d3348]"}`}
                              />
                              <span
                                className={`font-mono text-[10px] text-[#64748b] dark:text-[#94a3b8] flex-1 ${font}`}
                              >
                                {pt[0].toFixed(4)}, {pt[1].toFixed(4)}
                              </span>
                              {i === 0 && (
                                <span
                                  className={`text-[9px] text-[#4f46e5] font-bold ${font}`}
                                >
                                  NOW
                                </span>
                              )}
                            </div>
                          ))}
                      </div>

                      {/* Route Replay */}
                      <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-3">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <PlayCircleIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                            <p
                              className={`text-[11px] font-semibold text-[#374151] dark:text-white ${font}`}
                            >
                              {isLo ? "ຍ້ອນດູເສັ້ນທາງ" : "Route Replay"}
                            </p>
                          </div>
                          <button
                            onClick={() => setShowReplay((p) => !p)}
                            className="text-[#94a3b8] hover:text-[#4f46e5]"
                          >
                            {showReplay ? (
                              <ChevronUpIcon className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDownIcon className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {showReplay && (
                          <div className="space-y-2">
                            <div>
                              <p
                                className={`text-[9px] text-[#94a3b8] mb-1 ${font}`}
                              >
                                {isLo ? "ວັນທີ" : "Date"}
                              </p>
                              <input
                                type="date"
                                defaultValue={
                                  new Date().toISOString().split("T")[0]
                                }
                                className={`w-full px-2 py-1.5 text-[11px] rounded-lg border border-[#e2e8f0] dark:border-[#1e2235] bg-white dark:bg-[#16192a] text-[#374151] dark:text-white focus:outline-none focus:border-[#4f46e5]/50 ${font}`}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <div>
                                <p
                                  className={`text-[9px] text-[#94a3b8] mb-1 ${font}`}
                                >
                                  {isLo ? "ເວລາເລີ່ມ" : "Start"}
                                </p>
                                <input
                                  type="time"
                                  defaultValue="06:00"
                                  className={`w-full px-2 py-1.5 text-[11px] rounded-lg border border-[#e2e8f0] dark:border-[#1e2235] bg-white dark:bg-[#16192a] text-[#374151] dark:text-white focus:outline-none focus:border-[#4f46e5]/50 ${font}`}
                                />
                              </div>
                              <div>
                                <p
                                  className={`text-[9px] text-[#94a3b8] mb-1 ${font}`}
                                >
                                  {isLo ? "ເວລາສຸດ" : "End"}
                                </p>
                                <input
                                  type="time"
                                  defaultValue="18:00"
                                  className={`w-full px-2 py-1.5 text-[11px] rounded-lg border border-[#e2e8f0] dark:border-[#1e2235] bg-white dark:bg-[#16192a] text-[#374151] dark:text-white focus:outline-none focus:border-[#4f46e5]/50 ${font}`}
                                />
                              </div>
                            </div>
                            <button
                              className={`w-full py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${font}`}
                            >
                              <PlayCircleIcon className="w-3.5 h-3.5" />
                              {isLo ? "ຫຼີ້ນຍ້ອນຫຼັງ" : "Play Replay"}
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {detailTab === "geofence" && (
                    <>
                      <p
                        className={`text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] ${font}`}
                      >
                        {isLo ? "ປະຫວັດ Geofence" : "Geofence Events"} (
                        {selected.geofenceEvents.length})
                      </p>
                      {selected.geofenceEvents.length === 0 ? (
                        <div className="text-center py-8">
                          <ShieldAlertIcon className="w-8 h-8 text-[#e2e8f0] dark:text-[#1e2235] mx-auto mb-2" />
                          <p className={`text-[11px] text-[#94a3b8] ${font}`}>
                            {isLo ? "ຍັງບໍ່ມີເຫດການ" : "No geofence events"}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {selected.geofenceEvents.map((ev, i) => (
                            <div
                              key={i}
                              className="flex items-start gap-2.5 py-2 border-b border-[#f1f5f9] dark:border-[#1e2235]"
                            >
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                  ev.action === "enter"
                                    ? "bg-[#dcfce7]"
                                    : "bg-[#fee2e2]"
                                }`}
                              >
                                {ev.action === "enter" ? (
                                  <CheckCircleIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                                ) : (
                                  <XIcon className="w-3.5 h-3.5 text-[#dc2626]" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-[11px] font-semibold text-[#374151] dark:text-white ${font}`}
                                >
                                  {ev.action === "enter"
                                    ? isLo
                                      ? "ເຂົ້າ"
                                      : "Enter"
                                    : isLo
                                      ? "ອອກ"
                                      : "Exit"}
                                  : {ev.zone}
                                </p>
                                <p
                                  className={`text-[10px] text-[#94a3b8] ${font}`}
                                >
                                  <ClockIcon className="w-2.5 h-2.5 inline mr-0.5" />
                                  {fmtDateTime(ev.time)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* All geofences */}
                      <div className="border-t border-[#f1f5f9] dark:border-[#1e2235] pt-3">
                        <p
                          className={`text-[10px] uppercase tracking-wider text-[#94a3b8] font-bold mb-2 ${font}`}
                        >
                          {isLo ? "ເຂດ Geofence ທັງໝົດ" : "All Geofence Zones"}
                        </p>
                        {GEOFENCES.map((gf) => (
                          <div
                            key={gf.id}
                            className="flex items-center gap-2 mb-1.5"
                          >
                            <div
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ background: gf.color }}
                            />
                            <p
                              className={`text-[11px] text-[#374151] dark:text-white ${font}`}
                            >
                              {isLo ? gf.nameLo : gf.nameEn}
                            </p>
                            <p
                              className={`ml-auto text-[10px] text-[#94a3b8] ${font}`}
                            >
                              r={gf.radius / 1000}km
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
}
