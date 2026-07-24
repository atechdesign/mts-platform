/**
 * HeavyMachineryDetailPage
 * ------------------------
 * Read-only view of a single asset (truck / heavy equipment).
 *
 * Layout cloned from /sales-declaration/:id:
 *
 *   ┌── Toolbar ─────────────────────────────────────────────────┐
 *   │ ← Back     Machinery Detail              Edit • Print      │
 *   └────────────────────────────────────────────────────────────┘
 *
 *   ┌── Info card (avatar + chips + meta line) ─────────────────┐
 *   └────────────────────────────────────────────────────────────┘
 *
 *   ┌── §1-§5 sections (left, flex-1) ──┐ ┌── ApprovalWorkflow ─┐
 *   │ Identification                     │ │ Stepper (right)     │
 *   │ Owner & Site                       │ │                     │
 *   │ Telemetry & GPS                    │ │                     │
 *   │ Documents & Compliance             │ │                     │
 *   │ AI Alerts / Issues                 │ │                     │
 *   └────────────────────────────────────┘ └─────────────────────┘
 */
import { useMemo } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  PencilIcon,
  PrinterIcon,
  FileTextIcon,
  TruckIcon,
  MapPinIcon,
  ActivityIcon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  ShieldXIcon,
  AlertTriangleIcon,
  CalendarClockIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import { fetchSystemConfig } from "@/lib/systemConfig";
import {
  formatMachineryContractPeriod,
  getMachineryContractBadgeClass,
  getMachineryContractStatusLabel,
  parseCompanyMachineryId,
  resolveMachineryContractStatus,
  type MachineryContractView,
} from "@/lib/machineryContracts";
import {
  type HeavyMachine,
  type MachineType,
  MACHINE_TYPES,
  certStatus,
} from "./HeavyMachineryPage";

const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

type Lang = "lo" | "en";
type AssetCategory = "truck" | "equipment";
type OpStatus = "active" | "rented" | "maintenance" | "sold" | "lost";

const CATEGORY_CONFIG: Record<
  AssetCategory,
  { lo: string; en: string; cls: string; icon: string }
> = {
  truck: {
    lo: "ລົດບັນທຸກ",
    en: "Truck",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
    icon: "🚛",
  },
  equipment: {
    lo: "ກົນຈັກໜັກ",
    en: "Heavy Equip.",
    cls: "bg-violet-50 text-violet-700 border-violet-200",
    icon: "🚜",
  },
};

const OP_STATUS_CONFIG: Record<
  OpStatus,
  { lo: string; en: string; cls: string; textCls: string }
> = {
  active: {
    lo: "ກຳລັງນຳໃຊ້",
    en: "Active",
    cls: "bg-emerald-50 text-emerald-700",
    textCls: "text-emerald-700",
  },
  rented: {
    lo: "ໃຫ້ເຊົ່າ",
    en: "Rented",
    cls: "bg-blue-50 text-blue-700",
    textCls: "text-blue-700",
  },
  maintenance: {
    lo: "ສ້ອມແປງ",
    en: "Maintenance",
    cls: "bg-amber-50 text-amber-700",
    textCls: "text-amber-700",
  },
  sold: {
    lo: "ຂາຍແລ້ວ",
    en: "Sold",
    cls: "bg-slate-100 text-slate-600",
    textCls: "text-slate-600",
  },
  lost: {
    lo: "ເສຍ / ສູນຫາຍ",
    en: "Lost",
    cls: "bg-red-50 text-red-700",
    textCls: "text-red-700",
  },
};

const CERT_CONFIG: Record<
  ReturnType<typeof certStatus>,
  { lo: string; en: string; cls: string; Icon: typeof ShieldCheckIcon }
> = {
  Valid: {
    lo: "ໃຊ້ໄດ້",
    en: "Valid",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Icon: ShieldCheckIcon,
  },
  "Expiring Soon": {
    lo: "ໃກ້ໝົດອາຍຸ",
    en: "Expiring Soon",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: ShieldAlertIcon,
  },
  Expired: {
    lo: "ໝົດອາຍຸ",
    en: "Expired",
    cls: "bg-red-50 text-red-700 border-red-200",
    Icon: ShieldXIcon,
  },
};

function resolveCategory(m: HeavyMachine): AssetCategory {
  const extra = (m as any).extra;
  if (extra?.category === "truck" || extra?.category === "equipment")
    return extra.category;
  return m.type === "Dump Truck" ? "truck" : "equipment";
}

function resolveOpStatus(m: HeavyMachine): OpStatus {
  const extra = (m as any).extra;
  if (extra?.opStatus && extra.opStatus in OP_STATUS_CONFIG)
    return extra.opStatus as OpStatus;
  if (m.status === "Active") return "active";
  if (m.status === "Maintenance") return "maintenance";
  return "active";
}

interface HeavyMachineryConfig {
  machines: HeavyMachine[];
  aiAlerts?: Array<{ id: string; severity: string; lo: string; en: string }>;
  tasks?: Array<{
    id: string;
    machine_id: string;
    lo: string;
    en: string;
    assignee: string;
    due: string;
    done: boolean;
  }>;
  issues?: Array<{
    id: string;
    machine_id: string;
    severity: string;
    lo: string;
    en: string;
    date: string;
    resolved: boolean;
  }>;
}

interface CompanyMachineryApiRow {
  id: number;
  companyId?: number | null;
  company_id?: number | null;
  companyName?: string | null;
  company_name?: string | null;
  companyProvince?: string | null;
  company_province?: string | null;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  year?: number | null;
  serialNo?: string | null;
  serial_no?: string | null;
  registrationNo?: string | null;
  registration_no?: string | null;
  assetType?: string | null;
  asset_type?: string | null;
  status?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  capacityTons?: number | null;
  capacity_tons?: number | null;
  gpsImei?: string | null;
  gps_imei?: string | null;
  operatingHours?: number | null;
  operating_hours?: number | null;
  calibrationDueDate?: string | null;
  calibration_due_date?: string | null;
  lastInspectionDate?: string | null;
  last_inspection_date?: string | null;
  currentContract?: MachineryContractView | null;
}

function unwrapCompanyMachineryRows(payload: unknown): CompanyMachineryApiRow[] {
  if (Array.isArray(payload)) return payload as CompanyMachineryApiRow[];
  if (
    payload &&
    typeof payload === "object" &&
    Array.isArray((payload as any).data)
  ) {
    return (payload as any).data as CompanyMachineryApiRow[];
  }
  return [];
}

function inferMachineTypeFromDb(row: CompanyMachineryApiRow): MachineType {
  const assetType = String(row.assetType ?? row.asset_type ?? "").toLowerCase();
  const source = `${row.name ?? ""} ${row.model ?? ""} ${assetType}`.toLowerCase();
  if (assetType === "truck" || source.includes("truck")) return "Dump Truck";
  if (source.includes("crusher")) return "Crusher";
  if (source.includes("drill")) return "Drill Rig";
  if (source.includes("bulldozer")) return "Bulldozer";
  if (source.includes("grader")) return "Grader";
  return "Excavator";
}

function mapCompanyMachineryDetailRow(row: CompanyMachineryApiRow): HeavyMachine {
  const machineId = `CM-${row.id}`;
  const approvalStatus = String(
    row.approvalStatus ?? row.approval_status ?? "approved",
  );
  const certDate = String(
    row.calibrationDueDate ??
      row.calibration_due_date ??
      row.lastInspectionDate ??
      row.last_inspection_date ??
      "",
  ).slice(0, 10);
  const assetType = String(row.assetType ?? row.asset_type ?? "equipment");
  const gpsImei = String(row.gpsImei ?? row.gps_imei ?? "").trim();
  const operatingHours = Number(row.operatingHours ?? row.operating_hours ?? 0) || 0;
  return {
    machine_id: machineId,
    serial_number:
      row.serialNo ||
      row.serial_no ||
      row.registrationNo ||
      row.registration_no ||
      machineId,
    type: inferMachineTypeFromDb(row),
    brand: row.brand || row.name || "—",
    model: row.model || "—",
    owner_company:
      row.companyName ||
      row.company_name ||
      (row.companyId ?? row.company_id
        ? `Company #${row.companyId ?? row.company_id}`
        : "—"),
    site:
      row.concessionProjectId ?? row.concession_project_id
        ? `Concession #${row.concessionProjectId ?? row.concession_project_id}`
        : row.companyProvince || row.company_province || "—",
    siteEn:
      row.concessionProjectId ?? row.concession_project_id
        ? `Concession #${row.concessionProjectId ?? row.concession_project_id}`
        : row.companyProvince || row.company_province || "—",
    cert_file_url: "",
    cert_expiry_date: certDate,
    gps_status: gpsImei ? "Online" : "Offline",
    last_coordinates: "—",
    last_seen: "—",
    engine_hours: operatingHours,
    engine_hours_today: 0,
    fuel_level: 0,
    status:
      approvalStatus === "rejected"
        ? "Breakdown"
        : approvalStatus === "pending_review"
          ? "Idle"
          : "Active",
    assigned_operator: row.status || "—",
    lat: 0,
    lng: 0,
    currentContract: row.currentContract ?? null,
    extra: {
      source: "company_machineries",
      assetType,
      category: assetType,
      approvalStatus,
      companyId: row.companyId ?? row.company_id ?? null,
      concessionProjectId:
        row.concessionProjectId ?? row.concession_project_id ?? null,
      capacityTons: row.capacityTons ?? row.capacity_tons ?? null,
      currentContract: row.currentContract ?? null,
    },
  } as HeavyMachine;
}

/** Aggregate the system-config machines with machinery declared on each
 *  concession project. Mirrors HeavyMachineryPage.MACHINES_LIST so the
 *  detail page can resolve the same IDs as the list. */
function useMachineById(id: string | undefined) {
  return useQuery({
    queryKey: ["heavy-machinery-detail", id],
    queryFn: async () => {
      // Static + system-config machines
      const config = await fetchSystemConfig<HeavyMachineryConfig>(
        "heavy_machinery_page",
      );
      const fromConfig = config?.machines ?? [];
      let fromCompanyMachineries: HeavyMachine[] = [];
      try {
        const dbRes = await fetch("/api/company-machineries", {
          credentials: "include",
        });
        if (dbRes.ok) {
          const dbJson = await dbRes.json().catch(() => null);
          fromCompanyMachineries = unwrapCompanyMachineryRows(dbJson).map(
            mapCompanyMachineryDetailRow,
          );
        }
      } catch (err) {
        console.warn("[detail] company machineries fetch failed", err);
      }
      // Concession-project attachments (matches list-page aggregation).
      // Legacy read-only: the project create/edit modal that wrote this blob
      // was removed in v3; new machinery is managed on the machinery pages.
      let fromProjects: HeavyMachine[] = [];
      try {
        const listRes = await fetch("/api/concession-projects", {
          credentials: "include",
        });
        if (listRes.ok) {
          const listJson = await listRes.json();
          const concessions: any[] = Array.isArray(listJson?.data)
            ? listJson.data
            : Array.isArray(listJson)
              ? listJson
              : [];
          await Promise.all(
            concessions.map(async (c: any) => {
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
                    fromProjects.push({
                      machine_id: `CP-${c.id}-${idx + 1}${suffix}`,
                      serial_number: String(m?.serial || m?.model || "—"),
                      type: (m?.type as MachineType) || "Excavator",
                      brand: String(m?.brand || m?.name || "—"),
                      model: String(m?.model || "—"),
                      owner_company: String(
                        c.companyName || c.nameLao || c.name || "—",
                      ),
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
                console.warn("[detail] attachments fetch failed for", c.id, err);
              }
            }),
          );
        }
      } catch (err) {
        console.warn("[detail] concession aggregate failed", err);
      }

      const merged: HeavyMachine[] = [];
      const seen = new Set<string>();
      for (const m of [...fromCompanyMachineries, ...fromConfig, ...fromProjects]) {
        if (seen.has(m.machine_id)) continue;
        seen.add(m.machine_id);
        merged.push(m);
      }

      const match = merged.find((m) => m.machine_id === id) ?? null;
      return {
        machine: match,
        aiAlerts: config?.aiAlerts ?? [],
        tasks: config?.tasks ?? [],
        issues: config?.issues ?? [],
      };
    },
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}

/* ── Atoms ──────────────────────────────────────────────────────── */

function ReadField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  const display =
    value === null || value === undefined || value === "" ? "—" : value;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-[#64748b]">{label}</span>
      <span
        className={`text-sm text-[#1e293b] dark:text-white ${mono ? "font-mono" : ""}`}
      >
        {display}
      </span>
    </div>
  );
}

interface SectionProps {
  tone: "indigo" | "emerald" | "amber" | "sky" | "rose";
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

function Section({ tone, icon: Icon, title, subtitle, children }: SectionProps) {
  const tones: Record<SectionProps["tone"], string> = {
    indigo: "bg-[#eef2ff] text-[#4338ca] border border-[#c7d2fe] dark:border-[#312e5f]",
    emerald: "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]",
    amber: "bg-[#fef3c7] text-[#b45309] border border-[#fde68a]",
    sky: "bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd]",
    rose: "bg-[#fff1f2] text-[#be123c] border border-[#fecdd3]",
  };
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
      <div className="flex items-start gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <span
          className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-[#202020] dark:text-white text-sm">
            {title}
          </h3>
          <p className="text-xs text-[#64748b] mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
    </div>
  );
}

/* ── Page ───────────────────────────────────────────────────────── */

export function HeavyMachineryDetailPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const [, params] = useRoute<{ id: string }>("/heavy-machinery/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? decodeURIComponent(params.id) : undefined;
  const dbId = id ? parseCompanyMachineryId(id) : null;

  const { data, isLoading, isError } = useMachineById(id);
  const { data: contractHistory = [] } = useQuery<MachineryContractView[]>({
    queryKey: ["/api/company-machineries", dbId, "contracts"],
    queryFn: async () => {
      if (!dbId) return [];
      const res = await fetch(`/api/company-machineries/${dbId}/contracts`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json().catch(() => null);
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
    enabled: Boolean(dbId),
    staleTime: 30_000,
  });
  const machine = data?.machine ?? null;

  const extra = (machine as any)?.extra || {};
  const currentContract: MachineryContractView | null =
    machine?.currentContract ?? extra.currentContract ?? contractHistory[0] ?? null;
  const contractStatus = resolveMachineryContractStatus(currentContract);
  const category = machine ? resolveCategory(machine) : "equipment";
  const catCfg = CATEGORY_CONFIG[category];
  const opKey = machine ? resolveOpStatus(machine) : "active";
  const opCfg = OP_STATUS_CONFIG[opKey];
  const cert = machine?.cert_expiry_date
    ? certStatus(machine.cert_expiry_date)
    : null;
  const certCfg = cert ? CERT_CONFIG[cert] : null;

  const compliance: any[] = Array.isArray(extra.compliance)
    ? extra.compliance
    : [];

  // Workflow stepper: assets don't have a real approval lifecycle —
  // we surface a synthetic 1-step "registered" stepper so the visual
  // mirrors the SD detail page. Index 99 = beyond last step = all done.
  const wfStepIndex = useMemo(() => {
    if (opKey === "sold" || opKey === "lost") return 99;
    if (opKey === "maintenance") return 1;
    return 2;
  }, [opKey]);

  const relatedAlerts = (data?.aiAlerts ?? []).filter(
    (a) => a.id === machine?.machine_id,
  );
  const relatedTasks = (data?.tasks ?? []).filter(
    (tk) => tk.machine_id === machine?.machine_id,
  );
  const relatedIssues = (data?.issues ?? []).filter(
    (it) => it.machine_id === machine?.machine_id,
  );

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };

  // ── Loading / error gates ───────────────────────────────────────
  if (isLoading) {
    return (
      <div className="px-6 py-10 text-sm text-[#64748b]">
        {t("ກຳລັງໂຫລດ...", "Loading...", isLo)}
      </div>
    );
  }
  if (isError || !machine) {
    return (
      <div className="px-6 py-10">
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-6 text-sm text-[#b91c1c]">
          {t(
            "ບໍ່ພົບກົນຈັກ / ຊັບສິນທີ່ຮ້ອງຂໍ.",
            "Asset not found.",
            isLo,
          )}
        </div>
        <Link href="/heavy-machinery">
          <button className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]">
            <ArrowLeftIcon className="size-4" />
            {t("ກັບໄປຫາລາຍການ", "Back to list", isLo)}
          </button>
        </Link>
      </div>
    );
  }

  const typeDetail = (() => {
    if (extra.equipmentType) return String(extra.equipmentType);
    if (extra.truckType) return String(extra.truckType);
    return isLo
      ? MACHINE_TYPES[machine.type]?.lo || machine.type
      : machine.type;
  })();

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen">
      {/* ── Sticky toolbar — mirrors /sales-declaration/:id ─────── */}
      <div className="sticky top-[64px] pt-[6px] z-[999] backdrop-blur-sm flex flex-col gap-1 pb-1 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1 w-full pt-0 pb-0 mt-[2px] mb-[2px]">
          <nav
            className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]"
            data-testid="breadcrumb-machinery-detail"
          >
            <Link href="/">
              <span className="hover:text-[#4f46e5] cursor-pointer">
                {t("ໜ້າຫຼັກ", "Home", isLo)}
              </span>
            </Link>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <Link href="/heavy-machinery">
              <span className="hover:text-[#4f46e5] cursor-pointer">
                {t("ຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ", "Asset & Fleet", isLo)}
              </span>
            </Link>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
              &gt;
            </span>
            <span className="text-[#4f46e5] font-medium">
              {t("ລາຍລະອຽດຊັບສິນ", "Asset Detail", isLo)}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Link href="/heavy-machinery">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                data-testid="btn-back"
              >
                <ArrowLeftIcon className="size-5" />
              </Button>
            </Link>
            <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[24px] leading-[1.334]">
              {t("ລາຍລະອຽດຊັບສິນ ແລະ ກົນຈັກໜັກ", "Asset Detail", isLo)}
            </h1>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handlePrint}
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:text-[#4f46e5] hover:border-[#4f46e5] text-xs sm:text-sm font-medium"
                data-testid="btn-print"
              >
                <PrinterIcon className="size-4" />
                {t("ພິມ", "Print", isLo)}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setLocation(
                    `/heavy-machinery/edit/${encodeURIComponent(machine.machine_id)}`,
                  )
                }
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] text-[#4f46e5] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#818cf8] dark:bg-[#1a1d2e] text-xs sm:text-sm font-medium"
                data-testid="btn-edit"
              >
                <PencilIcon className="size-4" />
                {t("ແກ້ໄຂຂໍ້ມູນ", "Edit Data", isLo)}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 p-3 sm:p-6">
        {/* ── Info card ── */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          data-testid="card-asset-info-top"
        >
          <div className="flex items-start gap-3 min-w-0">
            <CompanyAvatar
              src={undefined}
              name={machine.owner_company || ""}
              size={44}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-mono"
                  data-testid="badge-asset-id"
                >
                  {machine.machine_id}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium ${catCfg.cls} border`}
                >
                  <span className="leading-none">{catCfg.icon}</span>
                  {isLo ? catCfg.lo : catCfg.en}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium ${opCfg.cls}`}
                  data-testid="badge-op-status-top"
                >
                  {isLo ? opCfg.lo : opCfg.en}
                </span>
                {certCfg && cert && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium ${certCfg.cls} border`}
                  >
                    <certCfg.Icon className="size-3" />
                    {isLo ? certCfg.lo : certCfg.en}
                  </span>
                )}
              </div>
              <h2 className="font-bold text-[#202020] dark:text-white text-base sm:text-lg leading-snug">
                {machine.brand}
                {machine.model && (
                  <span className="text-[#94a3b8] font-normal">
                    {" "}
                    / {machine.model}
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5 flex-wrap">
                <TruckIcon className="w-3.5 h-3.5 shrink-0" />
                {typeDetail}
                <span className="text-[#cbd5e1]">|</span>
                {t("ບໍລິສັດ", "Company", isLo)}:{" "}
                <span className="font-medium text-[#4338ca]">
                  {machine.owner_company || "—"}
                </span>
                <span className="text-[#cbd5e1]">|</span>
                <MapPinIcon className="w-3.5 h-3.5 shrink-0" />
                {isLo ? machine.site : machine.siteEn || machine.site || "—"}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
            <p className="text-[10px] text-[#94a3b8] uppercase tracking-wide">
              {t("ສະຖານະປັດຈຸບັນ", "Current Status", isLo)}
            </p>
            <span
              className={`font-bold text-sm ${opCfg.textCls}`}
              data-testid="text-op-status-label-top"
            >
              {isLo ? opCfg.lo : opCfg.en}
            </span>
          </div>
        </div>

        {/* ── Two-col: sections (left) ◆ workflow (right) ── */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 min-w-0 flex flex-col gap-6">
            {/* §1 Identification */}
            <Section
              tone="indigo"
              icon={FileTextIcon}
              title={t(
                "ພາກທີ 1: ຂໍ້ມູນຊີ້ບອກຊັບສິນ",
                "§1 Asset Identification",
                isLo,
              )}
              subtitle={t(
                "ລະຫັດຊັບສິນ, ເລກ Chassis/Serial, ປະເພດ, ຍີ່ຫໍ້",
                "Asset code, S/N, type, brand",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ReadField
                  label={t("ລະຫັດຊັບສິນ", "Asset Code", isLo)}
                  value={machine.machine_id}
                  mono
                />
                <ReadField
                  label={t(
                    "ເລກ Chassis / Serial",
                    "Chassis / Serial No.",
                    isLo,
                  )}
                  value={machine.serial_number}
                  mono
                />
                <ReadField
                  label={t("ປະເພດ", "Category", isLo)}
                  value={isLo ? catCfg.lo : catCfg.en}
                />
                <ReadField
                  label={t("ປະເພດຍ່ອຍ", "Type Detail", isLo)}
                  value={typeDetail}
                />
                <ReadField
                  label={t("ຍີ່ຫໍ້", "Brand", isLo)}
                  value={machine.brand}
                />
                <ReadField
                  label={t("ລຸ້ນ / Model", "Model", isLo)}
                  value={machine.model}
                />
                <ReadField
                  label={t("ປີຜະລິດ", "Year Produced", isLo)}
                  value={extra.yearProduced || null}
                />
                <ReadField
                  label={t("ປະເທດຜະລິດ", "Country of Manufacture", isLo)}
                  value={extra.countryOfOrigin || null}
                />
              </div>
            </Section>

            {/* §2 Owner & Site */}
            <Section
              tone="emerald"
              icon={MapPinIcon}
              title={t(
                "ພາກທີ 2: ເຈົ້າຂອງ ແລະ ສະຖານທີ່",
                "§2 Owner & Site",
                isLo,
              )}
              subtitle={t(
                "ບໍລິສັດເຈົ້າຂອງ, ສະຖານທີ່ນຳໃຊ້, ຜູ້ຂັບ",
                "Owner company, deployment site, operator",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <ReadField
                  label={t("ບໍລິສັດເຈົ້າຂອງ", "Owner Company", isLo)}
                  value={machine.owner_company}
                />
                <ReadField
                  label={t("ຜູ້ຂັບ / ຜູ້ນຳໃຊ້", "Operator", isLo)}
                  value={machine.assigned_operator}
                />
                <ReadField
                  label={t("ສະຖານທີ່ນຳໃຊ້", "Deployment Site (Lao)", isLo)}
                  value={machine.site}
                />
                <ReadField
                  label={t("Site (EN)", "Deployment Site (EN)", isLo)}
                  value={machine.siteEn}
                />
                <ReadField
                  label={t(
                    "ສະຖານະການນຳໃຊ້",
                    "Operational Status",
                    isLo,
                  )}
                  value={isLo ? opCfg.lo : opCfg.en}
                />
                <ReadField
                  label={t("ໂຄງການອ້າງອີງ", "Linked Project", isLo)}
                  value={extra.projectName || null}
                />
              </div>
            </Section>

            <div data-testid="machinery-detail-contract-section">
              <Section
                tone="sky"
                icon={CalendarClockIcon}
                title={t(
                  "ພາກທີ 3: ໄລຍະສັນຍາ",
                  "§3 Contract Period",
                  isLo,
                )}
                subtitle={t(
                  "ຕິດຕາມສັນຍາປີຕໍ່ປີ ແລະ ປະຫວັດການຕໍ່ສັນຍາ",
                  "Year-by-year contract period and renewal history",
                  isLo,
                )}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <ReadField
                    label={t("ໄລຍະສັນຍາ", "Contract Period", isLo)}
                    value={formatMachineryContractPeriod(currentContract, lang)}
                  />
                  <ReadField
                    label={t("ເລກສັນຍາ", "Contract Number", isLo)}
                    value={currentContract?.contractNumber}
                    mono
                  />
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#64748b]">
                      {t("ສະຖານະສັນຍາ", "Contract Status", isLo)}
                    </span>
                    <span
                      className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${getMachineryContractBadgeClass(contractStatus)}`}
                    >
                      {getMachineryContractStatusLabel(contractStatus, lang)}
                    </span>
                  </div>
                </div>

                {contractHistory.length > 0 ? (
                  <div className="mt-5 overflow-x-auto -mx-1">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[11px] uppercase text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                          <th className="py-2 px-2 font-medium">
                            {t("ປີ", "Year", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ເລກສັນຍາ", "Contract No.", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ວັນເລີ່ມ", "Start", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ວັນສິ້ນສຸດ", "End", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ສະຖານະ", "Status", isLo)}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f5f9]">
                        {contractHistory.map((contract) => {
                          const status = resolveMachineryContractStatus(contract);
                          return (
                            <tr key={contract.id}>
                              <td className="py-2 px-2 text-sm text-[#1e293b] dark:text-white">
                                {contract.contractYear}
                              </td>
                              <td className="py-2 px-2 text-sm font-mono text-[#475569]">
                                {contract.contractNumber || "—"}
                              </td>
                              <td className="py-2 px-2 text-sm text-[#475569]">
                                {contract.startDate || "—"}
                              </td>
                              <td className="py-2 px-2 text-sm text-[#475569]">
                                {contract.endDate || "—"}
                              </td>
                              <td className="py-2 px-2">
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${getMachineryContractBadgeClass(status)}`}
                                >
                                  {getMachineryContractStatusLabel(status, lang)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[#94a3b8]">
                    {t(
                      "ຍັງບໍ່ມີປະຫວັດສັນຍາສຳລັບຊັບສິນນີ້",
                      "No contract history recorded for this asset.",
                      isLo,
                    )}
                  </p>
                )}
              </Section>
            </div>

            {/* §3 Telemetry & GPS */}
            <Section
              tone="amber"
              icon={ActivityIcon}
              title={t(
                "ພາກທີ 3: GPS ແລະ ການເຮັດວຽກ",
                "§3 Telemetry & GPS",
                isLo,
              )}
              subtitle={t(
                "GPS, ຊົ່ວໂມງກົນຈັກໜັກ, ນ້ຳມັນ, ສະຖານະປ່ຽນຕັວ",
                "GPS, engine hours, fuel, operational status",
                isLo,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <ReadField
                  label={t("ສະຖານະ GPS", "GPS Status", isLo)}
                  value={machine.gps_status}
                />
                <ReadField
                  label={t("ພິກັດຫຼ້າສຸດ", "Last Coordinates", isLo)}
                  value={machine.last_coordinates}
                  mono
                />
                <ReadField
                  label={t("ເຫັນຄັ້ງສຸດທ້າຍ", "Last Seen", isLo)}
                  value={machine.last_seen}
                />
                <ReadField
                  label={t("ຊົ່ວໂມງກົນຈັກໜັກ (ລວມ)", "Engine Hours (total)", isLo)}
                  value={
                    machine.engine_hours
                      ? `${machine.engine_hours.toLocaleString()} h`
                      : null
                  }
                />
                <ReadField
                  label={t("ຊົ່ວໂມງມື້ນີ້", "Engine Hours (today)", isLo)}
                  value={
                    machine.engine_hours_today != null
                      ? `${machine.engine_hours_today} h`
                      : null
                  }
                />
                <ReadField
                  label={t("ລະດັບນ້ຳມັນ", "Fuel Level", isLo)}
                  value={
                    machine.fuel_level != null
                      ? `${machine.fuel_level}%`
                      : null
                  }
                />
              </div>
            </Section>

            {/* §4 Documents & Compliance */}
            <Section
              tone="sky"
              icon={ShieldCheckIcon}
              title={t(
                "ພາກທີ 4: ເອກະສານ ແລະ ການປະຕິບັດຕາມກົດໝາຍ",
                "§4 Documents & Compliance",
                isLo,
              )}
              subtitle={t(
                "ໃບອະນຸຍາດ, ປະກັນໄພ, ການກວດສະພາບ",
                "Permits, insurance, inspections",
                isLo,
              )}
            >
              {compliance.length === 0 ? (
                machine.cert_expiry_date ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <ReadField
                      label={t("ປະເພດເອກະສານ", "Document Type", isLo)}
                      value={t("ໃບອະນຸຍາດ", "Registration", isLo)}
                    />
                    <ReadField
                      label={t("ວັນໝົດອາຍຸ", "Expiry Date", isLo)}
                      value={machine.cert_expiry_date}
                    />
                  </div>
                ) : (
                  <p className="text-sm text-[#94a3b8]">
                    {t(
                      "ຍັງບໍ່ໄດ້ບັນທຶກເອກະສານສຳລັບຊັບສິນນີ້",
                      "No compliance documents recorded for this asset.",
                      isLo,
                    )}
                  </p>
                )
              ) : (
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        <th className="py-2 px-2 font-medium">
                          {t("ປະເພດ", "Type", isLo)}
                        </th>
                        <th className="py-2 px-2 font-medium">
                          {t("ເລກທີ", "Number", isLo)}
                        </th>
                        <th className="py-2 px-2 font-medium">
                          {t("ວັນອອກ", "Valid From", isLo)}
                        </th>
                        <th className="py-2 px-2 font-medium">
                          {t("ວັນໝົດອາຍຸ", "Valid To", isLo)}
                        </th>
                        <th className="py-2 px-2 font-medium">
                          {t("ສະຖານະ", "Status", isLo)}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f5f9]">
                      {compliance.map((d, i) => {
                        const status = d.valid_to ? certStatus(d.valid_to) : null;
                        const cfg = status ? CERT_CONFIG[status] : null;
                        return (
                          <tr key={i}>
                            <td className="py-2 px-2 text-sm text-[#1e293b] dark:text-white">
                              {d.doc_type || "—"}
                            </td>
                            <td className="py-2 px-2 text-sm font-mono text-[#475569]">
                              {d.doc_number || "—"}
                            </td>
                            <td className="py-2 px-2 text-sm text-[#475569]">
                              {d.valid_from || "—"}
                            </td>
                            <td className="py-2 px-2 text-sm text-[#475569]">
                              {d.valid_to || "—"}
                            </td>
                            <td className="py-2 px-2">
                              {cfg ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.cls}`}
                                >
                                  <cfg.Icon className="size-3" />
                                  {isLo ? cfg.lo : cfg.en}
                                </span>
                              ) : (
                                <span className="text-xs text-[#cbd5e1]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>

            {/* §5 Alerts / Issues / Tasks (only when any exist) */}
            {(relatedAlerts.length > 0 ||
              relatedIssues.length > 0 ||
              relatedTasks.length > 0) && (
              <Section
                tone="rose"
                icon={AlertTriangleIcon}
                title={t(
                  "ພາກທີ 5: ການແຈ້ງເຕືອນ ແລະ ບັນຫາ",
                  "§5 Alerts & Issues",
                  isLo,
                )}
                subtitle={t(
                  "AI Alerts, ບັນຫາທີ່ກວດພົບ, ໜ້າວຽກທີ່ຄ້າງ",
                  "AI alerts, recorded issues, open tasks",
                  isLo,
                )}
              >
                <div className="flex flex-col gap-3">
                  {relatedAlerts.map((a, i) => (
                    <div
                      key={`a-${i}`}
                      className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]"
                    >
                      <span className="font-medium uppercase text-[10px] mr-2">
                        {a.severity}
                      </span>
                      {isLo ? a.lo : a.en}
                    </div>
                  ))}
                  {relatedIssues.map((it, i) => (
                    <div
                      key={`i-${i}`}
                      className={`rounded-lg border px-3 py-2 text-sm flex items-start justify-between gap-3 ${
                        it.resolved
                          ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
                          : "bg-[#fff7ed] border-[#fed7aa] text-[#9a3412]"
                      }`}
                    >
                      <span>{isLo ? it.lo : it.en}</span>
                      <span className="text-[10px] uppercase shrink-0">
                        {it.date}
                      </span>
                    </div>
                  ))}
                  {relatedTasks.map((tk, i) => (
                    <div
                      key={`t-${i}`}
                      className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] px-3 py-2 text-sm text-[#475569] flex items-start justify-between gap-3"
                    >
                      <div className="flex flex-col">
                        <span className="text-[#1e293b] dark:text-white">
                          {isLo ? tk.lo : tk.en}
                        </span>
                        <span className="text-[11px] text-[#64748b] mt-0.5">
                          {tk.assignee} • {tk.due}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] uppercase shrink-0 px-2 py-0.5 rounded-full ${
                          tk.done
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {tk.done ? t("ສຳເລັດ", "Done", isLo) : t("ຄ້າງ", "Open", isLo)}
                      </span>
                    </div>
                  ))}
                </div>
              </Section>
            )}
          </div>

          {/* ── Right: workflow stepper ── */}
          <div className="w-full lg:w-[380px] flex flex-col gap-6">
            <ApprovalWorkflowStepper
              module="asset_registration"
              currentStepIndex={wfStepIndex}
              lo={isLo}
              title={t("ການຕິດຕາມສະຖານະ", "Status Tracking", isLo)}
              subtitle={t(
                "ລົງທະບຽນ → ນຳໃຊ້ → ກວດສະພາບ",
                "Register → Deploy → Inspect",
                isLo,
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default HeavyMachineryDetailPage;
