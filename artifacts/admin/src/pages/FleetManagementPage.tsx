import { useState, useMemo, useCallback, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useLanguage } from "@/lib/useLanguage";
import {
  TruckIcon,
  UserIcon,
  NavigationIcon,
  SearchIcon,
  XIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  MapPinIcon,
  PhoneIcon,
  RefreshCwIcon,
  PlusIcon,
  BuildingIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import {
  filterFleetVehicles,
  toFleetVehicle,
  type CompanyVehicleRow,
  type FleetVehicle,
  type FleetVehicleStatus,
} from "@/lib/companyVehicleFleet";
import { normalizeSearchText } from "@/lib/searchText";
import { useLocation } from "wouter";
import { formatNumber } from "@/lib/utils";


type Lang = "lo" | "en";
type Tab = "vehicles" | "drivers" | "gps";
type GpsFilter = "all" | FleetVehicleStatus;
type DocStatus = "expired" | "expiring_soon" | "ok";
type DriverRow = {
  id: string;
  name: string;
  phone: string;
  license: string;
  licenseExpiry: string;
  status: "active" | "off_duty" | "on_leave";
  vehiclePlate: string;
  companyName: string;
};

/* ── helpers ── */
const fmtDate = (d: string | null | undefined) => {
  if (!d) return "-";
  const [y, m, day] = d.slice(0, 10).split("-");
  if (!y || !m || !day) return "-";
  return `${day}/${m}/${y}`;
};
const daysLeft = (d: string) => {
  const time = new Date(d).getTime();
  if (!Number.isFinite(time)) return 0;
  return Math.floor((time - Date.now()) / 86400000);
};

function docStatus(expiryDate: string): DocStatus {
  const today = new Date();
  const expiry = new Date(expiryDate);
  if (!Number.isFinite(expiry.getTime())) return "ok";
  const diff = Math.floor((expiry.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return "expired";
  if (diff <= 60) return "expiring_soon";
  return "ok";
}

function hasLocation(
  vehicle: FleetVehicle,
): vehicle is FleetVehicle & { lat: number; lng: number } {
  return vehicle.lat != null && vehicle.lng != null;
}

function DocBadge({ expiry, label }: { expiry: string; label?: string }) {
  const s = docStatus(expiry);
  const days = daysLeft(expiry);
  const map: Record<DocStatus, { cls: string; text: string }> = {
    expired: {
      cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      text: "ໝົດອາຍຸ",
    },
    expiring_soon: {
      cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      text: `ໃກ້ໝົດ ${days}ວ`,
    },
    ok: {
      cls: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      text: "ໃຊ້ໄດ້",
    },
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border-0 ${map[s]?.cls}`}
    >
      {s === "expired" ? (
        <XIcon className="size-2.5" />
      ) : s === "expiring_soon" ? (
        <AlertTriangleIcon className="size-2.5" />
      ) : (
        <CheckCircle2Icon className="size-2.5" />
      )}
      {label ?? map[s]?.text}
    </span>
  );
}

const STATUS_COLOR: Record<string, string> = {
  in_transit: "#3b82f6",
  stopped: "#ef4444",
  maintenance: "#f59e0b",
  offline: "#64748b",
};

/* ── Leaflet map fly-to helper ── */
function FlyTo({
  lat,
  lng,
  trigger,
}: {
  lat: number | null;
  lng: number | null;
  trigger: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null && trigger > 0) {
      map.flyTo([lat, lng], 10, { duration: 1.2 });
    }
  }, [lat, lng, map, trigger]);
  return null;
}

export default function FleetManagementPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const lo = (l: string, e: string) => (lang === "lo" ? l : e);
  const [, setLocation] = useLocation();
  const { data: vehicleResponse, isLoading, refetch } = useQuery<
    { status?: string; data?: CompanyVehicleRow[] } | CompanyVehicleRow[]
  >({
    queryKey: ["/api/company-vehicles"],
  });

  const [tab, setTab] = useState<Tab>("vehicles");
  const [vSearch, setVSearch] = useState("");
  const [dSearch, setDSearch] = useState("");
  const [gpsFilter, setGpsFilter] = useState<GpsFilter>("all");
  const [focusVehicle, setFocusVehicle] = useState<FleetVehicle | null>(null);
  const [flyTrigger, setFlyTrigger] = useState(0);

  const vehicleRows = useMemo(() => {
    if (Array.isArray(vehicleResponse)) return vehicleResponse;
    return vehicleResponse?.data ?? [];
  }, [vehicleResponse]);

  const vehicles = useMemo(
    () => vehicleRows.map((row) => toFleetVehicle(row)),
    [vehicleRows],
  );

  const drivers = useMemo<DriverRow[]>(
    () =>
      vehicles
        .filter((vehicle) => vehicle.driverName)
        .map((vehicle) => ({
          id: vehicle.id,
          name: vehicle.driverName ?? "-",
          phone: vehicle.driverPhone ?? "-",
          license: vehicle.driverLicense ?? "-",
          licenseExpiry: vehicle.driverLicenseExpiry ?? "2099-01-01",
          status: vehicle.status === "offline" ? "off_duty" : "active",
          vehiclePlate: vehicle.plate,
          companyName: vehicle.companyName,
        })),
    [vehicles],
  );

  /* ── Filtered lists ── */
  const filteredVehicles = useMemo(() => {
    return filterFleetVehicles(vehicles, vSearch);
  }, [vehicles, vSearch]);

  const filteredDrivers = useMemo(() => {
    const q = normalizeSearchText(dSearch);
    return drivers.filter(
      (d) =>
        !q ||
        normalizeSearchText(d.name).includes(q) ||
        normalizeSearchText(d.license).includes(q),
    );
  }, [drivers, dSearch]);

  const filteredGps = useMemo(() => {
    if (gpsFilter === "all") return vehicles;
    return vehicles.filter((v) => v.status === gpsFilter);
  }, [vehicles, gpsFilter]);

  const mappableGps = useMemo(
    () => filteredGps.filter(hasLocation),
    [filteredGps],
  );

  /* ── View in map ── */
  const viewInMap = useCallback((v: FleetVehicle) => {
    setFocusVehicle(v);
    setTab("gps");
    setFlyTrigger((t) => t + 1);
  }, []);

  /* ── KPI stats ── */
  const kpi = useMemo(
    () => ({
      total: vehicles.length,
      inTransit: vehicles.filter((v) => v.status === "in_transit").length,
      stopped: vehicles.filter((v) => v.status === "stopped").length,
      maintenance: vehicles.filter((v) => v.status === "maintenance").length,
      expiredDocs: vehicles.filter(
        (v) =>
          docStatus(v.inspectionExpiry) === "expired" ||
          (v.driverLicenseExpiry
            ? docStatus(v.driverLicenseExpiry) === "expired"
            : false),
      ).length,
    }),
    [vehicles],
  );

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "vehicles", label: lo("ຂໍ້ມູນພາຫະນະ", "Vehicles"), icon: TruckIcon },
    { id: "drivers", label: lo("ຂໍ້ມູນຄົນຂັບ", "Drivers"), icon: UserIcon },
    { id: "gps", label: lo("ຕິດຕາມ GPS", "Live GPS"), icon: NavigationIcon },
  ];

  return (
    <div className="pt-[82px] pb-6 px-4 sm:px-6 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      {/* ── Page Header ── */}
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0891b2] to-[#0e7490] flex items-center justify-center shrink-0">
          <TruckIcon className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-[18px] font-bold text-[#1e293b] dark:text-white leading-tight">
            {lo("ຄຸ້ມຄອງພາຫະນະ ແລະ ຄົນຂັບ", "Vehicle & Driver Management")}
          </h1>
          <p className="text-[11px] text-[#64748b]">
            {lo(
              "ຕິດຕາມ GPS, ເອກະສານ ແລະ ການຜູກຄົນຂັບ",
              "GPS tracking, documents & driver binding",
            )}
          </p>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-5">
        {[
          { label: lo("ທັງໝົດ", "Total"), value: kpi.total, color: "#4f46e5" },
          {
            label: lo("ກຳລັງໄປ", "In-Transit"),
            value: kpi.inTransit,
            color: "#3b82f6",
          },
          { label: lo("ຈອດ", "Stopped"), value: kpi.stopped, color: "#ef4444" },
          {
            label: lo("ຊ່ອມ", "Maintenance"),
            value: kpi.maintenance,
            color: "#f59e0b",
          },
          {
            label: lo("ເອກະສານໝົດ", "Docs Expired"),
            value: kpi.expiredDocs,
            color: "#dc2626",
          },
        ].map(({ label, value, color }) => (
          <Card
            key={label}
            className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-3 text-center"
          >
            <p className="text-[20px] font-bold" style={{ color }}>
              {value}
            </p>
            <p className="text-[10px] text-[#64748b] mt-0.5">{label}</p>
          </Card>
        ))}
      </div>

      {/* ── Tab Selector ── */}
      <div className="flex gap-1 bg-[#f1f5f9] dark:bg-[#1a1d2e] rounded-[16px] p-1 mb-4 w-fit border border-[#e2e8f0] dark:border-[#2d3348]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-[12px] text-[12px] font-semibold transition-all ${active ? "bg-white dark:bg-[#0f111a] text-[#4f46e5] shadow-sm" : "text-[#64748b] hover:text-[#1e293b] dark:text-white dark:hover:text-white"}`}
            >
              <Icon className="size-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════ */}
      {/* TAB 1: VEHICLES                               */}
      {/* ══════════════════════════════════════════════ */}
      {tab === "vehicles" && (
        <Card className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
            <div className="relative flex-1 max-w-xs">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
              <Input
                value={vSearch}
                onChange={(e) => setVSearch(e.target.value)}
                placeholder={lo("ຄົ້ນຫາທະບຽນ...", "Search plate...")}
                className="pl-8 h-8 text-xs rounded-[10px]"
              />
            </div>
            <button
              onClick={() => setLocation("/company-management")}
              className="h-8 flex items-center gap-1.5 rounded-xl bg-[#0f766e] px-3 text-[11px] font-semibold text-white hover:bg-[#115e59]"
            >
              <PlusIcon className="size-3.5" />
              {lo("ເພີ່ມຜ່ານບໍລິສັດ", "Add via Company")}
            </button>
            <button
              onClick={() => void refetch()}
              className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#94a3b8]"
              title={lo("ໂຫຼດໃໝ່", "Refresh")}
            >
              <RefreshCwIcon
                className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {/* Table header */}
          <div className="hidden sm:grid grid-cols-[110px_1.2fr_90px_130px_150px_170px] gap-x-3 px-4 py-2 bg-[#f8faff] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {[
              lo("ທະບຽນ", "Plate"),
              lo("ພາຫະນະ / ບໍລິສັດ", "Vehicle / Company"),
              lo("ໂຕນ", "Ton"),
              lo("ຕິດຕາມເຕັກນິກ", "Inspection"),
              lo("ຄົນຂັບ / GPS", "Driver / GPS"),
              lo("ສະຖານະ", "Status"),
            ].map((h) => (
              <span
                key={h}
                className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide"
              >
                {h}
              </span>
            ))}
          </div>

          {isLoading && (
            <div className="px-4 py-10 text-center text-[12px] text-[#64748b]">
              {lo("ກຳລັງໂຫຼດຂໍ້ມູນພາຫະນະ...", "Loading vehicles...")}
            </div>
          )}
          {!isLoading && filteredVehicles.length === 0 && (
            <div className="px-4 py-10 text-center">
              <BuildingIcon className="mx-auto mb-2 size-7 text-[#94a3b8]" />
              <p className="text-[13px] font-semibold text-[#334155] dark:text-[#e2e8f0]">
                {lo(
                  "ຍັງບໍ່ມີພາຫະນະທີ່ຜູກກັບບໍລິສັດ",
                  "No company vehicles yet",
                )}
              </p>
              <p className="mt-1 text-[11px] text-[#64748b]">
                {lo(
                  "ເພີ່ມພາຫະນະໃນໜ້າບໍລິສັດ ແລ້ວຂໍ້ມູນຈະມາສະແດງຢູ່ນີ້",
                  "Add vehicles on a company page and they will appear here.",
                )}
              </p>
            </div>
          )}
          {filteredVehicles.map((v) => {
            const inspSt = docStatus(v.inspectionExpiry);
            const drvSt = v.driverLicenseExpiry
              ? docStatus(v.driverLicenseExpiry)
              : null;
            const hasExpired = inspSt === "expired" || drvSt === "expired";
            const weight = v.maxWeightTon != null ? `${v.maxWeightTon}T` : "-";
            const editCompanyVehicle = () => {
              if (v.companyId) {
                setLocation(`/company-management/${v.companyId}?tab=machinery`);
              }
            };
            return (
              <div
                key={v.id}
                className={`px-4 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0 ${hasExpired ? "bg-red-50/40 dark:bg-red-950/10" : ""}`}
              >
                {/* Mobile layout */}
                <div className="sm:hidden flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                      {v.plate}
                    </span>
                    <VStatusBadge status={v.status} />
                  </div>
                  <p className="text-[11px] text-[#64748b]">
                    {v.type} • {v.companyName} • {formatNumber(weight)}
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <DocBadge expiry={v.inspectionExpiry} />
                    {v.driverName && (
                      <span className="text-[11px] text-[#64748b]">
                        {v.driverName}
                      </span>
                    )}
                    <span className="text-[11px] text-[#64748b]">
                      {v.gpsEnabled
                        ? v.gpsImei || lo("GPS ເປີດ", "GPS enabled")
                        : lo("ບໍ່ຕິດ GPS", "No GPS")}
                    </span>
                  </div>
                  <div className="flex gap-2 mt-1">
                    <button
                      onClick={editCompanyVehicle}
                      disabled={!v.companyId}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#eef2ff] text-[#4f46e5] hover:bg-[#e0e7ff]"
                    >
                      <BuildingIcon className="size-3" />
                      {lo("ໄປໜ້າບໍລິສັດ", "Company")}
                    </button>
                    <button
                      onClick={() => viewInMap(v)}
                      disabled={!hasLocation(v)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#f0fdf4] text-green-700 hover:bg-[#dcfce7] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <MapPinIcon className="size-3" />
                      {lo("ເບິ່ງໃນແຜນທີ່", "View in Map")}
                    </button>
                  </div>
                </div>
                {/* Desktop layout */}
                <div className="hidden sm:grid grid-cols-[110px_1.2fr_90px_130px_150px_170px] gap-x-3 items-center">
                  <span className="text-[12px] font-bold text-[#1e293b] dark:text-white">
                    {v.plate}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate">
                      {v.type}
                    </p>
                    <p className="text-[10px] text-[#64748b] truncate">
                      {v.companyName}
                    </p>
                  </div>
                  <span className="text-[12px] text-[#64748b]">
                    {formatNumber(weight)}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <DocBadge expiry={v.inspectionExpiry} />
                    <span className="text-[9px] text-[#94a3b8]">
                      {fmtDate(v.inspectionExpiry)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    {v.driverName ? (
                      <>
                        <span className="text-[11px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate">
                          {v.driverName}
                        </span>
                        {v.driverLicenseExpiry && (
                          <DocBadge
                            expiry={v.driverLicenseExpiry}
                            label={
                              docStatus(v.driverLicenseExpiry) === "ok"
                                ? lo("ໃບຂັບຂີ່ໃຊ້ໄດ້", "License OK")
                                : undefined
                            }
                          />
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-[#94a3b8] italic">
                        {lo("ບໍ່ມີ", "Unassigned")}
                      </span>
                    )}
                    <span className="text-[10px] text-[#64748b] truncate">
                      {v.gpsEnabled
                        ? v.gpsImei || lo("GPS ເປີດ", "GPS enabled")
                        : lo("ບໍ່ຕິດ GPS", "No GPS")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <VStatusBadge status={v.status} />
                    <button
                      onClick={editCompanyVehicle}
                      disabled={!v.companyId}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5] hover:bg-[#e0e7ff]"
                      title={lo("ແກ້ໃນໜ້າບໍລິສັດ", "Edit on company page")}
                    >
                      <BuildingIcon className="size-3.5" />
                    </button>
                    <button
                      onClick={() => viewInMap(v)}
                      disabled={!hasLocation(v)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#f0fdf4] text-green-700 hover:bg-[#dcfce7] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      <MapPinIcon className="size-3" />
                      {lo("ເບິ່ງໃນແຜນທີ່", "View on Map")}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* ══════════════════════════════════════════════ */}
      {/* TAB 2: DRIVERS                                */}
      {/* ══════════════════════════════════════════════ */}
      {tab === "drivers" && (
        <Card className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="relative max-w-xs">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
              <Input
                value={dSearch}
                onChange={(e) => setDSearch(e.target.value)}
                placeholder={lo("ຄົ້ນຫາຊື່/ໃບຂັບ...", "Search name/license...")}
                className="pl-8 h-8 text-xs rounded-[10px]"
              />
            </div>
          </div>

          <div className="hidden sm:grid grid-cols-[1fr_120px_130px_100px_120px_80px] gap-x-3 px-4 py-2 bg-[#f8faff] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {[
              lo("ຊື່", "Name"),
              lo("ໃບຂັບຂີ່", "License"),
              lo("ໂທລະສັບ", "Phone"),
              lo("ຫມົດອາຍຸ", "Expiry"),
              lo("ລົດທີ່ຜູກ", "Vehicle"),
              lo("ສະຖານະ", "Status"),
            ].map((h) => (
              <span
                key={h}
                className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide"
              >
                {h}
              </span>
            ))}
          </div>

          {!isLoading && filteredDrivers.length === 0 && (
            <div className="px-4 py-10 text-center text-[12px] text-[#64748b]">
              {lo(
                "ຍັງບໍ່ມີຂໍ້ມູນຄົນຂັບຈາກພາຫະນະຂອງບໍລິສັດ",
                "No driver data from company vehicles yet.",
              )}
            </div>
          )}
          {filteredDrivers.map((d) => {
            const licSt = docStatus(d.licenseExpiry);
            return (
              <div
                key={d.id}
                className={`px-4 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0 ${licSt === "expired" ? "bg-red-50/40 dark:bg-red-950/10" : ""}`}
              >
                <div className="sm:hidden flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                      {d.name}
                    </span>
                    <DrvStatusBadge status={d.status} />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-[#64748b]">
                      {d.license}
                    </span>
                    <DocBadge expiry={d.licenseExpiry} />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#64748b]">
                    <PhoneIcon className="size-3" />
                    {d.phone}
                  </div>
                  <span className="text-[11px] text-[#4f46e5]">
                    {d.vehiclePlate} • {d.companyName}
                  </span>
                </div>
                <div className="hidden sm:grid grid-cols-[1fr_120px_130px_100px_120px_80px] gap-x-3 items-center">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-[#eef2ff] dark:bg-[#1e2040] flex items-center justify-center shrink-0">
                      <UserIcon className="size-3.5 text-[#4f46e5]" />
                    </div>
                    <span className="text-[12px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate">
                      {d.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#64748b]">
                    {d.license}
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-[#64748b]">
                    <PhoneIcon className="size-3 shrink-0" />
                    {d.phone}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <DocBadge expiry={d.licenseExpiry} />
                    <span className="text-[9px] text-[#94a3b8]">
                      {fmtDate(d.licenseExpiry)}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#4f46e5] font-medium truncate">
                    {d.vehiclePlate}
                    <span className="block text-[9px] font-normal text-[#94a3b8] truncate">
                      {d.companyName}
                    </span>
                  </span>
                  <DrvStatusBadge status={d.status} />
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* ══════════════════════════════════════════════ */}
      {/* TAB 3: GPS LIVE MAP                           */}
      {/* ══════════════════════════════════════════════ */}
      {tab === "gps" && (
        <div className="flex flex-col gap-3">
          {/* Filter chips */}
          <div className="flex flex-wrap gap-2">
            {(
              ["all", "in_transit", "stopped", "maintenance", "offline"] as const
            ).map((f) => (
              <button
                key={f}
                onClick={() => setGpsFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${gpsFilter === f ? "bg-[#4f46e5] text-white border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]"}`}
              >
                {f === "all"
                  ? lo("ທັງໝົດ", "All")
                  : f === "in_transit"
                    ? lo("ກຳລັງໄປ", "In-Transit")
                    : f === "stopped"
                      ? lo("ຈອດ", "Stopped")
                      : f === "maintenance"
                        ? lo("ຊ່ອມ", "Maintenance")
                        : lo("Offline", "Offline")}
              </button>
            ))}
            {focusVehicle && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#f0fdf4] border border-green-300 text-green-700">
                <MapPinIcon className="size-3" />
                {lo("ກຳລັງໂຊ:", "Focused:")} {focusVehicle.plate}
              </span>
            )}
          </div>

          {/* Map + side panel */}
          <div className="flex flex-col lg:flex-row gap-3">
            <Card
              className="flex-1 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
              style={{ height: 520 }}
            >
              <MapContainer
                center={[17.97, 102.63]}
                zoom={6}
                style={{ width: "100%", height: "100%" }}
                className="rounded-[20px]"
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="&copy; OpenStreetMap contributors"
                />
                <FlyTo
                  lat={focusVehicle?.lat ?? null}
                  lng={focusVehicle?.lng ?? null}
                  trigger={flyTrigger}
                />
                {mappableGps.map((v) => {
                  const isFocused = focusVehicle?.id === v.id;
                  const color = STATUS_COLOR[v.status] ?? "#6b7280";
                  return (
                    <CircleMarker
                      key={v.id}
                      center={[v.lat, v.lng]}
                      radius={isFocused ? 14 : 10}
                      pathOptions={{
                        fillColor: color,
                        color: isFocused ? "#1e293b" : color,
                        weight: isFocused ? 3 : 1.5,
                        fillOpacity: 0.9,
                      }}
                      eventHandlers={{ click: () => setFocusVehicle(v) }}
                    >
                      <Popup>
                        <div className="min-w-[160px] font-['Noto_Sans_Lao','Inter',sans-serif]">
                          <p className="font-bold text-[13px] text-[#1e293b] dark:text-white mb-1">
                            {v.plate}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            <span className="font-semibold">
                              {lo("ຄົນຂັບ", "Driver")}:
                            </span>{" "}
                            {v.driverName ?? lo("ບໍ່ມີຄົນຂັບ", "No driver")}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            <span className="font-semibold">
                              {lo("ຄວາມໄວ", "Speed")}:
                            </span>{" "}
                            {v.speed} km/h
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            <span className="font-semibold">
                              {lo("ບໍລິສັດ", "Company")}:
                            </span>{" "}
                            {v.companyName}
                          </p>
                          {v.lastSeen && (
                            <p className="text-[10px] text-[#94a3b8]">
                              {fmtDate(v.lastSeen)}
                            </p>
                          )}
                          <div className="mt-1.5">
                            <VStatusBadge status={v.status} />
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
            </Card>

            {/* Side panel */}
            <div className="w-full lg:w-[280px] shrink-0 flex flex-col gap-2 overflow-y-auto max-h-[520px]">
              {!isLoading && filteredGps.length === 0 && (
                <Card className="rounded-[16px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 text-center text-[12px] text-[#64748b]">
                  {lo("ບໍ່ພົບພາຫະນະຕາມຕົວກອງ", "No vehicles match this filter.")}
                </Card>
              )}
              {filteredGps.map((v) => {
                const isFocused = focusVehicle?.id === v.id;
                const color = STATUS_COLOR[v.status] ?? "#6b7280";
                const canFly = hasLocation(v);
                return (
                  <Card
                    key={v.id}
                    onClick={() => {
                      setFocusVehicle(v);
                      if (canFly) setFlyTrigger((t) => t + 1);
                    }}
                    className={`rounded-[16px] border cursor-pointer transition-all p-3 ${isFocused ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e2040]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:border-[#4f46e5]/50"}`}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ background: color }}
                      />
                      <span className="text-[12px] font-bold text-[#1e293b] dark:text-white flex-1">
                        {v.plate}
                      </span>
                      <span className="text-[11px] text-[#64748b]">
                        {v.speed} km/h
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748b] mt-1 truncate">
                      {v.driverName ?? lo("ບໍ່ມີຄົນຂັບ", "No driver")}
                    </p>
                    <p className="text-[10px] text-[#4f46e5] mt-0.5 truncate">
                      {v.companyName}
                    </p>
                    {!canFly && (
                      <p className="text-[10px] text-[#94a3b8] mt-0.5">
                        {lo("ຍັງບໍ່ມີພິກັດ GPS", "No GPS coordinate yet")}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

/* ── Inline badge helpers ── */
function VStatusBadge({ status }: { status: string }) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const map: Record<string, string> = {
    in_transit:
      "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    stopped: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    maintenance:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    offline: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300",
  };
  const label: Record<string, string> = isLo
    ? {
        in_transit: "ກຳລັງໄປ",
        stopped: "ຈອດ",
        maintenance: "ຊ່ອມ",
        offline: "Offline",
      }
    : {
        in_transit: "In Transit",
        stopped: "Stopped",
        maintenance: "Maintenance",
        offline: "Offline",
      };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${map[status] ?? ""}`}
    >
      {label[status] ?? status}
    </span>
  );
}

function DrvStatusBadge({ status }: { status: string }) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const map: Record<string, string> = {
    active:
      "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    off_duty: "bg-[#f1f5f9] text-[#64748b]",
    on_leave:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  };
  const label: Record<string, string> = isLo
    ? { active: "ເຮັດວຽກ", off_duty: "ໝົດວຽກ", on_leave: "ລາພັກ" }
    : { active: "On Duty", off_duty: "Off Duty", on_leave: "On Leave" };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${map[status] ?? ""}`}
    >
      {label[status] ?? status}
    </span>
  );
}
