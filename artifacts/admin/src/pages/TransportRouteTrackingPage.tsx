import { Fragment, useEffect, useMemo, useState } from "react";
import {
  RouteIcon,
  TruckIcon,
  MapPinIcon,
  FlagIcon,
  ClockIcon,
  AlertTriangleIcon,
  CircleCheckBigIcon,
  GaugeIcon,
  SearchIcon,
  ListIcon,
  MapIcon,
} from "lucide-react";
import { MapContainer, TileLayer, Polyline, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

/**
 * ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ — live transport-route tracker (Field Monitoring).
 * Shows every active haul route (mine → checkpoint → destination) with the
 * trucks currently travelling on it, their position along the route, speed
 * and ETA. Demo data is deterministic; positions advance on a timer so the
 * board feels live, mirroring the CCTV / drone hubs' presentation style.
 */

interface RouteTruck {
  plate: string;
  driver: string;
  mineral: string;
  tons: number;
  /** 0..1 fraction of the route completed */
  progress: number;
  speed: number; // km/h
  status: "moving" | "at_checkpoint" | "delayed";
}

interface HaulRoute {
  id: string;
  nameLo: string;
  nameEn: string;
  fromLo: string;
  fromEn: string;
  toLo: string;
  toEn: string;
  viaLo: string;
  viaEn: string;
  distanceKm: number;
  status: "normal" | "congested" | "closed";
  /** [lat, lng] waypoints from the mine to the destination (map view). */
  path: [number, number][];
  trucks: RouteTruck[];
}

const ROUTES: HaulRoute[] = [
  {
    id: "RT-01",
    nameLo: "ເສັ້ນທາງ ເຊໂປນ – ດ່ານ ແດນສະຫວັນ",
    nameEn: "Sepon – Dansavanh Border Route",
    fromLo: "ບໍ່ເຊໂປນ (ສາວັນນະເຂດ)",
    fromEn: "Sepon Mine (Savannakhet)",
    toLo: "ດ່ານ ແດນສະຫວັນ",
    toEn: "Dansavanh Checkpoint",
    viaLo: "ຜ່ານ ດ່ານຊັ່ງ WIM ເຊໂປນ",
    viaEn: "via Sepon WIM station",
    distanceKm: 128,
    status: "normal",
    path: [
      [16.918, 106.203],
      [16.86, 106.31],
      [16.78, 106.42],
      [16.7, 106.52],
      [16.632, 106.615],
    ],
    trucks: [
      { plate: "ກຂ 4821", driver: "ສົມພອນ", mineral: "ທອງແດງ", tons: 28, progress: 0.62, speed: 54, status: "moving" },
      { plate: "ກຂ 5117", driver: "ບຸນມີ", mineral: "ທອງແດງ", tons: 30, progress: 0.35, speed: 48, status: "moving" },
      { plate: "ກຂ 3390", driver: "ຄຳຫລ້າ", mineral: "ທອງແດງ", tons: 27, progress: 0.87, speed: 0, status: "at_checkpoint" },
    ],
  },
  {
    id: "RT-02",
    nameLo: "ເສັ້ນທາງ ໂປຕັດ – ທ່າເຮືອ ວຽງຈັນ",
    nameEn: "Potash – Vientiane Port Route",
    fromLo: "ບໍ່ໂປຕັດ (ຄຳມ່ວນ)",
    fromEn: "Potash Mine (Khammouane)",
    toLo: "ທ່າເຮືອແຫ້ງ ວຽງຈັນ",
    toEn: "Vientiane Dry Port",
    viaLo: "ຜ່ານ ດ່ານກວດ ຫີນບູນ",
    viaEn: "via Hinboun checkpoint",
    distanceKm: 342,
    status: "congested",
    path: [
      [17.407, 104.83],
      [17.62, 104.55],
      [17.97, 104.2],
      [18.2, 103.6],
      [18.1, 103.1],
      [17.972, 102.63],
    ],
    trucks: [
      { plate: "ຄມ 1204", driver: "ວິໄລ", mineral: "ເກືອໂປຕາສ", tons: 32, progress: 0.18, speed: 42, status: "moving" },
      { plate: "ຄມ 1388", driver: "ພູວົງ", mineral: "ເກືອໂປຕາສ", tons: 31, progress: 0.44, speed: 12, status: "delayed" },
      { plate: "ຄມ 0977", driver: "ແສງດາວ", mineral: "ເກືອໂປຕາສ", tons: 33, progress: 0.71, speed: 45, status: "moving" },
      { plate: "ຄມ 1560", driver: "ອຳໄພ", mineral: "ເກືອໂປຕາສ", tons: 30, progress: 0.05, speed: 38, status: "moving" },
    ],
  },
  {
    id: "RT-03",
    nameLo: "ເສັ້ນທາງ ບໍ່ຄຳ – ດ່ານ ບໍ່ເຕັນ",
    nameEn: "Gold Mine – Boten Border Route",
    fromLo: "ບໍ່ຄຳ (ຫຼວງນ້ຳທາ)",
    fromEn: "Gold Mine (Luang Namtha)",
    toLo: "ດ່ານ ບໍ່ເຕັນ",
    toEn: "Boten Checkpoint",
    viaLo: "ຜ່ານ ດ່ານຊັ່ງ ນາເຕີຍ",
    viaEn: "via Natoey WIM station",
    distanceKm: 86,
    status: "normal",
    path: [
      [20.95, 101.4],
      [21.05, 101.5],
      [21.185, 101.67],
    ],
    trucks: [
      { plate: "ຫນ 2211", driver: "ຈັນສະໄໝ", mineral: "ຄຳ", tons: 18, progress: 0.52, speed: 51, status: "moving" },
    ],
  },
  {
    id: "RT-04",
    nameLo: "ເສັ້ນທາງ ຖ່ານຫີນ – ໂຮງໄຟຟ້າ ຫົງສາ",
    nameEn: "Coal – Hongsa Power Plant Route",
    fromLo: "ບໍ່ຖ່ານຫີນ (ໄຊຍະບູລີ)",
    fromEn: "Coal Mine (Xayaboury)",
    toLo: "ໂຮງໄຟຟ້າ ຫົງສາ",
    toEn: "Hongsa Power Plant",
    viaLo: "ຜ່ານ ດ່ານຊັ່ງ ຫົງສາ",
    viaEn: "via Hongsa WIM station",
    distanceKm: 41,
    status: "closed",
    path: [
      [19.3, 101.7],
      [19.5, 101.55],
      [19.72, 101.38],
    ],
    trucks: [],
  },
];

const ROUTE_STATUS = {
  normal: { lo: "ປົກກະຕິ", en: "Normal", clr: "#059669", bg: "#ecfdf5" },
  congested: { lo: "ຄັບຄັ່ງ", en: "Congested", clr: "#d97706", bg: "#fffbeb" },
  closed: { lo: "ປິດຊົ່ວຄາວ", en: "Closed", clr: "#dc2626", bg: "#fef2f2" },
} as const;

const TRUCK_STATUS = {
  moving: { lo: "ກຳລັງແລ່ນ", en: "Moving", clr: "#4f46e5" },
  at_checkpoint: { lo: "ຢູ່ດ່ານກວດ", en: "At checkpoint", clr: "#0891b2" },
  delayed: { lo: "ຊັກຊ້າ", en: "Delayed", clr: "#dc2626" },
} as const;

function etaMin(r: HaulRoute, t: RouteTruck): number {
  if (t.speed <= 0) return 0;
  return Math.round(((1 - t.progress) * r.distanceKm) / t.speed * 60);
}

/** Interpolate a [lat,lng] position `frac` (0..1) of the way along a path. */
function pointAlongPath(
  path: [number, number][],
  frac: number,
): [number, number] {
  if (path.length === 0) return [18, 103.5];
  if (path.length === 1 || frac <= 0) return path[0];
  if (frac >= 1) return path[path.length - 1];
  // Segment lengths in simple euclidean degrees — plenty for a demo tracker.
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const d = Math.hypot(
      path[i + 1][0] - path[i][0],
      path[i + 1][1] - path[i][1],
    );
    segLens.push(d);
    total += d;
  }
  let target = frac * total;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i]) {
      const k = segLens[i] === 0 ? 0 : target / segLens[i];
      return [
        path[i][0] + (path[i + 1][0] - path[i][0]) * k,
        path[i][1] + (path[i + 1][1] - path[i][1]) * k,
      ];
    }
    target -= segLens[i];
  }
  return path[path.length - 1];
}

/** Round truck marker colored by the truck's status. */
function truckDivIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 6px rgba(15,23,42,.4);display:flex;align-items:center;justify-content:center">
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function endpointDivIcon(kind: "start" | "end"): L.DivIcon {
  const color = kind === "start" ? "#059669" : "#dc2626";
  return L.divIcon({
    className: "",
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.45)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

export function TransportRouteTrackingPage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [search, setSearch] = useState("");
  const [tick, setTick] = useState(0);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Gentle live drift so progress bars creep forward like a real tracker.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 4000);
    return () => clearInterval(id);
  }, []);

  const routes = useMemo(() => {
    const drift = tick * 0.004;
    return ROUTES.map((r) => ({
      ...r,
      trucks: r.trucks.map((t) => ({
        ...t,
        progress:
          t.status === "moving" ? Math.min(0.98, t.progress + drift) : t.progress,
      })),
    })).filter((r) => {
      if (!search) return true;
      const q = normalizeSearchText(search);
      return (
        r.nameLo.includes(search) ||
        normalizeSearchText(r.nameEn).includes(q) ||
        r.trucks.some((t) => t.plate.includes(search))
      );
    });
  }, [tick, search]);

  const allTrucks = ROUTES.flatMap((r) => r.trucks);
  const stats = [
    {
      lo: "ເສັ້ນທາງທັງໝົດ",
      en: "Total routes",
      val: ROUTES.length,
      Icon: RouteIcon,
      clr: "#4f46e5",
      bg: "#eef2ff",
    },
    {
      lo: "ລົດກຳລັງຂົນສົ່ງ",
      en: "Trucks in transit",
      val: allTrucks.filter((t) => t.status !== "at_checkpoint").length,
      Icon: TruckIcon,
      clr: "#0891b2",
      bg: "#ecfeff",
    },
    {
      lo: "ຢູ່ດ່ານກວດ",
      en: "At checkpoints",
      val: allTrucks.filter((t) => t.status === "at_checkpoint").length,
      Icon: CircleCheckBigIcon,
      clr: "#059669",
      bg: "#ecfdf5",
    },
    {
      lo: "ຊັກຊ້າ / ແຈ້ງເຕືອນ",
      en: "Delayed / alerts",
      val: allTrucks.filter((t) => t.status === "delayed").length,
      Icon: AlertTriangleIcon,
      clr: "#dc2626",
      bg: "#fef2f2",
    },
  ];

  return (
    <div className="pt-[82px] pb-6 px-4 sm:px-6 min-h-screen bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#059669] to-[#4f46e5] flex items-center justify-center shrink-0">
            <RouteIcon className="size-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0f172a] dark:text-white">
              {lo ? "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ" : "Transport Route Tracking"}
            </h1>
            <p className="text-xs text-[#94a3b8]">
              {lo
                ? "ຕິດຕາມວ່າເສັ້ນທາງໃດມີລົດຂົນສົ່ງກຳລັງເດີນທາງ · ຕຳແໜ່ງ · ຄວາມໄວ · ETA"
                : "Which routes have trucks in transit · position · speed · ETA"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <SearchIcon className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lo ? "ຄົ້ນຫາເສັ້ນທາງ / ທະບຽນລົດ..." : "Search route / plate..."}
              className="pl-7 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#374151] dark:text-[#cbd5e1] placeholder-[#94a3b8] focus:outline-none focus:border-[#4f46e5]/50 w-56"
            />
          </div>
          {/* list / map toggle */}
          <div className="flex bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-0.5">
            {(
              [
                { mode: "list" as const, Icon: ListIcon, lo: "ລາຍການ", en: "List" },
                { mode: "map" as const, Icon: MapIcon, lo: "ແຜນທີ່", en: "Map" },
              ] as const
            ).map((b) => (
              <button
                key={b.mode}
                onClick={() => setViewMode(b.mode)}
                data-testid={`route-view-${b.mode}`}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  viewMode === b.mode
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#94a3b8] hover:text-[#64748b]"
                }`}
              >
                <b.Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lo ? b.lo : b.en}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {stats.map((s, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 flex items-center gap-3"
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: s.bg, color: s.clr }}
            >
              <s.Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold leading-none" style={{ color: s.clr }}>
                {s.val}
              </p>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1 truncate">
                {lo ? s.lo : s.en}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Map view — every route drawn as a polyline; trucks tracked ON the
          line at their live progress position. */}
      {viewMode === "map" && (
        <div className="rounded-2xl overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <MapContainer
            center={[18.6, 103.6]}
            zoom={7}
            style={{ height: "calc(100vh - 320px)", minHeight: 480, width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {routes.map((r) => {
              const rs = ROUTE_STATUS[r.status];
              return (
                <Fragment key={r.id}>
                  {/* casing + colored route line */}
                  <Polyline
                    positions={r.path}
                    pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.9 }}
                  />
                  <Polyline
                    positions={r.path}
                    pathOptions={{
                      color: rs.clr,
                      weight: 4,
                      opacity: 0.95,
                      dashArray: r.status === "closed" ? "6 8" : undefined,
                    }}
                  />
                  {/* endpoints */}
                  <Marker position={r.path[0]} icon={endpointDivIcon("start")}>
                    <Popup>{lo ? r.fromLo : r.fromEn}</Popup>
                  </Marker>
                  <Marker
                    position={r.path[r.path.length - 1]}
                    icon={endpointDivIcon("end")}
                  >
                    <Popup>{lo ? r.toLo : r.toEn}</Popup>
                  </Marker>
                  {/* trucks on the line */}
                  {r.trucks.map((t) => {
                    const ts = TRUCK_STATUS[t.status];
                    const pos = pointAlongPath(r.path, t.progress);
                    return (
                      <Marker key={t.plate} position={pos} icon={truckDivIcon(ts.clr)}>
                        <Popup>
                          <div style={{ fontSize: 12, lineHeight: 1.5 }}>
                            <b>{t.plate}</b> — {t.driver}
                            <br />
                            {lo ? r.nameLo : r.nameEn}
                            <br />
                            {t.mineral} {t.tons}t · {t.speed} km/h ·{" "}
                            {Math.round(t.progress * 100)}%
                            <br />
                            {lo ? ts.lo : ts.en}
                            {t.speed > 0 &&
                              ` · ETA ${etaMin(r, t)} ${lo ? "ນທ" : "min"}`}
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
                </Fragment>
              );
            })}
          </MapContainer>
        </div>
      )}

      {/* Route boards */}
      {viewMode === "list" && (
      <div className="flex flex-col gap-4">
        {routes.map((r) => {
          const rs = ROUTE_STATUS[r.status];
          return (
            <div
              key={r.id}
              className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
              data-testid={`route-card-${r.id}`}
            >
              {/* Route header */}
              <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-[#f1f5f9] dark:border-[#232640]">
                <span className="text-[11px] font-bold text-[#94a3b8]">{r.id}</span>
                <h2 className="font-bold text-sm text-[#0f172a] dark:text-white flex-1 min-w-[220px]">
                  {lo ? r.nameLo : r.nameEn}
                </h2>
                <span className="flex items-center gap-1.5 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  <GaugeIcon className="w-3.5 h-3.5" />
                  {r.distanceKm} km
                </span>
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold"
                  style={{ background: rs.bg, color: rs.clr }}
                >
                  {lo ? rs.lo : rs.en}
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc]">
                  {r.trucks.length} {lo ? "ຄັນ" : "trucks"}
                </span>
              </div>

              {/* Endpoints strip */}
              <div className="flex items-center gap-2 px-4 pt-3 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                <MapPinIcon className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span className="truncate">{lo ? r.fromLo : r.fromEn}</span>
                <span className="flex-1 border-t border-dashed border-[#cbd5e1] dark:border-[#2d3348] mx-1 relative top-px" />
                <span className="hidden sm:inline text-[#94a3b8] italic truncate">
                  {lo ? r.viaLo : r.viaEn}
                </span>
                <span className="flex-1 border-t border-dashed border-[#cbd5e1] dark:border-[#2d3348] mx-1 relative top-px" />
                <FlagIcon className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                <span className="truncate">{lo ? r.toLo : r.toEn}</span>
              </div>

              {/* Trucks on route */}
              <div className="p-4 flex flex-col gap-3">
                {r.trucks.length === 0 && (
                  <p className="text-xs text-[#94a3b8] text-center py-2">
                    {lo
                      ? "ບໍ່ມີລົດຂົນສົ່ງໃນເສັ້ນທາງນີ້ຕອນນີ້"
                      : "No trucks on this route right now"}
                  </p>
                )}
                {r.trucks.map((t) => {
                  const ts = TRUCK_STATUS[t.status];
                  const eta = etaMin(r, t);
                  return (
                    <div key={t.plate} className="flex items-center gap-3">
                      {/* plate + driver */}
                      <div className="w-32 shrink-0">
                        <p className="text-xs font-bold text-[#0f172a] dark:text-white">
                          {t.plate}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] truncate">
                          {t.driver} · {t.mineral} {t.tons}t
                        </p>
                      </div>
                      {/* progress track with a truck marker */}
                      <div className="flex-1 relative h-6">
                        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-[#f1f5f9] dark:bg-[#232640]" />
                        <div
                          className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full transition-all duration-1000"
                          style={{
                            width: `${Math.round(t.progress * 100)}%`,
                            background: ts.clr,
                            opacity: 0.35,
                          }}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-1000"
                          style={{ left: `${Math.round(t.progress * 100)}%` }}
                        >
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow"
                            style={{ background: ts.clr }}
                          >
                            <TruckIcon className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>
                      {/* status / speed / eta */}
                      <div className="w-40 shrink-0 flex items-center justify-end gap-2">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                          style={{ background: `${ts.clr}1a`, color: ts.clr }}
                        >
                          {lo ? ts.lo : ts.en}
                        </span>
                        <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] tabular-nums w-14 text-right">
                          {t.speed} km/h
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] text-[#64748b] dark:text-[#94a3b8] tabular-nums w-16">
                          <ClockIcon className="w-3 h-3" />
                          {t.status === "at_checkpoint"
                            ? lo
                              ? "ກວດກາ"
                              : "checking"
                            : `${eta} ${lo ? "ນທ" : "min"}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}

export default TransportRouteTrackingPage;
