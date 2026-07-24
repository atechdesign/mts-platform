import { useState, useMemo, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { isCompanyView } from "@admin/lib/activeRole";
import { RowActionsMenu, getIsAdmin } from "@admin/components/RowActionsMenu";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { useToast } from "@admin/hooks/use-toast";
import { AnchoredDropdown } from "@admin/components/AnchoredDropdown";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { useBulkSelection } from "@admin/lib/useBulkSelection";
import {
  BulkActionBar,
  BulkCheckbox,
} from "@admin/components/BulkActionBar";
import {
  SearchIcon,
  WifiIcon,
  WifiOffIcon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  ShieldXIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardListIcon,
  AlertCircleIcon,
  DownloadIcon,
  PlusIcon,
  RefreshCwIcon,
  ZapIcon,
  SettingsIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ActivityIcon,
  CalendarIcon,
  UserIcon,
  WrenchIcon,
  GaugeIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  XIcon,
  Trash2Icon,
  EyeIcon,
  BuildingIcon,
  FilterIcon,
} from "lucide-react";

export type MachineType =
  | "Excavator"
  | "Dump Truck"
  | "Crusher"
  | "Drill Rig"
  | "Bulldozer"
  | "Grader";
export type GpsStatus = "Online" | "Offline";
export type CertStatus = "Valid" | "Expiring Soon" | "Expired";

export interface HeavyMachine {
  machine_id: string;
  serial_number: string;
  type: MachineType;
  brand: string;
  model: string;
  owner_company: string;
  site: string;
  siteEn: string;
  cert_file_url: string;
  cert_expiry_date: string;
  gps_status: GpsStatus;
  last_coordinates: string;
  last_seen: string;
  engine_hours: number;
  engine_hours_today: number;
  fuel_level: number;
  status: "Active" | "Idle" | "Maintenance" | "Breakdown";
  assigned_operator: string;
  lat: number;
  lng: number;
  out_of_boundary?: boolean;
  currentContract?: MachineryContractView | null;
}

export const MACHINE_TYPES: Record<
  MachineType,
  { lo: string; icon: string; color: string; bg: string }
> = {
  Excavator: { lo: "ລົດຈົກ", icon: "🏗️", color: "#4f46e5", bg: "#eef2ff" },
  "Dump Truck": { lo: "ລົດດັກ", icon: "🚚", color: "#0891b2", bg: "#e0f2fe" },
  Crusher: { lo: "ເຄື່ອງບົດ", icon: "⚙️", color: "#7c3aed", bg: "#f5f3ff" },
  "Drill Rig": {
    lo: "ເຄື່ອງເຈາະ",
    icon: "🔩",
    color: "#d97706",
    bg: "#fef9c3",
  },
  Bulldozer: { lo: "ລົດດູນ", icon: "🚜", color: "#059669", bg: "#dcfce7" },
  Grader: { lo: "ລົດດຽນ", icon: "🛤️", color: "#dc2626", bg: "#fee2e2" },
};

export function certStatus(expiry: string): CertStatus {
  const today = new Date();
  const exp = new Date(expiry);
  const diff = (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
  if (diff < 0) return "Expired";
  if (diff <= 30) return "Expiring Soon";
  return "Valid";
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSystemConfig, saveSystemConfig } from "@admin/lib/systemConfig";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@admin/components/ui/dialog";
import { CompanyPicker } from "@admin/components/CompanyPicker";
import { normalizeSearchText } from "@admin/lib/searchText";
import {
  formatMachineryContractPeriod,
  getMachineryContractBadgeClass,
  getMachineryContractSearchText,
  getMachineryContractStatusLabel,
  parseCompanyMachineryId,
  resolveMachineryContractStatus,
  type MachineryContractView,
} from "@admin/lib/machineryContracts";
import { formatNumber } from "@admin/lib/utils";


type Lang = "lo" | "en";

const CERT_CONFIG_EX: Record<
  CertStatus,
  { lo: string; cls: string; icon: typeof ShieldCheckIcon }
> = {
  Valid: {
    lo: "ໃຊ້ໄດ້",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: ShieldCheckIcon,
  },
  "Expiring Soon": {
    lo: "ໃກ້ໝົດອາຍຸ",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    icon: ShieldAlertIcon,
  },
  Expired: {
    lo: "ໝົດອາຍຸ",
    cls: "bg-red-50 text-red-700 border-red-200",
    icon: ShieldXIcon,
  },
};

const STATUS_CONFIG: Record<string, { lo: string; cls: string }> = {
  Active: { lo: "ກຳລັງເຮັດວຽກ", cls: "bg-emerald-50 text-emerald-700" },
  Idle: { lo: "ວ່າງ", cls: "bg-slate-50 text-slate-600" },
  Maintenance: { lo: "ສ້ອມແປງ", cls: "bg-amber-50 text-amber-700" },
  Breakdown: { lo: "ເສຍ", cls: "bg-red-50 text-red-700" },
};

/* ── Registry chips ──
 * Mirrors the field set on CreateHeavyMachineryForm:
 *   - CATEGORY_CONFIG: truck vs heavy-equipment chip
 *   - OP_STATUS_CONFIG: active / rented / maintenance / sold / lost
 * Both read from (machine.extra.category | extra.opStatus), falling
 * back to inferred values for legacy rows that have no extra payload. */
// Asset category drives the [ທັງໝົດ / ກົນຈັກໜັກ / ລົດບັນທຸກ / ອຸປະກອນ]
// tab strip + the conditional field set on CreateHeavyMachineryForm.
//   - equipment = ກົນຈັກໜັກ (Heavy Machinery: excavators, dozers, graders)
//   - truck     = ລົດບັນທຸກ (Trucks: tractor heads, trailers, tippers)
//   - tool      = ອຸປະກອນ (Support Equipment: weighing scales, lab tools,
//                  calibration instruments — fields: serial, calibration
//                  due date, last inspection date)
// `equipment` is kept as the legacy/default value so existing rows don't
// need re-categorization.
type AssetCategory = "equipment" | "truck" | "tool";
const CATEGORY_CONFIG: Record<
  AssetCategory,
  { lo: string; en: string; cls: string; icon: string }
> = {
  equipment: {
    lo: "ກົນຈັກໜັກ",
    en: "Machinery",
    cls: "bg-violet-50 text-violet-700 border-violet-200",
    icon: "🚜",
  },
  truck: {
    lo: "ລົດບັນທຸກ",
    en: "Truck",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
    icon: "🚛",
  },
  tool: {
    lo: "ອຸປະກອນ",
    en: "Equipment",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    icon: "🧰",
  },
};

type OpStatus = "active" | "rented" | "maintenance" | "sold" | "lost";
const OP_STATUS_CONFIG: Record<
  OpStatus,
  { lo: string; en: string; cls: string }
> = {
  active: {
    lo: "ກຳລັງນຳໃຊ້",
    en: "Active",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  rented: {
    lo: "ໃຫ້ເຊົ່າ",
    en: "Rented",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  maintenance: {
    lo: "ສ້ອມແປງ",
    en: "Maintenance",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  sold: {
    lo: "ຂາຍແລ້ວ",
    en: "Sold",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  },
  lost: {
    lo: "ເສຍ / ສູນຫາຍ",
    en: "Lost",
    cls: "bg-red-50 text-red-700 border-red-200",
  },
};

// Resolve a machine row's category. CreateHeavyMachineryForm writes
// `extra.category`; legacy rows infer from MachineType (Dump Truck is
// the existing enum slot we used for trucks).
function resolveCategory(m: HeavyMachine): AssetCategory {
  const extra = (m as any).extra;
  // assetType is the canonical column (DB) — extra.category is the legacy
  // form field. Either source can specify any of the 3 categories.
  const raw = (m as any).assetType || extra?.assetType || extra?.category;
  if (raw === "truck" || raw === "equipment" || raw === "tool") return raw;
  return m.type === "Dump Truck" ? "truck" : "equipment";
}

// Resolve op status from the form payload, falling back to the
// legacy operational `status` field (Active → active, others → idle/maintenance).
function resolveOpStatus(m: HeavyMachine): OpStatus {
  const extra = (m as any).extra;
  if (extra?.opStatus && extra.opStatus in OP_STATUS_CONFIG)
    return extra.opStatus as OpStatus;
  if (m.status === "Active") return "active";
  if (m.status === "Maintenance") return "maintenance";
  return "active";
}

// Find the soonest-expiring compliance document so the table can
// flag near-expiry docs without showing every row.
function nearestDocExpiry(
  m: HeavyMachine,
): { date: string; type: string; status: CertStatus } | null {
  const extra = (m as any).extra;
  const docs = Array.isArray(extra?.compliance) ? extra.compliance : [];
  if (docs.length === 0 && m.cert_expiry_date) {
    return {
      date: m.cert_expiry_date,
      type: "registration",
      status: certStatus(m.cert_expiry_date),
    };
  }
  let best: { date: string; type: string; status: CertStatus } | null = null;
  for (const d of docs) {
    if (!d?.valid_to) continue;
    const status = certStatus(d.valid_to);
    if (!best) {
      best = { date: d.valid_to, type: d.doc_type, status };
      continue;
    }
    if (new Date(d.valid_to).getTime() < new Date(best.date).getTime())
      best = { date: d.valid_to, type: d.doc_type, status };
  }
  return best;
}

function docCount(m: HeavyMachine): number {
  const extra = (m as any).extra;
  return Array.isArray(extra?.compliance) ? extra.compliance.length : 0;
}

function getCurrentMachineryContract(
  m: HeavyMachine,
): MachineryContractView | null {
  return m.currentContract ?? (m as any).extra?.currentContract ?? null;
}

const MACHINERY_CSV_HEADERS = [
  "machine_id",
  "serial_number",
  "type",
  "brand",
  "model",
  "owner_company",
  "site",
  "gps_status",
  "cert_expiry_date",
  "engine_hours",
  "fuel_level",
  "status",
  "assigned_operator",
  "contract_number",
  "contract_start_date",
  "contract_end_date",
  "contract_status",
];

function getMachineryCsvValue(m: HeavyMachine, header: string): string {
  const contract = getCurrentMachineryContract(m);
  if (header === "contract_number") return contract?.contractNumber ?? "";
  if (header === "contract_start_date") return contract?.startDate ?? "";
  if (header === "contract_end_date") return contract?.endDate ?? "";
  if (header === "contract_status") {
    return resolveMachineryContractStatus(contract);
  }
  return String((m as any)[header] ?? "");
}

function resolveTypeDetail(m: HeavyMachine, lang: Lang): string {
  const extra = (m as any).extra;
  if (extra?.equipmentType) return String(extra.equipmentType);
  if (extra?.truckType) return String(extra.truckType);
  return lang === "lo" ? MACHINE_TYPES[m.type]?.lo || m.type : m.type;
}

const AI_ALERTS = [
  {
    id: "HM-003",
    severity: "warning",
    lo: "ກົນຈັກໜັກ HM-003 ເຮັດວຽກ 20 ຊົ່ວໂມງ/ມື້ ແຕ່ຂຸດແຮ່ຕ່ຳກວ່າ 60% ຂອງ Target — ຄວນກວດສອບ",
    en: "HM-003 runs 20h/day but ore output below 60% target — investigate",
  },
  {
    id: "HM-006",
    severity: "critical",
    lo: "ກົນຈັກໜັກ HM-006 Offline 2 ວັນ ຢູ່ນອກ Boundary ທີ່ GIS ກຳນົດ — ສ່ຽງສູງ",
    en: "HM-006 offline 2 days outside GIS boundary — high risk",
  },
  {
    id: "HM-004",
    severity: "warning",
    lo: "HM-004 ຫຍຸດທຳງານ >3 ຊົ່ວໂມງ ໂດຍບໍ່ແຈ້ງ — ຕ້ອງກວດກາ",
    en: "HM-004 idle >3 hours without notification — check required",
  },
  {
    id: "HM-008",
    severity: "info",
    lo: "HM-008 ເຂົ້າສ້ອມແປງ — ປ່ຽນ Engine Oil ຕາມ Schedule ໄດ້",
    en: "HM-008 in maintenance — scheduled engine oil change",
  },
];

const WORKFLOW_STEPS = [
  {
    lo: "ກວດສະພາບ Visual",
    en: "Visual Inspection",
    done: true,
    date: "2026-01-15",
  },
  { lo: "ທົດສອບ Engine", en: "Engine Test", done: true, date: "2026-01-16" },
  {
    lo: "ກວດ Hydraulics",
    en: "Hydraulic Check",
    done: true,
    date: "2026-01-17",
  },
  { lo: "ທົດສອບ GPS", en: "GPS Calibration", done: false, date: "2026-03-20" },
  {
    lo: "ອອກໃບຢັ້ງຢືນ",
    en: "Issue Certificate",
    done: false,
    date: "2026-03-22",
  },
];

const DEFAULT_TASKS = [
  {
    id: "T001",
    machine_id: "HM-003",
    lo: "ລົງກວດ Engine Hours vs ຜົນຜະລິດ",
    en: "Audit engine hours vs production output",
    assignee: "ທ. ສົມພອນ",
    due: "2026-03-21",
    done: false,
  },
  {
    id: "T002",
    machine_id: "HM-006",
    lo: "ຕິດຕາມພິກັດ GPS — ຢູ່ນອກ Boundary",
    en: "Trace GPS coordinates — outside boundary",
    assignee: "ທ. ວິໄລ",
    due: "2026-03-19",
    done: false,
  },
  {
    id: "T003",
    machine_id: "HM-008",
    lo: "ກວດ ຫຼັງ Maintenance — Engine Test",
    en: "Post-maintenance check — engine test",
    assignee: "ທ. ຄຳດີ",
    due: "2026-03-22",
    done: true,
  },
  {
    id: "T004",
    machine_id: "HM-004",
    lo: "ກວດສາເຫດ Idle — ລໍຖ້າ Fuel?",
    en: "Check idle cause — awaiting fuel?",
    assignee: "ທ. ບຸນຄຳ",
    due: "2026-03-20",
    done: false,
  },
];

const DEFAULT_ISSUES = [
  {
    id: "I001",
    machine_id: "HM-006",
    severity: "critical",
    lo: "Hydraulic Hose ແຕກ — ຢຸດ​ດຳ​ເນີ​ນ​ງານ",
    en: "Hydraulic hose burst — operations halted",
    date: "2026-03-17",
    resolved: false,
  },
  {
    id: "I002",
    machine_id: "HM-003",
    severity: "warning",
    lo: "ຕ່ຳກວ່າ Production Target 40% ຕໍ່ 3 ມື້",
    en: "40% below production target for 3 days",
    date: "2026-03-15",
    resolved: false,
  },
  {
    id: "I003",
    machine_id: "HM-004",
    severity: "warning",
    lo: "GPS Signal ຫາຍ ຊ່ວງ 08:00-11:00",
    en: "GPS signal lost 08:00-11:00",
    date: "2026-03-16",
    resolved: true,
  },
  {
    id: "I004",
    machine_id: "HM-001",
    severity: "info",
    lo: "ເສຍ Fuel ຫຼາຍ — ຄວນກວດ Filter",
    en: "High fuel consumption — check fuel filter",
    date: "2026-03-14",
    resolved: true,
  },
];

interface HeavyMachineryConfig {
  machines: HeavyMachine[];
  aiAlerts: typeof AI_ALERTS;
  workflowSteps: typeof WORKFLOW_STEPS;
  tasks: typeof DEFAULT_TASKS;
  issues: typeof DEFAULT_ISSUES;
}

interface CompanyMachineryApiRow {
  id: number;
  companyId?: number | null;
  companyName?: string | null;
  companyProvince?: string | null;
  concessionProjectId?: number | null;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  year?: number | null;
  serialNo?: string | null;
  status?: string | null;
  approvalStatus?: string | null;
  assetType?: AssetCategory | null;
  registrationNo?: string | null;
  capacityTons?: number | null;
  gpsImei?: string | null;
  operatingHours?: number | null;
  calibrationDueDate?: string | null;
  lastInspectionDate?: string | null;
  currentContract?: MachineryContractView | null;
}

async function fetchCompanyMachineryRows(): Promise<CompanyMachineryApiRow[]> {
  const res = await fetch("/api/company-machineries", {
    credentials: "include",
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
}

function inferMachineType(row: CompanyMachineryApiRow): MachineType {
  const source = `${row.name ?? ""} ${row.model ?? ""}`.toLowerCase();
  if (row.assetType === "truck" || source.includes("truck")) return "Dump Truck";
  if (source.includes("crusher")) return "Crusher";
  if (source.includes("drill")) return "Drill Rig";
  if (source.includes("bulldozer")) return "Bulldozer";
  if (source.includes("grader")) return "Grader";
  return "Excavator";
}

function mapCompanyMachineryRow(row: CompanyMachineryApiRow): HeavyMachine {
  const machineId = `CM-${row.id}`;
  const approvalStatus = String(row.approvalStatus ?? "approved");
  const operationalStatus: HeavyMachine["status"] =
    approvalStatus === "rejected"
      ? "Breakdown"
      : approvalStatus === "pending_review"
        ? "Idle"
        : "Active";
  const certDate = String(
    row.calibrationDueDate ?? row.lastInspectionDate ?? "",
  ).slice(0, 10);
  return {
    machine_id: machineId,
    serial_number: row.serialNo || row.registrationNo || machineId,
    type: inferMachineType(row),
    brand: row.brand || row.name || "—",
    model: row.model || "—",
    owner_company:
      row.companyName ||
      (row.companyId != null ? `Company #${row.companyId}` : "—"),
    site:
      row.concessionProjectId != null
        ? `Concession #${row.concessionProjectId}`
        : row.companyProvince || "—",
    siteEn:
      row.concessionProjectId != null
        ? `Concession #${row.concessionProjectId}`
        : row.companyProvince || "—",
    cert_file_url: "",
    cert_expiry_date: certDate,
    gps_status: row.gpsImei ? "Online" : "Offline",
    last_coordinates: "—",
    last_seen: "—",
    engine_hours: Number(row.operatingHours ?? 0) || 0,
    engine_hours_today: 0,
    fuel_level: 0,
    status: operationalStatus,
    assigned_operator: row.status || "—",
    lat: 0,
    lng: 0,
    extra: {
      source: "company_machineries",
      assetType: row.assetType || "equipment",
      category: row.assetType || "equipment",
      approvalStatus,
      companyId: row.companyId ?? null,
      concessionProjectId: row.concessionProjectId ?? null,
      capacityTons: row.capacityTons ?? null,
      currentContract: row.currentContract,
    },
    currentContract: row.currentContract,
  } as HeavyMachine;
}

function useOutsideClick(
  ref: React.RefObject<HTMLElement | null>,
  cb: () => void,
) {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ref, cb]);
}

export function HeavyMachineryPage() {
  const { toast } = useToast();
  const { language } = useLanguage();
  const lang = language as Lang;
  const queryClient = useQueryClient();
  const [, setLoc] = useLocation();
  const { data: pageConfig } = useQuery<HeavyMachineryConfig | null>({
    queryKey: ["/api/system-config", "heavy_machinery_page"],
    queryFn: () =>
      fetchSystemConfig<HeavyMachineryConfig>("heavy_machinery_page"),
    staleTime: 60_000,
  });
  // Company portal scoping — a company account sees ONLY its own machinery.
  // Gov/officer accounts (if any reach this page in the portal shell) keep
  // the full admin view.
  const myCompany = useMyCompany();
  const companyView = isCompanyView();
  const { data: allCompanyMachineryRows = [] } = useQuery({
    queryKey: ["/api/company-machineries", "heavy-machinery-page"],
    queryFn: fetchCompanyMachineryRows,
    staleTime: 30_000,
  });
  const companyMachineryRows = useMemo(() => {
    if (!companyView || myCompany.companyId == null)
      return allCompanyMachineryRows;
    return allCompanyMachineryRows.filter(
      (row) => Number(row.companyId) === Number(myCompany.companyId),
    );
  }, [allCompanyMachineryRows, companyView, myCompany.companyId]);
  const decideMachineryMutation = useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: number;
      decision: "approve" | "reject";
    }) => {
      const res = await fetch(`/api/company-machineries/${id}/decision`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || json?.error || res.statusText);
      }
      return res.json();
    },
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/company-machineries"],
      });
      toast({
        title:
          vars.decision === "approve"
            ? lang === "lo"
              ? "ອະນຸມັດກົນຈັກໜັກແລ້ວ"
              : "Machinery record approved"
            : lang === "lo"
              ? "ປະຕິເສດກົນຈັກໜັກແລ້ວ"
              : "Machinery record rejected",
      });
    },
    onError: (err) =>
      toast({
        title:
          lang === "lo"
            ? "ບັນທຶກຜົນກວດບໍ່ສຳເລັດ"
            : "Review decision failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive" as any,
      }),
  });
  const pendingMachineryRows = companyMachineryRows.filter(
    (row) =>
      String(row.approvalStatus ?? "")
        .toLowerCase()
        .replace(/\s+/g, "_") === "pending_review",
  );

  // Resolver: company name → TIN. Drives the "ບໍລິສັດເຈົ້າຂອງ" cell's
  // second line (small grey "TIN: …" caption beneath the bold name).
  // /api/companies/tin-name-map is cache-free and already returns
  // canonical name + TIN pairs (real registry rows priority over
  // customs snapshots), so we just invert it client-side.
  const { data: companyTinMap = [] } = useQuery<Array<{ tin: string; name: string }>>({
    queryKey: ["/api/companies/tin-name-map"],
    queryFn: async () => {
      const res = await fetch("/api/companies/tin-name-map", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    staleTime: 5 * 60_000,
  });
  const nameToTin = useMemo(() => {
    const m = new Map<string, string>();
    companyTinMap.forEach((r) => {
      if (r?.name && r?.tin) {
        m.set(normalizeSearchText(r.name), r.tin);
      }
    });
    return m;
  }, [companyTinMap]);
  const resolveTin = (name: string): string => {
    if (!name) return "";
    return nameToTin.get(normalizeSearchText(name)) || "";
  };

  // Pull machinery from each concession project's attachment blob
  // (/api/concessions/:id/attachments, field `machinery`). LEGACY READ-ONLY:
  // the old create/edit-project modal that used to write this blob was removed
  // in v3 (machinery management now lives on this page). We still aggregate it
  // so pre-existing project machinery shows up alongside machines added
  // directly here. New machinery should be added on this page, not via the
  // concession form.
  const { data: concessionMachines } = useQuery<HeavyMachine[]>({
    queryKey: ["/api/concessions", "machinery-aggregate"],
    queryFn: async () => {
      try {
        const listRes = await fetch("/api/concession-projects", { credentials: "include" });
        if (!listRes.ok) return [];
        const listJson = await listRes.json();
        const concessions = (Array.isArray(listJson?.data) ? listJson.data : Array.isArray(listJson) ? listJson : []) as Array<{
          id: number | string;
          companyName?: string;
          nameLao?: string;
          name?: string;
          province?: string;
          provinceLao?: string;
        }>;
        const out: HeavyMachine[] = [];
        await Promise.all(
          concessions.map(async (c) => {
            try {
              const r = await fetch(
                `/api/concessions/${c.id}/attachments`,
                { credentials: "include" },
              );
              if (!r.ok) return;
              const data = (await r.json()) as { machinery?: any[] };
              if (!Array.isArray(data?.machinery)) return;
              data.machinery.forEach((m: any, idx: number) => {
                const qty = Math.max(1, parseInt(String(m?.qty ?? 1), 10) || 1);
                for (let i = 0; i < qty; i++) {
                  const suffix = qty > 1 ? `-${i + 1}` : "";
                  out.push({
                    machine_id: `CP-${c.id}-${idx + 1}${suffix}`,
                    serial_number: String(m?.serial || m?.model || "—"),
                    type: (m?.type as MachineType) || "Excavator",
                    brand: String(m?.brand || m?.name || "—"),
                    model: String(m?.model || "—"),
                    owner_company: String(c.companyName || c.nameLao || c.name || "—"),
                    site: String(c.provinceLao || c.province || c.nameLao || "—"),
                    siteEn: String(c.province || c.name || "—"),
                    cert_file_url: "",
                    cert_expiry_date: String(m?.cert_expiry_date || ""),
                    gps_status: "Offline",
                    last_coordinates: "—",
                    last_seen: "—",
                    engine_hours: 0,
                    engine_hours_today: 0,
                    fuel_level: 0,
                    status: "Idle",
                    assigned_operator: String(m?.remark || "—"),
                    lat: 0,
                    lng: 0,
                  });
                }
              });
            } catch (err) {
              console.warn("[HeavyMachinery] failed to load attachments for", c.id, err);
            }
          }),
        );
        return out;
      } catch (err) {
        console.warn("[HeavyMachinery] failed to aggregate concession machinery", err);
        return [];
      }
    },
    staleTime: 30_000,
  });

  const isAdmin = useMemo(() => getIsAdmin(), []);
  const MACHINES_LIST = useMemo<HeavyMachine[]>(() => {
    const fromDb = companyMachineryRows.map(mapCompanyMachineryRow);
    const fromConfig = pageConfig?.machines ?? [];
    const fromProjects = concessionMachines ?? [];
    const seen = new Set<string>();
    const merged: HeavyMachine[] = [];
    for (const m of [...fromDb, ...fromConfig, ...fromProjects]) {
      if (seen.has(m.machine_id)) continue;
      seen.add(m.machine_id);
      merged.push(m);
    }
    return merged;
  }, [companyMachineryRows, pageConfig?.machines, concessionMachines]);
  const AI_ALERTS = pageConfig?.aiAlerts ?? [];
  const WORKFLOW_STEPS = pageConfig?.workflowSteps ?? [];
  const DEFAULT_TASKS = pageConfig?.tasks ?? [];
  const DEFAULT_ISSUES = pageConfig?.issues ?? [];

  // ── Add-machine dialog state ──
  const emptyMachine = {
    machine_id: "",
    serial_number: "",
    type: "Excavator" as MachineType,
    brand: "",
    model: "",
    owner_company: "",
    site: "",
    cert_expiry_date: "",
    assigned_operator: "",
  };
  const [addOpen, setAddOpen] = useState(false);
  const [newMachine, setNewMachine] = useState({ ...emptyMachine });
  const [saving, setSaving] = useState(false);

  const handleAddMachine = async () => {
    if (!newMachine.machine_id.trim() || !newMachine.brand.trim()) {
      toast({
        title:
          lang === "lo"
            ? "ກະລຸນາປ້ອນລະຫັດກົນຈັກໜັກ ແລະ ຍີ່ຫໍ້"
            : "Please enter machine ID and brand",
        variant: "destructive" as any,
      });
      return;
    }
    setSaving(true);
    try {
      const existing = pageConfig ?? {
        machines: [],
        aiAlerts: [],
        workflowSteps: [],
        tasks: [],
        issues: [],
      };
      const machineToAdd: HeavyMachine = {
        machine_id: newMachine.machine_id.trim(),
        serial_number: newMachine.serial_number.trim() || newMachine.machine_id.trim(),
        type: newMachine.type,
        brand: newMachine.brand.trim(),
        model: newMachine.model.trim(),
        owner_company: newMachine.owner_company.trim(),
        site: newMachine.site.trim(),
        siteEn: newMachine.site.trim(),
        cert_file_url: "",
        cert_expiry_date: newMachine.cert_expiry_date,
        gps_status: "Offline",
        last_coordinates: "—",
        last_seen: "—",
        engine_hours: 0,
        engine_hours_today: 0,
        fuel_level: 0,
        status: "Idle",
        assigned_operator: newMachine.assigned_operator.trim() || "—",
        lat: 0,
        lng: 0,
      };
      const next: HeavyMachineryConfig = {
        ...existing,
        machines: [...(existing.machines ?? []), machineToAdd],
      };
      await saveSystemConfig("heavy_machinery_page", next);
      await queryClient.invalidateQueries({
        queryKey: ["/api/system-config", "heavy_machinery_page"],
      });
      setNewMachine({ ...emptyMachine });
      setAddOpen(false);
      toast({
        title:
          lang === "lo"
            ? "ເພີ່ມກົນຈັກໜັກສຳເລັດ"
            : "Machine added successfully",
      });
    } catch (err) {
      console.error("[HeavyMachinery] save failed", err);
      toast({
        title:
          lang === "lo"
            ? "ບັນທຶກບໍ່ສຳເລັດ"
            : "Failed to save machine",
        variant: "destructive" as any,
      });
    } finally {
      setSaving(false);
    }
  };

  const [search, setSearch] = useState("");
  // Filter state — categoryFilter and opStatusFilter replace the old
  // GPS / Cert filters. typeFilter (MachineType enum) is kept so users
  // can drill into a specific equipment subtype.
  const [categoryFilter, setCategoryFilter] = useState<
    AssetCategory | "all"
  >("all");
  const [typeFilter, setTypeFilter] = useState<MachineType | "all">("all");
  const [opStatusFilter, setOpStatusFilter] = useState<OpStatus | "all">(
    "all",
  );
  // Inline filter panel toggle — mirrors CompanyManagementPage.
  // Wraps the existing 3 dropdowns (gps / type / cert) behind a single
  // ຕົວກອງ pill + count badge. No filter is added or removed.
  const [showFilters, setShowFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renewalTarget, setRenewalTarget] = useState<HeavyMachine | null>(null);
  const [renewalForm, setRenewalForm] = useState({
    contractNumber: "",
    contractYear: String(new Date().getFullYear()),
    startDate: `${new Date().getFullYear()}-01-01`,
    endDate: `${new Date().getFullYear()}-12-31`,
    documentUrl: "",
    note: "",
  });
  const [savingRenewal, setSavingRenewal] = useState(false);

  // ── MTS standard table chrome: pagination + bulk select ──────────
  // pageSize === 0 ↔ "ທັງໝົດ" (show all). Matches the pattern used by
  // /master-data?tab=activities + /company-management.
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement | null>(null);
  const bulkSel = useBulkSelection<string>();
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);

  // Toolbar dropdown states
  const [aiOpen, setAiOpen] = useState(false);
  const [wfOpen, setWfOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);

  // Form states
  const [taskText, setTaskText] = useState<Record<string, string>>({});
  const [submittedTask, setSubmittedTask] = useState<Record<string, boolean>>(
    {},
  );
  const [issueText, setIssueText] = useState<Record<string, string>>({});
  const [submittedIssue, setSubmittedIssue] = useState<Record<string, boolean>>(
    {},
  );

  // Refs for outside-click
  const aiRef = useRef<HTMLDivElement>(null);
  const wfRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<HTMLDivElement>(null);
  const issueRef = useRef<HTMLDivElement>(null);
  useOutsideClick(aiRef, () => setAiOpen(false));
  useOutsideClick(wfRef, () => setWfOpen(false));
  useOutsideClick(taskRef, () => setTasksOpen(false));
  useOutsideClick(issueRef, () => setIssueOpen(false));

  const closeAll = () => {
    setAiOpen(false);
    setWfOpen(false);
    setTasksOpen(false);
    setIssueOpen(false);
  };

  const renewalMachineryId = renewalTarget
    ? parseCompanyMachineryId(renewalTarget.machine_id)
    : null;

  const openRenewalDialog = (machine: HeavyMachine) => {
    const current = getCurrentMachineryContract(machine);
    const baseYear = current?.endDate
      ? Number(current.endDate.slice(0, 4)) + 1
      : new Date().getFullYear();
    const year = Number.isFinite(baseYear) ? baseYear : new Date().getFullYear();
    setRenewalForm({
      contractNumber: "",
      contractYear: String(year),
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      documentUrl: "",
      note: "",
    });
    setRenewalTarget(machine);
  };

  const submitRenewal = async () => {
    if (!renewalMachineryId) {
      toast({
        title: lang === "lo" ? "ລາຍການນີ້ຍັງຕໍ່ສັນຍາບໍ່ໄດ້" : "This row cannot be renewed",
        description:
          lang === "lo"
            ? "ການຕໍ່ສັນຍາຮອງຮັບລາຍການທີ່ບັນທຶກໃນຖານຂໍ້ມູນເທົ່ານັ້ນ"
            : "Renewals are available only for DB-backed machinery rows.",
        variant: "destructive" as any,
      });
      return;
    }
    if (!renewalForm.contractNumber.trim()) {
      toast({
        title: lang === "lo" ? "ກະລຸນາໃສ່ເລກທີ່ສັນຍາ" : "Contract number required",
        variant: "destructive" as any,
      });
      return;
    }
    if (!renewalForm.startDate || !renewalForm.endDate || renewalForm.endDate < renewalForm.startDate) {
      toast({
        title: lang === "lo" ? "ໄລຍະສັນຍາບໍ່ຖືກຕ້ອງ" : "Invalid contract period",
        description:
          lang === "lo"
            ? "ວັນສິ້ນສຸດຕ້ອງບໍ່ກ່ອນວັນເລີ່ມ"
            : "End date must not be before start date.",
        variant: "destructive" as any,
      });
      return;
    }
    setSavingRenewal(true);
    try {
      const res = await fetch(`/api/company-machineries/${renewalMachineryId}/contracts`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractNumber: renewalForm.contractNumber.trim(),
          contractYear: Number(renewalForm.contractYear),
          startDate: renewalForm.startDate,
          endDate: renewalForm.endDate,
          documentUrl: renewalForm.documentUrl.trim() || null,
          note: renewalForm.note.trim() || null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || body?.error || `HTTP ${res.status}`);
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/company-machineries"] });
      setRenewalTarget(null);
      toast({
        title: lang === "lo" ? "ຕໍ່ສັນຍາສຳເລັດ" : "Contract renewed",
        variant: "success" as any,
      });
    } catch (err) {
      toast({
        title: lang === "lo" ? "ຕໍ່ສັນຍາບໍ່ສຳເລັດ" : "Renewal failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive" as any,
      });
    } finally {
      setSavingRenewal(false);
    }
  };

  const filtered = useMemo(
    () =>
      MACHINES_LIST.filter((m) => {
        const cat = resolveCategory(m);
        const op = resolveOpStatus(m);
        const contractSearchText = getMachineryContractSearchText(
          getCurrentMachineryContract(m),
        );
        return (
          (categoryFilter === "all" || cat === categoryFilter) &&
          (typeFilter === "all" || m.type === typeFilter) &&
          (opStatusFilter === "all" || op === opStatusFilter) &&
          (!search ||
            normalizeSearchText(m.machine_id).includes(normalizeSearchText(search)) ||
            normalizeSearchText(m.serial_number).includes(normalizeSearchText(search)) ||
            m.owner_company.includes(search) ||
            m.site.includes(search) ||
            normalizeSearchText(m.brand).includes(normalizeSearchText(search)) ||
            m.assigned_operator.includes(search) ||
            normalizeSearchText(contractSearchText).includes(normalizeSearchText(search)))
        );
      }),
    // IMPORTANT: include MACHINES_LIST so the table re-renders when machinery
    // arrives from the concession-project aggregate query (otherwise the user
    // has to flip tabs to force a recompute — see /heavy-machinery sync bug).
    [MACHINES_LIST, search, categoryFilter, typeFilter, opStatusFilter],
  );

  // Pagination derived state.
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / Math.max(1, pageSize)));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, typeFilter, opStatusFilter]);

  const paginated = isShowAll
    ? filtered
    : filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginatedIds = useMemo(
    () => paginated.map((m) => m.machine_id),
    [paginated],
  );
  const allVisibleSelected =
    paginatedIds.length > 0 && bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected =
    paginatedIds.length > 0 && bulkSel.someSelectedAmong(paginatedIds);

  const pageNumbers = useMemo<(number | string)[]>(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      )
        pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(bulkSel.selected);
    // Only DB-sourced rows ("CM-<id>") have a real DELETE endpoint.
    // Concession-derived ("CP-…") + config machines aren't deletable here.
    const dbIds = ids
      .filter((id) => id.startsWith("CM-"))
      .map((id) => Number(id.slice(3)))
      .filter((n) => Number.isFinite(n));
    const skipped = ids.length - dbIds.length;
    setPendingBulkDelete(false);

    if (dbIds.length === 0) {
      bulkSel.clear();
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ລຶບບໍ່ໄດ້" : "Cannot delete",
        description:
          lang === "lo"
            ? "ລາຍການທີ່ເລືອກມາຈາກໂຄງການສຳປະທານ — ລຶບໄດ້ສະເພາະກົນຈັກໜັກທີ່ບໍລິສັດລົງທະບຽນ"
            : "Selected items come from concession projects — only company-registered machines can be deleted here",
      });
      return;
    }

    const results = await Promise.allSettled(
      dbIds.map((id) =>
        fetch(`/api/company-machineries/${id}`, {
          method: "DELETE",
          credentials: "include",
        }).then((res) => {
          if (!res.ok) throw new Error(String(res.status));
        }),
      ),
    );
    const okCount = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.length - okCount;
    bulkSel.clear();
    await queryClient.invalidateQueries({
      queryKey: ["/api/company-machineries"],
    });
    toast({
      variant: failed > 0 ? "destructive" : "success",
      title:
        failed > 0
          ? lang === "lo"
            ? "ລຶບບາງລາຍການບໍ່ສຳເລັດ"
            : "Some deletes failed"
          : lang === "lo"
            ? "ລຶບສຳເລັດ"
            : "Deleted",
      description: [
        `${okCount} ${lang === "lo" ? "ກົນຈັກໜັກ" : "machines"}`,
        failed > 0
          ? `· ${failed} ${lang === "lo" ? "ຜິດພາດ" : "failed"}`
          : "",
        skipped > 0
          ? `· ${skipped} ${lang === "lo" ? "ຂ້າມ" : "skipped"}`
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  };

  const selectedMachine = MACHINES_LIST.find(
    (m) => m.machine_id === selectedId,
  );

  const stats = useMemo(
    () => ({
      total: MACHINES_LIST.length,
      online: MACHINES_LIST.filter((m) => m.gps_status === "Online").length,
      offline: MACHINES_LIST.filter((m) => m.gps_status === "Offline").length,
      active: MACHINES_LIST.filter((m) => m.status === "Active").length,
      breakdown: MACHINES_LIST.filter((m) => m.status === "Breakdown").length,
      certExpired: MACHINES_LIST.filter(
        (m) => certStatus(m.cert_expiry_date) === "Expired",
      ).length,
      certSoon: MACHINES_LIST.filter(
        (m) => certStatus(m.cert_expiry_date) === "Expiring Soon",
      ).length,
      aiAlerts: AI_ALERTS.filter((a) => a.severity === "critical").length,
    }),
    // Recompute whenever the machine list or alert list changes — otherwise
    // the top-of-page stat cards stay frozen at 0 even after concession
    // machinery loads in.
    [MACHINES_LIST, AI_ALERTS],
  );

  const aiBadge = AI_ALERTS.filter((a) => a.severity !== "info").length;
  const taskBadge = DEFAULT_TASKS.filter((t) => !t.done).length;
  const issueBadge = DEFAULT_ISSUES.filter((i) => !i.resolved).length;

  const fuelBar = (pct: number) => {
    const color = pct > 50 ? "#16a34a" : pct > 20 ? "#d97706" : "#dc2626";
    return (
      <div className="flex items-center gap-1.5">
        <div className="h-2 w-16 rounded-full bg-[#f1f5f9] overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{ width: `${pct}%`, background: color }}
          />
        </div>
        <span className="text-[10px] font-mono font-bold" style={{ color }}>
          {pct}%
        </span>
      </div>
    );
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      {/* ── Sticky Header + Toolbar ── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        {/* Breadcrumb — 2 segments only (Home → module). The parent
            group segment was dropped at the user's request; the
            module name is still sourced from moduleConfig.ts. */}
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8] ">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {lang === "lo"
              ? "ການຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ"
              : "Asset & Fleet Management"}
          </span>
        </nav>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          {/* Title */}
          <div className="shrink-0">
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-[#f1f5f9] ">
              {lang === "lo"
                ? "ການຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ"
                : "Asset & Fleet Management"}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
              {lang === "lo"
                ? "ຕິດຕາມຊັບສິນຂອງບໍລິສັດ"
                : "Company asset tracking"}
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* AI Checker Dropdown */}
            <div className="relative" ref={aiRef}>
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setWfOpen(false);
                  setTasksOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BotIcon className="size-4 text-[#7c3aed]" />
                <span>{lang === "lo" ? "AI ກວດສອນ" : "AI Checker"}</span>
                {aiBadge > 0 && (
                  <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                    {aiBadge}
                  </span>
                )}
                <ChevronDownIcon
                  className={`size-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute left-0 top-full mt-2 w-[380px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d3e] flex items-center gap-2">
                    <BotIcon className="size-4 text-[#7c3aed]" />
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      AI Checker
                    </p>
                  </div>
                  <div className="p-3 space-y-2 max-h-[400px] overflow-y-auto">
                    {AI_ALERTS.map((alert, i) => (
                      <div
                        key={i}
                        className={`rounded-xl p-3 border ${alert.severity === "critical" ? "bg-red-50 border-red-200" : alert.severity === "warning" ? "bg-amber-50 border-amber-200" : "bg-blue-50 border-blue-200"}`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          {alert.severity === "critical" ? (
                            <ShieldXIcon className="size-3.5 text-red-600" />
                          ) : alert.severity === "warning" ? (
                            <AlertTriangleIcon className="size-3.5 text-amber-600" />
                          ) : (
                            <ActivityIcon className="size-3.5 text-blue-500" />
                          )}
                          <span className="font-mono text-[10px] font-bold text-[#4f46e5]">
                            {alert.id}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${alert.severity === "critical" ? "bg-red-100 text-red-700" : alert.severity === "warning" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}
                          >
                            {alert.severity}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#475569]  leading-relaxed">
                          {lang === "lo" ? alert.lo : alert.en}
                        </p>
                      </div>
                    ))}
                    <div className="bg-[#f5f3ff] border border-[#ddd6fe] rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <GaugeIcon className="size-3.5 text-[#7c3aed]" />
                        <p className="text-[11px] font-bold text-[#7c3aed] ">
                          💡 Engine Hours Analysis
                        </p>
                      </div>
                      <p className="text-[10px] text-[#6d28d9]  leading-relaxed">
                        {lang === "lo"
                          ? "HM-003 ເຮັດວຽກ 20h/ມື້ ແຕ່ຜົນຜະລິດຕ່ຳ — AI ຄາດວ່າ: ອາດຈະ Idle ລະຫວ່າງ Cycle ຫຼືຂຸດໄດ້ຢູ່ Zone ທີ່ Ore Grade ຕ່ຳ. ຕ້ອງ Audit ບ່ອນຢ່ວ."
                          : "HM-003 runs 20h/day but low output — AI suspects: idle between cycles or mining low-grade ore zone. Manual audit required."}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Workflow Dropdown */}
            <div className="relative" ref={wfRef}>
              <button
                onClick={() => {
                  setWfOpen((v) => !v);
                  setAiOpen(false);
                  setTasksOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${wfOpen ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] text-[#1e293b] dark:text-white"}`}
              >
                <GitBranchIcon className="size-4 text-[#4f46e5]" />
                <span>Workflow</span>
                <ChevronDownIcon
                  className={`size-3.5 transition-transform ${wfOpen ? "rotate-180" : ""}`}
                />
              </button>
              {wfOpen && (
                <div className="absolute left-0 top-full mt-2 w-[320px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d3e] flex items-center gap-2">
                    <GitBranchIcon className="size-4 text-[#4f46e5]" />
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {lang === "lo"
                        ? "ກວດສະພາບເຕັກນິກປະຈຳປີ"
                        : "Annual Technical Inspection"}
                    </p>
                  </div>
                  <div className="p-4">
                    <div className="relative">
                      <div className="absolute left-3.5 top-0 bottom-0 w-px bg-[#e2e8f0] dark:bg-[#2a2d3e]" />
                      <div className="space-y-3 pl-2">
                        {WORKFLOW_STEPS.map((step, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 relative"
                          >
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 z-10 mt-0.5 ${step.done ? "bg-emerald-500" : "bg-[#e2e8f0] dark:bg-[#2a2d3e]"}`}
                            >
                              {step.done ? (
                                <CheckCircle2Icon className="size-3 text-white" />
                              ) : (
                                <div className="w-2 h-2 rounded-full bg-[#94a3b8]" />
                              )}
                            </div>
                            <div className="flex-1 pb-3">
                              <p
                                className={`text-xs font-semibold  ${step.done ? "text-emerald-700" : "text-[#1e293b] dark:text-white"}`}
                              >
                                {lang === "lo" ? step.lo : step.en}
                              </p>
                              <p className="text-[10px] text-[#94a3b8] mt-0.5">
                                {step.date}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    {selectedMachine && (
                      <div className="mt-2 bg-[#f8fafc] dark:bg-[#16192a] rounded-xl p-3">
                        <p className="text-[10px] text-[#94a3b8]  mb-1">
                          {lang === "lo" ? "ສຳລັບ:" : "For:"}{" "}
                          <span className="font-bold text-[#4f46e5]">
                            {selectedMachine.machine_id}
                          </span>
                        </p>
                        <p className="text-xs text-[#475569] dark:text-[#94a3b8] ">
                          {lang === "lo"
                            ? "ຊ.ມ Engine ລວມ:"
                            : "Total Engine Hrs:"}{" "}
                          <span className="font-bold text-[#1e293b] dark:text-white">
                            {selectedMachine.engine_hours.toLocaleString()} h
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tasks Dropdown */}
            <div className="relative" ref={taskRef}>
              <button
                onClick={() => {
                  setTasksOpen((v) => !v);
                  setAiOpen(false);
                  setWfOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${tasksOpen ? "border-[#059669] bg-[#dcfce7] text-[#059669]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#dcfce7] text-[#1e293b] dark:text-white"}`}
              >
                <ClipboardListIcon className="size-4 text-[#059669]" />
                <span>{lang === "lo" ? "ຕິດຕາມ & ວຽກ" : "Track & Tasks"}</span>
                {taskBadge > 0 && (
                  <span className="inline-flex items-center justify-center bg-emerald-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                    {taskBadge}
                  </span>
                )}
                <ChevronDownIcon
                  className={`size-3.5 transition-transform ${tasksOpen ? "rotate-180" : ""}`}
                />
              </button>
              {tasksOpen && (
                <div className="absolute left-0 top-full mt-2 w-[360px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d3e] flex items-center gap-2">
                    <ClipboardListIcon className="size-4 text-[#059669]" />
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {lang === "lo" ? "ມອບໝາຍວຽກ" : "Assigned Tasks"}
                    </p>
                  </div>
                  <div className="p-3 space-y-2 max-h-[360px] overflow-y-auto">
                    {DEFAULT_TASKS.map((task) => (
                      <div
                        key={task.id}
                        className={`rounded-xl p-3 border ${task.done ? "bg-[#f8fafc] border-[#e2e8f0] opacity-60" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2a2d3e]"}`}
                      >
                        <div className="flex items-start gap-2">
                          {task.done ? (
                            <CheckCircle2Icon className="size-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-[#e2e8f0] flex-shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white ">
                              {lang === "lo" ? task.lo : task.en}
                            </p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="font-mono text-[9px] text-[#4f46e5] bg-[#eef2ff] px-1.5 py-0.5 rounded">
                                {task.machine_id}
                              </span>
                              <span className="text-[9px] text-[#94a3b8]">
                                <UserIcon className="size-2.5 inline" />{" "}
                                {task.assignee}
                              </span>
                              <span className="text-[9px] text-[#94a3b8]">
                                <CalendarIcon className="size-2.5 inline" />{" "}
                                {task.due}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="bg-[#f8fafc] dark:bg-[#16192a] rounded-xl p-3 mt-1">
                      <p className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8]  mb-2">
                        {lang === "lo" ? "ມອບໝາຍວຽກໃໝ່:" : "Assign new task:"}
                      </p>
                      <Input
                        value={taskText[selectedId || ""] || ""}
                        onChange={(e) =>
                          setTaskText((p) => ({
                            ...p,
                            [selectedId || ""]: e.target.value,
                          }))
                        }
                        placeholder={
                          lang === "lo"
                            ? "ຄຳອະທິບາຍວຽກ..."
                            : "Task description..."
                        }
                        className="h-8 text-xs rounded-xl border-[#e2e8f0] mb-2 "
                      />
                      <Button
                        size="sm"
                        className="w-full h-7 text-xs rounded-xl bg-[#059669] hover:bg-[#047857] text-white "
                        onClick={() => {
                          if (selectedId) {
                            setSubmittedTask((p) => ({
                              ...p,
                              [selectedId]: true,
                            }));
                            setTaskText((p) => ({ ...p, [selectedId]: "" }));
                          }
                        }}
                      >
                        {submittedTask[selectedId || ""]
                          ? lang === "lo"
                            ? "✓ ສຳເລັດ"
                            : "✓ Submitted"
                          : lang === "lo"
                            ? "ສົ່ງວຽກ"
                            : "Submit Task"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Add Machine — routes to the full /heavy-machinery/create
                form. The inline Dialog below stays in place for now in
                case we want a quick-add path later, but it's no longer
                wired to this toolbar button. */}
            <Button
              size="sm"
              data-testid="btn-add-machine"
              onClick={() => setLoc("/heavy-machinery/create")}
              className="gap-1.5 text-sm rounded-xl h-9 px-4 bg-[#4f46e5] hover:bg-[#4338ca] text-white "
            >
              <PlusIcon className="size-4" />
              {lang === "lo" ? "ເພີ່ມຂໍ້ມູນໃໝ່" : "Add New Record"}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Stats Cards ── */}
      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            {
              label: lang === "lo" ? "ທັງໝົດ" : "Total",
              value: stats.total,
              icon: "🏗️",
              color: "#4f46e5",
              bg: "#eef2ff",
            },
            {
              label: lang === "lo" ? "GPS Online" : "GPS Online",
              value: stats.online,
              icon: <WifiIcon className="size-4 text-emerald-600" />,
              color: "#059669",
              bg: "#dcfce7",
            },
            {
              label: lang === "lo" ? "GPS Offline" : "GPS Offline",
              value: stats.offline,
              icon: <WifiOffIcon className="size-4 text-red-500" />,
              color: "#dc2626",
              bg: "#fee2e2",
            },
            {
              label: lang === "lo" ? "ກຳລັງເຮັດວຽກ" : "Active",
              value: stats.active,
              icon: <ZapIcon className="size-4 text-amber-500" />,
              color: "#d97706",
              bg: "#fef9c3",
            },
            {
              label: lang === "lo" ? "ເສຍ/ສ້ອມ" : "Breakdown",
              value: stats.breakdown,
              icon: <WrenchIcon className="size-4 text-red-500" />,
              color: "#dc2626",
              bg: "#fee2e2",
            },
            {
              label: lang === "lo" ? "ໃບໝົດ" : "Cert Expired",
              value: stats.certExpired,
              icon: <ShieldXIcon className="size-4 text-red-500" />,
              color: "#dc2626",
              bg: "#fee2e2",
            },
            {
              label: lang === "lo" ? "ໃກ້ໝົດ" : "Expiring",
              value: stats.certSoon,
              icon: <ShieldAlertIcon className="size-4 text-amber-500" />,
              color: "#d97706",
              bg: "#fef9c3",
            },
            {
              label: lang === "lo" ? "AI Alert" : "AI Alerts",
              value: stats.aiAlerts,
              icon: <BotIcon className="size-4 text-purple-500" />,
              color: "#7c3aed",
              bg: "#f5f3ff",
            },
          ].map((s, i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] p-3 flex items-center gap-2"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                style={{ backgroundColor: s.bg }}
              >
                {typeof s.icon === "string" ? s.icon : s.icon}
              </div>
              <div className="min-w-0">
                <p
                  className="text-lg font-bold leading-tight"
                  style={{ color: s.color }}
                >
                  {s.value}
                </p>
                <p className="text-[9px] text-[#94a3b8]  truncate">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {pendingMachineryRows.length > 0 && (
          <div className="rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] p-4 dark:bg-[#172554]/40 dark:border-[#1d4ed8]">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {lang === "lo"
                    ? "ກົນຈັກໜັກທີ່ລໍຖ້າກວດສອບ"
                    : "Machinery records pending review"}
                </h2>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {lang === "lo"
                    ? "ລາຍການຈາກ company portal ທີ່ຜູກກັບສຳປະທານແລ້ວ"
                    : "Company portal submissions linked to approved concessions"}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-[#bfdbfe] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563eb]">
                {pendingMachineryRows.length}
              </span>
            </div>
            <div className="mt-3 grid gap-2">
              {pendingMachineryRows.slice(0, 5).map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#dbeafe] bg-white px-3 py-2 dark:bg-[#0f172a]/60 dark:border-[#1e40af]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1e293b] dark:text-white">
                      {row.name || "—"}
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      {row.companyName ||
                        (row.companyId != null ? `Company #${row.companyId}` : "—")}{" "}
                      · {row.brand || "—"} {row.model || ""} ·{" "}
                      {row.serialNo || row.registrationNo || "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      disabled={decideMachineryMutation.isPending}
                      onClick={() =>
                        decideMachineryMutation.mutate({
                          id: Number(row.id),
                          decision: "approve",
                        })
                      }
                    >
                      <CheckCircle2Icon className="h-3.5 w-3.5" />
                      {lang === "lo" ? "ອະນຸມັດ" : "Approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 border-red-200 text-red-700 hover:bg-red-50"
                      disabled={decideMachineryMutation.isPending}
                      onClick={() =>
                        decideMachineryMutation.mutate({
                          id: Number(row.id),
                          decision: "reject",
                        })
                      }
                    >
                      <XIcon className="h-3.5 w-3.5" />
                      {lang === "lo" ? "ປະຕິເສດ" : "Reject"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Asset-type tab strip ──
            Drives `categoryFilter` directly so it pairs with the legacy
            Filters panel (search + type + opStatus stay inside the
            collapsible filter button below). Per-tab count surfaces
            on the right of each pill. */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden mb-3 px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: "all", lo: "ທັງໝົດ", en: "All", icon: "📋" },
                {
                  key: "equipment",
                  lo: CATEGORY_CONFIG.equipment.lo,
                  en: CATEGORY_CONFIG.equipment.en,
                  icon: CATEGORY_CONFIG.equipment.icon,
                },
                {
                  key: "truck",
                  lo: CATEGORY_CONFIG.truck.lo,
                  en: CATEGORY_CONFIG.truck.en,
                  icon: CATEGORY_CONFIG.truck.icon,
                },
                {
                  key: "tool",
                  lo: CATEGORY_CONFIG.tool.lo,
                  en: CATEGORY_CONFIG.tool.en,
                  icon: CATEGORY_CONFIG.tool.icon,
                },
              ] as const
            ).map((t) => {
              const active = categoryFilter === t.key;
              const count =
                t.key === "all"
                  ? MACHINES_LIST.length
                  : MACHINES_LIST.filter(
                    (m) => resolveCategory(m) === t.key,
                  ).length;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setCategoryFilter(t.key as AssetCategory | "all")
                  }
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold transition-colors ${active
                      ? "bg-[#4f46e5] text-white shadow-sm"
                      : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                    }`}
                  data-testid={`tab-category-${t.key}`}
                >
                  <span className="text-sm leading-none">{t.icon}</span>
                  <span>{lang === "lo" ? t.lo : t.en}</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-[18px] rounded-full px-1.5 text-[10px] font-bold ${active
                        ? "bg-white/20 text-white"
                        : "bg-white text-[#64748b]"
                      }`}
                  >
                    {formatNumber(count)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Filters Row + Table (MTS standard) ──
            Toolbar + table + pagination all live inside ONE rounded
            card now — same chrome as /company-management. The toolbar
            swaps to a BulkActionBar when rows are selected. */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden mb-3">
          <div className="px-3 sm:px-6 py-4">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ກົນຈັກໜັກ"
                itemLabelEn="machines"
                onCancel={() => bulkSel.clear()}
	                onDownload={() => {
	                  const ids = Array.from(bulkSel.selected);
	                  const rows = MACHINES_LIST.filter((m) =>
	                    ids.includes(m.machine_id),
	                  ).map((m) =>
	                    MACHINERY_CSV_HEADERS.map((h) =>
	                      `"${getMachineryCsvValue(m, h).replace(/"/g, '""')}"`,
	                    ).join(","),
	                  );
	                  const csv = [MACHINERY_CSV_HEADERS.join(","), ...rows].join("\n");
                  const blob = new Blob(["﻿" + csv], {
                    type: "text/csv;charset=utf-8;",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `machinery-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                onDelete={() => setPendingBulkDelete(true)}
              />
            ) : (
              <div className="flex flex-col">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        lang === "lo"
                          ? "ຄົ້ນຫາ ID, ກົນຈັກໜັກ, ສາຍ..."
                          : "Search ID, machine, site..."
                      }
                      className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                    />
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
                  </div>

                  {/* ── Single Filter button ──
                Wraps the existing 3 dropdowns (gps / type / cert)
                behind a collapsible panel, matching the company-
                management pattern. Count badge surfaces when any
                of them is active. */}
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className={`inline-flex items-center gap-1 h-10 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${(categoryFilter !== "all" ||
                        typeFilter !== "all" ||
                        opStatusFilter !== "all") ||
                        showFilters
                        ? "border-[#c7d2fe] bg-[#eef2ff] text-[#4f46e5]"
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                      }`}
                    data-testid="btn-filters"
                    title={lang === "lo" ? "ຕົວກອງ" : "Filters"}
                  >
                    <FilterIcon className="size-3.5 shrink-0" />
                    <span className="text-xs hidden sm:inline whitespace-nowrap">
                      {lang === "lo" ? "ຕົວກອງ" : "Filters"}
                    </span>
                    {(() => {
                      const count =
                        (categoryFilter !== "all" ? 1 : 0) +
                        (typeFilter !== "all" ? 1 : 0) +
                        (opStatusFilter !== "all" ? 1 : 0);
                      return count > 0 ? (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                          {formatNumber(count)}
                        </span>
                      ) : null;
                    })()}
                    <ChevronDownIcon
                      className={`size-3 transition-transform duration-200 ${showFilters ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  <span className="text-[11px] text-[#94a3b8] ml-1">
                    ·{" "}
                    {lang === "lo"
                      ? `${filtered.length} ກົນຈັກໜັກ`
                      : `${filtered.length} machines`}
                  </span>

	                  <button
	                    onClick={() => {
	                      const csv = [
	                        MACHINERY_CSV_HEADERS.join(","),
	                        ...filtered.map((m) =>
	                          MACHINERY_CSV_HEADERS
	                            .map(
	                              (h) =>
	                                `"${getMachineryCsvValue(m, h).replace(/"/g, '""')}"`,
	                            )
	                            .join(","),
	                        ),
                      ].join("\n");
                      const blob = new Blob(["﻿" + csv], {
                        type: "text/csv;charset=utf-8;",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `machinery-${new Date().toISOString().slice(0, 10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="ml-auto flex items-center gap-1.5 h-10 px-3 rounded-lg border border-[#e2e8f0] text-[#475569] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                    data-testid="button-download-csv"
                  >
                    <DownloadIcon className="size-4" />
                    <span className="hidden sm:inline">
                      {lang === "lo" ? "ດາວໂຫຼດ CSV" : "Download CSV"}
                    </span>
                  </button>
                </div>

                {/* ── Inline filter panel ──
              grid-rows 0fr↔1fr animation. Holds the same 3 dropdowns
              that used to live inline (gps / type / cert) plus the
              Clear-all link. */}
                <div
                  className={`grid transition-all duration-300 ease-out ${showFilters
                      ? "grid-rows-[1fr] opacity-100 mt-3"
                      : "grid-rows-[0fr] opacity-0 mt-0"
                    }`}
                  aria-hidden={!showFilters}
                >
                  <div className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      {/* Category — truck vs heavy equipment (new). */}
                      <div className="min-w-[180px]">
                        <SearchableDropdown
                          value={categoryFilter}
                          onChange={(v) =>
                            setCategoryFilter(v as AssetCategory | "all")
                          }
                          searchable={false}
                          options={[
                            {
                              value: "all",
                              label:
                                lang === "lo" ? "ທຸກປະເພດຊັບສິນ" : "All Categories",
                            },
                            ...(Object.keys(CATEGORY_CONFIG) as AssetCategory[]).map(
                              (k) => ({
                                value: k,
                                label: `${CATEGORY_CONFIG[k].icon} ${lang === "lo"
                                    ? CATEGORY_CONFIG[k].lo
                                    : CATEGORY_CONFIG[k].en
                                  }`,
                              }),
                            ),
                          ]}
                        />
                      </div>
                      {/* Type — drill into a specific MachineType subtype. */}
                      <div className="min-w-[180px]">
                        <SearchableDropdown
                          value={typeFilter}
                          onChange={(v) => setTypeFilter(v as MachineType | "all")}
                          options={[
                            {
                              value: "all",
                              label: lang === "lo" ? "ທຸກປະເພດ" : "All Types",
                            },
                            ...Object.entries(MACHINE_TYPES).map(([k, v]) => ({
                              value: k,
                              label:
                                lang === "lo"
                                  ? `${v.icon} ${v.lo}`
                                  : `${v.icon} ${k}`,
                            })),
                          ]}
                        />
                      </div>
                      {/* Op Status — registry lifecycle status (active /
                    rented / maintenance / sold / lost). */}
                      <div className="min-w-[200px]">
                        <SearchableDropdown
                          value={opStatusFilter}
                          onChange={(v) => setOpStatusFilter(v as OpStatus | "all")}
                          searchable={false}
                          options={[
                            {
                              value: "all",
                              label: lang === "lo" ? "ທຸກສະຖານະ" : "All Statuses",
                            },
                            ...(Object.keys(OP_STATUS_CONFIG) as OpStatus[]).map(
                              (k) => ({
                                value: k,
                                label:
                                  lang === "lo"
                                    ? OP_STATUS_CONFIG[k].lo
                                    : OP_STATUS_CONFIG[k].en,
                              }),
                            ),
                          ]}
                        />
                      </div>
                      {(search.trim() !== "" ||
                        categoryFilter !== "all" ||
                        typeFilter !== "all" ||
                        opStatusFilter !== "all") && (
                          <button
                            onClick={() => {
                              setSearch("");
                              setCategoryFilter("all");
                              setTypeFilter("all");
                              setOpStatusFilter("all");
                            }}
                            className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                            title={lang === "lo" ? "ລ້າງຕົວກອງ" : "Clear filters"}
                          >
                            <XIcon className="size-3.5 inline mr-1" />
                            {lang === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Table — wrapped in scroll container only; the outer
              merged card already provides bg/border/rounded chrome. */}
          <div className="w-full overflow-x-auto">
            {/* data-summary-ignore — the auto ລວມ footer row makes no sense
                here (no summable columns: years/codes only). */}
            <table className="w-full text-left" data-summary-ignore="true">
              <thead>
                {/* Header chrome matches /company-management:
                    border-t + border-b strips above + below the row,
                    divide-x for 1px column dividers, whitespace-nowrap
                    on the row. The trailing Action column is split out
                    of the .map so it can be sticky-right. */}
                {/* Header — matches the mineral-ledger font scale:
                    text-xs font-semibold text-[#374151], no uppercase
                    + no tracking-wide. Columns mirror CreateHeavy­
                    MachineryForm's field set, not real-time telemetry. */}
                <tr className="border-t border-b border-[#e2e8f0] dark:border-[#2a2d3e] bg-[#f8fafc] dark:bg-[#16192a] divide-x divide-[#e2e8f0] dark:divide-[#2a2d3e] whitespace-nowrap">
                  <th
                    className="px-3 py-2.5 text-left"
                    style={{ width: "40px" }}
                  >
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(checked) => {
                        if (checked) bulkSel.selectMany(paginatedIds);
                        else bulkSel.deselectMany(paginatedIds);
                      }}
                      ariaLabel="Select all visible machinery"
                    />
                  </th>
                  {[
                    lang === "lo" ? "ປະເພດ" : "Category",
                    lang === "lo" ? "ລະຫັດຊັບສິນ" : "Asset Code",
                    lang === "lo" ? "ຍີ່ຫໍ້ / ລຸ້ນ" : "Brand / Model",
	                    lang === "lo" ? "ປະເພດລະອຽດ" : "Type Detail",
	                    lang === "lo" ? "ບໍລິສັດເຈົ້າຂອງ" : "Owner Company",
	                    lang === "lo" ? "ໄລຍະສັນຍາ" : "Contract Period",
	                    lang === "lo" ? "ສະຖານະການນຳໃຊ້" : "Op Status",
	                    lang === "lo" ? "ເອກະສານ" : "Documents",
	                  ].map((h, i) => (
                    <th
                      key={i}
                      className="px-3 py-2.5 text-left text-xs text-[#374151] dark:text-[#cbd5e1] font-semibold whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                  {/* Sticky-right Action column — same chrome as
                      /mineral-ledger and /company-management. */}
                  <th className="sticky right-0 z-[2] px-3 py-2.5 text-center text-xs text-[#374151] dark:text-[#cbd5e1] font-semibold whitespace-nowrap w-20 bg-[#f8fafc] dark:bg-[#16192a] shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2a2d3e]">
                    {lang === "lo" ? "ຈັດການ" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr>
                    <td
	                      colSpan={10}
                      className="px-4 py-10 text-center text-[#94a3b8] text-sm "
                    >
                      {lang === "lo" ? "ບໍ່ພົບຂໍ້ມູນ" : "No records found"}
                    </td>
                  </tr>
                ) : (
                  paginated.map((m) => {
                    const cat = resolveCategory(m);
                    const catCfg = CATEGORY_CONFIG[cat];
                    const opKey = resolveOpStatus(m);
                    const opCfg = OP_STATUS_CONFIG[opKey];
                    const extra = (m as any).extra || {};
                    const year = extra.yearProduced
                      ? String(extra.yearProduced)
                      : null;
                    const typeDetail = resolveTypeDetail(m, lang);
                    const nearestDoc = nearestDocExpiry(m);
                    const totalDocs = docCount(m);
	                    const docCertCfg = nearestDoc
	                      ? CERT_CONFIG_EX[nearestDoc.status]
	                      : null;
	                    const currentContract = getCurrentMachineryContract(m);
	                    const contractStatus =
	                      resolveMachineryContractStatus(currentContract);
	                    const canRenewContract =
	                      parseCompanyMachineryId(m.machine_id) != null;
	                    const isSelected = selectedId === m.machine_id;
                    const hasAiAlert = AI_ALERTS.some(
                      (a) => a.id === m.machine_id && a.severity !== "info",
                    );
                    const isChecked = bulkSel.isSelected(m.machine_id);
                    return (
                      <tr
                        key={m.machine_id}
                        onClick={() =>
                          setLoc(`/heavy-machinery/${encodeURIComponent(m.machine_id)}`)
                        }
                        className={`border-t border-[#f1f5f9] dark:border-[#1e2235] divide-x divide-[#f1f5f9] dark:divide-[#1e2235] whitespace-nowrap align-middle cursor-pointer transition-colors ${isChecked ? "bg-[#eef2ff] dark:bg-[#312e5f]/30" : isSelected ? "bg-[#faf5ff] dark:bg-[#312e5f]/20" : "bg-white dark:bg-[#1a1d2e] hover:bg-[#faf5ff] dark:hover:bg-[#16192a]"}`}
                      >
                        <td
                          className="px-3 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <BulkCheckbox
                            checked={isChecked}
                            onChange={() => bulkSel.toggle(m.machine_id)}
                            ariaLabel={`Select ${m.machine_id}`}
                          />
                        </td>
                        {/* §1 Category chip */}
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${catCfg.cls}`}
                          >
                            <span className="leading-none">{catCfg.icon}</span>
                            {lang === "lo" ? catCfg.lo : catCfg.en}
                          </span>
                        </td>
                        {/* §2 Asset code + S/N chassis */}
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            {hasAiAlert && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0"
                                title={
                                  lang === "lo"
                                    ? "ມີຄຳເຕືອນ AI"
                                    : "AI alert"
                                }
                              />
                            )}
                            <div className="flex flex-col">
                              <span className="font-mono text-xs font-bold text-[#4338ca] dark:text-[#a5b4fc]">
                                {m.machine_id}
                              </span>
                              {m.serial_number &&
                                m.serial_number !== "—" && (
                                  <span className="text-[10px] text-[#94a3b8] font-mono mt-0.5">
                                    S/N: {m.serial_number}
                                  </span>
                                )}
                            </div>
                          </div>
                        </td>
                        {/* §3 Brand / Model + year */}
                        <td className="px-3 py-3">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-[#1e293b] dark:text-white">
                              {m.brand}
                              {m.model && (
                                <span className="text-[#94a3b8] font-normal">
                                  {" "}
                                  / {m.model}
                                </span>
                              )}
                            </span>
                            {year && (
                              <span className="text-[10px] text-[#94a3b8] mt-0.5">
                                {lang === "lo" ? "ປີຜະລິດ" : "Year"}: {year}
                              </span>
                            )}
                          </div>
                        </td>
                        {/* §4 Type detail (truck_type / equipment_type) */}
                        <td className="px-3 py-3">
                          <span className="text-xs text-[#475569] dark:text-[#cbd5e1]">
                            {typeDetail}
                          </span>
                        </td>
                        {/* §5 Owner company — building-icon avatar + bold
                            Lao name + TIN caption underneath. TIN is
                            resolved client-side via the tin-name-map
                            query above; falls back to no caption when
                            the name doesn't match a known registry row. */}
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="size-8 rounded-lg bg-[#f1f5f9] dark:bg-[#2a2d3e] flex items-center justify-center shrink-0">
                              <BuildingIcon className="size-4 text-[#64748b] dark:text-[#94a3b8]" />
                            </div>
                            <div className="min-w-0">
                              <p
                                className="text-sm font-semibold text-[#1e293b] dark:text-white truncate"
                                title={m.owner_company}
                              >
                                {m.owner_company || "—"}
                              </p>
                              {(() => {
                                const tin = resolveTin(m.owner_company);
                                return tin ? (
                                  <p className="text-[11px] text-[#94a3b8] font-mono leading-tight">
                                    TIN: {tin}
                                  </p>
                                ) : null;
                              })()}
                            </div>
	                          </div>
	                        </td>
	                        {/* §6 Yearly contract period */}
	                        <td
	                          className="px-3 py-3"
	                          data-testid={`heavy-machinery-contract-${m.machine_id}`}
	                          onClick={(e) => e.stopPropagation()}
	                        >
	                          <div className="flex flex-col gap-1.5 min-w-[180px]">
	                            <div className="flex items-center gap-1.5 flex-wrap">
	                              <span className="text-xs font-semibold text-[#1e293b] dark:text-white">
	                                {formatMachineryContractPeriod(currentContract, lang)}
	                              </span>
	                              <span
	                                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getMachineryContractBadgeClass(contractStatus)}`}
	                              >
	                                {getMachineryContractStatusLabel(contractStatus, lang)}
	                              </span>
	                            </div>
	                            {currentContract?.contractNumber && (
	                              <span className="text-[10px] text-[#94a3b8] font-mono">
	                                {currentContract.contractNumber} · {currentContract.contractYear}
	                              </span>
	                            )}
	                            {canRenewContract && (
	                              <button
	                                type="button"
	                                className="w-fit text-[11px] font-semibold text-[#4f46e5] hover:text-[#3730a3]"
	                                onClick={() => {
	                                  setRenewalTarget(m);
	                                  openRenewalDialog(m);
	                                }}
	                              >
	                                {lang === "lo" ? "ຕໍ່ສັນຍາ" : "Renew"}
	                              </button>
	                            )}
	                          </div>
	                        </td>
	                        {/* §7 Op status chip */}
	                        <td className="px-3 py-3">
	                          <span
	                            className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${opCfg.cls}`}
                          >
                            {lang === "lo" ? opCfg.lo : opCfg.en}
                          </span>
                        </td>
	                        {/* §8 Documents — count + nearest expiry */}
                        <td className="px-3 py-3">
                          {totalDocs === 0 && !nearestDoc ? (
                            <span className="text-xs text-[#cbd5e1]">—</span>
                          ) : (
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-[#1e293b] dark:text-white">
                                  {totalDocs > 0
                                    ? `${totalDocs} ${lang === "lo" ? "ລາຍການ" : "items"
                                    }`
                                    : lang === "lo"
                                      ? "1 ລາຍການ"
                                      : "1 item"}
                                </span>
                                {docCertCfg && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${docCertCfg.cls}`}
                                  >
                                    <docCertCfg.icon className="size-3" />
                                    {lang === "lo"
                                      ? docCertCfg.lo
                                      : nearestDoc!.status}
                                  </span>
                                )}
                              </div>
                              {nearestDoc?.date && (
                                <span className="text-[10px] text-[#94a3b8] mt-0.5">
                                  {lang === "lo" ? "ໝົດ" : "Expires"}:{" "}
                                  {nearestDoc.date}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        {/* Sticky-right Action cell. bg-inherit lets
                            the row hover/selected backgrounds paint
                            through. */}
                        <td
                          className="sticky right-0 z-[1] px-3 py-3 bg-inherit shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2a2d3e]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              onView={() => {
                                setSelectedId(
                                  isSelected ? null : m.machine_id,
                                );
                                setAiOpen(true);
                              }}
                              onEdit={() =>
                                setLoc(
                                  `/heavy-machinery/edit/${encodeURIComponent(m.machine_id)}`,
                                )
                              }
                              isAdmin={isAdmin}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {/* ── MTS standard pagination footer ──
              page-size dropdown opening upward + range text + numbered
              page buttons. Matches /master-data?tab=activities. */}
          <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2a2d3e] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div ref={pageSizeRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowPageSizeMenu((v) => !v)}
                  className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f1117] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  aria-haspopup="listbox"
                  aria-expanded={showPageSizeMenu}
                >
                  <span>
                    {pageSize === 0
                      ? lang === "lo"
                        ? "ທັງໝົດ"
                        : "All"
                      : `${pageSize} ${lang === "lo" ? "ລາຍການ" : "items"}`}
                  </span>
                  <ChevronDownIcon
                    className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                  />
                </button>
                <AnchoredDropdown
                  open={showPageSizeMenu}
                  anchorRef={pageSizeRef}
                  onClose={() => setShowPageSizeMenu(false)}
                  placement="up"
                  width={148}
                >
                  <div
                    className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                    role="listbox"
                  >
                    {[10, 30, 50, 0].map((size) => {
                      const label =
                        size === 0
                          ? lang === "lo"
                            ? "ທັງໝົດ"
                            : "All"
                          : `${size} ${lang === "lo" ? "ລາຍການ" : "items"}`;
                      const active = pageSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setPageSize(size);
                            setCurrentPage(1);
                            setShowPageSizeMenu(false);
                          }}
                          className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active ? "bg-[#eef2ff] text-[#4f46e5] font-semibold" : "text-[#202020] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:hover:bg-[#252a3e]"}`}
                        >
                          <span>{label}</span>
                          {active && (
                            <CheckIcon className="size-3.5 text-[#4f46e5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </AnchoredDropdown>
              </div>
              <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ສະແດງ" : "Showing"}{" "}
                {filtered.length === 0
                  ? 0
                  : isShowAll
                    ? 1
                    : (currentPage - 1) * pageSize + 1}
                {" - "}
                {isShowAll
                  ? filtered.length
                  : Math.min(currentPage * pageSize, filtered.length)}
                {" "}
                {lang === "lo" ? "ຈາກ" : "of"} {filtered.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              {pageNumbers.map((page, i) =>
                typeof page === "string" ? (
                  <span
                    key={`dots-${i}`}
                    className="px-1 text-[#94a3b8] text-xs"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${page === currentPage ? "bg-[#4f46e5] hover:bg-[#4338ca] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => handlePageChange(page)}
                  >
                    {page}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || totalPages === 0}
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* ── Bulk delete confirm — deletes CM-* DB rows via DELETE /api/company-machineries/:id ── */}
        {pendingBulkDelete && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setPendingBulkDelete(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="bg-white rounded-2xl w-full max-w-md shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 text-center">
                <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                  <Trash2Icon className="size-7 text-[#ef4444]" />
                </div>
                <h3 className="font-bold text-[#202020] text-lg mb-2">
                  {lang === "lo"
                    ? "ຢືນຢັນການລຶບແບບກຸ່ມ"
                    : "Confirm bulk delete"}
                </h3>
                <p className="text-sm text-[#64748b] mb-1">
                  {lang === "lo"
                    ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ"
                    : "Are you sure you want to delete"}
                </p>
                <p className="text-sm text-[#202020] font-bold mb-4">
                  {formatNumber(bulkSel.count)}{" "}
                  {lang === "lo" ? "ກົນຈັກໜັກ" : "machines"}
                </p>
                <p className="text-[12px] text-[#94a3b8] mb-5">
                  {lang === "lo"
                    ? "ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້"
                    : "This action cannot be undone"}
                </p>
                <div className="flex gap-3 justify-center">
                  <Button
                    variant="outline"
                    onClick={() => setPendingBulkDelete(false)}
                    className="h-10 px-5 rounded-xl border-[#e2e8f0] text-sm"
                  >
                    {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
                  </Button>
                  <button
                    onClick={handleBulkDelete}
                    className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90"
                    style={{
                      background:
                        "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                      boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                    }}
                  >
                    <Trash2Icon className="size-4" />
                    {lang === "lo"
                      ? `ລຶບ ${bulkSel.count} ກົນຈັກໜັກ`
                      : `Delete ${bulkSel.count} machines`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Selected machine detail card ── */}
        {selectedMachine && (
          <div className="mt-4 bg-white dark:bg-[#1a1d2e] rounded-xl border-2 border-[#4f46e5]/30 p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl">
                  {MACHINE_TYPES[selectedMachine.type]?.icon}
                </span>
                <div>
                  <p className="font-bold text-[#1e293b] dark:text-white ">
                    {selectedMachine.machine_id} —{" "}
                    {lang === "lo"
                      ? MACHINE_TYPES[selectedMachine.type]?.lo
                      : selectedMachine.type}
                  </p>
                  <p className="text-xs text-[#64748b] font-mono">
                    {selectedMachine.serial_number}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedId(null)}
                className="text-[#94a3b8] hover:text-[#475569] text-sm"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {[
                {
                  lo: "ເຈົ້າຂອງ",
                  en: "Owner",
                  val: selectedMachine.owner_company,
                },
                {
                  lo: "Site ຜະລິດ",
                  en: "Site",
                  val:
                    lang === "lo"
                      ? selectedMachine.site
                      : selectedMachine.siteEn,
                },
                {
                  lo: "ຜູ້ຂັບ/ປະຕິບັດ",
                  en: "Operator",
                  val: selectedMachine.assigned_operator,
                },
                {
                  lo: "ພິກັດ GPS",
                  en: "GPS Coords",
                  val: selectedMachine.last_coordinates,
                },
                {
                  lo: "ຊ.ມ Engine ລວມ",
                  en: "Total Hrs",
                  val: `${selectedMachine.engine_hours.toLocaleString()} h`,
                },
                {
                  lo: "ຊ.ມ ມື້ນີ້",
                  en: "Today Hrs",
                  val: `${selectedMachine.engine_hours_today} h`,
                },
                {
                  lo: "ໃບຢັ້ງຢືນໝົດ",
                  en: "Cert Expiry",
                  val: selectedMachine.cert_expiry_date,
                },
                {
                  lo: "ເຫັນລ່າສຸດ",
                  en: "Last Seen",
                  val: selectedMachine.last_seen,
                },
              ].map((item, i) => (
                <div key={i}>
                  <p className="text-[9px] text-[#94a3b8] uppercase tracking-wide mb-0.5 ">
                    {lang === "lo" ? item.lo : item.en}
                  </p>
                  <p className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                    {item.val}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

	      {/* ── Yearly contract renewal modal ── */}
	      <Dialog
	        open={!!renewalTarget}
	        onOpenChange={(open) => {
	          if (!open) setRenewalTarget(null);
	        }}
	      >
	        <DialogContent className="max-w-xl">
	          <DialogHeader>
	            <DialogTitle>
	              {lang === "lo" ? "ຕໍ່ສັນຍາກົນຈັກໜັກ" : "Renew Machinery Contract"}
	            </DialogTitle>
	          </DialogHeader>
	          <div className="space-y-4 py-2">
	            {renewalTarget && (
	              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
	                <p className="text-xs text-[#64748b]">
	                  {lang === "lo" ? "ຊັບສິນ" : "Asset"}
	                </p>
	                <p className="text-sm font-semibold text-[#1e293b]">
	                  {renewalTarget.machine_id} · {renewalTarget.brand} {renewalTarget.model}
	                </p>
	              </div>
	            )}
	            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
	              <div>
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "ເລກທີ່ສັນຍາ *" : "Contract Number *"}
	                </label>
	                <Input
	                  data-testid="input-machinery-contract-number"
	                  value={renewalForm.contractNumber}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      contractNumber: e.target.value,
	                    }))
	                  }
	                  placeholder="MCH-2026-001"
	                />
	              </div>
	              <div>
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "ປີສັນຍາ" : "Contract Year"}
	                </label>
	                <Input
	                  data-testid="input-machinery-contract-year"
	                  type="number"
	                  min={2000}
	                  max={2100}
	                  value={renewalForm.contractYear}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      contractYear: e.target.value,
	                    }))
	                  }
	                />
	              </div>
	              <div>
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "ວັນເລີ່ມສັນຍາ" : "Start Date"}
	                </label>
	                <Input
	                  data-testid="input-machinery-contract-start"
	                  type="date"
	                  value={renewalForm.startDate}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      startDate: e.target.value,
	                    }))
	                  }
	                />
	              </div>
	              <div>
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "ວັນສິ້ນສຸດສັນຍາ" : "End Date"}
	                </label>
	                <Input
	                  data-testid="input-machinery-contract-end"
	                  type="date"
	                  value={renewalForm.endDate}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      endDate: e.target.value,
	                    }))
	                  }
	                />
	              </div>
	              <div className="sm:col-span-2">
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "URL ເອກະສານສັນຍາ" : "Contract Document URL"}
	                </label>
	                <Input
	                  data-testid="input-machinery-contract-document"
	                  value={renewalForm.documentUrl}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      documentUrl: e.target.value,
	                    }))
	                  }
	                  placeholder="/uploads/contracts/..."
	                />
	              </div>
	              <div className="sm:col-span-2">
	                <label className="text-xs text-[#64748b] mb-1 block">
	                  {lang === "lo" ? "ໝາຍເຫດ" : "Note"}
	                </label>
	                <textarea
	                  data-testid="input-machinery-contract-note"
	                  className="w-full min-h-20 rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
	                  value={renewalForm.note}
	                  onChange={(e) =>
	                    setRenewalForm((prev) => ({
	                      ...prev,
	                      note: e.target.value,
	                    }))
	                  }
	                />
	              </div>
	            </div>
	          </div>
	          <DialogFooter>
	            <Button
	              variant="outline"
	              onClick={() => setRenewalTarget(null)}
	              disabled={savingRenewal}
	            >
	              {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
	            </Button>
	            <Button
	              data-testid="button-save-machinery-contract"
	              onClick={submitRenewal}
	              disabled={savingRenewal}
	              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white"
	            >
	              {savingRenewal
	                ? lang === "lo"
	                  ? "ກຳລັງບັນທຶກ..."
	                  : "Saving..."
	                : lang === "lo"
	                  ? "ບັນທຶກສັນຍາ"
	                  : "Save Contract"}
	            </Button>
	          </DialogFooter>
	        </DialogContent>
	      </Dialog>

	      {/* ── Add-machine modal ── */}
	      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {lang === "lo" ? "ເພີ່ມກົນຈັກໜັກໃໝ່" : "Add New Machine"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ລະຫັດກົນຈັກໜັກ *" : "Machine ID *"}
              </label>
              <Input
                data-testid="input-machine-id"
                value={newMachine.machine_id}
                onChange={(e) =>
                  setNewMachine({ ...newMachine, machine_id: e.target.value })
                }
                placeholder="HM-009"
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "Serial Number" : "Serial Number"}
              </label>
              <Input
                data-testid="input-machine-serial"
                value={newMachine.serial_number}
                onChange={(e) =>
                  setNewMachine({ ...newMachine, serial_number: e.target.value })
                }
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ປະເພດ" : "Type"}
              </label>
              <select
                data-testid="select-machine-type"
                value={newMachine.type}
                onChange={(e) =>
                  setNewMachine({
                    ...newMachine,
                    type: e.target.value as MachineType,
                  })
                }
                className="w-full h-9 px-2 rounded-md border border-[#e2e8f0] bg-white dark:bg-[#1a1d2e] text-sm"
              >
                {Object.keys(MACHINE_TYPES).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ຍີ່ຫໍ້ *" : "Brand *"}
              </label>
              <Input
                data-testid="input-machine-brand"
                value={newMachine.brand}
                onChange={(e) =>
                  setNewMachine({ ...newMachine, brand: e.target.value })
                }
                placeholder="Caterpillar"
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ຮຸ່ນ / Model" : "Model"}
              </label>
              <Input
                data-testid="input-machine-model"
                value={newMachine.model}
                onChange={(e) =>
                  setNewMachine({ ...newMachine, model: e.target.value })
                }
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ບໍລິສັດເຈົ້າຂອງ" : "Owner Company"}
              </label>
              <CompanyPicker
                data-testid="picker-machine-owner"
                value={newMachine.owner_company}
                onChange={(v) =>
                  setNewMachine({ ...newMachine, owner_company: v })
                }
                lang={lang}
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ສະຖານທີ່" : "Site"}
              </label>
              <Input
                data-testid="input-machine-site"
                value={newMachine.site}
                onChange={(e) =>
                  setNewMachine({ ...newMachine, site: e.target.value })
                }
              />
            </div>
            <div className="col-span-1">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ໃບໝົດອາຍຸ" : "Cert Expiry"}
              </label>
              <Input
                data-testid="input-machine-cert"
                type="date"
                value={newMachine.cert_expiry_date}
                onChange={(e) =>
                  setNewMachine({
                    ...newMachine,
                    cert_expiry_date: e.target.value,
                  })
                }
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-[#64748b] mb-1 block">
                {lang === "lo" ? "ຜູ້ດຳເນີນການ" : "Operator"}
              </label>
              <Input
                data-testid="input-machine-operator"
                value={newMachine.assigned_operator}
                onChange={(e) =>
                  setNewMachine({
                    ...newMachine,
                    assigned_operator: e.target.value,
                  })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddOpen(false)}
              disabled={saving}
            >
              {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
            </Button>
            <Button
              data-testid="btn-save-machine"
              onClick={handleAddMachine}
              disabled={saving}
              className="bg-[#4f46e5] hover:bg-[#4338ca] text-white"
            >
              {saving
                ? lang === "lo"
                  ? "ກຳລັງບັນທຶກ..."
                  : "Saving..."
                : lang === "lo"
                  ? "ບັນທຶກ"
                  : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
