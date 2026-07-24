import { useState, useMemo, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { PlateCountryFlag } from "@/components/PlateCountryFlag";
import { PLATE_COUNTRIES, DEFAULT_PLATE_COUNTRY } from "@/lib/plateCountries";
import {
  ArrowLeftIcon,
  PhoneIcon,
  MailIcon,
  GlobeIcon,
  SearchIcon,
  FilterIcon,
  RefreshCwIcon,
  DownloadIcon,
  EyeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  AlertTriangleIcon,
  SparklesIcon,
  MapPinIcon,
  BuildingIcon,
  CalendarIcon,
  UserIcon,
  BarChart2Icon,
  TruckIcon,
  ShipIcon,
  CogIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  CheckIcon,
  ClipboardListIcon,
  FileTextIcon,
  DollarSignIcon,
  ShieldCheckIcon,
  ClockIcon,
  TrendingUpIcon,
  WalletIcon,
  PrinterIcon,
  LayersIcon,
  ActivityIcon,
  Building2Icon,
  CheckCircleIcon,
  UploadIcon,
  PackageIcon,
  ExternalLinkIcon,
  WarehouseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  InfoIcon,
  ChevronDownIcon,
  MinusIcon,
} from "lucide-react";
import { Link, useRoute, useLocation, useSearchParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  loadWallets,
  loadTxns,
  fmtLAK,
  fmtUSD,
  USD_RATE,
} from "@/lib/walletStore";
import { type CompanyData } from "@/lib/companyData";
import { formatNumber } from "@/lib/utils";
import { useMasterCompany } from "@/hooks/useMasterData";
import { MapContainer, TileLayer, Polygon as LeafletPolygon } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { SavedCalculation } from "@/lib/calculationStore";
import { normalizeSearchText } from "@/lib/searchText";
// CompanyAccessPanel import removed when the System Access tab was
// retired. Re-add this import + a render block if the tab returns.
import { CompanyAddressAndBanksPanel } from "@/components/CompanyAddressAndBanksPanel";
import {
  DateRangeFilter,
  type DateRange,
  computePreset,
} from "@/components/DateRangeFilter";
import { CompanyStockyardSection } from "@/components/CompanyStockyardSection";
import { CompanyMachinerySection } from "@/components/CompanyMachinerySection";
import { CompanyLaborSection } from "@/components/CompanyLaborSection";
import { CompanyOverviewDashboard } from "@/components/CompanyOverviewDashboard";
import { CompanyWalletSection } from "@/components/CompanyWalletSection";
import { MTSTableFooter } from "@/components/MTSTableFooter";
import { fetchSystemConfig } from "@/lib/systemConfig";

const tabs = [
  "ພາບລວມ",
  "ຂໍ້ມູນບໍລິສັດ",
  "ກະເປົາເງິນ",
  "ໂຄງການສຳປະທານ",
  "ເອກະສານສັນຍາ ແລະ ໃບອະນຸຍາດ",
  "ບັນຊີແຮ່ທາດ",
  "ຂໍ້ມູນລານພັກແຮ່ທາດ",
  "ຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ",
  "ຈັດການແຮງງານ",
];
// Per-tab icons (parallel to `tabs`) — drives the segmented pill tab bar.
const tabIcons = [
  BarChart2Icon,
  Building2Icon,
  WalletIcon,
  MapPinIcon,
  FileTextIcon,
  PackageIcon,
  LayersIcon,
  CogIcon,
  UserIcon,
];
// URL slugs (parallel to `tabs`) — the active tab is mirrored to the
// `?tab=<slug>` query param so it survives Back/Forward and copied links.
// Order MUST stay in sync with `tabs` / `tabIcons` above. The "access"
// tab (System Access / CompanyAccessPanel) was removed per PM brief —
// access management now lives elsewhere. The slug stays out of this
// list so old ?tab=access links fall through to the overview tab.
const TAB_SLUGS = [
  "overview",
  "company",
  "wallet",
  "concessions",
  "contracts",
  "mineral_ledger",
  "stockpiles",
  "machinery",
  "labor",
] as const;

type VehicleCategory = "machinery" | "truck" | "boat";
type VehicleStatus = "active" | "maintenance" | "inactive";

interface CompanyVehicle {
  id: number;
  category: VehicleCategory;
  name: string;
  brand: string;
  model: string;
  plateNumber: string;
  registrationNumber: string;
  plateCountry?: string | null;
  year: number;
  capacity: string;
  maxWeightTon?: string | number | null;
  status: VehicleStatus;
  lastInspection: string;
  nextInspection: string;
  driver: string;
  driverPhone?: string | null;
  driverLicense?: string | null;
  driverLicenseExpiry?: string | null;
  gpsEnabled?: boolean;
  gpsImei?: string | null;
  gpsProvider?: string | null;
  gpsStatus?: "moving" | "stopped" | "offline" | "maintenance";
  currentLat?: string | number | null;
  currentLng?: string | number | null;
  speedKph?: string | number | null;
  lastSeen?: string | null;
  note: string;
}

const VEHICLE_CATEGORIES: {
  key: VehicleCategory;
  label: string;
  icon: typeof TruckIcon;
}[] = [
  { key: "machinery", label: "ກົນຈັກໜັກ", icon: CogIcon },
  { key: "truck", label: "ລົດຂົນສົ່ງ", icon: TruckIcon },
  { key: "boat", label: "ເຮືອຂົນສົ່ງ", icon: ShipIcon },
];

const VEHICLE_STATUS_MAP: Record<
  VehicleStatus,
  { label: string; cls: string }
> = {
  active: {
    label: "ກຳລັງໃຊ້ງານ",
    cls: "bg-[#eefff5] hover:bg-[#eefff5] text-[#059669]",
  },
  maintenance: {
    label: "ກຳລັງສ້ອມແປງ",
    cls: "bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f59e0b]",
  },
  inactive: {
    label: "ຢຸດໃຊ້ງານ",
    cls: "bg-[#fef2f2] hover:bg-[#fef2f2] text-[#ef4444]",
  },
};

function getMineralDotColor(mineral: string): string {
  const m = normalizeSearchText(mineral);
  if (m.includes("gold") || m.includes("ຄຳ") || m.includes("ທອງຄຳ"))
    return "bg-[#f59e0b]";
  if (m.includes("copper") || m.includes("ທອງແດງ")) return "bg-[#ea580c]";
  if (m.includes("iron") || m.includes("ເຫຼັກ")) return "bg-[#64748b]";
  if (m.includes("coal") || m.includes("ຖ່ານຫີນ")) return "bg-[#1e293b]";
  if (m.includes("tin") || m.includes("ດີບຸກ") || m.includes("ກົ່ວ"))
    return "bg-[#8b5cf6]";
  if (m.includes("barite") || m.includes("ບາຣິດ")) return "bg-[#06b6d4]";
  return "bg-[#4f46e5]";
}

function getPaymentStatus(calc: SavedCalculation): {
  status: string;
  statusType: "paid" | "late" | "overdue" | "pending";
  note: string;
} {
  if (calc.status === "approved") {
    return { status: "ຈ່າຍແລ້ວ", statusType: "paid", note: "ຊຳລະແລ້ວ" };
  }
  if (calc.status === "rejected") {
    return {
      status: "ຖືກປະຕິເສດ",
      statusType: "overdue",
      note: "ການຄິດໄລ່ຖືກປະຕິເສດ",
    };
  }
  return { status: "ລໍຖ້າຊຳລະ", statusType: "pending", note: "ລໍຖ້າອະນຸມັດ" };
}

function VehicleFormModal({
  vehicle,
  onSave,
  onClose,
}: {
  vehicle: CompanyVehicle | null;
  onSave: (v: CompanyVehicle) => void;
  onClose: () => void;
}) {
  const isEdit = !!vehicle;
  const [form, setForm] = useState<Omit<CompanyVehicle, "id">>({
    category: vehicle?.category || "truck",
    name: vehicle?.name || "",
    brand: vehicle?.brand || "",
    model: vehicle?.model || "",
    plateNumber: vehicle?.plateNumber || "",
    registrationNumber: vehicle?.registrationNumber || "",
    plateCountry: vehicle?.plateCountry || DEFAULT_PLATE_COUNTRY,
    year: vehicle?.year || new Date().getFullYear(),
    capacity: vehicle?.capacity || "",
    maxWeightTon: vehicle?.maxWeightTon || "",
    status: vehicle?.status || "active",
    lastInspection: vehicle?.lastInspection || "",
    nextInspection: vehicle?.nextInspection || "",
    driver: vehicle?.driver || "",
    driverPhone: vehicle?.driverPhone || "",
    driverLicense: vehicle?.driverLicense || "",
    driverLicenseExpiry: vehicle?.driverLicenseExpiry || "",
    gpsEnabled: vehicle?.gpsEnabled || false,
    gpsImei: vehicle?.gpsImei || "",
    gpsProvider: vehicle?.gpsProvider || "",
    gpsStatus: vehicle?.gpsStatus || "offline",
    currentLat: vehicle?.currentLat || "",
    currentLng: vehicle?.currentLng || "",
    speedKph: vehicle?.speedKph || "",
    lastSeen: vehicle?.lastSeen || "",
    note: vehicle?.note || "",
  });

  const fieldLabel = " text-xs text-[#475569] font-medium mb-1.5 block";
  const fieldInput =
    "w-full border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2 text-sm  text-[#202020] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";

  const handleSubmit = () => {
    const hasVehicleIdentity =
      form.name.trim() ||
      form.plateNumber.trim() ||
      form.registrationNumber.trim();
    if (!hasVehicleIdentity) return;
    onSave({ ...form, id: vehicle?.id || 0 } as CompanyVehicle);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
      onClick={onClose}
      data-testid="dialog-vehicle-form-overlay"
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-2xl mx-4 p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        data-testid="dialog-vehicle-form"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className=" font-bold text-lg text-[#202020] dark:text-[#e2e8f0]">
            {isEdit ? "ແກ້ໄຂຂໍ້ມູນ" : "ເພີ່ມກົນຈັກໜັກ / ລົດ / ເຮືອ ໃໝ່"}
          </h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#f1f5f9]"
            data-testid="button-close-vehicle-form"
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>ປະເພດ</label>
            <SearchableDropdown
              value={form.category}
              onChange={(val) =>
                setForm({ ...form, category: val as VehicleCategory })
              }
              options={VEHICLE_CATEGORIES.map((c) => ({
                value: c.key,
                label: c.label,
              }))}
              data-testid="select-vehicle-category"
            />
          </div>
          <div>
            <label className={fieldLabel}>ສະຖານະ</label>
            <SearchableDropdown
              value={form.status}
              onChange={(val) =>
                setForm({ ...form, status: val as VehicleStatus })
              }
              options={Object.entries(VEHICLE_STATUS_MAP).map(([k, v]) => ({
                value: k,
                label: v.label,
              }))}
              data-testid="select-vehicle-status"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={fieldLabel}>ຊື່ / ລາຍລະອຽດ</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="ເຊັ່ນ: ລົດບັນທຸກໜັກ, ລົດຂຸດ Excavator..."
              className={fieldInput}
              data-testid="input-vehicle-name"
            />
          </div>
          <div>
            <label className={fieldLabel}>ຍີ່ຫໍ້</label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="ເຊັ່ນ: Caterpillar, Hino..."
              className={fieldInput}
              data-testid="input-vehicle-brand"
            />
          </div>
          <div>
            <label className={fieldLabel}>ລຸ້ນ / Model</label>
            <input
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="ເຊັ່ນ: CAT 320, 700 Series..."
              className={fieldInput}
              data-testid="input-vehicle-model"
            />
          </div>
          <div>
            <label className={fieldLabel}>ປ້າຍທະບຽນ</label>
            <input
              type="text"
              value={form.plateNumber}
              onChange={(e) =>
                setForm({ ...form, plateNumber: e.target.value })
              }
              placeholder="ເຊັ່ນ: ກທ 5521"
              className={fieldInput}
              data-testid="input-vehicle-plate"
            />
          </div>
          <div>
            <label className={fieldLabel}>ປະເທດປ້າຍທະບຽນ</label>
            <SearchableDropdown
              value={form.plateCountry || DEFAULT_PLATE_COUNTRY}
              onChange={(val) => setForm({ ...form, plateCountry: val })}
              options={PLATE_COUNTRIES.map((c) => ({
                value: c.code,
                label: `${c.laoName} (${c.code})`,
              }))}
              data-testid="select-vehicle-plate-country"
            />
          </div>
          <div>
            <label className={fieldLabel}>ເລກທະບຽນ</label>
            <input
              type="text"
              value={form.registrationNumber}
              onChange={(e) =>
                setForm({ ...form, registrationNumber: e.target.value })
              }
              placeholder="ເຊັ່ນ: TRK-2024-001"
              className={fieldInput}
              data-testid="input-vehicle-reg"
            />
          </div>
          <div>
            <label className={fieldLabel}>ສົກປີຜະລິດ</label>
            <input
              type="number"
              value={form.year}
              onChange={(e) =>
                setForm({ ...form, year: parseInt(e.target.value) || 2024 })
              }
              className={fieldInput}
              data-testid="input-vehicle-year"
            />
          </div>
          <div>
            <label className={fieldLabel}>ກຳລັງບັນທຸກ / ຄວາມຈຸ</label>
            <input
              type="text"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              placeholder="ເຊັ່ນ: 25 ໂຕນ, 20,000 ລິດ..."
              className={fieldInput}
              data-testid="input-vehicle-capacity"
            />
          </div>
          <div>
            <label className={fieldLabel}>ນ້ຳໜັກບັນທຸກສູງສຸດ (ໂຕນ)</label>
            <input
              type="number"
              step="0.01"
              value={form.maxWeightTon ?? ""}
              onChange={(e) => setForm({ ...form, maxWeightTon: e.target.value })}
              placeholder="ເຊັ່ນ: 25.5"
              className={fieldInput}
              data-testid="input-vehicle-max-weight"
            />
          </div>
          <div>
            <label className={fieldLabel}>ຜູ້ຂັບ / ນາຍເຮືອ</label>
            <input
              type="text"
              value={form.driver}
              onChange={(e) => setForm({ ...form, driver: e.target.value })}
              placeholder="ຊື່ຜູ້ຮັບຜິດຊອບ"
              className={fieldInput}
              data-testid="input-vehicle-driver"
            />
          </div>
          <div>
            <label className={fieldLabel}>ເບີໂທຜູ້ຂັບ</label>
            <input
              type="text"
              value={form.driverPhone ?? ""}
              onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
              placeholder="020-..."
              className={fieldInput}
              data-testid="input-vehicle-driver-phone"
            />
          </div>
          <div>
            <label className={fieldLabel}>ເລກໃບຂັບຂີ່</label>
            <input
              type="text"
              value={form.driverLicense ?? ""}
              onChange={(e) => setForm({ ...form, driverLicense: e.target.value })}
              placeholder="LIC-..."
              className={fieldInput}
              data-testid="input-vehicle-driver-license"
            />
          </div>
          <div>
            <label className={fieldLabel}>ໃບຂັບຂີ່ໝົດອາຍຸ</label>
            <input
              type="date"
              value={form.driverLicenseExpiry ?? ""}
              onChange={(e) =>
                setForm({ ...form, driverLicenseExpiry: e.target.value })
              }
              className={fieldInput}
              data-testid="input-vehicle-driver-license-expiry"
            />
          </div>
          <div>
            <label className={fieldLabel}>ກວດສອບລ່າສຸດ</label>
            <input
              type="date"
              value={form.lastInspection}
              onChange={(e) =>
                setForm({ ...form, lastInspection: e.target.value })
              }
              className={fieldInput}
              data-testid="input-vehicle-last-inspection"
            />
          </div>
          <div>
            <label className={fieldLabel}>ກວດສອບຄັ້ງຕໍ່ໄປ</label>
            <input
              type="date"
              value={form.nextInspection}
              onChange={(e) =>
                setForm({ ...form, nextInspection: e.target.value })
              }
              className={fieldInput}
              data-testid="input-vehicle-next-inspection"
            />
          </div>
          <div className="sm:col-span-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] dark:text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={Boolean(form.gpsEnabled)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    gpsEnabled: e.target.checked,
                    gpsStatus: e.target.checked ? form.gpsStatus || "offline" : "offline",
                  })
                }
                data-testid="checkbox-vehicle-gps-enabled"
              />
              ຕິດຕັ້ງ GPS ໃນພາຫະນະນີ້
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <div>
                <label className={fieldLabel}>GPS IMEI / Device ID</label>
                <input
                  type="text"
                  value={form.gpsImei ?? ""}
                  onChange={(e) => setForm({ ...form, gpsImei: e.target.value })}
                  placeholder="8675..."
                  className={fieldInput}
                  data-testid="input-vehicle-gps-imei"
                />
              </div>
              <div>
                <label className={fieldLabel}>ຜູ້ໃຫ້ບໍລິການ GPS</label>
                <input
                  type="text"
                  value={form.gpsProvider ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, gpsProvider: e.target.value })
                  }
                  placeholder="Teltonika, Queclink..."
                  className={fieldInput}
                  data-testid="input-vehicle-gps-provider"
                />
              </div>
              <div>
                <label className={fieldLabel}>ສະຖານະ GPS</label>
                <SearchableDropdown
                  value={form.gpsStatus || "offline"}
                  onChange={(val) =>
                    setForm({
                      ...form,
                      gpsStatus: val as CompanyVehicle["gpsStatus"],
                    })
                  }
                  options={[
                    { value: "moving", label: "ກຳລັງເຄື່ອນທີ່" },
                    { value: "stopped", label: "ຈອດຢູ່" },
                    { value: "offline", label: "ບໍ່ມີສັນຍານ" },
                    { value: "maintenance", label: "ກຳລັງສ້ອມ" },
                  ]}
                  data-testid="select-vehicle-gps-status"
                />
              </div>
              <div>
                <label className={fieldLabel}>ອັບເດດລ່າສຸດ</label>
                <input
                  type="datetime-local"
                  value={form.lastSeen ?? ""}
                  onChange={(e) => setForm({ ...form, lastSeen: e.target.value })}
                  className={fieldInput}
                  data-testid="input-vehicle-last-seen"
                />
              </div>
              <div>
                <label className={fieldLabel}>Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  value={form.currentLat ?? ""}
                  onChange={(e) => setForm({ ...form, currentLat: e.target.value })}
                  className={fieldInput}
                  data-testid="input-vehicle-current-lat"
                />
              </div>
              <div>
                <label className={fieldLabel}>Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  value={form.currentLng ?? ""}
                  onChange={(e) => setForm({ ...form, currentLng: e.target.value })}
                  className={fieldInput}
                  data-testid="input-vehicle-current-lng"
                />
              </div>
              <div>
                <label className={fieldLabel}>ຄວາມໄວ (km/h)</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.speedKph ?? ""}
                  onChange={(e) => setForm({ ...form, speedKph: e.target.value })}
                  className={fieldInput}
                  data-testid="input-vehicle-speed-kph"
                />
              </div>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={fieldLabel}>ໝາຍເຫດ</label>
            <textarea
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={2}
              placeholder="ຂໍ້ມູນເພີ່ມເຕີມ (ຖ້າມີ)"
              className={fieldInput + " resize-none"}
              data-testid="input-vehicle-note"
            />
          </div>
        </div>

        <div className="flex gap-3 justify-end mt-6">
          <Button
            variant="outline"
            className="rounded-xl px-5 h-10  text-sm"
            onClick={onClose}
            data-testid="button-cancel-vehicle-form"
          >
            ຍົກເລີກ
          </Button>
          <Button
            className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-5 h-10  text-sm gap-1.5"
            onClick={handleSubmit}
            data-testid="button-save-vehicle"
          >
            <CheckIcon className="size-4" />
            {isEdit ? "ບັນທຶກ" : "ເພີ່ມ"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export const CompanyDetailPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);

  const [, params] = useRoute("/company-management/:id");
  const companyId = params?.id ? parseInt(params.id) : 1;
  const { data: company = null, isLoading: companyLoading } =
    useQuery<CompanyData>({ queryKey: ["/api/companies", companyId] });
  const { company: masterCompany } = useMasterCompany(company?.tin);

  // Fetch concession projects belonging to this company (by TIN)
  const { data: companyConcessions = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-projects/tin", company?.tin],
    queryFn: async () => {
      if (!company?.tin) return [];
      const res = await fetch(`/api/concession-projects/tin/${encodeURIComponent(company.tin)}`, { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: !!company?.tin,
  });
  const primaryConcession = companyConcessions[0] || null;

  // Fetch stockpiles (mineral storage yards) — filter client-side by company id/name
  const { data: allStockpiles = [] } = useQuery<any[]>({
    queryKey: ["/api/stockpiles"],
    queryFn: async () => {
      const res = await fetch("/api/stockpiles", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    },
  });
  const companyStockpiles = useMemo(() => {
    if (!company) return [];
    return (allStockpiles || []).filter((s: any) => {
      if (s?.companyId && s.companyId === company.id) return true;
      const cname = (company.nameLao || "").toString().trim().toLowerCase();
      const sname = (s?.companyName || "").toString().trim().toLowerCase();
      return !!cname && !!sname && cname === sname;
    });
  }, [allStockpiles, company]);

  // Fetch heavy machinery (excavators, loaders, graders, etc.) for this company
  const { data: companyMachineriesDb = [] } = useQuery<any[]>({
    queryKey: ["/api/company-machineries", company?.id],
    queryFn: async () => {
      if (!company?.id) return [];
      const res = await fetch(`/api/company-machineries?companyId=${company.id}`, { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: !!company?.id,
  });

  // /heavy-machinery's CreateHeavyMachineryForm writes to system_config
  // under key "heavy_machinery_page" (NOT to /api/company-machineries),
  // so a row added on the standalone page never shows up on the company
  // tab unless we pull from system_config here too. We then filter rows
  // by `extra.companyId === company.id` (canonical) and normalize the
  // HeavyMachine shape to what CompanyMachinerySection reads.
  const { data: heavyMachineryConfig } = useQuery<any>({
    queryKey: ["/api/system-config", "heavy_machinery_page"],
    queryFn: () => fetchSystemConfig<any>("heavy_machinery_page"),
    staleTime: 60_000,
  });
  const companyMachineries = useMemo(() => {
    const fromConfig = Array.isArray(heavyMachineryConfig?.machines)
      ? heavyMachineryConfig.machines
      : [];
    const cname = normalizeSearchText(
      (company?.nameLao || "").toString().trim(),
    );
    // Match on companyId first (canonical), fall back to normalized name
    // — covers form rows that were stamped with both fields, plus older
    // rows that only got the name.
    const matched = fromConfig.filter((m: any) => {
      if (m?.extra?.companyId && company?.id && m.extra.companyId === company.id) {
        return true;
      }
      const oc = normalizeSearchText(
        (m?.owner_company || m?.extra?.companyName || "").toString().trim(),
      );
      return !!cname && !!oc && oc === cname;
    });
    // Normalize HeavyMachine shape → what CompanyMachinerySection reads.
    // Existing DB rows from /api/company-machineries already use these
    // field names, so they pass through unchanged.
    const normalized = matched.map((m: any) => ({
      id: m.machine_id || m.id,
      name:
        m.name ||
        [m.brand, m.model].filter(Boolean).join(" ").trim() ||
        m.machine_id ||
        "—",
      brand: m.brand || "",
      model: m.model || "",
      year: m.year ?? m.extra?.yearProduced ?? null,
      serialNo: m.serialNo || m.serial_number || m.extra?.snEngine || "",
      status: m.status || m.extra?.opStatus || "",
      assetType: m.assetType || m.extra?.assetType || m.extra?.category || null,
      extra: m.extra || {},
    }));
    return [...companyMachineriesDb, ...normalized];
  }, [companyMachineriesDb, heavyMachineryConfig, company?.id, company?.nameLao]);

  const { data: rawConcessionFees = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-fees", companyId],
    queryFn: async () => {
      const res = await fetch(`/api/concession-fees`, { credentials: "include" });
      const json = await res.json();
      return json.filter((f: any) => f.company_id === companyId);
    },
  });

  const concessionPayments = useMemo(() => {
    return rawConcessionFees.map((fee: any) => {
      const owed = parseFloat(fee.contract_usd || "0") || 0;
      const paid = (parseFloat(fee.central_usd || "0") || 0) + (parseFloat(fee.provincial_usd || "0") || 0);
      return {
        id: fee.id,
        companyId: fee.company_id,
        year: fee.payment_period || new Date().getFullYear(),
        areHa: 0,
        rateUsd: 0,
        totalUsd: owed.toString(),
        paidAmount: paid.toString(),
        status: paid >= owed && owed > 0 ? "paid" : (paid > 0 ? "pending" : "overdue"),
        paymentDate: fee.payment_period || "-",
      };
    });
  }, [rawConcessionFees]);
  const { data: companyDocs = [], refetch: refetchDocs } = useQuery<any[]>({
    queryKey: ["/api/company-documents", companyId],
    queryFn: async () => {
      const res = await fetch(`/api/company-documents/${companyId}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!companyId,
  });

  // Resolve the active logo file URL. Uploads land in the
  // company_documents table with docType="logo" — `company.logoUrl` is the
  // legacy column on the companies row and is usually empty. Prefer the
  // most recent uploaded doc (sort by uploadedAt desc so a re-upload
  // shows up immediately). A `?v=<uploadedAt>` cache-buster keeps the
  // browser from serving the stale image when the URL string is reused.
  const activeLogoUrl = useMemo(() => {
    const logos = (companyDocs || [])
      .filter(
        (d: any) => String(d?.docType || "").toLowerCase() === "logo" && d?.fileUrl,
      )
      .sort((a: any, b: any) => {
        const at = new Date(a?.uploadedAt || a?.uploaded_at || 0).getTime();
        const bt = new Date(b?.uploadedAt || b?.uploaded_at || 0).getTime();
        return bt - at;
      });
    const latest = logos[0];
    if (latest?.fileUrl) {
      const ts = new Date(
        latest.uploadedAt || latest.uploaded_at || Date.now(),
      ).getTime();
      const sep = latest.fileUrl.includes("?") ? "&" : "?";
      return `${latest.fileUrl}${sep}v=${ts}`;
    }
    return (company as any)?.logoUrl || "";
  }, [companyDocs, company]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // ── Machinery tab — local search + derived stats ──
  // The /heavy-machinery module has search-as-you-type, so the
  // company-scoped tab mirrors that. The 4 stat cards (Total /
  // Confirmed / Pending / Documented) sit above the table and
  // recompute live as the data shape changes.
  const [machinerySearch, setMachinerySearch] = useState("");
  const filteredMachineries = useMemo(() => {
    const q = machinerySearch.trim().toLowerCase();
    if (!q) return companyMachineries;
    return companyMachineries.filter((m: any) => {
      const hay = [
        m?.name,
        m?.brand,
        m?.model,
        m?.serialNo,
        m?.year,
        m?.status,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ");
      return hay.includes(q);
    });
  }, [companyMachineries, machinerySearch]);
  const machineryStats = useMemo(() => {
    const total = companyMachineries.length;
    const pending = companyMachineries.filter((m: any) =>
      String(m?.status || "").includes("ລໍຖ້າ"),
    ).length;
    const confirmed = total - pending;
    const documented = companyMachineries.filter((m: any) => !!m?.documentUrl)
      .length;
    return { total, pending, confirmed, documented };
  }, [companyMachineries]);

  // Active tab is driven by the `?tab=<slug>` query param (Wouter's
  // useSearchParams — same API shape as react-router's). Deriving it from the
  // URL instead of local state means Back/Forward and copy-pasted links land
  // on the right tab. Unknown / missing param falls back to the first tab.
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = TAB_SLUGS.indexOf(
    (searchParams.get("tab") || "").toLowerCase() as (typeof TAB_SLUGS)[number],
  );
  const activeTab = tabFromUrl >= 0 ? tabFromUrl : 0;
  const setActiveTab = (index: number) => {
    const slug = TAB_SLUGS[index] ?? TAB_SLUGS[0];
    const next = new URLSearchParams(searchParams);
    next.set("tab", slug);
    // Default push (not replace) so each tab change is its own history entry.
    setSearchParams(next);
  };
  // On first load (or an unknown ?tab=), normalize the URL so the active tab is
  // always reflected in the path, e.g. /company-management/27 →
  // /company-management/27?tab=overview. `replace` keeps the bare URL out of
  // history so Back doesn't bounce through it.
  useEffect(() => {
    if (tabFromUrl < 0) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", TAB_SLUGS[0]);
      setSearchParams(next, { replace: true });
    }
  }, [tabFromUrl, searchParams, setSearchParams]);
  const [contractSubTab, setContractSubTab] = useState(0);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentPage, setPaymentPage] = useState(1);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const PAYMENT_PER_PAGE = 5;
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();

  // Admin turnkey business verification (final-workflow §2.2): mark this
  // company verified directly from the back office — sets status_type=verified
  // + an approved company_verifications record so it can do quota/sales.
  const markVerifiedMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/companies/${companyId}/mark-verified`, {
        method: "POST",
        credentials: "include",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Failed");
      return j;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/companies", companyId] });
      qc.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({
        variant: "success",
        title: "ຢືນຢັນທຸລະກິດສຳເລັດ",
        description: "ບໍລິສັດຖືກຢືນຢັນແລ້ວ (verified)",
      });
    },
    onError: (e: any) =>
      toast({
        variant: "destructive",
        title: "ຢືນຢັນບໍ່ສຳເລັດ",
        description: String(e?.message ?? ""),
      }),
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/companies/${id}`, { credentials: "include", method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({ variant: "error", title: "ລຶບບໍລິສັດສຳເລັດ", description: "ບໍລິສັດໄດ້ຖືກລຶບອອກຈາກລະບົບແລ້ວ" });
      setShowDeleteConfirm(false);
      setLocation("/company-management");
    },
    onError: () => {
      toast({ title: "ລຶບບໍລິສັດບໍ່ສຳເລັດ", description: "ກະລຸນາລອງໃໝ່", variant: "destructive" });
    },
  });
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    mineralType: "",
    quantity: "",
    unit: "ໂຕນ",
    destination: "",
    transportMethod: "",
    vehiclePlate: "",
    exportDate: "",
    notes: "",
  });

  const vehicleQueryKey = ["/api/companies", companyId, "vehicles"] as const;
  const { data: vehicles = [] } = useQuery<CompanyVehicle[]>({
    queryKey: vehicleQueryKey,
    queryFn: async () => {
      const res = await fetch(`/api/companies/${companyId}/vehicles`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: companyId > 0,
  });
  const vehicleCreateMut = useMutation({
    mutationFn: (data: Partial<CompanyVehicle>) =>
      fetch(`/api/companies/${companyId}/vehicles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: vehicleQueryKey }),
  });
  const vehicleUpdateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CompanyVehicle> }) =>
      fetch(`/api/companies/${companyId}/vehicles/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: vehicleQueryKey }),
  });
  const vehicleDeleteMut = useMutation({
    mutationFn: (id: number) =>
      fetch(`/api/companies/${companyId}/vehicles/${id}`, {
        method: "DELETE",
        credentials: "include",
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: vehicleQueryKey }),
  });
  const [vehicleCategoryFilter, setVehicleCategoryFilter] = useState<
    VehicleCategory | "all"
  >("all");
  const [vehicleStatusFilter, setVehicleStatusFilter] = useState<
    VehicleStatus | "all"
  >("all");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<CompanyVehicle | null>(
    null,
  );
  const [deleteVehicleTarget, setDeleteVehicleTarget] =
    useState<CompanyVehicle | null>(null);
  const [vehicleDetailView, setVehicleDetailView] =
    useState<CompanyVehicle | null>(null);
  const [walletTopupOpen, setWalletTopupOpen] = useState(false);
  const [walletTopupAmt, setWalletTopupAmt] = useState("");
  const [contractsSearch, setContractsSearch] = useState("");
  const [contractsUploadOpen, setContractsUploadOpen] = useState(false);
  // Pagination state for the Contracts table (tab=contracts).
  const [contractsPage, setContractsPage] = useState(1);
  const [contractsPageSize, setContractsPageSize] = useState(10);
  // Search + pagination for the Concessions table (tab=concessions).
  const [concessionsSearch, setConcessionsSearch] = useState("");
  const [concessionsPage, setConcessionsPage] = useState(1);
  const [concessionsPageSize, setConcessionsPageSize] = useState(10);

  const saveVehicles = (updated: CompanyVehicle[]) => {
    // No-op for backward compat — individual mutations handle persistence
  };

  const handleDocUpload = async (docType: string, file: File) => {
    setUploadingDoc(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("companyId", String(companyId));
      form.append("docType", docType);
      form.append("docName", file.name);
      const res = await fetch("/api/company-documents", { credentials: "include",
        method: "POST",
        body: form,
      });
      if (res.ok) {
        await refetchDocs();
        // Logo uploads also need to invalidate the global companies
        // cache so the table on /company-management and the row list
        // on /mineral-ledger pick up the new image without a reload.
        // Both pages cache under prefix ["/api/companies"], so a
        // single prefix invalidation reaches every consumer.
        if (docType === "logo") {
          await qc.invalidateQueries({ queryKey: ["/api/companies"] });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDocDelete = async (docId: number) => {
    if (!confirm("ລຶບເອກະສານນີ້?")) return;
    await fetch(`/api/company-documents/${docId}`, { credentials: "include", method: "DELETE" });
    await refetchDocs();
  };

  const filteredVehicles = useMemo(() => {
    let list = vehicles;
    if (vehicleCategoryFilter !== "all")
      list = list.filter((v) => v.category === vehicleCategoryFilter);
    if (vehicleStatusFilter !== "all")
      list = list.filter((v) => v.status === vehicleStatusFilter);
    if (vehicleSearch.trim()) {
      const q = normalizeSearchText(vehicleSearch);
      list = list.filter(
        (v) =>
          normalizeSearchText(v.name).includes(q) ||
          normalizeSearchText(v.brand).includes(q) ||
          normalizeSearchText(v.model).includes(q) ||
          normalizeSearchText(v.plateNumber).includes(q) ||
          normalizeSearchText(v.registrationNumber).includes(q),
      );
    }
    return list;
  }, [vehicles, vehicleCategoryFilter, vehicleStatusFilter, vehicleSearch]);

  const vehicleSummary = useMemo(
    () => ({
      total: vehicles.length,
      machinery: vehicles.filter((v) => v.category === "machinery").length,
      truck: vehicles.filter((v) => v.category === "truck").length,
      boat: vehicles.filter((v) => v.category === "boat").length,
      active: vehicles.filter((v) => v.status === "active").length,
      maintenance: vehicles.filter((v) => v.status === "maintenance").length,
      inactive: vehicles.filter((v) => v.status === "inactive").length,
    }),
    [vehicles],
  );

  const closeVehicleForm = () => {
    setVehicleFormOpen(false);
    setEditingVehicle(null);
  };

  const handleVehicleSave = (vehicle: CompanyVehicle) => {
    const payload = { ...vehicle };
    if (editingVehicle) {
      vehicleUpdateMut.mutate(
        { id: editingVehicle.id, data: payload },
        {
          onSuccess: () => {
            toast({
              variant: "success",
              title: "ບັນທຶກຂໍ້ມູນພາຫະນະສຳເລັດ",
            });
            closeVehicleForm();
          },
        },
      );
      return;
    }
    vehicleCreateMut.mutate(payload, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: "ເພີ່ມພາຫະນະໃຫ້ບໍລິສັດສຳເລັດ",
        });
        closeVehicleForm();
      },
    });
  };

  const handleVehicleDelete = (vehicle: CompanyVehicle) => {
    if (!confirm(`ລຶບພາຫະນະ ${vehicle.plateNumber || vehicle.name}?`)) return;
    vehicleDeleteMut.mutate(vehicle.id, {
      onSuccess: () =>
        toast({
          variant: "success",
          title: "ລຶບພາຫະນະສຳເລັດ",
        }),
    });
  };

  const { data: allCalcs = [] } = useQuery<SavedCalculation[]>({
    queryKey: ["/api/calculations"],
  });

  const companyCalculations = useMemo(() => {
    if (!company) return [];
    return allCalcs.filter(
      (c) =>
        c.company === company.nameLao ||
        c.companyTin === company.tin ||
        c.companyNameEn === company.concessionName,
    );
  }, [company, allCalcs]);

  const paymentHistory = useMemo(() => {
    let history = companyCalculations.map((calc) => {
      const ps = getPaymentStatus(calc);
      return {
        id: calc.documentNumber || calc.id,
        calcId: calc.id,
        mineralType: calc.mineral,
        mineralDot: getMineralDotColor(calc.mineral),
        amount: calc.grandTotalNumeric.toLocaleString("en-US"),
        issueDate: calc.createdAt,
        dueDate: calc.dueDate || "-",
        status: ps.status,
        statusType: ps.statusType,
        paymentNote: ps.note,
      };
    });

    if (searchQuery.trim()) {
      const q = normalizeSearchText(searchQuery);
      history = history.filter(
        (h) =>
          normalizeSearchText(h.id).includes(q) ||
          normalizeSearchText(h.mineralType).includes(q),
      );
    }

    return history;
  }, [companyCalculations, searchQuery]);

  const dynamicSummaryCards = useMemo(() => {
    const totalCalcs = companyCalculations.length;
    const approvedCalcs = companyCalculations.filter(
      (c) => c.status === "approved",
    );
    const pendingCalcs = companyCalculations.filter(
      (c) => c.status === "pending",
    );
    const rejectedCalcs = companyCalculations.filter(
      (c) => c.status === "rejected",
    );

    const totalPaid = approvedCalcs.reduce(
      (sum, c) => sum + c.grandTotalNumeric,
      0,
    );
    const totalPending = pendingCalcs.reduce(
      (sum, c) => sum + c.grandTotalNumeric,
      0,
    );
    const totalRejected = rejectedCalcs.reduce(
      (sum, c) => sum + c.grandTotalNumeric,
      0,
    );

    return [
      {
        label: "ຍອດລວມການຊຳລະແລ້ວ (TOTAL PAID)",
        value: `$${totalPaid.toLocaleString("en-US", { minimumFractionDigits: 0 })}`,
        subText: `${formatNumber(approvedCalcs.length)} ລາຍການອະນຸມັດແລ້ວ`,
        bgClass: "bg-gradient-to-r from-[#4f46e5] to-[#6366f1]",
        textClass: "text-white",
        subClass: "text-[#ffffff]",
      },
      {
        label: "ລໍຖ້າຊຳລະ (OUTSTANDING)",
        value: `$${totalPending.toLocaleString("en-US", { minimumFractionDigits: 0 })}`,
        subText: `${formatNumber(pendingCalcs.length)} ລາຍການຄ້າງ`,
        bgClass: "bg-[#fffbeb]",
        textClass: "text-[#f59e0b]",
        subClass: "text-[#92400e]",
        borderClass: "border border-[#fde68a]",
      },
      {
        label: "ຖືກປະຕິເສດ (REJECTED)",
        value: `$${totalRejected.toLocaleString("en-US", { minimumFractionDigits: 0 })}`,
        subText: `${formatNumber(rejectedCalcs.length)} ລາຍການຖືກປະຕິເສດ`,
        bgClass: "bg-[#fef2f2]",
        textClass: "text-[#ef4444]",
        subClass: "text-[#991b1b]",
        borderClass: "border border-[#fecaca]",
      },
      {
        label: "ຈຳນວນທຸລະກຳ (TRANSACTIONS)",
        value: String(totalCalcs),
        subText: `ສຳເລັດ ${approvedCalcs.length} | ຄ້າງ ${pendingCalcs.length}`,
        bgClass: "bg-[#f8fafc] dark:bg-[#0f111a]",
        textClass: "text-[#1e293b] dark:text-white",
        subClass: "text-[#64748b]",
        borderClass: "border border-[#e2e8f0] dark:border-[#2d3348]",
      },
    ];
  }, [companyCalculations]);

  const paymentTotalPages = Math.ceil(paymentHistory.length / PAYMENT_PER_PAGE);
  const paginatedPayments = paymentHistory.slice(
    (paymentPage - 1) * PAYMENT_PER_PAGE,
    paymentPage * PAYMENT_PER_PAGE,
  );

  const getStatusBadge = (statusType: string) => {
    switch (statusType) {
      case "paid":
        return (
          <Badge
            className="bg-[#eefff5] hover:bg-[#eefff5] text-[#00c853] px-3 py-1 rounded-lg  text-xs font-normal"
            data-testid="badge-status-paid"
          >
            ຈ່າຍແລ້ວ
          </Badge>
        );
      case "late":
        return (
          <Badge
            className="bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f97316] px-3 py-1 rounded-lg  text-xs font-normal"
            data-testid="badge-status-late"
          >
            ຈ່າຍຊ້າ
          </Badge>
        );
      case "overdue":
        return (
          <Badge
            className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#ef4444] px-3 py-1 rounded-lg  text-xs font-normal"
            data-testid="badge-status-overdue"
          >
            ເກີນກຳນົດ
          </Badge>
        );
      case "pending":
        return (
          <Badge
            className="bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f59e0b] px-3 py-1 rounded-lg  text-xs font-normal"
            data-testid="badge-status-pending"
          >
            ລໍຖ້າຊຳລະ
          </Badge>
        );
      default:
        return null;
    }
  };

  if (companyLoading) {
    return <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]" />;
  }

  if (!company) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] flex flex-col items-center justify-center min-h-screen">
        <div className="text-center">
          <BuildingIcon className="size-16 text-[#94a3b8] mx-auto mb-4" />
          <h2 className=" font-bold text-[#202020] text-xl mb-2">
            {isLo ? "ບໍ່ພົບຂໍ້ມູນບໍລິສັດ" : "Company Not Found"}
          </h2>
          <p className=" text-sm text-[#64748b] mb-6">
            {isLo
              ? "ບໍລິສັດນີ້ອາດຖືກລຶບ ຫຼື ບໍ່ມີຢູ່ໃນລະບົບ"
              : "This company may have been deleted or does not exist in the system"}
          </p>
          <Link to="/company-management">
            <Button
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl px-6 h-10 "
              data-testid="button-back-to-list"
            >
              <ArrowLeftIcon className="size-4 mr-2" />
              ກັບຄືນລາຍຊື່ບໍລິສັດ
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] h-screen flex flex-col"
      style={{ maxHeight: "100vh" }}
    >
      <div className="shrink-0 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="px-6 pt-4">
          {/* Breadcrumbs — matches the chrome of the company-list page so the
              path reads ໜ້າຫຼັກ > ຂໍ້ມູນບໍລິສັດ > ລາຍລະອຽດບໍລິສັດ. */}
          <nav className="flex items-center gap-1.5 mb-3 text-sm text-[#64748b]">
            <Link to="/">
              <span
                className="hover:text-[#4f46e5] cursor-pointer transition-colors"
                data-testid="breadcrumb-home"
              >
                ໜ້າຫຼັກ
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <Link to="/company-management">
              <span
                className="hover:text-[#4f46e5] cursor-pointer transition-colors"
                data-testid="breadcrumb-companies"
              >
                ຂໍ້ມູນບໍລິສັດ
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span
              className="text-[#4f46e5] font-medium"
              data-testid="breadcrumb-active-tab"
            >
              ລາຍລະອຽດບໍລິສັດ
            </span>
          </nav>

          {/* Back + Page Title row */}
          <div className="flex items-center gap-2 mb-5">
            <Link to="/company-management">
              <button
                className="size-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#475569]"
                data-testid="btn-back-to-list"
              >
                <ArrowLeftIcon className="size-4" />
              </button>
            </Link>
            <h1 className="text-[20px] sm:text-[22px] font-bold text-[#0f172a] dark:text-white truncate flex-1" data-testid="text-page-title">
              ລາຍລະອຽດບໍລິສັດ
            </h1>
            <div className="flex items-center gap-2 shrink-0">
              {company?.statusType !== "verified" && (
                <Button
                  onClick={() => markVerifiedMutation.mutate()}
                  disabled={markVerifiedMutation.isPending}
                  variant="default"
                  className="h-9 px-3 rounded-lg text-xs font-medium gap-1.5"
                  data-testid="btn-mark-verified"
                >
                  <ShieldCheckIcon className="size-3.5" />
                  {markVerifiedMutation.isPending
                    ? "ກຳລັງຢືນຢັນ..."
                    : "ໝາຍວ່າຢືນຢັນແລ້ວ"}
                </Button>
              )}
              <Button
                onClick={() => setLocation(`/company-management?edit=${companyId}`)}
                variant="outlinePrimary"
                className="h-9 px-3 rounded-lg text-xs font-medium gap-1.5"
                data-testid="btn-edit-company"
              >
                <PencilIcon className="size-3.5" />
                ແກ້ໄຂຂໍ້ມູນບໍລິສັດ
              </Button>
              <Button
                onClick={() => setShowDeleteConfirm(true)}
                variant="outlineDanger"
                className="h-9 px-3 rounded-lg text-xs font-medium gap-1.5"
                data-testid="btn-delete-company"
              >
                <Trash2Icon className="size-3.5" />
                ລຶບຂໍ້ມູນບໍລິສັດ
              </Button>
            </div>
          </div>

          {/* Hero: logo + name + contact + status — wrapped in a white card */}
          <div className="flex flex-col md:flex-row gap-4 items-start justify-between mb-5 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 sm:p-5">
            <div className="flex flex-row gap-4 items-start">
              {/* Logo — hover to reveal the camera overlay. Clicking
                  the label opens the hidden file picker; the file
                  uploads via the existing /api/company-documents
                  helper with docType="logo", and activeLogoUrl
                  recomputes from the refetched companyDocs query so
                  the new image appears without a reload. The same
                  affordance was on the bottom-right of the avatar
                  previously but was removed when we slimmed the
                  hero — re-adding it here as a hover overlay keeps
                  the chrome quiet until needed. */}
              <label
                className={`group relative w-24 h-24 md:w-28 md:h-28 shrink-0 rounded-xl overflow-hidden flex items-center justify-center cursor-pointer ${
                  activeLogoUrl
                    ? "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348]"
                    : ["bg-[#4f46e5]", "bg-[#059669]", "bg-[#d97706]", "bg-[#dc2626]", "bg-[#7c3aed]", "bg-[#0891b2]", "bg-[#be185d]", "bg-[#1d4ed8]", "bg-[#b45309]", "bg-[#0d9488]", "bg-[#9333ea]", "bg-[#c026d3]"][company.id % 12]
                } ${uploadingDoc ? "opacity-60 pointer-events-none" : ""}`}
                title={
                  activeLogoUrl ? "ປ່ຽນຮູບໂລໂກ" : "ອັບໂຫລດໂລໂກ"
                }
              >
                {activeLogoUrl ? (
                  <img
                    src={activeLogoUrl}
                    alt="Company Logo"
                    className="object-contain w-full h-full"
                  />
                ) : (
                  <span className="text-white text-2xl md:text-3xl font-bold">
                    {company.nameLao
                      ? company.nameLao.trim().split(/\s+/).length >= 2
                        ? (
                            company.nameLao.trim().split(/\s+/)[0][0] +
                            company.nameLao.trim().split(/\s+/)[1][0]
                          ).toUpperCase()
                        : company.nameLao.slice(0, 2).toUpperCase()
                      : "?"}
                  </span>
                )}
                {/* Hover overlay — appears only on hover (and is
                    always visible while uploading so the user knows
                    the click registered). */}
                <span
                  className={`absolute inset-0 bg-black/45 text-white flex flex-col items-center justify-center gap-1 transition-opacity ${
                    uploadingDoc ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <UploadIcon className="size-5" />
                  <span className="text-[10px] font-semibold">
                    {uploadingDoc ? "ກຳລັງອັບໂຫລດ..." : "ປ່ຽນຮູບ"}
                  </span>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingDoc}
                  data-testid="input-company-logo-upload"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleDocUpload("logo", f);
                    e.target.value = "";
                  }}
                />
              </label>

              {/* Company Info */}
              <div className="flex flex-col gap-1">
                <h2
                  className="font-bold text-[#111827] text-xl md:text-2xl leading-tight"
                  data-testid="text-company-name"
                >
                  {company.nameLao || company.nameEnglish || company.nameEn || "-"}
                </h2>
                <p className="text-[#6B7280] text-sm md:text-base font-mono">
                  {company.businessRegNo || "-"}
                </p>

                <div className="flex flex-col sm:flex-row gap-1 sm:gap-5 pt-2 text-[#4B5563]">
                  <div className="flex items-center gap-1.5">
                    <PhoneIcon className="size-4 text-[#4F46E5]" />
                    <span className="text-sm" data-testid="text-phone">
                      {company.phone || "-"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MailIcon className="size-4 text-[#4F46E5]" />
                    <span className="text-sm" data-testid="text-email">
                      {company.email || "-"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <GlobeIcon className="size-4 text-[#4F46E5]" />
                    <span className="text-sm" data-testid="text-website">
                      {company.website || "-"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Badge */}
            <div className="mt-2 md:mt-0 flex items-center md:items-start gap-2 w-full md:w-auto justify-end">
              <Badge
                className={`font-medium rounded-lg px-3 h-8 flex items-center justify-center text-xs whitespace-nowrap ${
                  company.statusType === "active"
                    ? "bg-[#ecfdf5] hover:bg-[#ecfdf5] text-[#059669]"
                    : company.statusType === "paused"
                      ? "bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f59e0b]"
                      : company.statusType === "cancelled"
                        ? "bg-[#fef2f2] hover:bg-[#fef2f2] text-[#ef4444]"
                        : "bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5]"
                }`}
                data-testid="badge-company-status"
              >
                {(() => {
                  // Active companies always show "ດຳເນີນງານ" — the
                  // earlier `ກຳລັງດຳເນີນການ${stage}` pattern produced
                  // awkward phrasing ("ກຳລັງດຳເນີນການສຳຫຼວດ") that
                  // overloaded the badge with concession-stage detail
                  // already visible elsewhere on the page.
                  const status = company.status?.trim();
                  if (company.statusType === "active") return "ດຳເນີນງານ";
                  if (company.statusType === "paused") return "ຢຸດດຳເນີນການ";
                  if (company.statusType === "cancelled") return "ຍົກເລີກ";
                  if (status && status !== "active") return status;
                  return "—";
                })()}
              </Badge>
            </div>
          </div>

          {/* Tabs — segmented pill style (matches the Approval page
              pattern: filled-purple active pill + icon, scrollable row). */}
          <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-1 overflow-x-auto scrollbar-hide">
            {tabs.map((tab, index) => {
              const Icon = tabIcons[index];
              return (
                <button
                  key={index}
                  onClick={() => setActiveTab(index)}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                    activeTab === index
                      ? "bg-[#4f46e5] text-white shadow-sm"
                      : "text-[#64748b] hover:text-[#1e293b] dark:text-white dark:hover:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                  }`}
                  data-testid={`tab-${index}`}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="flex flex-col gap-3">
          {activeTab === 0 && company && (
            <CompanyOverviewDashboard
              company={company}
              companyConcessions={companyConcessions}
              companyStockpiles={companyStockpiles}
              companyMachineries={companyMachineries}
              companyDocs={companyDocs as any[]}
              companyConcessionFees={rawConcessionFees}
              onJumpToTab={(idx) => setActiveTab(idx)}
            />
          )}

          {activeTab === 1 && (
            <div className="space-y-5">
              {/* ─────────── Section 1: ຂໍ້ມູນບໍລິສັດ ───────────
                  Each top-level section is wrapped in an outer "panel"
                  with a thin indigo border and a faint indigo tint, so
                  the four sections (Company / Personal / Address /
                  Bank) read as distinct grouped blocks at a glance.
                  The inner white cards (Enterprise table, Logo card,
                  Cert card) remain unchanged. */}
              <div className="rounded-2xl border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] p-4 sm:p-5">
                {/* Section header. The inline "ແກ້ໄຂ" button used to sit
                    on the right but was removed — editing is now done via
                    the page-level toolbar action (top right of the page,
                    above the tabs). */}
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <h2
                    className="font-bold text-[#1e293b] dark:text-white text-lg"
                    data-testid="text-section-company-info"
                  >
                    ຂໍ້ມູນບໍລິສັດ
                  </h2>
                </div>
                {/* Inner cards space-y so they stack nicely inside the
                    outer panel. */}
                <div className="space-y-5" data-testid="section-1-body">

              {/* ── ຂໍ້ມູນວິສາຫະກິດ Card ── tinted light violet so the
                  mini-table + 6-field grid sits as a visually distinct
                  block inside the now-white outer panel (matches design). */}
              <div className="bg-[#f8f7ff] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6">
                {/* Card header. The "ສຳເລັຍຢືນຍັນຂໍ້ມູນ" status chip and
                    "ຢືນຢັນຂໍ້ມູນ" confirm button were removed per the
                    operations team — no verification workflow is wired
                    behind them and they were causing confusion about
                    whether the data needed an extra step to "save". */}
                <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
                  <h3 className="font-bold text-[#202020] text-base" data-testid="text-company-info-title">
                    ຂໍ້ມູນວິສາຫະກິດ
                  </h3>
                </div>

                {/* Mini table: business registration */}
                <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[#eef2ff]">
                        <th className="text-left py-2.5 px-3 text-[12px] font-semibold text-[#475569]">ເລກທະບຽນວິສາຫະກິດ</th>
                        <th className="text-left py-2.5 px-3 text-[12px] font-semibold text-[#475569]">ຊື່ວິສາຫະກິດ</th>
                        <th className="text-left py-2.5 px-3 text-[12px] font-semibold text-[#475569]">ຜູ້ຈັດທະບຽນ / ຜູ້ເສຍອາກອນ</th>
                        <th className="text-left py-2.5 px-3 text-[12px] font-semibold text-[#475569]">ວັນທີລົງທະບຽນວິສາຫະກິດ</th>
                        <th className="text-left py-2.5 px-3 text-[12px] font-semibold text-[#475569]">ສະຖານະຂອງບໍລິສັດ</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white dark:bg-[#1a1d2e]">
                        <td className="py-3 px-3 text-[13px] font-mono text-[#202020] align-top">
                          {company.businessRegNo || "—"}
                        </td>
                        <td className="py-3 px-3 text-[13px] text-[#202020] align-top">
                          <p className="font-medium">{company.nameLao || "—"}</p>
                          {(company.nameEnglish || company.nameEn) && (
                            <p className="text-[12px] text-[#64748b] mt-0.5">{company.nameEnglish || company.nameEn}</p>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[13px] text-[#202020] align-top">
                          {(masterCompany &&
                            [masterCompany.taxr_gv_nm, masterCompany.taxr_fam_nm].filter(Boolean).join(" ")) ||
                            company.director ||
                            "—"}
                        </td>
                        <td className="py-3 px-3 text-[13px] text-[#202020] align-top">
                          {(company as any).businessRegDate || "—"}
                        </td>
                        <td className="py-3 px-3 align-top">
                          <Badge className="bg-[#ecfdf5] hover:bg-[#ecfdf5] text-[#059669] border-0 px-2 py-0.5 rounded-full text-[11px] font-medium">
                            {masterCompany?.busn_opr_stat_tp || company.status || "ເຄື່ອນໄຫວ"}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2-column field grid (3 rows × 2 cols, matches new design):
                    Left column   | Right column
                    ─────────────  ─────────────
                    Business form | Investment type
                    TIN           | Tax-reg date
                    Filing status | Payment status
                */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5 mt-5">
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ຮູບການ ຫຼື ຮູບແບບວິສາຫະກິດ</p>
                    <p className="text-[13px] text-[#202020] font-semibold">
                      {(company as any).businessForm ||
                        (company as any).businessType ||
                        (masterCompany as any)?.busn_form_tp ||
                        "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ການລົງທຶນ</p>
                    <p className="text-[13px] text-[#202020] font-semibold">
                      {(company as any).investmentType ||
                        (company as any).investmentScope ||
                        (company as any).investCountry ||
                        "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (TIN)</p>
                    <p className="text-[13px] text-[#202020] font-mono font-semibold" data-testid="text-tin-detail">
                      {company.tin || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ວັນທີລົງທະບຽນຜູ້ເສຍອາກອນ</p>
                    <p className="text-[13px] text-[#202020] font-semibold">
                      {(company as any).taxRegistrationDate ||
                        (company as any).businessRegDate ||
                        company.contractDate ||
                        "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ສະຖານະການແຈ້ງມອບອາກອນ</p>
                    <Badge className="bg-[#ecfdf5] hover:bg-[#ecfdf5] text-[#059669] border-0 px-2 py-0.5 rounded-full text-[11px] font-medium">
                      {(company as any).taxFilingStatus ||
                        (masterCompany as any)?.tax_filing_stat ||
                        "ແຈ້ງມອບອາກອນປົກກະຕິ"}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ສະຖານະການຊຳລະອາກອນ</p>
                    <Badge className="bg-[#ecfdf5] hover:bg-[#ecfdf5] text-[#059669] border-0 px-2 py-0.5 rounded-full text-[11px] font-medium">
                      {(company as any).taxPaymentStatus ||
                        (masterCompany as any)?.tax_payment_stat ||
                        "ຊຳລະອາກອນແລ້ວ (ບໍ່ມີອາກອນຄ້າງມອບ)"}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* ── ໂລໂກ້ + Contact details (logo, phone, email, website,
                  office address). Rendered LOOSE (no white card wrapper)
                  inside the outer indigo panel so the page breathes the
                  same way as the design screenshot. ── */}
              <div className="px-1">
                {/* Logo block removed per request — contact details
                    (phone, email, website, office address) remain as
                    a loose 2 × 2 grid inside the outer indigo panel.
                    Logo upload still happens through the top
                    "ແກ້ໄຂຂໍ້ມູນບໍລິສັດ" flow. */}
                <div className="flex flex-col items-start gap-4">
                  {/* 2 × 2 contact grid: phone | email, then
                      website | office address. Matches the design. */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 w-full">
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">
                        ຂໍ້ມູນເບີໂທະສັບທີ່ຢູ່ໃນທະບຽນວິສາຫະກິດ
                      </p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {company.phone || masterCompany?.hp_no || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">
                        ອີເມວ (ຖ້າມີ)
                      </p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {company.email || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">
                        ເວັບໄຊ
                      </p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {(company as any).website || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">
                        ທີ່ຕັ້ງສຳນັກງານ
                      </p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {company.address ||
                          [
                            company.village,
                            company.district,
                            company.province,
                          ]
                            .filter(Boolean)
                            .join(", ") ||
                          masterCompany?.road_nm ||
                          "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── ໃບທະບຽນວິສາຫະກິດ (Document). Also rendered LOOSE
                  inside the outer indigo panel (no white card chrome). ── */}
              <div className="px-1">
                <p className="text-[13px] text-[#64748b] mb-3">
                  ໃບທະບຽນວິສາຫະກິດ
                </p>
                {(() => {
                  const regDoc = (companyDocs || []).find(
                    (d: any) =>
                      d?.docType === "business_registration" ||
                      d?.docType === "businessRegistration" ||
                      (d?.docName || "").toString().toLowerCase().includes("ທະບຽນວິສາຫະກິດ"),
                  );
                  if (!regDoc) {
                    return (
                      <div className="border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-4">
                        <p className="text-[13px] text-[#94a3b8]">
                          ຍັງບໍ່ມີໄຟລ໌ໃບທະບຽນວິສາຫະກິດ — ກົດ "ແກ້ໄຂຂໍ້ມູນບໍລິສັດ" ເພື່ອອັບໂຫລດ
                        </p>
                      </div>
                    );
                  }
                  const sizeKb = regDoc.fileSize
                    ? Math.round(Number(regDoc.fileSize) / 1024)
                    : null;
                  return (
                    <div className="flex items-center justify-between gap-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-10 rounded-lg bg-[#fef2f2] flex items-center justify-center shrink-0">
                          <FileTextIcon className="size-5 text-[#dc2626]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#202020] truncate">
                            {regDoc.docName || "ໃບທະບຽນວິສາຫະກິດ.pdf"}
                          </p>
                          {sizeKb !== null && (
                            <p className="text-[11px] text-[#94a3b8]">{sizeKb}KB</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {regDoc.fileUrl && (
                          <a
                            href={regDoc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <EyeIcon className="size-3.5" />
                            ເບິ່ງ
                          </a>
                        )}
                        {regDoc.fileUrl && (
                          <a
                            href={regDoc.fileUrl}
                            download
                            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <DownloadIcon className="size-3.5" />
                            ດາວໂຫລດ
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

                </div>
              </div>

              {/* ─────────── Section 2: ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ ───────────
                  Flat layout — fields render directly inside the outer
                  indigo panel (no nested white card, no border sub-card)
                  to match section 1 and the redesigned spec. */}
              <div className="rounded-2xl border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">
                    ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ
                  </h2>
                </div>
                <div className="space-y-5">
                  {/* Full name (full-width) */}
                  <div>
                    <p className="text-[12px] text-[#64748b] mb-1">ຊື່ ແລະ ນາມສະກຸນ</p>
                    <p className="text-[13px] text-[#202020] font-semibold">
                      {(() => {
                        const dbName = [company.ownerFirstName, company.ownerLastName].filter(Boolean).join(" ").trim();
                        if (dbName) return dbName;
                        const masterName = masterCompany &&
                          [masterCompany.taxr_gv_nm, masterCompany.taxr_fam_nm].filter(Boolean).join(" ").trim();
                        return masterName || company.director || "—";
                      })()}
                    </p>
                  </div>

                  {/* Contact phone + current address (2-col) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">ເບີຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp</p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {company.ownerPhone
                          ? `${company.ownerPhoneCode || ""} ${company.ownerPhone}`.trim()
                          : company.phone || masterCompany?.hp_no || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12px] text-[#64748b] mb-1">ທີ່ຢູ່ປັດຈຸບັນ</p>
                      <p className="text-[13px] text-[#202020] font-semibold">
                        {company.ownerAddress ||
                          [company.village, company.district, company.province].filter(Boolean).join(", ") ||
                          company.address ||
                          masterCompany?.road_nm ||
                          "—"}
                      </p>
                    </div>
                  </div>

                  {/* Identity documents sub-section */}
                  <div className="pt-2">
                    <h4 className="font-bold text-[#202020] text-sm mb-4">
                      ເອກະສານຢືນຢັນຕົວຕົນ
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 mb-4">
                      <div>
                        <p className="text-[12px] text-[#64748b] mb-1">ເລກທີບັດປະຈຳຕົວ</p>
                        <p className="text-[13px] text-[#202020] font-mono font-semibold">
                          {company.identityNo || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[12px] text-[#64748b] mb-1">ວັນທີໝົດອາຍຸ</p>
                        <p className="text-[13px] text-[#202020] font-semibold">
                          {company.identityExpiry || "—"}
                        </p>
                      </div>
                    </div>

                    {/* Identity files */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* ID PDF */}
                      <div>
                        <p className="text-[12px] text-[#64748b] mb-2">ໄຟລ໌ບັດປະຈຳຕົວ</p>
                        {(() => {
                          const idDoc = (companyDocs || []).find(
                            (d: any) =>
                              d?.docType === "identity_card" ||
                              d?.docType === "identityCard" ||
                              (d?.docName || "").toString().toLowerCase().includes("ບັດປະຈຳຕົວ"),
                          );
                          if (!idDoc) {
                            return (
                              <div className="border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                                <p className="text-[12px] text-[#94a3b8]">
                                  ຍັງບໍ່ມີໄຟລ໌ — ກົດ "ແກ້ໄຂຂໍ້ມູນບໍລິສັດ" ເພື່ອອັບໂຫລດ
                                </p>
                              </div>
                            );
                          }
                          const sizeKb = idDoc.fileSize
                            ? Math.round(Number(idDoc.fileSize) / 1024)
                            : null;
                          return (
                            <div className="flex items-center justify-between gap-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="size-9 rounded-lg bg-[#fef2f2] flex items-center justify-center shrink-0">
                                  <FileTextIcon className="size-4 text-[#dc2626]" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[12px] font-medium text-[#202020] truncate">
                                    {idDoc.docName || "ບັດປະຈຳຕົວ.pdf"}
                                  </p>
                                  {sizeKb !== null && (
                                    <p className="text-[10px] text-[#94a3b8]">{sizeKb} KB</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {idDoc.fileUrl && (
                                  <a
                                    href={idDoc.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-[11px] font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                  >
                                    <EyeIcon className="size-3" />
                                    ເບິ່ງ
                                  </a>
                                )}
                                {idDoc.fileUrl && (
                                  <a
                                    href={idDoc.fileUrl}
                                    download
                                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-[11px] font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                  >
                                    <DownloadIcon className="size-3" />
                                    ດາວໂຫລດ
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* ID Photo */}
                      <div>
                        <p className="text-[12px] text-[#64748b] mb-2">ຮູບພາບຢືນຢັນຕົວຕົນ</p>
                        {(() => {
                          const photoDoc = (companyDocs || []).find(
                            (d: any) =>
                              d?.docType === "identity_photo" ||
                              d?.docType === "identityPhoto" ||
                              (d?.docName || "").toString().toLowerCase().includes("photo"),
                          );
                          if (!photoDoc) {
                            return (
                              <div className="border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                                <p className="text-[12px] text-[#94a3b8]">
                                  ຍັງບໍ່ມີໄຟລ໌ — ກົດ "ແກ້ໄຂຂໍ້ມູນບໍລິສັດ" ເພື່ອອັບໂຫລດ
                                </p>
                              </div>
                            );
                          }
                          const sizeKb = photoDoc.fileSize
                            ? Math.round(Number(photoDoc.fileSize) / 1024)
                            : null;
                          return (
                            <div className="flex items-center justify-between gap-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="size-9 rounded-lg bg-[#eff6ff] flex items-center justify-center shrink-0">
                                  <FileTextIcon className="size-4 text-[#2563eb]" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[12px] font-medium text-[#202020] truncate">
                                    {photoDoc.docName || "Photo.jpg"}
                                  </p>
                                  {sizeKb !== null && (
                                    <p className="text-[10px] text-[#94a3b8]">{sizeKb} KB</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {photoDoc.fileUrl && (
                                  <a
                                    href={photoDoc.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-[11px] font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                  >
                                    <EyeIcon className="size-3" />
                                    ເບິ່ງ
                                  </a>
                                )}
                                {photoDoc.fileUrl && (
                                  <a
                                    href={photoDoc.fileUrl}
                                    download
                                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-[11px] font-medium hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                  >
                                    <DownloadIcon className="size-3" />
                                    ດາວໂຫລດ
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {/* End of Section 2 outer panel ━━━━━━━━━━━━━━━━━━━━━━ */}

              {/* Sections 3 + 4 (ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ + ຂໍ້ມູນບັນຊີທະນາຄານ).
                  Both wrap their own outer indigo-bordered panels
                  internally — see CompanyAddressAndBanksPanel.tsx. */}
              <CompanyAddressAndBanksPanel
                companyId={companyId}
                company={{
                  address: (company as any)?.address,
                  village: (company as any)?.village,
                  district: (company as any)?.district,
                  province: (company as any)?.province,
                  phone: (company as any)?.phone,
                  email: (company as any)?.email,
                  website: (company as any)?.website,
                  latitude: (company as any)?.latitude,
                  longitude: (company as any)?.longitude,
                }}
              />
            </div>
          )}

          {/* TAB 2: ກະເປົາເງິນ (Wallet) — Financial dashboard scoped to
              this company. Surfaces balance, pending bills, transaction
              ledger, and Top-up / View Invoices quick actions. Data
              flows through walletStore today (localStorage-backed,
              keyed by company name); future migration target is the
              server-side /api/wallet ledger (atomic, immutable). */}
          {activeTab === 2 && company && (
            <CompanyWalletSection
              companyName={company.nameLao || (company as any).nameEn || `#${company.id}`}
            />
          )}

          {/* TAB 3: ຂໍ້ມູນໂຄງການສຳປະທານ */}
          {activeTab === 3 && (() => {
            const proj = primaryConcession || {};
            const c = company as any;
            const fmtNum = (n: any) => {
              const v = Number(n);
              return Number.isFinite(v) && v > 0 ? v.toLocaleString("en-US") : "—";
            };
            // Polygon parsing — DB stores GeoJSON: { type: "Polygon", coordinates: [[[lng,lat], ...]] }
            const polyRing: [number, number][] = (() => {
              const p = proj?.polygon;
              const ring = p?.coordinates?.[0];
              if (!Array.isArray(ring) || ring.length < 3) return [];
              const open = ring.slice(0, -1);
              return open.map(([lng, lat]: [number, number]) => [lat, lng] as [number, number]);
            })();
            const mapCenter: [number, number] = polyRing.length
              ? [
                  polyRing.reduce((s, [la]) => s + la, 0) / polyRing.length,
                  polyRing.reduce((s, [, ln]) => s + ln, 0) / polyRing.length,
                ]
              : proj?.latitude && proj?.longitude
                ? [Number(proj.latitude), Number(proj.longitude)]
                : [17.9757, 102.6331];
            const periodText =
              proj?.signDate && proj?.endDate
                ? `${proj.signDate} - ${proj.endDate}`
                : proj?.signDate || proj?.endDate || "—";
            const projectIdText = proj?.id ? `EST${String(proj.id).padStart(5, "0")}` : "—";
            const polyCoordText = polyRing.length
              ? polyRing.map(([la, ln]) => `[${ln.toFixed(12)}, ${la.toFixed(12)}]`).join(", ")
              : "—";
            const locationText =
              [proj?.village, proj?.district, proj?.province].filter(Boolean).join(", ") || "—";

            // ── Portfolio: every concession project linked to THIS company ──
            const cpProjects: any[] = Array.isArray(companyConcessions)
              ? companyConcessions
              : [];
            const cpGetStatus = (p: any): string => {
              const explicit = String(
                p?.projectStatus || p?.lifecycle || p?.status || "",
              )
                .trim()
                .toLowerCase();
              if (explicit === "closed" || explicit === "ປິດໂຄງການ")
                return "ປິດໂຄງການ";
              if (explicit === "suspended" || explicit === "ພັກການຊົ່ວຄາວ")
                return "ພັກການຊົ່ວຄາວ";
              if (explicit === "pending" || explicit === "ລໍຖ້າອະນຸມັດ")
                return "ລໍຖ້າອະນຸມັດ";
              const expRaw = p?.endDate || p?.contractExpiry || p?.contractEnd;
              const startRaw =
                p?.signDate || p?.contractDate || p?.contractStart;
              const expiry = expRaw ? new Date(expRaw) : null;
              const start = startRaw ? new Date(startRaw) : null;
              const today = new Date();
              if (
                expiry &&
                !isNaN(expiry.getTime()) &&
                expiry.getTime() < today.getTime()
              )
                return "ໝົດອາຍຸ";
              if (!start || isNaN(start.getTime())) return "ລໍຖ້າອະນຸມັດ";
              return "ດຳເນີນການຢູ່";
            };
            const cpStatusStyle: Record<
              string,
              { bg: string; text: string; border: string; dot: string }
            > = {
              ດຳເນີນການຢູ່: { bg: "bg-[#f0fdf4]", text: "text-[#16a34a]", border: "border-[#16a34a]", dot: "bg-[#16a34a]" },
              ໝົດອາຍຸ: { bg: "bg-[#fef2f2]", text: "text-[#dc2626]", border: "border-[#dc2626]", dot: "bg-[#dc2626]" },
              ພັກການຊົ່ວຄາວ: { bg: "bg-[#fff7ed]", text: "text-[#ea580c]", border: "border-[#ea580c]", dot: "bg-[#ea580c]" },
              ລໍຖ້າອະນຸມັດ: { bg: "bg-[#eff6ff]", text: "text-[#2563eb]", border: "border-[#2563eb]", dot: "bg-[#2563eb]" },
              ປິດໂຄງການ: { bg: "bg-[#f1f5f9]", text: "text-[#475569]", border: "border-[#475569]", dot: "bg-[#475569]" },
            };
            const cpCount = (s: string) =>
              cpProjects.filter((p) => cpGetStatus(p) === s).length;
            const cpTotal = cpProjects.length;
            const cpActive = cpCount("ດຳເນີນການຢູ່");
            const cpExpired = cpCount("ໝົດອາຍຸ");
            const cpPendingApproval = cpCount("ລໍຖ້າອະນຸມັດ");
            const cpOutstandingUsd = (concessionPayments || []).reduce(
              (s: number, p: any) =>
                s +
                Math.max(
                  0,
                  Number(p.totalUsd || 0) - Number(p.paidAmount || 0),
                ),
              0,
            );
            const cpOverdueCount = (concessionPayments || []).filter(
              (p: any) => p.status === "overdue",
            ).length;
            const cpPendingReview = cpPendingApproval + cpOverdueCount;
            // Company-level payment standing (shown per row — all rows are
            // the same company, mirroring the main list's company-keyed model).
            const cpPay: "paid" | "pending" | "overdue" = (
              concessionPayments || []
            ).some((p: any) => p.status === "overdue")
              ? "overdue"
              : (concessionPayments || []).some(
                    (p: any) => p.status === "pending",
                  )
                ? "pending"
                : (concessionPayments || []).length > 0
                  ? "paid"
                  : "pending";
            const cpPayCfg =
              cpPay === "paid"
                ? { label: "ຊຳລະຄົບ", text: "text-[#16a34a]", border: "border-[#16a34a]", bg: "bg-[#f0fdf4]", warn: false }
                : cpPay === "overdue"
                  ? { label: "ຄ້າງຊຳລະ", text: "text-[#dc2626]", border: "border-[#dc2626]", bg: "bg-[#fef2f2]", warn: true }
                  : { label: "ລໍຖ້າດຳເນີນການ", text: "text-[#d97706]", border: "border-[#d97706]", bg: "bg-[#fffbeb]", warn: false };
            const cpCards = [
              { key: "total", label: "ໂຄງການທັງໝົດ", value: String(cpTotal), color: "#4f46e5", Icon: LayersIcon },
              { key: "active", label: "ດຳເນີນການຢູ່", value: String(cpActive), color: "#16a34a", Icon: CheckCircleIcon },
              { key: "arrears", label: "ຍອດຄ້າງຊຳລະ", value: `$${Math.round(cpOutstandingUsd).toLocaleString()}`, color: "#dc2626", Icon: DollarSignIcon },
              { key: "pending", label: "ລໍຖ້າກວດສອບ", value: String(cpPendingReview), color: "#d97706", Icon: ClockIcon },
              { key: "expired", label: "ໝົດອາຍຸ", value: String(cpExpired), color: "#B91C1C", Icon: AlertTriangleIcon },
            ];

            return (
              <div className="space-y-5">
                {/* ── Mini Dashboard — this company's project portfolio ── */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  {cpCards.map((card) => {
                    const CIcon = card.Icon;
                    return (
                      <div
                        key={card.key}
                        className="rounded-xl border p-4 select-none"
                        style={{
                          backgroundColor: card.color + "14",
                          borderColor:
                            card.key === "arrears" || card.key === "expired"
                              ? card.color
                              : card.color + "40",
                        }}
                        data-testid={`cp-portfolio-kpi-${card.key}`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-[12px] font-medium text-[#475569] leading-tight">
                            {card.label}
                          </span>
                          <span
                            className="flex items-center justify-center rounded-lg size-8 shrink-0"
                            style={{ backgroundColor: card.color + "26" }}
                          >
                            <CIcon className="size-4" style={{ color: card.color }} />
                          </span>
                        </div>
                        <span
                          className="text-2xl font-extrabold leading-none tabular-nums"
                          style={{ color: card.color }}
                        >
                          {card.value}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* ── Project list table (this company only) ──
                    Standardized to MTS chrome:
                      • rounded-[20px] outer + divide-x header
                      • toolbar with search and count
                      • pagination footer driven by MTSTableFooter */}
                {(() => {
                  const cpQ = concessionsSearch.trim().toLowerCase();
                  const cpFiltered = cpQ
                    ? cpProjects.filter((p: any) =>
                        `${p?.descriptionLao || ""} ${p?.description || ""} ${p?.name || ""} ${p?.stage || ""}`
                          .toLowerCase()
                          .includes(cpQ),
                      )
                    : cpProjects;
                  const _cpEffSize =
                    concessionsPageSize === 0
                      ? Math.max(cpFiltered.length, 1)
                      : concessionsPageSize;
                  const _cpSafePage = Math.min(
                    Math.max(1, concessionsPage),
                    Math.max(1, Math.ceil(cpFiltered.length / _cpEffSize)),
                  );
                  const cpPaged =
                    concessionsPageSize === 0
                      ? cpFiltered
                      : cpFiltered.slice(
                          (_cpSafePage - 1) * concessionsPageSize,
                          _cpSafePage * concessionsPageSize,
                        );
                  return (
                <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
                  {/* Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <h3 className="font-bold text-[#202020] text-sm">
                      ລາຍຊື່ໂຄງການສຳປະທານ
                      <span className="ml-2 text-xs font-normal text-[#94a3b8]">
                        · {formatNumber(cpTotal)} ໂຄງການ
                      </span>
                    </h3>
                    <div className="relative w-full sm:w-[260px]">
                      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
                      <input
                        value={concessionsSearch}
                        onChange={(e) => setConcessionsSearch(e.target.value)}
                        placeholder="ຄົ້ນຫາ ຊື່, ກິດຈະການ..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0]">
                          {[
                            "ຊື່ໂຄງການສຳປະທານ",
                            "ກິດຈະການ",
                            "ເນື້ອທີ່ (ha)",
                            "ສະຖານະໂຄງການ",
                            "ສະຖານະການຊຳລະ",
                            "",
                          ].map((h, hi) => (
                            <th
                              key={hi}
                              className={`px-3 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${hi === 2 ? "text-right" : hi >= 3 ? "text-center" : "text-left"}`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f5f9]">
                        {cpPaged.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-4 py-10 text-center text-sm text-[#94a3b8]"
                            >
                              ບໍ່ມີໂຄງການສຳປະທານສຳລັບບໍລິສັດນີ້
                            </td>
                          </tr>
                        ) : (
                          cpPaged.map((p: any, pi: number) => {
                            const st = cpGetStatus(p);
                            const sty =
                              cpStatusStyle[st] || cpStatusStyle["ລໍຖ້າອະນຸມັດ"];
                            const goDetail = () =>
                              setLocation(
                                `/concession-project/${p.id}?tab=overview`,
                              );
                            return (
                              <tr
                                key={p.id ?? pi}
                                className="hover:bg-[#f8faff] transition-colors cursor-pointer"
                                onClick={goDetail}
                                data-testid={`cp-project-row-${p.id ?? pi}`}
                              >
                                <td className="px-4 py-3">
                                  <span className="text-xs font-medium text-[#1e293b] dark:text-white">
                                    {p.description ||
                                      p.concessionName ||
                                      c.concessionName ||
                                      `EST${String(p.id).padStart(5, "0")}`}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#eef2ff] text-[#4f46e5] text-[11px] font-medium">
                                    {p.activity || "—"}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right text-xs text-[#1e293b] dark:text-white tabular-nums">
                                  {p.concessionArea
                                    ? Number(p.concessionArea).toLocaleString()
                                    : "—"}
                                </td>
                                {/* Project status — pill, circle dot, SOLID border */}
                                <td className="px-4 py-3 text-center">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${sty.bg} ${sty.text} ${sty.border}`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${sty.dot}`}
                                    />
                                    {st}
                                  </span>
                                </td>
                                {/* Payment status — rectangle, warn icon, DASHED border */}
                                <td className="px-4 py-3 text-center">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed text-[11px] font-semibold ${cpPayCfg.bg} ${cpPayCfg.text} ${cpPayCfg.border}`}
                                  >
                                    {cpPayCfg.warn ? (
                                      <AlertTriangleIcon className="w-3 h-3" />
                                    ) : (
                                      <CheckCircleIcon className="w-3 h-3" />
                                    )}
                                    {cpPayCfg.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div
                                    className="flex items-center justify-center gap-1.5"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      onClick={() =>
                                        setLocation(
                                          `/concession-project/${p.id}?tab=financials`,
                                        )
                                      }
                                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#fde68a] bg-[#fffbeb] text-[#d97706] hover:bg-[#fef3c7] transition-colors"
                                      title="ເບິ່ງຍອດຄ້າງຊຳລະ (Quick View)"
                                      data-testid={`cp-quickpay-${p.id ?? pi}`}
                                    >
                                      💳
                                    </button>
                                    <button
                                      onClick={goDetail}
                                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
                                      title="ລາຍລະອຽດໂຄງການ"
                                      data-testid={`cp-detail-${p.id ?? pi}`}
                                    >
                                      <EyeIcon className="size-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                  <MTSTableFooter
                    total={cpFiltered.length}
                    page={concessionsPage}
                    pageSize={concessionsPageSize}
                    onPageChange={setConcessionsPage}
                    onPageSizeChange={setConcessionsPageSize}
                  />
                </div>
                  );
                })()}
              </div>
            );
          })()}





          {/* TAB 4: ເອກະສານສັນຍາ ແລະ ໃບອະນຸຍາດ — restructured per user
              brief to mirror the /machinery tab's stat-card + table
              layout. Replaces the previous 660-line nested sub-tab
              structure with:
                • 4 status cards (one per document category) showing
                  validity at a glance (ໝົດອາຍຸ / ໃກ້ໝົດ / ໃຊ້ໄດ້)
                • A merged table listing every uploaded file with its
                  type chip, size, status, and view/delete actions. */}
          {activeTab === 4 &&
            (() => {
              const c = company as any;
              const now2 = new Date();
              const DOC_TYPES = [
                {
                  key: "business_reg",
                  label: "ທະບຽນວິສາຫະກິດ",
                  icon: ShieldCheckIcon,
                  tone: { bg: "bg-[#eef2ff]", color: "text-[#4f46e5]", chip: "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]" },
                  expiry: c.businessRegExpiry || null,
                  number: c.businessRegNo || null,
                  issued: c.businessRegDate || null,
                },
                {
                  key: "ca",
                  label: "ສັນຍາ CA & ໃບອະນຸຍາດລົງທຶນ",
                  icon: FileTextIcon,
                  tone: { bg: "bg-[#fef3c7]", color: "text-[#d97706]", chip: "bg-[#fef3c7] text-[#d97706] border-[#fde68a]" },
                  expiry: c.contractExpiry || null,
                  number: c.investLicenseNo || null,
                  issued: c.contractDate || null,
                },
                {
                  key: "permit",
                  label: "ໃບອະນຸຍາດຂຸດຄົ້ນ",
                  icon: ClipboardListIcon,
                  tone: { bg: "bg-[#f5f3ff]", color: "text-[#7c3aed]", chip: "bg-[#f5f3ff] text-[#7c3aed] border-[#ddd6fe]" },
                  expiry: c.licenseExpiry || null,
                  number: c.licenseNo || null,
                  issued: c.licenseDate || null,
                },
                {
                  key: "land_lease",
                  label: "ສັນຍາເຊົ່າທີ່ດິນ",
                  icon: MapPinIcon,
                  tone: { bg: "bg-[#dcfce7]", color: "text-[#059669]", chip: "bg-[#dcfce7] text-[#059669] border-[#bbf7d0]" },
                  expiry: c.landLeaseExpiry || c.contractExpiry || null,
                  number: c.landLeaseNo || null,
                  issued: c.landLeaseDate || null,
                },
              ];

              const computeStatus = (
                expiry: string | null,
                hasFile: boolean,
              ): { label: string; cls: string; days: number | null } => {
                if (!expiry) {
                  return {
                    label: hasFile ? "ມີໄຟລ໌" : "ບໍ່ມີຂໍ້ມູນ",
                    cls: hasFile
                      ? "bg-[#eff6ff] text-[#2563eb] border-[#bfdbfe]"
                      : "bg-[#f1f5f9] text-[#64748b] border-[#cbd5e1]",
                    days: null,
                  };
                }
                const d = new Date(expiry);
                const days = Math.floor(
                  (d.getTime() - now2.getTime()) / (1000 * 60 * 60 * 24),
                );
                if (days < 0) {
                  return { label: "ໝົດອາຍຸ", cls: "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]", days };
                }
                if (days < 365) {
                  return { label: `ໃກ້ໝົດ · ${days} ວັນ`, cls: "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]", days };
                }
                return { label: "ໃຊ້ໄດ້", cls: "bg-[#f0fdf4] text-[#059669] border-[#bbf7d0]", days };
              };

              // Merge company-doc uploads for the 4 contract/license
              // types into a single sortable list. Categories with no
              // upload still surface as a placeholder row so admins
              // see at a glance which ones still need files.
              const tableRows = DOC_TYPES.flatMap((cat) => {
                const docs = (companyDocs || []).filter((d: any) => d.docType === cat.key);
                if (docs.length === 0) {
                  return [{ id: `placeholder-${cat.key}`, cat, doc: null as any, hasFile: false }];
                }
                return docs.map((d: any) => ({ id: d.id, cat, doc: d, hasFile: true }));
              });

              const q = contractsSearch.trim().toLowerCase();
              const filtered = q
                ? tableRows.filter((r) =>
                    `${r.cat.label} ${r.doc?.docName || ""} ${r.cat.number || ""}`
                      .toLowerCase()
                      .includes(q),
                  )
                : tableRows;
              // Page-window the rows so the MTSTableFooter has a target
              // to drive. Resets to page 1 when the filter narrows.
              const _effSize =
                contractsPageSize === 0
                  ? Math.max(filtered.length, 1)
                  : contractsPageSize;
              const _safePage = Math.min(
                Math.max(1, contractsPage),
                Math.max(1, Math.ceil(filtered.length / _effSize)),
              );
              const pagedContracts =
                contractsPageSize === 0
                  ? filtered
                  : filtered.slice(
                      (_safePage - 1) * contractsPageSize,
                      _safePage * contractsPageSize,
                    );

              const stats = DOC_TYPES.map((cat) => {
                const docs = (companyDocs || []).filter((d: any) => d.docType === cat.key);
                return {
                  cat,
                  status: computeStatus(cat.expiry, docs.length > 0),
                  fileCount: docs.length,
                };
              });

              return (
                <div className="space-y-4">
                  {/* Status cards — one per document category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {stats.map((s) => (
                      <div
                        key={s.cat.key}
                        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`size-10 rounded-lg flex items-center justify-center shrink-0 ${s.cat.tone.bg}`}>
                            <s.cat.icon className={`size-5 ${s.cat.tone.color}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] text-[#64748b] truncate font-medium">{s.cat.label}</p>
                            <p className="text-[18px] font-bold text-[#1e293b] dark:text-white mt-0.5 leading-tight">
                              {s.fileCount}{" "}
                              <span className="text-[11px] font-normal text-[#94a3b8]">ໄຟລ໌</span>
                            </p>
                            <span className={`inline-flex items-center mt-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${s.status.cls}`}>
                              {s.status.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Merged toolbar + table card */}
                  <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
                    <div className="px-3 sm:px-6 py-4 flex items-center gap-2 flex-wrap">
                      <div className="relative flex-1 min-w-[240px] max-w-md">
                        <input
                          type="text"
                          value={contractsSearch}
                          onChange={(e) => setContractsSearch(e.target.value)}
                          placeholder="ຄົ້ນຫາ ປະເພດ, ຊື່ໄຟລ໌, ເລກທີ..."
                          className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                          data-testid="input-contracts-search"
                        />
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
                      </div>
                      <span className="text-[11px] text-[#94a3b8] ml-1">· {formatNumber(filtered.length)} ລາຍການ</span>
                      <Button
                        size="sm"
                        onClick={() => setContractsUploadOpen(true)}
                        disabled={uploadingDoc}
                        className="ml-auto gap-1.5 text-sm rounded-xl h-9 px-4 bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                        data-testid="btn-add-contract"
                      >
                        <PlusIcon className="size-4" />
                        ອັບໂຫຼດເອກະສານ
                      </Button>
                    </div>

                    <div className="w-full overflow-x-auto">
                      <table className="w-full text-left" data-summary-ignore="true">
                        <thead>
                          <tr className="border-t border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] divide-x divide-[#e2e8f0] whitespace-nowrap">
                            <th className="px-3 py-2.5 text-left text-xs text-[#374151] font-semibold w-[56px]">ລ/ດ</th>
                            {["ປະເພດເອກະສານ", "ຊື່ໄຟລ໌ / ເລກທີ", "ວັນອອກ", "ວັນໝົດອາຍຸ", "ຂະໜາດ", "ສະຖານະ"].map((h, i) => (
                              <th key={i} className="px-3 py-2.5 text-left text-xs text-[#374151] font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                            <th className="sticky right-0 z-[2] px-3 py-2.5 text-center text-xs text-[#374151] font-semibold whitespace-nowrap w-[140px] bg-[#f8fafc] dark:bg-[#0f111a] shadow-[inset_1px_0_0_0_#e2e8f0]">
                              ຈັດການ
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedContracts.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="px-4 py-12 text-center text-[#94a3b8] text-sm">
                                ບໍ່ມີຂໍ້ມູນເອກະສານ
                              </td>
                            </tr>
                          ) : (
                            pagedContracts.map((r, idx) => {
                              const status = computeStatus(r.cat.expiry, r.hasFile);
                              const sizeKb = r.doc?.fileSize ? `${(r.doc.fileSize / 1024).toFixed(0)} KB` : "—";
                              return (
                                <tr key={r.id} className="border-b border-[#f1f5f9] divide-x divide-[#f1f5f9] whitespace-nowrap hover:bg-[#fafbff]">
                                  <td className="px-3 py-2.5 text-xs text-[#94a3b8] tabular-nums">{idx + 1}</td>
                                  <td className="px-3 py-2.5">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${r.cat.tone.chip}`}>
                                      <r.cat.icon className="size-3" />
                                      {r.cat.label}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    {r.hasFile ? (
                                      <div className="flex flex-col">
                                        <span className="text-xs text-[#1e293b] dark:text-white truncate max-w-[280px]">
                                          {r.doc.docName || "ເອກະສານ"}
                                        </span>
                                        {r.cat.number && (
                                          <span className="text-[10px] text-[#94a3b8] font-mono">{r.cat.number}</span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-xs text-[#94a3b8] italic">— ຍັງບໍ່ມີໄຟລ໌</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 text-xs text-[#475569] tabular-nums">{r.cat.issued || "—"}</td>
                                  <td className="px-3 py-2.5 text-xs text-[#475569] tabular-nums">{r.cat.expiry || "—"}</td>
                                  <td className="px-3 py-2.5 text-xs text-[#475569] tabular-nums">{sizeKb}</td>
                                  <td className="px-3 py-2.5">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${status.cls}`}>
                                      {status.label}
                                    </span>
                                  </td>
                                  <td className="sticky right-0 z-[1] px-3 py-2.5 bg-white dark:bg-[#1a1d2e] shadow-[inset_1px_0_0_0_#e2e8f0]">
                                    <div className="flex items-center justify-center gap-1">
                                      {r.hasFile ? (
                                        <>
                                          <a
                                            href={r.doc.fileUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[#4f46e5] hover:text-[#4338ca] p-1.5 rounded hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                                            title="ເບິ່ງ"
                                          >
                                            <EyeIcon className="size-4" />
                                          </a>
                                          <button
                                            onClick={() => handleDocDelete(r.doc.id)}
                                            className="text-[#94a3b8] hover:text-[#ef4444] p-1.5 rounded hover:bg-[#fef2f2]"
                                            title="ລຶບ"
                                          >
                                            <Trash2Icon className="size-4" />
                                          </button>
                                        </>
                                      ) : (
                                        <label className={`cursor-pointer inline-flex items-center gap-1 text-[11px] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] rounded-md px-2 py-1 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] ${uploadingDoc ? "opacity-50 pointer-events-none" : ""}`}>
                                          <PlusIcon className="size-3" />
                                          ອັບໂຫຼດ
                                          <input
                                            type="file"
                                            accept="application/pdf,image/*"
                                            className="hidden"
                                            disabled={uploadingDoc}
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (f) handleDocUpload(r.cat.key, f);
                                              e.target.value = "";
                                            }}
                                          />
                                        </label>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                    <MTSTableFooter
                      total={filtered.length}
                      page={contractsPage}
                      pageSize={contractsPageSize}
                      onPageChange={setContractsPage}
                      onPageSizeChange={setContractsPageSize}
                    />
                  </div>

                  {/* Upload-by-category picker modal */}
                  {contractsUploadOpen && (
                    <div
                      className="fixed inset-0 z-[10000] bg-black/40 flex items-center justify-center p-4"
                      onClick={() => setContractsUploadOpen(false)}
                    >
                      <div
                        className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1">ເລືອກປະເພດເອກະສານ</h3>
                        <p className="text-sm text-[#64748b] mb-4">ກົດເລືອກປະເພດທີ່ຕ້ອງການອັບໂຫຼດ</p>
                        <div className="flex flex-col gap-2">
                          {DOC_TYPES.map((cat) => (
                            <label
                              key={cat.key}
                              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] cursor-pointer ${uploadingDoc ? "opacity-50 pointer-events-none" : ""}`}
                            >
                              <div className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${cat.tone.bg}`}>
                                <cat.icon className={`size-4 ${cat.tone.color}`} />
                              </div>
                              <span className="flex-1 text-sm text-[#1e293b] dark:text-white">{cat.label}</span>
                              <input
                                type="file"
                                accept="application/pdf,image/*"
                                className="hidden"
                                disabled={uploadingDoc}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    handleDocUpload(cat.key, f);
                                    setContractsUploadOpen(false);
                                  }
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          ))}
                        </div>
                        <div className="flex justify-end mt-5">
                          <Button variant="outline" onClick={() => setContractsUploadOpen(false)} className="h-9 px-4 rounded-lg">
                            ຍົກເລີກ
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* TAB 4: ບັນຊີແຮ່ທາດ (Mineral Ledger) — inline summary view.
              Fetches /api/mineral-ledger scoped to this company, shows
              per-mineral stock totals + last 10 transactions, then
              gives a prominent "Open full Ledger Page" CTA that
              navigates to /mineral-ledger/company?companyId=X for the
              full feature set (filters, pagination, kebab actions).
              Component is defined below as MineralLedgerTabPanel so
              the conditional JSX stays readable. */}
          {activeTab === 5 && (
            <MineralLedgerTabPanel
              companyId={companyId}
              onOpenFullView={() =>
                setLocation(
                  `/mineral-ledger/company?companyId=${companyId}`,
                )
              }
            />
          )}

          {/* TAB 6: ຂໍ້ມູນລານພັກແຮ່ທາດ */}
          {activeTab === 6 && (
            <CompanyStockyardSection
              companyStockpiles={companyStockpiles}
              fallbackProvince={primaryConcession?.province || ""}
              fallbackProject={primaryConcession?.descriptionLao || primaryConcession?.description || primaryConcession?.name || ""}
            />
          )}
          {/* TAB 6: fleet owned by this company + machinery ownership lens. */}
          {activeTab === 7 && (
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">
                      ພາຫະນະຂົນສົ່ງ ແລະ GPS Fleet
                    </h2>
                    <p className="text-xs text-[#64748b] mt-0.5">
                      ລົດ, ຄົນຂັບ, ໃບຂັບຂີ່ ແລະອຸປະກອນ GPS ຂອງບໍລິສັດນີ້
                    </p>
                  </div>
                  <Button
                    className="h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-1.5"
                    onClick={() => {
                      setEditingVehicle(null);
                      setVehicleFormOpen(true);
                    }}
                    data-testid="button-add-company-vehicle"
                  >
                    <PlusIcon className="size-4" />
                    ເພີ່ມພາຫະນະ
                  </Button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  {[
                    { label: "ທັງໝົດ", value: vehicleSummary.total, color: "#4f46e5" },
                    { label: "ລົດຂົນສົ່ງ", value: vehicleSummary.truck, color: "#0284c7" },
                    { label: "ກົນຈັກໜັກ", value: vehicleSummary.machinery, color: "#7c3aed" },
                    { label: "ກຳລັງໃຊ້ງານ", value: vehicleSummary.active, color: "#059669" },
                    { label: "ສ້ອມ/ຢຸດ", value: vehicleSummary.maintenance + vehicleSummary.inactive, color: "#f59e0b" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4"
                    >
                      <p className="text-xs text-[#64748b]">{item.label}</p>
                      <p className="text-2xl font-bold mt-1" style={{ color: item.color }}>
                        {formatNumber(item.value)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
                  <div className="px-3 sm:px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col lg:flex-row gap-3 lg:items-center">
                    <div className="relative flex-1 min-w-[220px]">
                      <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                      <input
                        value={vehicleSearch}
                        onChange={(e) => setVehicleSearch(e.target.value)}
                        placeholder="ຄົ້ນຫາທະບຽນ, ຍີ່ຫໍ້, ຄົນຂັບ..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white outline-none focus:border-indigo-500"
                        data-testid="input-company-vehicle-search"
                      />
                    </div>
                    <SearchableDropdown
                      value={vehicleCategoryFilter}
                      onChange={(value) =>
                        setVehicleCategoryFilter(value as VehicleCategory | "all")
                      }
                      options={[
                        { value: "all", label: "ທຸກປະເພດ" },
                        ...VEHICLE_CATEGORIES.map((c) => ({
                          value: c.key,
                          label: c.label,
                        })),
                      ]}
                      data-testid="select-company-vehicle-category-filter"
                    />
                    <SearchableDropdown
                      value={vehicleStatusFilter}
                      onChange={(value) =>
                        setVehicleStatusFilter(value as VehicleStatus | "all")
                      }
                      options={[
                        { value: "all", label: "ທຸກສະຖານະ" },
                        ...Object.entries(VEHICLE_STATUS_MAP).map(([value, cfg]) => ({
                          value,
                          label: cfg.label,
                        })),
                      ]}
                      data-testid="select-company-vehicle-status-filter"
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0]">
                          {[
                            "ທະບຽນ",
                            "ພາຫະນະ",
                            "ຄົນຂັບ",
                            "GPS",
                            "ກວດຄັ້ງຕໍ່ໄປ",
                            "ສະຖານະ",
                            "",
                          ].map((h) => (
                            <th
                              key={h}
                              className="px-3 py-3 text-left text-xs font-semibold text-[#374151] whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f5f9]">
                        {filteredVehicles.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="px-4 py-10 text-center text-sm text-[#94a3b8]"
                            >
                              ຍັງບໍ່ມີພາຫະນະຂົນສົ່ງສຳລັບບໍລິສັດນີ້
                            </td>
                          </tr>
                        ) : (
                          filteredVehicles.map((vehicle) => {
                            const statusCfg =
                              VEHICLE_STATUS_MAP[vehicle.status] ||
                              VEHICLE_STATUS_MAP.active;
                            return (
                              <tr
                                key={vehicle.id}
                                className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                data-testid={`row-company-vehicle-${vehicle.id}`}
                              >
                                <td className="px-3 py-3 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5">
                                    <PlateCountryFlag
                                      code={vehicle.plateCountry}
                                      plate={vehicle.plateNumber}
                                    />
                                    <span className="font-mono text-xs font-semibold text-[#1e293b] dark:text-white">
                                      {vehicle.plateNumber || "—"}
                                    </span>
                                  </span>
                                  {vehicle.registrationNumber && (
                                    <p className="text-[10px] text-[#94a3b8] mt-0.5">
                                      {vehicle.registrationNumber}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-3 min-w-[200px]">
                                  <p className="text-xs font-semibold text-[#1e293b] dark:text-white">
                                    {[vehicle.brand, vehicle.model].filter(Boolean).join(" ") ||
                                      vehicle.name ||
                                      "—"}
                                  </p>
                                  <p className="text-[11px] text-[#64748b] mt-0.5">
                                    {vehicle.name || vehicle.category}
                                    {vehicle.maxWeightTon ? ` · ${vehicle.maxWeightTon}T` : ""}
                                  </p>
                                </td>
                                <td className="px-3 py-3 min-w-[180px]">
                                  <p className="text-xs font-medium text-[#1e293b] dark:text-white">
                                    {vehicle.driver || "—"}
                                  </p>
                                  <p className="text-[10px] text-[#64748b] mt-0.5">
                                    {vehicle.driverLicense || vehicle.driverPhone || "ບໍ່ມີຂໍ້ມູນໃບຂັບຂີ່"}
                                  </p>
                                </td>
                                <td className="px-3 py-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      vehicle.gpsEnabled
                                        ? "bg-[#dcfce7] text-[#166534]"
                                        : "bg-[#f1f5f9] text-[#64748b]"
                                    }`}
                                  >
                                    {vehicle.gpsEnabled ? vehicle.gpsStatus || "online" : "offline"}
                                  </span>
                                  {vehicle.gpsImei && (
                                    <p className="text-[10px] text-[#94a3b8] mt-0.5">
                                      {vehicle.gpsImei}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-xs text-[#64748b] whitespace-nowrap">
                                  {vehicle.nextInspection || "—"}
                                </td>
                                <td className="px-3 py-3 whitespace-nowrap">
                                  <Badge className={statusCfg.cls}>{statusCfg.label}</Badge>
                                </td>
                                <td className="px-3 py-3">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      className="size-8 inline-flex items-center justify-center rounded-lg text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                                      onClick={() => {
                                        setEditingVehicle(vehicle);
                                        setVehicleFormOpen(true);
                                      }}
                                      data-testid={`button-edit-company-vehicle-${vehicle.id}`}
                                    >
                                      <PencilIcon className="size-4" />
                                    </button>
                                    <button
                                      className="size-8 inline-flex items-center justify-center rounded-lg text-[#dc2626] hover:bg-[#fef2f2]"
                                      onClick={() => handleVehicleDelete(vehicle)}
                                      data-testid={`button-delete-company-vehicle-${vehicle.id}`}
                                    >
                                      <Trash2Icon className="size-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <CompanyMachinerySection
                companyMachineries={companyMachineries}
              />
            </div>
          )}

          {/* TAB 7: ຈັດການແຮງງານ — embedded labor management view
              cloning the /labor-management chrome (KPI strip + filter +
              table) scoped to this company. CRUD shares EmployeeFormModal
              with the standalone page. */}
          {activeTab === 8 && company && (
            <CompanyLaborSection
              companyId={company.id}
              companyName={company.nameLao || `#${company.id}`}
            />
          )}

          {/* System Access tab removed per PM brief. Access management
              now lives elsewhere; the CompanyAccessPanel component is
              still exported and can be reattached if needed. */}

        </div>
      </div>

      {vehicleFormOpen && (
        <VehicleFormModal
          vehicle={editingVehicle}
          onSave={handleVehicleSave}
          onClose={closeVehicleForm}
        />
      )}

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() => setShowDeleteConfirm(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-company-title"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 id="delete-company-title" className="font-bold text-[#202020] text-lg mb-2">
                ຢືນຢັນການລຶບບໍລິສັດ
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານກຳລັງຈະລຶບບໍລິສັດ:
              </p>
              <p className="text-sm font-semibold text-[#202020] mb-1">
                {company.nameLao}
              </p>
              <p className="text-xs text-[#94a3b8] mb-6">
                ການກະທຳນີ້ຈະລຶບບໍລິສັດອອກຈາກລະບົບ ແລະ ບໍ່ສາມາດກູ້ຄືນໄດ້
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  onClick={() => setShowDeleteConfirm(false)}
                  data-testid="btn-cancel-delete"
                >
                  ຍົກເລີກ
                </Button>
                <Button
                  className="h-10 px-5 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-sm flex items-center gap-2"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(companyId)}
                  data-testid="btn-confirm-delete"
                >
                  <Trash2Icon className="size-4" />
                  {deleteMutation.isPending ? "ກຳລັງລຶບ..." : "ລຶບບໍລິສັດ"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ── MineralLedgerTabPanel ──────────────────────────────────────────
   Clone of /mineral-ledger/company?companyId=X scoped to the
   CompanyDetailPage tab. Renders:
     · 5-card workflow dashboard (Available / Inbound Pending /
       Outbound Pending / In-Transit / Delivered) — tonnage per bucket
     · Portfolio Summary — per-mineral cards w/ utilization bars
     · Transactions History — toolbar (search / mineral / direction /
       date range) + paginated immutable audit table
   A "ເບິ່ງລາຍລະອຽດເຕັມ" header CTA still navigates users to the full
   /mineral-ledger/company page for the AddTransactionModal flow + kebab
   row actions. */
type LedgerStatus2 = "verified" | "flagged" | "under_audit" | "void";
interface LedgerTxRow {
  transactionId: string;
  mineralType: string;
  unit?: string;
  qtyIn: number;
  qtyOut: number;
  referenceType: string;
  referenceDocId: string;
  status: LedgerStatus2;
  notes?: string | null;
  projectName?: string | null;
  occurredAt: string;
  createdAt: string;
}
function MineralLedgerTabPanel({
  companyId,
  onOpenFullView,
}: {
  companyId: number;
  onOpenFullView: () => void;
}) {
  const fmtTon = (n: number) =>
    Number(n || 0).toLocaleString("en-US", {
      maximumFractionDigits: 3,
    });

  // ── Fetch all transactions scoped to this company ──
  const { data, isLoading } = useQuery<{ data: LedgerTxRow[] } | LedgerTxRow[]>(
    {
      queryKey: ["mineralLedgerByCompany", "tab", companyId],
      queryFn: async () => {
        const r = await fetch(
          `/api/mineral-ledger?companyId=${companyId}&limit=500`,
          { credentials: "include" },
        );
        if (!r.ok) return { data: [] };
        return r.json();
      },
      enabled: !!companyId,
    },
  );
  const allTxs: LedgerTxRow[] = Array.isArray(data)
    ? data
    : Array.isArray((data as any)?.data)
      ? (data as any).data
      : [];

  // ── Toolbar state ──
  const [search, setSearch] = useState("");
  const [mineralFilter, setMineralFilter] = useState<string>("");
  const [directionFilter, setDirectionFilter] = useState<string>("");
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    computePreset("all_time"),
  );

  // ── Pagination state ──
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);

  useEffect(() => {
    setHistoryPage(1);
  }, [search, mineralFilter, directionFilter, dateRange]);

  // ── Per-mineral portfolio + 5-bucket workflow dashboard ──
  const portfolio = useMemo(() => {
    const byMin = new Map<
      string,
      { mineral: string; totalIn: number; totalOut: number; net: number }
    >();
    for (const tx of allTxs) {
      const m = tx.mineralType;
      const cur = byMin.get(m) ?? {
        mineral: m,
        totalIn: 0,
        totalOut: 0,
        net: 0,
      };
      cur.totalIn += Number(tx.qtyIn || 0);
      cur.totalOut += Number(tx.qtyOut || 0);
      cur.net = cur.totalIn - cur.totalOut;
      byMin.set(m, cur);
    }
    return Array.from(byMin.values()).sort((a, b) => b.net - a.net);
  }, [allTxs]);

  const dashboard = useMemo(() => {
    let available = 0;
    let inboundPending = 0;
    let outboundPending = 0;
    let inTransit = 0;
    let delivered = 0;
    for (const tx of allTxs) {
      const qi = Number(tx.qtyIn || 0);
      const qo = Number(tx.qtyOut || 0);
      if (tx.status === "verified") {
        available += qi - qo;
        if (qo > 0) {
          if (tx.referenceType === "transport_permit") inTransit += qo;
          else if (tx.referenceType === "sales_declaration") delivered += qo;
        }
      } else if (tx.status === "under_audit") {
        if (qi > 0) inboundPending += qi;
        if (qo > 0) outboundPending += qo;
      }
    }
    return { available, inboundPending, outboundPending, inTransit, delivered };
  }, [allTxs]);

  // ── Distinct mineral list (for filter) ──
  const minerals = useMemo(() => {
    const set = new Set<string>();
    for (const tx of allTxs) if (tx.mineralType) set.add(tx.mineralType);
    return Array.from(set);
  }, [allTxs]);

  // ── Sort ASC → filter → display DESC ──
  const sortedAsc = useMemo(() => {
    const list = [...allTxs];
    list.sort((a, b) => {
      const da = new Date(a.occurredAt || a.createdAt).getTime();
      const db = new Date(b.occurredAt || b.createdAt).getTime();
      return da - db;
    });
    return list;
  }, [allTxs]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    const fromTs = dateRange.start ? dateRange.start.getTime() : null;
    const toTs = dateRange.end
      ? dateRange.end.getTime() + 86400000 - 1
      : null;
    return sortedAsc.filter((tx) => {
      if (mineralFilter && tx.mineralType !== mineralFilter) return false;
      if (directionFilter === "in" && !(tx.qtyIn > 0)) return false;
      if (directionFilter === "out" && !(tx.qtyOut > 0)) return false;
      if (q) {
        const hay = [
          tx.transactionId,
          tx.mineralType,
          tx.referenceDocId,
          tx.projectName,
          tx.notes,
        ]
          .filter(Boolean)
          .map((s) => normalizeSearchText(String(s)))
          .join(" ");
        if (!hay.includes(q)) return false;
      }
      const ts = new Date(tx.occurredAt || tx.createdAt).getTime();
      if (fromTs != null && ts < fromTs) return false;
      if (toTs != null && ts > toTs) return false;
      return true;
    });
  }, [sortedAsc, search, mineralFilter, directionFilter, dateRange]);

  const displayRows = useMemo(() => [...filtered].reverse(), [filtered]);
  const historyTotal = displayRows.length;
  const historyIsShowAll = historyPageSize === 0;
  const historyTotalPages = historyIsShowAll
    ? 1
    : Math.max(1, Math.ceil(historyTotal / historyPageSize));
  const historySafePage = Math.min(
    Math.max(1, historyPage),
    historyTotalPages,
  );
  const historyPageRows = historyIsShowAll
    ? displayRows
    : displayRows.slice(
        (historySafePage - 1) * historyPageSize,
        historySafePage * historyPageSize,
      );
  const historyPageNumbers: (number | "...")[] = useMemo(() => {
    const out: (number | "...")[] = [];
    const tp = historyTotalPages;
    const cur = historySafePage;
    if (tp <= 7) {
      for (let i = 1; i <= tp; i++) out.push(i);
      return out;
    }
    out.push(1);
    if (cur > 4) out.push("...");
    const start = Math.max(2, cur - 1);
    const end = Math.min(tp - 1, cur + 1);
    for (let i = start; i <= end; i++) out.push(i);
    if (cur < tp - 3) out.push("...");
    out.push(tp);
    return out;
  }, [historyTotalPages, historySafePage]);

  const noData = !isLoading && allTxs.length === 0;

  return (
    <div className="space-y-5">
      {/* ── Section header ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-8 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
            <PackageIcon className="size-4 text-[#4f46e5]" />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-[#1e293b] dark:text-white text-base leading-tight">
              ບັນຊີແຮ່ທາດ
            </h2>
            <p className="text-[11px] text-[#64748b]">
              ສະຫລຸບ stock ປະຈຸບັນ + ປະຫວັດການເຄື່ອນໄຫວທັງໝົດ
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenFullView}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-xs font-semibold transition-colors"
        >
          <ExternalLinkIcon className="size-3.5" />
          ເບິ່ງລາຍລະອຽດເຕັມ
        </button>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-10 text-center text-sm text-[#94a3b8]">
          ກຳລັງໂຫລດ...
        </div>
      ) : noData ? (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="bg-[#f1f5f9] rounded-full p-4 mb-3">
              <PackageIcon className="size-8 text-[#94a3b8]" />
            </div>
            <p className="text-sm text-[#94a3b8] mb-1">
              ຍັງບໍ່ມີລາຍການບັນຊີແຮ່ທາດສຳລັບບໍລິສັດນີ້
            </p>
            <p className="text-xs text-[#c0c7d1]">
              ການເຄື່ອນໄຫວທັງໝົດຈະປະກົດທີ່ນີ້ເມື່ອມີຂໍ້ມູນ
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* ── 5-card workflow dashboard ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <LedgerDashboardCard
              label="ມີໃນສະຕັອກ"
              value={dashboard.available}
              color="#16a34a"
              Icon={WarehouseIcon}
              fmt={fmtTon}
              rule="Σ qtyIn − Σ qtyOut ສະຖານະ verified — ຍອດທີ່ໃຊ້ໄດ້ປັດຈຸບັນ"
            />
            <LedgerDashboardCard
              label="ກຳລັງມາ"
              value={dashboard.inboundPending}
              color="#2563eb"
              Icon={ArrowDownIcon}
              fmt={fmtTon}
              rule="Σ qtyIn ສະຖານະ under_audit — ຍັງບໍ່ໄດ້ກວດສອບ"
            />
            <LedgerDashboardCard
              label="ກຳລັງລໍຖ້າສົ່ງອອກ"
              value={dashboard.outboundPending}
              color="#d97706"
              Icon={ClockIcon}
              fmt={fmtTon}
              rule="Σ qtyOut ສະຖານະ under_audit — ຖືກຈອງ ແຕ່ຍັງບໍ່ກວດສອບ"
            />
            <LedgerDashboardCard
              label="ກຳລັງເດີນທາງ"
              value={dashboard.inTransit}
              color="#9333ea"
              Icon={TruckIcon}
              fmt={fmtTon}
              rule="Σ qtyOut ສະຖານະ verified + referenceType=transport_permit"
            />
            <LedgerDashboardCard
              label="ສົ່ງມອບແລ້ວ"
              value={dashboard.delivered}
              color="#0d9488"
              Icon={CheckCircle2Icon}
              fmt={fmtTon}
              rule="Σ qtyOut ສະຖານະ verified + referenceType=sales_declaration"
            />
          </div>

          {/* ── Portfolio Summary (per-mineral) ── */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                <Building2Icon className="size-4 text-[#4f46e5]" />
              </span>
              <h3 className="font-bold text-[#202020] text-base">
                Portfolio Summary
              </h3>
              <span className="text-xs text-[#94a3b8]">
                · {portfolio.length} ຊະນິດແຮ່
              </span>
            </div>
            {portfolio.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#94a3b8]">
                ບໍ່ມີຂໍ້ມູນ Portfolio
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {portfolio.map((p) => (
                  <LedgerPortfolioCard
                    key={p.mineral}
                    mineral={p.mineral}
                    totalIn={p.totalIn}
                    totalOut={p.totalOut}
                    net={p.net}
                    fmt={fmtTon}
                  />
                ))}
              </div>
            )}
            <div className="mt-4 pt-3 border-t border-[#f1f5f9] flex items-start gap-2 text-[11px] text-[#64748b]">
              <InfoIcon className="size-3.5 mt-0.5 text-[#94a3b8] shrink-0" />
              <span>
                ຄຳນວນຈາກປະຫວັດການເຄື່ອນໄຫວ (Ledger) ໂດຍກົງ —
                ກວດສອບແຕ່ລະລາຍການໄດ້ໃນຕາຕະລາງດ້ານລຸ່ມ.
              </span>
            </div>
          </div>

          {/* ── Transactions History ── */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl">
            <div className="px-5 pt-4 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center">
                  <PackageIcon className="size-4 text-[#4f46e5]" />
                </span>
                <h3 className="font-bold text-[#202020] text-base">
                  ປະຫວັດການເຄື່ອນໄຫວ
                </h3>
                <span className="text-xs text-[#94a3b8]">
                  · {displayRows.length} / {allTxs.length}
                </span>
              </div>
            </div>

            {/* Toolbar */}
            <div className="px-5 py-3 flex items-center gap-3 flex-wrap border-b border-[#f1f5f9]">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ຄົ້ນຫາ ລະຫັດ, ເອກະສານອ້າງອີງ..."
                  className="w-full h-9 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                />
              </div>
              <div className="w-[180px]">
                <SearchableDropdown
                  value={mineralFilter}
                  onChange={setMineralFilter}
                  options={[
                    { value: "", label: "ແຮ່ທາດທັງໝົດ" },
                    ...minerals.map((m) => ({ value: m, label: m })),
                  ]}
                  placeholder="ແຮ່ທາດທັງໝົດ"
                />
              </div>
              <div className="w-[180px]">
                <SearchableDropdown
                  value={directionFilter}
                  onChange={setDirectionFilter}
                  options={[
                    { value: "", label: "ທຸລະກຳທັງໝົດ" },
                    { value: "in", label: "IN (+)" },
                    { value: "out", label: "OUT (−)" },
                  ]}
                  placeholder="ທຸລະກຳທັງໝົດ"
                />
              </div>
              <DateRangeFilter
                value={dateRange}
                onChange={setDateRange}
                lo={true}
                size="md"
                idleLabel={{ lo: "ວັນທີ", en: "Date" }}
              />
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-summary-ignore="true">
                <thead className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <tr>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] w-[56px]">
                      ລຳດັບ
                    </th>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151]">
                      ລະຫັດທຸລະກຳ
                    </th>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151]">
                      ຊະນິດແຮ່
                    </th>
                    <th className="py-2.5 px-3 text-right text-xs font-semibold text-[#374151] w-[110px]">
                      ເຂົ້າ (IN)
                    </th>
                    <th className="py-2.5 px-3 text-right text-xs font-semibold text-[#374151] w-[110px]">
                      ອອກ (OUT)
                    </th>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] w-[160px]">
                      ເອກະສານອ້າງອີງ
                    </th>
                    <th className="py-2.5 px-3 text-center text-xs font-semibold text-[#374151] w-[110px]">
                      ສະຖານະ
                    </th>
                    <th className="py-2.5 px-3 text-left text-xs font-semibold text-[#374151] w-[140px]">
                      ອັບເດດລ່າສຸດ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-sm text-[#94a3b8]"
                      >
                        ບໍ່ພົບຜົນການຄົ້ນຫາ
                      </td>
                    </tr>
                  ) : (
                    historyPageRows.map((tx, idx) => {
                      const seq = historyIsShowAll
                        ? idx + 1
                        : (historySafePage - 1) * historyPageSize + idx + 1;
                      const isIn = tx.qtyIn > 0;
                      const isOut = tx.qtyOut > 0;
                      const prefix = isIn ? "IN" : isOut ? "OUT" : "TX";
                      const prefixColor = isIn
                        ? "#16a34a"
                        : isOut
                          ? "#dc2626"
                          : "#64748b";
                      const short = tx.transactionId
                        .replace(/-/g, "")
                        .slice(0, 6)
                        .toUpperCase();
                      return (
                        <tr
                          key={tx.transactionId}
                          className="border-b border-[#f1f5f9]"
                        >
                          <td className="py-2.5 px-3 text-xs text-[#64748b] font-mono">
                            {seq}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className="font-mono text-xs tracking-tight"
                              title={tx.transactionId}
                            >
                              <span
                                className="font-semibold"
                                style={{ color: prefixColor }}
                              >
                                {prefix}-
                              </span>
                              <span className="text-[#475569]">{short}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#eef2ff] text-[#4338ca] text-sm font-medium">
                              {tx.mineralType}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs">
                            {tx.qtyIn > 0 ? (
                              <span className="text-[#16a34a] font-semibold">
                                +{fmtTon(tx.qtyIn)}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs">
                            {tx.qtyOut > 0 ? (
                              <span className="text-[#dc2626] font-semibold">
                                −{fmtTon(tx.qtyOut)}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            {tx.referenceDocId ? (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#eef2ff] text-[#4f46e5] font-mono text-[11px]">
                                {tx.referenceDocId}
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <LedgerStatusBadge status={tx.status} />
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#64748b]">
                            {new Date(
                              tx.occurredAt || tx.createdAt,
                            ).toLocaleDateString("en-GB")}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            {historyTotal > 0 && (
              <div className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowPageSizeMenu((v) => !v)}
                      className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                    >
                      <span>
                        {historyIsShowAll
                          ? "ທັງໝົດ"
                          : `${formatNumber(historyPageSize)} ລາຍການ`}
                      </span>
                      <ChevronDownIcon className="size-3.5 text-[#94a3b8]" />
                    </button>
                    {showPageSizeMenu && (
                      <div className="absolute bottom-full mb-1 left-0 z-20 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg py-1 min-w-[112px]">
                        {[10, 30, 50, 0].map((opt) => (
                          <button
                            key={opt}
                            onClick={() => {
                              setHistoryPageSize(opt);
                              setHistoryPage(1);
                              setShowPageSizeMenu(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#f1f5f9] ${
                              historyPageSize === opt
                                ? "text-[#4f46e5] font-semibold"
                                : "text-[#475569]"
                            }`}
                          >
                            {opt === 0 ? "ທັງໝົດ" : `${formatNumber(opt)} ລາຍການ`}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-sm text-[#64748b]">
                    ສະແດງ{" "}
                    {historyIsShowAll
                      ? 1
                      : (historySafePage - 1) * historyPageSize + 1}{" "}
                    -{" "}
                    {historyIsShowAll
                      ? historyTotal
                      : Math.min(
                          historySafePage * historyPageSize,
                          historyTotal,
                        )}{" "}
                    ຈາກ {formatNumber(historyTotal)}
                  </span>
                </div>
                {!historyIsShowAll && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryPage((p) => Math.max(1, p - 1))
                      }
                      disabled={historySafePage === 1}
                      className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                      <ChevronLeftIcon className="size-4" />
                    </button>
                    {historyPageNumbers.map((n, i) =>
                      n === "..." ? (
                        <span
                          key={`e-${i}`}
                          className="size-8 flex items-center justify-center text-xs text-[#94a3b8]"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={`p-${n}`}
                          onClick={() => setHistoryPage(n as number)}
                          className={`size-8 rounded-lg text-xs font-semibold transition-colors ${
                            n === historySafePage
                              ? "bg-[#4f46e5] text-white"
                              : "border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40"
                          }`}
                        >
                          {n}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryPage((p) =>
                          Math.min(historyTotalPages, p + 1),
                        )
                      }
                      disabled={historySafePage === historyTotalPages}
                      className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                      <ChevronRightIcon className="size-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ── Helper sub-components for MineralLedgerTabPanel ──
   Slimmed-down clones of the same helpers used by
   /mineral-ledger/company (CompanyLedgerDetailPage). Kept inline
   instead of exported to avoid pulling Lang + i18n into this file. */

function LedgerDashboardCard({
  label,
  value,
  color,
  Icon,
  rule,
  fmt,
}: {
  label: string;
  value: number;
  color: string;
  Icon: (props: { className?: string; style?: any }) => any;
  rule: string;
  fmt: (n: number) => string;
}) {
  return (
    <div
      className="rounded-xl border p-4 select-none"
      style={{
        backgroundColor: color + "14",
        borderColor: color + "40",
      }}
      title={rule}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <p className="text-[12px] font-medium text-[#475569] leading-tight">
          {label}
        </p>
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: color + "26" }}
        >
          <Icon className="size-4" style={{ color }} />
        </div>
      </div>
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span
          className="text-2xl font-extrabold leading-none tabular-nums"
          style={{ color }}
        >
          {fmt(value)}
        </span>
        <span className="text-[11px] text-[#64748b] leading-none">ໂຕນ</span>
      </div>
    </div>
  );
}

function LedgerPortfolioCard({
  mineral,
  totalIn,
  totalOut,
  net,
  fmt,
}: {
  mineral: string;
  totalIn: number;
  totalOut: number;
  net: number;
  fmt: (n: number) => string;
}) {
  const pct =
    totalIn > 0 ? Math.max(0, Math.min(100, (net / totalIn) * 100)) : 0;
  const pctColor = pct > 60 ? "#16a34a" : pct > 30 ? "#d97706" : "#dc2626";
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 flex flex-col gap-3 hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-9 rounded-lg bg-[#eef2ff] flex items-center justify-center shrink-0">
            <PackageIcon className="size-4 text-[#4f46e5]" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-[#1e293b] dark:text-white truncate">
              {mineral}
            </p>
            <p className="text-[11px] text-[#94a3b8]">ມີໃນສະຕັອກ</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p
            className="text-lg font-bold leading-none"
            style={{ color: net >= 0 ? "#16a34a" : "#dc2626" }}
          >
            {net >= 0 ? "+" : ""}
            {fmt(net)}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">ໂຕນ</p>
        </div>
      </div>
      <div>
        <div className="h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, backgroundColor: pctColor }}
          />
        </div>
        <div className="flex items-center justify-between mt-1.5 text-[10px] text-[#64748b]">
          <span className="inline-flex items-center gap-1">
            <ArrowUpIcon className="size-2.5 text-[#16a34a]" />
            IN {fmt(totalIn)}
          </span>
          <span className="font-semibold" style={{ color: pctColor }}>
            {pct.toFixed(0)}% Available
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDownIcon className="size-2.5 text-[#dc2626]" />
            OUT {fmt(totalOut)}
          </span>
        </div>
      </div>
    </div>
  );
}

function LedgerStatusBadge({ status }: { status: LedgerStatus2 }) {
  const cfg: Record<LedgerStatus2, { bg: string; fg: string; label: string }> =
    {
      verified: { bg: "#dcfce7", fg: "#15803d", label: "ກວດສອບແລ້ວ" },
      under_audit: { bg: "#fef3c7", fg: "#a16207", label: "ກຳລັງກວດສອບ" },
      flagged: { bg: "#fee2e2", fg: "#b91c1c", label: "Flagged" },
      void: { bg: "#e2e8f0", fg: "#475569", label: "Void" },
    };
  const c = cfg[status] || cfg.verified;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      {c.label}
    </span>
  );
}
