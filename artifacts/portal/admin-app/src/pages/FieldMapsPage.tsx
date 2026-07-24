import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MapContainer,
  TileLayer,
  Polygon,
  CircleMarker,
  Circle,
  LayerGroup,
  Popup,
  useMap,
  Rectangle,
  Polyline,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapIcon,
  LayersIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
  LocateIcon,
  NavigationIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadIcon,
  Maximize2Icon,
  Minimize2Icon,
  PickaxeIcon,
  FlaskConicalIcon,
  HardHatIcon,
  FactoryIcon,
  BuildingIcon,
  ShieldIcon,
  TruckIcon,
  FlagIcon,
  GemIcon,
  CheckIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { fetchAllPages } from "@admin/lib/companyCompliance";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

const font = "";
const LAOS_CENTER: [number, number] = [17.9757, 102.6331];
const LAOS_ZOOM = 7;

/* ══ Tile URLs ══ */
const TILE_URLS = {
  street: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  satellite:
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
};

/* ══ Stage ══ */
const STAGE_CONFIG = {
  exploration: {
    lo: "ສຳຫຼວດ",
    en: "Exploration",
    color: "#d97706",
    icon: FlaskConicalIcon,
  },
  mining: { lo: "ຂຸດຄົ້ນ", en: "Mining", color: "#f97316", icon: PickaxeIcon },
  construction: {
    lo: "ກໍ່ສ້າງ",
    en: "Construction",
    color: "#3b82f6",
    icon: HardHatIcon,
  },
  processing: {
    lo: "ປຸງແຕ່ງ",
    en: "Processing",
    color: "#8b5cf6",
    icon: FactoryIcon,
  },
  assessment: {
    lo: "ວິພາກ",
    en: "Assessment",
    color: "#14b8a6",
    icon: BuildingIcon,
  },
  closed: {
    lo: "ປິດ/ຟື້ນຟູ",
    en: "Closed/Rehab",
    color: "#6b7280",
    icon: XIcon,
  },
} as const;
type StageKey = keyof typeof STAGE_CONFIG;

const STATUS_COLOR: Record<string, string> = {
  active: "#10b981",
  paused: "#f59e0b",
  expired: "#ef4444",
};

/* ══ Mineral colours ══ */
const MINERAL_COLORS: Record<string, string> = {
  gold: "#f59e0b",
  copper: "#ef4444",
  iron: "#6b7280",
  coal: "#1f2937",
  tin: "#8b5cf6",
  potash: "#10b981",
  gypsum: "#06b6d4",
  limestone: "#d97706",
};
const MINERAL_LO: Record<string, string> = {
  gold: "ທອງຄຳ",
  copper: "ທອງແດງ",
  iron: "ແຮ່ເຫຼັກ",
  coal: "ຖ່ານຫີນ",
  tin: "ດີບຸກ",
  potash: "ໂປຕັດ",
  gypsum: "ຢິບຊຽມ",
  limestone: "ຫີນປູນ",
};
const MINERAL_EN: Record<string, string> = {
  gold: "Gold",
  copper: "Copper",
  iron: "Iron",
  coal: "Coal",
  tin: "Tin",
  potash: "Potash",
  gypsum: "Gypsum",
  limestone: "Limestone",
};

/* ══ CONCESSION PROJECTS ══ */
interface Project {
  id: string;
  name: string;
  company: string;
  area: number;
  mineral: string;
  mineralKey: string;
  province: string;
  stage: StageKey;
  status: "active" | "paused" | "expired";
  center: [number, number];
  polygon?: [number, number][];
  droneZone?: [[number, number], [number, number]];
  checkpoints: { id: string; lat: number; lng: number; label: string }[];
  royaltyOwed: number;
}

/* ══ Map Lao mineral names → English mineralKey ══ */
function mapMineralKey(mineralName: string): string {
  const m = (mineralName || "").trim();
  if (!m) return "gold";
  if (m.includes("ທອງຄຳ") || /gold/i.test(m)) return "gold";
  if (m.includes("ທອງແດງ") || /copper/i.test(m)) return "copper";
  if (m.includes("ເຫຼັກ") || /iron/i.test(m)) return "iron";
  if (m.includes("ຖ່ານ") || /coal/i.test(m)) return "coal";
  if (m.includes("ດີບຸກ") || /tin/i.test(m)) return "tin";
  if (m.includes("ໂປຕັດ") || /potash/i.test(m)) return "potash";
  if (m.includes("ຢິບ") || /gypsum/i.test(m)) return "gypsum";
  if (m.includes("ຫີນປູນ") || /limestone/i.test(m)) return "limestone";
  return "gold";
}

/* ══ Map Lao stage / activity → FieldMaps StageKey ══ */
function mapStageKey(activity: string): StageKey {
  const a = (activity || "").replace(/\s+/g, "");
  if (a.includes("ຂຸດຄົ້ນ") || /mining/i.test(a)) return "mining";
  if (a.includes("ກໍ່ສ້າງ") || /construction/i.test(a)) return "construction";
  if (a.includes("ປຸງແຕ່ງ") || /processing/i.test(a)) return "processing";
  if (a.includes("ວິພາກ") || /assessment/i.test(a)) return "assessment";
  if (a.includes("ປິດ") || a.includes("ຟື້ນຟູ") || /closed|rehab/i.test(a)) return "closed";
  return "exploration";
}

/* ══ Compute centroid of a polygon ring ══ */
function computeCentroid(ring: [number, number][]): [number, number] {
  if (!ring.length) return LAOS_CENTER;
  const sum = ring.reduce(
    (acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng],
    [0, 0],
  );
  return [sum[0] / ring.length, sum[1] / ring.length];
}

/* ══ Convert hectares → circle radius in meters (πr² = area) ══ */
function haToCircleRadiusMeters(ha: number): number {
  if (!Number.isFinite(ha) || ha <= 0) return 0;
  return Math.sqrt((ha * 10000) / Math.PI);
}

/* PROJECTS data is fetched from /api/concession-projects + /api/concessions/:id/polygon
   inside the FieldMapsPage component. See useFieldMapsProjects hook below. */

interface ApiConcessionProject {
  id: number;
  tin?: string;
  companyName?: string;
  businessType?: string;
  activity?: string;
  mineralType?: string;
  concessionArea?: string | number | null;
  province?: string;
  district?: string;
  village?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
  signDate?: string;
  endDate?: string;
  // Boundary stored directly on the project row (canonical source — written
  // by the project editor, shown on the overview tab). GeoJSON [lng, lat].
  polygon?: { type: "Polygon"; coordinates: [number, number][][] } | null;
}

interface ApiPolygonResponse {
  id: string | number;
  polygon: { type: "Polygon"; coordinates: [number, number][][] } | null;
}

/**
 * Fetch all concession projects + their polygons, mapped to FieldMaps Project shape.
 * Polygons are stored as GeoJSON [lng, lat]; we convert to Leaflet [lat, lng].
 */
function useFieldMapsProjects() {
  return useQuery<Project[]>({
    queryKey: ["/api/concession-projects", "field-maps"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      // Resolve the logged-in company so the map shows ONLY this company's
      // concession areas — robust regardless of the backend MTS_SCOPE_BY_COMPANY
      // flag (test mode returns every company's projects).
      let scopeCompanyId: number | null = null;
      let scopeCompanyName = "";
      let scopeTin: string | null = null;
      try {
        const pr = await fetch("/api/auth/profile", { credentials: "include" });
        const pj = await pr.json();
        const u = pj?.user ?? pj?.data ?? pj ?? {};
        scopeCompanyId = u.companyId ?? u.company_id ?? null;
        scopeCompanyName = u.companyName ?? u.company_name ?? "";
        scopeTin = u.tin ?? null;
        if (scopeCompanyId != null && (!scopeTin || !scopeCompanyName)) {
          const cr = await fetch(`/api/companies/${scopeCompanyId}`, {
            credentials: "include",
          });
          const cj = await cr.json();
          const c = cj?.data ?? cj ?? {};
          scopeTin = scopeTin || c.tin || null;
          scopeCompanyName =
            scopeCompanyName ||
            c.nameLao ||
            c.name_lao ||
            c.companyName ||
            c.nameEnglish ||
            "";
        }
      } catch {
        /* ignore — fall back to unscoped */
      }

      let apiList: ApiConcessionProject[];
      try {
        // API caps pageSize at 100 — page through everything before scoping.
        apiList = await fetchAllPages<ApiConcessionProject>(
          "/api/concession-projects",
        );
      } catch {
        return [];
      }
      // Company scope: keep only the logged-in company's projects.
      const hasScope =
        scopeCompanyId != null || !!scopeTin || !!scopeCompanyName;
      if (hasScope) {
        apiList = apiList.filter((p: any) => {
          if (
            scopeCompanyId != null &&
            Number(p.companyId ?? p.company_id) === Number(scopeCompanyId)
          )
            return true;
          if (scopeTin && p.tin === scopeTin) return true;
          if (
            scopeCompanyName &&
            (p.companyName === scopeCompanyName || p.nameLao === scopeCompanyName)
          )
            return true;
          return false;
        });
      }

      // GeoJSON ring → Leaflet ring: drop the closing vertex (first === last)
      // and convert each [lng, lat] pair to [lat, lng].
      const toLeafletRing = (
        geo: { coordinates?: [number, number][][] } | null | undefined,
      ): [number, number][] | null => {
        const ring = geo?.coordinates?.[0];
        if (!Array.isArray(ring) || ring.length < 3) return null;
        return ring
          .slice(0, -1)
          .map(([lng, lat]) => [lat, lng] as [number, number]);
      };

      // Resolve each project's boundary. The canonical source is the `polygon`
      // column on the project row (written by the project editor + shown on
      // the overview tab) — it ships in the list payload, so no extra
      // request. Legacy boundaries drawn via the old map flow live in
      // system_config (`/api/concessions/:id/polygon`); fall back to that
      // only when the row has no column polygon, so neither set of drawings
      // vanishes from the map.
      const polygons = await Promise.all(
        apiList.map(async (p) => {
          const fromColumn = toLeafletRing(p.polygon);
          if (fromColumn) return fromColumn;
          try {
            const r = await fetch(`/api/concessions/${p.id}/polygon`, {
              credentials: "include",
            });
            if (!r.ok) return null;
            const data: ApiPolygonResponse = await r.json();
            return toLeafletRing(data?.polygon);
          } catch {
            return null;
          }
        }),
      );

      const projects: Project[] = apiList.map((p, i) => {
        const polygon = polygons[i] ?? undefined;
        const lat = p.latitude != null ? Number(p.latitude) : NaN;
        const lng = p.longitude != null ? Number(p.longitude) : NaN;
        const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
        const center: [number, number] =
          polygon && polygon.length >= 3
            ? computeCentroid(polygon)
            : hasCoords
              ? [lat, lng]
              : LAOS_CENTER;
        const mineralKey = mapMineralKey(p.mineralType ?? "");
        return {
          id: String(p.id),
          name: p.companyName ?? `#${p.id}`,
          company: p.companyName ?? "",
          area: Number(p.concessionArea ?? 0) || 0,
          mineral: p.mineralType ?? MINERAL_LO[mineralKey] ?? "",
          mineralKey,
          province: p.province ?? "",
          stage: mapStageKey(p.activity ?? ""),
          status: "active",
          center,
          polygon,
          checkpoints: [],
          royaltyOwed: 0,
        };
      });

      // Only include projects we can place on the map (have polygon or coords)
      return projects.filter(
        (p) =>
          (p.polygon && p.polygon.length >= 3) ||
          !(p.center[0] === LAOS_CENTER[0] && p.center[1] === LAOS_CENTER[1]),
      );
    },
  });
}

/* ══ MINE SITES ══ */
interface MineSite {
  id: string;
  nameLo: string;
  nameEn: string;
  province: string;
  mineralKey: string;
  lat: number;
  lng: number;
  status: "active" | "paused";
}
const MINE_SITES: MineSite[] = [
  {
    id: "M001",
    nameLo: "ບໍ່ ພູຄຳ",
    nameEn: "Phu Kham Mine",
    province: "ວຽງຈັນ",
    mineralKey: "gold",
    lat: 18.3,
    lng: 102.45,
    status: "active",
  },
  {
    id: "M002",
    nameLo: "ບໍ່ ເຊໂປນ",
    nameEn: "Sepon Mine",
    province: "ສາວັນນະເຂດ",
    mineralKey: "copper",
    lat: 16.75,
    lng: 105.8,
    status: "active",
  },
  {
    id: "M003",
    nameLo: "ບໍ່ ຮົງສາ",
    nameEn: "Hongsa Mine",
    province: "ໄຊຍະບູລີ",
    mineralKey: "coal",
    lat: 19.6,
    lng: 101.1,
    status: "paused",
  },
  {
    id: "M004",
    nameLo: "ບໍ່ ຫີນດຳ",
    nameEn: "Hin Dam Mine",
    province: "ຄຳມ່ວນ",
    mineralKey: "tin",
    lat: 17.8,
    lng: 105.05,
    status: "active",
  },
  {
    id: "M005",
    nameLo: "ບໍ່ ພູຫີນເຫຼັກ",
    nameEn: "Phu Hin Lek Mine",
    province: "ຊຽງຂວາງ",
    mineralKey: "iron",
    lat: 19.35,
    lng: 103.4,
    status: "active",
  },
  {
    id: "M006",
    nameLo: "ບໍ່ ວັງວຽງ",
    nameEn: "Vang Vieng Quarry",
    province: "ວຽງຈັນ",
    mineralKey: "limestone",
    lat: 18.92,
    lng: 102.45,
    status: "active",
  },
  {
    id: "M007",
    nameLo: "ບໍ່ ຫີນບູນ",
    nameEn: "Hinboun Mine",
    province: "ຄຳມ່ວນ",
    mineralKey: "gypsum",
    lat: 17.6,
    lng: 104.5,
    status: "paused",
  },
];

/* ══ TRANSPORT ROUTES ══ */
interface Route {
  id: string;
  nameLo: string;
  nameEn: string;
  path: [number, number][];
  mineralKey: string;
  status: "active" | "paused";
}
const ROUTES: Route[] = [
  {
    id: "R001",
    nameLo: "ເສັ້ນທາງ ວຽງຈັນ-ສາວັນ",
    nameEn: "Vientiane-Savannakhet",
    mineralKey: "gold",
    status: "active",
    path: [
      [17.96, 102.6],
      [17.6, 104.0],
      [16.55, 104.75],
    ],
  },
  {
    id: "R002",
    nameLo: "ເສັ້ນທາງ ຫຼວງພະບາງ-ວຽງ",
    nameEn: "Luang Prabang-Vientiane",
    mineralKey: "iron",
    status: "active",
    path: [
      [19.88, 102.13],
      [19.0, 102.5],
      [17.96, 102.6],
    ],
  },
  {
    id: "R003",
    nameLo: "ເສັ້ນທາງ ຄຳມ່ວນ-ຊາຍແດນ",
    nameEn: "Khammouane-Border",
    mineralKey: "potash",
    status: "paused",
    path: [
      [17.45, 104.6],
      [16.9, 106.2],
    ],
  },
  {
    id: "R004",
    nameLo: "ເສັ້ນທາງ ໄຊຍະບູລີ-ຫຼວງ",
    nameEn: "Xayaboury-Luang Prabang",
    mineralKey: "coal",
    status: "active",
    path: [
      [19.2, 101.8],
      [19.5, 102.1],
      [19.88, 102.13],
    ],
  },
  {
    id: "R005",
    nameLo: "ເສັ້ນທາງ ສາລາວັນ-ຊາຍ",
    nameEn: "Salavan-Border",
    mineralKey: "gold",
    status: "active",
    path: [
      [15.71, 106.43],
      [15.4, 107.0],
    ],
  },
  {
    id: "R006",
    nameLo: "ເສັ້ນທາງ ຊຽງຂວາງ-ວຽງ",
    nameEn: "Xieng Khouang-Vientiane",
    mineralKey: "iron",
    status: "paused",
    path: [
      [19.35, 103.4],
      [18.5, 103.0],
      [17.96, 102.6],
    ],
  },
  {
    id: "R007",
    nameLo: "ເສັ້ນທາງ ຜົ້ງສາລີ-ຫຼວງ",
    nameEn: "Phongsali-Luang Namtha",
    mineralKey: "tin",
    status: "active",
    path: [
      [21.7, 102.1],
      [20.95, 101.4],
    ],
  },
];

/* ══ EXPORT GATES ══ */
interface Gate {
  id: string;
  nameLo: string;
  nameEn: string;
  province: string;
  country: string;
  lat: number;
  lng: number;
  status: "open" | "closed";
  volume: number;
}
const GATES: Gate[] = [
  {
    id: "G001",
    nameLo: "ດ່ານ ວັງເຕົ່າ",
    nameEn: "Vang Tao Gate",
    province: "ຈຳປາສັກ",
    country: "Thailand",
    lat: 15.1,
    lng: 105.5,
    status: "open",
    volume: 2850,
  },
  {
    id: "G002",
    nameLo: "ດ່ານ ເດ່ນຊ່ຽງ",
    nameEn: "Den Savanh Gate",
    province: "ສາວັນນະເຂດ",
    country: "Vietnam",
    lat: 16.65,
    lng: 106.6,
    status: "open",
    volume: 4120,
  },
  {
    id: "G003",
    nameLo: "ດ່ານ ນ້ຳເຫື້ອງ",
    nameEn: "Nam Heung Gate",
    province: "ວຽງຈັນ",
    country: "Thailand",
    lat: 18.22,
    lng: 101.25,
    status: "open",
    volume: 1650,
  },
  {
    id: "G004",
    nameLo: "ດ່ານ ໂພນທອງ",
    nameEn: "Phonthong Gate",
    province: "ຄຳມ່ວນ",
    country: "Vietnam",
    lat: 17.55,
    lng: 106.1,
    status: "closed",
    volume: 0,
  },
  {
    id: "G005",
    nameLo: "ດ່ານ ບໍ່ເຕັນ",
    nameEn: "Bo Ten Gate",
    province: "ຫຼວງນ້ຳທາ",
    country: "China",
    lat: 21.35,
    lng: 101.4,
    status: "open",
    volume: 3200,
  },
];

/* ══ LAYER GROUP DEFINITIONS ══ */
type LayerGroupId = "concessions" | "mines" | "routes" | "gates";
interface LayerGroupDef {
  id: LayerGroupId;
  lo: string;
  en: string;
  Icon: React.FC<{ className?: string }>;
  color: string;
  count: number;
}

/* ══ MAP HELPERS ══ */
function FlyToCenter({
  center,
  zoom,
}: {
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.0 });
  }, [center, zoom, map]);
  return null;
}
function ZoomCtrl({ onReset }: { onReset: () => void }) {
  const map = useMap();
  return (
    <div className="absolute bottom-6 right-4 z-[1000] flex flex-col gap-1.5">
      {[ZoomInIcon, ZoomOutIcon, LocateIcon].map((Icon, i) => (
        <button
          key={i}
          onClick={() =>
            i === 0 ? map.zoomIn() : i === 1 ? map.zoomOut() : onReset()
          }
          className="w-8 h-8 bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow flex items-center justify-center text-[#475569] hover:bg-[#eef2ff] hover:text-[#4f46e5] transition-colors"
        >
          <Icon className="w-3.5 h-3.5" />
        </button>
      ))}
    </div>
  );
}

/* ══ SIDEBAR LAYER GROUP ROW ══ */
function LayerGroupRow({
  group,
  checked,
  onToggle,
  active,
  onClick,
  lang,
}: {
  group: LayerGroupDef;
  checked: boolean;
  onToggle: () => void;
  active: boolean;
  onClick: () => void;
  lang: "lo" | "en";
}) {
  const { Icon, color } = group;
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer select-none transition-colors ${
        active
          ? "bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20"
          : "hover:bg-[#f8fafc] dark:hover:bg-[#1a1f2e]"
      }`}
      onClick={onClick}
    >
      {/* Checkbox */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
          checked
            ? "border-[#4f46e5] bg-[#4f46e5]"
            : "border-[#d1d5db] dark:border-[#4b5563]"
        }`}
      >
        {checked && <CheckIcon className="w-2.5 h-2.5 text-white stroke-[3]" />}
      </button>
      {/* Icon */}
      <div
        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
        style={{ background: color + "22" }}
      >
        <span style={{ color }}>
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      {/* Label */}
      <span
        className={`flex-1 text-[12px] font-semibold truncate ${font} ${
          active ? "text-[#4f46e5]" : "text-[#334155] dark:text-[#cbd5e1]"
        }`}
      >
        {lang === "lo" ? group.lo : group.en}
      </span>
      {/* Count badge */}
      <span
        className={`text-[11px] font-bold flex-shrink-0 px-1.5 py-0.5 rounded-md ${
          active
            ? "bg-[#4f46e5] text-white"
            : "bg-[#f1f5f9] dark:bg-[#1e2235] text-[#64748b] dark:text-[#94a3b8]"
        }`}
      >
        {formatNumber(group.count, { maxDecimals: 0 })}
      </span>
    </div>
  );
}

/* ══ MAIN PAGE ══ */
export function FieldMapsPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";

  /* State */
  const [searchQ, setSearchQ] = useState("");
  const [filterProv, setFilterProv] = useState("");
  const [filterMin, setFilterMin] = useState("");
  const [mapTile, setMapTile] = useState<"street" | "satellite">("street");
  const [fullscreen, setFullscreen] = useState(false);
  const [mapCenter, setMapCenter] = useState<[number, number]>(LAOS_CENTER);
  const [mapZoom, setMapZoom] = useState(LAOS_ZOOM);

  /* Layer visibility */
  const [layerVis, setLayerVis] = useState<Record<LayerGroupId, boolean>>({
    concessions: true,
    mines: true,
    routes: true,
    gates: true,
  });
  /* Active layer group (drives sidebar sub-list) */
  const [activeGroup, setActiveGroup] = useState<LayerGroupId>("concessions");
  /* Expand/collapse sub-item list */
  const [groupOpen, setGroupOpen] = useState<Record<LayerGroupId, boolean>>({
    concessions: true,
    mines: false,
    routes: false,
    gates: false,
  });

  const toggleLayer = (id: LayerGroupId) =>
    setLayerVis((v) => ({ ...v, [id]: !v[id] }));

  /* Concession projects from API (shared with /concession-project page) */
  const { data: projects = [] } = useFieldMapsProjects();

  /* Filtered projects */
  const visProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (filterProv && p.province !== filterProv) return false;
        if (filterMin && p.mineralKey !== filterMin) return false;
        if (searchQ) {
          const q = normalizeSearchText(searchQ);
          return (
            normalizeSearchText(p.name).includes(q) ||
            normalizeSearchText(p.company).includes(q)
          );
        }
        return true;
      }),
    [projects, filterProv, filterMin, searchQ],
  );

  const totalCount =
    visProjects.length + MINE_SITES.length + ROUTES.length + GATES.length;

  const LAYER_GROUPS: LayerGroupDef[] = [
    {
      id: "concessions",
      lo: "ໂຄງການສຳປະທານ",
      en: "Concession Projects",
      Icon: GemIcon,
      color: "#4f46e5",
      count: visProjects.length,
    },
    {
      id: "mines",
      lo: "ບໍ່ແຮ່",
      en: "Mine Sites",
      Icon: PickaxeIcon,
      color: "#f97316",
      count: MINE_SITES.length,
    },
    {
      id: "routes",
      lo: "ເສັ້ນທາງຂົນສົ່ງ",
      en: "Transport Routes",
      Icon: TruckIcon,
      color: "#0ea5e9",
      count: ROUTES.length,
    },
    {
      id: "gates",
      lo: "ດ່ານສົ່ງອອກ",
      en: "Export Gates",
      Icon: FlagIcon,
      color: "#10b981",
      count: GATES.length,
    },
  ];

  /* All unique provinces + minerals */
  const provinces = useMemo(
    () => [...new Set(projects.map((p) => p.province).filter(Boolean))],
    [projects],
  );
  const minerals = useMemo(
    () => [...new Set(projects.map((p) => p.mineralKey).filter(Boolean))],
    [projects],
  );

  /* Sidebar sub-list items */
  const activeItems = useMemo(() => {
    if (activeGroup === "concessions")
      return visProjects.map((p) => ({
        id: p.id,
        lo: p.name,
        en: p.name,
        sub_lo: p.province,
        sub_en: p.province,
        color: MINERAL_COLORS[p.mineralKey] ?? "#6b7280",
        lat: p.center[0],
        lng: p.center[1],
        polygon: p.polygon,
        area: p.area,
      }));
    if (activeGroup === "mines")
      return MINE_SITES.map((m) => ({
        id: m.id,
        lo: m.nameLo,
        en: m.nameEn,
        sub_lo: m.province,
        sub_en: m.province,
        color: MINERAL_COLORS[m.mineralKey] ?? "#6b7280",
        lat: m.lat,
        lng: m.lng,
      }));
    if (activeGroup === "routes")
      return ROUTES.map((r) => ({
        id: r.id,
        lo: r.nameLo,
        en: r.nameEn,
        sub_lo: r.status === "active" ? "ດຳເນີນງານ" : "ຢຸດ",
        sub_en: r.status,
        color: MINERAL_COLORS[r.mineralKey] ?? "#6b7280",
        lat: r.path[0][0],
        lng: r.path[0][1],
      }));
    return GATES.map((g) => ({
      id: g.id,
      lo: g.nameLo,
      en: g.nameEn,
      sub_lo: g.country,
      sub_en: g.country,
      color: g.status === "open" ? "#10b981" : "#ef4444",
      lat: g.lat,
      lng: g.lng,
    }));
  }, [activeGroup, visProjects]);

  const handleReset = () => {
    setMapCenter(LAOS_CENTER);
    setMapZoom(LAOS_ZOOM);
  };

  const handleExport = () => {
    const rows = [
      ["ID", "Name", "Province", "Mineral", "Stage", "Status", "Area"],
      ...visProjects.map((p) => [
        p.id,
        p.name,
        p.province,
        p.mineral,
        p.stage,
        p.status,
        p.area,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gis-projects.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`flex-1 flex flex-col bg-[#f0f2f8] dark:bg-[#0f111a] pt-[64px] overflow-hidden h-screen ${font}`}
      style={
        fullscreen
          ? { position: "fixed", inset: 0, zIndex: 9999, paddingTop: 0 }
          : {}
      }
    >
      {/* ══════════ TOP BAR ══════════ */}
      <div className="flex items-center gap-2 bg-white dark:bg-[#131629] border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 py-2 shrink-0 shadow-sm">
        {/* Title */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shadow-sm">
            <MapIcon className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="hidden sm:block">
            <p
              className={`text-[12px] font-bold text-[#1e293b] dark:text-white leading-none ${font}`}
            >
              {lang === "lo" ? "ແຜນທີ່ GIS ໂຄງການ" : "Project GIS Map"}
            </p>
            <p className="text-[9px] text-[#94a3b8] leading-none mt-0.5">
              Map Viewer
            </p>
          </div>
        </div>

        {/* Divider */}
        <div className="w-px h-6 bg-[#e2e8f0] dark:bg-[#2d3348] mx-1 shrink-0" />

        {/* Search */}
        <div className="flex items-center gap-1.5 flex-1 max-w-[220px] bg-[#f8fafc] dark:bg-[#1a1f2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5">
          <SearchIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={lang === "lo" ? "ຄົ້ນຫາ..." : "Search..."}
            className={`flex-1 text-[11px] bg-transparent outline-none text-[#1e293b] dark:text-white placeholder-[#94a3b8] min-w-0 ${font}`}
          />
          {searchQ && (
            <button onClick={() => setSearchQ("")}>
              <XIcon className="w-3 h-3 text-[#94a3b8]" />
            </button>
          )}
        </div>

        {/* Province dropdown */}
        <div className="relative shrink-0">
          <select
            value={filterProv}
            onChange={(e) => setFilterProv(e.target.value)}
            className={`appearance-none bg-white dark:bg-[#1a1f2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg pl-2.5 pr-6 py-1.5 text-[11px] text-[#475569] dark:text-[#94a3b8] outline-none cursor-pointer ${font} ${filterProv ? "border-[#4f46e5] text-[#4f46e5]" : ""}`}
          >
            <option value="">
              {lang === "lo" ? "ທຸກແຂວງ" : "All Provinces"}
            </option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="w-3 h-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
        </div>

        {/* Mineral dropdown */}
        <div className="relative shrink-0">
          <select
            value={filterMin}
            onChange={(e) => setFilterMin(e.target.value)}
            className={`appearance-none bg-white dark:bg-[#1a1f2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg pl-2.5 pr-6 py-1.5 text-[11px] text-[#475569] dark:text-[#94a3b8] outline-none cursor-pointer ${font} ${filterMin ? "border-[#4f46e5] text-[#4f46e5]" : ""}`}
          >
            <option value="">
              {lang === "lo" ? "ທຸກແຮ່ທາດ" : "All Minerals"}
            </option>
            {minerals.map((mk) => (
              <option key={mk} value={mk}>
                {lang === "lo" ? MINERAL_LO[mk] : MINERAL_EN[mk]}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="w-3 h-3 absolute right-1.5 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
        </div>

        {/* Count */}
        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] shrink-0 font-semibold hidden sm:inline">
          {formatNumber(totalCount, { maxDecimals: 0 })} {lang === "lo" ? "ລາຍການ" : "items"}
        </span>

        {/* Right controls */}
        <div className="flex items-center gap-1 ml-auto shrink-0">
          {/* Map tile toggle */}
          <div className="flex items-center bg-[#f1f5f9] dark:bg-[#1a1f2e] rounded-lg p-0.5">
            {(["street", "satellite"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMapTile(m)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-all ${mapTile === m ? "bg-white dark:bg-[#252b3b] text-[#4f46e5] shadow-sm" : "text-[#64748b] dark:text-[#94a3b8]"}`}
              >
                {m === "street"
                  ? lang === "lo"
                    ? "ຖະໜົນ"
                    : "Street"
                  : "Satellite"}
              </button>
            ))}
          </div>
          {/* Fullscreen */}
          <button
            onClick={() => setFullscreen((f) => !f)}
            className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1f2e] text-[#475569] hover:bg-[#eef2ff] hover:text-[#4f46e5] transition-all"
          >
            {fullscreen ? (
              <Minimize2Icon className="w-3.5 h-3.5" />
            ) : (
              <Maximize2Icon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* ══════════ BODY: SIDEBAR + MAP ══════════ */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* ── LEFT SIDEBAR ── */}
        <div className="w-[210px] shrink-0 bg-white dark:bg-[#131629] border-r border-[#e2e8f0] dark:border-[#2d3348] flex flex-col overflow-y-auto">
          {/* Layer groups header */}
          <div className="px-3 pt-3 pb-1.5">
            <p className="text-[9px] font-bold text-[#94a3b8] uppercase tracking-widest flex items-center gap-1">
              <LayersIcon className="w-3 h-3" />
              {lang === "lo" ? "ລວດລາຍຊຸ່ມຂຸ່ມ" : "Layer Groups"}
            </p>
          </div>

          {/* Layer group rows */}
          <div className="px-2 pb-2 space-y-0.5">
            {LAYER_GROUPS.map((grp) => (
              <LayerGroupRow
                key={grp.id}
                group={grp}
                checked={layerVis[grp.id]}
                onToggle={() => toggleLayer(grp.id)}
                active={activeGroup === grp.id}
                onClick={() => {
                  setActiveGroup(grp.id);
                  setGroupOpen((o) => ({ ...o, [grp.id]: !o[grp.id] }));
                }}
                lang={lang}
              />
            ))}
          </div>

          {/* Divider */}
          <div className="mx-3 border-t border-[#f1f5f9] dark:border-[#1e2235] my-1" />

          {/* Active group sub-items */}
          {LAYER_GROUPS.map((grp) => {
            if (activeGroup !== grp.id) return null;
            const { Icon, color } = grp;
            return (
              <div key={grp.id} className="flex-1 overflow-y-auto">
                {/* Sub-header */}
                <button
                  onClick={() =>
                    setGroupOpen((o) => ({ ...o, [grp.id]: !o[grp.id] }))
                  }
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#f8fafc] dark:hover:bg-[#1a1f2e] transition-colors"
                >
                  <span style={{ color }}>
                    <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  </span>
                  <span
                    className={`flex-1 text-[11px] font-bold text-left ${font} text-[#334155] dark:text-[#cbd5e1]`}
                  >
                    {lang === "lo" ? grp.lo : grp.en}
                  </span>
                  <span className="text-[10px] text-[#94a3b8]">
                    {formatNumber(activeItems.length, { maxDecimals: 0 })}
                  </span>
                  {groupOpen[grp.id] ? (
                    <ChevronUpIcon className="w-3 h-3 text-[#94a3b8]" />
                  ) : (
                    <ChevronDownIcon className="w-3 h-3 text-[#94a3b8]" />
                  )}
                </button>

                {groupOpen[grp.id] && (
                  <div className="space-y-0">
                    {activeItems.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          // Pick zoom based on the LARGER of:
                          //   • polygon span (if drawn) and
                          //   • declared concession area (ha) → circle radius
                          // so the user sees both the drawn polygon and the
                          // declared-area circle when they differ.
                          let zoom = 12;
                          const poly = (item as { polygon?: [number, number][] }).polygon;
                          const area = (item as { area?: number }).area ?? 0;
                          let polySpanDeg = 0;
                          if (poly && poly.length >= 3) {
                            const lats = poly.map((pt) => pt[0]);
                            const lngs = poly.map((pt) => pt[1]);
                            polySpanDeg = Math.max(
                              Math.max(...lats) - Math.min(...lats),
                              Math.max(...lngs) - Math.min(...lngs),
                            );
                          }
                          // Declared-area circle diameter in degrees latitude.
                          // diameter_m = 2 × √(area_m² / π); 1° lat ≈ 111,320 m
                          const declaredSpanDeg =
                            area > 0
                              ? (2 * Math.sqrt((area * 10000) / Math.PI)) / 111320
                              : 0;
                          const span = Math.max(polySpanDeg, declaredSpanDeg);
                          if (span > 0) {
                            if (span < 0.0005) zoom = 18;
                            else if (span < 0.002) zoom = 17;
                            else if (span < 0.01) zoom = 15;
                            else if (span < 0.05) zoom = 13;
                            else if (span < 0.2) zoom = 11;
                            else zoom = 9;
                          }
                          setMapCenter([item.lat, item.lng]);
                          setMapZoom(zoom);
                        }}
                        className={`w-full flex items-start gap-2.5 px-3 py-2 hover:bg-[#f0eeff] dark:hover:bg-[#1e1a3a] transition-colors text-left border-b border-[#f8fafc] dark:border-[#1e2235]`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1"
                          style={{ background: item.color }}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-[11px] font-semibold text-[#334155] dark:text-[#e2e8f0] truncate leading-snug ${font}`}
                          >
                            {lang === "lo" ? item.lo : item.en}
                          </p>
                          <p
                            className={`text-[9px] text-[#94a3b8] truncate leading-snug ${font}`}
                          >
                            {lang === "lo" ? item.sub_lo : item.sub_en}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ── MAP ── */}
        <div className="flex-1 relative overflow-hidden">
          <MapContainer
            center={LAOS_CENTER}
            zoom={LAOS_ZOOM}
            className="h-full w-full"
            zoomControl={false}
            attributionControl={true}
          >
            <TileLayer
              url={TILE_URLS[mapTile]}
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">Leaflet</a> | &copy; OpenStreetMap | &copy; CARTO'
            />
            <FlyToCenter center={mapCenter} zoom={mapZoom} />
            <ZoomCtrl onReset={handleReset} />

            {/* Concession polygons + markers */}
            {layerVis.concessions &&
              visProjects.map((p) => {
                const sc = STAGE_CONFIG[p.stage];
                const mc = STATUS_COLOR[p.status];
                return (
                  <LayerGroup key={p.id}>
                    {(() => {
                      // Always show declared-area Circle when area is known.
                      // It shows the official concession boundary (rough
                      // approximation as a circle) — useful when the drawn
                      // polygon is much smaller than declared area, or missing.
                      if (!(p.area > 0)) return null;
                      const radiusM = haToCircleRadiusMeters(p.area);
                      if (radiusM <= 0) return null;
                      return (
                        <Circle
                          center={p.center}
                          radius={radiusM}
                          pathOptions={{
                            color: sc.color,
                            fillColor: sc.color,
                            fillOpacity: 0.1,
                            weight: 2,
                            dashArray: "8 6",
                            opacity: 0.85,
                          }}
                        />
                      );
                    })()}
                    {p.polygon && p.polygon.length >= 3 && (
                      <Polygon
                        positions={p.polygon}
                        pathOptions={{
                          color: sc.color,
                          fillColor: sc.color,
                          fillOpacity: 0.45,
                          weight: 3,
                          dashArray: p.stage === "closed" ? "6 4" : undefined,
                        }}
                      />
                    )}
                    <CircleMarker
                      center={p.center}
                      radius={6}
                      pathOptions={{
                        color: "#fff",
                        fillColor: mc,
                        fillOpacity: 0.95,
                        weight: 2,
                      }}
                    >
                      <Popup>
                        <div className="p-1.5 min-w-[160px]">
                          <p className="font-bold text-[12px] text-[#1e293b] dark:text-white">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {p.company}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                              style={{
                                background: sc.color + "22",
                                color: sc.color,
                              }}
                            >
                              {lang === "lo" ? sc.lo : sc.en}
                            </span>
                            <span className="text-[9px] text-[#94a3b8]">
                              {p.mineral} · {formatNumber(p.area)} km²
                            </span>
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                    {p.droneZone && (
                      <Rectangle
                        bounds={p.droneZone}
                        pathOptions={{
                          color: "#7c3aed",
                          fillColor: "#a78bfa",
                          fillOpacity: 0.15,
                          weight: 1.5,
                          dashArray: "6 4",
                        }}
                      />
                    )}
                  </LayerGroup>
                );
              })}

            {/* Mine sites */}
            {layerVis.mines &&
              MINE_SITES.map((m) => (
                <CircleMarker
                  key={m.id}
                  center={[m.lat, m.lng]}
                  radius={7}
                  pathOptions={{
                    color: "#fff",
                    fillColor: MINERAL_COLORS[m.mineralKey] ?? "#6b7280",
                    fillOpacity: 0.9,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div className="p-1.5">
                      <p className="font-bold text-[12px]">
                        {lang === "lo" ? m.nameLo : m.nameEn}
                      </p>
                      <p className="text-[11px] text-[#64748b]">{m.province}</p>
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block"
                        style={{
                          background:
                            m.status === "active" ? "#ecfdf5" : "#fffbeb",
                          color: m.status === "active" ? "#10b981" : "#f59e0b",
                        }}
                      >
                        {m.status === "active"
                          ? lang === "lo"
                            ? "ດຳເນີນງານ"
                            : "Active"
                          : lang === "lo"
                            ? "ຢຸດ"
                            : "Paused"}
                      </span>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {/* Transport routes */}
            {layerVis.routes &&
              ROUTES.map((r) => (
                <Polyline
                  key={r.id}
                  positions={r.path}
                  pathOptions={{
                    color: MINERAL_COLORS[r.mineralKey] ?? "#0ea5e9",
                    weight: 2.5,
                    dashArray: r.status === "paused" ? "6 4" : undefined,
                    opacity: 0.75,
                  }}
                >
                  <Popup>
                    <div className="p-1.5">
                      <p className="font-bold text-[12px]">
                        {lang === "lo" ? r.nameLo : r.nameEn}
                      </p>
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block"
                        style={{
                          background:
                            r.status === "active" ? "#ecfdf5" : "#fffbeb",
                          color: r.status === "active" ? "#10b981" : "#f59e0b",
                        }}
                      >
                        {r.status === "active"
                          ? lang === "lo"
                            ? "ດຳເນີນງານ"
                            : "Active"
                          : lang === "lo"
                            ? "ຢຸດ"
                            : "Paused"}
                      </span>
                    </div>
                  </Popup>
                </Polyline>
              ))}

            {/* Export gates */}
            {layerVis.gates &&
              GATES.map((g) => (
                <CircleMarker
                  key={g.id}
                  center={[g.lat, g.lng]}
                  radius={8}
                  pathOptions={{
                    color: "#fff",
                    fillColor: g.status === "open" ? "#10b981" : "#ef4444",
                    fillOpacity: 0.9,
                    weight: 2.5,
                  }}
                >
                  <Popup>
                    <div className="p-1.5">
                      <p className="font-bold text-[12px]">
                        {lang === "lo" ? g.nameLo : g.nameEn}
                      </p>
                      <p className="text-[11px] text-[#64748b]">
                        {g.province} → {g.country}
                      </p>
                      <p className="text-[10px] text-[#4f46e5] font-semibold mt-0.5">
                        {g.volume.toLocaleString()}{" "}
                        {lang === "lo" ? "ໂຕນ/ເດືອນ" : "t/month"}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
          </MapContainer>

          {/* ── "ກັບໄປແຜນທີ່ລາວ" button (bottom-left) ── */}
          <div className="absolute bottom-5 left-3 z-[1000]">
            <button
              onClick={handleReset}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-[#16192a]/95 backdrop-blur-sm border border-[#e2e8f0] dark:border-[#2d3348] shadow-md text-[11px] font-semibold text-[#475569] dark:text-[#94a3b8] hover:bg-[#eef2ff] hover:text-[#4f46e5] transition-all ${font}`}
            >
              <NavigationIcon className="w-3.5 h-3.5" />
              {lang === "lo" ? "ກັບໄປແຜນທີ່ລາວ" : "Go to Laos Map"}
            </button>
          </div>

          {/* ── Legend chips (bottom-right) ── */}
          <div className="absolute bottom-5 right-14 z-[1000] bg-white/95 dark:bg-[#131629]/95 backdrop-blur-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-md px-3 py-2 max-w-[260px]">
            <p
              className={`text-[8px] font-bold text-[#94a3b8] uppercase tracking-widest mb-1.5 ${font}`}
            >
              {lang === "lo" ? "ສັນຍາລັກ" : "LEGEND"}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {Object.keys(MINERAL_COLORS)
                .filter((mk) =>
                  [...projects, ...MINE_SITES].some(
                    (x) => x.mineralKey === mk,
                  ),
                )
                .map((mk) => (
                  <span
                    key={mk}
                    className={`flex items-center gap-1 text-[10px] text-[#475569] dark:text-[#94a3b8] ${font}`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ background: MINERAL_COLORS[mk] }}
                    />
                    {lang === "lo" ? MINERAL_LO[mk] : MINERAL_EN[mk]}
                  </span>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
