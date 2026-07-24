import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TruckIcon,
  FileCheckIcon,
  PackageIcon,
  ShieldCheckIcon,
  SearchIcon,
  PlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  RouteIcon,
  WeightIcon,
  NavigationIcon,
  AnchorIcon,
  SignalIcon,
  AlertTriangleIcon,
  CircleDotIcon,
  ShipIcon,
  RadioIcon,
  MaximizeIcon,
  MinimizeIcon,
  ContainerIcon,
  FuelIcon,
  ShieldAlertIcon,
  BanIcon,
  HashIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  BotIcon,
  GitBranchIcon,
  DownloadIcon,
  ChevronDownIcon,
  CheckCircle2Icon,
  CircleIcon,
  ArrowRightIcon,
} from "lucide-react";
import { LAO_PROVINCES } from "@/lib/laosMapData";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";

const KPI_CARDS = [
  {
    id: "vehicles",
    label: "ຈຳນວນລົດ",
    value: 0,
    icon: TruckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "permits",
    label: "ໃບອະນຸຍາດ",
    value: 0,
    icon: FileCheckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "transport-volume",
    label: "ປະລິມານຂົນສົ່ງ",
    value: 0,
    unit: "ໂຕນ",
    icon: PackageIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "inspections-passed",
    label: "ກວດກາຜ່ານ",
    value: 0,
    icon: ShieldCheckIcon,
    color: "bg-[#fce7f3]",
    iconColor: "text-[#db2777]",
  },
];

type PermitData = {
  id: number;
  permitNo: string;
  plate: string;
  driver: string;
  mineral: string;
  quantity: string;
  origin: string;
  destination: string;
  status: string;
};

const PERMIT_DATA: PermitData[] = [];

type VehicleData = {
  id: number;
  plate: string;
  type: string;
  capacity: string;
  company: string;
  status: string;
};

const VEHICLE_DATA: VehicleData[] = [];

type RouteData = {
  id: number;
  name: string;
  distance: string;
  duration: string;
  mineral: string;
  trips: number;
  status: string;
};

const ROUTE_DATA: RouteData[] = [];

type GpsVehicleData = {
  id: number;
  plate: string;
  type: "land" | "water";
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  mineral: string;
  company: string;
  route: string;
  status: "ກຳລັງແລ່ນ" | "ຢຸດພັກ";
  load: string;
};

const GPS_VEHICLES: GpsVehicleData[] = [];

type VehicleTypeBreakdown = {
  type: string;
  label: string;
  count: number;
  active: number;
  inactive: number;
  icon: any;
  color: string;
  iconColor: string;
  borderColor: string;
};

const VEHICLE_TYPE_BREAKDOWN: VehicleTypeBreakdown[] = [];

type TripCountData = {
  id: number;
  plate: string;
  type: string;
  company: string;
  tripsToday: number;
  tripsWeek: number;
  tripsMonth: number;
  totalLoad: string;
};

const TRIP_COUNT_DATA: TripCountData[] = [];

type OverloadedVehicle = {
  id: number;
  plate: string;
  company: string;
  maxCapacity: string;
  actualLoad: string;
  overloadPct: number;
  mineral: string;
  route: string;
  detectedAt: string;
};

const OVERLOADED_VEHICLES: OverloadedVehicle[] = [];

type UnauthorizedVehicle = {
  id: number;
  plate: string;
  company: string;
  reason: string;
  detectedAt: string;
  location: string;
  status: string;
};

const UNAUTHORIZED_VEHICLES: UnauthorizedVehicle[] = [];

type MapLocation = {
  id: string;
  name: string;
  type: "mine" | "port" | "checkpoint";
  svgX: number;
  svgY: number;
};

const MAP_LOCATIONS: MapLocation[] = [];

type MapRoute = {
  id: string;
  from: string;
  to: string;
  type: "land" | "water";
  color: string;
  points: string;
};

const MAP_ROUTES: MapRoute[] = [];

function latLngToSvg(lat: number, lng: number): { x: number; y: number } {
  const minLat = 13.9,
    maxLat = 22.5,
    minLng = 100.1,
    maxLng = 107.7;
  const vbX = 100,
    vbY = 40,
    vbW = 820,
    vbH = 920;
  const x = vbX + ((lng - minLng) / (maxLng - minLng)) * vbW;
  const y = vbY + ((maxLat - lat) / (maxLat - minLat)) * vbH;
  return { x, y };
}

const MAP_ROUTES_LATLNG: {
  id: string;
  type: "land" | "water";
  color: string;
  coords: [number, number][];
}[] = [
  {
    id: "r1",
    type: "land",
    color: "#d97706",
    coords: [
      [16.73, 106.42],
      [17.39, 104.8],
    ],
  },
  {
    id: "r2",
    type: "land",
    color: "#d97706",
    coords: [
      [19.45, 102.15],
      [18.5, 103.0],
      [17.0, 106.6],
    ],
  },
  {
    id: "r3",
    type: "land",
    color: "#d97706",
    coords: [
      [19.88, 101.68],
      [20.5, 101.5],
      [21.18, 101.68],
    ],
  },
  {
    id: "r4",
    type: "land",
    color: "#d97706",
    coords: [
      [18.2, 104.0],
      [17.5, 104.5],
      [16.55, 104.75],
    ],
  },
  {
    id: "r5",
    type: "land",
    color: "#d97706",
    coords: [
      [17.8, 104.5],
      [17.5, 104.7],
      [17.39, 104.8],
    ],
  },
  {
    id: "r6",
    type: "land",
    color: "#d97706",
    coords: [
      [19.89, 102.13],
      [19.0, 103.0],
      [18.0, 105.0],
      [17.0, 106.6],
    ],
  },
  {
    id: "r7",
    type: "water",
    color: "#0ea5e9",
    coords: [
      [17.39, 104.8],
      [17.0, 104.8],
      [16.55, 104.75],
    ],
  },
  {
    id: "r8",
    type: "water",
    color: "#0ea5e9",
    coords: [
      [16.55, 104.75],
      [16.0, 105.2],
      [15.12, 105.8],
    ],
  },
  {
    id: "r9",
    type: "water",
    color: "#0ea5e9",
    coords: [
      [19.89, 102.13],
      [19.3, 102.5],
      [18.5, 102.6],
      [17.97, 102.63],
    ],
  },
];

const LOCATION_LATLNG: {
  id: string;
  name: string;
  type: "mine" | "port" | "checkpoint";
  lat: number;
  lng: number;
}[] = [
  { id: "sepon", name: "ບໍ່ແຮ່ ເຊໂປນ", type: "mine", lat: 16.73, lng: 106.42 },
  {
    id: "phoubia",
    name: "ບໍ່ແຮ່ ພູເບ້ຍ",
    type: "mine",
    lat: 19.45,
    lng: 102.15,
  },
  {
    id: "hongsa",
    name: "ບໍ່ຖ່ານຫີນ ຫົງສາ",
    type: "mine",
    lat: 19.88,
    lng: 101.68,
  },
  {
    id: "hinlek",
    name: "ບໍ່ແຮ່ ຫີນເຫຼັກ",
    type: "mine",
    lat: 18.2,
    lng: 104.0,
  },
  {
    id: "khammouan",
    name: "ບໍ່ດີບຸກ ຄຳມ່ວນ",
    type: "mine",
    lat: 17.8,
    lng: 104.5,
  },
  {
    id: "thakhek",
    name: "ທ່າເຮືອທ່າແຂກ",
    type: "port",
    lat: 17.39,
    lng: 104.8,
  },
  {
    id: "savannakhet",
    name: "ດ່ານສະຫວັນນະເຂດ",
    type: "checkpoint",
    lat: 16.55,
    lng: 104.75,
  },
  {
    id: "laobao",
    name: "ດ່ານລາວບາວ",
    type: "checkpoint",
    lat: 17.0,
    lng: 106.6,
  },
  {
    id: "boten",
    name: "ດ່ານບໍ່ແຕນ",
    type: "checkpoint",
    lat: 21.18,
    lng: 101.68,
  },
  { id: "pakxe", name: "ປາກເຊ", type: "port", lat: 15.12, lng: 105.8 },
  { id: "lpb", name: "ຫຼວງພະບາງ", type: "mine", lat: 19.89, lng: 102.13 },
  { id: "vtecap", name: "ນະຄອນຫຼວງ", type: "port", lat: 17.97, lng: 102.63 },
];

type GpsVehicle = (typeof GPS_VEHICLES)[number];

function LeafletGpsMap({
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  isFullscreen,
  gpsFilter,
}: {
  vehicles: GpsVehicle[];
  selectedVehicle: number | null;
  onSelectVehicle: (id: number) => void;
  isFullscreen: boolean;
  gpsFilter: "all" | "land" | "water";
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const routesRef = useRef<any>(null);
  const locationsRef = useRef<any>(null);

  const leafletRef = useRef<any>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    let isMounted = true;

    const initMap = async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (!isMounted || !mapContainerRef.current) return;
      leafletRef.current = L;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const map = L.map(mapContainerRef.current, {
        center: [18.5, 103.5],
        zoom: 6,
        zoomControl: false,
        attributionControl: true,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
          subdomains: "abcd",
          maxZoom: 19,
        },
      ).addTo(map);

      mapInstanceRef.current = map;
      markersRef.current = L.layerGroup().addTo(map);
      routesRef.current = L.layerGroup().addTo(map);
      locationsRef.current = L.layerGroup().addTo(map);

      updateRoutes(L);
      updateLocationMarkers(L);
      updateVehicleMarkers(L);
    };

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    if (!L || !routesRef.current) return;
    updateRoutes(L);
  }, [gpsFilter]);

  useEffect(() => {
    const L = leafletRef.current;
    if (!L || !markersRef.current) return;
    updateVehicleMarkers(L);
  }, [vehicles, selectedVehicle]);

  function updateRoutes(L: any) {
    if (!routesRef.current) return;
    routesRef.current.clearLayers();
    MAP_ROUTES_LATLNG.filter(
      (r) => gpsFilter === "all" || r.type === gpsFilter,
    ).forEach((route) => {
      L.polyline(route.coords, {
        color: route.color,
        weight: route.type === "water" ? 3 : 2.5,
        opacity: 0.7,
        dashArray: route.type === "water" ? "8,5" : undefined,
      }).addTo(routesRef.current);
    });
  }

  function updateLocationMarkers(L: any) {
    if (!locationsRef.current) return;
    locationsRef.current.clearLayers();
    LOCATION_LATLNG.forEach((loc) => {
      const color =
        loc.type === "mine"
          ? "#d97706"
          : loc.type === "port"
            ? "#0ea5e9"
            : "#dc2626";
      const size =
        loc.type === "port" ? 14 : loc.type === "checkpoint" ? 12 : 10;
      const icon = L.divIcon({
        className: "",
        html: `<div style="position:relative;width:${size}px;height:${size}px;"><div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};opacity:0.25;border:1.5px solid ${color};"></div><div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:5px;height:5px;border-radius:50%;background:${color};"></div></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      const marker = L.marker([loc.lat, loc.lng], { icon, interactive: true });
      marker.bindTooltip(loc.name, {
        permanent: false,
        direction: "top",
        offset: [0, -size / 2],
        className: "leaflet-tooltip-location",
      });
      marker.addTo(locationsRef.current);
    });
  }

  function updateVehicleMarkers(L: any) {
    if (!markersRef.current) return;
    markersRef.current.clearLayers();
    vehicles.forEach((v) => {
      const isSelected = selectedVehicle === v.id;
      const vColor = v.type === "water" ? "#0ea5e9" : "#d97706";
      const markerSize = isSelected ? 24 : 18;
      const innerChar = v.type === "water" ? "~" : "T";
      const pulseRing =
        v.status === "ກຳລັງແລ່ນ"
          ? `<span style="position:absolute;top:-4px;left:-4px;width:${markerSize + 8}px;height:${markerSize + 8}px;border-radius:50%;border:2px solid ${vColor};opacity:0.3;animation:scalePulse 2s ease-in-out infinite;"></span>`
          : "";
      const selectedGlow = isSelected
        ? `box-shadow:0 0 12px 4px ${vColor}40;`
        : `box-shadow:0 2px 6px rgba(0,0,0,0.25);`;
      const icon = L.divIcon({
        className: "",
        html: `<div style="position:relative;width:${markerSize}px;height:${markerSize}px;">
 ${pulseRing}
 <div style="position:relative;z-index:2;width:${markerSize}px;height:${markerSize}px;border-radius:50%;background:${vColor};display:flex;align-items:center;justify-content:center;${selectedGlow}border:2px solid white;">
 <span style="color:white;font-weight:bold;font-size:${isSelected ? 11 : 9}px;line-height:1;">${innerChar}</span>
 </div>
 <div style="position:absolute;bottom:${markerSize + 2}px;left:50%;transform:translateX(-50%);white-space:nowrap;>${v.plate}</div>
 </div>`,
        iconSize: [markerSize, markerSize],
        iconAnchor: [markerSize / 2, markerSize / 2],
      });

      const statusColor = v.speed > 0 ? "#16a34a" : "#ea580c";
      const popup = `
 <div style="font-weight:600;font-size:13px;color:#202020;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
 <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${vColor};"></span>
 ${v.plate}
 </div>
 <div style="font-size:11px;color:#64748b;margin-bottom:3px;">${v.route}</div>
 <div style="font-size:11px;color:#64748b;margin-bottom:3px;">${v.company}</div>
 <div style="display:flex;gap:12px;margin-bottom:3px;">
 <span style="font-size:11px;color:#64748b;">${v.mineral}</span>
 <span style="font-size:11px;font-weight:600;color:#202020;">${v.load}</span>
 </div>
 <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
 <span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${statusColor};"></span>
 <span style="font-size:11px;color:${statusColor};font-weight:500;">${v.speed} km/h &middot; ${v.status}</span>
 </div>
 <div style="font-size:10px;color:#94a3b8;margin-top:2px;">GPS: ${v.lat.toFixed(4)}, ${v.lng.toFixed(4)}</div>
 </div>
`;

      const marker = L.marker([v.lat, v.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : 0,
      });
      marker.bindPopup(popup, { maxWidth: 260, closeButton: true });
      marker.on("click", () => onSelectVehicle(v.id));
      marker.addTo(markersRef.current);
      if (isSelected) {
        setTimeout(() => marker.openPopup(), 100);
      }
    });
  }

  useEffect(() => {
    if (mapInstanceRef.current) {
      setTimeout(() => mapInstanceRef.current.invalidateSize(), 200);
    }
  }, [isFullscreen]);

  return (
    <div
      ref={mapContainerRef}
      className={`w-full ${isFullscreen ? "h-[70vh]" : "h-[460px]"}`}
      data-testid="gps-leaflet-map"
    />
  );
}

export const TransportationTrackingPage = (): JSX.Element => {
  const { data: trackingResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/transport/tracking"],
  });

  const PERMIT_DATA_DB: typeof PERMIT_DATA = trackingResponse?.data?.PERMIT_DATA || PERMIT_DATA;
  const VEHICLE_DATA_DB: typeof VEHICLE_DATA = trackingResponse?.data?.VEHICLE_DATA || VEHICLE_DATA;
  const ROUTE_DATA_DB: typeof ROUTE_DATA = trackingResponse?.data?.ROUTE_DATA || ROUTE_DATA;
  const GPS_VEHICLES_DB: typeof GPS_VEHICLES = trackingResponse?.data?.GPS_VEHICLES || GPS_VEHICLES;
  const VEHICLE_TYPE_BREAKDOWN_DB: typeof VEHICLE_TYPE_BREAKDOWN =
    trackingResponse?.data?.VEHICLE_TYPE_BREAKDOWN || VEHICLE_TYPE_BREAKDOWN;
  const TRIP_COUNT_DATA_DB: typeof TRIP_COUNT_DATA =
    trackingResponse?.data?.TRIP_COUNT_DATA || TRIP_COUNT_DATA;
  const OVERLOADED_VEHICLES_DB: typeof OVERLOADED_VEHICLES =
    trackingResponse?.data?.OVERLOADED_VEHICLES || OVERLOADED_VEHICLES;
  const UNAUTHORIZED_VEHICLES_DB: typeof UNAUTHORIZED_VEHICLES =
    trackingResponse?.data?.UNAUTHORIZED_VEHICLES || UNAUTHORIZED_VEHICLES;
  const MAP_LOCATIONS_DB: typeof MAP_LOCATIONS =
    trackingResponse?.data?.MAP_LOCATIONS || MAP_LOCATIONS;
  const MAP_ROUTES_DB: typeof MAP_ROUTES = trackingResponse?.data?.MAP_ROUTES || MAP_ROUTES;

  const { language } = useLanguage();
  const { toast } = useToast();
  const isAdmin = useMemo(() => getIsAdmin(), []);

  const [aiOpen, setAiOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [selectedWfPermitId, setSelectedWfPermitId] =
    useState<string>("TP-2025-0001");
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const [permitSearch, setPermitSearch] = useState("");
  const [permitMineralFilter, setPermitMineralFilter] = useState("all");
  const [permitStatusFilter, setPermitStatusFilter] = useState("all");
  const [permitPage, setPermitPage] = useState(0);

  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleStatusFilter, setVehicleStatusFilter] = useState("all");

  const [routeSearch, setRouteSearch] = useState("");
  const [routeMineralFilter, setRouteMineralFilter] = useState("all");

  const pageSize = 8;

  const filteredPermits = useMemo(() => {
    return PERMIT_DATA_DB.filter((row) => {
      const matchesSearch =
        !permitSearch ||
        normalizeSearchText(row.permitNo).includes(normalizeSearchText(permitSearch)) ||
        row.plate.includes(permitSearch) ||
        row.driver.includes(permitSearch) ||
        row.mineral.includes(permitSearch) ||
        row.origin.includes(permitSearch) ||
        row.destination.includes(permitSearch);
      const matchesMineral =
        permitMineralFilter === "all" || row.mineral === permitMineralFilter;
      const matchesStatus =
        permitStatusFilter === "all" || row.status === permitStatusFilter;
      return matchesSearch && matchesMineral && matchesStatus;
    });
  }, [permitSearch, permitMineralFilter, permitStatusFilter]);

  const filteredVehicles = useMemo(() => {
    return VEHICLE_DATA_DB.filter((row) => {
      const matchesSearch =
        !vehicleSearch ||
        row.plate.includes(vehicleSearch) ||
        row.company.includes(vehicleSearch) ||
        row.type.includes(vehicleSearch);
      const matchesStatus =
        vehicleStatusFilter === "all" || row.status === vehicleStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [vehicleSearch, vehicleStatusFilter]);

  const filteredRoutes = useMemo(() => {
    return ROUTE_DATA_DB.filter((row) => {
      const matchesSearch =
        !routeSearch ||
        row.name.includes(routeSearch) ||
        row.mineral.includes(routeSearch);
      const matchesMineral =
        routeMineralFilter === "all" || row.mineral === routeMineralFilter;
      return matchesSearch && matchesMineral;
    });
  }, [routeSearch, routeMineralFilter]);

  const pagedPermits = useMemo(() => {
    const start = permitPage * pageSize;
    return filteredPermits.slice(start, start + pageSize);
  }, [filteredPermits, permitPage]);

  const permitTotalPages = Math.ceil(filteredPermits.length / pageSize);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "ອະນຸມັດ":
        return "bg-[#dcfce7] text-[#16a34a]";
      case "ລໍຖ້າ":
        return "bg-[#fff7ed] text-[#ea580c]";
      case "ປະຕິເສດ":
        return "bg-[#fef2f2] text-[#dc2626]";
      case "ກຳລັງຂົນສົ່ງ":
        return "bg-[#eef2ff] text-[#4f46e5]";
      case "ວ່າງ":
        return "bg-[#dcfce7] text-[#16a34a]";
      case "ສ້ອມແປງ":
        return "bg-[#fef2f2] text-[#dc2626]";
      case "ເປີດ":
        return "bg-[#dcfce7] text-[#16a34a]";
      case "ປິດຊົ່ວຄາວ":
        return "bg-[#fff7ed] text-[#ea580c]";
      default:
        return "bg-[#f1f5f9] text-[#64748b]";
    }
  };

  const [selectedVehicle, setSelectedVehicle] = useState<number | null>(null);
  const [gpsFilter, setGpsFilter] = useState<"all" | "land" | "water">("all");
  const [animTick, setAnimTick] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);
  const [pg4, setPg4] = useState(1);

  const [colVisPerm, setColVisPerm] = useState({
    driver: true,
    mineral: true,
    quantity: true,
    origin: true,
    destination: true,
    status: true,
  });
  const [showColPerm, setShowColPerm] = useState(false);
  const colPermRef = useRef<HTMLDivElement>(null);
  const [colVisVeh, setColVisVeh] = useState({
    type: true,
    capacity: true,
    company: true,
    status: true,
  });
  const [showColVeh, setShowColVeh] = useState(false);
  const colVehRef = useRef<HTMLDivElement>(null);
  const [colVisRoute, setColVisRoute] = useState({
    distance: true,
    duration: true,
    mineral: true,
    trips: true,
    status: true,
  });
  const [showColRoute, setShowColRoute] = useState(false);
  const colRouteRef = useRef<HTMLDivElement>(null);
  const [colVisTrip, setColVisTrip] = useState({
    type: true,
    company: true,
    tripsToday: true,
    tripsWeek: true,
    tripsMonth: true,
    totalLoad: true,
  });
  const [showColTrip, setShowColTrip] = useState(false);
  const colTripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colPermRef.current && !colPermRef.current.contains(e.target as Node))
        setShowColPerm(false);
      if (colVehRef.current && !colVehRef.current.contains(e.target as Node))
        setShowColVeh(false);
      if (
        colRouteRef.current &&
        !colRouteRef.current.contains(e.target as Node)
      )
        setShowColRoute(false);
      if (colTripRef.current && !colTripRef.current.contains(e.target as Node))
        setShowColTrip(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setAnimTick((t) => t + 1), 2000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isFullscreen]);

  const filteredGpsVehicles = useMemo(() => {
    return GPS_VEHICLES_DB.filter(
      (v) => gpsFilter === "all" || v.type === gpsFilter,
    );
  }, [gpsFilter]);

  const gpsStats = useMemo(() => {
    const running = GPS_VEHICLES_DB.filter(
      (v) => v.status === "ກຳລັງແລ່ນ",
    ).length;
    const stopped = GPS_VEHICLES_DB.filter((v) => v.status === "ຢຸດພັກ").length;
    const land = GPS_VEHICLES_DB.filter((v) => v.type === "land").length;
    const water = GPS_VEHICLES_DB.filter((v) => v.type === "water").length;
    return { running, stopped, land, water, total: GPS_VEHICLES_DB.length };
  }, []);

  const totalTripsToday = TRIP_COUNT_DATA_DB.reduce(
    (s, r) => s + r.tripsToday,
    0,
  );
  const totalTripsMonth = TRIP_COUNT_DATA_DB.reduce(
    (s, r) => s + r.tripsMonth,
    0,
  );

  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <header className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col items-start gap-3 pb-3 px-6 w-full bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col items-start gap-1.5 w-full mt-4 mb-4">
          <nav
            className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8] "
            data-testid="breadcrumb-transportation"
          >
            <span>{language === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span>
              {language === "lo"
                ? "ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ"
                : "Logistics & Transport"}
            </span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              {language === "lo" ? "ກວດກາຕາມດ່ານ" : "Checkpoint Monitoring"}
            </span>
          </nav>
          <div className="flex items-center justify-between gap-4 flex-wrap w-full">
            <div>
              <h1
                className="font-semibold text-[#202020] dark:text-[#e2e8f0] text-2xl"
                data-testid="text-page-title"
              >
                ການຕິດຕາມການຂົນສົ່ງແຮ່
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {language === "lo"
                  ? "ຕິດຕາມສະຖານະ ແລະ ຕຳແໜ່ງການຂົນສົ່ງແຮ່ທາດໃນທຸກເສັ້ນທາງ"
                  : "Track status and location of mineral transport shipments across all routes"}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* AI ກວດສອບ */}
              <div className="relative" ref={aiRef}>
                <button
                  data-testid="btn-ai-checker"
                  onClick={() => {
                    setAiOpen((v) => !v);
                    setTrackOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
                >
                  <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                  <span>{language === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                  <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                    2
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {aiOpen && (
                  <div className="absolute left-0 top-full mt-2 w-[340px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                      <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                      <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                        {language === "lo" ? "AI ກວດສອບ" : "AI Analysis"}
                      </p>
                    </div>
                    <div className="p-3 flex flex-col gap-2">
                      {[
                        {
                          label:
                            language === "lo"
                              ? "ກວດຄວາມຄົບຖ້ວນ"
                              : "Completeness Check",
                          sub:
                            language === "lo"
                              ? "ກວດສອບຂໍ້ມູນ"
                              : "Data validation",
                          color: "bg-[#f0fdf4]",
                          icon: "✅",
                        },
                        {
                          label:
                            language === "lo"
                              ? "ກວດ Compliance"
                              : "Compliance Check",
                          sub: language === "lo" ? "ຕາມກົດໝາຍ" : "Regulatory",
                          color: "bg-[#fff7ed]",
                          icon: "⚠️",
                        },
                        {
                          label:
                            language === "lo"
                              ? "ວິເຄາະຄວາມສ່ຽງ"
                              : "Risk Analysis",
                          sub:
                            language === "lo" ? "ຄວາມສ່ຽງ" : "Risk assessment",
                          color: "bg-[#fef2f2]",
                          icon: "🔍",
                        },
                        {
                          label:
                            language === "lo"
                              ? "ສັງລວມສະຖານະ"
                              : "Status Summary",
                          sub: language === "lo" ? "ລວມຂໍ້ມູນ" : "Overview",
                          color: "bg-[#eff6ff]",
                          icon: "📊",
                        },
                      ].map((item, i) => (
                        <div
                          key={i}
                          className={`${item.color} dark:bg-[#2d3348] rounded-xl px-3 py-2.5 flex items-center gap-3 cursor-pointer hover:opacity-90`}
                        >
                          <span className="text-base">{item.icon}</span>
                          <div>
                            <p className="text-[12px] font-medium text-[#1e293b] dark:text-white ">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              {item.sub}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {/* Workflow */}
              <div className="relative">
                <button
                  onClick={() => {
                    setWorkflowOpen((v) => !v);
                    setAiOpen(false);
                    setTrackOpen(false);
                    setIssueOpen(false);
                  }}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${workflowOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-[#1e293b] dark:text-white"}`}
                >
                  <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
                  <span>Workflow</span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${workflowOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {workflowOpen &&
                  (() => {
                    const wfPermit =
                      PERMIT_DATA_DB.find(
                        (p) => p.permitNo === selectedWfPermitId,
                      ) || PERMIT_DATA_DB[0];
                    const statusColor =
                      wfPermit.status === "ອະນຸມັດ"
                        ? "#059669"
                        : wfPermit.status === "ປະຕິເສດ"
                          ? "#dc2626"
                          : "#f59e0b";
                    const statusBg =
                      wfPermit.status === "ອະນຸມັດ"
                        ? "#dcfce7"
                        : wfPermit.status === "ປະຕິເສດ"
                          ? "#fef2f2"
                          : "#fef9c3";
                    const wfSteps = [
                      {
                        lo: "ຍື່ນໃບຂໍ",
                        en: "Submit Permit",
                        role_lo: "ຜູ້ປະກອບການ",
                        role_en: "Operator",
                      },
                      {
                        lo: "ກວດສອບດ່ານ",
                        en: "Checkpoint Verify",
                        role_lo: "ເຈົ້າໜ້າທີ່ດ່ານ",
                        role_en: "Checkpoint Officer",
                      },
                      {
                        lo: "ອະນຸມັດ",
                        en: "Approve",
                        role_lo: "ຫົວໜ້າພະແນກ",
                        role_en: "Section Head",
                      },
                      {
                        lo: "ຂົນສົ່ງ",
                        en: "In Transit",
                        role_lo: "ຄົນຂັບ",
                        role_en: "Driver",
                      },
                      {
                        lo: "ຮັບຢັ້ງຢືນ",
                        en: "Confirm Receipt",
                        role_lo: "ດ່ານປາຍທາງ",
                        role_en: "Destination Port",
                      },
                    ];
                    const activeStep =
                      wfPermit.status === "ປະຕິເສດ"
                        ? 1
                        : wfPermit.status === "ລໍຖ້າ"
                          ? 2
                          : 4;
                    return (
                      <div className="absolute left-0 top-full mt-2 w-[500px] z-30 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-2xl overflow-hidden">
                        {/* Header */}
                        <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
                            <span className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                              Workflow ການເຄື່ອນຍ້າຍແຮ່ທາດ
                            </span>
                          </div>
                          <button
                            onClick={() => setWorkflowOpen(false)}
                            className="text-[#94a3b8] hover:text-[#475569] text-lg leading-none"
                          >
                            ×
                          </button>
                        </div>
                        {/* Document selector */}
                        <div className="px-4 pt-3 pb-2">
                          <label className="text-xs text-[#64748b] mb-1 block">
                            ເລືອກໃບອະນຸຍາດ
                          </label>
                          <select
                            value={selectedWfPermitId}
                            onChange={(e) =>
                              setSelectedWfPermitId(e.target.value)
                            }
                            className="w-full text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-3 py-1.5 text-[#1e293b] dark:text-white bg-white dark:bg-[#1a1d2e] focus:outline-none focus:ring-1 focus:ring-[#4f46e5] "
                          >
                            {PERMIT_DATA_DB.map((p) => (
                              <option key={p.permitNo} value={p.permitNo}>
                                {p.permitNo} — {p.driver} ({p.mineral})
                              </option>
                            ))}
                          </select>
                        </div>
                        {/* Info card */}
                        <div className="mx-4 mb-3 p-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348]">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs text-[#64748b] ">
                                ເລກໃບອະນຸຍາດ
                              </p>
                              <p className="font-bold text-sm text-[#1e293b] dark:text-white mt-0.5">
                                {wfPermit.permitNo}
                              </p>
                              <p className="text-xs text-[#64748b] mt-1 ">
                                {wfPermit.mineral} · {formatNumber(wfPermit.quantity)}
                              </p>
                              <p className="text-xs text-[#94a3b8] mt-0.5 ">
                                {wfPermit.origin}{" "}
                                <ArrowRightIcon className="inline w-3 h-3 mx-0.5" />{" "}
                                {wfPermit.destination}
                              </p>
                            </div>
                            <span
                              className="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                              style={{
                                background: statusBg,
                                color: statusColor,
                              }}
                            >
                              {wfPermit.status}
                            </span>
                          </div>
                        </div>
                        {/* Steps timeline */}
                        <div className="px-4 pb-3 space-y-2">
                          {wfSteps.map((step, i) => {
                            const isDone =
                              i < activeStep && wfPermit.status !== "ປະຕິເສດ";
                            const isActive =
                              i === activeStep ||
                              (wfPermit.status === "ປະຕິເສດ" && i === 1);
                            const isRejected =
                              wfPermit.status === "ປະຕິເສດ" && i === 1;
                            const bg = isRejected
                              ? "#fef2f2"
                              : isDone
                                ? "#dcfce7"
                                : isActive
                                  ? "#eef2ff"
                                  : "#f1f5f9";
                            const textCol = isRejected
                              ? "#dc2626"
                              : isDone
                                ? "#059669"
                                : isActive
                                  ? "#4f46e5"
                                  : "#94a3b8";
                            const badge = isRejected
                              ? "ປະຕິເສດ"
                              : isDone
                                ? "ສຳເລັດ"
                                : isActive
                                  ? "ກຳລັງດຳເນີນ"
                                  : "ລໍຖ້າ";
                            return (
                              <div
                                key={i}
                                className="flex items-center gap-3 p-2 rounded-lg"
                                style={{ background: bg }}
                              >
                                <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                                  {isDone ? (
                                    <CheckCircle2Icon
                                      className="w-5 h-5"
                                      style={{ color: textCol }}
                                    />
                                  ) : isActive ? (
                                    <CircleDotIcon
                                      className="w-5 h-5"
                                      style={{ color: textCol }}
                                    />
                                  ) : (
                                    <CircleIcon
                                      className="w-5 h-5"
                                      style={{ color: textCol }}
                                    />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p
                                    className="text-xs font-semibold "
                                    style={{ color: textCol }}
                                  >
                                    {language === "lo" ? step.lo : step.en}
                                  </p>
                                  <p className="text-[10px] text-[#94a3b8] ">
                                    {language === "lo"
                                      ? step.role_lo
                                      : step.role_en}
                                  </p>
                                </div>
                                <span
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap "
                                  style={{
                                    background: "white",
                                    color: textCol,
                                    border: `1px solid ${textCol}33`,
                                  }}
                                >
                                  {badge}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {/* Footer */}
                        <div className="px-4 py-2.5 bg-[#f8fafc] dark:bg-[#0f111a] border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end">
                          <button
                            className="text-xs px-3 py-1.5 rounded-lg font-semibold"
                            style={{ background: "#4f46e5", color: "white" }}
                          >
                            {language === "lo"
                              ? "ຕັ້ງຄ່າ Workflow"
                              : "Configure Workflow"}
                          </button>
                        </div>
                      </div>
                    );
                  })()}
              </div>
              {/* ຕິດຕາມ & ມອບໝາຍ */}
              <div className="relative">
                <button
                  onClick={() => {
                    setTrackOpen((v) => !v);
                    setAiOpen(false);
                    setIssueOpen(false);
                  }}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors"
                >
                  <span>
                    {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {trackOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl">
                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                        {language === "lo"
                          ? "ຕິດຕາມ & ມອບໝາຍ"
                          : "Track & Assign"}
                      </p>
                    </div>
                    <div className="p-3 text-center text-sm text-[#94a3b8] py-4 ">
                      {language === "lo" ? "ບໍ່ມີລາຍການ" : "No items"}
                    </div>
                  </div>
                )}
              </div>
              {/* + CTA */}
              <button
                data-testid="button-add-transport"
                className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
              >
                <PlusIcon className="w-4 h-4" />
                <span>{language === "lo" ? "+ ສ້າງໃບສັ່ງ" : "+ Add New"}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-6 p-6 pt-1 pb-4">
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
            data-testid="kpi-cards-transportation"
          >
            {KPI_CARDS.map((card) => (
              <Card
                key={card.id}
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className={`${card.color} rounded-lg p-2.5`}>
                    <card.icon className={`size-5 ${card.iconColor}`} />
                  </div>
                </div>
                <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl">
                  {card.value.toLocaleString()}
                  {card.unit && (
                    <span className="text-sm font-normal text-[#64748b] dark:text-[#94a3b8] ml-1">
                      {card.unit}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {card.label}
                </p>
              </Card>
            ))}
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#dcfce7] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
              data-testid="card-kpi-trips"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="bg-[#f0fdf4] rounded-lg p-2.5">
                  <HashIcon className="size-5 text-[#16a34a]" />
                </div>
              </div>
              <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl">
                {formatNumber(totalTripsToday)}
                <span className="text-sm font-normal text-[#64748b] dark:text-[#94a3b8] ml-1">
                  ເທື່ອ/ມື້
                </span>
              </p>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                ຈຳນວນເທື່ອຂົນສົ່ງມື້ນີ້
              </p>
              <p className="text-[10px] text-[#16a34a] mt-0.5">
                {formatNumber(totalTripsMonth)} ເທື່ອ/ເດືອນ
              </p>
            </Card>
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#fecaca] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
              data-testid="card-kpi-unauthorized"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="bg-[#fef2f2] rounded-lg p-2.5">
                  <BanIcon className="size-5 text-[#dc2626]" />
                </div>
              </div>
              <p className="font-bold text-[#dc2626] text-2xl">
                {UNAUTHORIZED_VEHICLES_DB.length}
                <span className="text-sm font-normal text-[#64748b] dark:text-[#94a3b8] ml-1">
                  ຄັນ
                </span>
              </p>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                ລົດບໍ່ໄດ້ຮັບອະນຸຍາດ
              </p>
            </Card>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
            data-testid="vehicle-type-breakdown"
          >
            {VEHICLE_TYPE_BREAKDOWN_DB.map((vt) => (
              <Card
                key={vt.type}
                className={`bg-white dark:bg-[#1e2033] border ${vt.borderColor} dark:border-[#2a2d45] rounded-xl p-4`}
                data-testid={`card-vehicle-type-${vt.type}`}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className={`${vt.color} rounded-lg p-2.5`}>
                    <vt.icon className={`size-5 ${vt.iconColor}`} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                      {vt.label}
                    </p>
                    <p className="font-bold text-xl text-[#202020] dark:text-[#e2e8f0]">
                      {formatNumber(vt.count)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#16a34a]"></span>
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      ເຄື່ອນໄຫວ:{" "}
                      <span className="font-semibold text-[#16a34a]">
                        {vt.active}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#94a3b8]"></span>
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      ບໍ່ເຄື່ອນໄຫວ:{" "}
                      <span className="font-semibold text-[#64748b]">
                        {vt.inactive}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="mt-2 w-full bg-[#f1f5f9] dark:bg-[#2a2d45] rounded-full h-1.5">
                  <div
                    className="bg-[#16a34a] h-1.5 rounded-full transition-all"
                    style={{ width: `${(vt.active / vt.count) * 100}%` }}
                  ></div>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#fecaca] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="card-overloaded-vehicles"
            >
              <div className="flex items-center gap-2 mb-4">
                <div className="bg-[#fef2f2] rounded-lg p-2">
                  <ShieldAlertIcon className="size-5 text-[#dc2626]" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                    ລົດບັນທຸກເກີນນ້ຳໜັກ
                  </h3>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    ພາຫະນະທີ່ບັນທຸກເກີນກຳນົດ
                  </p>
                </div>
                <Badge
                  className="ml-auto bg-[#fef2f2] text-[#dc2626] no-default-hover-elevate no-default-active-elevate"
                  data-testid="badge-overloaded-count"
                >
                  {OVERLOADED_VEHICLES_DB.length} ລົດ
                </Badge>
              </div>
              <div className="flex flex-col gap-3">
                {OVERLOADED_VEHICLES_DB.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-start gap-3 p-3 bg-[#fef2f2] dark:bg-[#1a1020] rounded-lg border border-[#fecaca] dark:border-[#3a2030]"
                    data-testid={`alert-overloaded-${v.id}`}
                  >
                    <AlertTriangleIcon className="size-4 text-[#dc2626] mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                          {v.plate}
                        </span>
                        <Badge className="bg-[#dc2626] text-white text-[10px] no-default-hover-elevate no-default-active-elevate">
                          +{v.overloadPct}%
                        </Badge>
                      </div>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {v.company}
                      </p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          ຈຳກັດ:{" "}
                          <span className="font-medium">{v.maxCapacity}</span>
                        </span>
                        <span className="text-xs text-[#dc2626]">
                          ຕົວຈິງ:{" "}
                          <span className="font-semibold">{v.actualLoad}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94a3b8] mt-1">
                        {v.route} | {v.detectedAt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              className="bg-white dark:bg-[#1e2033] border border-[#fde68a] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
              data-testid="card-unauthorized-vehicles"
            >
              <div className="flex items-center gap-2 mb-4">
                <div className="bg-[#fff7ed] rounded-lg p-2">
                  <BanIcon className="size-5 text-[#ea580c]" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                    ພາຫະນະບໍ່ໄດ້ຮັບອະນຸຍາດ
                  </h3>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    ພາຫະນະທີ່ບໍ່ມີສິດຂົນສົ່ງແຮ່ທາດ
                  </p>
                </div>
                <Badge
                  className="ml-auto bg-[#fff7ed] text-[#ea580c] no-default-hover-elevate no-default-active-elevate"
                  data-testid="badge-unauthorized-count"
                >
                  {UNAUTHORIZED_VEHICLES_DB.length} ລົດ
                </Badge>
              </div>
              <div className="flex flex-col gap-3">
                {UNAUTHORIZED_VEHICLES_DB.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-start gap-3 p-3 bg-[#fff7ed] dark:bg-[#1a1820] rounded-lg border border-[#fde68a] dark:border-[#3a3020]"
                    data-testid={`alert-unauthorized-${v.id}`}
                  >
                    <BanIcon className="size-4 text-[#ea580c] mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                          {v.plate}
                        </span>
                        <Badge
                          className={`text-[10px] no-default-hover-elevate no-default-active-elevate ${v.status === "ຖືກກັກ" ? "bg-[#dc2626] text-white" : v.status === "ປັບໄໝ" ? "bg-[#ea580c] text-white" : "bg-[#fef3c7] text-[#d97706]"}`}
                        >
                          {v.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {v.company}
                      </p>
                      <p className="text-xs text-[#ea580c] mt-1">{v.reason}</p>
                      <p className="text-[11px] text-[#94a3b8] mt-1">
                        {v.location} | {v.detectedAt}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
            data-testid="card-gps-section"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="bg-[#eef2ff] rounded-lg p-2">
                <NavigationIcon className="size-5 text-[#4f46e5]" />
              </div>
              <h2 className="font-semibold text-base text-[#202020] dark:text-[#e2e8f0]">
                GPS ແຜນທີ່
              </h2>
            </div>
            <div
              data-testid="gps-map-section"
              className={
                isFullscreen
                  ? "fixed inset-0 z-50 bg-white dark:bg-[#0f111a] p-4 overflow-y-auto"
                  : ""
              }
            >
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
                <Card
                  className="bg-[#eef2ff] dark:bg-[#1e2033] border-0 rounded-xl p-3 text-center shadow-none"
                  data-testid="gps-stat-total"
                >
                  <p className="font-bold text-xl text-[#4f46e5]">
                    {formatNumber(gpsStats.total)}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    ພາຫະນະທັງໝົດ
                  </p>
                </Card>
                <Card
                  className="bg-[#dcfce7] dark:bg-[#1e2033] border-0 rounded-xl p-3 text-center shadow-none"
                  data-testid="gps-stat-running"
                >
                  <p className="font-bold text-xl text-[#16a34a]">
                    {gpsStats.running}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    ກຳລັງແລ່ນ
                  </p>
                </Card>
                <Card
                  className="bg-[#fff7ed] dark:bg-[#1e2033] border-0 rounded-xl p-3 text-center shadow-none"
                  data-testid="gps-stat-stopped"
                >
                  <p className="font-bold text-xl text-[#ea580c]">
                    {gpsStats.stopped}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    ຢຸດພັກ
                  </p>
                </Card>
                <Card
                  className="bg-[#fef3c7] dark:bg-[#1e2033] border-0 rounded-xl p-3 text-center shadow-none"
                  data-testid="gps-stat-land"
                >
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <TruckIcon className="size-3.5 text-[#d97706]" />
                    <p className="font-bold text-xl text-[#d97706]">
                      {gpsStats.land}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    ທາງບົກ
                  </p>
                </Card>
                <Card
                  className="bg-[#e0f2fe] dark:bg-[#1e2033] border-0 rounded-xl p-3 text-center shadow-none"
                  data-testid="gps-stat-water"
                >
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <ShipIcon className="size-3.5 text-[#0284c7]" />
                    <p className="font-bold text-xl text-[#0284c7]">
                      {gpsStats.water}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    ທາງນ້ຳ
                  </p>
                </Card>
              </div>

              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  ສະແດງ:
                </span>
                {[
                  { key: "all" as const, label: "ທັງໝົດ" },
                  { key: "land" as const, label: "ທາງບົກ" },
                  { key: "water" as const, label: "ທາງນ້ຳ" },
                ].map((f) => (
                  <Button
                    key={f.key}
                    size="sm"
                    variant={gpsFilter === f.key ? "default" : "outline"}
                    className={
                      gpsFilter === f.key ? "bg-[#4f46e5] text-white" : ""
                    }
                    onClick={() => {
                      setGpsFilter(f.key);
                      setSelectedVehicle(null);
                    }}
                    data-testid={`gps-filter-${f.key}`}
                  >
                    <span className="text-xs">{f.label}</span>
                  </Button>
                ))}
                <div className="ml-auto flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-3 h-3 rounded-full bg-[#d97706] border-2 border-white"></span>
                    <span className="text-[10px] text-[#64748b]">ລົດບົກ</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-3 h-3 rounded-full bg-[#0ea5e9] border-2 border-white"></span>
                    <span className="text-[10px] text-[#64748b]">
                      ເຮືອ/ທາງນ້ຳ
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-3 h-1 bg-[#d97706] rounded"></span>
                    <span className="text-[10px] text-[#64748b]">
                      ເສັ້ນທາງບົກ
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-4 h-0 border-t-2 border-dashed border-[#0ea5e9]"></span>
                    <span className="text-[10px] text-[#64748b]">
                      ເສັ້ນທາງນ້ຳ
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#d97706] opacity-40 border border-[#d97706]"></span>
                    <span className="text-[10px] text-[#64748b]">ບໍ່ແຮ່</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#dc2626] opacity-40 border border-[#dc2626]"></span>
                    <span className="text-[10px] text-[#64748b]">ດ່ານ</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div
                  className="lg:col-span-2 bg-[#f0f4ff] dark:bg-[#151729] rounded-xl border border-[#dbe5ff] dark:border-[#2a2d45] overflow-hidden relative"
                  data-testid="gps-map-container"
                >
                  <div className="absolute top-3 left-3 z-[1000] bg-white/90 dark:bg-[#1e2033]/90 backdrop-blur rounded-lg px-3 py-1.5 flex items-center gap-2">
                    <RadioIcon className="size-3.5 text-[#4f46e5] animate-pulse" />
                    <span className="text-xs text-[#4f46e5] font-medium">
                      GPS ຕິດຕາມສົດ
                    </span>
                    <span className="text-[10px] text-[#64748b]">
                      {new Date().toLocaleTimeString("lo-LA")}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="outline"
                    className="absolute top-3 right-3 z-[1000] bg-white/90 dark:bg-[#1e2033]/90 backdrop-blur border-[#dbe5ff] dark:border-[#2a2d45] rounded-lg size-8"
                    onClick={() => setIsFullscreen((f) => !f)}
                    data-testid="button-fullscreen-toggle"
                  >
                    {isFullscreen ? (
                      <MinimizeIcon className="size-4 text-[#4f46e5]" />
                    ) : (
                      <MaximizeIcon className="size-4 text-[#4f46e5]" />
                    )}
                  </Button>

                  <LeafletGpsMap
                    vehicles={filteredGpsVehicles}
                    selectedVehicle={selectedVehicle}
                    onSelectVehicle={(id) =>
                      setSelectedVehicle(selectedVehicle === id ? null : id)
                    }
                    isFullscreen={isFullscreen}
                    gpsFilter={gpsFilter}
                  />
                </div>

                <div
                  className="flex flex-col gap-3"
                  data-testid="gps-vehicle-list"
                >
                  <h3 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0] flex items-center gap-1.5">
                    <SignalIcon className="size-4 text-[#4f46e5]" />
                    ລາຍການພາຫະນະ GPS
                  </h3>
                  <div className="flex flex-col gap-2 max-h-[460px] overflow-y-auto pr-1">
                    {filteredGpsVehicles.map((v) => {
                      const isSelected = selectedVehicle === v.id;
                      return (
                        <Card
                          key={v.id}
                          className={`rounded-xl p-3 cursor-pointer transition-all border ${isSelected ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e2033] " : "border-[#e2e8f0] dark:border-[#2a2d45] bg-white dark:bg-[#1e2033] hover:border-[#a5b4fc]"}`}
                          onClick={() =>
                            setSelectedVehicle(isSelected ? null : v.id)
                          }
                          data-testid={`gps-list-vehicle-${v.id}`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-1.5">
                              {v.type === "water" ? (
                                <AnchorIcon className="size-3.5 text-[#0ea5e9]" />
                              ) : (
                                <TruckIcon className="size-3.5 text-[#d97706]" />
                              )}
                              <span className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                                {v.plate}
                              </span>
                            </div>
                            <Badge
                              className={`text-[10px] font-normal px-1.5 py-0 ${v.status === "ກຳລັງແລ່ນ" ? "bg-[#dcfce7] text-[#16a34a] hover:bg-[#dcfce7]" : "bg-[#fff7ed] text-[#ea580c] hover:bg-[#fff7ed]"}`}
                            >
                              {v.status === "ກຳລັງແລ່ນ" && (
                                <CircleDotIcon className="size-2.5 mr-0.5 animate-pulse" />
                              )}
                              {v.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mb-0.5">
                            {v.route}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              {v.mineral} | {v.load}
                            </span>
                            <span className="text-[11px] font-medium text-[#4f46e5]">
                              {v.speed} km/h
                            </span>
                          </div>
                          <p className="text-[10px] text-[#94a3b8] mt-1">
                            {v.company}
                          </p>
                        </Card>
                      );
                    })}
                  </div>

                  <Card
                    className="rounded-xl p-3 border border-[#fef3c7] bg-[#fffbeb] dark:bg-[#1e2033] dark:border-[#2a2d45] shadow-none"
                    data-testid="gps-alert-card"
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <AlertTriangleIcon className="size-4 text-[#d97706]" />
                      <span className="text-xs font-semibold text-[#d97706]">
                        ການແຈ້ງເຕືອນ GPS
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-start gap-1.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#dc2626] mt-1 flex-shrink-0"></span>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          ລົດ ສວ 9012 ຢຸດພັກຫຼາຍກວ່າ 2 ຊົ່ວໂມງ
                        </p>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#ea580c] mt-1 flex-shrink-0"></span>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          ລົດ ບຄ 6789 ສັນຍານ GPS ອ່ອນ
                        </p>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#d97706] mt-1 flex-shrink-0"></span>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          ເຮືອ-002 ອອກນອກເສັ້ນທາງ 1.2 km
                        </p>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          </Card>

          <div
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-2xl overflow-hidden"
            data-testid="card-trip-counts"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d45] flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 flex-1">
                <div className="bg-[#f0fdf4] rounded-lg p-2">
                  <HashIcon className="size-5 text-[#16a34a]" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                    ຈຳນວນເທື່ອຂົນສົ່ງຕໍ່ພາຫະນະ ({TRIP_COUNT_DATA_DB.length})
                  </h3>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    ສະຫຼຸບຈຳນວນເທື່ອຂົນສົ່ງ ແລະ ປະລິມານທີ່ຂົນສົ່ງ
                  </p>
                </div>
              </div>
              <div className="relative" ref={colTripRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColTrip((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">ຕັ້ງຄ່າຖັນ</span>
                </Button>
                {showColTrip && (
                  <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "type",
                        "company",
                        "tripsToday",
                        "tripsWeek",
                        "tripsMonth",
                        "totalLoad",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVisTrip((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              type: "ປະເພດ",
                              company: "ບໍລິສັດ",
                              tripsToday: "ມື້ນີ້",
                              tripsWeek: "ອາທິດ",
                              tripsMonth: "ເດືອນ",
                              totalLoad: "ລວມ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVisTrip[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVisTrip[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-trip-counts">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45] bg-[#f8fafc] dark:bg-[#12141f]">
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs w-10">
                      ລຳດັບ
                    </th>
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ປ້າຍທະບຽນ
                    </th>
                    {colVisTrip.type && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະເພດ
                      </th>
                    )}
                    {colVisTrip.company && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ບໍລິສັດ
                      </th>
                    )}
                    {colVisTrip.tripsToday && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ມື້ນີ້
                      </th>
                    )}
                    {colVisTrip.tripsWeek && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ອາທິດນີ້
                      </th>
                    )}
                    {colVisTrip.tripsMonth && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ເດືອນນີ້
                      </th>
                    )}
                    {colVisTrip.totalLoad && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ລວມບັນທຸກ
                      </th>
                    )}
                    <th className="px-3 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {TRIP_COUNT_DATA_DB.slice((pg1 - 1) * 10, pg1 * 10).map(
                    (row, idx) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                        data-testid={`row-trip-${row.id}`}
                      >
                        <td className="px-3 py-3 text-xs text-[#94a3b8]">
                          {(pg1 - 1) * 10 + idx + 1}
                        </td>
                        <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                          {row.plate}
                        </td>
                        {colVisTrip.type && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.type}
                          </td>
                        )}
                        {colVisTrip.company && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                            {row.company}
                          </td>
                        )}
                        {colVisTrip.tripsToday && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {formatNumber(row.tripsToday)}
                          </td>
                        )}
                        {colVisTrip.tripsWeek && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {formatNumber(row.tripsWeek)}
                          </td>
                        )}
                        {colVisTrip.tripsMonth && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {formatNumber(row.tripsMonth)}
                          </td>
                        )}
                        {colVisTrip.totalLoad && (
                          <td className="px-3 py-3 text-sm text-[#4f46e5] font-semibold text-right">
                            {formatNumber(row.totalLoad)}
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              onView={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onEdit={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onDelete={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                  variant: "destructive",
                                })
                              }
                              isAdmin={isAdmin}
                            />
                          </div>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm text-[#64748b]">{`ສະແດງ ${TRIP_COUNT_DATA_DB.length > 0 ? (pg1 - 1) * 10 + 1 : 0}–${Math.min(pg1 * 10, TRIP_COUNT_DATA_DB.length)} ຈາກ ${formatNumber(TRIP_COUNT_DATA_DB.length)} ລາຍການ`}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg1 === 1}
                  onClick={() => setPg1((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </Button>
                {Array.from(
                  { length: Math.ceil(TRIP_COUNT_DATA_DB.length / 10) },
                  (_, i) => i + 1,
                ).map((pg) => (
                  <Button
                    key={pg}
                    variant={pg === pg1 ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === pg1 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b]"}`}
                    onClick={() => setPg1(pg)}
                  >
                    {pg}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg1 >= Math.ceil(TRIP_COUNT_DATA_DB.length / 10)}
                  onClick={() =>
                    setPg1((p) =>
                      Math.min(
                        Math.ceil(TRIP_COUNT_DATA_DB.length / 10),
                        p + 1,
                      ),
                    )
                  }
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          <div
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-2xl overflow-hidden"
            data-testid="card-permits-section"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d45] flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="bg-[#eef2ff] rounded-lg p-2">
                  <FileCheckIcon className="size-5 text-[#4f46e5]" />
                </div>
                <h2 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                  ໃບອະນຸຍາດ
                </h2>
              </div>
              <div className="relative flex-none">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  placeholder="ຄົ້ນຫາ..."
                  value={permitSearch}
                  onChange={(e) => {
                    setPermitSearch(e.target.value);
                    setPermitPage(0);
                    setPg2(1);
                  }}
                  className="pl-9 w-40"
                  data-testid="input-search-permits"
                />
              </div>
              <Select
                value={permitMineralFilter}
                onValueChange={(v) => {
                  setPermitMineralFilter(v);
                  setPermitPage(0);
                  setPg2(1);
                }}
              >
                <SelectTrigger
                  className="w-[140px] "
                  data-testid="select-permit-mineral"
                >
                  <SelectValue placeholder="ແຮ່ທາດ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ທັງໝົດ</SelectItem>
                  <SelectItem value="ທອງຄຳ">ທອງຄຳ</SelectItem>
                  <SelectItem value="ທອງແດງ">ທອງແດງ</SelectItem>
                  <SelectItem value="ແຮ່ເຫຼັກ">ແຮ່ເຫຼັກ</SelectItem>
                  <SelectItem value="ຖ່ານຫີນ">ຖ່ານຫີນ</SelectItem>
                  <SelectItem value="ແຮ່ດີບຸກ">ແຮ່ດີບຸກ</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={permitStatusFilter}
                onValueChange={(v) => {
                  setPermitStatusFilter(v);
                  setPermitPage(0);
                  setPg2(1);
                }}
              >
                <SelectTrigger
                  className="w-[130px] "
                  data-testid="select-permit-status"
                >
                  <SelectValue placeholder="ສະຖານະ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ທັງໝົດ</SelectItem>
                  <SelectItem value="ອະນຸມັດ">ອະນຸມັດ</SelectItem>
                  <SelectItem value="ລໍຖ້າ">ລໍຖ້າ</SelectItem>
                  <SelectItem value="ປະຕິເສດ">ປະຕິເສດ</SelectItem>
                </SelectContent>
              </Select>
              <Button className="ml-auto bg-[#4f46e5]" data-testid="button-add-permit">
                <PlusIcon className="size-4 mr-1.5" />
                <span className="">ເພີ່ມໃບອະນຸຍາດ</span>
              </Button>
              <div className="relative" ref={colPermRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColPerm((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">ຕັ້ງຄ່າຖັນ</span>
                </Button>
                {showColPerm && (
                  <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "driver",
                        "mineral",
                        "quantity",
                        "origin",
                        "destination",
                        "status",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVisPerm((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              driver: "ຄົນຂັບ",
                              mineral: "ແຮ່ທາດ",
                              quantity: "ປະລິມານ",
                              origin: "ຕົ້ນທາງ",
                              destination: "ປາຍທາງ",
                              status: "ສະຖານະ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVisPerm[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVisPerm[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => {
                  const headers = ["ລຳດັບ", "ເລກທີ່ໃບອະນຸຍາດ", "ລົດ/ປ້າຍ"];
                  const csv = headers.join(",") + "\n";
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "transport_permits.csv";
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                data-testid="button-download-csv-permits"
              >
                <DownloadIcon className="size-4" />
                <span>ດາວໂຫຼດ</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-permits">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45] bg-[#f8fafc] dark:bg-[#12141f]">
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs w-10">
                      ລຳດັບ
                    </th>
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ເລກທີ່ໃບອະນຸຍາດ
                    </th>
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ລົດ/ປ້າຍ
                    </th>
                    {colVisPerm.driver && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ຄົນຂັບ
                      </th>
                    )}
                    {colVisPerm.mineral && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ແຮ່ທາດ
                      </th>
                    )}
                    {colVisPerm.quantity && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະລິມານ
                      </th>
                    )}
                    {colVisPerm.origin && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ຕົ້ນທາງ
                      </th>
                    )}
                    {colVisPerm.destination && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປາຍທາງ
                      </th>
                    )}
                    {colVisPerm.status && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ສະຖານະ
                      </th>
                    )}
                    <th className="px-3 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPermits
                    .slice((pg2 - 1) * pageSize, pg2 * pageSize)
                    .map((row, idx) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                        data-testid={`row-permit-${row.id}`}
                      >
                        <td className="px-3 py-3 text-xs text-[#94a3b8]">
                          {(pg2 - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-3 text-sm text-[#4f46e5] font-medium">
                          {row.permitNo}
                        </td>
                        <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                          {row.plate}
                        </td>
                        {colVisPerm.driver && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                            {row.driver}
                          </td>
                        )}
                        {colVisPerm.mineral && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.mineral}
                          </td>
                        )}
                        {colVisPerm.quantity && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {formatNumber(row.quantity)}
                          </td>
                        )}
                        {colVisPerm.origin && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            <div className="flex items-center gap-1">
                              <MapPinIcon className="size-3 text-[#94a3b8]" />
                              {row.origin}
                            </div>
                          </td>
                        )}
                        {colVisPerm.destination && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            <div className="flex items-center gap-1">
                              <MapPinIcon className="size-3 text-[#4f46e5]" />
                              {row.destination}
                            </div>
                          </td>
                        )}
                        {colVisPerm.status && (
                          <td className="px-3 py-3">
                            <Badge
                              className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                              data-testid={`badge-permit-status-${row.id}`}
                            >
                              {row.status}
                            </Badge>
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              onView={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onEdit={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onDelete={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                  variant: "destructive",
                                })
                              }
                              isAdmin={isAdmin}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredPermits.length > 0 ? (pg2 - 1) * pageSize + 1 : 0}–${Math.min(pg2 * pageSize, filteredPermits.length)} ຈາກ ${formatNumber(filteredPermits.length)} ລາຍການ`}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg2 === 1}
                  onClick={() => setPg2((p) => Math.max(1, p - 1))}
                  data-testid="button-permit-prev"
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                {Array.from(
                  { length: Math.ceil(filteredPermits.length / pageSize) || 1 },
                  (_, i) => i + 1,
                ).map((pg) => (
                  <Button
                    key={pg}
                    variant={pg === pg2 ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === pg2 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b]"}`}
                    onClick={() => setPg2(pg)}
                  >
                    {pg}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg2 >= Math.ceil(filteredPermits.length / pageSize)}
                  onClick={() =>
                    setPg2((p) =>
                      Math.min(
                        Math.ceil(filteredPermits.length / pageSize),
                        p + 1,
                      ),
                    )
                  }
                  data-testid="button-permit-next"
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <div
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-2xl overflow-hidden"
            data-testid="card-vehicles-section"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d45] flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="bg-[#fef3c7] rounded-lg p-2">
                  <TruckIcon className="size-5 text-[#d97706]" />
                </div>
                <h2 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                  ພາຫະນະ
                </h2>
              </div>
              <div className="relative flex-none">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  placeholder="ຄົ້ນຫາ..."
                  value={vehicleSearch}
                  onChange={(e) => {
                    setVehicleSearch(e.target.value);
                    setPg3(1);
                  }}
                  className="pl-9 w-40"
                  data-testid="input-search-vehicles"
                />
              </div>
              <Select
                value={vehicleStatusFilter}
                onValueChange={(v) => {
                  setVehicleStatusFilter(v);
                  setPg3(1);
                }}
              >
                <SelectTrigger
                  className="w-[150px] "
                  data-testid="select-vehicle-status"
                >
                  <SelectValue placeholder="ສະຖານະ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ທັງໝົດ</SelectItem>
                  <SelectItem value="ກຳລັງຂົນສົ່ງ">ກຳລັງຂົນສົ່ງ</SelectItem>
                  <SelectItem value="ວ່າງ">ວ່າງ</SelectItem>
                  <SelectItem value="ສ້ອມແປງ">ສ້ອມແປງ</SelectItem>
                </SelectContent>
              </Select>
              <Button className="ml-auto bg-[#4f46e5]" data-testid="button-add-vehicle">
                <PlusIcon className="size-4 mr-1.5" />
                <span className="">ເພີ່ມພາຫະນະ</span>
              </Button>
              <div className="relative" ref={colVehRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColVeh((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">ຕັ້ງຄ່າຖັນ</span>
                </Button>
                {showColVeh && (
                  <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl z-50 py-2 shadow-lg">
                    {(["type", "capacity", "company", "status"] as const).map(
                      (key) => (
                        <button
                          key={key}
                          onClick={() =>
                            setColVisVeh((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <span className="text-sm text-[#1e293b] dark:text-white ">
                            {
                              {
                                type: "ປະເພດ",
                                capacity: "ບັນທຸກ",
                                company: "ບໍລິສັດ",
                                status: "ສະຖານະ",
                              }[key]
                            }
                          </span>
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center ${colVisVeh[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                          >
                            {colVisVeh[key] && (
                              <span className="text-white text-[10px] font-bold">
                                ✓
                              </span>
                            )}
                          </div>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
              <button
                onClick={() => {
                  const headers = ["ລຳດັບ", "ປ້າຍທະບຽນ"];
                  const csv = headers.join(",") + "\n";
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "transport_vehicles.csv";
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                data-testid="button-download-csv-vehicles"
              >
                <DownloadIcon className="size-4" />
                <span>ດາວໂຫຼດ</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-vehicles">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45] bg-[#f8fafc] dark:bg-[#12141f]">
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs w-10">
                      ລຳດັບ
                    </th>
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ປ້າຍທະບຽນ
                    </th>
                    {colVisVeh.type && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະເພດ
                      </th>
                    )}
                    {colVisVeh.capacity && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ບັນທຸກໄດ້
                      </th>
                    )}
                    {colVisVeh.company && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ບໍລິສັດ
                      </th>
                    )}
                    {colVisVeh.status && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ສະຖານະ
                      </th>
                    )}
                    <th className="px-3 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVehicles
                    .slice((pg3 - 1) * pageSize, pg3 * pageSize)
                    .map((row, idx) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                        data-testid={`row-vehicle-${row.id}`}
                      >
                        <td className="px-3 py-3 text-xs text-[#94a3b8]">
                          {(pg3 - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                          {row.plate}
                        </td>
                        {colVisVeh.type && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.type}
                          </td>
                        )}
                        {colVisVeh.capacity && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold">
                            {row.capacity}
                          </td>
                        )}
                        {colVisVeh.company && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                            {row.company}
                          </td>
                        )}
                        {colVisVeh.status && (
                          <td className="px-3 py-3">
                            <Badge
                              className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                              data-testid={`badge-vehicle-status-${row.id}`}
                            >
                              {row.status}
                            </Badge>
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              onView={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onEdit={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onDelete={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                  variant: "destructive",
                                })
                              }
                              isAdmin={isAdmin}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredVehicles.length > 0 ? (pg3 - 1) * pageSize + 1 : 0}–${Math.min(pg3 * pageSize, filteredVehicles.length)} ຈາກ ${formatNumber(filteredVehicles.length)} ລາຍການ`}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg3 === 1}
                  onClick={() => setPg3((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                {Array.from(
                  {
                    length: Math.ceil(filteredVehicles.length / pageSize) || 1,
                  },
                  (_, i) => i + 1,
                ).map((pg) => (
                  <Button
                    key={pg}
                    variant={pg === pg3 ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === pg3 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b]"}`}
                    onClick={() => setPg3(pg)}
                  >
                    {pg}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={
                    pg3 >= Math.ceil(filteredVehicles.length / pageSize)
                  }
                  onClick={() =>
                    setPg3((p) =>
                      Math.min(
                        Math.ceil(filteredVehicles.length / pageSize),
                        p + 1,
                      ),
                    )
                  }
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <div
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-2xl overflow-hidden"
            data-testid="card-routes-section"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d45] flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="bg-[#f0fdf4] rounded-lg p-2">
                  <RouteIcon className="size-5 text-[#16a34a]" />
                </div>
                <h2 className="font-semibold text-sm text-[#202020] dark:text-[#e2e8f0]">
                  ເສັ້ນທາງ
                </h2>
              </div>
              <div className="relative flex-none">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  placeholder="ຄົ້ນຫາ..."
                  value={routeSearch}
                  onChange={(e) => {
                    setRouteSearch(e.target.value);
                    setPg4(1);
                  }}
                  className="pl-9 w-40"
                  data-testid="input-search-routes"
                />
              </div>
              <Select
                value={routeMineralFilter}
                onValueChange={(v) => {
                  setRouteMineralFilter(v);
                  setPg4(1);
                }}
              >
                <SelectTrigger
                  className="w-[140px] "
                  data-testid="select-route-mineral"
                >
                  <SelectValue placeholder="ແຮ່ທາດ" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ທັງໝົດ</SelectItem>
                  <SelectItem value="ທອງຄຳ">ທອງຄຳ</SelectItem>
                  <SelectItem value="ທອງແດງ">ທອງແດງ</SelectItem>
                  <SelectItem value="ແຮ່ເຫຼັກ">ແຮ່ເຫຼັກ</SelectItem>
                  <SelectItem value="ຖ່ານຫີນ">ຖ່ານຫີນ</SelectItem>
                  <SelectItem value="ແຮ່ດີບຸກ">ແຮ່ດີບຸກ</SelectItem>
                </SelectContent>
              </Select>
              <Button className="ml-auto bg-[#4f46e5]" data-testid="button-add-route">
                <PlusIcon className="size-4 mr-1.5" />
                <span className="">ເພີ່ມເສັ້ນທາງ</span>
              </Button>
              <div className="relative" ref={colRouteRef}>
                <Button
                  variant="outline"
                  className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                  onClick={() => setShowColRoute((p) => !p)}
                >
                  <SlidersHorizontalIcon className="w-4 h-4" />
                  <span className="hidden sm:inline ">ຕັ້ງຄ່າຖັນ</span>
                </Button>
                {showColRoute && (
                  <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "distance",
                        "duration",
                        "mineral",
                        "trips",
                        "status",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVisRoute((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              distance: "ໄລຍະທາງ",
                              duration: "ເວລາ",
                              mineral: "ແຮ່ທາດ",
                              trips: "ຈຳນວນ",
                              status: "ສະຖານະ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVisRoute[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVisRoute[key] && (
                            <span className="text-white text-[10px] font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => {
                  const headers = ["ລຳດັບ", "ເສັ້ນທາງ"];
                  const csv = headers.join(",") + "\n";
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "transport_routes.csv";
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                data-testid="button-download-csv-routes"
              >
                <DownloadIcon className="size-4" />
                <span>ດາວໂຫຼດ</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-routes">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45] bg-[#f8fafc] dark:bg-[#12141f]">
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs w-10">
                      ລຳດັບ
                    </th>
                    <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ເສັ້ນທາງ
                    </th>
                    {colVisRoute.distance && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ໄລຍະທາງ
                      </th>
                    )}
                    {colVisRoute.duration && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ເວລາ
                      </th>
                    )}
                    {colVisRoute.mineral && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ແຮ່ທາດ
                      </th>
                    )}
                    {colVisRoute.trips && (
                      <th className="px-3 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ຈຳນວນເທື່ອ
                      </th>
                    )}
                    {colVisRoute.status && (
                      <th className="px-3 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ສະຖານະ
                      </th>
                    )}
                    <th className="px-3 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoutes
                    .slice((pg4 - 1) * pageSize, pg4 * pageSize)
                    .map((row, idx) => (
                      <tr
                        key={row.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                        data-testid={`row-route-${row.id}`}
                      >
                        <td className="px-3 py-3 text-xs text-[#94a3b8]">
                          {(pg4 - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                          <div className="flex items-center gap-1.5">
                            <RouteIcon className="size-3.5 text-[#4f46e5]" />
                            {row.name}
                          </div>
                        </td>
                        {colVisRoute.distance && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.distance}
                          </td>
                        )}
                        {colVisRoute.duration && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.duration}
                          </td>
                        )}
                        {colVisRoute.mineral && (
                          <td className="px-3 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.mineral}
                          </td>
                        )}
                        {colVisRoute.trips && (
                          <td className="px-3 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {row.trips}
                          </td>
                        )}
                        {colVisRoute.status && (
                          <td className="px-3 py-3">
                            <Badge
                              className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                              data-testid={`badge-route-status-${row.id}`}
                            >
                              {row.status}
                            </Badge>
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              onView={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onEdit={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                })
                              }
                              onDelete={() =>
                                toast({
                                  title: "Coming Soon",
                                  description:
                                    "This feature is currently under development.",
                                  variant: "destructive",
                                })
                              }
                              isAdmin={isAdmin}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredRoutes.length > 0 ? (pg4 - 1) * pageSize + 1 : 0}–${Math.min(pg4 * pageSize, filteredRoutes.length)} ຈາກ ${formatNumber(filteredRoutes.length)} ລາຍການ`}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg4 === 1}
                  onClick={() => setPg4((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon className="size-4" />
                </Button>
                {Array.from(
                  { length: Math.ceil(filteredRoutes.length / pageSize) || 1 },
                  (_, i) => i + 1,
                ).map((pg) => (
                  <Button
                    key={pg}
                    variant={pg === pg4 ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${pg === pg4 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2a2d45] text-[#64748b]"}`}
                    onClick={() => setPg4(pg)}
                  >
                    {pg}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2a2d45]"
                  disabled={pg4 >= Math.ceil(filteredRoutes.length / pageSize)}
                  onClick={() =>
                    setPg4((p) =>
                      Math.min(
                        Math.ceil(filteredRoutes.length / pageSize),
                        p + 1,
                      ),
                    )
                  }
                >
                  <ChevronRightIcon className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
