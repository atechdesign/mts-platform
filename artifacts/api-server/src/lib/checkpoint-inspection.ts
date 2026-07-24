export const CHECKPOINT_OFFICER_ROLE = "checkpoint_officer";

export type CheckpointInspectionResult = "pass" | "fail" | "hold";
export type CheckpointChecklistItemResult = "pass" | "fail" | "na";
export type CheckpointChecklistInputType =
  | "pass_fail"
  | "number"
  | "text"
  | "photo";

export interface CheckpointChecklistItem {
  key: string;
  labelLao: string;
  labelEn?: string;
  inputType: CheckpointChecklistInputType;
  required: boolean;
  blocksClearanceOnFail: boolean;
  /**
   * Soft-disable flag. Absent/true → item is live and shown to officers.
   * false → item is retained on the template (for audit/version history)
   * but excluded from the active checklist the mobile app renders and from
   * inspection snapshots. Admins disable default items instead of deleting.
   */
  enabled?: boolean;
  metadata?: Record<string, unknown>;
  conditional?: Record<string, unknown>;
}

/**
 * Items an officer actually fills in: every item except the soft-disabled
 * ones. Used by the active-template endpoint and the inspection-submit path
 * so a disabled item never blocks clearance or lands in a snapshot.
 */
export function activeChecklistItems(
  items: CheckpointChecklistItem[],
): CheckpointChecklistItem[] {
  return items.filter((item) => item.enabled !== false);
}

export interface CheckpointChecklistTemplate {
  id: string;
  nameLao: string;
  nameEn: string;
  version: number;
  checkpointCode: string | null;
  isActive: boolean;
  isDefault: boolean;
  items: CheckpointChecklistItem[];
}

export const DEFAULT_CHECKPOINT_TEMPLATE: CheckpointChecklistTemplate = {
  id: "transport_manifest_checkpoint_v1",
  nameLao: "ແບບກວດໃບກຳກັບການຂົນສົ່ງ",
  nameEn: "Transport Manifest Checkpoint Inspection",
  version: 1,
  checkpointCode: null,
  isActive: true,
  isDefault: true,
  items: [
    {
      key: "qr_valid",
      labelLao: "QR ຖືກຕ້ອງ ແລະ ເປີດ Manifest ໄດ້",
      labelEn: "QR is valid and opens the manifest",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "manifest_approved",
      labelLao: "Manifest ຢູ່ສະຖານະອະນຸມັດ",
      labelEn: "Manifest is approved",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "plate_matches",
      labelLao: "ເລກທະບຽນລົດກົງກັບ Manifest",
      labelEn: "Vehicle plate matches the manifest",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "driver_matches",
      labelLao: "ຄົນຂັບກົງກັບເອກະສານ",
      labelEn: "Driver matches the document",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: false,
    },
    {
      key: "cargo_matches",
      labelLao: "ຊະນິດແຮ່ ແລະ ສິນຄ້າກົງກັນ",
      labelEn: "Mineral/cargo matches the manifest",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "weight_within_tolerance",
      labelLao: "ນ້ຳໜັກຢູ່ໃນຄ່າຍອມຮັບ",
      labelEn: "Weight is within tolerance",
      inputType: "number",
      required: true,
      blocksClearanceOnFail: true,
      metadata: { tolerancePercent: 3 },
    },
    {
      key: "checkpoint_route_matches",
      labelLao: "ເສັ້ນທາງ ຫຼື ດ່ານກວດກົງກັບ Manifest",
      labelEn: "Checkpoint/route matches the manifest",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "movement_certificate_present",
      labelLao: "ມີໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍທີ່ລົງນາມແລ້ວ",
      labelEn: "Signed movement certificate is present",
      inputType: "pass_fail",
      required: true,
      blocksClearanceOnFail: true,
    },
    {
      key: "tax_document_present",
      labelLao: "ມີເອກະສານພາສີ ຫຼື TaxRIS ທີ່ກ່ຽວຂ້ອງ",
      labelEn: "Related tax/TaxRIS document is present",
      inputType: "pass_fail",
      required: false,
      blocksClearanceOnFail: false,
    },
    {
      key: "failure_evidence",
      labelLao: "ຖ້າບໍ່ຜ່ານ ຕ້ອງມີບັນທຶກ ຫຼື ຫຼັກຖານ",
      labelEn: "Failure requires notes or evidence",
      inputType: "photo",
      required: false,
      blocksClearanceOnFail: false,
      conditional: { requiredWhenAnyFail: true },
    },
  ],
};

const CHECKPOINT_ALLOWED_ROLES = new Set([
  CHECKPOINT_OFFICER_ROLE,
  "super_admin",
  "admin",
  "officer",
  "minister",
  "director_general",
  "deputy_director",
  "section_head",
  "customs_director",
]);

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

export function isCheckpointInspectionRole(
  role: string | undefined | null,
): boolean {
  return CHECKPOINT_ALLOWED_ROLES.has(canonicalRole(role));
}

export function normalizeInspectionResult(
  result: unknown,
): CheckpointInspectionResult {
  const r = String(result ?? "").trim().toLowerCase();
  if (r === "pass" || r === "fail" || r === "hold") return r;
  return "hold";
}

export function normalizeChecklistItemResult(
  result: unknown,
): CheckpointChecklistItemResult {
  const r = String(result ?? "").trim().toLowerCase();
  if (r === "pass" || r === "fail" || r === "na") return r;
  return "na";
}

export function safeJsonArray<T = unknown>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeString(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text || null;
}

export function buildPublicManifestDocument(row: Record<string, unknown>) {
  return {
    id: safeString(row.id),
    company: safeString(row.company),
    companyTin: safeString(row.company_tin ?? row.companyTin),
    mineral: safeString(row.mineral),
    plate: safeString(row.plate),
    driver: safeString(row.driver),
    declaredWeight: safeString(row.declared_weight ?? row.declaredWeight),
    actualWeight: safeString(row.actual_weight ?? row.actualWeight),
    origin: safeString(row.origin),
    destination: safeString(row.destination),
    checkpointId: safeString(row.checkpoint_id ?? row.checkpointId),
    status: safeString(row.status),
    approvalStatus: safeString(row.approval_status ?? row.approvalStatus),
  };
}

export function normalizeChecklistTemplateRow(
  row: Record<string, unknown>,
): CheckpointChecklistTemplate {
  return {
    id: String(row.id),
    nameLao: String(row.name_lao ?? row.nameLao ?? ""),
    nameEn: String(row.name_en ?? row.nameEn ?? ""),
    version: Number(row.version ?? 1) || 1,
    checkpointCode: safeString(row.checkpoint_code ?? row.checkpointCode),
    isActive: Boolean(row.is_active ?? row.isActive),
    isDefault: Boolean(row.is_default ?? row.isDefault),
    items: safeJsonArray<CheckpointChecklistItem>(row.items),
  };
}
