import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  SearchIcon,
  LayersIcon,
  MaximizeIcon,
  XIcon,
  ArrowLeftIcon,
  NavigationIcon,
  MapIcon,
  FactoryIcon,
  UsersIcon,
  WrenchIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@/lib/utils";


const i18n = {
  pageTitle: { lo: "ແຜນທີ່ບໍ່ແຮ່", en: "Mine Map" },
  searchPlaceholder: { lo: "ຄົ້ນຫາບໍ່ແຮ່...", en: "Search mines..." },
  allProvinces: { lo: "ແຂວງ", en: "Province" },
  allStatuses: { lo: "ສະຖານະທັງໝົດ", en: "All Status" },
  allTypes: { lo: "ປະເພດທັງໝົດ", en: "All Types" },
  active: { lo: "ດຳເນີນງານ", en: "Active" },
  paused: { lo: "ຢຸດຊົ່ວຄາວ", en: "Paused" },
  closed: { lo: "ປິດ", en: "Closed" },
  totalMines: { lo: "ບໍ່ແຮ່ທັງໝົດ", en: "Total Mines" },
  activeMines: { lo: "ດຳເນີນງານ", en: "Active" },
  pausedMines: { lo: "ຢຸດຊົ່ວຄາວ", en: "Paused" },
  totalWorkersStat: { lo: "ແຮງງານ", en: "Workers" },
  goToLaos: { lo: "ກັບໄປແຜນທີ່ລາວ", en: "Go to Laos Map" },
  legend: { lo: "ສັນຍາລັກ", en: "LEGEND" },
  backToList: { lo: "ກັບຄືນລາຍການ", en: "Back to List" },
  locationSection: { lo: "ທີ່ຕັ້ງ", en: "Location" },
  productionSection: { lo: "ການຜະລິດ", en: "Production" },
  workforceSection: { lo: "ແຮງງານ", en: "Workforce" },
  equipmentSection: { lo: "ອຸປະກອນ", en: "Equipment" },
  complianceSection: { lo: "ການປະຕິບັດຕາມ", en: "Compliance" },
  province: { lo: "ແຂວງ", en: "Province" },
  district: { lo: "ເມືອງ", en: "District" },
  coordinates: { lo: "ພິກັດ", en: "Coordinates" },
  elevation: { lo: "ລະດັບຄວາມສູງ", en: "Elevation" },
  depth: { lo: "ຄວາມເລິກ", en: "Depth" },
  mineType: { lo: "ປະເພດບໍ່ແຮ່", en: "Mine Type" },
  capacity: { lo: "ກຳລັງການຜະລິດ", en: "Capacity" },
  currentOutput: { lo: "ຜົນຜະລິດປັດຈຸບັນ", en: "Current Output" },
  utilization: { lo: "ອັດຕາການນຳໃຊ້", en: "Utilization" },
  mineralsExtracted: { lo: "ແຮ່ທາດທີ່ຂຸດຄົ້ນ", en: "Minerals Extracted" },
  totalWorkers: { lo: "ແຮງງານທັງໝົດ", en: "Total Workers" },
  laoWorkers: { lo: "ແຮງງານລາວ", en: "Lao Workers" },
  foreignWorkers: { lo: "ແຮງງານຕ່າງປະເທດ", en: "Foreign Workers" },
  safetyIncidents: { lo: "ເຫດການດ້ານຄວາມປອດໄພ", en: "Safety Incidents" },
  equipmentCount: { lo: "ຈຳນວນອຸປະກອນ", en: "Equipment Count" },
  equipmentTypes: { lo: "ປະເພດອຸປະກອນ", en: "Equipment Types" },
  equipmentUtilization: {
    lo: "ອັດຕາການນຳໃຊ້ອຸປະກອນ",
    en: "Equip. Utilization",
  },
  safetyRating: { lo: "ລະດັບຄວາມປອດໄພ", en: "Safety Rating" },
  lastInspection: { lo: "ການກວດສອບລ່າສຸດ", en: "Last Inspection" },
  environmentalGrade: { lo: "ລະດັບສິ່ງແວດລ້ອມ", en: "Environmental Grade" },
  violations: { lo: "ການລະເມີດ", en: "Violations" },
  concessionCompany: { lo: "ບໍລິສັດສຳປະທານ", en: "Concession Company" },
  licenseExpiry: { lo: "ໝົດອາຍຸໃບອະນຸຍາດ", en: "License Expiry" },
  openPit: { lo: "ບໍ່ເປີດ", en: "Open Pit" },
  underground: { lo: "ບໍ່ໃຕ້ດິນ", en: "Underground" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const STATUS_COLORS: Record<string, string> = {
  active: "#16a34a",
  paused: "#d97706",
  closed: "#dc2626",
};

const STATUS_LABELS: Record<string, { lo: string; en: string }> = {
  active: { lo: "ດຳເນີນງານ", en: "Active" },
  paused: { lo: "ຢຸດຊົ່ວຄາວ", en: "Paused" },
  closed: { lo: "ປິດ", en: "Closed" },
};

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
    lastInspection: "2024-08-10",
    concessionCompanyLo: "ບໍລິສັດ ຊຽງຂວາງ ເຫຼັກ",
    concessionCompanyEn: "Xiangkhouang Iron Co.",
    licenseExpiry: "2027-09-30",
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
    districtLo: "ໝື່ນ",
    districtEn: "Meun",
    status: "active",
    lat: 18.6,
    lng: 102.55,
    elevation: "280m",
    productionCapacity: "35,000 tons/yr",
    currentOutput: "28,000 tons/yr",
    utilizationPct: 80,
    mineralsExtractedLo: ["ຖ່ານຫີນ"],
    mineralsExtractedEn: ["Coal"],
    totalWorkers: 680,
    laoWorkers: 620,
    foreignWorkers: 60,
    safetyIncidents: 1,
    depth: "65m",
    equipmentCount: 30,
    equipmentTypesLo: ["ລົດຂຸດ", "ລົດບັນທຸກ", "ສາຍພານ"],
    equipmentTypesEn: ["Excavator", "Dump Truck", "Conveyor"],
    equipmentUtilization: 76,
    safetyRating: "B+",
    lastInspection: "2024-09-25",
    concessionCompanyLo: "ບໍລິສັດ ນ້ຳງື່ມ ມາຍນິ້ງ",
    concessionCompanyEn: "Nam Ngum Mining Co.",
    licenseExpiry: "2028-12-31",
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
    elevation: "320m",
    productionCapacity: "5,000 tons/yr",
    currentOutput: "3,800 tons/yr",
    utilizationPct: 76,
    mineralsExtractedLo: ["ແຮ່ດີບຸກ"],
    mineralsExtractedEn: ["Tin"],
    totalWorkers: 520,
    laoWorkers: 450,
    foreignWorkers: 70,
    safetyIncidents: 0,
    depth: "340m",
    equipmentCount: 18,
    equipmentTypesLo: ["ເຄື່ອງເຈາະ", "ລົດຕັກ", "ພັດລົມລະບາຍ"],
    equipmentTypesEn: ["Drill Rig", "Loader", "Ventilation Fan"],
    equipmentUtilization: 88,
    safetyRating: "A-",
    lastInspection: "2024-11-05",
    concessionCompanyLo: "ບໍລິສັດ ນາກາຍ ທິນ",
    concessionCompanyEn: "Nakai Tin Ltd.",
    licenseExpiry: "2032-06-15",
    environmentalGrade: "B+",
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

const LAOS_CENTER: [number, number] = [18.5, 103.5];
const LAOS_ZOOM = 6;

const ALL_PROVINCES_LO = [...new Set(mineData.map((m) => m.provinceLo))];
const ALL_PROVINCES_EN = [...new Set(mineData.map((m) => m.provinceEn))];

function getStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "paused") return "secondary";
  return "destructive";
}

function FlyToMarker({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 10, { duration: 0.8 });
  }, [lat, lng, map]);
  return null;
}

function RecenterButtonStandalone({
  center,
  zoom,
  label,
  mapRef,
}: {
  center: [number, number];
  zoom: number;
  label: string;
  mapRef: React.RefObject<any>;
}) {
  return (
    <button
      className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1a1d2e] rounded-md border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
      onClick={() => mapRef.current?.flyTo(center, zoom)}
      data-testid="button-recenter-laos"
    >
      <NavigationIcon className="w-4 h-4 text-[#4f46e5]" />
      <span>{label}</span>
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm font-medium text-foreground text-right">
        {value}
      </span>
    </div>
  );
}

function DetailSection({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof MapIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-[#4f46e5]" />
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      </div>
      <div className="pl-6 divide-y divide-gray-100 dark:divide-gray-700">
        {children}
      </div>
    </div>
  );
}

function MineDetailPanel({
  mine,
  language,
  onClose,
}: {
  mine: MineDetail;
  language: "lo" | "en";
  onClose: () => void;
}) {
  return (
    <div
      className="absolute top-0 right-0 w-[380px] h-full bg-white dark:bg-[#1a1f2e] z-[1000] border-l border-gray-200 dark:border-gray-700 overflow-y-auto"
      data-testid="panel-mine-detail"
    >
      <div className="sticky top-0 bg-white dark:bg-[#1a1f2e] border-b border-gray-200 dark:border-gray-700 p-3 flex items-center justify-between z-10">
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          data-testid="button-back-to-list"
        >
          <ArrowLeftIcon className="w-4 h-4 mr-1" />
          {t(i18n.backToList, language)}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          data-testid="button-close-detail"
        >
          <XIcon className="w-4 h-4" />
        </Button>
      </div>

      <div className="p-4 space-y-5">
        <div className="space-y-2">
          <h3
            className="text-lg font-bold text-foreground"
            data-testid="text-mine-detail-name"
          >
            {language === "lo" ? mine.nameLo : mine.nameEn}
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant={getStatusBadgeVariant(mine.status)}
              data-testid="badge-mine-status"
            >
              {t(STATUS_LABELS[mine.status], language)}
            </Badge>
            <Badge variant="secondary" data-testid="badge-mine-type">
              {language === "lo" ? mine.typeLo : mine.typeEn}
            </Badge>
          </div>
          <p
            className="text-xs text-muted-foreground"
            data-testid="text-mine-company"
          >
            {language === "lo"
              ? mine.concessionCompanyLo
              : mine.concessionCompanyEn}
          </p>
          <p
            className="text-xs text-muted-foreground"
            data-testid="text-mine-license-expiry"
          >
            {t(i18n.licenseExpiry, language)}: {mine.licenseExpiry}
          </p>
        </div>

        <DetailSection icon={MapIcon} title={t(i18n.locationSection, language)}>
          <InfoRow
            label={t(i18n.province, language)}
            value={language === "lo" ? mine.provinceLo : mine.provinceEn}
          />
          <InfoRow
            label={t(i18n.district, language)}
            value={language === "lo" ? mine.districtLo : mine.districtEn}
          />
          <InfoRow
            label={t(i18n.coordinates, language)}
            value={`${mine.lat}, ${mine.lng}`}
          />
          <InfoRow label={t(i18n.elevation, language)} value={mine.elevation} />
          <InfoRow label={t(i18n.depth, language)} value={mine.depth} />
        </DetailSection>

        <DetailSection
          icon={FactoryIcon}
          title={t(i18n.productionSection, language)}
        >
          <InfoRow
            label={t(i18n.capacity, language)}
            value={mine.productionCapacity}
          />
          <InfoRow
            label={t(i18n.currentOutput, language)}
            value={mine.currentOutput}
          />
          <InfoRow
            label={t(i18n.utilization, language)}
            value={`${mine.utilizationPct}%`}
          />
          <InfoRow
            label={t(i18n.mineralsExtracted, language)}
            value={(language === "lo"
              ? mine.mineralsExtractedLo
              : mine.mineralsExtractedEn
            ).join(", ")}
          />
        </DetailSection>

        <DetailSection
          icon={UsersIcon}
          title={t(i18n.workforceSection, language)}
        >
          <InfoRow
            label={t(i18n.totalWorkers, language)}
            value={mine.totalWorkers.toLocaleString()}
          />
          <InfoRow
            label={t(i18n.laoWorkers, language)}
            value={mine.laoWorkers.toLocaleString()}
          />
          <InfoRow
            label={t(i18n.foreignWorkers, language)}
            value={mine.foreignWorkers.toLocaleString()}
          />
          <InfoRow
            label={t(i18n.safetyIncidents, language)}
            value={mine.safetyIncidents}
          />
        </DetailSection>

        <DetailSection
          icon={WrenchIcon}
          title={t(i18n.equipmentSection, language)}
        >
          <InfoRow
            label={t(i18n.equipmentCount, language)}
            value={mine.equipmentCount}
          />
          <InfoRow
            label={t(i18n.equipmentTypes, language)}
            value={(language === "lo"
              ? mine.equipmentTypesLo
              : mine.equipmentTypesEn
            ).join(", ")}
          />
          <InfoRow
            label={t(i18n.equipmentUtilization, language)}
            value={`${mine.equipmentUtilization}%`}
          />
        </DetailSection>

        <DetailSection
          icon={ShieldCheckIcon}
          title={t(i18n.complianceSection, language)}
        >
          <InfoRow
            label={t(i18n.safetyRating, language)}
            value={mine.safetyRating}
          />
          <InfoRow
            label={t(i18n.lastInspection, language)}
            value={mine.lastInspection}
          />
          <InfoRow
            label={t(i18n.environmentalGrade, language)}
            value={mine.environmentalGrade}
          />
          <InfoRow
            label={t(i18n.violations, language)}
            value={mine.violations}
          />
        </DetailSection>
      </div>
    </div>
  );
}

export default function MineMapPage() {
  const { language } = useLanguage();
  const [search, setSearch] = useState("");
  const [selectedMineId, setSelectedMineId] = useState<number | null>(null);
  const [filterProvince, setFilterProvince] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const mapRef = useRef<any>(null);

  const filtered = mineData.filter((m) => {
    const q = normalizeSearchText(search);
    const matchSearch =
      !q ||
      normalizeSearchText(m.nameLo).includes(q) ||
      normalizeSearchText(m.nameEn).includes(q) ||
      normalizeSearchText(m.typeLo).includes(q) ||
      normalizeSearchText(m.typeEn).includes(q) ||
      normalizeSearchText(m.provinceLo).includes(q) ||
      normalizeSearchText(m.provinceEn).includes(q);
    const matchProvince = !filterProvince || m.provinceEn === filterProvince;
    const matchStatus = !filterStatus || m.status === filterStatus;
    const matchType = !filterType || m.typeKey === filterType;
    return matchSearch && matchProvince && matchStatus && matchType;
  });

  const selectedMine = mineData.find((m) => m.id === selectedMineId) || null;
  const totalWorkers = filtered.reduce((sum, m) => sum + m.totalWorkers, 0);
  const activeCount = filtered.filter((m) => m.status === "active").length;
  const pausedCount = filtered.filter((m) => m.status === "paused").length;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] flex flex-col overflow-hidden"
      data-testid="page-mine-map"
      style={{ height: "100vh" }}
    >
      <div className="bg-white dark:bg-[#1a1f2e] border-b border-gray-200 dark:border-gray-700 px-4 py-2.5 flex items-center gap-3 flex-wrap z-[500]">
        <div className="relative flex-1 min-w-[200px] max-w-[280px]">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full pl-9 pr-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-foreground focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
            placeholder={t(i18n.searchPlaceholder, language)}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search"
          />
        </div>

        <select
          className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-foreground focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
          value={filterProvince}
          onChange={(e) => setFilterProvince(e.target.value)}
          data-testid="select-province"
        >
          <option value="">{t(i18n.allProvinces, language)}</option>
          {(language === "lo" ? ALL_PROVINCES_LO : ALL_PROVINCES_EN).map(
            (p, i) => (
              <option key={i} value={ALL_PROVINCES_EN[i]}>
                {p}
              </option>
            ),
          )}
        </select>

        <select
          className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-foreground focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          data-testid="select-status"
        >
          <option value="">{t(i18n.allStatuses, language)}</option>
          <option value="active">{t(i18n.active, language)}</option>
          <option value="paused">{t(i18n.paused, language)}</option>
          <option value="closed">{t(i18n.closed, language)}</option>
        </select>

        <select
          className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-foreground focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          data-testid="select-type"
        >
          <option value="">{t(i18n.allTypes, language)}</option>
          <option value="open_pit">{t(i18n.openPit, language)}</option>
          <option value="underground">{t(i18n.underground, language)}</option>
        </select>
      </div>

      <div className="flex-1 relative overflow-hidden">
        <MapContainer
          center={LAOS_CENTER}
          zoom={LAOS_ZOOM}
          className="w-full h-full"
          zoomControl={false}
          ref={mapRef}
          style={{ width: "100%", height: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />

          {filtered.map((m) => (
            <CircleMarker
              key={m.id}
              center={[m.lat, m.lng]}
              radius={selectedMineId === m.id ? 12 : 8}
              pathOptions={{
                fillColor: STATUS_COLORS[m.status] || "#4f46e5",
                color: "#fff",
                weight: 2,
                fillOpacity: selectedMineId === m.id ? 1 : 0.85,
              }}
              eventHandlers={{
                click: () => setSelectedMineId(m.id),
              }}
            >
              <Popup>
                <div
                  className="text-xs min-w-[150px]"
                  data-testid={`popup-mine-${m.id}`}
                >
                  <p className="font-semibold">
                    {language === "lo" ? m.nameLo : m.nameEn}
                  </p>
                  <p className="text-gray-500 mt-0.5">
                    {language === "lo" ? m.typeLo : m.typeEn}
                  </p>
                  <p className="text-gray-500">
                    {language === "lo" ? m.provinceLo : m.provinceEn}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {selectedMine && (
            <FlyToMarker lat={selectedMine.lat} lng={selectedMine.lng} />
          )}

          <div
            className="leaflet-top leaflet-right"
            style={{ pointerEvents: "auto" }}
          >
            <div className="leaflet-control flex flex-col gap-0 mt-2 mr-2">
              <button
                className="w-8 h-8 bg-white dark:bg-[#1a1d2e] border border-gray-300 rounded-t-md flex items-center justify-center text-lg font-bold text-gray-600 hover:bg-gray-50"
                onClick={() =>
                  mapRef.current?.setZoom(
                    (mapRef.current?.getZoom() || LAOS_ZOOM) + 1,
                  )
                }
                data-testid="button-zoom-in"
              >
                +
              </button>
              <button
                className="w-8 h-8 bg-white dark:bg-[#1a1d2e] border border-gray-300 border-t-0 rounded-b-md flex items-center justify-center text-lg font-bold text-gray-600 hover:bg-gray-50"
                onClick={() =>
                  mapRef.current?.setZoom(
                    (mapRef.current?.getZoom() || LAOS_ZOOM) - 1,
                  )
                }
                data-testid="button-zoom-out"
              >
                -
              </button>
            </div>
          </div>

          <div
            className="leaflet-top leaflet-left"
            style={{ pointerEvents: "auto" }}
          >
            <div className="leaflet-control flex flex-col gap-1 mt-2 ml-2">
              <button
                className="w-8 h-8 bg-white dark:bg-[#1a1d2e] border border-gray-300 rounded-md flex items-center justify-center text-gray-600 hover:bg-gray-50 "
                data-testid="button-layers"
              >
                <LayersIcon className="w-4 h-4" />
              </button>
              <button
                className="w-8 h-8 bg-white dark:bg-[#1a1d2e] border border-gray-300 rounded-md flex items-center justify-center text-gray-600 hover:bg-gray-50 "
                data-testid="button-fullscreen"
              >
                <MaximizeIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </MapContainer>

        {selectedMine && (
          <MineDetailPanel
            mine={selectedMine}
            language={language}
            onClose={() => setSelectedMineId(null)}
          />
        )}
      </div>

      <div className="bg-white dark:bg-[#1a1f2e] border-t border-gray-200 dark:border-gray-700 px-4 py-2.5 z-[500]">
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#4f46e5]">
                {filtered.length}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.totalMines, language)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#16a34a]">
                {activeCount}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.activeMines, language)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#d97706]">
                {formatNumber(pausedCount)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.pausedMines, language)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#ef4444]">
                {totalWorkers.toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.totalWorkersStat, language)}
              </span>
            </div>
          </div>

          <div className="ml-auto">
            <RecenterButtonStandalone
              center={LAOS_CENTER}
              zoom={LAOS_ZOOM}
              label={t(i18n.goToLaos, language)}
              mapRef={mapRef}
            />
          </div>
        </div>

        <div className="flex items-center gap-4 mt-2 pt-2 border-t border-gray-100 dark:border-gray-700 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {t(i18n.legend, language)}
          </span>
          {Object.entries(STATUS_LABELS).map(([key, label]) => (
            <button
              key={key}
              className={`flex items-center gap-1.5 text-xs cursor-pointer transition-opacity ${filterStatus && filterStatus !== key ? "opacity-40" : "opacity-100"}`}
              onClick={() => setFilterStatus(filterStatus === key ? "" : key)}
              data-testid={`legend-${key}`}
            >
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: STATUS_COLORS[key] }}
              />
              <span className="text-muted-foreground">
                {t(label, language)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
