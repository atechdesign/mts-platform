// Canonical client-side accessor for transport manifests.
//
// SINGLE SOURCE OF TRUTH = the `transport_manifests` DB table, served by
// GET /api/transport-manifests. This is the same store /transport-manifest
// (TransportManifestPage) reads and writes.
//
// Why this file exists: /checkpoint-officer, /quota-management, and the
// sidebar manifest badge used to read their manifest list from a
// system_config blob (`transport_manifest_page`.manifests). Once the manifest
// page moved its list to the DB table, nothing kept that blob in sync, so all
// three consumers silently froze at the old seed snapshot (e.g. 5 stale rows
// while the table held 14 live ones). Routing every consumer through this
// helper keeps them in lock-step with the manifest page and removes the
// dual-storage drift for good.

// Operational state the checkpoint / quota screens reason about — a
// normalized projection of the DB `status` column (workflow-status.ts
// ManifestStatus + ManifestApprovalStatus values).
export type CheckpointManifestStatus =
  | "draft"
  | "pending_review"
  | "active"
  | "checkpoint"
  | "completed"
  | "cancelled"
  | "flagged";

// DB `status` → normalized operational state.
//   approved | active | in_transit | pending_stockyard_assignment → "active"
//     (issued and on the road — the officer can mark it arrived)
//   arrived                                                        → "checkpoint"
//   closed | completed | exported                                 → "completed"
//   cancelled | rejected                                          → "cancelled"
export function normalizeCheckpointStatus(
  raw: string | null | undefined,
): CheckpointManifestStatus {
  switch (String(raw ?? "").toLowerCase()) {
    case "arrived":
    case "arrived_checkpoint":
    case "at_wim":
    case "checkpoint":
      return "checkpoint";
    case "closed":
    case "completed":
    case "exported":
      return "completed";
    case "cancelled":
    case "rejected":
      return "cancelled";
    case "flagged":
      return "flagged";
    case "draft":
      return "draft";
    case "pending_review":
      return "pending_review";
    // approved | active | in_transit | pending_stockyard_assignment | ""
    default:
      return "active";
  }
}

export type TransportManifestView = {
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
  /** Normalized operational state (see normalizeCheckpointStatus). */
  status: CheckpointManifestStatus;
  /** Raw DB status string, kept for action gating + debugging. */
  rawStatus: string;
  approvalStatus: string;
  ePermitRef: string;
  /** FK → calculations.id. Lets consumers align a manifest to the same
   * (company, mineral, year) bucket the API's quota-summary uses for the
   * ເຄື່ອນຍ້າຍ column (year = linked calc's period, not the row's created_at). */
  calculationId: string;
  taxDeclarationId: string;
  taxPaymentStatus: string;
  taxPaidAt: string | null;
  taxApprovalStatus: string;
  taxAmount: number | null;
  taxRisRef: string;
  customsRef: string;
  notes: string;
  scenarioOutcome: string | null;
  requiresQualityInspection: boolean | null;
  qualityInspectionPaymentStatus: string | null;
  arrivedAt: string | null;
  passedAt: string | null;
  createdAt: string;
  companyId: number | null;
  companyVehicleId: number | null;
  vehicleCompanyId: number | null;
  vehicleCompanyName: string;
  vehicleCompanyStage: string;
  vehicleMaxWeightTon: number | null;
  vehicleDocumentsSnapshot: TransportManifestVehicleDocumentSnapshot[];
  manifestGroupId: string;
  shipmentRoundWeight: number | null;
  scheduledDepartureAt: string | null;
  expectedCheckpointAt: string | null;
  checkpointBookingDate: string | null;
  checkpointBookingStatus: string;
  rescheduledFromDate: string | null;
  noShowMarkedAt: string | null;
  checkpointPenaltyAmount: number;
  checkpointPenaltyCount: number;
  checkpointPenaltyRefs: string[];
  checkpointPenaltyStatus: string | null;
  verify?: {
    manifest?: {
      token?: string | null;
      url?: string | null;
      code?: string | null;
    } | null;
  } | null;
};

export type TransportManifestVehicleDocumentSnapshot = {
  id?: number | string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  issuedDate?: string | null;
  expiryDate?: string | null;
  fileUrl?: string | null;
  status?: string | null;
  notes?: string | null;
};

export type CreateTransportManifestBatchPayload = {
  permitId: string;
  shipmentRoundWeight: number;
  transportCompanyId?: number | null;
  transportCompanyIds?: number[] | null;
  notes?: string;
  originType?: string | null;
  destinationType?: string | null;
  stockyardId?: number | null;
  zoneId?: number | null;
  trucks: Array<{
    companyVehicleId: number;
    declaredWeight: number;
    driverName?: string | null;
    originMine?: string | null;
    destination?: string | null;
    checkpointId: string;
    scheduledDepartureAt: string;
    expectedCheckpointAt: string;
  }>;
};

export type TransportManifestBatchResult = {
  manifestGroupId: string;
  manifests: TransportManifestView[];
};

export type CheckpointQueueAvailability = {
  checkpointId: string;
  serviceDate: string;
  capacity: number;
  bookedCount: number;
  remainingSlots: number;
};

export type CheckpointQueue = CheckpointQueueAvailability & {
  manifests: TransportManifestView[];
};

function parseJsonArray(value: unknown): TransportManifestVehicleDocumentSnapshot[] {
  if (Array.isArray(value)) return value as TransportManifestVehicleDocumentSnapshot[];
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? (parsed as TransportManifestVehicleDocumentSnapshot[])
      : [];
  } catch {
    return [];
  }
}

const APP_BUSINESS_TIME_ZONE = "Asia/Vientiane";

function formatDateInBusinessTimeZone(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return year && month && day ? `${year}-${month}-${day}` : "";
}

function normalizeBusinessDate(value: unknown): string | null {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw.slice(0, 10) || null;
  }

  return formatDateInBusinessTimeZone(date);
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

function parseBooleanOrNull(value: unknown): boolean | null {
  if (value == null || value === "") return null;
  if (typeof value === "boolean") return value;
  const raw = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(raw)) return true;
  if (["false", "0", "no", "n"].includes(raw)) return false;
  return null;
}

function parseNumberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function mapTransportManifestRow(row: any): TransportManifestView {
  const rawStatus = String(row.status ?? "");
  const actionPenalty =
    row.checkpointPenalty && typeof row.checkpointPenalty === "object"
      ? row.checkpointPenalty
      : null;
  return {
    id: String(row.id ?? ""),
    company: String(row.company ?? ""),
    mineral: String(row.mineral ?? ""),
    plate: String(row.plate ?? ""),
    driver: String(row.driver ?? ""),
    vehicleType: String(row.vehicle_type ?? row.vehicleType ?? "ລົດບັນທຸກ"),
    declaredWeight: Number(row.declared_weight ?? row.declaredWeight ?? 0) || 0,
    actualWeight: parseNumberOrNull(row.actual_weight ?? row.actualWeight),
    wimStation: row.wim_station ?? row.wimStation ?? null,
    wimTime: row.wim_time ?? row.wimTime ?? null,
    originMine: String(row.origin ?? row.originMine ?? ""),
    checkpointId: String(row.checkpoint_id ?? row.checkpointId ?? ""),
    status: normalizeCheckpointStatus(rawStatus),
    rawStatus,
    approvalStatus: String(row.approval_status ?? row.approvalStatus ?? ""),
    ePermitRef: String(
      row.e_permit_ref ?? row.ePermitRef ?? row.permit_id ?? "",
    ),
    calculationId: String(row.calculation_id ?? row.calculationId ?? ""),
    taxDeclarationId: String(
      row.tax_declaration_id ?? row.taxDeclarationId ?? "",
    ),
    taxPaymentStatus: String(
      row.tax_payment_status ?? row.taxPaymentStatus ?? "",
    ),
    taxPaidAt: row.tax_paid_at ?? row.taxPaidAt ?? null,
    taxApprovalStatus: String(
      row.tax_approval_status ?? row.taxApprovalStatus ?? "",
    ),
    taxAmount:
      row.tax_amount != null || row.taxAmount != null
        ? Number(row.tax_amount ?? row.taxAmount)
        : null,
    taxRisRef: String(row.tax_ris_ref ?? row.taxRisRef ?? ""),
    customsRef: String(row.customs_ref ?? row.customsRef ?? ""),
    notes: String(row.notes ?? ""),
    scenarioOutcome:
      row.scenario_outcome ??
      row.scenarioOutcome ??
      row.transport_scenario_outcome ??
      row.transportScenarioOutcome ??
      null,
    requiresQualityInspection: parseBooleanOrNull(
      row.requires_quality_inspection ??
        row.requiresQualityInspection ??
        row.quality_required ??
        row.qualityRequired,
    ),
    qualityInspectionPaymentStatus:
      row.quality_inspection_payment_status ??
      row.qualityInspectionPaymentStatus ??
      row.transport_quality_payment_status ??
      row.transportQualityPaymentStatus ??
      null,
    arrivedAt: row.arrived_at ?? row.arrivedAt ?? null,
    passedAt:
      row.closed_at ?? row.closedAt ?? row.passed_at ?? row.passedAt ?? null,
    createdAt: String(row.created_at ?? row.createdAt ?? ""),
    companyId:
      row.company_id != null || row.companyId != null
        ? Number(row.company_id ?? row.companyId)
        : null,
    companyVehicleId:
      row.company_vehicle_id != null || row.companyVehicleId != null
        ? Number(row.company_vehicle_id ?? row.companyVehicleId)
        : null,
    vehicleCompanyId:
      row.vehicle_company_id != null || row.vehicleCompanyId != null
        ? Number(row.vehicle_company_id ?? row.vehicleCompanyId)
        : null,
    vehicleCompanyName: String(
      row.vehicle_company_name ?? row.vehicleCompanyName ?? "",
    ),
    vehicleCompanyStage: String(
      row.vehicle_company_stage ?? row.vehicleCompanyStage ?? "",
    ),
    vehicleMaxWeightTon:
      row.vehicle_max_weight_ton != null || row.vehicleMaxWeightTon != null
        ? Number(row.vehicle_max_weight_ton ?? row.vehicleMaxWeightTon)
        : null,
    vehicleDocumentsSnapshot: parseJsonArray(
      row.vehicle_documents_snapshot ?? row.vehicleDocumentsSnapshot,
    ),
    manifestGroupId: String(row.manifest_group_id ?? row.manifestGroupId ?? ""),
    shipmentRoundWeight:
      row.shipment_round_weight != null || row.shipmentRoundWeight != null
        ? Number(row.shipment_round_weight ?? row.shipmentRoundWeight)
        : null,
    scheduledDepartureAt:
      row.scheduled_departure_at ?? row.scheduledDepartureAt ?? null,
    expectedCheckpointAt:
      row.expected_checkpoint_at ?? row.expectedCheckpointAt ?? null,
    checkpointBookingDate: normalizeBusinessDate(
      row.checkpoint_booking_date ?? row.checkpointBookingDate,
    ),
    checkpointBookingStatus: String(
      row.checkpoint_booking_status ?? row.checkpointBookingStatus ?? "booked",
    ),
    rescheduledFromDate: normalizeBusinessDate(
      row.rescheduled_from_date ?? row.rescheduledFromDate,
    ),
    noShowMarkedAt: row.no_show_marked_at ?? row.noShowMarkedAt ?? null,
    checkpointPenaltyAmount:
      Number(
        row.checkpoint_penalty_amount ??
          row.checkpointPenaltyAmount ??
          actionPenalty?.amount ??
          0,
      ) || 0,
    checkpointPenaltyCount:
      Number(
        row.checkpoint_penalty_count ??
          row.checkpointPenaltyCount ??
          (actionPenalty ? 1 : 0),
      ) || 0,
    checkpointPenaltyRefs: parseStringArray(
      row.checkpoint_penalty_refs ??
        row.checkpointPenaltyRefs ??
        (actionPenalty?.paymentRef ? [actionPenalty.paymentRef] : []),
    ),
    checkpointPenaltyStatus:
      row.checkpoint_penalty_status ??
      row.checkpointPenaltyStatus ??
      actionPenalty?.status ??
      null,
    verify:
      row.verify && typeof row.verify === "object" && !Array.isArray(row.verify)
        ? row.verify
        : null,
  };
}

export async function fetchTransportManifestViews(): Promise<
  TransportManifestView[]
> {
  const res = await fetch("/api/transport-manifests", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Failed to load transport manifests (${res.status})`);
  }
  const json = await res.json();
  const rows = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json)
      ? json
      : [];
  return rows.map(mapTransportManifestRow);
}

// View-shaped consumers (checkpoint + quota) share this key. It is
// DELIBERATELY distinct from TransportManifestPage's bare
// ["/api/transport-manifests"] key, which caches the differently-shaped
// Manifest[]. Invalidating the bare key still refreshes this one (React Query
// prefix matching), so a manifest-page mutation propagates here automatically.
export const TRANSPORT_MANIFESTS_VIEW_KEY = [
  "/api/transport-manifests",
  "view",
] as const;

// Base key — invalidate this after any manifest mutation to refresh BOTH the
// manifest page (exact key) and the view consumers (prefix match).
export const TRANSPORT_MANIFESTS_BASE_KEY = ["/api/transport-manifests"];

async function apiJson(path: string, options: RequestInit = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    ...options,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return json;
}

export async function createTransportManifestBatch(
  payload: CreateTransportManifestBatchPayload,
): Promise<TransportManifestBatchResult> {
  const json = await apiJson("/api/transport-manifests/batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const data = json?.data ?? {};
  return {
    manifestGroupId: String(data.manifestGroupId ?? ""),
    manifests: Array.isArray(data.manifests)
      ? data.manifests.map(mapTransportManifestRow)
      : [],
  };
}

export async function fetchCheckpointQueueAvailability(
  checkpointId: string,
  serviceDate: string,
): Promise<CheckpointQueueAvailability> {
  const params = new URLSearchParams({ checkpointId, date: serviceDate });
  const json = await apiJson(`/api/checkpoint-queue/availability?${params}`);
  return json.data as CheckpointQueueAvailability;
}

export async function updateCheckpointDailyCapacity(
  checkpointId: string,
  payload: {
    serviceDate: string;
    capacity: number;
    notes?: string;
  },
): Promise<CheckpointQueueAvailability> {
  const json = await apiJson(
    `/api/checkpoints/${encodeURIComponent(checkpointId)}/daily-capacity`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return json.data as CheckpointQueueAvailability;
}

export async function fetchCheckpointQueue(
  checkpointId: string,
  serviceDate: string,
): Promise<CheckpointQueue> {
  const params = new URLSearchParams({ checkpointId, date: serviceDate });
  const json = await apiJson(`/api/checkpoint-queue?${params}`);
  const data = json.data ?? {};
  return {
    checkpointId: String(data.checkpointId ?? checkpointId),
    serviceDate: String(data.serviceDate ?? serviceDate),
    capacity: Number(data.capacity ?? 0),
    bookedCount: Number(data.bookedCount ?? 0),
    remainingSlots: Number(data.remainingSlots ?? 0),
    manifests: Array.isArray(data.manifests)
      ? data.manifests.map(mapTransportManifestRow)
      : [],
  };
}

export async function updateTransportManifestBooking(
  id: string,
  payload: {
    scheduledDepartureAt?: string | null;
    expectedCheckpointAt: string;
    checkpointId?: string;
    reason?: string;
  },
): Promise<TransportManifestView> {
  const json = await apiJson(
    `/api/transport-manifests/${encodeURIComponent(id)}/booking`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return mapTransportManifestRow(json);
}

export async function apiMarkManifestNoShow(
  id: string,
  reason?: string,
): Promise<TransportManifestView> {
  const json = await apiJson(
    `/api/transport-manifests/${encodeURIComponent(id)}/no-show`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
  );
  return mapTransportManifestRow(json);
}

async function postManifestLifecycle(
  id: string,
  action: "mark-arrived" | "close",
  payload: Record<string, unknown> = {},
): Promise<TransportManifestView> {
  const res = await fetch(
    `/api/transport-manifests/${encodeURIComponent(id)}/${action}`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `${action} failed (${res.status})`);
  }
  return mapTransportManifestRow(json);
}

/** Checkpoint officer: truck reached the gate. status → "arrived". */
export function apiMarkManifestArrived(id: string): Promise<TransportManifestView> {
  return postManifestLifecycle(id, "mark-arrived", {
    actualCheckpointAt: new Date().toISOString(),
  });
}

/** Checkpoint officer: confirmed passage / export. status → "closed". */
export function apiCloseManifest(id: string): Promise<TransportManifestView> {
  return postManifestLifecycle(id, "close");
}
