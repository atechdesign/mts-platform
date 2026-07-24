import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  TruckIcon,
  SearchIcon,
  LayersIcon,
  MaximizeIcon,
  XIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  NavigationIcon,
  CheckCircleIcon,
  CircleIcon,
} from "lucide-react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { formatNumber } from "@/lib/utils";


const i18n = {
  pageTitle: { lo: "ເສັ້ນທາງຂົນສົ່ງ", en: "Transport Routes" },
  searchPlaceholder: { lo: "ຄົ້ນຫາເສັ້ນທາງ...", en: "Search routes..." },
  allStatuses: { lo: "ສະຖານະທັງໝົດ", en: "All Status" },
  allTypes: { lo: "ປະເພດທັງໝົດ", en: "All Types" },
  active: { lo: "ເປີດໃຊ້", en: "Active" },
  maintenance: { lo: "ປັບປຸງ", en: "Maintenance" },
  suspended: { lo: "ລະງັບ", en: "Suspended" },
  exportRoute: { lo: "ສົ່ງອອກ", en: "Export" },
  domesticRoute: { lo: "ພາຍໃນ", en: "Domestic" },
  totalRoutes: { lo: "ເສັ້ນທາງ", en: "Routes" },
  activeTransport: { lo: "ລົດບັນທຸກ", en: "Trucks" },
  checkpoints: { lo: "ຈຸດກວດ", en: "Checkpoints" },
  totalVolume: { lo: "ປະລິມານ/ເດືອນ", en: "Volume/Mo" },
  goToLaos: { lo: "ກັບໄປແຜນທີ່ລາວ", en: "Go to Laos Map" },
  legend: { lo: "ສັນຍາລັກ", en: "LEGEND" },
  backToList: { lo: "ກັບຄືນລາຍການ", en: "Back to List" },
  routeDetails: { lo: "ລາຍລະອຽດເສັ້ນທາງ", en: "Route Details" },
  routeInfo: { lo: "ຂໍ້ມູນເສັ້ນທາງ", en: "Route Information" },
  from: { lo: "ຈາກ", en: "From" },
  to: { lo: "ຫາ", en: "To" },
  distance: { lo: "ໄລຍະ", en: "Distance" },
  avgTripTime: { lo: "ເວລາເດີນທາງສະເລ່ຍ", en: "Avg. Trip Time" },
  roadCondition: { lo: "ສະພາບຖະໜົນ", en: "Road Condition" },
  maxWeight: { lo: "ນ້ຳໜັກສູງສຸດ", en: "Max Weight Limit" },
  routeType: { lo: "ປະເພດເສັ້ນທາງ", en: "Route Type" },
  transport: { lo: "ການຂົນສົ່ງ", en: "Transport" },
  activeTrucks: { lo: "ລົດບັນທຸກເຄື່ອນໄຫວ", en: "Active Trucks" },
  dailyVolume: { lo: "ປະລິມານປະຈຳວັນ", en: "Daily Volume" },
  monthlyVolume: { lo: "ປະລິມານປະຈຳເດືອນ", en: "Monthly Volume" },
  checkpointList: { lo: "ລາຍການຈຸດກວດ", en: "Checkpoint List" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  mineralType: { lo: "ປະເພດແຮ່ທາດ", en: "Mineral Type" },
  permitStatus: { lo: "ສະຖານະໃບອະນຸຍາດ", en: "Permit Status" },
  permitRequired: { lo: "ຕ້ອງການໃບອະນຸຍາດ", en: "Permit Required" },
  yes: { lo: "ແມ່ນ", en: "Yes" },
  no: { lo: "ບໍ່", en: "No" },
  operator: { lo: "ຜູ້ດຳເນີນການ", en: "Operator" },
  companyName: { lo: "ຊື່ບໍລິສັດ", en: "Company Name" },
  licenseInfo: { lo: "ຂໍ້ມູນໃບອະນຸຍາດ", en: "License Info" },
  licenseExpiry: { lo: "ໝົດອາຍຸ", en: "License Expiry" },
  good: { lo: "ດີ", en: "Good" },
  fair: { lo: "ປານກາງ", en: "Fair" },
  poor: { lo: "ບໍ່ດີ", en: "Poor" },
  approved: { lo: "ອະນຸມັດ", en: "Approved" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  trucks: { lo: "ລົດ", en: "trucks" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const STATUS_COLORS: Record<string, string> = {
  active: "#4f46e5",
  maintenance: "#d97706",
  suspended: "#dc2626",
};

const STATUS_LABELS: Record<string, { lo: string; en: string }> = {
  active: { lo: "ເປີດໃຊ້", en: "Active" },
  maintenance: { lo: "ປັບປຸງ", en: "Maintenance" },
  suspended: { lo: "ລະງັບ", en: "Suspended" },
};

interface Checkpoint {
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
  checkpoints: Checkpoint[];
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
  {
    id: 8,
    fromLo: "ບໍ່ແຮ່ ຊຽງຂວາງ",
    fromEn: "Xiangkhouang Mine",
    toLo: "ດ່ານນ້ຳພາວ",
    toEn: "Nam Phao Border",
    fromLat: 19.45,
    fromLng: 103.6,
    toLat: 18.39,
    toLng: 105.73,
    distance: "175 km",
    mineralLo: "ສັງກະສີ",
    mineralEn: "Zinc",
    trucksActive: 3,
    dailyVolume: "95 ໂຕນ",
    monthlyVolume: "2,850 ໂຕນ",
    checkpoints: [
      {
        nameLo: "ຈຸດກວດ ຊຽງຂວາງ",
        nameEn: "Xiangkhouang Checkpoint",
        status: "active",
      },
      {
        nameLo: "ຈຸດກວດ ນ້ຳພາວ",
        nameEn: "Nam Phao Checkpoint",
        status: "active",
      },
    ],
    roadCondition: "fair",
    permitRequired: true,
    permitStatus: "pending",
    maxWeightLimit: "28 ໂຕນ",
    avgTripTime: "4.5 ຊົ່ວໂມງ",
    status: "suspended",
    operatorCompanyLo: "ບໍລິສັດ ຊຽງຂວາງ ແຮ່ທາດ",
    operatorCompanyEn: "Xiangkhouang Minerals Co.",
    licenseNumber: "TR-2024-008",
    licenseExpiry: "2025-08-15",
    routeType: "export",
  },
];

const LAOS_CENTER: [number, number] = [18.5, 103.5];
const LAOS_ZOOM = 6;

function getStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "maintenance") return "secondary";
  return "destructive";
}

function getRoadConditionLabel(condition: string, lang: "lo" | "en") {
  if (condition === "good") return t(i18n.good, lang);
  if (condition === "fair") return t(i18n.fair, lang);
  return t(i18n.poor, lang);
}

function getRoadConditionColor(condition: string) {
  if (condition === "good") return "text-[#16a34a]";
  if (condition === "fair") return "text-[#d97706]";
  return "text-[#dc2626]";
}

function FlyToRoute({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 8, { duration: 0.8 });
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

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
        {title}
      </h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string | React.ReactNode;
  valueColor?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-2 flex-wrap">
      <span className="text-sm text-gray-500">{label}</span>
      <span
        className={`text-sm font-medium text-right ${valueColor || "text-foreground"}`}
      >
        {value}
      </span>
    </div>
  );
}

function RouteDetailPanel({
  route,
  language,
  onClose,
}: {
  route: RouteItem;
  language: "lo" | "en";
  onClose: () => void;
}) {
  return (
    <div
      className="absolute top-0 right-0 w-[380px] h-full bg-white dark:bg-[#1a1f2e] z-[1000] border-l border-gray-200 dark:border-gray-700 overflow-y-auto"
      data-testid="panel-route-detail"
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
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-bold text-foreground">
              {language === "lo" ? route.fromLo : route.fromEn}
            </p>
            <ArrowRightIcon className="w-4 h-4 text-gray-400" />
            <p className="font-bold text-foreground">
              {language === "lo" ? route.toLo : route.toEn}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={getStatusBadgeVariant(route.status)}>
              {t(STATUS_LABELS[route.status], language)}
            </Badge>
            <Badge variant="outline">
              {route.routeType === "export"
                ? t(i18n.exportRoute, language)
                : t(i18n.domesticRoute, language)}
            </Badge>
          </div>
        </div>

        <DetailSection title={t(i18n.routeInfo, language)}>
          <DetailRow
            label={t(i18n.distance, language)}
            value={route.distance}
          />
          <DetailRow
            label={t(i18n.avgTripTime, language)}
            value={route.avgTripTime}
          />
          <DetailRow
            label={t(i18n.roadCondition, language)}
            value={getRoadConditionLabel(route.roadCondition, language)}
            valueColor={getRoadConditionColor(route.roadCondition)}
          />
          <DetailRow
            label={t(i18n.maxWeight, language)}
            value={route.maxWeightLimit}
          />
        </DetailSection>

        <DetailSection title={t(i18n.transport, language)}>
          <DetailRow
            label={t(i18n.activeTrucks, language)}
            value={`${route.trucksActive}`}
            valueColor={
              route.trucksActive > 0 ? "text-[#4f46e5]" : "text-[#dc2626]"
            }
          />
          <DetailRow
            label={t(i18n.dailyVolume, language)}
            value={route.dailyVolume}
          />
          <DetailRow
            label={t(i18n.monthlyVolume, language)}
            value={route.monthlyVolume}
          />
        </DetailSection>

        <DetailSection title={t(i18n.checkpointList, language)}>
          <div className="space-y-2">
            {route.checkpoints.map((cp, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2"
                data-testid={`checkpoint-item-${idx}`}
              >
                {cp.status === "active" ? (
                  <CheckCircleIcon className="w-4 h-4 text-[#16a34a] flex-shrink-0" />
                ) : (
                  <CircleIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                )}
                <span className="text-sm text-foreground">
                  {language === "lo" ? cp.nameLo : cp.nameEn}
                </span>
              </div>
            ))}
          </div>
        </DetailSection>

        <DetailSection title={t(i18n.mineral, language)}>
          <DetailRow
            label={t(i18n.mineralType, language)}
            value={language === "lo" ? route.mineralLo : route.mineralEn}
          />
          <DetailRow
            label={t(i18n.permitRequired, language)}
            value={
              route.permitRequired
                ? t(i18n.yes, language)
                : t(i18n.no, language)
            }
          />
          <DetailRow
            label={t(i18n.permitStatus, language)}
            value={
              route.permitStatus === "approved"
                ? t(i18n.approved, language)
                : t(i18n.pending, language)
            }
            valueColor={
              route.permitStatus === "approved"
                ? "text-[#16a34a]"
                : "text-[#d97706]"
            }
          />
        </DetailSection>

        <DetailSection title={t(i18n.operator, language)}>
          <DetailRow
            label={t(i18n.companyName, language)}
            value={
              language === "lo"
                ? route.operatorCompanyLo
                : route.operatorCompanyEn
            }
          />
          <DetailRow
            label={t(i18n.licenseInfo, language)}
            value={route.licenseNumber}
          />
          <DetailRow
            label={t(i18n.licenseExpiry, language)}
            value={route.licenseExpiry}
          />
        </DetailSection>
      </div>
    </div>
  );
}

export default function TransportRoutesPage() {
  const { language } = useLanguage();
  const [search, setSearch] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<RouteItem | null>(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const mapRef = useRef<any>(null);

  const filtered = routeData.filter((r) => {
    const q = normalizeSearchText(search);
    const matchSearch =
      !q ||
      normalizeSearchText(r.fromLo).includes(q) ||
      normalizeSearchText(r.fromEn).includes(q) ||
      normalizeSearchText(r.toLo).includes(q) ||
      normalizeSearchText(r.toEn).includes(q) ||
      normalizeSearchText(r.mineralLo).includes(q) ||
      normalizeSearchText(r.mineralEn).includes(q);
    const matchStatus = !filterStatus || r.status === filterStatus;
    const matchType = !filterType || r.routeType === filterType;
    return matchSearch && matchStatus && matchType;
  });

  const totalTrucks = filtered.reduce((sum, r) => sum + r.trucksActive, 0);
  const totalCheckpoints = filtered.reduce(
    (sum, r) => sum + r.checkpoints.length,
    0,
  );

  const midLat = selectedRoute
    ? (selectedRoute.fromLat + selectedRoute.toLat) / 2
    : 0;
  const midLng = selectedRoute
    ? (selectedRoute.fromLng + selectedRoute.toLng) / 2
    : 0;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] flex flex-col overflow-hidden"
      data-testid="page-transport-routes"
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
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          data-testid="select-status"
        >
          <option value="">{t(i18n.allStatuses, language)}</option>
          <option value="active">{t(i18n.active, language)}</option>
          <option value="maintenance">{t(i18n.maintenance, language)}</option>
          <option value="suspended">{t(i18n.suspended, language)}</option>
        </select>

        <select
          className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-foreground focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          data-testid="select-type"
        >
          <option value="">{t(i18n.allTypes, language)}</option>
          <option value="export">{t(i18n.exportRoute, language)}</option>
          <option value="domestic">{t(i18n.domesticRoute, language)}</option>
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

          {filtered.map((r) => {
            const color = STATUS_COLORS[r.status] || "#4f46e5";
            const isSelected = selectedRoute?.id === r.id;
            return (
              <span key={r.id}>
                <Polyline
                  positions={[
                    [r.fromLat, r.fromLng],
                    [r.toLat, r.toLng],
                  ]}
                  pathOptions={{
                    color,
                    weight: isSelected ? 4 : 2,
                    opacity: isSelected ? 1 : 0.6,
                    dashArray:
                      r.status === "suspended"
                        ? "8 4"
                        : r.status === "maintenance"
                          ? "4 4"
                          : undefined,
                  }}
                />
                <CircleMarker
                  center={[r.fromLat, r.fromLng]}
                  radius={isSelected ? 10 : 7}
                  pathOptions={{
                    fillColor: color,
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.9,
                  }}
                  eventHandlers={{ click: () => setSelectedRoute(r) }}
                >
                  <Popup>
                    <div
                      className="text-xs"
                      data-testid={`popup-route-from-${r.id}`}
                    >
                      <p className="font-semibold">
                        {language === "lo" ? r.fromLo : r.fromEn}
                      </p>
                      <p className="text-gray-500">
                        {language === "lo" ? r.mineralLo : r.mineralEn}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
                <CircleMarker
                  center={[r.toLat, r.toLng]}
                  radius={isSelected ? 8 : 5}
                  pathOptions={{
                    fillColor: color,
                    color: "#fff",
                    weight: 2,
                    fillOpacity: 0.7,
                  }}
                  eventHandlers={{ click: () => setSelectedRoute(r) }}
                >
                  <Popup>
                    <div
                      className="text-xs"
                      data-testid={`popup-route-to-${r.id}`}
                    >
                      <p className="font-semibold">
                        {language === "lo" ? r.toLo : r.toEn}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              </span>
            );
          })}

          {selectedRoute && <FlyToRoute lat={midLat} lng={midLng} />}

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

        {selectedRoute && (
          <RouteDetailPanel
            route={selectedRoute}
            language={language}
            onClose={() => setSelectedRoute(null)}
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
                {t(i18n.totalRoutes, language)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#16a34a]">
                {formatNumber(totalTrucks)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.activeTransport, language)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-bold text-[#d97706]">
                {formatNumber(totalCheckpoints)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t(i18n.checkpoints, language)}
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
