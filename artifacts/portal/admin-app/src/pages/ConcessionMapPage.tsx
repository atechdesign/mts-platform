import { useState, useEffect, useRef, useMemo } from "react";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { useLanguage } from "@admin/lib/useLanguage";
import { useProjectStages } from "@admin/hooks/useMasterDataCategory";
import { normalizeSearchText } from "@admin/lib/searchText";
import { fetchAllPages } from "@admin/lib/fetchAllPages";
import {
  SearchIcon,
  LayersIcon,
  MaximizeIcon,
  MinimizeIcon,
  XIcon,
  MapPinIcon,
  CalendarIcon,
  PickaxeIcon,
  ShieldCheckIcon,
  NavigationIcon,
  TruckIcon,
  FactoryIcon,
  MountainIcon,
  MapIcon,
  GlobeIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  LandmarkIcon,
  PackageIcon,
  DollarSignIcon,
  ArrowLeftIcon,
  InfoIcon,
  ActivityIcon,
  RulerIcon,
  UsersIcon,
  ShieldIcon,
  WrenchIcon,
  RouteIcon,
  GemIcon,
  DatabaseIcon,
} from "lucide-react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  Polyline,
  Polygon,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@admin/lib/utils";


const i18n = {
  pageTitle: { lo: "ແຜນທີ່ແຮ່ທາດດິຈິຕອນ", en: "Digital Mineral Map" },
  mapViewer: { lo: "Map Viewer", en: "Map Viewer" },
  searchPlaceholder: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  province: { lo: "ແຂວງ", en: "Province" },
  allProvinces: { lo: "ທຸກແຂວງ", en: "All Provinces" },
  mineralType: { lo: "ປະເພດແຮ່", en: "Mineral Type" },
  allMinerals: { lo: "ທຸກແຮ່ທາດ", en: "All Minerals" },
  projectStage: { lo: "ຂັ້ນຕອນໂຄງການ", en: "Project Stage" },
  allStages: { lo: "ທຸກຂັ້ນຕອນ", en: "All Stages" },
  layers: { lo: "ຊັ້ນຂໍ້ມູນ", en: "Layers" },
  layerControl: { lo: "ຄວບຄຸມຊັ້ນຂໍ້ມູນ", en: "Layer Control" },
  mineralResources: { lo: "ແຜນທີ່ແຮ່ທາດ", en: "Mineral Resources" },
  concessionProjects: { lo: "ໂຄງການສຳປະທານ", en: "Concession Projects" },
  miningSites: { lo: "ບໍ່ແຮ່", en: "Mining Sites" },
  transportRoutes: { lo: "ເສັ້ນທາງຂົນສົ່ງ", en: "Transport Routes" },
  exportCheckpoints: { lo: "ດ່ານສົ່ງອອກ", en: "Export Checkpoints" },
  active: { lo: "ດຳເນີນງານ", en: "Active" },
  paused: { lo: "ຢຸດຊົ່ວຄາວ", en: "Paused" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
  closed: { lo: "ປິດ", en: "Closed" },
  open: { lo: "ເປີດ", en: "Open" },
  suspended: { lo: "ໂຈະ", en: "Suspended" },
  maintenance: { lo: "ບຳລຸງຮັກສາ", en: "Maintenance" },
  goToLaos: { lo: "ກັບໄປແຜນທີ່ລາວ", en: "Go to Laos Map" },
  allProjects: { lo: "ທຸກໂຄງການ", en: "All Projects" },
  mappedOnly: { lo: "ມີພິກັດ", en: "Mapped" },
  unmappedOnly: { lo: "ບໍ່ມີພິກັດ", en: "No Map Data" },
  quickFilters: { lo: "filter ໄວ", en: "Quick Filters" },
  resetFilters: { lo: "ລ້າງ filter", en: "Reset Filters" },
  backToList: { lo: "ກັບໄປລາຍການ", en: "Back to List" },
  detail: { lo: "ລາຍລະອຽດ", en: "Detail" },
  generalInfo: { lo: "ຂໍ້ມູນທົ່ວໄປ", en: "General Information" },
  contractInfo: { lo: "ຂໍ້ມູນສັນຍາ", en: "Contract Information" },
  productionInfo: { lo: "ຂໍ້ມູນການຜະລິດ", en: "Production Information" },
  complianceInfo: { lo: "ການປະຕິບັດ", en: "Compliance" },
  workforceInfo: { lo: "ແຮງງານ", en: "Workforce" },
  equipmentInfo: { lo: "ອຸປະກອນ", en: "Equipment" },
  routeInfo: { lo: "ຂໍ້ມູນເສັ້ນທາງ", en: "Route Information" },
  checkpointInfo: { lo: "ຂໍ້ມູນດ່ານ", en: "Checkpoint Information" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  area: { lo: "ເນື້ອທີ່", en: "Area" },
  ha: { lo: "ເຮັກຕາ", en: "ha" },
  coordinates: { lo: "ພິກັດ", en: "Coordinates" },
  contractStart: { lo: "ວັນເລີ່ມສັນຍາ", en: "Contract Start" },
  contractEnd: { lo: "ວັນສິ້ນສຸດສັນຍາ", en: "Contract End" },
  investmentAmount: { lo: "ມູນຄ່າລົງທຶນ", en: "Investment" },
  stage: { lo: "ຂັ້ນຕອນ", en: "Stage" },
  director: { lo: "ຜູ້ອຳນວຍການ", en: "Director" },
  mineralReserves: { lo: "ປະລິມານແຮ່ສະສົມ", en: "Mineral Reserves" },
  workersCount: { lo: "ຈຳນວນແຮງງານ", en: "Workers" },
  annualProduction: { lo: "ການຜະລິດປະຈຳປີ", en: "Annual Production" },
  environmentalStatus: { lo: "ສະຖານະສິ່ງແວດລ້ອມ", en: "Environmental Status" },
  lastInspection: { lo: "ກວດສອບຄັ້ງຫຼ້າສຸດ", en: "Last Inspection" },
  violationsCount: { lo: "ການລະເມີດ", en: "Violations" },
  licenseNumber: { lo: "ເລກທີໃບອະນຸຍາດ", en: "License Number" },
  equipmentCount: { lo: "ຈຳນວນອຸປະກອນ", en: "Equipment" },
  compliant: { lo: "ປະຕິບັດຕາມ", en: "Compliant" },
  warning: { lo: "ເຕືອນ", en: "Warning" },
  nonCompliant: { lo: "ບໍ່ປະຕິບັດຕາມ", en: "Non-Compliant" },
  elevation: { lo: "ລະດັບຄວາມສູງ", en: "Elevation" },
  depth: { lo: "ຄວາມເລິກ", en: "Depth" },
  productionCapacity: { lo: "ກຳລັງການຜະລິດ", en: "Production Capacity" },
  currentOutput: { lo: "ຜະລິດຕະພັນປັດຈຸບັນ", en: "Current Output" },
  utilization: { lo: "ການນຳໃຊ້", en: "Utilization" },
  laoWorkers: { lo: "ແຮງງານລາວ", en: "Lao Workers" },
  foreignWorkers: { lo: "ແຮງງານຕ່າງປະເທດ", en: "Foreign Workers" },
  safetyIncidents: { lo: "ເຫດການຄວາມປອດໄພ", en: "Safety Incidents" },
  safetyRating: { lo: "ລະດັບຄວາມປອດໄພ", en: "Safety Rating" },
  environmentalGrade: { lo: "ລະດັບສິ່ງແວດລ້ອມ", en: "Environmental Grade" },
  licenseExpiry: { lo: "ໝົດອາຍຸໃບອະນຸຍາດ", en: "License Expiry" },
  distance: { lo: "ໄລຍະທາງ", en: "Distance" },
  roadCondition: { lo: "ສະພາບຖະໜົນ", en: "Road Condition" },
  maxWeight: { lo: "ນ້ຳໜັກສູງສຸດ", en: "Max Weight" },
  avgTripTime: { lo: "ເວລາສະເລ່ຍ", en: "Avg Trip Time" },
  trucksActive: { lo: "ລົດບັນທຸກທີ່ແລ່ນ", en: "Active Trucks" },
  dailyVolume: { lo: "ປະລິມານ/ມື້", en: "Daily Volume" },
  monthlyVolume: { lo: "ປະລິມານ/ເດືອນ", en: "Monthly Volume" },
  routeType: { lo: "ປະເພດເສັ້ນທາງ", en: "Route Type" },
  exportRoute: { lo: "ສົ່ງອອກ", en: "Export" },
  domesticRoute: { lo: "ພາຍໃນ", en: "Domestic" },
  permitStatus: { lo: "ສະຖານະໃບອະນຸຍາດ", en: "Permit Status" },
  approved: { lo: "ອະນຸມັດ", en: "Approved" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  checkpointName: { lo: "ຊື່ດ່ານ", en: "Checkpoint Name" },
  checkpointType: { lo: "ປະເພດ", en: "Type" },
  destination: { lo: "ປະເທດປາຍທາງ", en: "Destination" },
  volume: { lo: "ປະລິມານ (ໂຕນ)", en: "Volume (tons)" },
  permits: { lo: "ໃບອະນຸຍາດ", en: "Permits" },
  value: { lo: "ມູນຄ່າ", en: "Value" },
  good: { lo: "ດີ", en: "Good" },
  fair: { lo: "ປານກາງ", en: "Fair" },
  poor: { lo: "ທຸລະ", en: "Poor" },
  resourceArea: { lo: "ເຂດຊັບພະຍາກອນ", en: "Resource Area" },
  estimatedReserve: { lo: "ສະສົມຄາດຄະເນ", en: "Estimated Reserve" },
  geologicalData: { lo: "ຂໍ້ມູນທໍລະນີວິທະຍາ", en: "Geological Data" },
  mineType: { lo: "ປະເພດບໍ່", en: "Mine Type" },
  openPit: { lo: "ບໍ່ເປີດ", en: "Open Pit" },
  underground: { lo: "ບໍ່ໃຕ້ດິນ", en: "Underground" },
  projects: { lo: "ໂຄງການ", en: "Projects" },
  totalArea: { lo: "ເນື້ອທີ່ທັງໝົດ", en: "Total Area" },
  operatorCompany: { lo: "ບໍລິສັດດຳເນີນງານ", en: "Operator" },
  from: { lo: "ຈາກ", en: "From" },
  to: { lo: "ໄປ", en: "To" },
  checkpoints: { lo: "ຈຸດກວດ", en: "Checkpoints" },
  standard: { lo: "ມາດຕະຖານ", en: "Standard" },
  terrain: { lo: "ພູມສັນຖານ", en: "Terrain" },
  satellite: { lo: "ດາວທຽມ", en: "Satellite" },
  dark: { lo: "ມືດ", en: "Dark" },
  topo: { lo: "Topo", en: "Topo" },
  filterBy: { lo: "ກັ່ນຕອງ", en: "Filter" },
  items: { lo: "ລາຍການ", en: "items" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

type MineralType =
  | "gold"
  | "copper"
  | "iron"
  | "coal"
  | "tin"
  | "potash"
  | "gypsum"
  | "limestone";

const MINERAL_COLORS: Record<MineralType, string> = {
  gold: "#f59e0b",
  copper: "#ef4444",
  iron: "#6b7280",
  coal: "#1f2937",
  tin: "#8b5cf6",
  potash: "#10b981",
  gypsum: "#06b6d4",
  limestone: "#d97706",
};

const MINERAL_LABELS: Record<MineralType, { lo: string; en: string }> = {
  gold: { lo: "ທອງ", en: "Gold" },
  copper: { lo: "ທອງແດງ", en: "Copper" },
  iron: { lo: "ເຫຼັກ", en: "Iron" },
  coal: { lo: "ຖ່ານຫີນ", en: "Coal" },
  tin: { lo: "ດີບຸກ", en: "Tin" },
  potash: { lo: "ໂປແຕດ", en: "Potash" },
  gypsum: { lo: "ຢິບຊຽມ", en: "Gypsum" },
  limestone: { lo: "ຫີນປູນ", en: "Limestone" },
};

const ALL_MINERAL_TYPES = Object.keys(MINERAL_COLORS) as MineralType[];

const FALLBACK_MINERAL_COLORS = [
  "#4f46e5",
  "#059669",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
];

function normalizeMineralKey(value?: string | null): MineralType | null {
  const normalized = normalizeSearchText(normalizeLooseText(value));
  if (!normalized) return null;
  if (
    normalized.includes("gold") ||
    normalized.includes("ທອງ") ||
    normalized.includes("ຄຳ")
  ) return "gold";
  if (
    normalized.includes("copper") ||
    normalized.includes("ທອງແດງ")
  ) return "copper";
  if (
    normalized.includes("iron") ||
    normalized.includes("ເຫຼັກ")
  ) return "iron";
  if (
    normalized.includes("coal") ||
    normalized.includes("ຖ່ານ")
  ) return "coal";
  if (
    normalized.includes("tin") ||
    normalized.includes("ດີບຸກ")
  ) return "tin";
  if (
    normalized.includes("potash") ||
    normalized.includes("ໂປແຕດ") ||
    normalized.includes("ໂປຕັດ")
  ) return "potash";
  if (
    normalized.includes("gypsum") ||
    normalized.includes("ຢິບຊຽມ")
  ) return "gypsum";
  if (
    normalized.includes("limestone") ||
    normalized.includes("ຫີນປູນ")
  ) return "limestone";
  return null;
}

function normalizeLooseText(value?: string | null): string {
  return String(value || "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitMineralValues(value?: string | null): string[] {
  return normalizeLooseText(value)
    .split(/[;,/|]/)
    .map((item) => normalizeLooseText(item))
    .filter(Boolean);
}

function getMineralColor(value?: string | null): string {
  const normalized = normalizeMineralKey(value);
  if (normalized) return MINERAL_COLORS[normalized];
  const raw = String(value || "").trim();
  if (!raw) return "#94a3b8";
  const hash = Array.from(raw).reduce(
    (acc, char) => acc + char.charCodeAt(0),
    0,
  );
  return FALLBACK_MINERAL_COLORS[hash % FALLBACK_MINERAL_COLORS.length];
}

function getMineralLabel(value: string, lang: "lo" | "en"): string {
  const normalized = normalizeMineralKey(value);
  if (normalized) return t(MINERAL_LABELS[normalized], lang);
  return normalizeLooseText(value);
}

function normalizeConcessionActivity(value?: string | null): string {
  const cleaned = normalizeLooseText(value);
  const compact = cleaned.replace(/\s+/g, "");
  if (!compact) return "";
  if (compact.includes("ສຳຫຼວດ") || compact.includes("ສໍາຫຼວດ"))
    return "ສຳຫຼວດ";
  if (compact.includes("ຊອກຄົ້ນ")) return "ຊອກຄົ້ນ";
  if (compact.includes("ວິພາກ")) return "ວິພາກ";
  if (compact.includes("ກໍ່ສ້າງ")) return "ກໍ່ສ້າງ";
  if (compact.includes("ຂຸດຄົ້ນ")) return "ຂຸດຄົ້ນ";
  if (compact.includes("ຢຸດ") || compact.includes("ໂຈະ"))
    return "ຢຸດຊົ່ວຄາວ";
  return cleaned;
}

function parseConcessionDate(value?: string | null): Date | null {
  const cleaned = normalizeLooseText(value);
  if (!cleaned) return null;
  const ddmmyyyy = cleaned.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    if (
      date.getFullYear() === Number(yyyy) &&
      date.getMonth() === Number(mm) - 1 &&
      date.getDate() === Number(dd)
    ) {
      return date;
    }
  }
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getConcessionStatus(
  endDate?: string | null,
  activity?: string | null,
): "active" | "paused" | "expired" {
  const end = parseConcessionDate(endDate);
  if (end && end.getTime() < Date.now()) {
    return "expired";
  }
  const activityText = normalizeSearchText(normalizeConcessionActivity(activity));
  if (
    activityText.includes("pause") ||
    activityText.includes("suspend") ||
    activityText.includes("ຢຸດ") ||
    activityText.includes("ໂຈະ")
  ) {
    return "paused";
  }
  return "active";
}

type MapTileMode = "standard" | "terrain" | "satellite" | "dark" | "topo";

const MAP_TILES: Record<
  MapTileMode,
  { url: string; attribution: string; subdomains?: string; maxZoom?: number }
> = {
  standard: {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    subdomains: "abc",
    maxZoom: 17,
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
    maxZoom: 19,
  },
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  },
  topo: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    subdomains: "abc",
    maxZoom: 19,
  },
};

interface ConcessionItem {
  id: number;
  companyLo: string;
  companyEn: string;
  mineralLo: string;
  mineralEn: string;
  mineralType: string;
  provinceLo: string;
  provinceEn: string;
  area: number;
  contractStart: string;
  contractEnd: string;
  investmentAmount: string;
  stageLo: string;
  stageEn: string;
  status: "active" | "paused" | "expired";
  director: string;
  mineralReserves: string;
  workersCount: number;
  annualProduction: string;
  environmentalStatus: "compliant" | "warning" | "non-compliant";
  licenseNumber: string;
  lastInspection: string;
  violationsCount: number;
  equipmentCount: number;
  lat: number;
  lng: number;
  hasCoordinates?: boolean;
  hasPolygon?: boolean;
  hasSpatialData?: boolean;
}

interface MineDetail {
  id: number;
  nameLo: string;
  nameEn: string;
  typeLo: string;
  typeEn: string;
  typeKey: "open_pit" | "underground";
  provinceLo: string;
  provinceEn: string;
  districtLo: string;
  districtEn: string;
  status: "active" | "paused" | "closed";
  lat: number;
  lng: number;
  elevation: string;
  productionCapacity: string;
  currentOutput: string;
  utilizationPct: number;
  mineralsExtractedLo: string[];
  mineralsExtractedEn: string[];
  totalWorkers: number;
  laoWorkers: number;
  foreignWorkers: number;
  safetyIncidents: number;
  depth: string;
  equipmentCount: number;
  equipmentTypesLo: string[];
  equipmentTypesEn: string[];
  equipmentUtilization: number;
  safetyRating: string;
  lastInspection: string;
  concessionCompanyLo: string;
  concessionCompanyEn: string;
  licenseExpiry: string;
  environmentalGrade: string;
  violations: number;
}

interface RouteCheckpoint {
  nameLo: string;
  nameEn: string;
  status: "active" | "closed";
}

interface RouteItem {
  id: number;
  fromLo: string;
  fromEn: string;
  toLo: string;
  toEn: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  distance: string;
  mineralLo: string;
  mineralEn: string;
  trucksActive: number;
  dailyVolume: string;
  monthlyVolume: string;
  checkpoints: RouteCheckpoint[];
  roadCondition: "good" | "fair" | "poor";
  permitRequired: boolean;
  permitStatus: "approved" | "pending";
  maxWeightLimit: string;
  avgTripTime: string;
  status: "active" | "maintenance" | "suspended";
  operatorCompanyLo: string;
  operatorCompanyEn: string;
  licenseNumber: string;
  licenseExpiry: string;
  routeType: "export" | "domestic";
}

interface CheckpointItem {
  id: number;
  nameLo: string;
  nameEn: string;
  provinceLo: string;
  provinceEn: string;
  countryLo: string;
  countryEn: string;
  typeLo: string;
  typeEn: string;
  status: "open" | "closed";
  volume: number;
  permits: number;
  value: number;
  lat: number;
  lng: number;
}

interface MineralResource {
  id: number;
  mineralType: MineralType;
  mineralLo: string;
  mineralEn: string;
  provinceLo: string;
  provinceEn: string;
  areaLo: string;
  areaEn: string;
  estimatedReserve: string;
  geologicalDataLo: string;
  geologicalDataEn: string;
  lat: number;
  lng: number;
}

type LayerKey = "minerals" | "concessions" | "mines" | "routes" | "checkpoints";

type DetailTarget =
  | { layer: "minerals"; item: MineralResource }
  | { layer: "concessions"; item: ConcessionItem }
  | { layer: "mines"; item: MineDetail }
  | { layer: "routes"; item: RouteItem }
  | { layer: "checkpoints"; item: CheckpointItem };

type ConcessionStatusFilter = "all" | "active" | "paused" | "expired";
type ConcessionSpatialFilter = "all" | "mapped" | "unmapped";

const mineralResourceData: MineralResource[] = [
  {
    id: 1,
    mineralType: "gold",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    areaLo: "ເຂດພູຄຳ-ນ້ຳງື່ມ",
    areaEn: "Phu Kham-Nam Ngum Zone",
    estimatedReserve: "2,500,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນອັກນີ ຍຸກ Permian",
    geologicalDataEn: "Permian igneous formation",
    lat: 18.35,
    lng: 102.45,
  },
  {
    id: 2,
    mineralType: "copper",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    areaLo: "ເຂດເຊໂປນ-ວີລະບູລີ",
    areaEn: "Sepon-Vilabouly Zone",
    estimatedReserve: "8,200,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນຕະກອນ ຍຸກ Carboniferous",
    geologicalDataEn: "Carboniferous sedimentary formation",
    lat: 16.75,
    lng: 105.8,
  },
  {
    id: 3,
    mineralType: "iron",
    mineralLo: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    provinceLo: "ຊຽງຂວາງ",
    provinceEn: "Xiangkhouang",
    areaLo: "ເຂດພູຫີນເຫຼັກ",
    areaEn: "Phu Hin Lek Zone",
    estimatedReserve: "15,000,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນແປ ຍຸກ Triassic",
    geologicalDataEn: "Triassic metamorphic formation",
    lat: 19.35,
    lng: 103.4,
  },
  {
    id: 4,
    mineralType: "coal",
    mineralLo: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    provinceLo: "ໄຊຍະບູລີ",
    provinceEn: "Xaiyabouli",
    areaLo: "ເຂດຫົງສາ",
    areaEn: "Hongsa Zone",
    estimatedReserve: "60,000,000 ໂຕນ",
    geologicalDataLo: "ແອ່ງຕະກອນ ຍຸກ Tertiary",
    geologicalDataEn: "Tertiary sedimentary basin",
    lat: 19.6,
    lng: 101.1,
  },
  {
    id: 5,
    mineralType: "tin",
    mineralLo: "ດີບຸກ",
    mineralEn: "Tin",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    areaLo: "ເຂດນາກາຍ-ຫີນບູນ",
    areaEn: "Nakai-Hinboun Zone",
    estimatedReserve: "1,800,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນແກຣນິດ ຍຸກ Cretaceous",
    geologicalDataEn: "Cretaceous granite intrusion",
    lat: 17.8,
    lng: 105.05,
  },
  {
    id: 6,
    mineralType: "potash",
    mineralLo: "ໂປແຕດ",
    mineralEn: "Potash",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    areaLo: "ເຂດທົ່ງພຽງ ສະຫວັນນະເຂດ",
    areaEn: "Savannakhet Plain Zone",
    estimatedReserve: "50,000,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນລະບາຍເກືອ ຍຸກ Cretaceous",
    geologicalDataEn: "Cretaceous evaporite deposits",
    lat: 16.4,
    lng: 104.95,
  },
  {
    id: 7,
    mineralType: "gypsum",
    mineralLo: "ຢິບຊຽມ",
    mineralEn: "Gypsum",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    areaLo: "ເຂດຫີນບູນ",
    areaEn: "Hinboun Zone",
    estimatedReserve: "30,000,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນລະບາຍເກືອ ຍຸກ Jurassic",
    geologicalDataEn: "Jurassic evaporite deposits",
    lat: 17.9,
    lng: 104.65,
  },
  {
    id: 8,
    mineralType: "limestone",
    mineralLo: "ຫີນປູນ",
    mineralEn: "Limestone",
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    areaLo: "ເຂດວັງວຽງ",
    areaEn: "Vang Vieng Zone",
    estimatedReserve: "100,000,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນປູນ ຍຸກ Permian",
    geologicalDataEn: "Permian limestone karst",
    lat: 18.92,
    lng: 102.45,
  },
  {
    id: 9,
    mineralType: "gold",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    provinceLo: "ອັດຕະປື",
    provinceEn: "Attapeu",
    areaLo: "ເຂດພູຫຼວງ-ອັດຕະປື",
    areaEn: "Phu Louang-Attapeu Zone",
    estimatedReserve: "1,200,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນອັກນີ ຍຸກ Jurassic",
    geologicalDataEn: "Jurassic volcanic formation",
    lat: 14.85,
    lng: 106.85,
  },
  {
    id: 10,
    mineralType: "copper",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    provinceLo: "ຫຼວງພະບາງ",
    provinceEn: "Luang Prabang",
    areaLo: "ເຂດຊຽງເງິນ",
    areaEn: "Xieng Ngeun Zone",
    estimatedReserve: "3,500,000 ໂຕນ",
    geologicalDataLo: "ຊັ້ນຫີນອັກນີ-ຕະກອນ ປະສົມ",
    geologicalDataEn: "Mixed igneous-sedimentary formation",
    lat: 19.75,
    lng: 102.05,
  },
];

const concessionData: ConcessionItem[] = [
  {
    id: 1,
    companyLo: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gold Co., Ltd.",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    mineralType: "gold",
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    area: 2500,
    contractStart: "2018-03-15",
    contractEnd: "2043-03-14",
    investmentAmount: "$45,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "ທ່ານ ສົมພອນ ສີສະຫວາດ",
    mineralReserves: "1,200,000 ໂຕນ",
    workersCount: 342,
    annualProduction: "28,500 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2018-0045",
    lastInspection: "2025-11-20",
    violationsCount: 0,
    equipmentCount: 45,
    lat: 18.2,
    lng: 102.6,
  },
  {
    id: 2,
    companyLo: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    companyEn: "Lane Xang Minerals Ltd.",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    mineralType: "copper",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    area: 4200,
    contractStart: "2015-07-01",
    contractEnd: "2040-06-30",
    investmentAmount: "$120,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. James Mitchell",
    mineralReserves: "5,800,000 ໂຕນ",
    workersCount: 1250,
    annualProduction: "185,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2015-0012",
    lastInspection: "2025-10-05",
    violationsCount: 1,
    equipmentCount: 120,
    lat: 16.55,
    lng: 104.75,
  },
  {
    id: 3,
    companyLo: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining Ltd.",
    mineralLo: "ທອງຄຳ/ທອງແດງ",
    mineralEn: "Gold/Copper",
    mineralType: "gold",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    area: 3800,
    contractStart: "2012-01-10",
    contractEnd: "2037-01-09",
    investmentAmount: "$95,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. David Chen",
    mineralReserves: "3,400,000 ໂຕນ",
    workersCount: 890,
    annualProduction: "120,000 ໂຕນ",
    environmentalStatus: "warning",
    licenseNumber: "MLC-2012-0008",
    lastInspection: "2025-09-18",
    violationsCount: 3,
    equipmentCount: 85,
    lat: 17.4,
    lng: 104.8,
  },
  {
    id: 4,
    companyLo: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Minerals Co., Ltd.",
    mineralLo: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    mineralType: "iron",
    provinceLo: "ຊຽງຂວາງ",
    provinceEn: "Xiangkhouang",
    area: 5100,
    contractStart: "2019-06-20",
    contractEnd: "2044-06-19",
    investmentAmount: "$68,000,000",
    stageLo: "ສຳຫຼວດ",
    stageEn: "Survey",
    status: "paused",
    director: "ທ່ານ ບຸນມີ ວົງສະຫວັນ",
    mineralReserves: "8,200,000 ໂຕນ",
    workersCount: 125,
    annualProduction: "0 ໂຕນ",
    environmentalStatus: "non-compliant",
    licenseNumber: "MLC-2019-0067",
    lastInspection: "2025-08-12",
    violationsCount: 5,
    equipmentCount: 22,
    lat: 19.3,
    lng: 103.2,
  },
  {
    id: 5,
    companyLo: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino-Lao Mining Co.",
    mineralLo: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    mineralType: "coal",
    provinceLo: "ຫຼວງພະບາງ",
    provinceEn: "Luang Prabang",
    area: 2800,
    contractStart: "2020-02-01",
    contractEnd: "2045-01-31",
    investmentAmount: "$35,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. Wei Zhang",
    mineralReserves: "12,000,000 ໂຕນ",
    workersCount: 415,
    annualProduction: "450,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2020-0023",
    lastInspection: "2025-12-01",
    violationsCount: 0,
    equipmentCount: 58,
    lat: 19.88,
    lng: 102.13,
  },
  {
    id: 6,
    companyLo: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    companyEn: "Sepon Gold Co., Ltd.",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    mineralType: "gold",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    area: 6200,
    contractStart: "2010-05-15",
    contractEnd: "2035-05-14",
    investmentAmount: "$200,000,000",
    stageLo: "ປຸງແຕ່ງ",
    stageEn: "Processing",
    status: "active",
    director: "Ms. Sarah Thompson",
    mineralReserves: "2,100,000 ໂຕນ",
    workersCount: 1680,
    annualProduction: "95,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2010-0003",
    lastInspection: "2025-11-28",
    violationsCount: 2,
    equipmentCount: 156,
    lat: 16.88,
    lng: 106.04,
  },
  {
    id: 7,
    companyLo: "ບໍລິສັດ ດີບຸກ ນາກາຍ",
    companyEn: "Nakai Tin Ltd.",
    mineralLo: "ດີບຸກ",
    mineralEn: "Tin",
    mineralType: "tin",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    area: 1800,
    contractStart: "2021-04-01",
    contractEnd: "2046-03-31",
    investmentAmount: "$22,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "ທ່ານ ວັນນະ ພົມມະວົງ",
    mineralReserves: "900,000 ໂຕນ",
    workersCount: 280,
    annualProduction: "18,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2021-0034",
    lastInspection: "2025-10-22",
    violationsCount: 0,
    equipmentCount: 32,
    lat: 17.75,
    lng: 105.15,
  },
  {
    id: 8,
    companyLo: "ບໍລິສັດ ໂປແຕດ ລາວ",
    companyEn: "Lao Potash Co.",
    mineralLo: "ໂປແຕດ",
    mineralEn: "Potash",
    mineralType: "potash",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    area: 7500,
    contractStart: "2016-09-01",
    contractEnd: "2041-08-31",
    investmentAmount: "$150,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. Robert Kim",
    mineralReserves: "45,000,000 ໂຕນ",
    workersCount: 520,
    annualProduction: "800,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2016-0019",
    lastInspection: "2025-11-10",
    violationsCount: 0,
    equipmentCount: 95,
    lat: 16.3,
    lng: 105.2,
  },
  {
    id: 9,
    companyLo: "ບໍລິສັດ ຢິບຊຽມ ລາວ",
    companyEn: "Lao Gypsum Co.",
    mineralLo: "ຢິບຊຽມ",
    mineralEn: "Gypsum",
    mineralType: "gypsum",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    area: 1200,
    contractStart: "2022-01-01",
    contractEnd: "2047-12-31",
    investmentAmount: "$15,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "ທ່ານ ສຸພາພອນ ເພັດສະຫວັນ",
    mineralReserves: "20,000,000 ໂຕນ",
    workersCount: 180,
    annualProduction: "350,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2022-0015",
    lastInspection: "2025-09-30",
    violationsCount: 0,
    equipmentCount: 25,
    lat: 17.6,
    lng: 104.5,
  },
  {
    id: 10,
    companyLo: "ບໍລິສັດ ຫີນປູນ ວັງວຽງ",
    companyEn: "Vang Vieng Limestone Co.",
    mineralLo: "ຫີນປູນ",
    mineralEn: "Limestone",
    mineralType: "limestone",
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    area: 950,
    contractStart: "2020-06-15",
    contractEnd: "2045-06-14",
    investmentAmount: "$8,500,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "ທ່ານ ພູວຽງ ໄຊຍະວົງ",
    mineralReserves: "75,000,000 ໂຕນ",
    workersCount: 95,
    annualProduction: "500,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2020-0038",
    lastInspection: "2025-07-15",
    violationsCount: 0,
    equipmentCount: 18,
    lat: 18.92,
    lng: 102.45,
  },
  {
    id: 11,
    companyLo: "ບໍລິສັດ ທອງຄຳ ຈຳປາສັກ",
    companyEn: "Champasak Gold Co.",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    mineralType: "gold",
    provinceLo: "ຈຳປາສັກ",
    provinceEn: "Champasak",
    area: 3200,
    contractStart: "2017-11-01",
    contractEnd: "2042-10-31",
    investmentAmount: "$55,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. Park Sung-Ho",
    mineralReserves: "1,500,000 ໂຕນ",
    workersCount: 420,
    annualProduction: "35,000 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2017-0056",
    lastInspection: "2025-10-08",
    violationsCount: 1,
    equipmentCount: 62,
    lat: 15.1,
    lng: 105.8,
  },
  {
    id: 12,
    companyLo: "ບໍລິສັດ ທອງຄຳ ອັດຕະປື",
    companyEn: "Attapeu Gold Mining Co.",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    mineralType: "gold",
    provinceLo: "ອັດຕະປື",
    provinceEn: "Attapeu",
    area: 4500,
    contractStart: "2014-06-01",
    contractEnd: "2039-05-31",
    investmentAmount: "$78,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. Tanaka Hiroshi",
    mineralReserves: "1,800,000 ໂຕນ",
    workersCount: 620,
    annualProduction: "42,000 ໂຕນ",
    environmentalStatus: "warning",
    licenseNumber: "MLC-2014-0022",
    lastInspection: "2025-08-28",
    violationsCount: 2,
    equipmentCount: 72,
    lat: 14.8,
    lng: 107.0,
  },
  {
    id: 13,
    companyLo: "ບໍລິສັດ ຖ່ານຫີນ ຫົງສາ",
    companyEn: "Hongsa Coal Co.",
    mineralLo: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    mineralType: "coal",
    provinceLo: "ໄຊຍະບູລີ",
    provinceEn: "Xaiyabouli",
    area: 8500,
    contractStart: "2011-03-01",
    contractEnd: "2036-02-28",
    investmentAmount: "$280,000,000",
    stageLo: "ຂຸດຄົ້ນ",
    stageEn: "Extraction",
    status: "active",
    director: "Mr. Somchai Pattana",
    mineralReserves: "55,000,000 ໂຕນ",
    workersCount: 2100,
    annualProduction: "2,800,000 ໂຕນ",
    environmentalStatus: "warning",
    licenseNumber: "MLC-2011-0005",
    lastInspection: "2025-10-15",
    violationsCount: 4,
    equipmentCount: 210,
    lat: 19.55,
    lng: 100.95,
  },
  {
    id: 14,
    companyLo: "ບໍລິສັດ ເຫຼັກ ບໍ່ແກ້ວ",
    companyEn: "Bokeo Iron Mining Co.",
    mineralLo: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    mineralType: "iron",
    provinceLo: "ບໍ່ແກ້ວ",
    provinceEn: "Bokeo",
    area: 2200,
    contractStart: "2023-01-15",
    contractEnd: "2048-01-14",
    investmentAmount: "$42,000,000",
    stageLo: "ສຳຫຼວດ",
    stageEn: "Survey",
    status: "active",
    director: "Mr. Chen Guang",
    mineralReserves: "6,500,000 ໂຕນ",
    workersCount: 85,
    annualProduction: "0 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2023-0009",
    lastInspection: "2025-11-02",
    violationsCount: 0,
    equipmentCount: 12,
    lat: 20.25,
    lng: 100.6,
  },
  {
    id: 15,
    companyLo: "ບໍລິສັດ ທອງຄຳ ຜົ້ງສາລີ",
    companyEn: "Phongsali Gold Co.",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    mineralType: "gold",
    provinceLo: "ຜົ້ງສາລີ",
    provinceEn: "Phongsali",
    area: 1600,
    contractStart: "2022-07-01",
    contractEnd: "2047-06-30",
    investmentAmount: "$28,000,000",
    stageLo: "ສຳຫຼວດ",
    stageEn: "Survey",
    status: "active",
    director: "ທ່ານ ສຸກສະຫວັນ ແກ້ວມະນີ",
    mineralReserves: "750,000 ໂຕນ",
    workersCount: 65,
    annualProduction: "0 ໂຕນ",
    environmentalStatus: "compliant",
    licenseNumber: "MLC-2022-0041",
    lastInspection: "2025-06-20",
    violationsCount: 0,
    equipmentCount: 8,
    lat: 21.4,
    lng: 102.1,
  },
];

const mineData: MineDetail[] = [
  {
    id: 1,
    nameLo: "ບໍ່ແຮ່ ເຊໂປນ",
    nameEn: "Sepon Mine",
    typeLo: "ບໍ່ເປີດ",
    typeEn: "Open Pit",
    typeKey: "open_pit",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    districtLo: "ວີລະບູລີ",
    districtEn: "Vilabouly",
    status: "active",
    lat: 16.88,
    lng: 106.04,
    elevation: "450m",
    productionCapacity: "6,000 kg/yr",
    currentOutput: "4,500 kg/yr",
    utilizationPct: 75,
    mineralsExtractedLo: ["ທອງຄຳ", "ທອງແດງ"],
    mineralsExtractedEn: ["Gold", "Copper"],
    totalWorkers: 3200,
    laoWorkers: 2800,
    foreignWorkers: 400,
    safetyIncidents: 2,
    depth: "180m",
    equipmentCount: 85,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ", "ເຄື່ອງເຈາະ", "ເຄື່ອງບົດ"],
    equipmentTypesEn: ["Excavator", "Dump Truck", "Drill", "Crusher"],
    equipmentUtilization: 82,
    safetyRating: "A",
    lastInspection: "2024-11-15",
    concessionCompanyLo: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນໂຣນ",
    concessionCompanyEn: "Lane Xang Minerals Ltd.",
    licenseExpiry: "2030-06-30",
    environmentalGrade: "B+",
    violations: 1,
  },
  {
    id: 2,
    nameLo: "ບໍ່ແຮ່ ພູເບ້ຍ",
    nameEn: "Phu Bia Mine",
    typeLo: "ບໍ່ໃຕ້ດິນ",
    typeEn: "Underground",
    typeKey: "underground",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouan",
    districtLo: "ບົວລະພາ",
    districtEn: "Boualapha",
    status: "active",
    lat: 18.45,
    lng: 103.85,
    elevation: "1,200m",
    productionCapacity: "4,500 kg/yr",
    currentOutput: "3,200 kg/yr",
    utilizationPct: 71,
    mineralsExtractedLo: ["ທອງຄຳ", "ທອງແດງ", "ເງິນ"],
    mineralsExtractedEn: ["Gold", "Copper", "Silver"],
    totalWorkers: 2600,
    laoWorkers: 2200,
    foreignWorkers: 400,
    safetyIncidents: 1,
    depth: "520m",
    equipmentCount: 62,
    equipmentTypesLo: ["ລົດຕັກ", "ເຄື່ອງເຈາະ", "ສາຍພານ", "ເຄື່ອງບົດ"],
    equipmentTypesEn: ["Loader", "Drill Rig", "Conveyor", "Crusher"],
    equipmentUtilization: 78,
    safetyRating: "A",
    lastInspection: "2024-10-20",
    concessionCompanyLo: "ພູເບ້ຍ ມາຍນິ້ງ",
    concessionCompanyEn: "Phu Bia Mining Ltd.",
    licenseExpiry: "2029-12-31",
    environmentalGrade: "A-",
    violations: 0,
  },
  {
    id: 3,
    nameLo: "ບໍ່ແຮ່ ພູຄຳ",
    nameEn: "Phu Kham Mine",
    typeLo: "ບໍ່ເປີດ",
    typeEn: "Open Pit",
    typeKey: "open_pit",
    provinceLo: "ຫຼວງພະບາງ",
    provinceEn: "Luang Prabang",
    districtLo: "ຊຽງເງິນ",
    districtEn: "Xieng Ngeun",
    status: "active",
    lat: 19.89,
    lng: 102.13,
    elevation: "850m",
    productionCapacity: "2,500 kg/yr",
    currentOutput: "1,800 kg/yr",
    utilizationPct: 72,
    mineralsExtractedLo: ["ທອງຄຳ"],
    mineralsExtractedEn: ["Gold"],
    totalWorkers: 1400,
    laoWorkers: 1200,
    foreignWorkers: 200,
    safetyIncidents: 0,
    depth: "120m",
    equipmentCount: 38,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ", "ລົດຕັກ"],
    equipmentTypesEn: ["Excavator", "Dump Truck", "Loader"],
    equipmentUtilization: 85,
    safetyRating: "A+",
    lastInspection: "2024-12-01",
    concessionCompanyLo: "ບໍລິສັດ ພູຄຳ ໂກນ",
    concessionCompanyEn: "Phu Kham Gold Co.",
    licenseExpiry: "2031-03-15",
    environmentalGrade: "A",
    violations: 0,
  },
  {
    id: 4,
    nameLo: "ບໍ່ແຮ່ ບ້ານຫ້ວຍຊາຍ",
    nameEn: "Ban Houayxai Mine",
    typeLo: "ບໍ່ເປີດ",
    typeEn: "Open Pit",
    typeKey: "open_pit",
    provinceLo: "ຊຽງຂວາງ",
    provinceEn: "Xiangkhouang",
    districtLo: "ໜອງແຮດ",
    districtEn: "Nonghet",
    status: "paused",
    lat: 19.45,
    lng: 103.6,
    elevation: "1,050m",
    productionCapacity: "60,000 tons/yr",
    currentOutput: "0 tons/yr",
    utilizationPct: 0,
    mineralsExtractedLo: ["ແຮ່ເຫຼັກ"],
    mineralsExtractedEn: ["Iron Ore"],
    totalWorkers: 450,
    laoWorkers: 380,
    foreignWorkers: 70,
    safetyIncidents: 3,
    depth: "95m",
    equipmentCount: 22,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ", "ເຄື່ອງບົດ"],
    equipmentTypesEn: ["Excavator", "Dump Truck", "Crusher"],
    equipmentUtilization: 0,
    safetyRating: "B",
    lastInspection: "2024-08-15",
    concessionCompanyLo: "ບໍລິສັດ ແຮ່ທາດລາວ",
    concessionCompanyEn: "Lao Minerals Co.",
    licenseExpiry: "2028-06-30",
    environmentalGrade: "C+",
    violations: 4,
  },
  {
    id: 5,
    nameLo: "ບໍ່ແຮ່ ນ້ຳງື່ມ",
    nameEn: "Nam Ngum Mine",
    typeLo: "ບໍ່ເປີດ",
    typeEn: "Open Pit",
    typeKey: "open_pit",
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    districtLo: "ໂພນໂຮງ",
    districtEn: "Phonhong",
    status: "active",
    lat: 18.6,
    lng: 102.55,
    elevation: "350m",
    productionCapacity: "80,000 tons/yr",
    currentOutput: "55,000 tons/yr",
    utilizationPct: 69,
    mineralsExtractedLo: ["ຖ່ານຫີນ"],
    mineralsExtractedEn: ["Coal"],
    totalWorkers: 680,
    laoWorkers: 600,
    foreignWorkers: 80,
    safetyIncidents: 1,
    depth: "85m",
    equipmentCount: 28,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ", "ສາຍພານ"],
    equipmentTypesEn: ["Excavator", "Dump Truck", "Conveyor"],
    equipmentUtilization: 74,
    safetyRating: "A-",
    lastInspection: "2024-09-20",
    concessionCompanyLo: "ບໍລິສັດ ລາວ ໂຄລ ມາຍນິງ",
    concessionCompanyEn: "Lao Coal Mining Ltd.",
    licenseExpiry: "2032-12-31",
    environmentalGrade: "B",
    violations: 2,
  },
  {
    id: 6,
    nameLo: "ບໍ່ແຮ່ ນາກາຍ",
    nameEn: "Nakai Mine",
    typeLo: "ບໍ່ໃຕ້ດິນ",
    typeEn: "Underground",
    typeKey: "underground",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouan",
    districtLo: "ນາກາຍ",
    districtEn: "Nakai",
    status: "active",
    lat: 17.72,
    lng: 105.12,
    elevation: "280m",
    productionCapacity: "8,000 tons/yr",
    currentOutput: "6,200 tons/yr",
    utilizationPct: 78,
    mineralsExtractedLo: ["ແຮ່ດີບຸກ"],
    mineralsExtractedEn: ["Tin"],
    totalWorkers: 520,
    laoWorkers: 450,
    foreignWorkers: 70,
    safetyIncidents: 0,
    depth: "340m",
    equipmentCount: 32,
    equipmentTypesLo: ["ລົດຕັກ", "ເຄື່ອງເຈາະ", "ສາຍພານ"],
    equipmentTypesEn: ["Loader", "Drill Rig", "Conveyor"],
    equipmentUtilization: 80,
    safetyRating: "A",
    lastInspection: "2024-11-05",
    concessionCompanyLo: "ບໍລິສັດ ນາກາຍ ທິນ",
    concessionCompanyEn: "Nakai Tin Co.",
    licenseExpiry: "2030-03-31",
    environmentalGrade: "A-",
    violations: 0,
  },
  {
    id: 7,
    nameLo: "ບໍ່ແຮ່ ຫີນບູນ",
    nameEn: "Hinboun Mine",
    typeLo: "ບໍ່ເປີດ",
    typeEn: "Open Pit",
    typeKey: "open_pit",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouan",
    districtLo: "ຫີນບູນ",
    districtEn: "Hinboun",
    status: "active",
    lat: 17.95,
    lng: 104.8,
    elevation: "200m",
    productionCapacity: "25,000 tons/yr",
    currentOutput: "18,900 tons/yr",
    utilizationPct: 76,
    mineralsExtractedLo: ["ຫີນກາວ"],
    mineralsExtractedEn: ["Gypsum"],
    totalWorkers: 380,
    laoWorkers: 350,
    foreignWorkers: 30,
    safetyIncidents: 0,
    depth: "45m",
    equipmentCount: 15,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ"],
    equipmentTypesEn: ["Excavator", "Dump Truck"],
    equipmentUtilization: 70,
    safetyRating: "A",
    lastInspection: "2024-10-12",
    concessionCompanyLo: "ບໍລິສັດ ຫີນບູນ ມິເນໂຣນ",
    concessionCompanyEn: "Hinboun Minerals Co.",
    licenseExpiry: "2029-09-30",
    environmentalGrade: "A-",
    violations: 0,
  },
];

const routeData: RouteItem[] = [
  {
    id: 1,
    fromLo: "ບໍ່ແຮ່ ເຊໂປນ",
    fromEn: "Sepon Mine",
    toLo: "ດ່ານລາວບາວ",
    toEn: "Lao Bao Border",
    fromLat: 16.88,
    fromLng: 106.04,
    toLat: 16.63,
    toLng: 106.6,
    distance: "285 km",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    trucksActive: 12,
    dailyVolume: "450 ໂຕນ",
    monthlyVolume: "13,500 ໂຕນ",
    checkpoints: [
      { nameLo: "ຈຸດກວດ ເຊໂປນ", nameEn: "Sepon Checkpoint", status: "active" },
      {
        nameLo: "ຈຸດກວດ ລະຄອນເພັງ",
        nameEn: "Lakhonpheng Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ດ່ານລາວບາວ",
        nameEn: "Lao Bao Checkpoint",
        status: "active",
      },
    ],
    roadCondition: "good",
    permitRequired: true,
    permitStatus: "approved",
    maxWeightLimit: "40 ໂຕນ",
    avgTripTime: "6.5 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ລ້ານຊ້າງ ມີເນີຣໍ",
    operatorCompanyEn: "Lane Xang Minerals Ltd.",
    licenseNumber: "TR-2024-001",
    licenseExpiry: "2026-12-31",
    routeType: "export",
  },
  {
    id: 2,
    fromLo: "ບໍ່ແຮ່ ພູເບ້ຍ",
    fromEn: "Phu Bia Mine",
    toLo: "ທ່າເຮືອທ່າແຂກ",
    toEn: "Thakhek Port",
    fromLat: 18.45,
    fromLng: 103.85,
    toLat: 17.4,
    toLng: 104.8,
    distance: "156 km",
    mineralLo: "ທອງແດງ",
    mineralEn: "Copper",
    trucksActive: 8,
    dailyVolume: "320 ໂຕນ",
    monthlyVolume: "9,600 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ພູເບ້ຍ",
        nameEn: "Phu Bia Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ທ່າແຂກ",
        nameEn: "Thakhek Checkpoint",
        status: "active",
      },
    ],
    roadCondition: "good",
    permitRequired: true,
    permitStatus: "approved",
    maxWeightLimit: "35 ໂຕນ",
    avgTripTime: "4 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິງ",
    operatorCompanyEn: "Phu Bia Mining Co.",
    licenseNumber: "TR-2024-002",
    licenseExpiry: "2025-06-30",
    routeType: "export",
  },
  {
    id: 3,
    fromLo: "ບໍ່ແຮ່ ພູຄຳ",
    fromEn: "Phu Kham Mine",
    toLo: "ດ່ານບໍ່ແຕນ",
    toEn: "Boten Border",
    fromLat: 19.89,
    fromLng: 102.13,
    toLat: 21.15,
    toLng: 101.67,
    distance: "342 km",
    mineralLo: "ທອງຄຳ",
    mineralEn: "Gold",
    trucksActive: 6,
    dailyVolume: "200 ໂຕນ",
    monthlyVolume: "6,000 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ພູຄຳ",
        nameEn: "Phu Kham Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ຫຼວງນ້ຳທາ",
        nameEn: "Luang Namtha Checkpoint",
        status: "active",
      },
      { nameLo: "ຈຸດກວດ ບໍ່ແຕນ", nameEn: "Boten Checkpoint", status: "closed" },
    ],
    roadCondition: "fair",
    permitRequired: true,
    permitStatus: "approved",
    maxWeightLimit: "30 ໂຕນ",
    avgTripTime: "8 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ລາວ-ຈີນ ມາຍນິງ",
    operatorCompanyEn: "Lao-China Mining Co.",
    licenseNumber: "TR-2024-003",
    licenseExpiry: "2027-03-15",
    routeType: "export",
  },
  {
    id: 4,
    fromLo: "ບໍ່ແຮ່ ບ້ານຫ້ວຍຊາຍ",
    fromEn: "Ban Houayxai Mine",
    toLo: "ດ່ານສະຫວັນນະເຂດ",
    toEn: "Savannakhet Border",
    fromLat: 19.45,
    fromLng: 103.6,
    toLat: 16.55,
    toLng: 104.75,
    distance: "198 km",
    mineralLo: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    trucksActive: 0,
    dailyVolume: "0 ໂຕນ",
    monthlyVolume: "0 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ຫ້ວຍຊາຍ",
        nameEn: "Houayxay Checkpoint",
        status: "closed",
      },
      {
        nameLo: "ຈຸດກວດ ສະຫວັນນະເຂດ",
        nameEn: "Savannakhet Checkpoint",
        status: "closed",
      },
    ],
    roadCondition: "poor",
    permitRequired: true,
    permitStatus: "pending",
    maxWeightLimit: "25 ໂຕນ",
    avgTripTime: "5.5 ຊົ່ວໂມງ",
    status: "maintenance",
    operatorCompanyLo: "ບໍລິສັດ ສະຫວັນ ມາຍນິງ",
    operatorCompanyEn: "Savan Mining Co.",
    licenseNumber: "TR-2024-004",
    licenseExpiry: "2025-01-31",
    routeType: "export",
  },
  {
    id: 5,
    fromLo: "ບໍ່ແຮ່ ນ້ຳງື່ມ",
    fromEn: "Nam Ngum Mine",
    toLo: "ດ່ານບໍ່ແຕນ",
    toEn: "Boten Border",
    fromLat: 18.6,
    fromLng: 102.55,
    toLat: 21.15,
    toLng: 101.67,
    distance: "420 km",
    mineralLo: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    trucksActive: 15,
    dailyVolume: "680 ໂຕນ",
    monthlyVolume: "20,400 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ນ້ຳງື່ມ",
        nameEn: "Nam Ngum Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ວັງວຽງ",
        nameEn: "Vang Vieng Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ຫຼວງພະບາງ",
        nameEn: "Luang Prabang Checkpoint",
        status: "active",
      },
      { nameLo: "ຈຸດກວດ ບໍ່ແຕນ", nameEn: "Boten Checkpoint", status: "active" },
    ],
    roadCondition: "good",
    permitRequired: true,
    permitStatus: "approved",
    maxWeightLimit: "45 ໂຕນ",
    avgTripTime: "10 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ລາວ ໂຄລ ມາຍນິງ",
    operatorCompanyEn: "Lao Coal Mining Ltd.",
    licenseNumber: "TR-2024-005",
    licenseExpiry: "2028-09-30",
    routeType: "export",
  },
  {
    id: 6,
    fromLo: "ບໍ່ແຮ່ ນາກາຍ",
    fromEn: "Nakai Mine",
    toLo: "ທ່າເຮືອທ່າແຂກ",
    toEn: "Thakhek Port",
    fromLat: 17.72,
    fromLng: 105.12,
    toLat: 17.4,
    toLng: 104.8,
    distance: "89 km",
    mineralLo: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    trucksActive: 4,
    dailyVolume: "120 ໂຕນ",
    monthlyVolume: "3,600 ໂຕນ",
    checkpoints: [
      { nameLo: "ຈຸດກວດ ນາກາຍ", nameEn: "Nakai Checkpoint", status: "active" },
      {
        nameLo: "ຈຸດກວດ ທ່າແຂກ",
        nameEn: "Thakhek Checkpoint",
        status: "active",
      },
    ],
    roadCondition: "fair",
    permitRequired: false,
    permitStatus: "approved",
    maxWeightLimit: "30 ໂຕນ",
    avgTripTime: "2.5 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ນາກາຍ ທິນ",
    operatorCompanyEn: "Nakai Tin Co.",
    licenseNumber: "TR-2024-006",
    licenseExpiry: "2026-04-15",
    routeType: "domestic",
  },
  {
    id: 7,
    fromLo: "ບໍ່ແຮ່ ຫີນບູນ",
    fromEn: "Hinboun Mine",
    toLo: "ໂຮງງານ ວຽງຈັນ",
    toEn: "Vientiane Factory",
    fromLat: 17.95,
    fromLng: 104.8,
    toLat: 17.96,
    toLng: 102.63,
    distance: "310 km",
    mineralLo: "ຫີນກາວ",
    mineralEn: "Gypsum",
    trucksActive: 5,
    dailyVolume: "250 ໂຕນ",
    monthlyVolume: "7,500 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ຫີນບູນ",
        nameEn: "Hinboun Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ປາກຊັນ",
        nameEn: "Paksan Checkpoint",
        status: "active",
      },
    ],
    roadCondition: "good",
    permitRequired: false,
    permitStatus: "approved",
    maxWeightLimit: "35 ໂຕນ",
    avgTripTime: "7 ຊົ່ວໂມງ",
    status: "active",
    operatorCompanyLo: "ບໍລິສັດ ຫີນບູນ ຈຳກັດ",
    operatorCompanyEn: "Hinboun Ltd.",
    licenseNumber: "TR-2024-007",
    licenseExpiry: "2027-11-30",
    routeType: "domestic",
  },
];

const checkpointData: CheckpointItem[] = [
  {
    id: 1,
    nameLo: "ດ່ານບໍ່ແຕນ",
    nameEn: "Boten Border Gate",
    provinceLo: "ຫຼວງນ້ຳທາ",
    provinceEn: "Luang Namtha",
    countryLo: "ຈີນ",
    countryEn: "China",
    typeLo: "ດ່ານບົກ",
    typeEn: "Land",
    status: "open",
    volume: 125400,
    permits: 342,
    value: 89500000,
    lat: 21.15,
    lng: 101.67,
  },
  {
    id: 2,
    nameLo: "ດ່ານລາວບາວ",
    nameEn: "Lao Bao Border Gate",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    countryLo: "ຫວຽດນາມ",
    countryEn: "Vietnam",
    typeLo: "ດ່ານບົກ",
    typeEn: "Land",
    status: "open",
    volume: 89200,
    permits: 256,
    value: 62400000,
    lat: 16.63,
    lng: 106.6,
  },
  {
    id: 3,
    nameLo: "ດ່ານສະຫວັນນະເຂດ",
    nameEn: "Savannakhet Border Gate",
    provinceLo: "ສະຫວັນນະເຂດ",
    provinceEn: "Savannakhet",
    countryLo: "ໄທ",
    countryEn: "Thailand",
    typeLo: "ດ່ານບົກ",
    typeEn: "Land",
    status: "open",
    volume: 72500,
    permits: 198,
    value: 51200000,
    lat: 16.55,
    lng: 104.75,
  },
  {
    id: 4,
    nameLo: "ທ່າເຮືອທ່າແຂກ",
    nameEn: "Thakhek Port",
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammouane",
    countryLo: "ຫຼາຍປະເທດ",
    countryEn: "Multiple",
    typeLo: "ທ່າເຮືອ",
    typeEn: "Port",
    status: "open",
    volume: 61400,
    permits: 246,
    value: 43800000,
    lat: 17.4,
    lng: 104.8,
  },
  {
    id: 5,
    nameLo: "ດ່ານນ້ຳພາວ",
    nameEn: "Nam Phao Border Gate",
    provinceLo: "ບໍລິຄຳໄຊ",
    provinceEn: "Bolikhamxai",
    countryLo: "ຫວຽດນາມ",
    countryEn: "Vietnam",
    typeLo: "ດ່ານບົກ",
    typeEn: "Land",
    status: "closed",
    volume: 0,
    permits: 0,
    value: 0,
    lat: 18.38,
    lng: 105.75,
  },
];

const LAOS_CENTER: [number, number] = [18.5, 103.5];
const LAOS_ZOOM = 7;

const LAYER_CONFIG: {
  key: LayerKey;
  icon: typeof GemIcon;
  color: string;
  markerColor: string;
}[] = [
  {
    key: "concessions",
    icon: FactoryIcon,
    color: "#4f46e5",
    markerColor: "#4f46e5",
  },
  { key: "routes", icon: RouteIcon, color: "#d97706", markerColor: "#d97706" },
  {
    key: "checkpoints",
    icon: LandmarkIcon,
    color: "#dc2626",
    markerColor: "#dc2626",
  },
];

const LAYER_LABELS: Record<LayerKey, { lo: string; en: string }> = {
  minerals: { lo: "ແຜນທີ່ແຮ່ທາດ", en: "Mineral Resources" },
  concessions: { lo: "ໂຄງການສຳປະທານ", en: "Concession Projects" },
  mines: { lo: "ບໍ່ແຮ່", en: "Mining Sites" },
  routes: { lo: "ເສັ້ນທາງຂົນສົ່ງ", en: "Transport Routes" },
  checkpoints: { lo: "ດ່ານສົ່ງອອກ", en: "Export Checkpoints" },
};

function getStatusBadge(
  status: string,
): "default" | "secondary" | "destructive" {
  if (status === "active" || status === "open" || status === "approved")
    return "default";
  if (status === "paused" || status === "pending" || status === "maintenance")
    return "secondary";
  return "destructive";
}

// Status chip colors: active → green, paused → orange, expired → red.
// Reuses getStatusBadge's categorization so open/approved read green and
// closed/suspended read red too. Passed via Badge className (tailwind-merge
// wins over the variant's bg/text).
function getStatusChipClass(status: string): string {
  const tone = getStatusBadge(status);
  if (tone === "default")
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
  if (tone === "secondary")
    return "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300";
  return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
}

function getStatusLabel(status: string, lang: "lo" | "en"): string {
  const map: Record<string, { lo: string; en: string }> = {
    active: { lo: "ດຳເນີນງານ", en: "Active" },
    paused: { lo: "ຢຸດຊົ່ວຄາວ", en: "Paused" },
    expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
    closed: { lo: "ປິດ", en: "Closed" },
    open: { lo: "ເປີດ", en: "Open" },
    suspended: { lo: "ໂຈະ", en: "Suspended" },
    maintenance: { lo: "ບຳລຸງຮັກສາ", en: "Maintenance" },
    compliant: { lo: "ປະຕິບັດຕາມ", en: "Compliant" },
    warning: { lo: "ເຕືອນ", en: "Warning" },
    "non-compliant": { lo: "ບໍ່ປະຕິບັດຕາມ", en: "Non-Compliant" },
  };
  return (map[status] || { lo: status, en: status })[lang];
}

function getRoadConditionLabel(cond: string, lang: "lo" | "en") {
  const m: Record<string, { lo: string; en: string }> = {
    good: { lo: "ດີ", en: "Good" },
    fair: { lo: "ປານກາງ", en: "Fair" },
    poor: { lo: "ທຸລະ", en: "Poor" },
  };
  return (m[cond] || { lo: cond, en: cond })[lang];
}

function FlyToMarker({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 10, { duration: 0.8 });
  }, [lat, lng, map]);
  return null;
}

// Leaflet measures its container ONCE on mount. When the map initialises
// while the layout is still settling (route transition, sidebar animating,
// flex column not yet sized) the computed size is wrong and the viewport
// renders as a mostly-blank pane with a few offset tiles. Re-measure after
// mount and again on every container resize.
function MapAutoResize() {
  const map = useMap();
  useEffect(() => {
    const t = window.setTimeout(() => map.invalidateSize(), 150);
    const el = map.getContainer().parentElement ?? map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
  }, [map]);
  return null;
}

function InfoRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon?: typeof MapPinIcon;
}) {
  return (
    <div className="flex items-start gap-2 py-1.5">
      {Icon && (
        <Icon className="w-3.5 h-3.5 text-[#4f46e5] mt-0.5 flex-shrink-0" />
      )}
      <div className="min-w-0">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        <div className="text-sm font-medium text-gray-800">{value}</div>
      </div>
    </div>
  );
}

function DetailSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof MapPinIcon;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden mb-3">
      <button
        className="flex items-center gap-2 w-full px-3 py-2 bg-gray-50 text-left"
        onClick={() => setOpen(!open)}
        data-testid={`section-toggle-${title}`}
      >
        <Icon className="w-4 h-4 text-[#4f46e5]" />
        <span className="text-xs font-semibold text-gray-700 flex-1">
          {title}
        </span>
        {open ? (
          <ChevronDownIcon className="w-3.5 h-3.5 text-gray-400" />
        ) : (
          <ChevronRightIcon className="w-3.5 h-3.5 text-gray-400" />
        )}
      </button>
      {open && <div className="px-3 py-2">{children}</div>}
    </div>
  );
}

function MineralResourceDetail({
  item,
  lang,
}: {
  item: MineralResource;
  lang: "lo" | "en";
}) {
  return (
    <>
      <DetailSection title={t(i18n.generalInfo, lang)} icon={InfoIcon}>
        <InfoRow
          label={t(i18n.mineralType, lang)}
          value={lang === "lo" ? item.mineralLo : item.mineralEn}
          icon={GemIcon}
        />
        <InfoRow
          label={t(i18n.resourceArea, lang)}
          value={lang === "lo" ? item.areaLo : item.areaEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.province, lang)}
          value={lang === "lo" ? item.provinceLo : item.provinceEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.estimatedReserve, lang)}
          value={item.estimatedReserve}
          icon={DatabaseIcon}
        />
        <InfoRow
          label={t(i18n.coordinates, lang)}
          value={`${item.lat.toFixed(4)}°N, ${item.lng.toFixed(4)}°E`}
          icon={NavigationIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.geologicalData, lang)} icon={MountainIcon}>
        <div className="text-sm text-gray-700">
          {lang === "lo" ? item.geologicalDataLo : item.geologicalDataEn}
        </div>
      </DetailSection>
    </>
  );
}

function ConcessionDetail({
  item,
  lang,
}: {
  item: ConcessionItem;
  lang: "lo" | "en";
}) {
  const hasContractInfo = Boolean(
    item.contractStart || item.contractEnd || item.investmentAmount,
  );
  const hasProductionInfo = Boolean(
    item.mineralReserves ||
      item.annualProduction ||
      item.workersCount > 0 ||
      item.equipmentCount > 0,
  );
  const hasComplianceInfo = Boolean(item.lastInspection || item.violationsCount);
  const locationLabel = item.hasCoordinates
    ? `${item.lat.toFixed(4)}°N, ${item.lng.toFixed(4)}°E`
    : item.hasPolygon
      ? lang === "lo"
        ? "ມີຂອບເຂດ polygon"
        : "Polygon boundary available"
      : lang === "lo"
        ? "ບໍ່ມີພິກັດ"
        : "No map data";

  return (
    <>
      <DetailSection title={t(i18n.generalInfo, lang)} icon={InfoIcon}>
        <InfoRow
          label={t(i18n.company, lang)}
          value={lang === "lo" ? item.companyLo : item.companyEn}
          icon={FactoryIcon}
        />
        <InfoRow
          label={t(i18n.mineralType, lang)}
          value={lang === "lo" ? item.mineralLo : item.mineralEn}
          icon={GemIcon}
        />
        <InfoRow
          label={t(i18n.province, lang)}
          value={lang === "lo" ? item.provinceLo : item.provinceEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.area, lang)}
          value={`${item.area.toLocaleString()} ${t(i18n.ha, lang)}`}
          icon={RulerIcon}
        />
        {item.licenseNumber && (
          <InfoRow
            label={t(i18n.licenseNumber, lang)}
            value={item.licenseNumber}
            icon={ShieldCheckIcon}
          />
        )}
        <InfoRow
          label={t(i18n.stage, lang)}
          value={lang === "lo" ? item.stageLo : item.stageEn}
          icon={ActivityIcon}
        />
        {item.director && (
          <InfoRow
            label={t(i18n.director, lang)}
            value={item.director}
            icon={UsersIcon}
          />
        )}
        <InfoRow
          label={t(i18n.coordinates, lang)}
          value={locationLabel}
          icon={NavigationIcon}
        />
      </DetailSection>
      {hasContractInfo && (
        <DetailSection title={t(i18n.contractInfo, lang)} icon={CalendarIcon}>
          {item.contractStart && (
            <InfoRow
              label={t(i18n.contractStart, lang)}
              value={item.contractStart}
              icon={CalendarIcon}
            />
          )}
          {item.contractEnd && (
            <InfoRow
              label={t(i18n.contractEnd, lang)}
              value={item.contractEnd}
              icon={CalendarIcon}
            />
          )}
          {item.investmentAmount && (
            <InfoRow
              label={t(i18n.investmentAmount, lang)}
              value={item.investmentAmount}
              icon={DollarSignIcon}
            />
          )}
        </DetailSection>
      )}
      {hasProductionInfo && (
        <DetailSection title={t(i18n.productionInfo, lang)} icon={PickaxeIcon}>
          {item.mineralReserves && (
            <InfoRow
              label={t(i18n.mineralReserves, lang)}
              value={item.mineralReserves}
              icon={DatabaseIcon}
            />
          )}
          {item.annualProduction && (
            <InfoRow
              label={t(i18n.annualProduction, lang)}
              value={item.annualProduction}
              icon={ActivityIcon}
            />
          )}
          {item.workersCount > 0 && (
            <InfoRow
              label={t(i18n.workersCount, lang)}
              value={item.workersCount.toLocaleString()}
              icon={UsersIcon}
            />
          )}
          {item.equipmentCount > 0 && (
            <InfoRow
              label={t(i18n.equipmentCount, lang)}
              value={item.equipmentCount}
              icon={WrenchIcon}
            />
          )}
        </DetailSection>
      )}
      {hasComplianceInfo && (
        <DetailSection
          title={t(i18n.complianceInfo, lang)}
          icon={ShieldCheckIcon}
        >
          {item.lastInspection && (
            <InfoRow
              label={t(i18n.lastInspection, lang)}
              value={item.lastInspection}
              icon={CalendarIcon}
            />
          )}
          {item.violationsCount > 0 && (
            <InfoRow
              label={t(i18n.violationsCount, lang)}
              value={item.violationsCount}
              icon={ShieldIcon}
            />
          )}
        </DetailSection>
      )}
    </>
  );
}

function MineDetailPanel({
  item,
  lang,
}: {
  item: MineDetail;
  lang: "lo" | "en";
}) {
  return (
    <>
      <DetailSection title={t(i18n.generalInfo, lang)} icon={InfoIcon}>
        <InfoRow
          label={t(i18n.mineType, lang)}
          value={lang === "lo" ? item.typeLo : item.typeEn}
          icon={MountainIcon}
        />
        <InfoRow
          label={t(i18n.province, lang)}
          value={`${lang === "lo" ? item.provinceLo : item.provinceEn}, ${lang === "lo" ? item.districtLo : item.districtEn}`}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.company, lang)}
          value={
            lang === "lo" ? item.concessionCompanyLo : item.concessionCompanyEn
          }
          icon={FactoryIcon}
        />
        <InfoRow
          label={t(i18n.elevation, lang)}
          value={item.elevation}
          icon={MountainIcon}
        />
        <InfoRow
          label={t(i18n.depth, lang)}
          value={item.depth}
          icon={MountainIcon}
        />
        <InfoRow
          label={t(i18n.coordinates, lang)}
          value={`${item.lat.toFixed(4)}°N, ${item.lng.toFixed(4)}°E`}
          icon={NavigationIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.productionInfo, lang)} icon={PickaxeIcon}>
        <InfoRow
          label={t(i18n.productionCapacity, lang)}
          value={item.productionCapacity}
          icon={ActivityIcon}
        />
        <InfoRow
          label={t(i18n.currentOutput, lang)}
          value={item.currentOutput}
          icon={ActivityIcon}
        />
        <InfoRow
          label={t(i18n.utilization, lang)}
          value={`${item.utilizationPct}%`}
          icon={ActivityIcon}
        />
        <div className="py-1.5">
          <div className="text-[11px] text-muted-foreground mb-1">
            {t(i18n.mineralType, lang)}
          </div>
          <div className="flex gap-1 flex-wrap">
            {(lang === "lo"
              ? item.mineralsExtractedLo
              : item.mineralsExtractedEn
            ).map((m, i) => (
              <Badge key={i} variant="secondary">
                {m}
              </Badge>
            ))}
          </div>
        </div>
      </DetailSection>
      <DetailSection title={t(i18n.workforceInfo, lang)} icon={UsersIcon}>
        <InfoRow
          label={t(i18n.workersCount, lang)}
          value={item.totalWorkers.toLocaleString()}
          icon={UsersIcon}
        />
        <InfoRow
          label={t(i18n.laoWorkers, lang)}
          value={item.laoWorkers.toLocaleString()}
          icon={UsersIcon}
        />
        <InfoRow
          label={t(i18n.foreignWorkers, lang)}
          value={item.foreignWorkers.toLocaleString()}
          icon={UsersIcon}
        />
        <InfoRow
          label={t(i18n.safetyIncidents, lang)}
          value={item.safetyIncidents}
          icon={ShieldIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.equipmentInfo, lang)} icon={WrenchIcon}>
        <InfoRow
          label={t(i18n.equipmentCount, lang)}
          value={item.equipmentCount}
          icon={WrenchIcon}
        />
        <InfoRow
          label={t(i18n.utilization, lang)}
          value={`${item.equipmentUtilization}%`}
          icon={ActivityIcon}
        />
        <div className="py-1.5">
          <div className="text-[11px] text-muted-foreground mb-1">
            {lang === "lo" ? "ປະເພດອຸປະກອນ" : "Equipment Types"}
          </div>
          <div className="flex gap-1 flex-wrap">
            {(lang === "lo"
              ? item.equipmentTypesLo
              : item.equipmentTypesEn
            ).map((eq, i) => (
              <Badge key={i} variant="secondary">
                {eq}
              </Badge>
            ))}
          </div>
        </div>
      </DetailSection>
      <DetailSection
        title={t(i18n.complianceInfo, lang)}
        icon={ShieldCheckIcon}
      >
        <InfoRow
          label={t(i18n.safetyRating, lang)}
          value={item.safetyRating}
          icon={ShieldIcon}
        />
        <InfoRow
          label={t(i18n.environmentalGrade, lang)}
          value={item.environmentalGrade}
          icon={ShieldCheckIcon}
        />
        <InfoRow
          label={t(i18n.lastInspection, lang)}
          value={item.lastInspection}
          icon={CalendarIcon}
        />
        <InfoRow
          label={t(i18n.licenseExpiry, lang)}
          value={item.licenseExpiry}
          icon={CalendarIcon}
        />
        <InfoRow
          label={t(i18n.violationsCount, lang)}
          value={item.violations}
          icon={ShieldIcon}
        />
      </DetailSection>
    </>
  );
}

function RouteDetailPanel({
  item,
  lang,
}: {
  item: RouteItem;
  lang: "lo" | "en";
}) {
  return (
    <>
      <DetailSection title={t(i18n.routeInfo, lang)} icon={RouteIcon}>
        <InfoRow
          label={t(i18n.from, lang)}
          value={lang === "lo" ? item.fromLo : item.fromEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.to, lang)}
          value={lang === "lo" ? item.toLo : item.toEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.distance, lang)}
          value={item.distance}
          icon={RulerIcon}
        />
        <InfoRow
          label={t(i18n.mineralType, lang)}
          value={lang === "lo" ? item.mineralLo : item.mineralEn}
          icon={GemIcon}
        />
        <InfoRow
          label={t(i18n.roadCondition, lang)}
          value={getRoadConditionLabel(item.roadCondition, lang)}
          icon={RouteIcon}
        />
        <InfoRow
          label={t(i18n.maxWeight, lang)}
          value={item.maxWeightLimit}
          icon={TruckIcon}
        />
        <InfoRow
          label={t(i18n.avgTripTime, lang)}
          value={item.avgTripTime}
          icon={CalendarIcon}
        />
        <InfoRow
          label={t(i18n.routeType, lang)}
          value={
            item.routeType === "export"
              ? t(i18n.exportRoute, lang)
              : t(i18n.domesticRoute, lang)
          }
          icon={GlobeIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.productionInfo, lang)} icon={TruckIcon}>
        <InfoRow
          label={t(i18n.trucksActive, lang)}
          value={item.trucksActive}
          icon={TruckIcon}
        />
        <InfoRow
          label={t(i18n.dailyVolume, lang)}
          value={item.dailyVolume}
          icon={PackageIcon}
        />
        <InfoRow
          label={t(i18n.monthlyVolume, lang)}
          value={item.monthlyVolume}
          icon={PackageIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.contractInfo, lang)} icon={ShieldCheckIcon}>
        <InfoRow
          label={t(i18n.operatorCompany, lang)}
          value={
            lang === "lo" ? item.operatorCompanyLo : item.operatorCompanyEn
          }
          icon={FactoryIcon}
        />
        <InfoRow
          label={t(i18n.licenseNumber, lang)}
          value={item.licenseNumber}
          icon={ShieldCheckIcon}
        />
        <InfoRow
          label={t(i18n.licenseExpiry, lang)}
          value={item.licenseExpiry}
          icon={CalendarIcon}
        />
        <div className="flex items-center gap-2 py-1.5">
          <span className="text-[11px] text-muted-foreground">
            {t(i18n.permitStatus, lang)}
          </span>
          <Badge variant={getStatusBadge(item.permitStatus)}>
            {getStatusLabel(item.permitStatus, lang)}
          </Badge>
        </div>
      </DetailSection>
      <DetailSection title={t(i18n.checkpoints, lang)} icon={LandmarkIcon}>
        {item.checkpoints.map((cp, i) => (
          <div
            key={i}
            className="flex items-center justify-between py-1 border-b border-gray-50 last:border-0"
          >
            <span className="text-sm text-gray-700">
              {lang === "lo" ? cp.nameLo : cp.nameEn}
            </span>
            <Badge variant={getStatusBadge(cp.status)}>
              {getStatusLabel(cp.status, lang)}
            </Badge>
          </div>
        ))}
      </DetailSection>
    </>
  );
}

function CheckpointDetailPanel({
  item,
  lang,
}: {
  item: CheckpointItem;
  lang: "lo" | "en";
}) {
  return (
    <>
      <DetailSection title={t(i18n.checkpointInfo, lang)} icon={LandmarkIcon}>
        <InfoRow
          label={t(i18n.checkpointType, lang)}
          value={lang === "lo" ? item.typeLo : item.typeEn}
          icon={LandmarkIcon}
        />
        <InfoRow
          label={t(i18n.province, lang)}
          value={lang === "lo" ? item.provinceLo : item.provinceEn}
          icon={MapPinIcon}
        />
        <InfoRow
          label={t(i18n.destination, lang)}
          value={lang === "lo" ? item.countryLo : item.countryEn}
          icon={GlobeIcon}
        />
        <InfoRow
          label={t(i18n.coordinates, lang)}
          value={`${item.lat.toFixed(4)}°N, ${item.lng.toFixed(4)}°E`}
          icon={NavigationIcon}
        />
      </DetailSection>
      <DetailSection title={t(i18n.productionInfo, lang)} icon={PackageIcon}>
        <InfoRow
          label={t(i18n.volume, lang)}
          value={item.volume.toLocaleString()}
          icon={PackageIcon}
        />
        <InfoRow
          label={t(i18n.permits, lang)}
          value={item.permits}
          icon={ShieldCheckIcon}
        />
        <InfoRow
          label={t(i18n.value, lang)}
          value={`$${(item.value / 1000000).toFixed(1)}M`}
          icon={DollarSignIcon}
        />
      </DetailSection>
    </>
  );
}

const BIM_MINES = [
  { id: "BIM-001", nameLo: "ບໍ່ ພູເບ້ຍ — Block A", nameEn: "Phu Bia Mine — Block A", droneVol: 12450, declaredMT: 12200, type: "open_pit" as const },
  { id: "BIM-002", nameLo: "ບໍ່ ລາວ ໂກນ", nameEn: "Lao Gold Mine", droneVol: 8340, declaredMT: 8100, type: "shaft" as const },
  { id: "BIM-003", nameLo: "ສາງ ຊຳເໜືອ", nameEn: "Xieng Khouang Storage", droneVol: 5880, declaredMT: 5200, type: "stockpile" as const },
];

function BIMDigitalTwinPanel({ lang }: { lang: "lo" | "en" }) {
  const [open, setOpen] = useState(false);
  const [activeMine, setActiveMine] = useState(BIM_MINES[0].id);
  const mine = BIM_MINES.find(m => m.id === activeMine) || BIM_MINES[0];
  const diff = mine.droneVol - mine.declaredMT;
  const diffPct = ((Math.abs(diff) / mine.declaredMT) * 100).toFixed(1);
  const balanced = Math.abs(diff) / mine.declaredMT <= 0.05;
  const lo = lang === "lo";

  return (
    <div className="border-t border-gray-100 flex-shrink-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full px-3 py-2.5 hover:bg-gray-50 transition-colors"
      >
        <div className="w-5 h-5 rounded bg-[#7c3aed] flex items-center justify-center shrink-0">
          <GlobeIcon className="w-3 h-3 text-white" />
        </div>
        <span className="text-xs font-bold text-gray-700 flex-1 text-left">
          {lo ? "BIM & Digital Twin" : "BIM & Digital Twin"}
        </span>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#f5f3ff] text-[#7c3aed]">
          {lo ? "ໂດຣນ" : "Drone"}
        </span>
        <ChevronDownIcon className={`w-3.5 h-3.5 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-3">
          <p className="text-[9px] text-gray-400">
            {lo ? "ກວດສອບ Volume ຈາກ Drone ທຽບ ໃບກຳກັບ" : "Drone volume scan vs declared weight balance"}
          </p>
          {/* Mine selector */}
          <div className="flex flex-col gap-1">
            {BIM_MINES.map(m => (
              <button key={m.id} onClick={() => setActiveMine(m.id)} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${activeMine === m.id ? "bg-[#f5f3ff] border border-[#ddd6fe]" : "hover:bg-gray-50"}`}>
                <div className={`w-2 h-2 rounded-full shrink-0 ${m.type === "open_pit" ? "bg-[#4f46e5]" : m.type === "shaft" ? "bg-[#7c3aed]" : "bg-[#0891b2]"}`} />
                <span className="text-[10px] font-semibold text-gray-700">{lo ? m.nameLo : m.nameEn}</span>
              </button>
            ))}
          </div>
          {/* BIM visualization card */}
          <div className="bg-[#f5f3ff] rounded-xl p-3 border border-[#ddd6fe]">
            {/* 3D BIM schematic (SVG) */}
            <div className="flex justify-center mb-2">
              <svg width="120" height="70" viewBox="0 0 120 70" className="drop-shadow">
                {/* Ground plane */}
                <ellipse cx="60" cy="58" rx="50" ry="10" fill="#c4b5fd" opacity="0.4" />
                {/* Pit walls */}
                <polygon points="20,55 60,15 100,55" fill="#7c3aed" opacity="0.15" />
                <polygon points="20,55 60,15 60,58 20,62" fill="#7c3aed" opacity="0.25" />
                <polygon points="100,55 60,15 60,58 100,62" fill="#7c3aed" opacity="0.35" />
                {/* Drone marker */}
                <circle cx="60" cy="10" r="5" fill="#4f46e5" opacity="0.8" />
                <line x1="55" y1="10" x2="60" y2="15" stroke="#4f46e5" strokeWidth="1" strokeDasharray="2,1" />
                <line x1="65" y1="10" x2="60" y2="15" stroke="#4f46e5" strokeWidth="1" strokeDasharray="2,1" />
                {/* Stock pile */}
                <ellipse cx="60" cy="50" rx="22" ry="6" fill="#f59e0b" opacity="0.6" />
                <polygon points="38,50 60,30 82,50" fill="#f59e0b" opacity="0.7" />
                {/* Labels */}
                <text x="60" y="8" textAnchor="middle" fontSize="5" fill="#4f46e5" fontWeight="bold">DRONE</text>
              </svg>
            </div>
            <p className="text-[9px] text-[#7c3aed] font-bold text-center uppercase mb-2">{lo ? "ການສຮ້ານ BIM — ໜ້າບໍ່" : "BIM Visualization — Mine Face"}</p>
            {/* Comparison numbers */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-white dark:bg-[#1a1d2e] rounded-lg p-2 border border-[#ddd6fe]">
                <p className="text-[8px] text-[#94a3b8] uppercase">{lo ? "Drone Volume" : "Drone Volume"}</p>
                <p className="text-sm font-extrabold text-[#7c3aed] tabular-nums">{mine.droneVol.toLocaleString()}</p>
                <p className="text-[8px] text-[#94a3b8]">m³</p>
              </div>
              <div className="bg-white dark:bg-[#1a1d2e] rounded-lg p-2 border border-[#ddd6fe]">
                <p className="text-[8px] text-[#94a3b8] uppercase">{lo ? "ໃບກຳກັບ MT" : "Declared MT"}</p>
                <p className="text-sm font-extrabold text-[#4f46e5] tabular-nums">{mine.declaredMT.toLocaleString()}</p>
                <p className="text-[8px] text-[#94a3b8]">MT</p>
              </div>
            </div>
            <div className={`mt-2 flex items-center gap-1.5 p-1.5 rounded-lg ${balanced ? "bg-[#dcfce7] border border-[#86efac]" : "bg-orange-50 border border-orange-200"}`}>
              {balanced
                ? <CheckIcon className="w-3 h-3 text-[#16a34a] shrink-0" />
                : <ActivityIcon className="w-3 h-3 text-orange-500 shrink-0" />}
              <p className={`text-[9px] font-bold ${balanced ? "text-[#16a34a]" : "text-orange-700"}`}>
                {balanced
                  ? (lo ? `ສ້ວງ ${diffPct}% — ສ່ວຽງ OK` : `Variance ${diffPct}% — balanced OK`)
                  : (lo ? `ສ່ວງ ${diffPct}% — ສ່ຽງບໍ່ສົມດຸນ!` : `Variance ${diffPct}% — stock imbalance!`)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * PORTAL-ONLY company scope. The portal field map must show ONLY the logged-in
 * company's concession areas, while the admin copy of this page shows every
 * company. We resolve the company from `/api/auth/profile` (falling back to
 * `/api/companies/:id`) and filter client-side — robust regardless of the
 * backend `MTS_SCOPE_BY_COMPANY` flag, which in test mode returns every
 * company's projects. Mirrors the proven scope logic in FieldMapsPage.
 */
type CompanyScope = {
  companyId: number | null;
  companyName: string;
  tin: string | null;
};

async function resolvePortalCompanyScope(): Promise<CompanyScope> {
  let companyId: number | null = null;
  let companyName = "";
  let tin: string | null = null;
  try {
    const pr = await fetch("/api/auth/profile", { credentials: "include" });
    const pj = await pr.json();
    const u = pj?.user ?? pj?.data ?? pj ?? {};
    companyId = u.companyId ?? u.company_id ?? null;
    companyName = u.companyName ?? u.company_name ?? "";
    tin = u.tin ?? null;
    if (companyId != null && (!tin || !companyName)) {
      const cr = await fetch(`/api/companies/${companyId}`, {
        credentials: "include",
      });
      const cj = await cr.json();
      const c = cj?.data ?? cj ?? {};
      tin = tin || c.tin || null;
      companyName =
        companyName ||
        c.nameLao ||
        c.name_lao ||
        c.companyName ||
        c.nameEnglish ||
        "";
    }
  } catch {
    /* ignore — fall back to unscoped */
  }
  return { companyId, companyName, tin };
}

function filterRowsToCompanyScope(rows: any[], scope: CompanyScope): any[] {
  const hasScope =
    scope.companyId != null || !!scope.tin || !!scope.companyName;
  if (!hasScope) return rows;
  return rows.filter((p: any) => {
    if (
      scope.companyId != null &&
      Number(p.companyId ?? p.company_id) === Number(scope.companyId)
    )
      return true;
    if (scope.tin && p.tin === scope.tin) return true;
    if (
      scope.companyName &&
      (p.companyName === scope.companyName || p.nameLao === scope.companyName)
    )
      return true;
    return false;
  });
}


export function ConcessionMapPage({
  isEmbedded = false,
}: {
  isEmbedded?: boolean;
}) {
  const { language } = useLanguage();
  const { label: stageLabel } = useProjectStages();
  const lang = language as "lo" | "en";

  const [search, setSearch] = useState("");
  const [filterProvince, setFilterProvince] = useState("");
  const [filterMineral, setFilterMineral] = useState("");
  const [filterStage, setFilterStage] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<ConcessionStatusFilter>("all");
  const [spatialFilter, setSpatialFilter] =
    useState<ConcessionSpatialFilter>("all");
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    minerals: false,
    concessions: true,
    mines: false,
    routes: false,
    checkpoints: false,
  });
  const [tileMode, setTileMode] = useState<MapTileMode>("standard");
  const [showTilePicker, setShowTilePicker] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DetailTarget | null>(null);
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const mapRef = useRef<any>(null);

  // ── Real concession data from DB (for polygons + lat/lng) ─────
  const [realConcessions, setRealConcessions] = useState<
    {
      id: number;
      tin: string;
      companyName: string;
      province: string;
      district: string;
      mineralType: string;
      area: number;
      activity: string;
      signDate: string;
      endDate: string;
      projectValue: number;
      currency: string;
      rentRatePerHa: number;
      description: string;
      latitude: number | null;
      longitude: number | null;
      polygon: [number, number][] | null;
      hasCoordinates: boolean;
      hasPolygon: boolean;
      hasSpatialData: boolean;
    }[]
  >([]);

  useEffect(() => {
    let cancelled = false;

    // Both boundary stores hold GeoJSON { type:"Polygon", coordinates:[[[lng,lat],...]] }:
    //   • concession_projects.polygon column — canonical, drawn in the project editor
    //   • system_config `concession_polygon:<id>` — legacy /field-maps drawings
    // Convert either to a Leaflet ring [lat,lng][] (drop the closing vertex, swap
    // each [lng,lat] pair). Legacy rows that already store a raw Leaflet array
    // pass through unchanged.
    const toLeafletRing = (geo: any): [number, number][] | null => {
      if (Array.isArray(geo))
        return geo.length >= 3 ? (geo as [number, number][]) : null;
      const ring = geo?.coordinates?.[0];
      if (!Array.isArray(ring) || ring.length < 3) return null;
      return ring
        .slice(0, -1)
        .map((pt: [number, number]) => [pt[1], pt[0]] as [number, number]);
    };

    (async () => {
      try {
        // Fetch every page in parallel — the API caps pageSize at 100 and
        // there are >100 projects, so the old single fetch (default pageSize
        // 20) silently dropped most rows, including drawn boundaries.
        const rows: any[] = await fetchAllPages<any>(
          "/api/concession-projects",
        );

        // GIS shows only APPROVED projects (fail-closed): a draft/rejected/NULL
        // project must not surface its boundary on the map. approvalStatus ships
        // in the list payload; NULL/unknown is excluded.
        const approvedRows = rows.filter(
          (row: any) =>
            String(row?.approvalStatus ?? row?.approval_status ?? "") ===
            "approved",
        );
        rows.length = 0;
        rows.push(...approvedRows);

        // PORTAL-ONLY: keep only the logged-in company's concessions before
        // resolving boundaries (also avoids fetching polygons for other
        // companies). Admin shows every company; the company portal must not.
        const scoped = filterRowsToCompanyScope(
          rows,
          await resolvePortalCompanyScope(),
        );
        rows.length = 0;
        rows.push(...scoped);

        // Resolve each boundary: column first (ships in the list payload), then
        // fall back to the legacy system_config polygon so neither set vanishes.
        const polygons = await Promise.all(
          rows.map(async (row: any): Promise<[number, number][] | null> => {
            const fromColumn = toLeafletRing(row.polygon);
            if (fromColumn) return fromColumn;
            try {
              const r = await fetch(`/api/concessions/${row.id}/polygon`, {
                credentials: "include",
              });
              if (!r.ok) return null;
              const data: any = await r.json();
              return toLeafletRing(data?.polygon);
            } catch {
              return null;
            }
          }),
        );

        const normalized = rows.map((row: any, i: number) => {
          const latitude =
            row.latitude == null || row.latitude === ""
              ? null
              : Number(row.latitude);
          const longitude =
            row.longitude == null || row.longitude === ""
              ? null
              : Number(row.longitude);
          const hasCoordinates =
            latitude != null &&
            longitude != null &&
            Number.isFinite(latitude) &&
            Number.isFinite(longitude);
          const polygon = polygons[i];
          const hasPolygon = polygon != null && polygon.length >= 3;
          return {
            id: Number(row.id) || 0,
            tin: row.tin || "",
            companyName: row.companyName || "",
            province: row.province || "",
            district: row.district || "",
            mineralType: row.mineralType || "",
            area: Number(row.concessionArea) || 0,
            activity: row.activity || row.businessType || "",
            signDate: row.signDate || "",
            endDate: row.endDate || "",
            projectValue: Number(row.projectValue) || 0,
            currency: row.currency || "",
            rentRatePerHa: Number(row.rentRatePerHa) || 0,
            description: row.description || "",
            latitude: hasCoordinates ? latitude : null,
            longitude: hasCoordinates ? longitude : null,
            polygon,
            hasCoordinates,
            hasPolygon,
            hasSpatialData: hasCoordinates || hasPolygon,
          };
        });
        if (!cancelled) setRealConcessions(normalized);
      } catch {
        if (!cancelled) setRealConcessions([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const availableLayers = useMemo(
    () => LAYER_CONFIG.filter((config) => config.key === "concessions"),
    [],
  );

  const allProvinces = useMemo(() => {
    const set = new Set<string>();
    realConcessions.forEach((rc) => {
      if (rc.province) set.add(rc.province);
    });
    return [...set].sort();
  }, [realConcessions]);

  const mineralOptions = useMemo(() => {
    const set = new Set<string>();
    realConcessions.forEach((rc) => {
      splitMineralValues(rc.mineralType).forEach((mineral) => set.add(mineral));
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [realConcessions]);

  const stageOptions = useMemo(() => {
    const set = new Set<string>();
    realConcessions.forEach((rc) => {
      const activity = normalizeConcessionActivity(rc.activity);
      if (activity) set.add(activity);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [realConcessions]);

  const toggleLayer = (key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const matchesSearch = (text: string) => {
    if (!search) return true;
    return normalizeSearchText(text).includes(normalizeSearchText(search));
  };

  const matchesProvince = (provinceLo: string, provinceEn: string) => {
    if (!filterProvince) return true;
    return provinceLo === filterProvince || provinceEn === filterProvince;
  };

  const filteredMinerals = useMemo(() => [] as MineralResource[], []);
  const filteredMines = useMemo(() => [] as MineDetail[], []);
  const filteredRoutes = useMemo(() => [] as RouteItem[], []);
  const filteredCheckpoints = useMemo(() => [] as CheckpointItem[], []);

  const baseFilteredRealConcessions = useMemo(
    () =>
      realConcessions.filter((rc) => {
        const activity = normalizeConcessionActivity(rc.activity);
        if (search) {
          const q = normalizeSearchText(search);
          const text = normalizeSearchText(
            `${rc.companyName || ""} ${rc.province || ""} ${rc.district || ""} ${rc.mineralType || ""} ${activity}`,
          );
          if (!text.includes(q)) return false;
        }
        if (filterProvince && (rc.province || "") !== filterProvince)
          return false;
        if (filterMineral) {
          const minerals = splitMineralValues(rc.mineralType);
          if (
            !minerals.some((mineral) =>
              normalizeSearchText(mineral).includes(normalizeSearchText(filterMineral)),
            )
          ) {
            return false;
          }
        }
        if (filterStage && activity !== filterStage) return false;
        return true;
      }),
    [realConcessions, search, filterProvince, filterMineral, filterStage],
  );

  const baseFilteredConcessions = useMemo(
    () =>
      baseFilteredRealConcessions.map((rc) => {
        const minerals = splitMineralValues(rc.mineralType);
        const primaryMineral =
          minerals[0] || (lang === "lo" ? "ບໍ່ລະບຸ" : "Unknown");
        const stage = normalizeConcessionActivity(rc.activity);
        return {
          id: rc.id,
          companyLo: rc.companyName || rc.tin || `#${rc.id}`,
          companyEn: rc.companyName || rc.tin || `#${rc.id}`,
          mineralLo: primaryMineral,
          mineralEn: primaryMineral,
          mineralType: primaryMineral,
          provinceLo: rc.province || "",
          provinceEn: rc.province || "",
          area: rc.area || 0,
          contractStart: rc.signDate || "",
          contractEnd: rc.endDate || "",
          investmentAmount:
            rc.projectValue > 0
              ? `${rc.projectValue.toLocaleString()} ${rc.currency || "USD"}`
              : "",
          stageLo: stage,
          stageEn: stage,
          status: getConcessionStatus(rc.endDate, stage),
          director: "",
          mineralReserves: rc.description || "",
          workersCount: 0,
          annualProduction:
            rc.rentRatePerHa > 0
              ? `$${rc.rentRatePerHa.toLocaleString()}/ha`
              : "",
          environmentalStatus: "warning" as const,
          licenseNumber: "",
          lastInspection: "",
          violationsCount: 0,
          equipmentCount: 0,
          lat: rc.latitude ?? 0,
          lng: rc.longitude ?? 0,
          hasCoordinates: rc.hasCoordinates,
          hasPolygon: rc.hasPolygon,
          hasSpatialData: rc.hasSpatialData,
        };
      }),
    [baseFilteredRealConcessions, lang],
  );

  const statusCounts = useMemo(
    () => ({
      all: baseFilteredConcessions.length,
      active: baseFilteredConcessions.filter((c) => c.status === "active")
        .length,
      paused: baseFilteredConcessions.filter((c) => c.status === "paused")
        .length,
      expired: baseFilteredConcessions.filter((c) => c.status === "expired")
        .length,
    }),
    [baseFilteredConcessions],
  );

  const spatialCounts = useMemo(
    () => ({
      mapped: baseFilteredConcessions.filter((c) => c.hasSpatialData).length,
      unmapped: baseFilteredConcessions.filter((c) => !c.hasSpatialData)
        .length,
    }),
    [baseFilteredConcessions],
  );

  const filteredConcessions = useMemo(
    () =>
      baseFilteredConcessions.filter((c) => {
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        if (spatialFilter === "mapped" && !c.hasSpatialData) return false;
        if (spatialFilter === "unmapped" && c.hasSpatialData) return false;
        return true;
      }),
    [baseFilteredConcessions, statusFilter, spatialFilter],
  );

  const filteredConcessionIdSet = useMemo(
    () => new Set(filteredConcessions.map((c) => c.id)),
    [filteredConcessions],
  );

  const filteredRealConcessions = useMemo(
    () =>
      baseFilteredRealConcessions.filter((rc) => filteredConcessionIdSet.has(rc.id)),
    [baseFilteredRealConcessions, filteredConcessionIdSet],
  );

  const mappedConcessions = useMemo(
    () => filteredConcessions.filter((c) => c.hasSpatialData),
    [filteredConcessions],
  );

  const unmappedConcessions = useMemo(
    () => filteredConcessions.filter((c) => !c.hasSpatialData),
    [filteredConcessions],
  );

  const mapPointConcessions = useMemo(
    () => filteredConcessions.filter((c) => c.hasCoordinates),
    [filteredConcessions],
  );

  const mapPolygonConcessions = useMemo(
    () => filteredRealConcessions.filter((c) => c.hasPolygon),
    [filteredRealConcessions],
  );

  const totalItems = useMemo(() => {
    let count = 0;
    if (layers.concessions) count += filteredConcessions.length;
    return count;
  }, [filteredConcessions.length, layers.concessions]);

  const hasQuickFilters =
    filterStage || statusFilter !== "all" || spatialFilter !== "all";

  const selectItem = (
    target: DetailTarget,
    lat?: number | null,
    lng?: number | null,
  ) => {
    setDetailTarget(target);
    if (
      typeof lat === "number" &&
      typeof lng === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lng)
    ) {
      setFlyTarget({ lat, lng });
      return;
    }
    setFlyTarget(null);
  };

  const getDetailTitle = () => {
    if (!detailTarget) return "";
    switch (detailTarget.layer) {
      case "minerals":
        return lang === "lo"
          ? detailTarget.item.mineralLo
          : detailTarget.item.mineralEn;
      case "concessions":
        return lang === "lo"
          ? detailTarget.item.companyLo
          : detailTarget.item.companyEn;
      case "mines":
        return lang === "lo"
          ? detailTarget.item.nameLo
          : detailTarget.item.nameEn;
      case "routes":
        return `${lang === "lo" ? detailTarget.item.fromLo : detailTarget.item.fromEn} → ${lang === "lo" ? detailTarget.item.toLo : detailTarget.item.toEn}`;
      case "checkpoints":
        return lang === "lo"
          ? detailTarget.item.nameLo
          : detailTarget.item.nameEn;
    }
  };

  const getDetailStatus = () => {
    if (!detailTarget) return null;
    const item = detailTarget.item;
    if ("status" in item) {
      return { status: item.status as string };
    }
    return null;
  };

  const tileConfig = MAP_TILES[tileMode];

  return (
    <div
      className={`flex flex-col overflow-hidden ${isFullscreen ? "fixed inset-0 z-[9999]" : "w-full"}`}
      style={{ height: isFullscreen || !isEmbedded ? "100vh" : "100%" }}
      data-testid="digital-map-page"
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] border-b border-gray-200 dark:border-[#2d3348] px-4 py-2 z-[500]"
        style={{ marginTop: isFullscreen || isEmbedded ? "0px" : "64px" }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#4f46e5] flex items-center justify-center">
              <MapIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-800 dark:text-gray-100">
                {t(i18n.pageTitle, lang)}
              </h1>
              <p className="text-[10px] text-muted-foreground">
                {t(i18n.mapViewer, lang)}
              </p>
            </div>
          </div>

          <div className="flex-1 flex items-center gap-2 ml-4">
            <div className="relative flex-1 max-w-[280px]">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-[#2d3348] rounded-md bg-white dark:bg-[#1a1d2e] text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#4f46e5] focus:border-[#4f46e5]"
                placeholder={t(i18n.searchPlaceholder, lang)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-map-search"
              />
            </div>

            <SearchableDropdown
              className="w-36 shrink-0"
              value={filterProvince}
              onChange={setFilterProvince}
              options={[
                { value: "", label: t(i18n.allProvinces, lang) },
                ...allProvinces.map((p) => ({ value: p, label: p })),
              ]}
              data-testid="select-province-filter"
            />

            <SearchableDropdown
              className="w-36 shrink-0"
              value={filterMineral}
              onChange={setFilterMineral}
              options={[
                { value: "", label: t(i18n.allMinerals, lang) },
                ...mineralOptions.map((mineral) => ({
                  value: mineral,
                  label: getMineralLabel(mineral, lang),
                })),
              ]}
              data-testid="select-mineral-filter"
            />

            <SearchableDropdown
              className="w-36 shrink-0"
              value={filterStage}
              onChange={setFilterStage}
              options={[
                { value: "", label: t(i18n.allStages, lang) },
                ...stageOptions.map((stage) => ({
                  value: stage,
                  label: stageLabel(stage),
                })),
              ]}
              data-testid="select-stage-filter"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="text-xs text-muted-foreground">
              {formatNumber(totalItems)} {t(i18n.items, lang)}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setShowLayerPanel(!showLayerPanel)}
              data-testid="button-toggle-layers"
            >
              <LayersIcon className="w-3.5 h-3.5 mr-1" />
              {t(i18n.layers, lang)}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setIsFullscreen(!isFullscreen)}
              data-testid="button-fullscreen"
            >
              {isFullscreen ? (
                <MinimizeIcon className="w-3.5 h-3.5" />
              ) : (
                <MaximizeIcon className="w-3.5 h-3.5" />
              )}
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Segmented pill filter bar (matches the Approval page pattern) */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-1">
          {(
            [
              {
                key: "all" as const,
                label: t(i18n.allProjects, lang),
                count: statusCounts.all,
                color: "#4f46e5",
                active: statusFilter === "all",
                onClick: () => setStatusFilter("all"),
              },
              {
                key: "active" as const,
                label: t(i18n.active, lang),
                count: statusCounts.active,
                color: "#059669",
                active: statusFilter === "active",
                onClick: () => setStatusFilter("active"),
              },
              {
                key: "paused" as const,
                label: t(i18n.paused, lang),
                count: statusCounts.paused,
                color: "#d97706",
                active: statusFilter === "paused",
                onClick: () => setStatusFilter("paused"),
              },
              {
                key: "expired" as const,
                label: t(i18n.expired, lang),
                count: statusCounts.expired,
                color: "#ef4444",
                active: statusFilter === "expired",
                onClick: () => setStatusFilter("expired"),
              },
            ] as const
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onClick}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                chip.active
                  ? "bg-[#4f46e5] text-white shadow-sm"
                  : "text-[#64748b] hover:text-[#1e293b] dark:hover:text-white hover:bg-[#f8fafc] dark:hover:bg-[#232640]"
              }`}
              data-testid={`quick-filter-${chip.key}`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: chip.active ? "#ffffff" : chip.color,
                  opacity: chip.active ? 0.95 : 1,
                }}
              />
              <span className="font-medium">{chip.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  chip.active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {formatNumber(chip.count)}
              </span>
            </button>
          ))}
          </div>
          {hasQuickFilters && (
            <button
              type="button"
              onClick={() => {
                setFilterStage("");
                setStatusFilter("all");
                setSpatialFilter("all");
              }}
              className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 bg-white dark:bg-[#1a1d2e] px-3 py-2 text-xs font-medium text-slate-500 hover:border-slate-300 hover:bg-slate-50"
              data-testid="button-reset-quick-filters"
            >
              <XIcon className="h-3.5 w-3.5" />
              {t(i18n.resetFilters, lang)}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex relative overflow-hidden">
        {showLayerPanel && !detailTarget && (
          <div
            className="w-[280px] bg-white dark:bg-[#1a1d2e] border-r border-gray-200 dark:border-[#2d3348] flex flex-col z-[400] overflow-y-auto"
            data-testid="layer-control-panel"
          >
            <div className="px-3 py-2.5 border-b border-gray-100 dark:border-[#2d3348]">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                  {t(i18n.layerControl, lang)}
                </h3>
              </div>
              {availableLayers.map((lc) => {
                const Icon = lc.icon;
                const active = layers[lc.key];
                const counts: Record<LayerKey, number> = {
                  minerals: filteredMinerals.length,
                  concessions: filteredConcessions.length,
                  mines: filteredMines.length,
                  routes: filteredRoutes.length,
                  checkpoints: filteredCheckpoints.length,
                };
                return (
                  <button
                    key={lc.key}
                    className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-md mb-1 transition-colors ${active ? "bg-gray-50 dark:bg-[#16192a]" : "opacity-50"}`}
                    onClick={() => toggleLayer(lc.key)}
                    data-testid={`layer-toggle-${lc.key}`}
                  >
                    <div
                      className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border"
                      style={{
                        backgroundColor: active ? lc.color : "transparent",
                        borderColor: lc.color,
                      }}
                    >
                      {active && <CheckIcon className="w-3 h-3 text-white" />}
                    </div>
                    <Icon
                      className="w-4 h-4 flex-shrink-0"
                      style={{ color: lc.color }}
                    />
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300 flex-1 text-left">
                      {t(LAYER_LABELS[lc.key], lang)}
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-[#232640] text-gray-500 dark:text-gray-300">
                      {counts[lc.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2">
              {layers.concessions && (
                <div className="mb-3 rounded-lg border border-slate-200 dark:border-[#2d3348] bg-slate-50 dark:bg-[#16192a] px-2.5 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {lang === "lo" ? "ສະຫຼຸບຂໍ້ມູນແຜນທີ່" : "Map coverage"}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-white dark:bg-[#232640] px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                      {lang === "lo" ? "ທັງໝົດ" : "Total"}{" "}
                      {filteredConcessions.length}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {lang === "lo" ? "ຂຶ້ນແຜນທີ່ໄດ້" : "Shown on map"}{" "}
                      {mappedConcessions.length}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-slate-200 dark:bg-slate-700/60 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {lang === "lo" ? "ບໍ່ມີພິກັດ" : "No map data"}{" "}
                      {unmappedConcessions.length}
                    </span>
                  </div>
                </div>
              )}
              {layers.minerals && filteredMinerals.length > 0 && (
                <LayerItemList
                  title={t(LAYER_LABELS.minerals, lang)}
                  color="#8b5cf6"
                  items={filteredMinerals.map((r) => ({
                    id: `mineral-${r.id}`,
                    title: lang === "lo" ? r.mineralLo : r.mineralEn,
                    subtitle: lang === "lo" ? r.areaLo : r.areaEn,
                    dotColor: MINERAL_COLORS[r.mineralType],
                    onClick: () =>
                      selectItem({ layer: "minerals", item: r }, r.lat, r.lng),
                  }))}
                />
              )}
              {layers.concessions && filteredConcessions.length > 0 && (
                <LayerItemList
                  title={t(LAYER_LABELS.concessions, lang)}
                  color="#4f46e5"
                  items={filteredConcessions.map((c) => ({
                    id: `concession-${c.id}`,
                    title: lang === "lo" ? c.companyLo : c.companyEn,
                    subtitle: `${lang === "lo" ? c.mineralLo : c.mineralEn} - ${lang === "lo" ? c.provinceLo : c.provinceEn}`,
                    dotColor: getMineralColor(c.mineralType),
                    status: c.status,
                    statusLabel: getStatusLabel(c.status, lang),
                    onClick: () =>
                      selectItem(
                        { layer: "concessions", item: c },
                        c.hasCoordinates ? c.lat : null,
                        c.hasCoordinates ? c.lng : null,
                      ),
                  }))}
                />
              )}
              {layers.concessions && filteredConcessions.length === 0 && (
                <div className="px-2 py-3 text-xs text-[#94a3b8]">
                  {lang === "lo"
                    ? "ບໍ່ພົບຂໍ້ມູນສຳປະທານຕາມເງື່ອນໄຂທີ່ເລືອກ"
                    : "No concession records match the selected filters"}
                </div>
              )}
            </div>
          </div>
        )}

        {detailTarget && (
          <div
            className="w-[340px] bg-white dark:bg-[#1a1d2e] border-r border-gray-200 flex flex-col z-[400] overflow-hidden"
            data-testid="detail-panel"
          >
            <div className="px-3 py-2.5 border-b border-gray-100 flex items-center gap-2 flex-shrink-0">
              <button
                className="flex items-center gap-1 text-xs text-[#4f46e5] font-medium"
                onClick={() => {
                  setDetailTarget(null);
                  setFlyTarget(null);
                }}
                data-testid="button-back-to-list"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
                {t(i18n.backToList, lang)}
              </button>
            </div>
            <div className="px-3 py-2.5 border-b border-gray-100 flex-shrink-0">
              <div className="flex items-center gap-2">
                {(() => {
                  const cfg = LAYER_CONFIG.find(
                    (l) => l.key === detailTarget.layer,
                  );
                  const Icon = cfg?.icon || MapPinIcon;
                  return (
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{
                        backgroundColor: `${cfg?.color || "#4f46e5"}15`,
                      }}
                    >
                      <Icon
                        className="w-3.5 h-3.5"
                        style={{ color: cfg?.color || "#4f46e5" }}
                      />
                    </div>
                  );
                })()}
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-800 truncate">
                    {getDetailTitle()}
                  </h3>
                  <p className="text-[10px] text-muted-foreground">
                    {t(LAYER_LABELS[detailTarget.layer], lang)}
                  </p>
                </div>
                {getDetailStatus() && (
                  <Badge
                    variant={getStatusBadge(getDetailStatus()!.status)}
                    className={`border-transparent ${getStatusChipClass(getDetailStatus()!.status)}`}
                  >
                    {getStatusLabel(getDetailStatus()!.status, lang)}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2.5">
              {detailTarget.layer === "minerals" && (
                <MineralResourceDetail item={detailTarget.item} lang={lang} />
              )}
              {detailTarget.layer === "concessions" && (
                <ConcessionDetail item={detailTarget.item} lang={lang} />
              )}
              {detailTarget.layer === "mines" && (
                <MineDetailPanel item={detailTarget.item} lang={lang} />
              )}
              {detailTarget.layer === "routes" && (
                <RouteDetailPanel item={detailTarget.item} lang={lang} />
              )}
              {detailTarget.layer === "checkpoints" && (
                <CheckpointDetailPanel item={detailTarget.item} lang={lang} />
              )}
            </div>
          </div>
        )}

        <div className="flex-1 relative z-[300]">
          <MapContainer
            center={LAOS_CENTER}
            zoom={LAOS_ZOOM}
            className="w-full h-full"
            zoomControl={false}
            ref={mapRef}
          >
            <TileLayer
              url={tileConfig.url}
              attribution={tileConfig.attribution}
              subdomains={tileConfig.subdomains || "abc"}
              maxZoom={tileConfig.maxZoom || 19}
              key={tileMode}
            />

            <MapAutoResize />

            {flyTarget && (
              <FlyToMarker lat={flyTarget.lat} lng={flyTarget.lng} />
            )}

            {layers.minerals &&
              filteredMinerals.map((r) => (
                <CircleMarker
                  key={`mineral-${r.id}`}
                  center={[r.lat, r.lng]}
                  radius={12}
                  pathOptions={{
                    fillColor: MINERAL_COLORS[r.mineralType],
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.7,
                  }}
                  eventHandlers={{
                    click: () =>
                      selectItem({ layer: "minerals", item: r }, r.lat, r.lng),
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>
                        {lang === "lo" ? r.mineralLo : r.mineralEn}
                      </strong>
                      <br />
                      {lang === "lo" ? r.areaLo : r.areaEn}
                      <br />
                      {formatNumber(r.estimatedReserve)}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {layers.concessions &&
              mapPointConcessions.map((c) => (
                <CircleMarker
                  key={`concession-${c.id}`}
                  center={[c.lat, c.lng]}
                  radius={4}
                  pathOptions={{
                    fillColor: getMineralColor(c.mineralType),
                    color:
                      c.status === "active"
                        ? "#059669"
                        : c.status === "paused"
                          ? "#d97706"
                          : "#ef4444",
                    weight: 1.5,
                    fillOpacity: 0.85,
                  }}
                  eventHandlers={{
                    click: () =>
                      selectItem(
                        { layer: "concessions", item: c },
                        c.lat,
                        c.lng,
                      ),
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>
                        {lang === "lo" ? c.companyLo : c.companyEn}
                      </strong>
                      <br />
                      {lang === "lo" ? c.mineralLo : c.mineralEn}
                      <br />
                      {lang === "lo" ? c.provinceLo : c.provinceEn}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {/* ── Real Concession Polygons from JSON data ──
                Colored by project STATUS (matching the filter chips):
                active = green, paused = orange, expired = red. */}
            {layers.concessions &&
              mapPolygonConcessions.map((c) => {
                if (!c.polygon || c.polygon.length < 3) return null;
                const statusColor: Record<string, string> = {
                  active: "#059669",
                  paused: "#d97706",
                  expired: "#ef4444",
                };
                // Raw real-concession rows carry endDate/activity (not a
                // pre-computed status) — derive it with the same helper the
                // filter chips use so polygon colors always match the chips.
                const color =
                  statusColor[getConcessionStatus(c.endDate, c.activity)] ||
                  "#6b7280";
                return (
                  <Polygon
                    key={`poly-real-${c.id}`}
                    positions={c.polygon as [number, number][]}
                    pathOptions={{
                      color,
                      fillColor: color,
                      fillOpacity: 0.35,
                      weight: 2.5,
                    }}
                    eventHandlers={{
                      click: () => {
                        if (c.latitude && c.longitude)
                          setFlyTarget({ lat: c.latitude, lng: c.longitude });
                      },
                    }}
                  >
                    <Popup>
                      <div style={{ minWidth: 160, fontSize: 12 }}>
                        <strong style={{ display: "block", marginBottom: 4 }}>
                          {c.companyName || "N/A"}
                        </strong>
                        <div>
                          📍 {c.province}
                          {c.district ? ` · ${c.district}` : ""}
                        </div>
                        <div>⛏ {c.mineralType || "-"}</div>
                        <div>📐 {c.area?.toLocaleString()} ເຮັກຕາ</div>
                        <div>🏗 {c.activity}</div>
                        {c.signDate && (
                          <div>
                            📅 {c.signDate} → {c.endDate}
                          </div>
                        )}
                      </div>
                    </Popup>
                  </Polygon>
                );
              })}

            {layers.mines &&
              filteredMines.map((m) => (
                <CircleMarker
                  key={`mine-${m.id}`}
                  center={[m.lat, m.lng]}
                  radius={7}
                  pathOptions={{
                    fillColor:
                      m.status === "active"
                        ? "#16a34a"
                        : m.status === "paused"
                          ? "#d97706"
                          : "#ef4444",
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.85,
                  }}
                  eventHandlers={{
                    click: () =>
                      selectItem({ layer: "mines", item: m }, m.lat, m.lng),
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>{lang === "lo" ? m.nameLo : m.nameEn}</strong>
                      <br />
                      {lang === "lo" ? m.typeLo : m.typeEn}
                      <br />
                      {getStatusLabel(m.status, lang)}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {layers.routes &&
              filteredRoutes.map((r) => (
                <Polyline
                  key={`route-${r.id}`}
                  positions={[
                    [r.fromLat, r.fromLng],
                    [r.toLat, r.toLng],
                  ]}
                  pathOptions={{
                    color:
                      r.status === "active"
                        ? "#4f46e5"
                        : r.status === "maintenance"
                          ? "#d97706"
                          : "#ef4444",
                    weight: 3,
                    opacity: 0.7,
                    dashArray: r.status === "maintenance" ? "8 4" : undefined,
                  }}
                  eventHandlers={{
                    click: () =>
                      selectItem(
                        { layer: "routes", item: r },
                        r.fromLat,
                        r.fromLng,
                      ),
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>
                        {lang === "lo" ? r.fromLo : r.fromEn} →{" "}
                        {lang === "lo" ? r.toLo : r.toEn}
                      </strong>
                      <br />
                      {lang === "lo" ? r.mineralLo : r.mineralEn} - {r.distance}
                    </div>
                  </Popup>
                </Polyline>
              ))}

            {layers.routes &&
              filteredRoutes.map((r) => (
                <CircleMarker
                  key={`route-start-${r.id}`}
                  center={[r.fromLat, r.fromLng]}
                  radius={5}
                  pathOptions={{
                    fillColor: "#4f46e5",
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.9,
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>{lang === "lo" ? r.fromLo : r.fromEn}</strong>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            {layers.routes &&
              filteredRoutes.map((r) => (
                <CircleMarker
                  key={`route-end-${r.id}`}
                  center={[r.toLat, r.toLng]}
                  radius={5}
                  pathOptions={{
                    fillColor: "#dc2626",
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.9,
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>{lang === "lo" ? r.toLo : r.toEn}</strong>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {layers.checkpoints &&
              filteredCheckpoints.map((cp) => (
                <CircleMarker
                  key={`checkpoint-${cp.id}`}
                  center={[cp.lat, cp.lng]}
                  radius={9}
                  pathOptions={{
                    fillColor: cp.status === "open" ? "#dc2626" : "#9ca3af",
                    color: "#fff",
                    weight: 2.5,
                    fillOpacity: 0.85,
                  }}
                  eventHandlers={{
                    click: () =>
                      selectItem(
                        { layer: "checkpoints", item: cp },
                        cp.lat,
                        cp.lng,
                      ),
                  }}
                >
                  <Popup>
                    <div className="text-xs">
                      <strong>{lang === "lo" ? cp.nameLo : cp.nameEn}</strong>
                      <br />
                      {lang === "lo" ? cp.typeLo : cp.typeEn}
                      <br />→ {lang === "lo" ? cp.countryLo : cp.countryEn}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
          </MapContainer>

          <div className="absolute bottom-20 left-3 z-[450]">
            <div className="relative">
              <button
                className="w-[44px] h-[44px] rounded-lg border-2 border-white overflow-hidden cursor-pointer relative group"
                onClick={() => setShowTilePicker(!showTilePicker)}
                data-testid="button-tile-picker"
                style={{
                  backgroundImage:
                    tileMode === "satellite"
                      ? "linear-gradient(135deg, #2d5016 0%, #1a3a0a 50%, #3d6b22 100%)"
                      : tileMode === "dark"
                        ? "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)"
                        : tileMode === "terrain"
                          ? "linear-gradient(135deg, #c8d6b9 0%, #a4bf8e 50%, #8fae76 100%)"
                          : tileMode === "topo"
                            ? "linear-gradient(135deg, #f2efe9 0%, #d5c8a3 50%, #e8dcc8 100%)"
                            : "linear-gradient(135deg, #e8e4d8 0%, #d4cfc0 50%, #c8c3b4 100%)",
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <LayersIcon className="w-5 h-5 text-white drop-" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-black/50 py-[2px]">
                  <span className="text-[7px] font-bold text-white block text-center leading-tight">
                    {t(
                      i18n[tileMode as keyof typeof i18n] as {
                        lo: string;
                        en: string;
                      },
                      lang,
                    )}
                  </span>
                </div>
              </button>

              {showTilePicker && (
                <div
                  className="absolute bottom-full left-0 mb-2 bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 p-2 flex gap-1.5"
                  data-testid="tile-picker-grid"
                >
                  {(Object.keys(MAP_TILES) as MapTileMode[]).map((key) => {
                    const isActive = tileMode === key;
                    return (
                      <button
                        key={key}
                        className={`flex flex-col items-center gap-1 cursor-pointer group`}
                        onClick={() => {
                          setTileMode(key);
                          setShowTilePicker(false);
                        }}
                        data-testid={`tile-${key}`}
                      >
                        <div
                          className={`w-[52px] h-[52px] rounded-lg overflow-hidden border-2 transition-all ${isActive ? "border-[#4f46e5] ring-2 ring-[#4f46e5]/30" : "border-gray-200"}`}
                          style={{
                            backgroundImage:
                              key === "satellite"
                                ? "linear-gradient(135deg, #2d5016 0%, #1a3a0a 50%, #3d6b22 100%)"
                                : key === "dark"
                                  ? "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)"
                                  : key === "terrain"
                                    ? "linear-gradient(135deg, #c8d6b9 0%, #a4bf8e 50%, #8fae76 100%)"
                                    : key === "topo"
                                      ? "linear-gradient(135deg, #f2efe9 0%, #d5c8a3 50%, #e8dcc8 100%)"
                                      : "linear-gradient(135deg, #e8e4d8 0%, #d4cfc0 50%, #c8c3b4 100%)",
                          }}
                        >
                          {key === "satellite" && (
                            <div className="w-full h-full flex items-center justify-center">
                              <GlobeIcon className="w-5 h-5 text-white/80" />
                            </div>
                          )}
                          {key === "terrain" && (
                            <div className="w-full h-full flex items-center justify-center">
                              <MountainIcon className="w-5 h-5 text-green-800/60" />
                            </div>
                          )}
                          {key === "dark" && (
                            <div className="w-full h-full flex items-center justify-center">
                              <MapIcon className="w-5 h-5 text-blue-300/60" />
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-[9px] font-medium leading-tight ${isActive ? "text-[#4f46e5] font-bold" : "text-gray-500"}`}
                        >
                          {t(
                            i18n[key as keyof typeof i18n] as {
                              lo: string;
                              en: string;
                            },
                            lang,
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="absolute bottom-3 left-3 z-[450]">
            <button
              className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1a1d2e] rounded-md border border-gray-200 dark:border-[#2d3348] text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-[#232640] transition-colors"
              onClick={() => {
                mapRef.current?.flyTo(LAOS_CENTER, LAOS_ZOOM);
                setFlyTarget(null);
              }}
              data-testid="button-recenter-laos"
            >
              <NavigationIcon className="w-4 h-4 text-[#4f46e5]" />
              <span>{t(i18n.goToLaos, lang)}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

function LayerItemList({
  title,
  color,
  items,
}: {
  title: string;
  color: string;
  items: {
    id: string;
    title: string;
    subtitle: string;
    dotColor: string;
    status?: string;
    statusLabel?: string;
    onClick: () => void;
  }[];
}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="mb-3">
      <button
        className="flex items-center gap-1.5 w-full px-1 py-1 text-left"
        onClick={() => setCollapsed(!collapsed)}
        data-testid={`layer-list-toggle-${title}`}
      >
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider flex-1">
          {title}
        </span>
        <span className="text-[10px] text-gray-400 dark:text-gray-500">{items.length}</span>
        {collapsed ? (
          <ChevronRightIcon className="w-3 h-3 text-gray-400 dark:text-gray-500" />
        ) : (
          <ChevronDownIcon className="w-3 h-3 text-gray-400 dark:text-gray-500" />
        )}
      </button>
      {!collapsed && (
        <div className="mt-0.5">
          {items.map((item) => (
            <button
              key={item.id}
              className="flex items-start gap-2 w-full px-2 py-1.5 rounded-md text-left hover:bg-gray-50 dark:hover:bg-[#232640] transition-colors"
              onClick={item.onClick}
              data-testid={`list-item-${item.id}`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0"
                style={{ backgroundColor: item.dotColor }}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-gray-800 dark:text-gray-100 truncate">
                  {item.title}
                </div>
                <div className="text-[10px] text-muted-foreground truncate">
                  {item.subtitle}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {item.statusLabel && (
                  <Badge
                    variant={getStatusBadge(item.status || "")}
                    className={`text-[9px] px-1 py-0 flex-shrink-0 border-transparent ${getStatusChipClass(item.status || "")}`}
                  >
                    {item.statusLabel}
                  </Badge>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
