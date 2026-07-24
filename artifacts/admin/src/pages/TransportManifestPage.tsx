import {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { Link, useLocation } from "wouter";
import { useLanguage } from "@/lib/useLanguage";
import { NumberInput } from "@/components/NumberInput";
import { RealQrCode } from "@/components/RealQrCode";
import { useReadStatus } from "@/lib/useReadStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  QrCodeIcon,
  ArrowLeftIcon,
  TruckIcon,
  ScaleIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertTriangleIcon,
  PlusIcon,
  Trash2Icon,
  PrinterIcon,
  EyeIcon,
  MapPinIcon,
  FileTextIcon,
  RefreshCwIcon,
  ChevronRightIcon,
  XIcon,
  CheckIcon,
  LockIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  DownloadIcon,
  ZapIcon,
  DatabaseIcon,
  WifiIcon,
  ChevronDownIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import {
  getBalance,
  deductWallet,
  hydrateWalletStore,
  WALLET_STORE_KEY,
  MANIFEST_FEE_LAK,
  LOW_BALANCE_THRESHOLD,
  fmtLAK,
} from "@/lib/walletStore";
import { subscribeSystemConfigChange } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import { matchWim, wimKgToTonnes } from "@/lib/wimApi";
import { WimCapturePanel } from "@/components/WimCapturePanel";
import { FleetPlateFlag } from "@/components/PlateCountryFlag";
import { formatLaoDate, formatLaoDateTime } from "@/lib/datetime";
import { MineralIconLabel } from "@/lib/mineralIcons";
import { useMineralIconRecords } from "@/hooks/useMineralIconRecords";
import {
  buildManifestQrValue,
  escapeManifestQrHtml,
  renderQrSvgMarkup,
} from "@/lib/transportManifestQr";
import { TransportMovementReviewPage } from "./TransportMovementReviewPage";
import { WorkflowPaymentStepCard } from "@/components/workflow/WorkflowPaymentStepCard";
import { formatManifestTripNumber } from "@/lib/transportManifestTripNumber";
import { getTransportManifestVehicleTypeLabel } from "@/lib/transportManifestVehicleDetails";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import {
  findTaxDeclarationByPermit,
  useTaxDeclarations,
  type TaxDeclaration,
} from "@/lib/useTaxDeclarations";
import {
  createTransportManifestBatch,
  fetchCheckpointQueueAvailability,
  type CheckpointQueueAvailability,
} from "@/lib/transportManifests";
import {
  allocateShipmentWeightAcrossSelectedVehicles,
  buildCheckpointQueueAvailabilityRequests,
  validateManifestTruckRows,
  type ManifestAllocationVehicle,
} from "@/lib/transportManifestAllocation";
import type {
  CompanyVehicleDocumentRow,
  CompanyVehicleRow,
} from "@/lib/companyVehicleFleet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Lang = "lo" | "en";
type ManifestStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "active"
  | "in_transit"
  | "at_wim"
  | "arrived"
  | "checkpoint"
  | "completed"
  | "closed"
  | "cancelled"
  | "pending_stockyard_assignment"
  | "flagged";

type MovementEndpointType = "mine" | "project" | "stockyard" | "buyer" | "export";

type Checkpoint = {
  id: string;
  name: string;
  nameEn: string;
};

type WimStation = {
  id: string;
  name: string;
  nameEn: string;
};

interface Manifest {
  id: string;
  company: string;
  mineral: string;
  plate: string;
  driver: string;
  vehicleType: string;
  declaredWeight: number;
  actualWeight: number | null;
  wimStation: string | null;
  wimTime: string | null;
  originMine: string;
  checkpointId: string;
  status: ManifestStatus;
  ePermitRef: string;
  salesRef: string;
  taxRisRef: string;
  createdAt: string;
  notes: string;
  issuedBy: string;
  issuedAt: string;
  customsRef: string;
  passedAt?: string;
  approvalStatus?: "pending_review" | "approved" | "rejected" | string;
  permitId?: string | null;
  calculationId?: string | null;
  companyId?: number | null;
  companyVehicleId?: number | null;
  vehicleCompanyId?: number | null;
  vehicleCompanyName?: string | null;
  vehicleCompanyStage?: string | null;
  vehicleMaxWeightTon?: number | null;
  vehicleDocumentsSnapshot?: CompanyVehicleDocumentRow[];
  originType?: MovementEndpointType | "";
  destinationType?: MovementEndpointType | "";
  stockyardId?: number | null;
  zoneId?: number | null;
  stockyardTransactionId?: number | null;
  arrivedAt?: string | null;
  closedAt?: string | null;
  verify?: {
    manifest?: {
      token?: string | null;
      url?: string | null;
      code?: string | null;
    } | null;
  } | null;
}

type CheckpointInspectionItem = {
  id?: string;
  item_key?: string;
  label_lao?: string | null;
  label_en?: string | null;
  input_type?: string | null;
  result?: "pass" | "fail" | "na" | string | null;
  value?: unknown;
  notes?: string | null;
  required?: boolean | null;
  blocks_clearance_on_fail?: boolean | null;
};

type CheckpointInspection = {
  id: string;
  manifest_id?: string;
  checkpoint_code?: string | null;
  checkpoint_name?: string | null;
  officer_name?: string | null;
  result?: "pass" | "fail" | "hold" | string | null;
  notes?: string | null;
  plate_seen?: string | null;
  actual_weight?: string | number | null;
  declared_weight?: string | number | null;
  weight_variance_percent?: string | number | null;
  inspected_at?: string | null;
  evidence?: unknown[] | null;
  items?: CheckpointInspectionItem[];
};

type ManifestInspectionResult = "pass" | "hold" | "fail";

type ManifestInspectionForm = {
  actualWeight: string;
  plateSeen: string;
  notes: string;
};

type ManifestInspectionPayload = {
  result: ManifestInspectionResult;
  actualWeight?: number;
  plateSeen?: string;
  checkpointCode?: string;
  checkpointName?: string;
  officerName?: string;
  notes?: string;
  items?: Array<{
    key: string;
    result: "pass" | "fail" | "na";
    value?: unknown;
    notes?: string;
  }>;
};

type ManifestDocumentBundle = {
  inspectionHistory?: CheckpointInspection[];
};

type ManifestWorkflowStepStatus = "completed" | "active" | "waiting" | "rejected";

type ManifestWorkflowStep = {
  key: string;
  titleLo: string;
  titleEn: string;
  roleLo: string;
  roleEn: string;
  descriptionLo: string;
  descriptionEn: string;
  status: ManifestWorkflowStepStatus;
  meta?: string | null;
};



const STATUS_CONFIG: Record<
  ManifestStatus,
  { lo: string; en: string; cls: string; icon: typeof ClockIcon }
> = {
  draft: {
    lo: "ສ່າງ",
    en: "Draft",
    cls: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
    icon: FileTextIcon,
  },
  pending_review: {
    lo: "ລໍຖ້າກວດສອບ",
    en: "Pending Review",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
    icon: ClockIcon,
  },
  approved: {
    lo: "ອະນຸມັດແລ້ວ",
    en: "Approved",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    icon: CheckCircle2Icon,
  },
  active: {
    lo: "ກຳລັງຂົນສົ່ງ",
    en: "In Transit",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400",
    icon: TruckIcon,
  },
  in_transit: {
    lo: "ກຳລັງຂົນສົ່ງ",
    en: "In Transit",
    cls: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400",
    icon: TruckIcon,
  },
  at_wim: {
    lo: "ຊັ່ງນ້ຳໜັກ",
    en: "At WIM Scale",
    cls: "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/20 dark:text-cyan-400",
    icon: ScaleIcon,
  },
  checkpoint: {
    lo: "ຮອດດ່ານແລ້ວ",
    en: "Arrived at Checkpoint",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
    icon: MapPinIcon,
  },
  arrived: {
    lo: "ຮອດແລ້ວ",
    en: "Arrived",
    cls: "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/20 dark:text-cyan-400",
    icon: MapPinIcon,
  },
  completed: {
    lo: "ຂົນສົ່ງສຳເລັດແລ້ວ",
    en: "Completed",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    icon: CheckCircle2Icon,
  },
  closed: {
    lo: "ປິດລາຍການ",
    en: "Closed",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400",
    icon: CheckCircle2Icon,
  },
  cancelled: {
    lo: "ຍົກເລີກ",
    en: "Cancelled",
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400",
    icon: XIcon,
  },
  pending_stockyard_assignment: {
    lo: "ລໍຖ້າກຳນົດສາງ",
    en: "Needs Stockyard",
    cls: "bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400",
    icon: AlertTriangleIcon,
  },
  flagged: {
    lo: "ຕ້ອງກວດສອບ",
    en: "Flagged",
    cls: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
    icon: AlertTriangleIcon,
  },
};

const WIM_VARIANCE_THRESHOLD = 5.0;

/* ── Mock E-Permit / Movement Order data (Form Integration) ── */
interface EPermitRecord {
  id: string;
  company: string;
  // Stable identity for company matching — the permit's stored company NAME
  // string drifts from the master (ບ/ສ vs ບໍລິສັດ, spelling), so eligibility
  // matches on TIN / id, not the name.
  companyTin?: string;
  companyId?: number | null;
  movementDocumentCompany?: string;
  movementDocumentCompanyTin?: string;
  movementDocumentMineral?: string;
  movementDocumentOriginMine?: string;
  mineral: string;
  originMine: string;
  salesRef: string;
  declaredWeight: number;
  checkpointId: string;
}

type ManifestVehicleSource = "own_company" | "transport_company";

interface TransportCompanyOption {
  id: number;
  nameLao?: string | null;
  nameEnglish?: string | null;
  nameEn?: string | null;
  concessionName?: string | null;
  tin?: string | null;
  stage?: string | null;
}

interface TransportManifestConfig {
  manifests: Manifest[];
  epermits: EPermitRecord[];
  fleetVehicles: { plate: string; driver: string; vehicleType: string }[];
  minerals: string[];
  companies: string[];
  checkpoints: any[];
  wimStations: any[];
}

const MANIFEST_QUERY_KEY = ["/api/transport-manifests"] as const;
const TRANSPORT_MANIFEST_LIST_PATH = "/transport-manifest";
const TRANSPORT_MANIFEST_CREATE_PATH = "/transport-manifest/create";
const TRANSPORT_MANIFEST_DETAIL_PREFIX = "/transport-manifest/";

function getTransportManifestDetailPath(id: string) {
  return `${TRANSPORT_MANIFEST_DETAIL_PREFIX}${encodeURIComponent(id)}`;
}

function getTransportManifestRouteState(location: string): {
  routePath: string;
  createRoute: boolean;
  detailId: string | null;
} {
  const routePath = location.split(/[?#]/)[0] || TRANSPORT_MANIFEST_LIST_PATH;
  if (routePath === TRANSPORT_MANIFEST_CREATE_PATH) {
    return { routePath, createRoute: true, detailId: null };
  }
  if (routePath.startsWith(TRANSPORT_MANIFEST_DETAIL_PREFIX)) {
    const encodedId = routePath.slice(TRANSPORT_MANIFEST_DETAIL_PREFIX.length);
    if (encodedId) {
      try {
        return {
          routePath,
          createRoute: false,
          detailId: decodeURIComponent(encodedId),
        };
      } catch {
        return { routePath, createRoute: false, detailId: encodedId };
      }
    }
  }
  return { routePath, createRoute: false, detailId: null };
}

// Stable empty-array fallback for the manifests query. Using an inline
// `= []` default in the destructuring would create a NEW array reference
// on every render while `data` is undefined (loading/refetch), which makes
// the `useEffect(..., [dbManifests])` mirror below re-fire every render and
// trip React's "Maximum update depth exceeded" guard. A module-level
// constant keeps the reference identity stable across renders.
const EMPTY_MANIFESTS: Manifest[] = [];

function asNumberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeManifestStatus(value: unknown): ManifestStatus {
  const s = String(value || "pending_review") as ManifestStatus;
  return STATUS_CONFIG[s] ? s : "pending_review";
}

function mapDbManifest(row: any): Manifest {
  return {
    id: String(row.id ?? ""),
    company: String(row.company ?? ""),
    mineral: String(row.mineral ?? ""),
    plate: String(row.plate ?? ""),
    driver: String(row.driver ?? ""),
    vehicleType: String(row.vehicle_type ?? row.vehicleType ?? "ລົດບັນທຸກ"),
    declaredWeight: Number(row.declared_weight ?? row.declaredWeight ?? 0) || 0,
    actualWeight: asNumberOrNull(row.actual_weight ?? row.actualWeight),
    wimStation: row.wim_station ?? row.wimStation ?? null,
    wimTime: row.wim_time ?? row.wimTime ?? null,
    originMine: String(row.origin ?? row.originMine ?? ""),
    checkpointId: String(row.checkpoint_id ?? row.checkpointId ?? ""),
    status: normalizeManifestStatus(row.status),
    ePermitRef: String(row.e_permit_ref ?? row.ePermitRef ?? row.permit_id ?? ""),
    salesRef: String(row.sales_ref ?? row.salesRef ?? row.sales_declaration_id ?? ""),
    taxRisRef: String(row.tax_ris_ref ?? row.taxRisRef ?? ""),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
    notes: String(row.notes ?? ""),
    issuedBy: String(row.issued_by ?? row.issuedBy ?? ""),
    issuedAt: String(row.issued_at ?? row.issuedAt ?? ""),
    customsRef: String(row.customs_ref ?? row.customsRef ?? ""),
    passedAt: row.passed_at ?? row.passedAt ?? null,
    approvalStatus: row.approval_status ?? row.approvalStatus ?? undefined,
    permitId: row.permit_id ?? row.permitId ?? null,
    calculationId: row.calculation_id ?? row.calculationId ?? null,
    companyId: asNumberOrNull(row.company_id ?? row.companyId),
    companyVehicleId: asNumberOrNull(row.company_vehicle_id ?? row.companyVehicleId),
    vehicleCompanyId: asNumberOrNull(row.vehicle_company_id ?? row.vehicleCompanyId),
    vehicleCompanyName:
      row.vehicle_company_name ?? row.vehicleCompanyName ?? null,
    vehicleCompanyStage:
      row.vehicle_company_stage ?? row.vehicleCompanyStage ?? null,
    vehicleMaxWeightTon: asNumberOrNull(
      row.vehicle_max_weight_ton ?? row.vehicleMaxWeightTon,
    ),
    vehicleDocumentsSnapshot: Array.isArray(
      row.vehicle_documents_snapshot ?? row.vehicleDocumentsSnapshot,
    )
      ? (row.vehicle_documents_snapshot ??
          row.vehicleDocumentsSnapshot) as CompanyVehicleDocumentRow[]
      : [],
    originType: (row.origin_type ?? row.originType ?? "") as Manifest["originType"],
    destinationType: (row.destination_type ?? row.destinationType ?? "") as Manifest["destinationType"],
    stockyardId: asNumberOrNull(row.stockyard_id ?? row.stockyardId),
    zoneId: asNumberOrNull(row.zone_id ?? row.zoneId),
    stockyardTransactionId: asNumberOrNull(
      row.stockyard_transaction_id ?? row.stockyardTransactionId,
    ),
    arrivedAt: row.arrived_at ?? row.arrivedAt ?? null,
    closedAt: row.closed_at ?? row.closedAt ?? null,
    verify:
      row.verify && typeof row.verify === "object" && !Array.isArray(row.verify)
        ? row.verify
        : null,
  };
}

async function readTransportManifests(): Promise<Manifest[]> {
  const res = await fetch("/api/transport-manifests", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Failed to load manifests (${res.status})`);
  }
  const json = await res.json();
  const rows = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json)
      ? json
      : [];
  return rows.map(mapDbManifest);
}

function manifestToApiPayload(m: Manifest): Record<string, unknown> {
  return {
    id: m.id,
    company: m.company,
    mineral: m.mineral,
    plate: m.plate,
    driver: m.driver,
    ePermitRef: m.ePermitRef || m.permitId || undefined,
    permitId: m.permitId || m.ePermitRef || undefined,
    origin: m.originMine,
    destination: m.checkpointId,
    checkpointId: m.checkpointId,
    declaredWeight: m.declaredWeight,
    actualWeight: m.actualWeight,
    status: m.status,
    approvalStatus: m.approvalStatus,
    notes: m.notes,
    originType: m.originType || undefined,
    destinationType: m.destinationType || undefined,
    stockyardId: m.stockyardId ?? undefined,
    zoneId: m.zoneId ?? undefined,
  };
}

async function createTransportManifest(m: Manifest): Promise<Manifest> {
  const res = await fetch("/api/transport-manifests", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(manifestToApiPayload(m)),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error || `Failed to save manifest (${res.status})`);
  }
  return mapDbManifest(await res.json());
}

async function patchTransportManifest(
  id: string,
  patch: Record<string, unknown>,
): Promise<Manifest> {
  const res = await fetch(`/api/transport-manifests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error || `Failed to update manifest (${res.status})`);
  }
  return mapDbManifest(await res.json());
}

async function postManifestLifecycle(
  id: string,
  action: "review" | "mark-arrived" | "close",
  body: Record<string, unknown> = {},
): Promise<Manifest> {
  const res = await fetch(
    `/api/transport-manifests/${encodeURIComponent(id)}/${action}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error || `Manifest ${action} failed (${res.status})`);
  }
  return mapDbManifest(await res.json());
}

async function postManifestInspection(
  id: string,
  payload: ManifestInspectionPayload,
): Promise<unknown> {
  const res = await fetch(
    `/api/transport-manifests/${encodeURIComponent(id)}/inspections`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.message || json?.error || `Inspection submit failed (${res.status})`,
    );
  }
  return json?.data ?? json;
}

async function deleteTransportManifest(id: string): Promise<void> {
  const res = await fetch(`/api/transport-manifests/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok && res.status !== 404) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error || `Failed to delete manifest (${res.status})`);
  }
}

async function readManifestDocumentBundle(
  id: string,
): Promise<ManifestDocumentBundle> {
  const res = await fetch(
    `/api/transport-manifests/${encodeURIComponent(id)}/document-bundle`,
    { credentials: "include" },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.message || json?.error || `Bundle failed (${res.status})`,
    );
  }
  return (json?.data ?? {}) as ManifestDocumentBundle;
}

function getManifestTaxDeclaration(
  detail: Manifest | null | undefined,
  declarations: TaxDeclaration[],
): TaxDeclaration | null {
  if (!detail) return null;
  const direct = declarations.find(
    (d) => d.manifestId === detail.id || d.id === `TAX-${detail.id}`,
  );
  if (direct) return direct;

  return (
    declarations.find(
      (d) =>
        Boolean(detail.permitId || detail.ePermitRef) &&
        (d.permitId === detail.permitId || d.permitId === detail.ePermitRef),
    ) ?? null
  );
}

function buildManifestTaxQrValue(
  detail: Manifest,
  declaration: TaxDeclaration | null,
): string {
  const directRef = String(declaration?.remark || detail.taxRisRef || "").trim();
  if (/^https?:\/\//i.test(directRef)) return directRef;

  return JSON.stringify({
    type: "MTS_MANIFEST_TAX_PAYMENT",
    manifestId: detail.id,
    taxDeclarationId: declaration?.id ?? null,
    calculationId: detail.calculationId ?? null,
    permitId: detail.permitId || detail.ePermitRef || null,
    taxRisRef: directRef || null,
    company: detail.company,
    mineral: detail.mineral,
    amountLak: declaration?.taxAmount ?? null,
    paymentStatus: declaration?.paymentStatus ?? "pending",
  });
}

function getTaxApprovalLabel(status: string | null | undefined, lang: Lang) {
  switch (String(status || "pending_review").toLowerCase()) {
    case "approved":
      return lang === "lo" ? "ອະນຸມັດແລ້ວ" : "Approved";
    case "rejected":
      return lang === "lo" ? "ປະຕິເສດແລ້ວ" : "Rejected";
    default:
      return lang === "lo" ? "ລໍຖ້າກົມພາສີກວດ" : "Pending customs review";
  }
}

function getTaxPaymentLabel(status: string | null | undefined, lang: Lang) {
  switch (String(status || "pending").toLowerCase()) {
    case "paid":
      return lang === "lo" ? "ຊຳລະແລ້ວ" : "Paid";
    case "cancelled":
      return lang === "lo" ? "ຍົກເລີກ" : "Cancelled";
    default:
      return lang === "lo" ? "ລໍຖ້າຊຳລະ" : "Pending payment";
  }
}

function getTaxStatusClass(status: string | null | undefined) {
  switch (String(status || "").toLowerCase()) {
    case "approved":
    case "paid":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "rejected":
    case "cancelled":
      return "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300";
    default:
      return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
  }
}

function getInspectionResultClass(result?: string | null) {
  if (result === "pass") {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
  }
  if (result === "fail") {
    return "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300";
  }
  return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
}

function getInspectionResultLabel(
  result: string | null | undefined,
  lang: Lang,
) {
  if (result === "pass") return lang === "lo" ? "ຜ່ານ" : "Pass";
  if (result === "fail") return lang === "lo" ? "ບໍ່ຜ່ານ" : "Fail";
  return lang === "lo" ? "ລໍຖ້າກວດທວນ" : "Hold";
}

function buildManifestWorkflowSteps(
  detail: Manifest,
  declaration: TaxDeclaration | null,
  latestInspection: CheckpointInspection | null,
): ManifestWorkflowStep[] {
  const manifestApproved = detail.approvalStatus === "approved";
  const manifestRejected = detail.approvalStatus === "rejected";
  const taxApproved = declaration?.approvalStatus === "approved";
  const taxRejected = declaration?.approvalStatus === "rejected";
  const taxPaid = declaration?.paymentStatus === "paid";
  const taxCancelled = declaration?.paymentStatus === "cancelled";
  const inspectionResult = String(latestInspection?.result || "").toLowerCase();
  const inspectionPassed = inspectionResult === "pass";
  const inspectionFailed = inspectionResult === "fail";
  const transportClosed = ["closed", "completed"].includes(detail.status);
  const transportArrived = ["arrived", "checkpoint", "at_wim"].includes(detail.status);

  return [
    {
      key: "company-loads-truck",
      titleLo: "ບໍລິສັດເລືອກລົດ / ເອົາແຮ່ຂຶ້ນລົດ",
      titleEn: "Company loads truck",
      roleLo: "ບໍລິສັດ",
      roleEn: "Company",
      descriptionLo: "ຜູ້ປະກອບການເລືອກລົດ ແລະ ສ້າງ Manifest ສຳລັບການຂົນສົ່ງ",
      descriptionEn: "The company selects the truck and creates the manifest for transport.",
      status: "completed",
      meta: detail.createdAt ? formatLaoDateTime(detail.createdAt) : detail.id,
    },
    {
      key: "manifest-approval",
      titleLo: "ອະນຸມັດ Manifest",
      titleEn: "Manifest approval",
      roleLo: "ເຈົ້າໜ້າທີ່",
      roleEn: "Officer",
      descriptionLo: "ກວດຂໍ້ມູນລົດ, ນ້ຳໜັກ, ໃບອະນຸຍາດ ແລະ ປາຍທາງ",
      descriptionEn: "Review vehicle, weight, permit, and checkpoint routing.",
      status: manifestRejected ? "rejected" : manifestApproved ? "completed" : "active",
      meta: detail.approvalStatus || "pending_review",
    },
    {
      key: "customs-tax-qr",
      titleLo: "ກົມພາສີອອກ QR ໃບແຈ້ງພາສີ",
      titleEn: "Customs tax QR",
      roleLo: "ກົມພາສີ",
      roleEn: "Customs",
      descriptionLo: "ກົມພາສີກວດ ແລະ ອະນຸມັດໃບແຈ້ງພາສີເພື່ອອອກ QR ຊຳລະ",
      descriptionEn: "Customs reviews and approves the tax notice so a payment QR can be issued.",
      status: taxRejected ? "rejected" : taxApproved ? "completed" : declaration ? "active" : "waiting",
      meta: declaration?.id || null,
    },
    {
      key: "company-payment",
      titleLo: "ບໍລິສັດຊຳລະຜ່ານ QR",
      titleEn: "Company payment",
      roleLo: "ບໍລິສັດ",
      roleEn: "Company",
      descriptionLo: "ບໍລິສັດສະແກນ QR ຈ່າຍເງິນ ແລະ ເຈົ້າໜ້າທີ່ verify-payment",
      descriptionEn: "The company scans the QR to pay and officers verify payment.",
      status: taxCancelled || taxRejected ? "rejected" : taxPaid ? "completed" : taxApproved ? "active" : "waiting",
      meta: declaration?.paidAt ? formatLaoDateTime(declaration.paidAt) : declaration?.paymentStatus || null,
    },
    {
      key: "quality-inspection",
      titleLo: "ກວດຄຸນນະພາບແຮ່ກ່ອນຂົນສົ່ງ",
      titleEn: "Quality inspection",
      roleLo: "ກະຊວງການເງິນ / ດ່ານ B",
      roleEn: "MOF / Gate B",
      descriptionLo: "ກວດຄຸນນະພາບແຮ່ທາດ ແລະ ອອກຜົນກວດກ່ອນຂົນສົ່ງ",
      descriptionEn: "Inspect mineral quality and issue the inspection result before transport.",
      status: inspectionFailed ? "rejected" : inspectionPassed ? "completed" : taxPaid ? "active" : "waiting",
      meta: latestInspection?.checkpoint_code || latestInspection?.checkpoint_name || null,
    },
    {
      key: "arrive-close",
      titleLo: "ບັນທຶກມາຮອດ / ປິດ Manifest",
      titleEn: "Arrive / close",
      roleLo: "ດ່ານ / ເຈົ້າໜ້າທີ່",
      roleEn: "Checkpoint / Officer",
      descriptionLo: "ບັນທຶກການມາຮອດດ່ານ ຫຼື ປິດລາຍການເມື່ອຂົນສົ່ງສຳເລັດ",
      descriptionEn: "Record arrival at the checkpoint or close the manifest after transport completes.",
      status: transportClosed ? "completed" : transportArrived || manifestApproved ? "active" : "waiting",
      meta: detail.closedAt || detail.arrivedAt || detail.passedAt || detail.status,
    },
  ];
}

function getManifestWorkflowStepClass(status: ManifestWorkflowStepStatus) {
  switch (status) {
    case "completed":
      return {
        dot: "bg-emerald-500 border-emerald-500 text-white",
        line: "bg-emerald-200 dark:bg-emerald-900/60",
        card: "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/20",
        badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
      };
    case "active":
      return {
        dot: "bg-[#4f46e5] border-[#4f46e5] text-white",
        line: "bg-[#c7d2fe] dark:bg-[#4f46e5]/30",
        card: "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:border-[#4f46e5]/40 dark:bg-[#1e1b4b]/40",
        badge: "bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]",
      };
    case "rejected":
      return {
        dot: "bg-red-500 border-red-500 text-white",
        line: "bg-red-200 dark:bg-red-900/60",
        card: "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/20",
        badge: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
      };
    default:
      return {
        dot: "bg-white dark:bg-[#1a1d2e] border-[#cbd5e1] text-[#94a3b8] dark:bg-[#141625] dark:border-[#334155]",
        line: "bg-[#e2e8f0] dark:bg-[#2d3348]",
        card: "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] dark:border-[#2d3348] dark:bg-[#141625]",
        badge: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
      };
  }
}

function getManifestWorkflowStatusLabel(
  status: ManifestWorkflowStepStatus,
  lang: Lang,
) {
  if (status === "completed") return lang === "lo" ? "ສຳເລັດ" : "Done";
  if (status === "active") return lang === "lo" ? "ກຳລັງດຳເນີນ" : "Active";
  if (status === "rejected") return lang === "lo" ? "ຕິດຂັດ" : "Blocked";
  return lang === "lo" ? "ລໍຖ້າ" : "Waiting";
}

function formatInspectionNumber(value: string | number | null | undefined) {
  const n = Number(value);
  return Number.isFinite(n) ? formatNumber(n) : "-";
}

const QUICK_INSPECTION_ITEM_KEYS = [
  "qr_valid",
  "manifest_approved",
  "plate_matches",
  "driver_matches",
  "cargo_matches",
  "weight_within_tolerance",
  "checkpoint_route_matches",
  "movement_certificate_present",
  "tax_document_present",
] as const;

function buildQuickInspectionItems(result: ManifestInspectionResult) {
  return QUICK_INSPECTION_ITEM_KEYS.map((key) => ({
    key,
    result:
      result === "pass"
        ? ("pass" as const)
        : result === "fail" && key === "cargo_matches"
          ? ("fail" as const)
          : ("na" as const),
  }));
}

function toDateTimeLocalValue(date: Date): string {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function defaultDepartureDateTime() {
  return toDateTimeLocalValue(new Date(Date.now() + 60 * 60 * 1000));
}

function defaultCheckpointDateTime() {
  return toDateTimeLocalValue(new Date(Date.now() + 4 * 60 * 60 * 1000));
}

function vehicleMaxWeightTon(vehicle: CompanyVehicleRow): number {
  const direct = Number(vehicle.maxWeightTon);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const match = String(vehicle.capacity ?? "").match(/(\d+(?:\.\d+)?)/);
  const parsed = match ? Number(match[1]) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function isVehicleActive(vehicle: CompanyVehicleRow): boolean {
  const status = String(vehicle.status ?? "active").trim().toLowerCase();
  return ![
    "inactive",
    "disabled",
    "maintenance",
    "repair",
    "deleted",
    "ສ້ອມແປງ",
  ].includes(status);
}

function vehicleDocsStatus(
  documents: CompanyVehicleDocumentRow[] | undefined,
): "expired" | "expiring_soon" | "ok" | "missing" {
  if (!documents || documents.length === 0) return "missing";
  const now = Date.now();
  const soonMs = 30 * 24 * 60 * 60 * 1000;
  let expiringSoon = false;
  for (const doc of documents) {
    const explicit = String(doc.status ?? "").toLowerCase();
    if (explicit === "expired") return "expired";
    if (explicit === "expiring_soon") expiringSoon = true;
    if (!doc.expiryDate) continue;
    const expiry = new Date(`${String(doc.expiryDate).slice(0, 10)}T23:59:59+07:00`).getTime();
    if (Number.isNaN(expiry)) continue;
    if (expiry < now) return "expired";
    if (expiry - now <= soonMs) expiringSoon = true;
  }
  return expiringSoon ? "expiring_soon" : "ok";
}

function toAllocationVehicle(vehicle: CompanyVehicleRow): ManifestAllocationVehicle {
  return {
    id: Number(vehicle.id),
    plate: String(vehicle.plateNumber ?? vehicle.registrationNumber ?? ""),
    maxWeightTon: vehicleMaxWeightTon(vehicle),
    status: isVehicleActive(vehicle) ? "active" : "inactive",
  };
}

function QrBlock({
  manifest,
  size: sizeProp,
}: {
  manifest: Manifest;
  size?: number;
}) {
  const size = sizeProp ?? 120;
  const value = buildManifestQrValue(manifest);
  return (
    <div className="bg-white dark:bg-[#1a1d2e] p-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] inline-block shrink-0">
      <RealQrCode value={value} size={size} className="block" />
    </div>
  );
}

function WimVarianceBadge({
  declared,
  actual,
  lang,
}: {
  declared: number;
  actual: number | null;
  lang: Lang;
}) {
  if (actual === null)
    return (
      <span className="text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]">
        {lang === "lo" ? "ລໍຖ້າຊັ່ງ" : "Awaiting"}
      </span>
    );
  const rawPct = ((actual - declared) / declared) * 100;
  const isFlagged = Math.abs(rawPct) > WIM_VARIANCE_THRESHOLD;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]">
          ຕົວຈິງ:
        </span>
        <span
          className={`text-[12px] font-bold ${isFlagged ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}
        >
          {formatNumber(actual)}T
        </span>
        <span
          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${isFlagged ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"}`}
        >
          {isFlagged ? `⚠️ +${rawPct.toFixed(1)}%` : `+${rawPct.toFixed(1)}%`}
        </span>
      </div>
    </div>
  );
}

function formatSignedWeightTon(value: number) {
  if (!Number.isFinite(value)) return "-";
  if (value === 0) return "0T";
  const sign = value > 0 ? "+" : "-";
  return `${sign}${formatNumber(Math.abs(value))}T`;
}

function formatWeightDifferencePercent(declared: number, actual: number | null) {
  if (actual === null || !(declared > 0)) return null;
  return ((actual - declared) / declared) * 100;
}

function ManifestWeightFigures({
  declared,
  actual,
  lang,
  lo,
}: {
  declared: number;
  actual: number | null;
  lang: Lang;
  lo: (loStr: string, enStr: string) => string;
}) {
  const difference = actual === null ? null : actual - declared;
  const differencePercent = formatWeightDifferencePercent(declared, actual);
  const isFlagged =
    differencePercent !== null &&
    Math.abs(differencePercent) > WIM_VARIANCE_THRESHOLD;
  const actualLabel =
    actual === null
      ? lang === "lo"
        ? "ລໍຖ້າຊັ່ງ"
        : "Awaiting"
      : `${formatNumber(actual)}T`;
  const differenceLabel =
    difference === null
      ? "-"
      : differencePercent === null
        ? formatSignedWeightTon(difference)
        : `${formatSignedWeightTon(difference)} (${differencePercent > 0 ? "+" : ""}${differencePercent.toFixed(1)}%)`;

  return (
    <div className="grid gap-1 text-[11px] font-['Noto_Sans_Lao','Inter',sans-serif]">
      <div className="grid grid-cols-[72px_1fr] items-center gap-2">
        <span className="text-[#94a3b8]">{lo("ແຈ້ງ", "Declared")}</span>
        <span className="font-semibold text-[#1e293b] dark:text-white tabular-nums">
          {formatNumber(declared)}T
        </span>
      </div>
      <div className="grid grid-cols-[72px_1fr] items-center gap-2">
        <span className="text-[#94a3b8]">{lo("ຊັ່ງ WIM", "WIM")}</span>
        <span
          className={`font-semibold tabular-nums ${
            actual === null
              ? "text-[#94a3b8]"
              : isFlagged
                ? "text-red-600 dark:text-red-400"
                : "text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {actualLabel}
        </span>
      </div>
      <div className="grid grid-cols-[72px_1fr] items-center gap-2">
        <span className="text-[#94a3b8]">{lo("ສ່ວນຕ່າງ", "Difference")}</span>
        <span
          className={`font-semibold tabular-nums ${
            difference === null
              ? "text-[#94a3b8]"
              : isFlagged
                ? "text-red-600 dark:text-red-400"
                : "text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {differenceLabel}
        </span>
      </div>
    </div>
  );
}

export function TransportManifestPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const lo = (loStr: string, enStr: string) => (lang === "lo" ? loStr : enStr);
  const manifestsReadStatus = useReadStatus("manifests");
  const taxDeclarations = useTaxDeclarations();
  const [location, navigate] = useLocation();
  const { routePath, createRoute, detailId: routeDetailId } = useMemo(
    () => getTransportManifestRouteState(location),
    [location],
  );

  // ── License Expiry Alert Sync ──
  const { data: licenses = [] } = useQuery<
    {
      id: number;
      companyName: string;
      status: string;
      licenseTitle: string;
      expiryDate: string;
    }[]
  >({
    queryKey: ["/api/licenses"],
    staleTime: 60_000,
  });
  const { data: pageConfig } = useQuery<TransportManifestConfig | null>({
    queryKey: ["/api/system-config", "transport_manifest_page"],
    queryFn: () =>
      fetchSystemConfig<TransportManifestConfig>("transport_manifest_page"),
    staleTime: 60_000,
  });
  const { data: mineralIconRecords = [] } = useMineralIconRecords();
  const { data: dbManifests = EMPTY_MANIFESTS } = useQuery<
    Manifest[]
  >({
    queryKey: MANIFEST_QUERY_KEY,
    queryFn: readTransportManifests,
    staleTime: 15_000,
  });

  const getCompanyLicenseStatus = (
    company: string,
  ): "expired" | "expiring_soon" | "ok" | "none" => {
    const co = licenses.filter((l) => l.companyName === company);
    if (co.length === 0) return "none";
    if (co.some((l) => l.status === "expired")) return "expired";
    if (co.some((l) => l.status === "expiring_soon")) return "expiring_soon";
    return "ok";
  };

  const [manifests, setManifests] = useState<Manifest[]>([]);

  useEffect(() => {
    setManifests(dbManifests);
  }, [dbManifests]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ManifestStatus | "all">(
    "all",
  );
  const [detailId, setDetailId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [wimSyncId, setWimSyncId] = useState<string | null>(null);
  const {
    data: manifestBundle,
    isLoading: bundleLoading,
    error: bundleError,
  } = useQuery<ManifestDocumentBundle>({
    queryKey: ["/api/transport-manifests", detailId, "document-bundle"],
    queryFn: () => readManifestDocumentBundle(detailId as string),
    enabled: Boolean(detailId),
    staleTime: 15_000,
  });
  const inspectionHistory = manifestBundle?.inspectionHistory ?? [];

  // WIM pre-fetch (in form, before creating)
  const [wimPreFetch, setWimPreFetch] = useState<number | null>(null);
  const [exportDeclId, setExportDeclId] = useState<string | null>(null);
  const [officerName] = useState(() => {
    try {
      return localStorage.getItem("mts_officer_name") || "ທ. ນາຍກ ມີ"; // allowed: offline-capable checkpoint data — no API when in field
    } catch {
      return "ທ. ນາຍກ ມີ";
    }
  });
  const [wimFetching, setWimFetching] = useState(false);
  const [wimFetchStation, setWimFetchStation] = useState("WIM-VTE");
  const [routingBusy, setRoutingBusy] = useState(false);
  const [inspectionForm, setInspectionForm] = useState<ManifestInspectionForm>({
    actualWeight: "",
    plateSeen: "",
    notes: "",
  });
  const [detailRouting, setDetailRouting] = useState<{
    originType: MovementEndpointType | "";
    destinationType: MovementEndpointType | "";
    stockyardId: string;
    zoneId: string;
  }>({
    originType: "",
    destinationType: "",
    stockyardId: "",
    zoneId: "",
  });
  // Per-row checkpoint dropdown — only one open at a time. Stores the
  // truck-row index of the currently-open dropdown, or null when none
  // is open. The dropdown panel is rendered with position:fixed (anchored
  // to checkpointAnchorRect) so it escapes the modal body's overflow
  // clip and the QR/footer buttons can't cover it.
  const [openCheckpointIdx, setOpenCheckpointIdx] = useState<number | null>(
    null,
  );
  const [checkpointAnchorRect, setCheckpointAnchorRect] = useState<{
    top: number;
    left: number;
    width: number;
    bottom: number;
  } | null>(null);
  const checkpointInputRef = useRef<HTMLInputElement | null>(null);
  const checkpointPanelRef = useRef<HTMLDivElement | null>(null);
  // Recompute the anchor rect whenever the dropdown opens. Also re-attach
  // outside-click + scroll/resize close handlers so the dropdown doesn't
  // float over a stale position when the user scrolls the modal body.
  useLayoutEffect(() => {
    if (openCheckpointIdx === null) {
      setCheckpointAnchorRect(null);
      return;
    }
    const updateRect = () => {
      const el = checkpointInputRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setCheckpointAnchorRect({
        top: r.top,
        left: r.left,
        width: r.width,
        bottom: r.bottom,
      });
    };
    updateRect();
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (checkpointInputRef.current?.contains(target)) return;
      if (checkpointPanelRef.current?.contains(target)) return;
      setOpenCheckpointIdx(null);
    };
    const onClose = () => setOpenCheckpointIdx(null);
    document.addEventListener("mousedown", onDocClick);
    // Close on any scroll/resize — recomputing during fast scroll causes
    // a flicker, so we just dismiss it; user can re-open at the new spot.
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onClose, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onClose, true);
    };
  }, [openCheckpointIdx]);
  const [, setStoreVersion] = useState(0);
  // Checkpoint registry — shared with /checkpoint-officer so the truck-row
  // dropdown shows exactly the gates the officer page can act on. Falls
  // back to the legacy system_config list if the API hasn't loaded yet.
  const { data: checkpointOfficerData } = useQuery<any>({
    queryKey: ["/api/transport/checkpoint-officer"],
    staleTime: 60_000,
  });
  const CHECKPOINTS: any[] =
    checkpointOfficerData?.data?.CHECKPOINTS ??
    pageConfig?.checkpoints ??
    [];
  const { data: stockyards = [] } = useQuery<any[]>({
    queryKey: ["/api/stockpiles"],
    queryFn: async () => {
      const res = await fetch("/api/stockpiles", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
    staleTime: 60_000,
  });
  const selectedRoutingStockyardId = detailRouting.stockyardId
    ? Number(detailRouting.stockyardId)
    : null;
  const { data: stockyardZones = [] } = useQuery<any[]>({
    queryKey: ["/api/stockpiles", selectedRoutingStockyardId, "zones"],
    queryFn: async () => {
      const res = await fetch(
        `/api/stockpiles/${selectedRoutingStockyardId}/zones`,
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: !!selectedRoutingStockyardId,
    staleTime: 30_000,
  });
  const configEpermits: any[] = pageConfig?.epermits ?? [];
  // Also fetch real permits from DB to supplement config-based epermits
  const { data: dbPermits = [] } = useQuery<any[]>({
    queryKey: ["/api/permits"],
    queryFn: async () => {
      const res = await fetch("/api/permits", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    },
    staleTime: 30_000,
  });
  // Only e-permits that have been ISSUED (i.e., approved + ready for
  // transport) are eligible to back a manifest. We accept the DB
  // statuses that map to "issued":
  //   - "approved"           — just approved, permit issued
  //   - "in_transit"         — already on the road (creating a 2nd
  //                            manifest for the same permit is rare
  //                            but allowed for split shipments)
  //   - "arrived_checkpoint" — last leg, still has remaining weight
  //                            allowance
  // Excluded: draft, pending_*, rejected, cancelled, completed,
  // exported (final state). Config-side epermits are also filtered by
  // the optional `status` field; if missing, we trust the config row.
  const ISSUED_EPERMIT_STATUSES = useMemo(
    () =>
      new Set(["approved", "in_transit", "arrived_checkpoint", "pending_permit"]),
    [],
  );
  const EPERMITS_LIST: any[] = useMemo(() => {
    const filteredConfig = configEpermits
      .filter((e: any) => {
        const s = String(e?.status || "").toLowerCase();
        return !s || ISSUED_EPERMIT_STATUSES.has(s);
      })
      .map((e: any) => ({
        ...e,
        movementDocumentCompany: String(
          e.movementDocumentCompany ?? e.company ?? "",
        ),
        movementDocumentCompanyTin: String(
          e.movementDocumentCompanyTin ?? e.companyTin ?? "",
        ),
        movementDocumentMineral: String(
          e.movementDocumentMineral ?? e.mineral ?? "",
        ),
        movementDocumentOriginMine: String(
          e.movementDocumentOriginMine ?? e.originMine ?? "",
        ),
      }));
    const seen = new Set(filteredConfig.map((e: any) => e.id));
    const fromDb = dbPermits
      .filter(
        (p: any) =>
          !seen.has(p.id) &&
          ISSUED_EPERMIT_STATUSES.has(
            String(p.status || "").toLowerCase(),
          ),
      )
      .map((p: any) => {
        const movementDocumentCompany = String(
          p.company ?? p.companyName ?? p.company_name ?? "",
        );
        const movementDocumentCompanyTin = String(
          p.companyTin ?? p.company_tin ?? "",
        );
        const movementDocumentMineral = String(p.mineral ?? "");
        const movementDocumentOriginMine = String(
          p.origin ?? p.originMine ?? p.origin_mine ?? p.concession ?? "",
        );
        return {
          id: p.id,
          company: movementDocumentCompany,
          companyTin: movementDocumentCompanyTin,
          companyId: p.companyId ?? p.company_id ?? null,
          movementDocumentCompany,
          movementDocumentCompanyTin,
          movementDocumentMineral,
          movementDocumentOriginMine,
          mineral: movementDocumentMineral,
          originMine: movementDocumentOriginMine,
          salesRef: p.quotaRef || "",
          // permit qty is already on a tonnes scale (manifest weights are tonnes
          // too). Do NOT unit-convert by qty_unit — that column is dirty in real
          // data (gram/oz labels on tonnes-scale values), which would shrink a
          // valid permit to ~0 and drop it from the eligible picker.
          declaredWeight: Number(p.qty) || 0,
          checkpointId: p.destinationCheckpointId || "",
          status: p.status,
          // Carry the signed Movement Certificate scan through so the
          // create + detail panels can preview and download it without
          // re-fetching the permit. Format mirrors SignedDocumentRecord:
          // { url, fileName, mimeType, sizeBytes, uploadedAt }.
          signedDocument: p.signedDocument ?? null,
        };
      });
    return [...filteredConfig, ...fromDb];
  }, [configEpermits, dbPermits, ISSUED_EPERMIT_STATUSES]);

  useEffect(() => {
    const refreshStores = () => setStoreVersion((value) => value + 1);
    void hydrateWalletStore().then(refreshStores);
    const offWallet = subscribeSystemConfigChange(
      WALLET_STORE_KEY,
      refreshStores,
    );
    return () => {
      offWallet();
    };
  }, []);

  useEffect(() => {
    if (!detailId) return;
    // Flag-as-read when the user opens the detail drawer. Moved here
    // from the row-click handler so we only consume the unread state
    // when the manifest is actually viewed, not just hovered/checked.
    if (!manifestsReadStatus.isRead(detailId)) {
      manifestsReadStatus.markRead(detailId);
    }
    const opened = manifests.find((m) => m.id === detailId);
    if (opened && opened.actualWeight === null) {
      const timer = setTimeout(() => handleWimSync(detailId), 600);
      return () => clearTimeout(timer);
    }
    return;
  }, [detailId]);

  const handlePrintManifest = useCallback(
    (manifestId: string) => {
      const m = manifests.find((x) => x.id === manifestId);
      if (!m) return;
      const win = window.open("", "_blank", "width=600,height=800");
      if (!win) return;
      const tripNumber = formatManifestTripNumber(m, manifests);
      const qrValue = buildManifestQrValue(m);
      const qrSvg = renderQrSvgMarkup(qrValue, 132);
      const manifestVerifyUrl = m.verify?.manifest?.url || "";
      win.document
        .write(`<!DOCTYPE html><html><head><title>QR Manifest — ${tripNumber}</title>
    <style>body{font-family:sans-serif;padding:32px;max-width:480px;margin:auto}
    h2{font-size:18px;margin-bottom:4px}h3{font-size:14px;color:#4f46e5;margin-bottom:16px}
    table{width:100%;border-collapse:collapse;margin-bottom:16px}
    td{padding:6px 8px;border:1px solid #e2e8f0;font-size:13px}
    td:first-child{font-weight:600;color:#64748b;width:140px}
    .qr{text-align:center;margin:24px 0}.badge{display:inline-block;padding:2px 10px;
    border-radius:9999px;background:#eef2ff;color:#4f46e5;font-size:12px;font-weight:700}
    @media print{button{display:none}}</style></head><body>
    <h2>QR Transport Manifest</h2><h3 class="badge">${tripNumber}</h3>
    <table><tr><td>Company</td><td>${escapeManifestQrHtml(m.company)}</td></tr>
    <tr><td>Manifest ID</td><td>${escapeManifestQrHtml(m.id)}</td></tr>
    <tr><td>Mineral</td><td>${escapeManifestQrHtml(m.mineral)}</td></tr>
    <tr><td>Plate No.</td><td>${escapeManifestQrHtml(m.plate)}</td></tr>
    <tr><td>Driver</td><td>${escapeManifestQrHtml(m.driver)}</td></tr>
    <tr><td>Declared Wt</td><td>${formatNumber(m.declaredWeight)} T</td></tr>
    ${m.actualWeight != null ? `<tr><td>WIM Weight</td><td>${formatNumber(m.actualWeight)} T</td></tr>` : ""}
    <tr><td>E-Permit Ref</td><td>${escapeManifestQrHtml(m.ePermitRef || "—")}</td></tr>
    <tr><td>Status</td><td>${escapeManifestQrHtml(m.status)}</td></tr>
    <tr><td>Checkpoint</td><td>${escapeManifestQrHtml(m.checkpointId)}</td></tr></table>
    <div class="qr">${qrSvg}</div>
    <p style="text-align:center;font-size:11px;color:#94a3b8;">Scan QR to verify — Generated by MTS</p>
    ${
      manifestVerifyUrl
        ? `<p style="text-align:center;font-size:10px;word-break:break-all;color:#64748b;">${escapeManifestQrHtml(manifestVerifyUrl)}</p>`
        : ""
    }
    <script>window.onload=function(){window.print();}<\/script></body></html>`);
      win.document.close();
    },
    [manifests],
  );

  type TruckRow = {
    rowId: string;
    companyVehicleId: string;
    plate: string;
    driver: string;
    driverPhone: string;
    vehicleType: string;
    declaredWeight: string;
    maxWeightTon: string;
    documents: CompanyVehicleDocumentRow[];
    /** ທີ່ຢູ່ຕົ້ນທາງ — ບ່ອນກຳເນີດ ຂອງ shipment ສະເພາະ truck ນີ້.
     *  Default ຈາກ permit.originMine ເມື່ອເລືອກ permit. */
    originLocation: string;
    /** ດ່ານປາຍທາງ — ດ່ານທີ່ truck ຈະຜ່ານ. ແຍກຕໍ່ truck ເພາະ
     *  shipment ດຽວກັນ ອາດໃຊ້ດ່ານຕ່າງກັນ. */
    checkpointId: string;
    scheduledDepartureAt: string;
    expectedCheckpointAt: string;
  };
  type NewFormData = {
    // Step 1 — company + permit
    company: string;
    companyTin: string;
    mineral: string;
    originMine: string;
    ePermitRef: string;
    salesRef: string;
    taxRisRef: string;
    shipmentRoundWeight: string;
    vehicleSources: ManifestVehicleSource[];
    transportCompanyId: string;
    // Step 2 — trucks (1+ rows; admin enters per-truck weight)
    trucks: TruckRow[];
    // Step 3 — destination + notes
    checkpointId: string;
    notes: string;
  };
  const newTruckRow = (defaults: Partial<TruckRow> = {}): TruckRow => ({
    rowId: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    companyVehicleId: defaults.companyVehicleId ?? "",
    plate: defaults.plate ?? "",
    driver: defaults.driver ?? "",
    driverPhone: defaults.driverPhone ?? "",
    vehicleType: defaults.vehicleType ?? "",
    declaredWeight: defaults.declaredWeight ?? "",
    maxWeightTon: defaults.maxWeightTon ?? "",
    documents: defaults.documents ?? [],
    originLocation: defaults.originLocation ?? "",
    checkpointId: defaults.checkpointId ?? "",
    scheduledDepartureAt: defaults.scheduledDepartureAt ?? defaultDepartureDateTime(),
    expectedCheckpointAt: defaults.expectedCheckpointAt ?? defaultCheckpointDateTime(),
  });
  const vehicleTruckFields = (
    vehicle: CompanyVehicleRow | undefined,
  ): Partial<TruckRow> => ({
    companyVehicleId: vehicle ? String(vehicle.id) : "",
    plate: String(vehicle?.plateNumber ?? vehicle?.registrationNumber ?? ""),
    driver: String(vehicle?.driver ?? ""),
    driverPhone: String(vehicle?.driverPhone ?? ""),
    vehicleType:
      [vehicle?.brand, vehicle?.model].filter(Boolean).join(" ") ||
      String(vehicle?.name ?? vehicle?.category ?? "truck"),
    maxWeightTon: String(vehicle ? vehicleMaxWeightTon(vehicle) : ""),
    documents: vehicle?.documents ?? [],
  });
  const EMPTY_FORM: NewFormData = {
    company: "",
    companyTin: "",
    mineral: "",
    originMine: "",
    ePermitRef: "",
    salesRef: "",
    taxRisRef: "",
    shipmentRoundWeight: "",
    vehicleSources: ["own_company"],
    transportCompanyId: "",
    trucks: [newTruckRow()],
    checkpointId: "",
    notes: "",
  };
  const clearTruckVehicleSelection = (truck: TruckRow): TruckRow => ({
    ...truck,
    companyVehicleId: "",
    plate: "",
    driver: "",
    driverPhone: "",
    vehicleType: "",
    declaredWeight: "",
    maxWeightTon: "",
    documents: [],
  });
  const [newForm, setNewForm] = useState<NewFormData>(EMPTY_FORM);

  const openCreatePage = useCallback(() => {
    setWimPreFetch(null);
    setNewForm(EMPTY_FORM);
    setDetailId(null);
    setCreateOpen(true);
    navigate(TRANSPORT_MANIFEST_CREATE_PATH);
  }, [navigate, EMPTY_FORM]);

  const openDetailPage = useCallback(
    (id: string) => {
      setCreateOpen(false);
      setDetailId(id);
      navigate(getTransportManifestDetailPath(id));
    },
    [navigate],
  );

  const closeDetailPage = useCallback(() => {
    setDetailId(null);
    navigate(TRANSPORT_MANIFEST_LIST_PATH);
  }, [navigate]);

  useEffect(() => {
    if (createRoute) {
      setDetailId(null);
      setCreateOpen(true);
      return;
    }
    if (routeDetailId) {
      setCreateOpen(false);
      setDetailId(routeDetailId);
      return;
    }
    setCreateOpen(false);
    setDetailId(null);
  }, [createRoute, routeDetailId]);

  // Has the user actually typed anything? Used by the cancel guard
  // so a pristine close doesn't bother them. Compares against the
  // empty-form snapshot so adding/removing a truck row, picking a
  // permit, picking a company etc. all count as "dirty".
  const isCreateDirty = useMemo(() => {
    if (newForm.company) return true;
    if (newForm.mineral) return true;
    if (newForm.originMine) return true;
    if (newForm.ePermitRef) return true;
    if (newForm.salesRef) return true;
    if (newForm.taxRisRef) return true;
    if (newForm.checkpointId) return true;
    if (newForm.notes?.trim()) return true;
    // Trucks: ≠ 1 row OR row has any user input.
    if (newForm.trucks.length !== 1) return true;
    const t = newForm.trucks[0];
    if (!t) return false;
    return Boolean(
      t.plate ||
        t.declaredWeight ||
        t.driver ||
        t.vehicleType ||
        t.originLocation ||
        t.checkpointId,
    );
  }, [newForm]);

  // Pending exit intent — drives the unsaved-changes modal. Set when
  // the user tries to leave a dirty form (back/cancel button OR
  // clicking a sidebar link). On confirm we execute the captured
  // intent; on cancel we clear it and keep the user in the form.
  type PendingExit =
    | { type: "close" }
    | { type: "nav"; href: string }
    | null;
  const [pendingExit, setPendingExit] = useState<PendingExit>(null);

  // Guarded close — surfaces the custom modal when dirty so the
  // back/cancel button gets the same chrome as a stray sidebar click.
  const closeCreateGuarded = useCallback(() => {
    if (!isCreateDirty) {
      setCreateOpen(false);
      setNewForm(EMPTY_FORM);
      navigate(TRANSPORT_MANIFEST_LIST_PATH);
      return;
    }
    setPendingExit({ type: "close" });
  }, [EMPTY_FORM, isCreateDirty, navigate]);

  // Reset WIM pre-fetch on dialog close
  useEffect(() => {
    if (!createOpen) {
      setWimPreFetch(null);
    }
  }, [createOpen]);

  // Browser-level beforeunload — only while the form is open + dirty.
  useEffect(() => {
    if (!createOpen || !isCreateDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [createOpen, isCreateDirty]);

  // In-app nav guard — capture-phase click listener walks up to find
  // an ancestor <a href="/..."> (covers wouter <Link>) and intercepts
  // navigation when the create form is open + dirty. Stashes the
  // target href in pendingExit so the custom modal can confirm.
  useEffect(() => {
    if (!createOpen || !isCreateDirty) return;
    const handler = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      let el = e.target as HTMLElement | null;
      while (el && el !== document.body) {
        if (el.tagName === "A") {
          const a = el as HTMLAnchorElement;
          const href = a.getAttribute("href");
          const hrefPath = href?.split(/[?#]/)[0];
          if (href && href.startsWith("/") && hrefPath !== routePath) {
            e.preventDefault();
            e.stopPropagation();
            setPendingExit({ type: "nav", href });
            return;
          }
        }
        el = el.parentElement;
      }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [createOpen, isCreateDirty, routePath]);

  // WIM pre-fetch handler (simulate real-time API call). Uses the
  // FIRST truck's weight as the simulated declared value — the live
  // panel below this preview can be re-run per-truck if needed in a
  // future revision.
  const handleWimPreFetch = useCallback(() => {
    const firstTruckWeight = parseFloat(
      newForm.trucks[0]?.declaredWeight ?? "",
    );
    if (!firstTruckWeight || isNaN(firstTruckWeight)) {
      toast({
        title: lo("ຕ້ອງໃສ່ນ້ຳໜັກລົດທີ 1 ກ່ອນ", "Enter Truck #1 weight first"),
        variant: "destructive",
      });
      return;
    }
    setWimFetching(true);
    setWimPreFetch(null);
    setTimeout(() => {
      const noise = (Math.random() - 0.35) * 3.5;
      const fetched = Math.round((firstTruckWeight + noise) * 10) / 10;
      setWimPreFetch(fetched);
      setWimFetching(false);
    }, 1400);
  }, [newForm.trucks, toast, lo]);

  // ── Permit usage helpers ─────────────────────────────────────────
  // Compute how much of a permit's declared weight has already been
  // consumed by manifests. Excluded: `flagged` (needs re-investigation, not
  // committed) and `cancelled`/`rejected` (P2#17: a rejected truck released its
  // allocation — counting it falsely inflated used weight and blocked re-issue).
  // Used for both the permit-dropdown filter and the live "ຍອດເຫຼືອ" indicator.
  const permitUsedWeight = useCallback(
    (permitId: string): number =>
      manifests
        .filter(
          (m) =>
            m.ePermitRef === permitId &&
            !["flagged", "cancelled", "rejected"].includes(String(m.status)),
        )
        .reduce((s, m) => s + (Number(m.declaredWeight) || 0), 0),
    [manifests],
  );
  const permitRemainingWeight = useCallback(
    (permit: EPermitRecord): number =>
      Math.max(
        0,
        (Number(permit.declaredWeight) || 0) - permitUsedWeight(permit.id),
      ),
    [permitUsedWeight],
  );

  // Permits available for transport. Permit is the source of truth for company
  // and mineral, so the create form intentionally does not require selecting a
  // company first.
  const eligiblePermits = useMemo(() => {
    return EPERMITS_LIST.filter((ep: any) => {
      const rem = permitRemainingWeight(ep as EPermitRecord);
      if (rem <= 0) return false;
      return true;
    });
  }, [EPERMITS_LIST, permitRemainingWeight]);

  // Live remaining weight on the currently selected permit, used by
  // truck-row inputs as the upper bound + by the indicator strip.
  const selectedPermit = useMemo(() => {
    if (!newForm.ePermitRef) return null;
    return (
      EPERMITS_LIST.find((p: any) => p.id === newForm.ePermitRef) ?? null
    );
  }, [EPERMITS_LIST, newForm.ePermitRef]);

  const selectedPermitTotal = Number(selectedPermit?.declaredWeight) || 0;
  const selectedPermitUsedExternal = useMemo(
    () => (selectedPermit ? permitUsedWeight(selectedPermit.id) : 0),
    [selectedPermit, permitUsedWeight],
  );
  const selectedPermitRemainingBeforeDraft = Math.max(
    0,
    selectedPermitTotal - selectedPermitUsedExternal,
  );
  const shipmentRoundWeightValue = Number(newForm.shipmentRoundWeight);
  const shipmentRoundWeightExceedsPermit =
    Boolean(selectedPermit) &&
    Number.isFinite(shipmentRoundWeightValue) &&
    shipmentRoundWeightValue > selectedPermitRemainingBeforeDraft;
  const trucksDraftTotal = useMemo(
    () =>
      newForm.trucks.reduce(
        (s, t) => s + (parseFloat(t.declaredWeight) || 0),
        0,
      ),
    [newForm.trucks],
  );
  const selectedPermitRemainingForDraft = Math.max(
    0,
    selectedPermitTotal - selectedPermitUsedExternal - trucksDraftTotal,
  );
  const selectedPermitCompanyId = Number(selectedPermit?.companyId ?? 0);
  const { data: transportCompaniesRaw = [] } = useQuery<TransportCompanyOption[]>({
    queryKey: ["/api/companies", "transport_company"],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: "1",
        pageSize: "100",
        stage: "transport_company",
      });
      const res = await fetch(`/api/companies?${params}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      const rows = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
      return rows as TransportCompanyOption[];
    },
    enabled: createOpen || createRoute,
    staleTime: 60_000,
  });
  const transportCompanies = useMemo(
    () =>
      transportCompaniesRaw.filter(
        (company) =>
          Number(company.id) > 0 &&
          String(company.stage ?? "").trim().toLowerCase() === "transport_company",
      ),
    [transportCompaniesRaw],
  );
  const selectedTransportCompanyId = Number(newForm.transportCompanyId);
  const usesOwnCompanyVehicles =
    newForm.vehicleSources.includes("own_company");
  const usesTransportCompanyVehicles =
    newForm.vehicleSources.includes("transport_company");
  const ownCompanyVehiclesQuery = useQuery<CompanyVehicleRow[]>({
    queryKey: [
      "/api/company-vehicles",
      "own_company",
      selectedPermitCompanyId,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        companyId: String(selectedPermitCompanyId),
      });
      const res = await fetch(`/api/company-vehicles?${params}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled:
      usesOwnCompanyVehicles &&
      Number.isFinite(selectedPermitCompanyId) &&
      selectedPermitCompanyId > 0,
    staleTime: 30_000,
  });
  const ownCompanyVehicles = ownCompanyVehiclesQuery.data ?? [];
  const transportProviderVehiclesQuery = useQuery<CompanyVehicleRow[]>({
    queryKey: [
      "/api/company-vehicles",
      "transport_company",
      selectedTransportCompanyId,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        companyId: String(selectedTransportCompanyId),
      });
      const res = await fetch(`/api/company-vehicles?${params}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled:
      usesTransportCompanyVehicles &&
      Number.isFinite(selectedTransportCompanyId) &&
      selectedTransportCompanyId > 0,
    staleTime: 30_000,
  });
  const transportProviderVehicles = transportProviderVehiclesQuery.data ?? [];
  const activeCompanyVehicles = useMemo(
    () => {
      const seen = new Set<number>();
      return [...ownCompanyVehicles, ...transportProviderVehicles]
        .filter((vehicle) => Number(vehicle.id) > 0)
        .filter(isVehicleActive)
        .filter((vehicle) => {
          const id = Number(vehicle.id);
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });
    },
    [ownCompanyVehicles, transportProviderVehicles],
  );
  const activeVehicleById = useMemo(
    () =>
      new Map(
        activeCompanyVehicles.map((vehicle) => [Number(vehicle.id), vehicle]),
      ),
    [activeCompanyVehicles],
  );
  const previouslyUsedTransportVehicles = useMemo(() => {
    if (!newForm.company || activeVehicleById.size === 0) return [];
    const seen = new Set<number>();
    return manifests
      .slice()
      .sort(
        (a, b) =>
          Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""),
      )
      .filter((manifest) => {
        const vehicleId = Number(manifest.companyVehicleId);
        if (!Number.isFinite(vehicleId) || vehicleId <= 0) return false;
        if (seen.has(vehicleId)) return false;
        const samePermit =
          selectedPermit?.id &&
          (manifest.ePermitRef === selectedPermit.id ||
            manifest.permitId === selectedPermit.id);
        const sameCompany = manifest.company === newForm.company;
        if (!samePermit && !sameCompany) return false;
        if (!activeVehicleById.has(vehicleId)) return false;
        seen.add(vehicleId);
        return true;
      })
      .map((manifest) => activeVehicleById.get(Number(manifest.companyVehicleId)))
      .filter((vehicle): vehicle is CompanyVehicleRow => Boolean(vehicle));
  }, [activeVehicleById, manifests, newForm.company, selectedPermit]);
  const handleVehicleSourceToggle = useCallback(
    (vehicleSource: ManifestVehicleSource) => {
      setNewForm((prev) => ({
        ...prev,
        ...(() => {
          const hasSource = prev.vehicleSources.includes(vehicleSource);
          const vehicleSources = hasSource
            ? prev.vehicleSources.filter((source) => source !== vehicleSource)
            : [...prev.vehicleSources, vehicleSource];
          if (vehicleSources.length === 0) return {};
          return {
            vehicleSources,
            transportCompanyId: vehicleSources.includes("transport_company")
              ? prev.transportCompanyId
              : "",
            trucks: hasSource
              ? prev.trucks.map(clearTruckVehicleSelection)
              : prev.trucks,
          };
        })(),
      }));
    },
    [clearTruckVehicleSelection],
  );
  const handleTransportCompanyChange = useCallback(
    (transportCompanyId: string) => {
      setNewForm((prev) => ({
        ...prev,
        transportCompanyId,
        trucks: prev.trucks.map(clearTruckVehicleSelection),
      }));
    },
    [clearTruckVehicleSelection],
  );
  const checkpointQueueAvailabilityRequests = useMemo(
    () => buildCheckpointQueueAvailabilityRequests(newForm.trucks),
    [newForm.trucks],
  );
  const checkpointQueueAvailabilityResults = useQueries({
    queries: checkpointQueueAvailabilityRequests.map((request) => ({
      queryKey: [
        "/api/checkpoint-queue/availability",
        request.checkpointId,
        request.serviceDate,
      ],
      queryFn: () =>
        fetchCheckpointQueueAvailability(request.checkpointId, request.serviceDate),
      staleTime: 10_000,
    })),
  });
  const checkpointQueueAvailabilityItems = useMemo(
    () =>
      checkpointQueueAvailabilityRequests.map((request, index) => ({
        request,
        availability:
          (checkpointQueueAvailabilityResults[index]?.data ??
            null) as CheckpointQueueAvailability | null,
        isLoading: checkpointQueueAvailabilityResults[index]?.isLoading ?? false,
        isError: checkpointQueueAvailabilityResults[index]?.isError ?? false,
      })),
    [checkpointQueueAvailabilityRequests, checkpointQueueAvailabilityResults],
  );

  // E-Permit auto-fill from selected MO. Trucks are NOT pre-filled —
  // admin picks plate + per-truck weight in the truck-row builder.
  const handleEPermitSelect = useCallback(
    (ep: EPermitRecord) => {
      const remaining = permitRemainingWeight(ep);
      setNewForm((prev) => ({
        ...prev,
        company: ep.company,
        companyTin: ep.companyTin ?? prev.companyTin,
        mineral: ep.mineral,
        originMine: ep.originMine,
        salesRef: ep.salesRef,
        ePermitRef: ep.id,
        checkpointId: ep.checkpointId,
        shipmentRoundWeight: remaining > 0 ? String(Number(remaining.toFixed(2))) : "",
        vehicleSources: ["own_company"],
        transportCompanyId: "",
        trucks: [
          newTruckRow({
            originLocation: ep.originMine || "",
            checkpointId: ep.checkpointId || "",
          }),
        ],
      }));
      setWimPreFetch(null);
      toast({
        variant: "success",
        title: lo("ດຶງຂໍ້ມູນ E-Permit ສຳເລັດ", "E-Permit data loaded"),
        description: ep.id,
      });
    },
    [permitRemainingWeight, toast, lo],
  );

  const usePreviouslyUsedTransportVehicles = useCallback(() => {
    if (previouslyUsedTransportVehicles.length === 0) {
      toast({
        title: lo(
          "ບໍ່ພົບລົດທີ່ເຄີຍໃຊ້",
          "No previously used vehicles found",
        ),
        description: lo(
          "ກະລຸນາເລືອກແຫຼ່ງລົດ ຫຼື ບໍລິສັດຂົນສົ່ງກ່ອນ",
          "Choose vehicle sources or a transport company first",
        ),
      });
      return;
    }
    setNewForm((prev) => ({
      ...prev,
      trucks: previouslyUsedTransportVehicles.map((vehicle) =>
        newTruckRow({
          ...vehicleTruckFields(vehicle),
          declaredWeight: "",
          originLocation: prev.originMine || "",
          checkpointId: prev.checkpointId || "",
        }),
      ),
    }));
    toast({
      variant: "success",
      title: lo(
        "ດຶງລົດທີ່ເຄີຍໃຊ້ແລ້ວ",
        "Previous vehicles loaded",
      ),
      description: `${previouslyUsedTransportVehicles.length} ${lo("ລົດ", "vehicles")}`,
    });
  }, [lo, previouslyUsedTransportVehicles, toast]);

  const autoAssignSelectedVehicles = useCallback(() => {
    const shipmentRoundWeight = Number(newForm.shipmentRoundWeight);
    if (!Number.isFinite(shipmentRoundWeight) || shipmentRoundWeight <= 0) {
      toast({
        title: lo(
          "ກະລຸນາລະບຸນ້ຳໜັກທີ່ຈະຂົນຮອບນີ້",
          "Enter the shipment round weight",
        ),
        variant: "destructive",
      });
      return;
    }

    const selectedVehicleRows = newForm.trucks
      .map((truck, index) => ({
        index,
        companyVehicleId: Number(truck.companyVehicleId),
      }))
      .filter(
        (row) =>
          Number.isFinite(row.companyVehicleId) && row.companyVehicleId > 0,
      );

    if (selectedVehicleRows.length === 0) {
      toast({
        title: lo("ກະລຸນາເລືອກລົດກ່ອນ", "Select vehicles first"),
        description: lo(
          "ເພີ່ມແຖວລົດ ແລ້ວເລືອກລົດຈາກບໍລິສັດກ່ອນກົດ Auto Assign",
          "Add truck rows and select company vehicles before Auto Assign",
        ),
        variant: "destructive",
      });
      return;
    }

    const seenVehicleIds = new Set<number>();
    const duplicateVehicle = selectedVehicleRows.find((row) => {
      if (seenVehicleIds.has(row.companyVehicleId)) return true;
      seenVehicleIds.add(row.companyVehicleId);
      return false;
    });
    if (duplicateVehicle) {
      toast({
        title: lo("ຫ້າມເລືອກລົດຊ້ຳ", "Duplicate vehicle selected"),
        description: lo(
          `ລົດແຖວທີ ${duplicateVehicle.index + 1} ເລືອກຊ້ຳກັບແຖວອື່ນ`,
          `Truck row #${duplicateVehicle.index + 1} uses a vehicle already selected`,
        ),
        variant: "destructive",
      });
      return;
    }

    const vehiclesById = new Map(
      activeCompanyVehicles.map((vehicle) => [Number(vehicle.id), vehicle]),
    );
    const selectedVehicles = selectedVehicleRows
      .map((row) => vehiclesById.get(row.companyVehicleId))
      .filter((vehicle): vehicle is CompanyVehicleRow => Boolean(vehicle));

    if (selectedVehicles.length !== selectedVehicleRows.length) {
      toast({
        title: lo(
          "ບໍ່ພົບຂໍ້ມູນລົດທີ່ເລືອກ",
          "Selected vehicle data not found",
        ),
        variant: "destructive",
      });
      return;
    }

    const allocations = allocateShipmentWeightAcrossSelectedVehicles(
      selectedVehicles.map(toAllocationVehicle),
      shipmentRoundWeight,
    );
    const assignedTotal = Math.round(
      allocations.reduce((sum, item) => sum + item.declaredWeight, 0) * 100,
    ) / 100;
    const requestedTotal = Math.round(shipmentRoundWeight * 100) / 100;

    if (assignedTotal !== requestedTotal) {
      toast({
        title: lo(
          "ຄວາມຈຸລົດທີ່ເລືອກບໍ່ພໍ",
          "Selected vehicle capacity is not enough",
        ),
        description: `${formatNumber(assignedTotal)}T / ${formatNumber(requestedTotal)}T`,
        variant: "destructive",
      });
      return;
    }

    const allocationByVehicleId = new Map(
      allocations.map((allocation) => [
        allocation.companyVehicleId,
        allocation.declaredWeight,
      ]),
    );

    setNewForm((prev) => ({
      ...prev,
      trucks: prev.trucks.map((truck) => {
        const companyVehicleId = Number(truck.companyVehicleId);
        if (!Number.isFinite(companyVehicleId) || companyVehicleId <= 0) {
          return truck;
        }

        const declaredWeight = allocationByVehicleId.get(companyVehicleId);
        if (declaredWeight == null) return truck;

        return {
          ...truck,
          declaredWeight: String(Number(declaredWeight.toFixed(2))),
        };
      }),
    }));

    toast({
      variant: "success",
      title: lo(
        "ແບ່ງນ້ຳໜັກໃຫ້ລົດທີ່ເລືອກແລ້ວ",
        "Auto assigned selected cars",
      ),
      description: `${selectedVehicleRows.length} ${lo("ລົດ", "cars")} · ${formatNumber(requestedTotal)}T`,
    });
  }, [
    activeCompanyVehicles,
    lo,
    newForm.shipmentRoundWeight,
    newForm.trucks,
    toast,
  ]);

  // Auto-open the create form + prefill when arriving from /e-permit's
  // "ອອກໃບຂົນສົ່ງ" action. The e-permit row/detail buttons navigate
  // here with `?createFromPermit=PERMIT_ID`; we look the permit up
  // in EPERMITS_LIST, run the same autofill that handleEPermitSelect
  // does manually, then strip the query param so a browser refresh
  // doesn't re-fire the prefill. We use a ref so the effect only runs
  // ONCE per unique permitId — without it, EPERMITS_LIST mutations
  // from later API refreshes would keep retrying.
  const autoCreateRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const permitId = params.get("createFromPermit");
    if (!permitId) return;
    if (!createRoute) {
      navigate(
        `${TRANSPORT_MANIFEST_CREATE_PATH}?createFromPermit=${encodeURIComponent(
          permitId,
        )}`,
        { replace: true },
      );
      return;
    }
    if (autoCreateRef.current === permitId) return;
    if (EPERMITS_LIST.length === 0) return; // wait for permits to load
    const ep = EPERMITS_LIST.find((p: any) => p.id === permitId);
    if (!ep) return;
    autoCreateRef.current = permitId;
    setCreateOpen(true);
    handleEPermitSelect(ep as EPermitRecord);
    // Strip the param without a full reload so refresh doesn't replay.
    try {
      navigate(TRANSPORT_MANIFEST_CREATE_PATH, { replace: true });
    } catch {
      /* history API not available — ignore */
    }
  }, [EPERMITS_LIST, createRoute, handleEPermitSelect, location, navigate]);

  const filtered = useMemo(() => {
    let data = manifests;
    if (statusFilter !== "all")
      data = data.filter((m) => m.status === statusFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter(
        (m) =>
          normalizeSearchText(m.id).includes(q) ||
          normalizeSearchText(formatManifestTripNumber(m, manifests)).includes(q) ||
          normalizeSearchText(m.company).includes(q) ||
          normalizeSearchText(m.mineral).includes(q) ||
          normalizeSearchText(m.plate).includes(q) ||
          normalizeSearchText(m.driver).includes(q),
      );
    }
    // Newest first — most recently created manifest on top. Copy before
    // sorting so we never mutate the manifests state array in place. Fall
    // back to id desc when createdAt ties or is missing.
    return [...data].sort((a, b) => {
      const ta = Date.parse(a.createdAt) || 0;
      const tb = Date.parse(b.createdAt) || 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });
  }, [manifests, search, statusFilter]);

  // Pagination — matches the /e-permit table pattern (toolbar-inside-
  // card + footer with page numbers). Default 10/page; admins can pick
  // 30, 50, or "all" from the footer dropdown.
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  // Reset to page 1 whenever the filter narrows or grows the result set.
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, pageSize]);
  const effectivePageSize =
    pageSize > 0 ? pageSize : Math.max(filtered.length, 1);
  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / effectivePageSize),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () =>
      filtered.slice(
        (safePage - 1) * effectivePageSize,
        safePage * effectivePageSize,
      ),
    [filtered, safePage, effectivePageSize],
  );

  // Bulk selection — mirrors Company + EPermit pages. Header checkbox
  // toggles every visible row at once, per-row checkbox toggles one.
  // Now scoped to the page in view rather than the whole filter.
  const bulkSel = useBulkSelection<string>();
  const visibleIds = useMemo(
    () => paginated.map((m) => m.id),
    [paginated],
  );
  const allVisibleSelected = bulkSel.allSelectedAmong(visibleIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(visibleIds);

  // ── Bulk action state + handlers ───────────────────────────
  // Mirrors the /e-permit + /resource-calculation pattern. The toolbar
  // replaces the search row when at least one row is checked, and each
  // handler clears the selection on completion so the chrome swaps
  // back to the search row.
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [singleDeleteTarget, setSingleDeleteTarget] = useState<string | null>(
    null,
  );
  const isAdmin = useMemo(() => getIsAdmin(), []);

  const handleBulkMarkRead = useCallback(() => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!manifestsReadStatus.isRead(id)) {
        manifestsReadStatus.markRead(id);
        n += 1;
      }
    }
    bulkSel.clear();
    toast({
      variant: "success",
      title: lo("ໝາຍວ່າອ່ານແລ້ວ", "Marked as read"),
      description: `${n} / ${ids.length}`,
    });
  }, [bulkSel, manifestsReadStatus, toast, lo]);

  const handleBulkDownload = useCallback(() => {
    const ids = bulkSel.selected;
    const rows = manifests.filter((m) => ids.has(m.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ID",
      "Company",
      "Mineral",
      "Plate",
      "Driver",
      "Weight",
      "Status",
      "CreatedAt",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.id,
            `"${(r.company || "").replace(/"/g, '""')}"`,
            r.mineral || "",
            r.plate || "",
            `"${(r.driver || "").replace(/"/g, '""')}"`,
            r.declaredWeight ?? "",
            r.status || "",
            r.createdAt || "",
          ].join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transport_manifests_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: lo("ດາວໂຫຼດສຳເລັດ", "Download complete"),
      description: `${rows.length}`,
    });
  }, [bulkSel.selected, manifests, toast, lo]);

  // Shared delete — DB-backed now. We optimistically update local state
  // after the server confirms each delete, then refresh the manifest list.
  const deleteManifestIds = useCallback(async (ids: string[]) => {
    const idSet = new Set(ids);
    await Promise.all(ids.map((id) => deleteTransportManifest(id)));
    setManifests((prev) => prev.filter((m) => !idSet.has(m.id)));
    await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
    return ids.length;
  }, [queryClient]);

  const handleBulkDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    try {
      const n = await deleteManifestIds(ids);
      setShowBulkDeleteConfirm(false);
      bulkSel.clear();
      toast({
        variant: "success",
        title: lo("ລຶບສຳເລັດ", "Deleted"),
        description: `${n}`,
      });
    } catch (err) {
      toast({
        title: lo("ລຶບບໍ່ສຳເລັດ", "Delete failed"),
        description: err instanceof Error ? err.message : String(err ?? ""),
        variant: "destructive",
      });
    } finally {
      setBulkDeleteBusy(false);
    }
  }, [bulkSel, deleteManifestIds, toast, lo]);

  const handleSingleDeleteConfirmed = useCallback(async () => {
    if (!singleDeleteTarget) return;
    const id = singleDeleteTarget;
    setBulkDeleteBusy(true);
    try {
      await deleteManifestIds([id]);
      setSingleDeleteTarget(null);
      toast({
        variant: "success",
        title: lo("ລຶບສຳເລັດ", "Deleted"),
        description: id,
      });
    } catch (err) {
      toast({
        title: lo("ລຶບບໍ່ສຳເລັດ", "Delete failed"),
        description: err instanceof Error ? err.message : String(err ?? ""),
        variant: "destructive",
      });
    } finally {
      setBulkDeleteBusy(false);
    }
  }, [singleDeleteTarget, deleteManifestIds, toast, lo]);

  const detail = manifests.find((m) => m.id === detailId);
  const detailTaxDeclaration = getManifestTaxDeclaration(
    detail,
    taxDeclarations.list,
  );
  const latestInspection = inspectionHistory[0] ?? null;
  const latestInspectionFailedItems =
    latestInspection?.items?.filter((item) => item.result === "fail") ?? [];
  const recentInspectionRows = inspectionHistory.slice(0, 4);
  const detailWorkflowSteps = useMemo(
    () =>
      detail
        ? buildManifestWorkflowSteps(
            detail,
            detailTaxDeclaration,
            latestInspection,
          )
        : [],
    [detail, detailTaxDeclaration, latestInspection],
  );

  useEffect(() => {
    if (!detail) return;
    setDetailRouting({
      originType: detail.originType || "",
      destinationType: detail.destinationType || "",
      stockyardId: detail.stockyardId ? String(detail.stockyardId) : "",
      zoneId: detail.zoneId ? String(detail.zoneId) : "",
    });
  }, [
    detail?.id,
    detail?.originType,
    detail?.destinationType,
    detail?.stockyardId,
    detail?.zoneId,
  ]);

  useEffect(() => {
    if (!detail) return;
    setInspectionForm({
      actualWeight:
        detail.actualWeight != null
          ? String(detail.actualWeight)
          : String(detail.declaredWeight || ""),
      plateSeen: detail.plate || "",
      notes: "",
    });
  }, [detail?.id, detail?.actualWeight, detail?.declaredWeight, detail?.plate]);

  const isOverweight = (m: Manifest) =>
    m.actualWeight !== null &&
    ((m.actualWeight - m.declaredWeight) / m.declaredWeight) * 100 >
      WIM_VARIANCE_THRESHOLD;
  const stats = useMemo(
    () => ({
      total: manifests.length,
      active: manifests.filter((m) => m.status === "active" && !isOverweight(m))
        .length,
      atWim: manifests.filter((m) => m.status === "at_wim").length,
      // "Arrived at checkpoint" — counts both the explicit checkpoint
      // status and the at_wim weighing state, since both represent
      // trucks that have physically reached a control point.
      checkpoint: manifests.filter(
        (m) => m.status === "checkpoint" || m.status === "at_wim",
      ).length,
      pendingTaxPayment: manifests.filter((m) =>
        taxDeclarations.list.some(
          (d) => d.manifestId === m.id && d.paymentStatus === "pending",
        ),
      ).length,
      flagged: manifests.filter(
        (m) => m.status === "flagged" || isOverweight(m),
      ).length,
      completed: manifests.filter((m) => m.status === "completed").length,
    }),
    [manifests, taxDeclarations.list],
  );

  const buildRoutingBody = useCallback(() => {
    // 6.7: if the officer picked a stockyard but left the route type blank,
    // default the destination to 'stockyard' so the arrival actually posts
    // into the yard/zone. Without this the default mine→export route makes
    // ensureStockyardTransactionForManifest a no-op even though a yard+zone
    // were chosen.
    let destinationType = detailRouting.destinationType;
    if (!destinationType && detailRouting.stockyardId) {
      destinationType = "stockyard";
    }
    const body: Record<string, unknown> = {
      originType: detailRouting.originType || undefined,
      destinationType: destinationType || undefined,
    };
    const yardInvolved =
      detailRouting.originType === "stockyard" ||
      destinationType === "stockyard";
    if (yardInvolved) {
      if (!detailRouting.stockyardId) {
        throw new Error(
          lo(
            "ກະລຸນາເລືອກລານ/ສາງ ເມື່ອເສັ້ນທາງກ່ຽວກັບສາງ",
            "Select a stockyard when the route involves stockyard",
          ),
        );
      }
      body.stockyardId = Number(detailRouting.stockyardId);
      if (detailRouting.zoneId) body.zoneId = Number(detailRouting.zoneId);
    } else {
      body.stockyardId = null;
      body.zoneId = null;
    }
    return body;
  }, [detailRouting, lo]);

  const replaceManifestRow = useCallback((next: Manifest) => {
    setManifests((prev) => prev.map((m) => (m.id === next.id ? next : m)));
  }, []);

  const handleSaveRouting = useCallback(async () => {
    if (!detail) return;
    setRoutingBusy(true);
    try {
      const updated = await patchTransportManifest(detail.id, buildRoutingBody());
      replaceManifestRow(updated);
      await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
      toast({
        variant: "success",
        title: lo("ບັນທຶກເສັ້ນທາງແລ້ວ", "Routing saved"),
        description: detail.id,
      });
    } catch (err) {
      toast({
        title: lo("ບັນທຶກເສັ້ນທາງບໍ່ສຳເລັດ", "Routing save failed"),
        description: err instanceof Error ? err.message : String(err ?? ""),
        variant: "destructive",
      });
    } finally {
      setRoutingBusy(false);
    }
  }, [buildRoutingBody, detail, lo, queryClient, replaceManifestRow, toast]);

  const handleReviewManifest = useCallback(
    async (decision: "approve" | "reject") => {
      if (!detail) return;
      setRoutingBusy(true);
      try {
        const updated = await postManifestLifecycle(detail.id, "review", {
          decision,
        });
        replaceManifestRow(updated);
        await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
        toast({
          variant: "success",
          title:
            decision === "approve"
              ? lo("ອະນຸມັດ Manifest ແລ້ວ", "Manifest approved")
              : lo("ປະຕິເສດ Manifest ແລ້ວ", "Manifest rejected"),
          description: detail.id,
        });
      } catch (err) {
        toast({
          title: lo("ກວດສອບ Manifest ບໍ່ສຳເລັດ", "Manifest review failed"),
          description: err instanceof Error ? err.message : String(err ?? ""),
          variant: "destructive",
        });
      } finally {
        setRoutingBusy(false);
      }
    },
    [detail, lo, queryClient, replaceManifestRow, toast],
  );

  const handleManifestLifecycle = useCallback(
    async (action: "mark-arrived" | "close") => {
      if (!detail) return;
      setRoutingBusy(true);
      try {
        const updated = await postManifestLifecycle(
          detail.id,
          action,
          buildRoutingBody(),
        );
        replaceManifestRow(updated);
        await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
        await queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
        toast({
          variant: "success",
          title:
            action === "mark-arrived"
              ? lo("ບັນທຶກການມາຮອດແລ້ວ", "Arrival recorded")
              : lo("ປິດ Manifest ແລ້ວ", "Manifest closed"),
          description: detail.id,
        });
      } catch (err) {
        toast({
          title: lo("ອັບເດດ Manifest ບໍ່ສຳເລັດ", "Manifest update failed"),
          description: err instanceof Error ? err.message : String(err ?? ""),
          variant: "destructive",
        });
      } finally {
        setRoutingBusy(false);
      }
    },
    [buildRoutingBody, detail, lo, queryClient, replaceManifestRow, toast],
  );

  const handleSubmitInspection = useCallback(
    async (result: ManifestInspectionResult) => {
      if (!detail) return;
      const actualWeight = Number(inspectionForm.actualWeight);
      if (!Number.isFinite(actualWeight) || actualWeight <= 0) {
        toast({
          title: lo("ກະລຸນາລະບຸນ້ຳໜັກກວດຈິງ", "Enter the inspected weight"),
          variant: "destructive",
        });
        return;
      }
      const notes = inspectionForm.notes.trim();
      if (result === "fail" && !notes) {
        toast({
          title: lo("ຕ້ອງມີໝາຍເຫດເມື່ອກວດບໍ່ຜ່ານ", "Failure requires notes"),
          description: lo(
            "ລະບຸເຫດຜົນ ຫຼື ຫຼັກຖານກ່ອນບັນທຶກຜົນບໍ່ຜ່ານ",
            "Add the reason or evidence reference before recording a failure.",
          ),
          variant: "destructive",
        });
        return;
      }

      const checkpoint = CHECKPOINTS.find((c) => c.id === detail.checkpointId);
      setRoutingBusy(true);
      try {
        await postManifestInspection(detail.id, {
          result,
          actualWeight,
          plateSeen: inspectionForm.plateSeen.trim() || detail.plate,
          checkpointCode: detail.checkpointId,
          checkpointName:
            (lang === "lo" ? checkpoint?.name : checkpoint?.nameEn) ||
            checkpoint?.name ||
            detail.checkpointId,
          officerName,
          notes: notes || undefined,
          items: buildQuickInspectionItems(result),
        });
        await queryClient.invalidateQueries({
          queryKey: ["/api/transport-manifests", detailId, "document-bundle"],
        });
        await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
        toast({
          variant: "success",
          title: lo("ບັນທຶກຜົນກວດແລ້ວ", "Inspection submitted"),
          description: detail.id,
        });
      } catch (err) {
        toast({
          title: lo("ບັນທຶກຜົນກວດບໍ່ສຳເລັດ", "Inspection submit failed"),
          description: err instanceof Error ? err.message : String(err ?? ""),
          variant: "destructive",
        });
      } finally {
        setRoutingBusy(false);
      }
    },
    [
      CHECKPOINTS,
      detail,
      detailId,
      inspectionForm,
      lang,
      lo,
      officerName,
      queryClient,
      toast,
    ],
  );

  const handleCreate = useCallback(async () => {
    if (!selectedPermit || !newForm.ePermitRef) {
      toast({
        title: lo("ກະລຸນາຕື່ມຂໍ້ມູນທີ່ຈຳເປັນ", "Fill all required fields"),
        description: lo(
          "ກະລຸນາເລືອກໃບເຄື່ອນຍ້າຍກ່ອນ",
          "Select a movement permit first",
        ),
        variant: "destructive",
      });
      return;
    }
    const shipmentRoundWeight = Number(newForm.shipmentRoundWeight);
    if (!Number.isFinite(shipmentRoundWeight) || shipmentRoundWeight <= 0) {
      toast({
        title: lo(
          "ກະລຸນາລະບຸນ້ຳໜັກທີ່ຈະຂົນຮອບນີ້",
          "Enter the shipment round weight",
        ),
        variant: "destructive",
      });
      return;
    }
    if (
      usesTransportCompanyVehicles &&
      (!Number.isFinite(selectedTransportCompanyId) || selectedTransportCompanyId <= 0)
    ) {
      toast({
        title: lo("ກະລຸນາເລືອກບໍລິສັດຂົນສົ່ງ", "Select a transport company"),
        variant: "destructive",
      });
      return;
    }
    if (newForm.trucks.length === 0) {
      toast({
        title: lo("ຕ້ອງມີຢ່າງໜ້ອຍ 1 ລົດ", "At least 1 truck required"),
        variant: "destructive",
      });
      return;
    }
    for (let i = 0; i < newForm.trucks.length; i++) {
      const t = newForm.trucks[i];
      if (!t.companyVehicleId || !t.plate || !(parseFloat(t.declaredWeight) > 0)) {
        toast({
          title: lo(
            `ລົດທີ ${i + 1} ຍັງບໍ່ໄດ້ເລືອກລົດ ຫຼື ນ້ຳໜັກ`,
            `Truck #${i + 1} missing vehicle or weight`,
          ),
          variant: "destructive",
        });
        return;
      }
      if (!t.originLocation.trim() || !t.checkpointId) {
        toast({
          title: lo(
            `ລົດທີ ${i + 1} ຍັງບໍ່ໄດ້ປ້ອນ ຕົ້ນທາງ ຫຼື ດ່ານປາຍທາງ`,
            `Truck #${i + 1} missing origin or checkpoint`,
          ),
          variant: "destructive",
        });
        return;
      }
      if (!t.scheduledDepartureAt || !t.expectedCheckpointAt) {
        toast({
          title: lo(
            `ລົດທີ ${i + 1} ຍັງບໍ່ໄດ້ລະບຸວັນເວລາຂົນສົ່ງ`,
            `Truck #${i + 1} missing schedule`,
          ),
          variant: "destructive",
        });
        return;
      }
    }
    if (shipmentRoundWeight > selectedPermitRemainingBeforeDraft) {
      toast({
        title: lo(
          "ຍອດຂົນຮອບນີ້ເກີນຍອດເຫຼືອໃນໃບເຄື່ອນຍ້າຍ",
          "Shipment round exceeds permit remaining",
        ),
        description: `${shipmentRoundWeight.toFixed(1)}T > ${selectedPermitRemainingBeforeDraft.toFixed(1)}T`,
        variant: "destructive",
      });
      return;
    }

    const truckValidation = validateManifestTruckRows({
      shipmentRoundWeight,
      vehicles: activeCompanyVehicles.map(toAllocationVehicle),
      trucks: newForm.trucks.map((truck) => ({
        companyVehicleId: Number(truck.companyVehicleId),
        declaredWeight: Number(truck.declaredWeight),
      })),
    });
    if (!truckValidation.ok) {
      toast({
        title: lo("ນ້ຳໜັກລົດບໍ່ຖືກຕ້ອງ", "Truck weight allocation is invalid"),
        description: truckValidation.error,
        variant: "destructive",
      });
      return;
    }

    for (const t of newForm.trucks) {
      const vDocStatus = vehicleDocsStatus(t.documents);
      if (vDocStatus === "expired") {
        toast({
          title: lo(
            "🔒 ເອກະສານລົດ/ໃບຂັບຂີ່ໝົດ",
            "🔒 Vehicle/Driver Docs Expired",
          ),
          description: lo(
            `ທະບຽນ ${t.plate} ມີເອກະສານໝົດອາຍຸ`,
            `Plate ${t.plate} has expired documents`,
          ),
          variant: "destructive",
        });
        return;
      }
    }

    const licStatus = getCompanyLicenseStatus(newForm.company);
    if (licStatus === "expired") {
      toast({
        title: lo("🔒 ບໍ່ສາມາດອອກໃບ Manifest", "🔒 Cannot Issue Manifest"),
        description: lo(
          `ບໍລິສັດ ${newForm.company} ມີໃບອະນຸຍາດໝົດອາຍຸ`,
          `${newForm.company} has an expired license`,
        ),
        variant: "destructive",
      });
      return;
    }

    try {
      const result = await createTransportManifestBatch({
        permitId: newForm.ePermitRef,
        shipmentRoundWeight,
        transportCompanyId:
          usesTransportCompanyVehicles
            ? selectedTransportCompanyId
            : undefined,
        notes: newForm.notes,
        trucks: newForm.trucks.map((truck) => ({
          companyVehicleId: Number(truck.companyVehicleId),
          declaredWeight: Number(truck.declaredWeight),
          driverName: truck.driver,
          originMine: truck.originLocation,
          checkpointId: truck.checkpointId,
          scheduledDepartureAt: new Date(truck.scheduledDepartureAt).toISOString(),
          expectedCheckpointAt: new Date(truck.expectedCheckpointAt).toISOString(),
        })),
      });
      await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["/api/checkpoint-queue"] });
      await queryClient.invalidateQueries({
        queryKey: ["/api/checkpoint-queue/availability"],
      });
      setCreateOpen(false);
      setNewForm(EMPTY_FORM);
      navigate(TRANSPORT_MANIFEST_LIST_PATH);
      toast({
        variant: "success",
        title:
          result.manifests.length > 1
            ? lo(
                `ສ້າງ ${result.manifests.length} ໃບ Manifest ສຳເລັດ`,
                `Created ${result.manifests.length} manifests`,
              )
            : lo("ສ້າງ Manifest ສຳເລັດ", "Manifest created"),
        description: lo(
          `${result.manifests.map((m) => m.id).join(", ")} — ຈອງຄິວດ່ານຕາມວັນເວລາຂອງແຕ່ລະລົດແລ້ວ`,
          `${result.manifests.map((m) => m.id).join(", ")} — checkpoint slots booked per truck schedule`,
        ),
      });
    } catch (err) {
      toast({
        title: lo("ບັນທຶກ Manifest ບໍ່ສຳເລັດ", "Manifest save failed"),
        description: err instanceof Error ? err.message : String(err ?? ""),
        variant: "destructive",
      });
      return;
    }
  }, [
    EMPTY_FORM,
    activeCompanyVehicles,
    getCompanyLicenseStatus,
    lo,
    navigate,
    newForm,
    queryClient,
    selectedPermit,
    selectedPermitRemainingBeforeDraft,
    selectedTransportCompanyId,
    toast,
    usesTransportCompanyVehicles,
  ]);

  // Save-as-draft — light-weight persist that skips the production
  // gates: no permit balance / WIM / vehicle-doc / license checks,
  // no QR, no checkpoint queue sync. We just stash whatever the
  // user has typed under status="draft" so they can resume later.
  // Minimum requirement: a selected company so the draft is filable.
  const handleSaveDraft = useCallback(async () => {
    if (!newForm.company) {
      toast({
        title: lo("ກະລຸນາເລືອກບໍລິສັດກ່ອນ", "Select a company first"),
        variant: "destructive",
      });
      return;
    }
    const baseSeq = manifests.length;
    const trucksList = newForm.trucks.length > 0 ? newForm.trucks : [
      // Always persist at least one truck row so the draft is editable
      // when reopened — falls back to an empty truck shell.
      newTruckRow(),
    ];
    const drafts: Manifest[] = trucksList.map((t, i) => {
      const seq = String(baseSeq + i + 1).padStart(3, "0");
      const id =
        trucksList.length === 1
          ? `QTM-2026-${seq}`
          : `QTM-2026-${seq}-${i + 1}/${trucksList.length}`;
      return {
        id,
        company: newForm.company,
        mineral: newForm.mineral,
        plate: t.plate,
        driver: t.driver,
        vehicleType: t.vehicleType || "ລົດບັນທຸກ",
        declaredWeight: parseFloat(t.declaredWeight) || 0,
        actualWeight: null,
        wimStation: null,
        wimTime: null,
        originMine: t.originLocation,
        checkpointId: t.checkpointId || "CP-SVK",
        status: "draft",
        ePermitRef: newForm.ePermitRef,
        permitId: newForm.ePermitRef || null,
        salesRef: newForm.salesRef,
        taxRisRef: newForm.taxRisRef,
        createdAt: new Date().toISOString().slice(0, 10),
        notes: newForm.notes,
        issuedBy: officerName,
        issuedAt: new Date().toLocaleString("lo-LA"),
        customsRef: "",
        approvalStatus: "pending_review",
        originType: "mine",
        destinationType: "export",
      };
    });
    let savedDrafts: Manifest[];
    try {
      savedDrafts = await Promise.all(
        drafts.map((m) => createTransportManifest(m)),
      );
      await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
    } catch (err) {
      toast({
        title: lo("ບັນທຶກ Draft ບໍ່ສຳເລັດ", "Draft save failed"),
        description: err instanceof Error ? err.message : String(err ?? ""),
        variant: "destructive",
      });
      return;
    }
    setManifests((prev) => [...savedDrafts, ...prev]);
    setCreateOpen(false);
    setNewForm(EMPTY_FORM);
    navigate(TRANSPORT_MANIFEST_LIST_PATH);
    toast({
      variant: "success",
      title: lo("ບັນທຶກສະບັບຮ່າງສຳເລັດ", "Draft saved"),
      description: lo(
        `${formatNumber(savedDrafts.length)} ລາຍການຖືກບັນທຶກເປັນ Draft`,
        `${savedDrafts.length} item(s) saved as Draft`,
      ),
    });
  }, [newForm, manifests.length, navigate, officerName, queryClient, toast, lo]);

  const handleWimSync = useCallback(
    (id: string) => {
      const manifest = manifests.find((m) => m.id === id);
      const plate = (manifest?.plate ?? "").trim();
      const declared = manifest?.declaredWeight ?? 0;
      if (!plate) {
        toast({
          title: lo("ບໍ່ມີປ້າຍທະບຽນ", "No plate"),
          description: lo("ໃບຂົນສົ່ງນີ້ບໍ່ມີເລກທະບຽນ", "This manifest has no vehicle plate."),
          variant: "destructive",
        });
        return;
      }
      setWimSyncId(id);
      (async () => {
        try {
          // Query the REAL WIM weigh-in for this truck's plate (most recent
          // crossing). No fabricated numbers — Math.random is gone.
          const { matched, detection } = await matchWim(plate);
          if (!matched || !detection) {
            setWimSyncId(null);
            toast({
              title: lo("ບໍ່ພົບຂໍ້ມູນ WIM", "No WIM record"),
              description: lo(
                `ທະບຽນ ${plate} ຍັງບໍ່ເຄີຍຜ່ານດ່ານຊັ່ງ WIM`,
                `Plate ${plate} has not crossed a WIM scale yet.`,
              ),
            });
            return;
          }

          const actual = wimKgToTonnes(detection.totalWeight);
          const pct = declared > 0 ? Math.abs(((actual - declared) / declared) * 100) : 0;
          const flagged = declared > 0 && pct > WIM_VARIANCE_THRESHOLD;
          const nextStatus = flagged ? "flagged" : manifest?.status;
          const nextNotes = flagged
            ? lo(
                `ນ້ຳໜັກຊັ່ງຈິງ ${actual}T ຕ່າງຈາກແຈ້ງ ${declared}T (${pct.toFixed(1)}%) @ ${detection.siteName} — ຕ້ອງກວດສອບ`,
                `Weighed ${actual}T vs declared ${declared}T (${pct.toFixed(1)}%) @ ${detection.siteName} — review`,
              )
            : manifest?.notes;

          await patchTransportManifest(id, {
            actualWeight: actual,
            status: nextStatus,
            notes: nextNotes,
          });
          await queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });

          setManifests((prev) =>
            prev.map((m) =>
              m.id === id
                ? {
                    ...m,
                    actualWeight: actual,
                    wimStation: detection.siteName,
                    wimTime: detection.time,
                    status: nextStatus ?? m.status,
                    notes: nextNotes ?? m.notes,
                  }
                : m,
            ),
          );
          setWimSyncId(null);
          toast({
            title: flagged
              ? lo("⚠ ນ້ຳໜັກເກີນເກນ — ຕ້ອງກວດສອບ", "⚠ Weight Flagged")
              : lo("✓ ຊັ່ງນ້ຳໜັກ WIM ສຳເລັດ", "✓ WIM Sync OK"),
            description: `${plate} · ${actual}T @ ${detection.siteName}${
              declared > 0
                ? ` (${actual - declared > 0 ? "+" : ""}${(((actual - declared) / declared) * 100).toFixed(1)}%)`
                : ""
            }`,
            variant: flagged ? "destructive" : "default",
          });
        } catch (err) {
          setWimSyncId(null);
          toast({
            title: lo("Sync WIM ບໍ່ສຳເລັດ", "WIM sync failed"),
            description: err instanceof Error ? err.message : String(err ?? ""),
            variant: "destructive",
          });
        }
      })();
    },
    [manifests, queryClient, toast, lo],
  );

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      {!createOpen && (
        <>
      {!detailId && (
        <>
      {/* ── Sticky Header (MTS style) ── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-2 pb-3 px-4 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]">
          <Link href="/">
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              {lo("ໜ້າຫຼັກ", "Home")}
            </span>
          </Link>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            {lo("ໃບອະນຸຍາດເຄື່ອນຍ້າຍ", "E-Permit")}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {lo("ຕິດຕາມພາຫະນະຂົນສົ່ງ", "Transport Manifest")}
          </span>
        </nav>

        {/* Title row + action buttons */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
              <QrCodeIcon className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#202020] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif] leading-tight">
                {lo("ຕິດຕາມພາຫະນະຂົນສົ່ງ", "Transport Manifest")}
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif] mt-0.5">
                {lo(
                  "ຕິດຕາມພາຫະນະຂົນສົ່ງ · ຊັ່ງ WIM · ສະແກນດ່ານ · ຝັງ QR ຂໍ້ມູນ MO",
                  "Track transport · WIM sync · Checkpoint scan · QR-embedded MO data",
                )}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white text-sm font-['Noto_Sans_Lao','Inter',sans-serif] transition-colors">
              <GitBranchIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Workflow</span>
            </button>
            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f0fdf4] hover:border-[#059669] hover:text-[#059669] text-[#1e293b] dark:text-white text-sm font-['Noto_Sans_Lao','Inter',sans-serif] transition-colors">
              <ClipboardCheckIcon className="w-4 h-4" />
              <span className="hidden sm:inline">
                {lo("ຕິດຕາມ & ມອບໝາຍ", "Track & Assign")}
              </span>
            </button>
            <button
              onClick={() => {
                const headers = [
                  "ID",
                  "Company",
                  "Mineral",
                  "Plate",
                  "Driver",
                  "Declared(T)",
                  "WIM(T)",
                  "Status",
                  "Checkpoint",
                  "EPermit",
                  "Created",
                ];
                const rows = manifests.map((m) => [
                  m.id,
                  m.company,
                  m.mineral,
                  m.plate,
                  m.driver,
                  m.declaredWeight,
                  m.actualWeight ?? "",
                  m.status as string,
                  m.checkpointId,
                  m.ePermitRef,
                  m.createdAt,
                ]);
                const csv = [headers, ...rows]
                  .map((r) => r.join(","))
                  .join("\n");
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([csv], { type: "text/csv" }),
                );
                a.download = "QR_Manifests.csv";
                a.click();
              }}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white text-sm font-['Noto_Sans_Lao','Inter',sans-serif] transition-colors"
            >
              <DownloadIcon className="w-4 h-4" />
              <span className="hidden sm:inline">{lo("Export", "Export")}</span>
            </button>
            <button
              onClick={openCreatePage}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold font-['Noto_Sans_Lao','Inter',sans-serif] transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              {lo("ສ້າງການຂົນສົ່ງໃໝ່", "New Manifest")}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-10">
        <div className="mb-5" data-testid="transport-manifest-workflow-review-panel">
          <TransportMovementReviewPage embedded />
        </div>

        {/* ── Status Cards (MTS style: rounded-[20px], no shadow, view-only) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
          {(
            [
              {
                key: "all",
                label: lo("ການຂົນສົ່ງທັງໝົດ", "Total"),
                value: stats.total,
                icon: TruckIcon,
                accent: "#4f46e5",
                bg: "#eef2ff",
              },
              {
                key: "active",
                label: lo("ກຳລັງຂົນສົ່ງ", "In Transit"),
                value: stats.active,
                icon: TruckIcon,
                accent: "#6366f1",
                bg: "#eef2ff",
              },
              {
                key: "checkpoint",
                label: lo("ຮອດດ່ານແລ້ວ", "Arrived at Checkpoint"),
                value: stats.checkpoint,
                icon: MapPinIcon,
                accent: "#d97706",
                bg: "#fef3c7",
              },
              {
                key: "pending-tax-payment",
                label: lo("ລໍຖ້າຊຳລະພາສີ", "Pending Tax Payment"),
                value: stats.pendingTaxPayment,
                icon: ClockIcon,
                accent: "#b45309",
                bg: "#fef3c7",
              },
              {
                key: "completed",
                label: lo("ຂົນສົ່ງສຳເລັດແລ້ວ", "Completed"),
                value: stats.completed,
                icon: CheckCircle2Icon,
                accent: "#059669",
                bg: "#d1fae5",
              },
            ] as const
          ).map((s) => (
            <div
              key={s.key}
              className={`flex flex-col justify-between px-4 py-3 rounded-[20px] border ${"isAlert" in s && s.isAlert ? "bg-gradient-to-br from-[#fee2e2] to-[#fecaca] dark:from-[#450a0a] dark:to-[#7f1d1d] border-[#fca5a5] dark:border-[#dc2626]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}
            >
              <div className="flex items-center justify-between mb-2">
                <p
                  className="text-[11px] font-semibold uppercase tracking-wide font-['Noto_Sans_Lao','Inter',sans-serif]"
                  style={{ color: "#64748b" }}
                >
                  {s.label}
                </p>
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: s.bg }}
                >
                  <s.icon className="w-3.5 h-3.5" style={{ color: s.accent }} />
                </div>
              </div>
              <p
                className="text-2xl font-black font-['Inter',sans-serif]"
                style={{ color: s.accent }}
              >
                {formatNumber(s.value)}
              </p>
            </div>
          ))}
        </div>

        {/* Table card — toolbar (search + status) inside the header,
            footer (showing X-Y of Z + page numbers + page-size) at the
            bottom. Mirrors the /e-permit table card pattern. */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          {/* Toolbar — swapped for the bulk-action bar whenever the
              operator has at least one row checked. Same Gmail-style
              swap used on /e-permit and /resource-calculation so the
              UX stays consistent across the three list pages. */}
          {bulkSel.count > 0 ? (
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ໃບຂົນສົ່ງ"
                itemLabelEn="manifests"
                onCancel={() => bulkSel.clear()}
                onMarkRead={handleBulkMarkRead}
                onDownload={handleBulkDownload}
                onDelete={() => setShowBulkDeleteConfirm(true)}
                busyDelete={bulkDeleteBusy}
              />
            </div>
          ) : (
          <div className="px-4 py-3 flex items-center gap-3 flex-wrap border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="relative flex-1 min-w-[200px] max-w-[360px]">
              <QrCodeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lo(
                  "ຄົ້ນຫາ Manifest, ປ້າຍລົດ...",
                  "Search manifest, plate...",
                )}
                className="pl-9 border-[#e2e8f0] dark:border-[#2a2d3e] bg-[#f8fafc] dark:bg-[#1a1d2e] font-['Noto_Sans_Lao','Inter',sans-serif] text-sm rounded-lg h-9"
              />
            </div>
            {/* Status filter — Select dropdown with dot + label + count. */}
            {(() => {
              const statusOptions: {
                key: ManifestStatus | "all";
                label: string;
                count: number;
                dot: string;
              }[] = [
                {
                  key: "all",
                  label: lo("ການຂົນສົ່ງທັງໝົດ", "All"),
                  count: stats.total,
                  dot: "bg-[#94a3b8]",
                },
                {
                  key: "active",
                  label: lo("ກຳລັງຂົນສົ່ງ", "In Transit"),
                  count: stats.active,
                  dot: "bg-[#6366f1]",
                },
                {
                  key: "checkpoint",
                  label: lo("ຮອດດ່ານແລ້ວ", "Arrived at Checkpoint"),
                  count: stats.checkpoint,
                  dot: "bg-[#d97706]",
                },
                {
                  key: "completed",
                  label: lo("ຂົນສົ່ງສຳເລັດແລ້ວ", "Completed"),
                  count: stats.completed,
                  dot: "bg-[#059669]",
                },
              ];
              const active = statusOptions.find(
                (o) => o.key === statusFilter,
              );
              return (
                <Select
                  value={statusFilter}
                  onValueChange={(val) =>
                    setStatusFilter(val as ManifestStatus | "all")
                  }
                >
                  <SelectTrigger
                    className="h-9 min-w-[200px] max-w-[260px] text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#475569] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]"
                    data-testid="trigger-status-filter"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      {active && active.key !== "all" && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${active.dot}`}
                        />
                      )}
                      <span className="truncate">
                        {active
                          ? `${active.label} (${active.count})`
                          : lo("ສະຖານະ", "Status")}
                      </span>
                    </div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {statusOptions.map((s) => (
                      <SelectItem
                        key={s.key}
                        value={s.key}
                        className="text-xs font-['Noto_Sans_Lao','Inter',sans-serif]"
                        data-testid={`status-option-${s.key}`}
                      >
                        <div className="flex items-center gap-2">
                          {s.key !== "all" && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${s.dot}`}
                            />
                          )}
                          <span>{s.label}</span>
                          <span className="text-[10px] text-[#94a3b8] tabular-nums ml-1">
                            ({s.count})
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            })()}
          </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <tr>
                  <th
                    className="px-4 py-3 text-left"
                    style={{ width: 40 }}
                  >
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(checked) => {
                        if (checked) bulkSel.selectMany(visibleIds);
                        else bulkSel.deselectMany(visibleIds);
                      }}
                      ariaLabel={lo(
                        "ເລືອກທຸກລາຍການ",
                        "Select all visible manifests",
                      )}
                    />
                  </th>
                  {[
                    lo("ເລກທີ່ຖ້ຽວ", "Trip No."),
                    lo("ບໍລິສັດ & ແຮ່ທາດ", "Company & Mineral"),
                    lo("ຂໍ້ມູນພາຫະນະຂົນສົ່ງ", "Transport Vehicle Info"),
                    lo("ນໍ້າໜັກໂຕນ", "Weight (Ton)"),
                    lo("ດ່ານ", "Checkpoint"),
                    lo("ອ້າງອີງ", "References"),
                    lo("ສະຖານະ", "Status"),
                    lo("ຈັດການ", "Actions"),
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider font-['Inter',sans-serif] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="text-center py-12 text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ບໍ່ມີຂໍ້ມູນ", "No manifests found")}
                    </td>
                  </tr>
                ) : (
                  paginated.map((m, idx) => {
                    const sc = STATUS_CONFIG[m.status];
                    const cp = CHECKPOINTS.find((c) => c.id === m.checkpointId);
                    const isWimSyncing = wimSyncId === m.id;
                    const isUnreadManifest = !manifestsReadStatus.isRead(m.id);
                    const isRowSelected = bulkSel.isSelected(m.id);
                    const tripNumber = formatManifestTripNumber(m, manifests);
                    const vehicleTypeLabel = getTransportManifestVehicleTypeLabel(
                      m,
                      lang,
                    );
                    const isForeignVehicle =
                      m.companyId != null &&
                      m.vehicleCompanyId != null &&
                      m.companyId !== m.vehicleCompanyId;
                    return (
                      <tr
                        key={m.id}
                        className={`border-t border-[#f1f5f9] dark:border-[#1e2235] cursor-pointer transition-colors ${
                          isRowSelected
                            ? "bg-[#eef2ff]/60 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] dark:bg-[#1e1b4b]/40"
                            : isUnreadManifest
                              ? "bg-[#fffbeb] hover:bg-[#fef3c7] dark:bg-amber-950/30"
                              : `hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f111a] ${idx % 2 === 0 ? "" : "bg-[#fafbff] dark:bg-[#141626]"}`
                        }`}
                        onClick={() => {
                          // Row click opens the detail drawer. Read-flag
                          // bookkeeping moves into the drawer's mount so a
                          // unread row gets flipped to read the moment the
                          // user actually views it.
                          openDetailPage(m.id);
                        }}
                      >
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <BulkCheckbox
                            checked={isRowSelected}
                            onChange={() => bulkSel.toggle(m.id)}
                            ariaLabel={`${lo("ເລືອກ", "Select")} ${m.id}`}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          {isUnreadManifest && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none mb-1">
                              NEW
                            </span>
                          )}
                          <div className="flex items-start gap-2.5">
                            <QrBlock
                              manifest={m}
                              size={64}
                            />
                            <div className="flex flex-col gap-1 pt-0.5">
                              <span className="font-mono text-[11px] font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
                                {tripNumber}
                              </span>
                              <span className="font-mono text-[9px] text-[#94a3b8]">
                                {m.id}
                              </span>
                              <span className="text-[9px] text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                                {formatLaoDate(m.createdAt)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span className="text-[12px] font-semibold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                              {m.company}
                            </span>
                            <span className="text-[11px] text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]">
                              <MineralIconLabel
                                mineral={m.mineral}
                                records={mineralIconRecords}
                                badgeClassName="size-5 rounded-md"
                                textClassName="font-['Noto_Sans_Lao','Inter',sans-serif]"
                              />
                            </span>
                            <span className="text-[10px] text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                              {m.originMine}
                            </span>
                          </div>
                        </td>
                        <td
                          className="px-4 py-3 cursor-pointer"
                          data-testid={`transport-manifest-vehicle-${m.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openDetailPage(m.id);
                          }}
                        >
                          <div className="flex min-w-[190px] items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                                <TruckIcon className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <span className="block text-sm font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                                  1 {lo("ຄັນ", "vehicle")}
                                </span>
                                <span
                                  className={`block max-w-[130px] truncate text-[10px] font-semibold font-['Noto_Sans_Lao','Inter',sans-serif] ${
                                    isForeignVehicle
                                      ? "text-amber-700 dark:text-amber-300"
                                      : "text-emerald-700 dark:text-emerald-300"
                                  }`}
                                >
                                  {vehicleTypeLabel}
                                </span>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 shrink-0 gap-1.5 rounded-md px-2 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4338ca] dark:text-[#a5b4fc] dark:hover:bg-[#1e1b4b]"
                              data-testid={`button-transport-manifest-vehicle-detail-${m.id}`}
                              aria-label={lo(
                                "ເບິ່ງລາຍລະອຽດພາຫະນະຂົນສົ່ງ",
                                "View transport vehicle details",
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetailPage(m.id);
                              }}
                            >
                              <EyeIcon className="size-3.5" />
                              <span>{lo("ລາຍລະອຽດ", "Details")}</span>
                            </Button>
                          </div>
                        </td>
                        <td className="px-4 py-3 min-w-[170px]">
                          <div className="flex flex-col gap-1.5">
                            <ManifestWeightFigures
                              declared={m.declaredWeight}
                              actual={m.actualWeight}
                              lang={lang}
                              lo={lo}
                            />
                            {m.wimStation && (
                              <span className="text-[10px] text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                                {m.wimStation} · {m.wimTime}
                              </span>
                            )}
                            <button
                              onClick={() => handleWimSync(m.id)}
                              disabled={isWimSyncing}
                              className="flex items-center gap-1 text-[10px] font-semibold text-[#0891b2] hover:text-[#0e7490] disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif] mt-0.5"
                            >
                              <RefreshCwIcon
                                className={`w-3 h-3 ${isWimSyncing ? "animate-spin" : ""}`}
                              />
                              {lo("🔄 Sync WIM", "🔄 Sync WIM")}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[11px] font-semibold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                              {lang === "lo" ? cp?.name : cp?.nameEn}
                            </span>
                            <span className="text-[10px] text-[#94a3b8] font-mono">
                              {m.checkpointId}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-0.5 text-[10px] font-['Inter',sans-serif]">
                            {m.ePermitRef && (
                              <span className="text-indigo-600 dark:text-indigo-400">
                                E-Permit: {m.ePermitRef}
                              </span>
                            )}
                            {m.salesRef && (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Sales: {m.salesRef}
                              </span>
                            )}
                            {m.taxRisRef && (
                              <span className="text-amber-600 dark:text-amber-400">
                                TaxRIS: {m.taxRisRef}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1.5">
                            {(() => {
                              const isOverweight =
                                m.actualWeight !== null &&
                                ((m.actualWeight - m.declaredWeight) /
                                  m.declaredWeight) *
                                  100 >
                                  WIM_VARIANCE_THRESHOLD;
                              if (isOverweight)
                                return (
                                  <Badge className="gap-1 text-[10px] border-0 w-fit bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400">
                                    <AlertTriangleIcon className="w-3 h-3" />
                                    {lo("⚠️ ຕ້ອງກວດສອບ", "⚠️ Needs Review")}
                                  </Badge>
                                );
                              return (
                                <Badge
                                  className={`gap-1 text-[10px] border-0 w-fit ${sc.cls}`}
                                >
                                  <sc.icon className="w-3 h-3" />
                                  {lo(sc.lo, sc.en)}
                                </Badge>
                              );
                            })()}
                            {(m.status === "flagged" ||
                              (m.actualWeight !== null &&
                                ((m.actualWeight - m.declaredWeight) /
                                  m.declaredWeight) *
                                  100 >
                                  WIM_VARIANCE_THRESHOLD)) &&
                              m.notes && (
                                <span className="text-[9px] text-red-600 dark:text-red-400 font-['Noto_Sans_Lao','Inter',sans-serif] max-w-[140px] line-clamp-2">
                                  {m.notes}
                                </span>
                              )}
                          </div>
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center">
                            <RowActionsMenu
                              isAdmin={isAdmin}
                              onView={() => openDetailPage(m.id)}
                              onDelete={() => setSingleDeleteTarget(m.id)}
                              extraItems={[
                                {
                                  label: lo("ພິມ QR", "Print QR"),
                                  icon: <PrinterIcon className="w-3.5 h-3.5" />,
                                  tone: "default",
                                  onClick: () => handlePrintManifest(m.id),
                                  testId: `btn-print-qr-${m.id}`,
                                },
                              ]}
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
          {/* Footer — page-size selector (left) + showing-text + page
              numbers (right). Mirrors the /e-permit pagination footer. */}
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={String(pageSize)}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] text-xs text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5] cursor-pointer font-['Noto_Sans_Lao','Inter',sans-serif]"
                data-testid="select-page-size"
              >
                <option value="10">{lo("10 ລາຍການ", "10 / page")}</option>
                <option value="30">{lo("30 ລາຍການ", "30 / page")}</option>
                <option value="50">{lo("50 ລາຍການ", "50 / page")}</option>
                <option value="0">{lo("ທັງໝົດ", "All")}</option>
              </select>
              <span className="text-xs text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                {filtered.length === 0
                  ? lo("ບໍ່ມີຂໍ້ມູນ", "No records")
                  : pageSize === 0
                    ? lo(
                        `ສະແດງ ${formatNumber(filtered.length)} ຈາກ ${formatNumber(filtered.length)}`,
                        `Showing ${formatNumber(filtered.length)} of ${formatNumber(filtered.length)}`,
                      )
                    : lo(
                        `ສະແດງ ${formatNumber((safePage - 1) * effectivePageSize + 1)}–${formatNumber(Math.min(safePage * effectivePageSize, filtered.length))} ຈາກ ${formatNumber(filtered.length)}`,
                        `Showing ${formatNumber((safePage - 1) * effectivePageSize + 1)}–${formatNumber(Math.min(safePage * effectivePageSize, filtered.length))} of ${formatNumber(filtered.length)}`,
                      )}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] disabled:opacity-40 disabled:cursor-not-allowed"
                data-testid="button-prev-page"
                aria-label="Previous page"
              >
                <ChevronRightIcon className="size-4 rotate-180" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => {
                  // Show page 1, last page, and a window around the current
                  // page; the gaps render as "…" between groups.
                  if (totalPages <= 7) return true;
                  if (p === 1 || p === totalPages) return true;
                  return Math.abs(p - safePage) <= 1;
                })
                .reduce<(number | "...")[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) {
                    acc.push("...");
                  }
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === "..." ? (
                    <span
                      key={`gap-${i}`}
                      className="px-1 text-xs text-[#94a3b8]"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      className={`size-8 rounded-lg text-xs font-semibold flex items-center justify-center ${
                        p === safePage
                          ? "bg-[#4f46e5] text-white"
                          : "border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                      }`}
                      data-testid={`page-${p}`}
                    >
                      {p}
                    </button>
                  ),
                )}
              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage >= totalPages}
                className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] disabled:opacity-40 disabled:cursor-not-allowed"
                data-testid="button-next-page"
                aria-label="Next page"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

        </>
      )}

      {/* Detail Page */}
      {detailId && (
        <div
          className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a]"
          data-testid="transport-manifest-detail-page"
        >
          <div className="sticky top-[64px] z-20 flex w-full flex-col gap-1 bg-[#f8faff]/95 px-3 pb-2 pt-[6px] backdrop-blur-sm dark:bg-[#0f111a]/95 sm:px-6">
            <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
              <Link href="/">
                <span className="cursor-pointer transition-colors hover:text-[#4f46e5]">
                  {lo("ໜ້າຫຼັກ", "Home")}
                </span>
              </Link>
              <span className="mx-1 select-none text-[#94a3b8]">&gt;</span>
              <button
                type="button"
                onClick={closeDetailPage}
                className="transition-colors hover:text-[#4f46e5]"
              >
                {lo("ຕິດຕາມພາຫະນະຂົນສົ່ງ", "Transport Manifest")}
              </button>
              <span className="mx-1 select-none text-[#94a3b8]">&gt;</span>
              <span className="font-medium text-[#4f46e5]">
                {lo("ລາຍລະອຽດ Manifest", "Manifest Detail")}
              </span>
            </nav>
            <div className="flex w-full flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={closeDetailPage}
                className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] transition-colors hover:border-[#4f46e5] hover:bg-[#f8faff] hover:text-[#4f46e5] dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:hover:bg-[#1e2235]"
                aria-label={lo("ກັບຄືນ", "Back")}
              >
                <ArrowLeftIcon className="size-5" />
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base font-semibold leading-[1.334] text-[#202020] dark:text-white sm:text-[24px]">
                  {lo("ລາຍລະອຽດ Manifest", "Manifest Detail")}
                </h1>
                <p className="truncate font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  {detail?.id || routeDetailId}
                </p>
              </div>
              {detail && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge className={`border-0 text-[10px] ${STATUS_CONFIG[detail.status].cls}`}>
                    {lo(STATUS_CONFIG[detail.status].lo, STATUS_CONFIG[detail.status].en)}
                  </Badge>
                  <Badge className="border-0 bg-white dark:bg-[#1a1d2e] text-[10px] text-[#64748b] dark:bg-[#1a1d2e] dark:text-[#cbd5e1]">
                    {detail.approvalStatus || "pending_review"}
                  </Badge>
                </div>
              )}
            </div>
          </div>
          {detail ? (
            <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-4 sm:px-6 lg:py-6">
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-5 shadow-sm dark:border-[#2d3348] dark:bg-[#1a1d2e] flex flex-col gap-5">
              <div className="flex items-start gap-4">
                <QrBlock
                  manifest={detail}
                />
                <div className="flex flex-col gap-2 flex-1">
                  <div className="text-[13px] font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                    {detail.company}
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] text-[#64748b] min-w-0">
                    <MineralIconLabel
                      mineral={detail.mineral}
                      records={mineralIconRecords}
                      badgeClassName="size-5 rounded-md"
                      textClassName="font-['Noto_Sans_Lao','Inter',sans-serif]"
                    />
                    <span className="text-[#cbd5e1]">·</span>
                    <span className="truncate">{detail.originMine}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
                    <FleetPlateFlag plate={detail.plate} />
                    <span className="font-mono text-[13px] font-bold">
                      {detail.plate}
                    </span>
                    <span className="text-[11px] text-[#64748b]">
                      {detail.vehicleType}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#64748b]">
                    {lo("ຄົນຂັບ: ", "Driver: ")}
                    {detail.driver}
                  </div>
                </div>
              </div>

              {/* Signed Movement Certificate — pulled from the source
                 E-Permit via detail.ePermitRef. Surfaces the wet-signed
                 scan so reviewers can verify the manifest against the
                 actual issued certificate without bouncing back to
                 /e-permit. */}
              {(() => {
                const sourceEP = EPERMITS_LIST.find(
                  (p: any) => p.id === detail.ePermitRef,
                );
                const doc = sourceEP?.signedDocument;
                if (!doc?.url) return null;
                return (
                  <div className="rounded-xl border border-[#bae6fd] bg-[#f0f9ff] dark:bg-[#0c1d2e] dark:border-[#075985] p-3 flex items-center gap-3">
                    <div className="size-9 rounded-md bg-white dark:bg-[#1a1d2e] border border-[#bae6fd] dark:border-[#075985] flex items-center justify-center shrink-0">
                      <FileTextIcon className="size-4 text-[#0284c7]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#075985] dark:text-[#7dd3fc]">
                        {lo(
                          "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ (ມີລາຍເຊັນ)",
                          "Signed Movement Certificate",
                        )}
                      </p>
                      <p
                        className="text-[10px] text-[#0369a1] truncate"
                        title={doc.fileName}
                      >
                        {doc.fileName}
                      </p>
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[11px] font-bold"
                    >
                      <EyeIcon className="size-3.5" />
                      {lo("ເບິ່ງ", "View")}
                    </a>
                    <a
                      href={doc.url}
                      download={doc.fileName}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-[#4f46e5] text-white hover:bg-[#4338ca] text-[11px] font-bold"
                    >
                      <DownloadIcon className="size-3.5" />
                      {lo("ດາວໂຫຼດ", "Download")}
                    </a>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
                  <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-1">
                    {lo("ນ້ຳໜັກ WIM", "WIM Weight")}
                  </p>
                  <p className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                    {lo("ແຈ້ງ: ", "Decl: ")}
                    {formatNumber(detail.declaredWeight)}T
                  </p>
                  <WimVarianceBadge
                    declared={detail.declaredWeight}
                    actual={detail.actualWeight}
                    lang={lang}
                  />
                  {detail.wimStation && (
                    <p className="text-[10px] text-[#94a3b8] mt-1">
                      {detail.wimStation} · {detail.wimTime}
                    </p>
                  )}
                </div>
                <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
                  <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-1">
                    {lo("ດ່ານ", "Checkpoint")}
                  </p>
                  <p className="text-[13px] font-bold text-[#1e293b] dark:text-white">
                    {lang === "lo"
                      ? CHECKPOINTS.find((c) => c.id === detail.checkpointId)
                          ?.name
                      : CHECKPOINTS.find((c) => c.id === detail.checkpointId)
                          ?.nameEn}
                  </p>
                  <p className="text-[10px] text-[#94a3b8]">
                    {detail.checkpointId}
                  </p>
                </div>
              </div>

              {/* Real photos + video captured by the WIM scale for this plate */}
              <WimCapturePanel plate={detail.plate} />

              <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-2">
                  {lo("ອ້າງອີງ Cross-Module", "Cross-Module References")}
                </p>
                <div className="flex flex-col gap-1.5">
                  {[
                    {
                      label: "E-Permit",
                      value: detail.ePermitRef,
                      color: "text-indigo-600 dark:text-indigo-400",
                    },
                    {
                      label: lo("ການຈຳໜ່າຍ", "Sales Decl."),
                      value: detail.salesRef,
                      color: "text-emerald-600 dark:text-emerald-400",
                    },
                    {
                      label: "TaxRIS",
                      value: detail.taxRisRef,
                      color: "text-amber-600 dark:text-amber-400",
                    },
                  ].map((r) => (
                    <div key={r.label} className="flex items-center gap-2">
                      <span className="text-[11px] text-[#94a3b8] w-24 shrink-0">
                        {r.label}:
                      </span>
                      <span
                        className={`text-[11px] font-mono font-bold ${r.color}`}
                      >
                        {r.value || "-"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div
                className="rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] p-3 dark:border-[#4f46e5]/30 dark:bg-[#1e1b4b]/40"
                data-testid={`manifest-tax-workflow-${detail.id}`}
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-[#1a1d2e] text-[#4f46e5] dark:bg-[#141625]">
                      <QrCodeIcon className="size-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {lo("ຂັ້ນຕອນພາສີ ແລະ QR ຊຳລະ", "Tax & QR Payment Workflow")}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#64748b] dark:text-[#cbd5e1] font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {lo(
                          "ກົມພາສີອະນຸມັດໃບແຈ້ງພາສີ, ບໍລິສັດສະແກນ QR ເພື່ອຊຳລະ, ແລ້ວຈຶ່ງໄປຂັ້ນກວດ/ຂົນສົ່ງ",
                          "Customs approves the tax notice, the company scans the QR to pay, then the flow continues to inspection/transport.",
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      className={`border-0 text-[10px] ${getTaxStatusClass(
                        detailTaxDeclaration?.approvalStatus,
                      )}`}
                    >
                      {getTaxApprovalLabel(detailTaxDeclaration?.approvalStatus, lang)}
                    </Badge>
                    <Badge
                      className={`border-0 text-[10px] ${getTaxStatusClass(
                        detailTaxDeclaration?.paymentStatus,
                      )}`}
                    >
                      {getTaxPaymentLabel(detailTaxDeclaration?.paymentStatus, lang)}
                    </Badge>
                  </div>
                </div>

                <WorkflowPaymentStepCard
                  title="Manifest/per-truck tax"
                  providerLabel={lo("Customs Payment API", "Customs Payment API")}
                  providerBadge="TaxRIS"
                  status={detailTaxDeclaration?.paymentStatus ?? (detailTaxDeclaration ? "pending" : "not_created")}
                  amount={detailTaxDeclaration?.taxAmount ?? null}
                  currency="LAK"
                  reference={detailTaxDeclaration?.id ?? detail.taxRisRef ?? null}
                  paidAt={detailTaxDeclaration?.paidAt ? formatLaoDateTime(detailTaxDeclaration.paidAt) : null}
                  qrValue={
                    detailTaxDeclaration
                      ? buildManifestTaxQrValue(detail, detailTaxDeclaration)
                      : null
                  }
                  description={lo(
                    "ພາສີຕາມລົດ/Manifest ໃຊ້ pattern ດຽວກັນ: ອອກ QR, ກວດສະຖານະ, ແລະຈຳລອງຊຳລະໃນ dev ກ່ອນໄປຂັ້ນກວດ/ຂົນສົ່ງ",
                    "Manifest/per-truck tax uses the same pattern: issue QR, check status, and simulate payment in dev before inspection/transport.",
                  )}
                  language={lang}
                  generateAction={
                    detailTaxDeclaration &&
                    detailTaxDeclaration.approvalStatus !== "approved" &&
                    detailTaxDeclaration.approvalStatus !== "rejected"
                      ? {
                          loading: routingBusy,
                          disabled: routingBusy,
                          onClick: async () => {
                            if (!detailTaxDeclaration) return;
                            setRoutingBusy(true);
                            try {
                              await taxDeclarations.review(detailTaxDeclaration.id, "approve");
                              await queryClient.invalidateQueries({
                                queryKey: MANIFEST_QUERY_KEY,
                              });
                              toast({
                                variant: "success",
                                title: lo("ອະນຸມັດໃບແຈ້ງພາສີແລ້ວ", "Tax declaration approved"),
                                description: detailTaxDeclaration.id,
                              });
                            } catch (err) {
                              toast({
                                title: lo("ອະນຸມັດໃບພາສີບໍ່ສຳເລັດ", "Tax approval failed"),
                                description:
                                  err instanceof Error ? err.message : String(err ?? ""),
                                variant: "destructive",
                              });
                            } finally {
                              setRoutingBusy(false);
                            }
                          },
                        }
                      : null
                  }
                  checkAction={{
                    disabled: routingBusy,
                    onClick: () => {
                      queryClient.invalidateQueries({ queryKey: MANIFEST_QUERY_KEY });
                    },
                  }}
                  simulateAction={
                    detailTaxDeclaration &&
                    detailTaxDeclaration.approvalStatus !== "rejected" &&
                    detailTaxDeclaration.paymentStatus !== "paid"
                      ? {
                          loading: routingBusy,
                          disabled: routingBusy,
                          onClick: async () => {
                            if (!detailTaxDeclaration) return;
                            setRoutingBusy(true);
                            try {
                              await taxDeclarations.verifyPayment(detailTaxDeclaration.id);
                              await queryClient.invalidateQueries({
                                queryKey: MANIFEST_QUERY_KEY,
                              });
                              toast({
                                variant: "success",
                                title: lo("ຢືນຢັນການຊຳລະແລ້ວ", "Payment verified"),
                                description: detailTaxDeclaration.id,
                              });
                            } catch (err) {
                              toast({
                                title: lo("ຢືນຢັນການຊຳລະບໍ່ສຳເລັດ", "Payment verification failed"),
                                description:
                                  err instanceof Error ? err.message : String(err ?? ""),
                                variant: "destructive",
                              });
                            } finally {
                              setRoutingBusy(false);
                            }
                          },
                        }
                      : null
                  }
                />

                <div className="grid gap-3 md:grid-cols-[150px_1fr]">
                  <div className="flex justify-center rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] p-2 dark:border-[#4f46e5]/30 dark:bg-[#0f111a]">
                    {detailTaxDeclaration ? (
                      <RealQrCode
                        value={buildManifestTaxQrValue(detail, detailTaxDeclaration)}
                        size={132}
                        className="rounded-lg"
                      />
                    ) : (
                      <div className="flex size-[132px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#c7d2fe] dark:border-[#312e5f] text-center text-[10px] text-[#64748b] dark:border-[#4f46e5]/30 dark:text-[#94a3b8]">
                        <LockIcon className="size-4" />
                        {lo("ລໍຖ້າໃບພາສີ", "Waiting for tax notice")}
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        [
                          lo("ໃບແຈ້ງພາສີ", "Tax declaration"),
                          detailTaxDeclaration?.id || "-",
                        ],
                        [
                          lo("ມູນຄ່າພາສີ", "Tax amount"),
                          detailTaxDeclaration
                            ? `${formatNumber(detailTaxDeclaration.taxAmount)} LAK`
                            : "-",
                        ],
                        [
                          lo("ປະລິມານ", "Taxed qty"),
                          detailTaxDeclaration
                            ? `${formatNumber(detailTaxDeclaration.taxedQty)} ໂຕນ`
                            : `${formatNumber(detail.declaredWeight)} ໂຕນ`,
                        ],
                        [
                          lo("ເວລາຊຳລະ", "Paid at"),
                          detailTaxDeclaration?.paidAt
                            ? formatLaoDateTime(detailTaxDeclaration.paidAt) || "-"
                            : "-",
                        ],
                      ].map(([label, value]) => (
                        <div
                          key={String(label)}
                          className="rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] bg-white/80 p-2 dark:border-[#4f46e5]/30 dark:bg-[#141625]"
                        >
                          <p className="text-[9px] uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                            {label}
                          </p>
                          <p className="truncate text-[11px] font-semibold text-[#1e293b] dark:text-white">
                            {String(value)}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] bg-white/70 dark:bg-[#12141f]/70 p-2 text-[11px] text-[#475569] dark:border-[#4f46e5]/30 dark:bg-[#141625] dark:text-[#cbd5e1]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border-0 bg-white dark:bg-[#1a1d2e] text-[#4f46e5] dark:bg-[#0f111a] dark:text-[#a5b4fc]">
                          {lo("ບໍລິສັດເລືອກລົດ", "Company selects truck")}
                        </Badge>
                        <ChevronRightIcon className="size-3 text-[#94a3b8]" />
                        <Badge className="border-0 bg-white dark:bg-[#1a1d2e] text-[#4f46e5] dark:bg-[#0f111a] dark:text-[#a5b4fc]">
                          {lo("ກົມພາສີອອກ QR", "Customs issues QR")}
                        </Badge>
                        <ChevronRightIcon className="size-3 text-[#94a3b8]" />
                        <Badge className="border-0 bg-white dark:bg-[#1a1d2e] text-[#4f46e5] dark:bg-[#0f111a] dark:text-[#a5b4fc]">
                          {lo("ບໍລິສັດຊຳລະ", "Company pays")}
                        </Badge>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#bae6fd] bg-[#f0f9ff] p-2 dark:border-[#075985] dark:bg-[#082f49]/60">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold text-[#075985] dark:text-[#7dd3fc] font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ກວດຄຸນນະພາບແຮ່ກ່ອນຂົນສົ່ງ", "Pre-transport quality inspection")}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#0369a1] dark:text-[#bae6fd]">
                            {latestInspection ? lo("ມີຜົນກວດແລ້ວ", "Inspection result available") : lo("ລໍຖ້າລົດມາໃຫ້ກວດ / ດ່ານ B", "Waiting for truck inspection / Gate B")}
                          </p>
                        </div>
                        {latestInspection && (
                          <Badge
                            className={`border-0 text-[10px] ${getInspectionResultClass(
                              latestInspection.result,
                            )}`}
                          >
                            {getInspectionResultLabel(latestInspection.result, lang)}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      {!detailTaxDeclaration ? (
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          {detail.approvalStatus === "approved"
                            ? lo("ກຳລັງລໍຖ້າລະບົບສ້າງໃບແຈ້ງພາສີ", "Waiting for the tax notice to be created")
                            : lo("ອະນຸມັດ Manifest ກ່ອນ ເພື່ອສ້າງໃບແຈ້ງພາສີ", "Approve the manifest first to create the tax notice")}
                        </span>
                      ) : (
                        <>
                          {detailTaxDeclaration.approvalStatus !== "approved" &&
                            detailTaxDeclaration.approvalStatus !== "rejected" && (
                              <button
                                type="button"
                                disabled={routingBusy}
                                onClick={async () => {
                                  if (!detailTaxDeclaration) return;
                                  setRoutingBusy(true);
                                  try {
                                    await taxDeclarations.review(detailTaxDeclaration.id, "approve");
                                    await queryClient.invalidateQueries({
                                      queryKey: MANIFEST_QUERY_KEY,
                                    });
                                    toast({
                                      variant: "success",
                                      title: lo("ອະນຸມັດໃບແຈ້ງພາສີແລ້ວ", "Tax declaration approved"),
                                      description: detailTaxDeclaration.id,
                                    });
                                  } catch (err) {
                                    toast({
                                      title: lo("ອະນຸມັດໃບພາສີບໍ່ສຳເລັດ", "Tax approval failed"),
                                      description:
                                        err instanceof Error ? err.message : String(err ?? ""),
                                      variant: "destructive",
                                    });
                                  } finally {
                                    setRoutingBusy(false);
                                  }
                                }}
                                className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                              >
                                {lo("ອະນຸມັດໃບພາສີ", "Approve tax")}
                              </button>
                            )}
                          {detailTaxDeclaration.approvalStatus !== "rejected" &&
                            detailTaxDeclaration.paymentStatus !== "paid" && (
                              <button
                                type="button"
                                disabled={routingBusy}
                                onClick={async () => {
                                  if (!detailTaxDeclaration) return;
                                  setRoutingBusy(true);
                                  try {
                                    await taxDeclarations.verifyPayment(detailTaxDeclaration.id);
                                    await queryClient.invalidateQueries({
                                      queryKey: MANIFEST_QUERY_KEY,
                                    });
                                    toast({
                                      variant: "success",
                                      title: lo("ຢືນຢັນການຊຳລະແລ້ວ", "Payment verified"),
                                      description: detailTaxDeclaration.id,
                                    });
                                  } catch (err) {
                                    toast({
                                      title: lo("ຢືນຢັນການຊຳລະບໍ່ສຳເລັດ", "Payment verification failed"),
                                      description:
                                        err instanceof Error ? err.message : String(err ?? ""),
                                      variant: "destructive",
                                    });
                                  } finally {
                                    setRoutingBusy(false);
                                  }
                                }}
                                className="h-8 rounded-lg bg-[#4f46e5] px-3 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                              >
                                {lo("ຢືນຢັນຊຳລະ", "Verify payment")}
                              </button>
                            )}
                          {detailTaxDeclaration.approvalStatus !== "rejected" &&
                            detailTaxDeclaration.paymentStatus !== "paid" && (
                              <button
                                type="button"
                                disabled={routingBusy}
                                onClick={async () => {
                                  if (!detailTaxDeclaration) return;
                                  setRoutingBusy(true);
                                  try {
                                    await taxDeclarations.review(detailTaxDeclaration.id, "reject", lo("ປະຕິເສດຈາກ detail manifest", "Rejected from manifest detail"));
                                    await queryClient.invalidateQueries({
                                      queryKey: MANIFEST_QUERY_KEY,
                                    });
                                    toast({
                                      variant: "success",
                                      title: lo("ປະຕິເສດໃບພາສີແລ້ວ", "Tax declaration rejected"),
                                      description: detailTaxDeclaration.id,
                                    });
                                  } catch (err) {
                                    toast({
                                      title: lo("ປະຕິເສດໃບພາສີບໍ່ສຳເລັດ", "Tax rejection failed"),
                                      description:
                                        err instanceof Error ? err.message : String(err ?? ""),
                                      variant: "destructive",
                                    });
                                  } finally {
                                    setRoutingBusy(false);
                                  }
                                }}
                                className="h-8 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                              >
                                {lo("ປະຕິເສດໃບພາສີ", "Reject tax")}
                              </button>
                            )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="size-8 rounded-lg bg-[#eef2ff] dark:bg-[#1e1b4b] flex items-center justify-center">
                      <ClipboardCheckIcon className="size-4 text-[#4f46e5]" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {lo("ປະຫວັດການກວດດ່ານ", "Checkpoint Inspection History")}
                      </p>
                      <p className="text-[10px] text-[#94a3b8]">
                        {lo(
                          "ຜົນທີ່ສົ່ງຈາກ mobile checklist",
                          "Submitted from the mobile checklist",
                        )}
                      </p>
                    </div>
                  </div>
                  {latestInspection && (
                    <Badge
                      className={`border-0 text-[10px] ${getInspectionResultClass(
                        latestInspection.result,
                      )}`}
                    >
                      {getInspectionResultLabel(latestInspection.result, lang)}
                    </Badge>
                  )}
                </div>
                <div
                  data-testid="manifest-inspection-form"
                  className="mb-3 rounded-lg border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] p-2.5 dark:border-[#3730a3] dark:bg-[#1e1b4b]/40"
                >
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <label className="text-[10px] font-semibold text-[#475569] dark:text-[#cbd5e1]">
                      {lo("ນ້ຳໜັກກວດຈິງ (T)", "Inspected weight (T)")}
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={inspectionForm.actualWeight}
                        onChange={(event) =>
                          setInspectionForm((prev) => ({
                            ...prev,
                            actualWeight: event.target.value,
                          }))
                        }
                        className="mt-1 h-8 bg-white dark:bg-[#1a1d2e] text-[12px] dark:bg-[#0f111a]"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-[#475569] dark:text-[#cbd5e1]">
                      {lo("ປ້າຍທີ່ເຫັນ", "Plate seen")}
                      <Input
                        value={inspectionForm.plateSeen}
                        onChange={(event) =>
                          setInspectionForm((prev) => ({
                            ...prev,
                            plateSeen: event.target.value,
                          }))
                        }
                        className="mt-1 h-8 bg-white dark:bg-[#1a1d2e] text-[12px] dark:bg-[#0f111a]"
                      />
                    </label>
                  </div>
                  <label className="mt-2 block text-[10px] font-semibold text-[#475569] dark:text-[#cbd5e1]">
                    {lo("ໝາຍເຫດການກວດ", "Inspection notes")}
                    <textarea
                      value={inspectionForm.notes}
                      onChange={(event) =>
                        setInspectionForm((prev) => ({
                          ...prev,
                          notes: event.target.value,
                        }))
                      }
                      rows={2}
                      className="mt-1 w-full resize-none rounded-md border border-[#dbe4ff] bg-white dark:bg-[#1a1d2e] px-2 py-1.5 text-[12px] text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] dark:border-[#2d3348] dark:bg-[#0f111a] dark:text-white"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      data-testid="button-submit-inspection-pass"
                      disabled={routingBusy}
                      onClick={() => handleSubmitInspection("pass")}
                      className="h-8 bg-emerald-600 px-2.5 text-[11px] text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2Icon className="mr-1 size-3.5" />
                      {lo("ຜ່ານ", "Pass")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="button-submit-inspection-hold"
                      disabled={routingBusy}
                      onClick={() => handleSubmitInspection("hold")}
                      className="h-8 px-2.5 text-[11px]"
                    >
                      <ClockIcon className="mr-1 size-3.5" />
                      {lo("ພັກການກວດ", "Hold")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="button-submit-inspection-fail"
                      disabled={routingBusy}
                      onClick={() => handleSubmitInspection("fail")}
                      className="h-8 border-red-200 px-2.5 text-[11px] text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"
                    >
                      <XIcon className="mr-1 size-3.5" />
                      {lo("ບໍ່ຜ່ານ", "Fail")}
                    </Button>
                  </div>
                </div>
                {bundleLoading ? (
                  <div className="flex items-center gap-2 text-[11px] text-[#64748b]">
                    <RefreshCwIcon className="size-3.5 animate-spin" />
                    {lo("ກຳລັງໂຫຼດຜົນກວດ...", "Loading inspections...")}
                  </div>
                ) : bundleError ? (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-2 text-[11px] text-red-700 dark:text-red-300">
                    <AlertTriangleIcon className="size-3.5 mt-0.5 shrink-0" />
                    <span>
                      {bundleError instanceof Error
                        ? bundleError.message
                        : lo("ໂຫຼດຜົນກວດບໍ່ສຳເລັດ", "Unable to load inspections")}
                    </span>
                  </div>
                ) : !latestInspection ? (
                  <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                    {lo(
                      "ຍັງບໍ່ມີການກວດຈາກດ່ານສຳລັບ Manifest ນີ້",
                      "No checkpoint inspection has been submitted for this manifest yet.",
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        [
                          lo("ດ່ານ", "Checkpoint"),
                          latestInspection.checkpoint_name ||
                            latestInspection.checkpoint_code ||
                            "-",
                        ],
                        [
                          lo("ເຈົ້າໜ້າທີ່", "Officer"),
                          latestInspection.officer_name || "-",
                        ],
                        [
                          lo("ນ້ຳໜັກຈິງ", "Actual weight"),
                          `${formatInspectionNumber(latestInspection.actual_weight)}T`,
                        ],
                        [
                          lo("Variance", "Variance"),
                          `${formatInspectionNumber(
                            latestInspection.weight_variance_percent,
                          )}%`,
                        ],
                      ].map(([label, value]) => (
                        <div
                          key={String(label)}
                          className="rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-2"
                        >
                          <p className="text-[9px] uppercase tracking-wider text-[#94a3b8]">
                            {label}
                          </p>
                          <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate">
                            {String(value)}
                          </p>
                        </div>
                      ))}
                    </div>
                    {(latestInspection.notes || latestInspection.plate_seen) && (
                      <div className="rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-2 text-[11px] text-[#475569] dark:text-[#cbd5e1]">
                        {latestInspection.plate_seen && (
                          <p>
                            <span className="font-semibold">
                              {lo("ປ້າຍທີ່ເຫັນ:", "Plate seen:")}
                            </span>{" "}
                            {latestInspection.plate_seen}
                          </p>
                        )}
                        {latestInspection.notes && (
                          <p className="mt-1 whitespace-pre-wrap">
                            {latestInspection.notes}
                          </p>
                        )}
                      </div>
                    )}
                    {latestInspectionFailedItems.length > 0 && (
                      <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/20 p-2">
                        <p className="text-[10px] font-bold text-red-700 dark:text-red-300 mb-1.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                          {lo("ລາຍການທີ່ບໍ່ຜ່ານ", "Failed checklist items")}
                        </p>
                        <div className="space-y-1.5">
                          {latestInspectionFailedItems.map((item) => (
                            <div key={item.id || item.item_key} className="text-[11px]">
                              <p className="font-semibold text-red-800 dark:text-red-200">
                                {lang === "lo"
                                  ? item.label_lao || item.label_en || item.item_key
                                  : item.label_en || item.label_lao || item.item_key}
                                {item.blocks_clearance_on_fail ? " • blocking" : ""}
                              </p>
                              {item.notes && (
                                <p className="text-red-700/80 dark:text-red-300/80">
                                  {item.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {Array.isArray(latestInspection.evidence) &&
                      latestInspection.evidence.length > 0 && (
                        <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-2">
                          <p className="text-[10px] font-bold text-[#1e293b] dark:text-white mb-1.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ຫຼັກຖານ", "Evidence")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {latestInspection.evidence.map((ev, i) => {
                              const url =
                                typeof ev === "string"
                                  ? ev
                                  : ev && typeof ev === "object"
                                    ? ((ev as any).url ?? (ev as any).uri ?? null)
                                    : null;
                              if (!url) {
                                return (
                                  <span
                                    key={i}
                                    className="text-[10px] text-[#64748b] dark:text-[#94a3b8] break-all"
                                  >
                                    {typeof ev === "string"
                                      ? ev
                                      : JSON.stringify(ev)}
                                  </span>
                                );
                              }
                              const isImage = /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(
                                String(url),
                              );
                              return isImage ? (
                                <a
                                  key={i}
                                  href={String(url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <img
                                    src={String(url)}
                                    alt={`evidence-${i + 1}`}
                                    className="size-14 rounded-md object-cover border border-[#e2e8f0] dark:border-[#2d3348]"
                                  />
                                </a>
                              ) : (
                                <a
                                  key={i}
                                  href={String(url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-[#4f46e5] underline break-all"
                                >
                                  {lo("ໄຟລ໌", "File")} {i + 1}
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    {recentInspectionRows.length > 1 && (
                      <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-2 space-y-1.5">
                        {recentInspectionRows.slice(1).map((inspection) => (
                          <div
                            key={inspection.id}
                            className="flex items-center justify-between gap-2 text-[10px]"
                          >
                            <span className="text-[#64748b] truncate">
                              {formatLaoDateTime(inspection.inspected_at) || "-"} ·{" "}
                              {inspection.checkpoint_code || "-"}
                            </span>
                            <Badge
                              className={`border-0 text-[9px] ${getInspectionResultClass(
                                inspection.result,
                              )}`}
                            >
                              {getInspectionResultLabel(inspection.result, lang)}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {detail.notes && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangleIcon className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                    <p className="text-[11px] text-red-700 dark:text-red-400 font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {detail.notes}
                    </p>
                  </div>
                </div>
              )}
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider font-semibold">
                      {lo("Workflow / Stockyard Routing", "Workflow / Stockyard Routing")}
                    </p>
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo(
                        "ກຳນົດປາຍທາງກ່ອນບັນທຶກການມາຮອດ ຫຼື ປິດ Manifest",
                        "Set routing before arrival/close so stockyard posting can run",
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge className="border-0 text-[10px] bg-white dark:bg-[#1a1d2e] text-[#64748b]">
                      {detail.approvalStatus || "pending_review"}
                    </Badge>
                    <Badge className={`border-0 text-[10px] ${STATUS_CONFIG[detail.status].cls}`}>
                      {lo(STATUS_CONFIG[detail.status].lo, STATUS_CONFIG[detail.status].en)}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[#64748b] font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("ຕົ້ນທາງ", "Origin Type")}
                    </span>
                    <select
                      value={detailRouting.originType}
                      onChange={(e) =>
                        setDetailRouting((prev) => ({
                          ...prev,
                          originType: e.target.value as MovementEndpointType | "",
                        }))
                      }
                      className="h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] px-2 text-xs"
                    >
                      <option value="">{lo("ບໍ່ລະບຸ", "Unspecified")}</option>
                      <option value="mine">{lo("ບໍ່ແຮ່", "Mine")}</option>
                      <option value="project">{lo("ໂຄງການ", "Project")}</option>
                      <option value="stockyard">{lo("ລານ/ສາງ", "Stockyard")}</option>
                      <option value="buyer">{lo("ຜູ້ຊື້", "Buyer")}</option>
                      <option value="export">{lo("ສົ່ງອອກ", "Export")}</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[#64748b] font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("ປາຍທາງ", "Destination Type")}
                    </span>
                    <select
                      value={detailRouting.destinationType}
                      onChange={(e) =>
                        setDetailRouting((prev) => ({
                          ...prev,
                          destinationType: e.target.value as MovementEndpointType | "",
                        }))
                      }
                      className="h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] px-2 text-xs"
                    >
                      <option value="">{lo("ບໍ່ລະບຸ", "Unspecified")}</option>
                      <option value="mine">{lo("ບໍ່ແຮ່", "Mine")}</option>
                      <option value="project">{lo("ໂຄງການ", "Project")}</option>
                      <option value="stockyard">{lo("ລານ/ສາງ", "Stockyard")}</option>
                      <option value="buyer">{lo("ຜູ້ຊື້", "Buyer")}</option>
                      <option value="export">{lo("ສົ່ງອອກ", "Export")}</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[#64748b] font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("ລານ/ສາງ", "Stockyard")}
                    </span>
                    <select
                      value={detailRouting.stockyardId}
                      onChange={(e) =>
                        setDetailRouting((prev) => ({
                          ...prev,
                          stockyardId: e.target.value,
                          zoneId: "",
                        }))
                      }
                      className="h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] px-2 text-xs"
                    >
                      <option value="">{lo("ບໍ່ກ່ຽວກັບສາງ", "No stockyard")}</option>
                      {stockyards.map((yard: any) => (
                        <option key={yard.id} value={yard.id}>
                          {yard.nameLo || yard.name || yard.location || `#${yard.id}`}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[#64748b] font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("Zone", "Zone")}
                    </span>
                    <select
                      value={detailRouting.zoneId}
                      onChange={(e) =>
                        setDetailRouting((prev) => ({
                          ...prev,
                          zoneId: e.target.value,
                        }))
                      }
                      disabled={!detailRouting.stockyardId}
                      className="h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#141625] px-2 text-xs disabled:opacity-50"
                    >
                      <option value="">
                        {lo("Auto / ຕາມແຮ່", "Auto / by mineral")}
                      </option>
                      {stockyardZones.map((zone: any) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.name || zone.zoneName || zone.mineralType || `#${zone.id}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {detail.stockyardTransactionId && (
                  <div className="mt-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2.5 py-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                    stockyard_transaction_id: {detail.stockyardTransactionId}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2 mt-3">
                  <button
                    type="button"
                    disabled={routingBusy}
                    onClick={handleSaveRouting}
                    className="h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-xs font-semibold text-[#334155] dark:text-[#cbd5e1] hover:bg-white dark:bg-[#1a1d2e] disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                  >
                    {lo("ບັນທຶກ Routing", "Save Routing")}
                  </button>
                  {detail.approvalStatus !== "approved" && detail.status !== "cancelled" && (
                    <button
                      type="button"
                      disabled={routingBusy}
                      onClick={() => handleReviewManifest("approve")}
                      className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ອະນຸມັດ", "Approve")}
                    </button>
                  )}
                  {detail.status !== "cancelled" && detail.approvalStatus !== "rejected" && (
                    <button
                      type="button"
                      disabled={routingBusy}
                      onClick={() => handleReviewManifest("reject")}
                      className="h-8 px-3 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ປະຕິເສດ", "Reject")}
                    </button>
                  )}
                  {detail.approvalStatus === "approved" &&
                    !["arrived", "closed", "cancelled"].includes(detail.status) && (
                      <button
                        type="button"
                        disabled={routingBusy}
                        onClick={() => handleManifestLifecycle("mark-arrived")}
                        className="h-8 px-3 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-700 disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                      >
                        {lo("ບັນທຶກມາຮອດ", "Mark Arrived")}
                      </button>
                    )}
                  {detail.approvalStatus === "approved" && detail.status !== "closed" && detail.status !== "cancelled" && (
                    <button
                      type="button"
                      disabled={routingBusy}
                      onClick={() => handleManifestLifecycle("close")}
                      className="h-8 px-3 rounded-lg bg-[#4f46e5] text-white text-xs font-semibold hover:bg-[#4338ca] disabled:opacity-50 font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ປິດ Manifest", "Close")}
                    </button>
                  )}
                </div>
              </div>
              {(detail.issuedBy || detail.issuedAt) && (
                <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
                  <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-2">
                    {lo("ໝ4່ວງທາງອອດິດ (Audit Trail)", "Audit Trail")}
                  </p>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#94a3b8] w-28">
                        {lo("ໜ້ອອກໃບ:", "Issued by:")}
                      </span>
                      <span className="text-[11px] font-semibold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {detail.issuedBy || "-"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[#94a3b8] w-28">
                        {lo("ເວລາອອກໃບ:", "Issued at:")}
                      </span>
                      <span className="text-[11px] font-mono text-[#64748b]">
                        {detail.issuedAt || "-"}
                      </span>
                    </div>
                    {detail.passedAt && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#94a3b8] w-28">
                          {lo("ຜ່ານດ່ານ:", "Passed at:")}
                        </span>
                        <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                          {detail.passedAt}
                        </span>
                      </div>
                    )}
                    {detail.customsRef && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#94a3b8] w-28">
                          {lo("D-41 Ref:", "D-41 Ref:")}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-emerald-600">
                          {detail.customsRef}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    if (detail.actualWeight === null) handleWimSync(detail.id);
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[#0891b2] text-white hover:bg-[#0e7490] font-['Noto_Sans_Lao','Inter',sans-serif]"
                >
                  <ScaleIcon className="w-4 h-4" />
                  {lo("Sync WIM", "Sync WIM")}
                </button>
                <button
                  onClick={() => handlePrintManifest(detail.id)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] font-['Noto_Sans_Lao','Inter',sans-serif]"
                >
                  <PrinterIcon className="w-4 h-4" />
                  {lo("ພິມ QR", "Print QR")}
                </button>
                {!detail.customsRef && (
                  <button
                    onClick={() => setExportDeclId(detail.id)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white font-['Noto_Sans_Lao','Inter',sans-serif]"
                  >
                    <FileTextIcon className="w-4 h-4" />
                    {lo("ສ້າງໃບແຈ້ງພາສີ (D-41)", "Create Customs Decl. (D-41)")}
                  </button>
                )}
                {detail.customsRef && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <CheckIcon className="w-4 h-4 text-emerald-600" />
                    <span className="text-[12px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {detail.customsRef}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <aside
              className="h-fit rounded-xl border border-[#deddff] bg-white dark:bg-[#1a1d2e] shadow-sm dark:border-[#2d3348] dark:bg-[#1a1d2e] lg:sticky lg:top-[150px]"
              data-testid="transport-manifest-workflow-rail"
            >
              <div className="flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] px-5 py-4 dark:border-[#2d3348] dark:bg-[#141625]">
                <div className="flex items-center gap-2">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b]">
                    <GitBranchIcon className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#202020] dark:text-white">
                      {lo("ການຕິດຕາມ Workflow", "Workflow Tracking")}
                    </h3>
                    <p className="text-[10px] text-[#94a3b8]">
                      {lo("Manifest → Tax QR → ກວດຄຸນນະພາບ", "Manifest → Tax QR → Quality")}
                    </p>
                  </div>
                </div>
                <Badge className={`border-0 text-[10px] ${STATUS_CONFIG[detail.status].cls}`}>
                  {lo(STATUS_CONFIG[detail.status].lo, STATUS_CONFIG[detail.status].en)}
                </Badge>
              </div>
              <div className="px-5 py-4">
                {detailWorkflowSteps.map((step, index) => {
                  const style = getManifestWorkflowStepClass(step.status);
                  const isLast = index === detailWorkflowSteps.length - 1;
                  const title = lang === "lo" ? step.titleLo : step.titleEn;
                  const role = lang === "lo" ? step.roleLo : step.roleEn;
                  const description =
                    lang === "lo" ? step.descriptionLo : step.descriptionEn;
                  return (
                    <div key={step.key} className="flex gap-3">
                      <div className="flex shrink-0 flex-col items-center pt-2">
                        <div
                          className={`z-10 flex size-7 items-center justify-center rounded-full border-2 text-[10px] font-bold ${style.dot}`}
                        >
                          {step.status === "completed" ? (
                            <CheckIcon className="size-3.5" />
                          ) : step.status === "rejected" ? (
                            <XIcon className="size-3.5" />
                          ) : step.status === "active" ? (
                            <ClockIcon className="size-3.5" />
                          ) : (
                            index + 1
                          )}
                        </div>
                        {!isLast && (
                          <div
                            className={`mt-1 min-h-[18px] w-0.5 flex-1 ${style.line}`}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pb-4">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold text-[#94a3b8]">
                            {lo("ຂັ້ນຕອນ", "Step")} {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#1e293b] dark:text-white">
                            {title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                          >
                            {getManifestWorkflowStatusLabel(step.status, lang)}
                          </span>
                        </div>
                        <div className={`rounded-xl border p-3 ${style.card}`}>
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-white dark:bg-[#1a1d2e] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5] dark:bg-[#0f111a] dark:text-[#a5b4fc]">
                              {role}
                            </span>
                            {step.meta && (
                              <span className="truncate font-mono text-[10px] text-[#64748b] dark:text-[#94a3b8]">
                                {step.meta}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-5 text-[#475569] dark:text-[#cbd5e1]">
                            {description}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] px-5 py-4 dark:border-[#2d3348]">
                <div className="rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] p-3 dark:border-[#4f46e5]/30 dark:bg-[#1e1b4b]/40">
                  <p className="text-[11px] font-bold text-[#4f46e5] dark:text-[#a5b4fc]">
                    {lo("ຂັ້ນຖັດໄປ", "Next action")}
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-[#475569] dark:text-[#cbd5e1]">
                    {(() => {
                      const activeStep =
                        detailWorkflowSteps.find(
                          (step) => step.status === "active",
                        ) ||
                        detailWorkflowSteps.find(
                          (step) => step.status === "waiting",
                        );
                      if (!activeStep) {
                        return lo(
                          "Workflow ຂອງ Manifest ນີ້ສຳເລັດແລ້ວ",
                          "This manifest workflow is complete.",
                        );
                      }
                      return lang === "lo"
                        ? activeStep.descriptionLo
                        : activeStep.descriptionEn;
                    })()}
                  </p>
                </div>
              </div>
            </aside>
            </div>
            </div>
          ) : (
            <div className="mx-auto flex min-h-[360px] max-w-[960px] items-center justify-center px-4 py-10 sm:px-6">
              <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-6 text-center shadow-sm dark:border-[#2d3348] dark:bg-[#1a1d2e]">
                <RefreshCwIcon className="mx-auto mb-3 size-6 animate-spin text-[#4f46e5]" />
                <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {lo("ກຳລັງໂຫຼດລາຍລະອຽດ Manifest", "Loading manifest detail")}
                </p>
                <p className="mt-1 font-mono text-xs text-[#64748b] dark:text-[#94a3b8]">
                  {routeDetailId}
                </p>
              </div>
            </div>
          )}
          </div>
      )}

      {/* D-41 Export Declaration Modal */}
      {exportDeclId &&
        (() => {
          const m = manifests.find((x) => x.id === exportDeclId);
          if (!m) return null;
          const cp = CHECKPOINTS.find((c) => c.id === m.checkpointId);
          const declRef =
            "D41-" +
            new Date().getFullYear() +
            "-" +
            String(Math.floor(Math.random() * 9000) + 1000);
          return (
            <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-[560px] max-h-[90vh] overflow-y-auto shadow-2xl">
                <div className="bg-emerald-600 px-5 py-4 rounded-t-[20px] flex items-center justify-between">
                  <div>
                    <h2 className="text-[15px] font-bold text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo(
                        "ໃບແຈ້ງການສົ່ງອອກ / ພາສີ (D-41 / IM-8)",
                        "Export Declaration / Customs (D-41 / IM-8)",
                      )}
                    </h2>
                    <p className="text-[11px] text-emerald-100 mt-0.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo(
                        "ດຶງຂ້ອມູນອັດໂດຍອັດຈາກ Manifest",
                        "Auto-filled from Manifest",
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => setExportDeclId(null)}
                    className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      [lo("ເລກທີໃບ (D-41 Ref)", "D-41 Reference"), declRef],
                      [lo("ອ້າງອິງ Manifest", "Manifest Ref"), m.id],
                      [lo("ບອລິສັດ (Exporter)", "Exporter Company"), m.company],
                      [
                        lo("ປະເພດແຮ່ທາດ (Mineral)", "Mineral Type"),
                        <MineralIconLabel
                          mineral={m.mineral}
                          records={mineralIconRecords}
                          badgeClassName="size-5 rounded-md"
                          textClassName="font-['Noto_Sans_Lao','Inter',sans-serif]"
                        />,
                      ],
                      [
                        lo("ນ້ຳໝ1ກແຈ້ງ (Declared Wt.)", "Declared Weight"),
                        m.declaredWeight + " T",
                      ],
                      [
                        lo("ນ້ຳໝ1ກຊັ່ງ WIM", "WIM Actual Wt."),
                        m.actualWeight
                          ? m.actualWeight + " T"
                          : lo("ລອົຖ້າ", "Awaiting"),
                      ],
                      [
                        lo("ປະເທດເພີ່ງ໿ / ທ່າ", "Origin Country / Port"),
                        lo("ສ.ປ.ປ.ລາວ", "Lao PDR") + " / " + m.originMine,
                      ],
                      [
                        lo("ດ່ານພາສີປາຍທາງ", "Customs Checkpoint"),
                        (lang === "lo" ? cp?.name : cp?.nameEn) ||
                          m.checkpointId,
                      ],
                      [lo("ໝ1້ອອກໃບ", "Issued By"), m.issuedBy || officerName],
                      [
                        lo("ເວລາອອກໃບ", "Issued At"),
                        new Date().toLocaleString("lo-LA"),
                      ],
                    ].map(([label, val]) => (
                      <div
                        key={label as string}
                        className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]"
                      >
                        <p className="text-[10px] text-[#94a3b8] font-semibold mb-0.5 font-['Inter',sans-serif]">
                          {label as string}
                        </p>
                        <p className="text-[12px] font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                          {val}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      onClick={() => setExportDeclId(null)}
                      className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ຍົກເລີກ", "Cancel")}
                    </button>
                    <button
                      onClick={async () => {
                        const current = manifests.find(
                          (x) => x.id === exportDeclId,
                        );
                        const nextNotes = [
                          current?.notes,
                          `D-41 customs declaration: ${declRef}`,
                        ]
                          .filter(Boolean)
                          .join("\n");
                        try {
                          await patchTransportManifest(exportDeclId, {
                            notes: nextNotes,
                          });
                          await queryClient.invalidateQueries({
                            queryKey: MANIFEST_QUERY_KEY,
                          });
                          setManifests((prev) =>
                            prev.map((x) =>
                              x.id === exportDeclId
                                ? {
                                    ...x,
                                    customsRef: declRef,
                                    notes: nextNotes,
                                  }
                                : x,
                            ),
                          );
                        } catch (err) {
                          toast({
                            title: lo(
                              "ບັນທຶກ D-41 ບໍ່ສຳເລັດ",
                              "D-41 save failed",
                            ),
                            description:
                              err instanceof Error
                                ? err.message
                                : String(err ?? ""),
                            variant: "destructive",
                          });
                          return;
                        }
                        {
                          const auditEntry = { type: "customs_decl", manifestId: exportDeclId, declRef, officer: officerName, ts: Date.now() };
                          fetch("/api/audit-logs", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "customs_decl", entityType: "manifest", entityId: exportDeclId, details: auditEntry, performedBy: officerName }),
                            credentials: "include",
                          }).catch(() => {});
                          try {
                            const auditLog: unknown[] = JSON.parse(localStorage.getItem("mts_audit_log") ?? "[]"); // allowed: offline-capable checkpoint data — no API when in field
                            auditLog.unshift(auditEntry);
                            localStorage.setItem("mts_audit_log", JSON.stringify(auditLog.slice(0, 200))); // allowed: offline-capable checkpoint data
                          } catch (err) { console.warn("[Ignored Error]", err); }
                        }
                        toast({
                          title: lo(
                            "ອອກໃບແຈ້ງພາສີສຳເລີດ",
                            "Customs Declaration Issued",
                          ),
                          description: declRef,
                        });
                        setExportDeclId(null);
                      }}
                      className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]"
                    >
                      {lo("ອອກໃບແຈ້ງພາສີ", "Issue Customs Declaration")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        </>
      )}
      {/* Create form — renders inline within the page (Layout chrome
         stays visible: sidebar + top nav). Mirrors the create flow
         on /resource-calculation/create which is a real routed page. */}
      {createOpen && (
        <div
          className="w-full"
          role="region"
          aria-labelledby="manifest-create-title"
        >
          <div className="flex flex-col">
            {/* Sticky page header — back button + title + submit. Sticks
               below the global 64px top nav so it doesn't cover it.
               Full-width inner row so the back arrow sits flush at the
               left edge (sm:px-6 = 24px) and the action buttons sit
               flush at the right edge — matches /resource-calculation/create. */}
            <div className="sticky top-[64px] z-10 bg-white/95 dark:bg-[#1a1d2e]/95 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 sm:px-6 py-3">
              <div className="w-full flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeCreateGuarded}
                  className="size-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] flex items-center justify-center transition-colors shrink-0"
                  data-testid="button-close-manifest-modal"
                  title={lo("ກັບຄືນ", "Back")}
                >
                  <ArrowLeftIcon className="size-5" />
                </button>
                <div className="bg-[#eeedff] dark:bg-[#312e5f] rounded-xl p-2.5 shrink-0">
                  <TruckIcon className="size-5 text-[#4f46e5]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    id="manifest-create-title"
                    className="font-bold text-[#202020] dark:text-white text-lg sm:text-xl font-['Noto_Sans_Lao','Inter',sans-serif] truncate"
                  >
                    {lo("ສ້າງໃບກຳກັບການຂົນສົ່ງໃໝ່", "New Transport Manifest")}
                  </h3>
                  <p className="text-xs text-[#64748b] mt-0.5 font-['Noto_Sans_Lao','Inter',sans-serif] truncate">
                    {lo(
                      "ກຳນົດໃບກຳກັບຫຼາຍລົດ ຈາກໃບເຄື່ອນຍ້າຍແຮ່ທາດທີ່ອະນຸມັດ",
                      "Bundle multiple trucks under an approved e-permit",
                    )}
                  </p>
                </div>
                {/* Save-as-draft (outline) — matches the secondary
                    button on /resource-calculation/create. Lighter
                    gating: only requires a company. */}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="shrink-0 h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#e2e8f0] flex items-center justify-center transition-colors font-['Noto_Sans_Lao','Inter',sans-serif]"
                  data-testid="button-save-draft-manifest-top"
                >
                  <svg
                    className="size-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                  <span className="hidden sm:inline">
                    {lo("ບັນທຶກສະບັບຮ່າງ", "Save as Draft")}
                  </span>
                </button>
                {/* Submit button — mirrors the /resource-calculation/create
                    header chrome by placing the primary action top-right.
                    Locked states (license / vehicle docs / permit overflow
                    / WIM variance) reuse the same logic as the original
                    footer button. */}
                {(() => {
                  const licLocked =
                    newForm.company &&
                    getCompanyLicenseStatus(newForm.company) === "expired";
                  const vDocLocked = newForm.trucks.some(
                    (t) =>
                      t.companyVehicleId && vehicleDocsStatus(t.documents) === "expired",
                  );
                  const overPermit = shipmentRoundWeightExceedsPermit;
                  const firstTruckDeclared =
                    parseFloat(newForm.trucks[0]?.declaredWeight ?? "") || 0;
                  const wimOverLimit =
                    wimPreFetch !== null &&
                    firstTruckDeclared > 0 &&
                    wimPreFetch > firstTruckDeclared &&
                    Math.abs(
                      ((wimPreFetch - firstTruckDeclared) /
                        firstTruckDeclared) *
                        100,
                    ) > WIM_VARIANCE_THRESHOLD;
                  const declared = firstTruckDeclared;
                  const locked =
                    licLocked || vDocLocked || overPermit || wimOverLimit;
                  const lockReason = wimOverLimit
                    ? lo(
                        `🔒 WIM ${wimPreFetch}T > ແຈ້ງ ${declared}T`,
                        `🔒 WIM ${wimPreFetch}T > Declared ${declared}T`,
                      )
                    : licLocked
                      ? lo("🔒 ໃບອະນຸຍາດໝົດ", "🔒 License Expired")
                      : vDocLocked
                        ? lo("🔒 ເອກະສານລົດໝົດ", "🔒 Vehicle Docs Expired")
                        : overPermit
                          ? lo(
                              "🔒 ເກີນຍອດໃບເຄື່ອນຍ້າຍ",
                              "🔒 Exceeds permit",
                            )
                          : lo("🔒 ບໍ່ຜ່ານ", "🔒 Locked");
                  return (
                    <button
                      type="button"
                      onClick={handleCreate}
                      disabled={!!locked}
                      className={`shrink-0 px-4 sm:px-5 py-2 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 font-['Noto_Sans_Lao','Inter',sans-serif] transition-all ${
                        locked
                          ? "bg-[#e2e8f0] dark:bg-[#2d3348] text-[#94a3b8] cursor-not-allowed"
                          : "bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                      }`}
                      data-testid="button-submit-manifest-top"
                    >
                      {locked ? (
                        <LockIcon className="w-3.5 h-3.5" />
                      ) : (
                        <QrCodeIcon className="w-3.5 h-3.5" />
                      )}
                      <span className="truncate">
                        {locked ? lockReason : lo("ສ້າງ + ອອກ QR", "Create + QR")}
                      </span>
                    </button>
                  );
                })()}
              </div>
            </div>
          <div
            className="bg-white dark:bg-[#1a1d2e] w-full max-w-5xl mx-auto my-6 rounded-2xl flex flex-col border border-[#e2e8f0] dark:border-[#2d3348] shadow-sm"
          >
            {/* Step indicator — fixed (single step for now) */}
            <div className="px-5 pt-4 pb-1 flex items-center gap-2 shrink-0">
              <div className="h-1.5 flex-1 rounded-full bg-[#4f46e5]" />
            </div>
            {/* Body — scrollable */}
            <div className="p-5 flex flex-col gap-4 overflow-y-auto flex-1 min-h-0">
              {/* ── Step 0: E-Permit / MO Integration Panel ── */}
              <div className="rounded-[16px] border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#111827] p-4">
                <label className="flex items-center gap-2 text-[13px] font-semibold text-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]">
                  <DatabaseIcon className="w-4 h-4" />
                  {lo(
                    "ໃບເຄື່ອນຍ້າຍ (E-Permit) *",
                    "Movement Permit (E-Permit) *",
                  )}
                </label>
                <Select
                  value={newForm.ePermitRef || undefined}
                  onValueChange={(permitId) => {
                    const permit = eligiblePermits.find(
                      (ep: any) => String(ep.id) === permitId,
                    );
                    if (permit) {
                      handleEPermitSelect(permit as EPermitRecord);
                    }
                  }}
                  disabled={eligiblePermits.length === 0}
                >
                  <SelectTrigger
                    className="mt-2 h-11 rounded-xl border-[#cbd5e1] bg-white dark:bg-[#0f172a] text-left text-[12px] font-['Noto_Sans_Lao','Inter',sans-serif]"
                    data-testid="select-movement-permit"
                  >
                    <SelectValue
                      placeholder={lo(
                        "ເລືອກໃບເຄື່ອນຍ້າຍ...",
                        "Select movement permit...",
                      )}
                    />
                  </SelectTrigger>
                  <SelectContent className="max-h-[320px] rounded-xl">
                    {eligiblePermits.map((ep: any) => {
                      const total = Number(ep.declaredWeight) || 0;
                      const used = permitUsedWeight(ep.id);
                      const remaining = Math.max(0, total - used);
                      return (
                        <SelectItem
                          key={ep.id}
                          value={String(ep.id)}
                          className="text-[12px] font-['Noto_Sans_Lao','Inter',sans-serif]"
                        >
                          {`${ep.id} · ${ep.company} · ${ep.mineral} · ${lo(
                            "ເຫຼືອ",
                            "Remaining",
                          )} ${formatNumber(remaining)}T`}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {eligiblePermits.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                    {newForm.company
                      ? lo(
                          "ບໍລິສັດນີ້ບໍ່ມີໃບເຄື່ອນຍ້າຍທີ່ອະນຸຍາດ ແລະ ຍັງມີຍອດເຫຼືອ",
                          "No approved permits with remaining weight for this company",
                        )
                      : lo(
                          "ບໍ່ມີໃບເຄື່ອນຍ້າຍທີ່ມີຍອດເຫຼືອ — ກະລຸນາອອກໃບເຄື່ອນຍ້າຍໃໝ່",
                          "No permits with remaining weight — issue a new one in /resource-calculation",
                        )}
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]">
                    {lo(
                      "ສະແດງສະເພາະໃບທີ່ອະນຸມັດ ແລະ ຍັງມີຍອດຄົງເຫຼືອ",
                      "Only approved permits with remaining quota are shown",
                    )}
                  </p>
                )}
              </div>

              {/* ── Approval workflow (shared) — reads the live
                  "transport_manifest" workflow configured in
                  /approval-workflow, same pattern as resource-calc and
                  mineral-quality-control's create forms. ── */}
              <ApprovalWorkflowStepper
                module="transport_manifest"
                currentStepIndex={0}
                lo={lang === "lo"}
              />

              {selectedPermit && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-xl border border-[#cbd5e1] dark:border-[#475569] bg-[#f8fafc] dark:bg-[#111827] p-4">
                  <div>
                    <p className="text-[10px] uppercase text-[#64748b] font-semibold">
                      {lo("ບໍລິສັດ", "Company")}
                    </p>
                    <p className="text-[13px] font-bold text-[#0f172a] dark:text-white truncate">
                      {selectedPermit.movementDocumentCompany || selectedPermit.company || "-"}
                    </p>
                    <p className="text-[11px] text-[#64748b] truncate">
                      {selectedPermit.movementDocumentCompanyTin || selectedPermit.companyTin || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#64748b] font-semibold">
                      {lo("ແຮ່ທາດ", "Mineral")}
                    </p>
                    <MineralIconLabel
                      mineral={selectedPermit.movementDocumentMineral || selectedPermit.mineral}
                      records={mineralIconRecords}
                      className="mt-1 text-[12px] text-[#334155] dark:text-[#cbd5e1]"
                      badgeClassName="size-6 rounded-md"
                    />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#64748b] font-semibold">
                      {lo("ຕົ້ນທາງ", "Origin")}
                    </p>
                    <p className="text-[13px] font-semibold text-[#334155] dark:text-[#e2e8f0] truncate">
                      {selectedPermit.movementDocumentOriginMine || selectedPermit.originMine || "-"}
                    </p>
                  </div>
                </div>
              )}
              {/* Wallet balance check removed per user request — manifests
                  can be created without a wallet gate. Fee logging kept
                  in submit handler for audit trail. */}

              {/* ── License Expiry Warning Banner ── */}
              {newForm.company &&
                (() => {
                  const ls = getCompanyLicenseStatus(newForm.company);
                  if (ls === "expired")
                    return (
                      <div className="flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3.5 py-3">
                        <LockIcon className="size-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[12px] font-bold text-red-700 dark:text-red-400 font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo(
                              "🔒 ໃບອະນຸຍາດໝົດອາຍຸ — ບໍ່ສາມາດອອກ Manifest",
                              "🔒 License Expired — Manifest Blocked",
                            )}
                          </p>
                          <p className="text-[11px] text-red-600 dark:text-red-400/80 mt-0.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo(
                              "ຕ້ອງຕໍ່ໃບອະນຸຍາດກ່ອນ ຈຶ່ງຈະສ້າງ QR Manifest ໄດ້",
                              "License must be renewed before a QR manifest can be issued",
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  if (ls === "expiring_soon")
                    return (
                      <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-3">
                        <AlertTriangleIcon className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[12px] font-bold text-amber-700 dark:text-amber-400 font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo(
                              "⚠️ ໃບອະນຸຍາດໃກ້ໝົດອາຍຸ",
                              "⚠️ License Expiring Soon",
                            )}
                          </p>
                          <p className="text-[11px] text-amber-600 dark:text-amber-400/80 mt-0.5 font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo(
                              "Manifest ຍັງສ້າງໄດ້ ແຕ່ຄວນຕໍ່ໃບອະນຸຍາດໂດຍໄວ",
                              "Manifest can still be created but license renewal is advised soon",
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  return null;
                })()}

              {/* ── Permit Remaining Indicator ────────────────────── */}
              {selectedPermit && (
                <div className="rounded-xl bg-[#f0f9ff] dark:bg-[#0a2030] border border-[#bae6fd] dark:border-[#075985] px-4 py-2.5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[11px] font-semibold text-[#0369a1] font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("ຍອດອະນຸຍາດໃບເຄື່ອນຍ້າຍ", "Permit Allowance")}{" "}
                      <span className="font-mono text-[#075985]">
                        {newForm.ePermitRef}
                      </span>
                    </span>
                    <div className="flex items-center gap-2 text-[11px] tabular-nums">
                      <span className="text-[#64748b]">
                        {lo("ທັງໝົດ", "Total")}:{" "}
                        <b className="text-[#0f172a] dark:text-white">
                          {formatNumber(selectedPermitTotal)}T
                        </b>
                      </span>
                      <span className="text-[#94a3b8]">·</span>
                      <span className="text-[#64748b]">
                        {lo("ໃຊ້ແລ້ວ", "Used")}:{" "}
                        <b className="text-[#0f172a] dark:text-white">
                          {formatNumber(selectedPermitUsedExternal)}T
                        </b>
                      </span>
                      <span className="text-[#94a3b8]">·</span>
                      <span
                        className={`font-semibold ${
                          selectedPermitRemainingForDraft <= 0
                            ? "text-red-600"
                            : "text-emerald-700"
                        }`}
                      >
                        {lo("ເຫຼືອ", "Remaining")}:{" "}
                        <b>{formatNumber(selectedPermitRemainingForDraft, { maxDecimals: 1 })}T</b>
                      </span>
                    </div>
                  </div>
                  {checkpointQueueAvailabilityItems.length > 0 && (
                    <div
                      className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#0369a1]"
                      data-testid="checkpoint-availability-list"
                    >
                      {checkpointQueueAvailabilityItems.map(
                        ({ request, availability, isLoading, isError }) => {
                          const hasTightCapacity =
                            availability != null &&
                            availability.remainingSlots < request.truckCount;
                          return (
                            <div
                              key={`${request.checkpointId}:${request.serviceDate}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-white/80 dark:bg-[#082f49] px-2 py-0.5"
                              data-testid={`checkpoint-availability-${request.checkpointId}`}
                            >
                              <MapPinIcon className="size-3.5" />
                              <span className="font-semibold">
                                {availability?.checkpointId ?? request.checkpointId}
                              </span>
                              <span>{availability?.serviceDate ?? request.serviceDate}</span>
                              <span
                                className={`font-bold ${
                                  hasTightCapacity ? "text-red-600" : ""
                                }`}
                              >
                                {isLoading
                                  ? lo("ກຳລັງໂຫຼດ", "Loading")
                                  : isError || !availability
                                    ? lo("ບໍ່ພົບຄິວ", "No queue")
                                    : `${lo("ເຫຼືອ", "Remaining")} ${availability.remainingSlots}/${availability.capacity}`}
                              </span>
                              <span className="text-[#64748b]">
                                {formatNumber(request.truckCount)} {lo("ລົດ", "trucks")} ·{" "}
                                {formatNumber(request.totalWeight, {
                                  maxDecimals: 1,
                                })}
                                T
                              </span>
                            </div>
                          );
                        },
                      )}
                    </div>
                  )}
                </div>
              )}

              {selectedPermit && (
                <div className="rounded-xl border border-[#cbd5e1] dark:border-[#475569] bg-white dark:bg-[#0f172a] p-4">
                  <label className="text-[10px] uppercase text-[#64748b] font-semibold block">
                    {lo("ນ້ຳໜັກຂົນຮອບນີ້ (ໂຕນ)", "Round Weight (T)")}
                  </label>
                  <div className="mt-1 flex flex-col sm:flex-row gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      max={selectedPermitRemainingBeforeDraft || undefined}
                      value={newForm.shipmentRoundWeight}
                      onChange={(e) => {
                        setNewForm((prev) => ({
                          ...prev,
                          shipmentRoundWeight: e.target.value,
                        }));
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border bg-white dark:bg-[#0f172a] text-[13px] font-mono outline-none focus:border-[#4f46e5] ${
                        shipmentRoundWeightExceedsPermit
                          ? "border-red-400 text-red-700"
                          : "border-[#cbd5e1] dark:border-[#475569]"
                      }`}
                      data-testid="input-shipment-round-weight"
                    />
                    <button
                      type="button"
                      onClick={autoAssignSelectedVehicles}
                      disabled={
                        !selectedPermit ||
                        !(shipmentRoundWeightValue > 0) ||
                        shipmentRoundWeightExceedsPermit ||
                        !newForm.trucks.some((truck) => truck.companyVehicleId)
                      }
                      className="h-9 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[12px] font-semibold disabled:bg-[#e2e8f0] disabled:text-[#94a3b8] disabled:cursor-not-allowed transition-colors font-['Noto_Sans_Lao','Inter',sans-serif] inline-flex items-center justify-center gap-1.5 shrink-0"
                      data-testid="button-split-shipment-round-weight"
                    >
                      <ZapIcon className="w-3.5 h-3.5" />
                      {lo("ແບ່ງນ້ຳໜັກໃຫ້ລົດ", "Split to Trucks")}
                    </button>
                  </div>
                  {shipmentRoundWeightExceedsPermit && (
                    <p
                      className="mt-2 text-[11px] font-semibold text-red-600 font-['Noto_Sans_Lao','Inter',sans-serif]"
                      data-testid="message-shipment-round-weight-exceeded"
                    >
                      {lo(
                        "ນ້ຳໜັກຮອບນີ້ເກີນຍອດທີ່ຂໍໃນໃບເຄື່ອນຍ້າຍ",
                        "Round weight exceeds the requested permit amount",
                      )}{" "}
                      ({formatNumber(shipmentRoundWeightValue, { maxDecimals: 2 })}T &gt;{" "}
                      {formatNumber(selectedPermitRemainingBeforeDraft, {
                        maxDecimals: 2,
                      })}
                      T)
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]">
                    {lo(
                      "ກຳນົດນ້ຳໜັກລວມຂອງຮອບນີ້ ແລ້ວແບ່ງໃຫ້ແຕ່ລະລົດດ້ານລຸ່ມ",
                      "Set the total shipment weight for this round, then split it across trucks below",
                    )}
                  </p>
                </div>
              )}

              {/* ── Signed Movement Certificate (linked from the selected
                 E-Permit) ── Read-only preview of the wet-signed scan
                 the approver uploaded on the source permit. Acts as
                 evidence that the manifest is being created against a
                 real, fully-issued certificate. */}
              {selectedPermit?.signedDocument?.url && (
                <div className="rounded-xl border border-[#bae6fd] bg-[#f0f9ff] dark:bg-[#0c1d2e] dark:border-[#075985] p-4 flex items-center gap-3">
                  <div className="size-10 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#bae6fd] dark:border-[#075985] flex items-center justify-center shrink-0">
                    <FileTextIcon className="size-5 text-[#0284c7]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#075985] dark:text-[#7dd3fc]">
                      {lo(
                        "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ (ມີລາຍເຊັນ)",
                        "Signed Movement Certificate",
                      )}
                    </p>
                    <p
                      className="text-[11px] text-[#0369a1] dark:text-[#7dd3fc] truncate"
                      title={selectedPermit.signedDocument.fileName}
                    >
                      {selectedPermit.signedDocument.fileName}
                    </p>
                  </div>
                  <a
                    href={selectedPermit.signedDocument.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[11px] font-bold"
                  >
                    <EyeIcon className="size-3.5" />
                    {lo("ເບິ່ງ", "View")}
                  </a>
                  <a
                    href={selectedPermit.signedDocument.url}
                    download={selectedPermit.signedDocument.fileName}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-[#4f46e5] text-white hover:bg-[#4338ca] text-[11px] font-bold"
                  >
                    <DownloadIcon className="size-3.5" />
                    {lo("ດາວໂຫຼດ", "Download")}
                  </a>
                </div>
              )}

                <div className="flex flex-col gap-2 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3 bg-[#f8fafc] dark:bg-[#111827]">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
                      <span className="text-[12px] font-semibold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {lo("ແຫຼ່ງລົດ", "Vehicle source")}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo("ເລືອກໄດ້ພ້ອມກັນ", "Multiple sources allowed")}
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                    data-testid="select-vehicle-source"
                  >
                    <button
                      type="button"
                      value="own_company"
                      onClick={() => handleVehicleSourceToggle("own_company")}
                      disabled={!selectedPermit}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-[12px] font-semibold transition-colors font-['Noto_Sans_Lao','Inter',sans-serif] ${
                        usesOwnCompanyVehicles
                          ? "border-[#4f46e5] bg-[#eef2ff] text-[#3730a3]"
                          : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#334155] dark:text-[#cbd5e1] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:border-[#2d3348] dark:bg-[#0f111a] dark:text-[#cbd5e1]"
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {usesOwnCompanyVehicles ? (
                        <CheckIcon className="w-4 h-4 shrink-0" />
                      ) : (
                        <TruckIcon className="w-4 h-4 shrink-0" />
                      )}
                      <span>{lo("ລົດບໍລິສັດເໝືອງເອງ", "Mining company vehicles")}</span>
                    </button>
                    <button
                      type="button"
                      value="transport_company"
                      onClick={() => handleVehicleSourceToggle("transport_company")}
                      disabled={!selectedPermit}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-[12px] font-semibold transition-colors font-['Noto_Sans_Lao','Inter',sans-serif] ${
                        usesTransportCompanyVehicles
                          ? "border-[#4f46e5] bg-[#eef2ff] text-[#3730a3]"
                          : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#334155] dark:text-[#cbd5e1] hover:border-[#c7d2fe] dark:border-[#312e5f] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:border-[#2d3348] dark:bg-[#0f111a] dark:text-[#cbd5e1]"
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {usesTransportCompanyVehicles ? (
                        <CheckIcon className="w-4 h-4 shrink-0" />
                      ) : (
                        <DatabaseIcon className="w-4 h-4 shrink-0" />
                      )}
                      <span>{lo("ລົດຈາກບໍລິສັດຂົນສົ່ງ", "Transport company vehicles")}</span>
                    </button>
                  </div>
                  {usesTransportCompanyVehicles && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-[#64748b] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                          {lo("ເລືອກບໍລິສັດຂົນສົ່ງ *", "Transport Company *")}
                        </label>
                        <select
                          value={newForm.transportCompanyId}
                          onChange={(event) =>
                            handleTransportCompanyChange(event.target.value)
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]"
                          data-testid="select-transport-company"
                        >
                          <option value="">
                            {lo("ເລືອກບໍລິສັດຂົນສົ່ງ...", "Select transport company...")}
                          </option>
                          {transportCompanies.map((company) => (
                            <option key={String(company.id)} value={String(company.id)}>
                              {String(
                                company.nameLao ??
                                  company.concessionName ??
                                  company.nameEnglish ??
                                  company.nameEn ??
                                  company.tin ??
                                  company.id,
                              )}
                              {company.tin ? ` · ${company.tin}` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-end text-[10px] text-[#64748b] dark:text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                        {newForm.transportCompanyId
                          ? lo(
                              "ລາຍການລົດຈະດຶງຈາກບໍລິສັດຂົນສົ່ງທີ່ເລືອກ",
                              "Truck options come from the selected transport company",
                            )
                          : lo(
                              "ກະລຸນາເລືອກບໍລິສັດຂົນສົ່ງກ່ອນເລືອກລົດ",
                              "Select a transport company before choosing trucks",
                            )}
                      </div>
                    </div>
                  )}
                </div>

	              {/* ── Truck Rows Builder — flat list, each truck a card ── */}
	              <div className="flex flex-col gap-3">
	                {/* Section header — sits inline with the form, not boxed */}
	                <div className="flex items-center justify-between gap-3 flex-wrap">
	                  <div className="flex items-center gap-2">
	                    <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
	                    <span className="text-[13px] font-semibold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao','Inter',sans-serif]">
	                      {lo("ລາຍການລົດ", "Truck List")}
	                    </span>
	                    <span className="text-[10px] text-[#94a3b8]">
	                      ({newForm.trucks.length})
	                    </span>
	                  </div>
	                  <div className="flex flex-wrap items-center gap-2">
	                    <button
	                      type="button"
	                      onClick={usePreviouslyUsedTransportVehicles}
	                      disabled={
	                        !selectedPermit ||
	                        previouslyUsedTransportVehicles.length === 0
	                      }
	                      className="flex items-center gap-1 h-8 px-3 rounded-lg border border-[#cbd5e1] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#334155] dark:text-[#cbd5e1] text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-['Noto_Sans_Lao','Inter',sans-serif]"
	                      data-testid="button-use-previous-transport-vehicles"
	                    >
	                      <RefreshCwIcon className="w-3.5 h-3.5" />
	                      {lo("ດຶງລົດທີ່ເຄີຍໃຊ້", "Use Previous")}
	                    </button>
	                    <button
	                      type="button"
	                      onClick={() =>
	                        setNewForm((prev) => ({
	                          ...prev,
	                          trucks: [
	                            ...prev.trucks,
	                            newTruckRow({
	                              originLocation: prev.originMine || "",
	                              checkpointId: prev.checkpointId || "",
	                            }),
	                          ],
	                        }))
	                      }
	                      disabled={selectedPermitRemainingForDraft <= 0}
	                      className="flex items-center gap-1 h-8 px-3 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-['Noto_Sans_Lao','Inter',sans-serif]"
	                      data-testid="button-add-truck-row"
	                    >
	                      <PlusIcon className="w-3.5 h-3.5" />
	                      {lo("ເພີ່ມລົດ", "Add Truck")}
	                    </button>
	                  </div>
	                </div>

                {/* Each truck = its own card stacked vertically */}
                {newForm.trucks.map((tr, idx) => {
                  const selectedVehicle = activeCompanyVehicles.find(
                    (vehicle) => String(vehicle.id) === tr.companyVehicleId,
                  );
                  const docStatus = tr.companyVehicleId
                    ? vehicleDocsStatus(tr.documents)
                    : null;
                  const enteredQty = parseFloat(tr.declaredWeight) || 0;
                  const rowRemaining = selectedPermit
                    ? selectedPermitRemainingForDraft + enteredQty
                    : 0;
                  const isOverLimit =
                    (selectedPermit && enteredQty > rowRemaining) ||
                    (Number(tr.maxWeightTon) > 0 && enteredQty > Number(tr.maxWeightTon));
                  return (
                    <div
                      key={tr.rowId}
                      className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] p-3 flex flex-col gap-2"
                      data-testid={`truck-row-${idx}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] px-2 py-0.5 rounded-md uppercase tracking-wide font-['Noto_Sans_Lao','Inter',sans-serif]">
                          <TruckIcon className="w-3 h-3" />
                          {lo("ລົດທີ", "Truck")} #{idx + 1}
                        </span>
                        {newForm.trucks.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.filter(
                                  (_, i) => i !== idx,
                                ),
                              }))
                            }
                            className="flex items-center gap-1 text-[10px] text-red-500 hover:text-red-700 font-['Noto_Sans_Lao','Inter',sans-serif]"
                            data-testid={`button-remove-truck-${idx}`}
                          >
                            <Trash2Icon className="w-3 h-3" />
                            {lo("ລຶບ", "Remove")}
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ເລືອກລົດ *", "Select Vehicle *")}
                          </label>
                          <select
                            value={tr.companyVehicleId}
                            disabled={
                              activeCompanyVehicles.length === 0 ||
                              (!usesOwnCompanyVehicles &&
                                usesTransportCompanyVehicles &&
                                !newForm.transportCompanyId)
                            }
                            onChange={(e) => {
                              const nextId = e.target.value;
                              const vehicle = activeCompanyVehicles.find(
                                (item) => String(item.id) === nextId,
                              );
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.map((t, i) =>
                                  i === idx
                                    ? nextId && vehicle
                                      ? {
                                          ...t,
                                          ...vehicleTruckFields(vehicle),
                                        }
                                      : clearTruckVehicleSelection(t)
                                    : t,
                                ),
                              }));
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]"
                            data-testid={`input-plate-${idx}`}
                          >
                            <option value="">
                              {!usesOwnCompanyVehicles &&
                              usesTransportCompanyVehicles &&
                              !newForm.transportCompanyId
                                ? lo(
                                    "ເລືອກບໍລິສັດຂົນສົ່ງກ່ອນ...",
                                    "Select transport company first...",
                                  )
                                : activeCompanyVehicles.length === 0
                                  ? lo(
                                      "ບໍ່ມີລົດໃນແຫຼ່ງທີ່ເລືອກ...",
                                      "No vehicles in selected sources...",
                                    )
                                : lo("ເລືອກລົດ...", "Select vehicle...")}
                            </option>
                            {activeCompanyVehicles.map((vehicle) => {
                              const vehicleCompanyId = Number(vehicle.companyId ?? 0);
                              const sourceLabel =
                                vehicleCompanyId === selectedPermitCompanyId
                                  ? lo("ບໍລິສັດເໝືອງ", "Mine")
                                  : vehicleCompanyId === selectedTransportCompanyId
                                    ? lo("ບໍລິສັດຂົນສົ່ງ", "Transport")
                                    : String(vehicle.companyName ?? "");
                              return (
                                <option
                                  key={String(vehicle.id)}
                                  value={String(vehicle.id)}
                                >
                                  {String(
                                    vehicle.plateNumber ??
                                      vehicle.registrationNumber ??
                                      vehicle.name ??
                                      vehicle.id,
                                  )}{" "}
                                  · {vehicleMaxWeightTon(vehicle)}T
                                  {sourceLabel ? ` · ${sourceLabel}` : ""}
                                </option>
                              );
                            })}
                          </select>
                          {selectedVehicle && (
                            <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-[#64748b]">
                              <span>{tr.plate || "-"}</span>
                              <span>·</span>
                              <span>{lo("ບັນທຸກໄດ້", "Capacity")}: {tr.maxWeightTon || 0}T</span>
                              {tr.driverPhone && (
                                <>
                                  <span>·</span>
                                  <span>{tr.driverPhone}</span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ນ້ຳໜັກ (ໂຕນ) *", "Weight (T) *")}
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.1"
                            max={selectedPermit ? rowRemaining : undefined}
                            value={tr.declaredWeight}
                            onChange={(e) =>
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.map((t, i) =>
                                  i === idx
                                    ? {
                                        ...t,
                                        declaredWeight: e.target.value,
                                      }
                                    : t,
                                ),
                              }))
                            }
                            placeholder="0.0"
                            className={`w-full px-2.5 py-1.5 rounded-lg border bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] tabular-nums font-mono ${
                              isOverLimit
                                ? "border-red-400"
                                : "border-[#e2e8f0] dark:border-[#2d3348]"
                            }`}
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        value={tr.driver}
                        onChange={(e) =>
                          setNewForm((prev) => ({
                            ...prev,
                            trucks: prev.trucks.map((t, i) =>
                              i === idx
                                ? { ...t, driver: e.target.value }
                                : t,
                            ),
                          }))
                        }
                        placeholder={lo("ຊື່ຄົນຂັບ", "Driver name")}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]"
                      />
                      {/* Per-truck origin + destination checkpoint. Defaults
                          come from the selected permit (in handleEPermitSelect
                          / Add Truck) but each row is independently editable
                          because the same permit can dispatch from multiple
                          stockpiles or through different checkpoints. */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ທີ່ຢູ່ຕົ້ນທາງ *", "Origin *")}
                          </label>
                          <input
                            type="text"
                            value={tr.originLocation}
                            onChange={(e) =>
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.map((t, i) =>
                                  i === idx
                                    ? {
                                        ...t,
                                        originLocation: e.target.value,
                                      }
                                    : t,
                                ),
                              }))
                            }
                            placeholder={lo(
                              "ຊື່ບໍ່ / ສາງ",
                              "Mine / Stockpile",
                            )}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]"
                            data-testid={`input-origin-${idx}`}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ດ່ານປາຍທາງ *", "Checkpoint *")}
                          </label>
                          {/* Custom dropdown overlay — input stays in
                              flow but the option panel renders with
                              position:fixed against the input's bounding
                              rect, so the modal body's overflow:auto
                              can't clip it. Free-text typing both
                              filters the list AND remains the stored
                              value (admin can pick from the registry OR
                              type a checkpoint not yet in it). */}
                          <div className="relative">
                            <input
                              type="text"
                              ref={
                                openCheckpointIdx === idx
                                  ? checkpointInputRef
                                  : null
                              }
                              value={tr.checkpointId}
                              onFocus={() => setOpenCheckpointIdx(idx)}
                              onChange={(e) => {
                                const v = e.target.value;
                                setNewForm((prev) => ({
                                  ...prev,
                                  trucks: prev.trucks.map((t, i) =>
                                    i === idx
                                      ? { ...t, checkpointId: v }
                                      : t,
                                  ),
                                }));
                                setOpenCheckpointIdx(idx);
                              }}
                              placeholder={lo(
                                "ປ້ອນ ຫຼື ເລືອກດ່ານ",
                                "Enter or pick checkpoint",
                              )}
                              className="w-full pl-2.5 pr-7 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao','Inter',sans-serif]"
                              data-testid={`input-checkpoint-${idx}`}
                            />
                            <button
                              type="button"
                              tabIndex={-1}
                              onMouseDown={(e) => {
                                // Use mousedown so the input doesn't lose
                                // focus before our handler fires (which
                                // would close the dropdown on the same
                                // click).
                                e.preventDefault();
                                setOpenCheckpointIdx((cur) =>
                                  cur === idx ? null : idx,
                                );
                              }}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#4f46e5] p-0.5"
                              aria-label={lo("ເປີດລາຍການດ່ານ", "Open checkpoint list")}
                              data-testid={`toggle-checkpoint-${idx}`}
                            >
                              <ChevronDownIcon
                                className={`w-3.5 h-3.5 transition-transform ${
                                  openCheckpointIdx === idx ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ອອກຈາກຕົ້ນທາງ", "Departure")}
                          </label>
                          <input
                            type="datetime-local"
                            value={tr.scheduledDepartureAt}
                            onChange={(e) =>
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.map((t, i) =>
                                  i === idx
                                    ? { ...t, scheduledDepartureAt: e.target.value }
                                    : t,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#94a3b8] mb-0.5 block font-['Noto_Sans_Lao','Inter',sans-serif]">
                            {lo("ເວລາຄາດວ່າຮອດດ່ານ", "Expected Checkpoint")}
                          </label>
                          <input
                            type="datetime-local"
                            value={tr.expectedCheckpointAt}
                            onChange={(e) =>
                              setNewForm((prev) => ({
                                ...prev,
                                trucks: prev.trucks.map((t, i) =>
                                  i === idx
                                    ? { ...t, expectedCheckpointAt: e.target.value }
                                    : t,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[12px] outline-none focus:border-[#4f46e5] font-mono"
                          />
                        </div>
                      </div>
                      {docStatus === "expired" && (
                        <span className="text-[10px] text-red-600 font-semibold font-['Noto_Sans_Lao','Inter',sans-serif]">
                          🔒 {lo("ເອກະສານໝົດ", "Docs expired")}
                        </span>
                      )}
                      {docStatus === "expiring_soon" && (
                        <span className="text-[10px] text-amber-600 font-['Noto_Sans_Lao','Inter',sans-serif]">
                          ⚠️ {lo("ເອກະສານໃກ້ໝົດ", "Docs expiring soon")}
                        </span>
                      )}
                      {docStatus === "missing" && (
                        <span className="text-[10px] text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]">
                          {lo("ຍັງບໍ່ມີເອກະສານລົດໃນລະບົບ", "No vehicle documents recorded")}
                        </span>
                      )}
                    </div>
                  );
                })}

              </div>

              {/* WIM Real-time pre-fetch panel removed per user request —
                  weight verification now happens at the actual checkpoint
                  (post-issue WIM sync via handleWimSync, untouched). The
                  submit button still rejects creation when wimPreFetch
                  exists and exceeds threshold, but pre-fetch can no longer
                  be triggered from this dialog. */}

              {/* Origin + Checkpoint moved into per-truck rows above.
                  Cross-module refs (E-Permit / Sales / TaxRIS) are now
                  derived from the selected permit and surfaced via the
                  permit picker — manual entry blocks removed per request. */}
            </div>
            {/* Bottom footer removed — primary submit button now lives
                in the sticky page header (top-right), matching
                /resource-calculation/create. */}
          </div>
          {/* Floating checkpoint dropdown — rendered as a sibling of the
              modal body so position:fixed escapes the body's overflow
              clip. Anchored to checkpointAnchorRect (the open input's
              bounding rect). The panel decides whether to open up or
              down based on available viewport space below the input. */}
          {openCheckpointIdx !== null &&
            checkpointAnchorRect &&
            CHECKPOINTS.length > 0 &&
            (() => {
              const activeRow = newForm.trucks[openCheckpointIdx];
              if (!activeRow) return null;
              const q = (activeRow.checkpointId ?? "").trim().toLowerCase();
              const filtered = q
                ? CHECKPOINTS.filter((c) => {
                    const idStr = (c.id ?? "").toLowerCase();
                    const nameStr = (c.name ?? "").toLowerCase();
                    const nameEnStr = (c.nameEn ?? "").toLowerCase();
                    return (
                      idStr.includes(q) ||
                      nameStr.includes(q) ||
                      nameEnStr.includes(q)
                    );
                  })
                : CHECKPOINTS;
              const PANEL_MAX_H = 240; // matches max-h-60
              const spaceBelow =
                window.innerHeight - checkpointAnchorRect.bottom;
              const openUp =
                spaceBelow < PANEL_MAX_H + 12 &&
                checkpointAnchorRect.top > spaceBelow;
              const style: React.CSSProperties = openUp
                ? {
                    position: "fixed",
                    left: checkpointAnchorRect.left,
                    top: checkpointAnchorRect.top - 4,
                    width: checkpointAnchorRect.width,
                    transform: "translateY(-100%)",
                    zIndex: 10000,
                    maxHeight: PANEL_MAX_H,
                  }
                : {
                    position: "fixed",
                    left: checkpointAnchorRect.left,
                    top: checkpointAnchorRect.bottom + 4,
                    width: checkpointAnchorRect.width,
                    zIndex: 10000,
                    maxHeight: PANEL_MAX_H,
                  };
              return (
                <div
                  ref={checkpointPanelRef}
                  style={style}
                  className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] shadow-xl overflow-y-auto"
                  data-testid="checkpoint-dropdown-panel"
                >
                  {filtered.length === 0 ? (
                    <div className="p-2 text-[11px] text-[#94a3b8] font-['Noto_Sans_Lao','Inter',sans-serif]">
                      {lo(
                        "ບໍ່ພົບດ່ານທີ່ຄ້າຍຄື",
                        "No matching checkpoints",
                      )}
                    </div>
                  ) : (
                    filtered.map((c) => {
                      const isActive = activeRow.checkpointId === c.id;
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onMouseDown={(e) => {
                            // mousedown so the panel commit fires before
                            // the input's blur tries to close us
                            e.preventDefault();
                            const targetIdx = openCheckpointIdx;
                            setNewForm((prev) => ({
                              ...prev,
                              trucks: prev.trucks.map((t, i) =>
                                i === targetIdx
                                  ? { ...t, checkpointId: c.id }
                                  : t,
                              ),
                            }));
                            setOpenCheckpointIdx(null);
                          }}
                          className={`w-full text-left px-3 py-2 text-[12px] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors flex items-center justify-between gap-2 font-['Noto_Sans_Lao','Inter',sans-serif] ${
                            isActive
                              ? "bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] font-semibold"
                              : "text-[#1e293b] dark:text-[#e2e8f0]"
                          }`}
                          data-testid={`checkpoint-option-${openCheckpointIdx}-${c.id}`}
                        >
                          <div className="flex flex-col items-start gap-0.5 min-w-0">
                            <span className="truncate w-full">
                              {lang === "lo" ? c.name : c.nameEn}
                            </span>
                            <span className="text-[10px] text-[#94a3b8] tabular-nums">
                              {c.id}
                            </span>
                          </div>
                          {isActive && (
                            <CheckIcon className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Unsaved-changes confirmation — shared by back/cancel buttons
          and intercepted sidebar nav. Confirm runs the captured intent
          (close the form or follow the link); cancel keeps the user
          in the form. Mirrors /resource-calculation/create chrome. */}
      {pendingExit && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => setPendingExit(null)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#fef3c7] flex items-center justify-center">
                <ClockIcon className="w-7 h-7 text-[#d97706]" />
              </div>
            </div>
            <h3 className="text-center font-bold text-[#1e293b] dark:text-white text-base mb-2 font-['Noto_Sans_Lao','Inter',sans-serif]">
              {lo("ອອກຈາກໜ້ານີ້?", "Leave this page?")}
            </h3>
            <p className="text-center text-sm text-[#64748b] dark:text-[#94a3b8] mb-6 leading-relaxed font-['Noto_Sans_Lao','Inter',sans-serif]">
              {lo(
                "ທ່ານມີຂໍ້ມູນທີ່ຍັງບໍ່ທັນບັນທຶກ. ຖ້າອອກຈາກໜ້ານີ້ ຂໍ້ມູນຈະຫາຍ.",
                "You have unsaved changes. If you leave this page, your changes will be lost.",
              )}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPendingExit(null)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm font-semibold hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors font-['Noto_Sans_Lao','Inter',sans-serif]"
                data-testid="button-cancel-nav-manifest"
              >
                {lo("ແກ້ໄຂຕໍ່", "Continue editing")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const intent = pendingExit;
                  setPendingExit(null);
                  if (!intent) return;
                  if (intent.type === "nav") {
                    setCreateOpen(false);
                    setNewForm(EMPTY_FORM);
                    navigate(intent.href);
                  } else {
                    setCreateOpen(false);
                    setNewForm(EMPTY_FORM);
                    navigate(TRANSPORT_MANIFEST_LIST_PATH);
                  }
                }}
                className="flex-1 h-10 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors font-['Noto_Sans_Lao','Inter',sans-serif]"
                data-testid="button-confirm-nav-manifest"
              >
                {lo("ອອກໂດຍບໍ່ບັນທຶກ", "Leave without saving")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm — destructive-action gate for the bulk
          toolbar's red Delete button. Same UX as /e-permit. */}
      {showBulkDeleteConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {lo("ຢືນຢັນການລຶບ", "Confirm delete")}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {lo(
                  `ທ່ານກຳລັງລຶບ ${bulkSel.count} ໃບຂົນສົ່ງ ການກະທຳນີ້ບໍ່ສາມາດກັບຄືນໄດ້.`,
                  `You are about to delete ${bulkSel.count} manifest(s). This cannot be undone.`,
                )}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {lo("ຍົກເລີກ", "Cancel")}
              </Button>
              <Button
                onClick={() => void handleBulkDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
                data-testid="confirm-bulk-delete-manifest"
              >
                {bulkDeleteBusy
                  ? lo("ກຳລັງລຶບ...", "Deleting...")
                  : lo("ລຶບທີ່ເລືອກ", "Delete selected")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Single-row delete confirm — opened from the row menu's Delete. */}
      {singleDeleteTarget && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {lo("ຢືນຢັນການລຶບ", "Confirm delete")}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {lo(
                  `ທ່ານກຳລັງລຶບ ${singleDeleteTarget} — ການກະທຳນີ້ບໍ່ສາມາດກັບຄືນໄດ້.`,
                  `You are about to delete ${singleDeleteTarget}. This cannot be undone.`,
                )}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setSingleDeleteTarget(null)}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {lo("ຍົກເລີກ", "Cancel")}
              </Button>
              <Button
                onClick={() => void handleSingleDeleteConfirmed()}
                disabled={bulkDeleteBusy}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
                data-testid="confirm-single-delete-manifest"
              >
                {bulkDeleteBusy
                  ? lo("ກຳລັງລຶບ...", "Deleting...")
                  : lo("ລຶບ", "Delete")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
