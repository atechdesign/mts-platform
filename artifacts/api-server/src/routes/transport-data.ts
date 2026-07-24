import { Router } from "express";
import { randomUUID } from "node:crypto";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { requireApprover } from "../middlewares/require-role";
import { isGovernmentRole, resolveCompanyForUser } from "../lib/resolve-company";
import {
  ensureStockyardTransactionForManifest,
  ensureTaxDeclarationForManifest,
} from "../lib/workflow-orchestrator";
import {
  ManifestStatus,
  ManifestApprovalStatus,
  MovementEndpointType,
} from "../lib/workflow-status";
import {
  toCheckpointBookingDate,
} from "../lib/checkpoint-booking";
import { ensureTransportQueueSchema } from "../lib/transport-queue-schema";
import {
  validateTruckWeights,
  type AllocationVehicle,
} from "../lib/transport-manifest-allocation";
import {
  CheckpointCapacityError,
  assertCheckpointCapacity,
  listCheckpointQueue,
  recordCheckpointQueueEvent,
} from "../services/checkpoint-queue.service";
import {
  ensureCheckpointTransportPenalty,
} from "../services/checkpoint-penalty.service";
import { buildVerifyRef } from "../lib/verify-token";
import {
  DEFAULT_CHECKPOINT_TEMPLATE,
  activeChecklistItems,
  buildPublicManifestDocument,
  isCheckpointInspectionRole,
  normalizeChecklistItemResult,
  normalizeChecklistTemplateRow,
  normalizeInspectionResult,
  safeJsonArray,
  type CheckpointChecklistItem,
  type CheckpointChecklistTemplate,
} from "../lib/checkpoint-inspection";
import { ensureCheckpointInspectionSchema } from "../lib/checkpoint-inspection-schema";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { requireActiveAssignment } from "../services/flow06/checkpoint-assignment.service";

const router = Router();

router.use(requireAuth);

const checkpointTemplateConfigurePerm = requirePermission(
  WORKFLOW_PERMISSION_KEYS.CHECKPOINT_TEMPLATE_CONFIGURE,
);

const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
  "transport_company",
]);

const TRANSPORT_COMPANY_ROLES = new Set(["transport_company"]);
const TRANSPORT_COMPANY_STAGE = "transport_company";

const TRANSPORT_MANIFEST_SELECT_WITH_PENALTIES = `
  tm.*,
  vehicle_owner.company_id AS vehicle_company_id,
  vehicle_company.name_lao AS vehicle_company_name,
  vehicle_company.stage AS vehicle_company_stage,
  latest_tax.id AS tax_declaration_id,
  latest_tax.payment_status AS tax_payment_status,
  latest_tax.paid_at AS tax_paid_at,
  latest_tax.approval_status AS tax_approval_status,
  latest_tax.tax_amount AS tax_amount,
  COALESCE(p.checkpoint_penalty_amount, 0)::numeric AS checkpoint_penalty_amount,
  COALESCE(p.checkpoint_penalty_count, 0)::int AS checkpoint_penalty_count,
  COALESCE(p.checkpoint_penalty_refs, ARRAY[]::text[]) AS checkpoint_penalty_refs,
  p.checkpoint_penalty_status
`;

const TRANSPORT_MANIFEST_VEHICLE_AND_TAX_JOIN = `
  LEFT JOIN company_vehicles vehicle_owner
    ON vehicle_owner.id = tm.company_vehicle_id
  LEFT JOIN companies vehicle_company
    ON vehicle_company.id = vehicle_owner.company_id
  LEFT JOIN LATERAL (
    SELECT id, payment_status, paid_at, approval_status, tax_amount
      FROM tax_declarations
     WHERE manifest_id = tm.id
     ORDER BY created_at DESC NULLS LAST, id DESC
     LIMIT 1
  ) latest_tax ON true
`;

const TRANSPORT_MANIFEST_PENALTY_JOIN = `
  LEFT JOIN LATERAL (
    SELECT
      COALESCE(SUM(gf.amount::numeric), 0)::numeric AS checkpoint_penalty_amount,
      COUNT(*)::int AS checkpoint_penalty_count,
      ARRAY_REMOVE(ARRAY_AGG(gf.payment_ref ORDER BY gf.created_at), NULL) AS checkpoint_penalty_refs,
      CASE
        WHEN COUNT(*) = 0 THEN NULL
        WHEN BOOL_AND(COALESCE(gf.payment_status, 'pending') = 'paid' OR gf.payment_date IS NOT NULL)
          THEN 'paid'
        ELSE 'pending'
      END AS checkpoint_penalty_status
    FROM gov_revenue_fines gf
    WHERE gf.category_code = 'TRANSPORT_CHECKPOINT_SCHEDULE'
      AND gf.source_module = 'transport_manifests'
      AND gf.source_ref_id = tm.id
  ) p ON true
`;

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role);
}

function isTransportCompanyRole(role: string | undefined | null): boolean {
  return TRANSPORT_COMPANY_ROLES.has(canonicalRole(role));
}

async function resolveOwnCompanyId(req: any): Promise<number | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  if (!company) {
    const err: any = new Error("User is not linked to a company");
    err.code = "COMPANY_NOT_RESOLVED";
    throw err;
  }
  return company.id;
}

async function resolveTransportCompanyId(req: any): Promise<number | null> {
  if (!req.user) return null;
  const company = await resolveCompanyForUser(req.user.id);
  // A transport company is identified by company_type='transport' (the
  // canonical marker) OR the legacy transport_company role (back-compat). A
  // mining/trading company user is NOT a transport provider → null.
  const isTransport =
    company?.companyType === "transport" ||
    isTransportCompanyRole(req.user.role);
  if (!isTransport) return null;
  if (!company) {
    const err: any = new Error("User is not linked to a transport company");
    err.code = "COMPANY_NOT_RESOLVED";
    throw err;
  }
  return company.id;
}

async function manifestUsesTransportCompany(
  manifestId: string,
  transportCompanyId: number,
): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1
       FROM transport_manifests tm
       JOIN company_vehicles cv ON cv.id = tm.company_vehicle_id
      WHERE tm.id = $1
        AND cv.company_id = $2
      LIMIT 1`,
    [manifestId, transportCompanyId],
  );
  return rows.length > 0;
}

const TRANSPORT_MANIFEST_PATCH_COLUMNS: Record<string, string> = {
  company: "company",
  mineral: "mineral",
  plate: "plate",
  driver: "driver",
  ePermitRef: "e_permit_ref",
  e_permit_ref: "e_permit_ref",
  origin: "origin",
  destination: "destination",
  checkpointId: "checkpoint_id",
  checkpoint_id: "checkpoint_id",
  declaredWeight: "declared_weight",
  declared_weight: "declared_weight",
  actualWeight: "actual_weight",
  actual_weight: "actual_weight",
  status: "status",
  qrCode: "qr_code",
  qr_code: "qr_code",
  notes: "notes",
  originType: "origin_type",
  origin_type: "origin_type",
  destinationType: "destination_type",
  destination_type: "destination_type",
  stockyardId: "stockyard_id",
  stockyard_id: "stockyard_id",
  zoneId: "zone_id",
  zone_id: "zone_id",
  manifestGroupId: "manifest_group_id",
  manifest_group_id: "manifest_group_id",
  companyVehicleId: "company_vehicle_id",
  company_vehicle_id: "company_vehicle_id",
  shipmentRoundWeight: "shipment_round_weight",
  shipment_round_weight: "shipment_round_weight",
  vehicleMaxWeightTon: "vehicle_max_weight_ton",
  vehicle_max_weight_ton: "vehicle_max_weight_ton",
  vehicleDocumentsSnapshot: "vehicle_documents_snapshot",
  vehicle_documents_snapshot: "vehicle_documents_snapshot",
  scheduledDepartureAt: "scheduled_departure_at",
  scheduled_departure_at: "scheduled_departure_at",
  expectedCheckpointAt: "expected_checkpoint_at",
  expected_checkpoint_at: "expected_checkpoint_at",
  checkpointBookingDate: "checkpoint_booking_date",
  checkpoint_booking_date: "checkpoint_booking_date",
  checkpointBookingStatus: "checkpoint_booking_status",
  checkpoint_booking_status: "checkpoint_booking_status",
  rescheduledFromDate: "rescheduled_from_date",
  rescheduled_from_date: "rescheduled_from_date",
};

const TRANSPORT_MANIFEST_ROUTING_KEYS = new Set([
  "origin",
  "destination",
  "originType",
  "origin_type",
  "destinationType",
  "destination_type",
  "stockyardId",
  "stockyard_id",
  "zoneId",
  "zone_id",
]);

const MOVEMENT_ENDPOINT_TYPES = new Set<string>(
  Object.values(MovementEndpointType),
);

function normalizeManifestPatchValue(
  column: string,
  value: unknown,
): { value: unknown; error?: string } {
  if (column === "origin_type" || column === "destination_type") {
    if (value == null || value === "") return { value: null };
    const v = String(value);
    if (!MOVEMENT_ENDPOINT_TYPES.has(v)) {
      return {
        value,
        error: `${column} must be one of: ${Array.from(MOVEMENT_ENDPOINT_TYPES).join(", ")}`,
      };
    }
    return { value: v };
  }

  if (column === "stockyard_id" || column === "zone_id") {
    if (value == null || value === "") return { value: null };
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) {
      return { value, error: `${column} must be a positive number` };
    }
    return { value: Math.trunc(n) };
  }

  if (column === "company_vehicle_id") {
    if (value == null || value === "") return { value: null };
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) {
      return { value, error: `${column} must be a positive number` };
    }
    return { value: Math.trunc(n) };
  }

  if (
    column === "shipment_round_weight" ||
    column === "vehicle_max_weight_ton"
  ) {
    if (value == null || value === "") return { value: null };
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) {
      return { value, error: `${column} must be a valid number` };
    }
    return { value: String(n) };
  }

  if (
    column === "scheduled_departure_at" ||
    column === "expected_checkpoint_at"
  ) {
    if (value == null || value === "") return { value: null };
    const d = new Date(String(value));
    if (Number.isNaN(d.getTime())) {
      return { value, error: `${column} must be a valid datetime` };
    }
    return { value: d.toISOString() };
  }

  if (
    column === "checkpoint_booking_date" ||
    column === "rescheduled_from_date"
  ) {
    if (value == null || value === "") return { value: null };
    const text = String(value).slice(0, 10);
    const d = new Date(`${text}T00:00:00+07:00`);
    if (Number.isNaN(d.getTime())) {
      return { value, error: `${column} must be a valid date` };
    }
    return { value: text };
  }

  if (column === "checkpoint_booking_status") {
    const text = safeString(value).toLowerCase();
    const allowed = new Set([
      "booked",
      "arrived",
      "closed",
      "completed",
      "exported",
      "cancelled",
      "rejected",
      "flagged",
      "no_show",
    ]);
    if (!allowed.has(text)) {
      return { value, error: `${column} has unsupported value` };
    }
    return { value: text };
  }

  if (column === "vehicle_documents_snapshot") {
    if (value == null || value === "") return { value: JSON.stringify([]) };
    if (Array.isArray(value)) return { value: JSON.stringify(value) };
    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return {
          value: JSON.stringify(Array.isArray(parsed) ? parsed : []),
        };
      } catch {
        return { value, error: `${column} must be a JSON array` };
      }
    }
    return { value, error: `${column} must be a JSON array` };
  }

  return { value };
}

function safeString(value: unknown): string {
  return String(value ?? "").trim();
}

function safeNullableString(value: unknown): string | null {
  const text = safeString(value);
  return text || null;
}

function safeNumberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function safeJsonObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value !== "string" || !value.trim()) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function attachManifestVerifyRef<T extends Record<string, any>>(row: T): T & {
  verify: { manifest: ReturnType<typeof buildVerifyRef> };
} {
  const id = String(row.id ?? "");
  return {
    ...row,
    verify: {
      ...(row.verify && typeof row.verify === "object" ? row.verify : {}),
      manifest: buildVerifyRef("manifest", id, id),
    },
  };
}

function templateItemsFromBody(value: unknown): CheckpointChecklistItem[] {
  if (!Array.isArray(value)) return DEFAULT_CHECKPOINT_TEMPLATE.items;
  return value
    .map((raw, index) => {
      const item = raw && typeof raw === "object" ? (raw as any) : {};
      const key = safeString(item.key) || `item_${index + 1}`;
      const enabledRaw = item.enabled ?? item.is_enabled;
      return {
        key,
        labelLao: safeString(item.labelLao ?? item.label_lao) || key,
        labelEn: safeString(item.labelEn ?? item.label_en) || key,
        inputType: safeString(item.inputType ?? item.input_type) as any,
        required: Boolean(item.required),
        blocksClearanceOnFail: Boolean(
          item.blocksClearanceOnFail ?? item.blocks_clearance_on_fail,
        ),
        // Preserve soft-disable. Only an explicit `false` disables — absent
        // stays enabled so existing templates keep every item live.
        enabled: enabledRaw === false ? false : true,
        metadata:
          item.metadata && typeof item.metadata === "object" ? item.metadata : undefined,
        conditional:
          item.conditional && typeof item.conditional === "object"
            ? item.conditional
            : undefined,
      };
    })
    .map((item) => ({
      ...item,
      inputType: ["pass_fail", "number", "text", "photo"].includes(
        item.inputType,
      )
        ? item.inputType
        : "pass_fail",
    }));
}

async function fetchManifestWithCompany(id: string) {
  const { rows } = await pool.query(
    `SELECT tm.*, c.tin AS company_tin, c.name_lao AS company_name_lao
       FROM transport_manifests tm
       LEFT JOIN companies c ON c.id = tm.company_id
      WHERE tm.id = $1
      LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

async function fetchActiveTemplate(
  checkpointCode?: string | null,
): Promise<CheckpointChecklistTemplate> {
  const code = safeNullableString(checkpointCode);
  const { rows } = code
    ? await pool.query(
        `SELECT *
           FROM checkpoint_checklist_templates
          WHERE is_active = true
            AND deleted_at IS NULL
            AND (checkpoint_code IS NULL OR checkpoint_code = $1)
          ORDER BY (checkpoint_code = $1) DESC, is_default DESC, version DESC, updated_at DESC
          LIMIT 1`,
        [code],
      )
    : await pool.query(
        `SELECT *
           FROM checkpoint_checklist_templates
          WHERE is_active = true
            AND deleted_at IS NULL
          ORDER BY is_default DESC, version DESC, updated_at DESC
          LIMIT 1`,
      );
  return rows[0]
    ? normalizeChecklistTemplateRow(rows[0])
    : DEFAULT_CHECKPOINT_TEMPLATE;
}

async function fetchTemplateById(
  id: string,
): Promise<CheckpointChecklistTemplate | null> {
  const { rows } = await pool.query(
    `SELECT * FROM checkpoint_checklist_templates WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return rows[0] ? normalizeChecklistTemplateRow(rows[0]) : null;
}

async function buildDocumentBundle(manifest: any) {
  const permitId = safeNullableString(manifest.permit_id ?? manifest.e_permit_ref);
  const calculationId = safeNullableString(manifest.calculation_id);

  const permit = permitId
    ? (
        await pool.query(`SELECT * FROM permit_requests WHERE id = $1 LIMIT 1`, [
          permitId,
        ])
      ).rows[0] || null
    : null;
  const effectiveCalculationId =
    calculationId || safeNullableString(permit?.calculation_id);
  const calculation = effectiveCalculationId
    ? (
        await pool.query(`SELECT * FROM calculations WHERE id = $1 LIMIT 1`, [
          effectiveCalculationId,
        ])
      ).rows[0] || null
    : null;
  const taxDeclaration =
    (
      await pool.query(
        `SELECT *
           FROM tax_declarations
          WHERE manifest_id = $1
             OR ($2::text IS NOT NULL AND permit_id = $2)
             OR ($3::text IS NOT NULL AND calculation_id = $3)
          ORDER BY created_at DESC NULLS LAST
          LIMIT 1`,
        [manifest.id, permitId, effectiveCalculationId],
      )
    ).rows[0] || null;

  const permitDocuments = safeJsonObject(permit?.documents);
  const signedDocument = safeJsonObject(permit?.signed_document);
  const uploadedFiles = safeJsonArray<string>(
    calculation?.uploaded_files ?? permitDocuments.uploadedFiles,
  );

  const documents = [
    {
      type: "movement_certificate",
      labelLao: "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ",
      url: safeNullableString(signedDocument.url ?? signedDocument.fileUrl),
      code: safeNullableString(permit?.movement_cert_number),
      required: true,
      present: Boolean(
        permit?.movement_cert_number ||
          signedDocument.url ||
          signedDocument.fileUrl,
      ),
    },
    {
      type: "taxris",
      labelLao: "ເອກະສານພາສີ / TaxRIS",
      url: safeNullableString(permitDocuments.taxrisNoticeHref),
      code: safeNullableString(
        calculation?.taxris_tracking_number ??
          calculation?.taxris_payment_ref ??
          taxDeclaration?.taxris_ref,
      ),
      required: false,
      present: Boolean(
        calculation?.taxris_tracking_number ||
          calculation?.taxris_payment_ref ||
          taxDeclaration?.id,
      ),
    },
    {
      type: "resource_calculation",
      labelLao: "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
      url: safeNullableString(permitDocuments.calculationLetterHref),
      code: safeNullableString(calculation?.document_number),
      required: false,
      present: Boolean(calculation?.id),
    },
    ...uploadedFiles.map((url, index) => ({
      type: "uploaded_file",
      labelLao: `ເອກະສານແນບ ${index + 1}`,
      url,
      code: null,
      required: false,
      present: true,
    })),
  ];

  const inspectionRows = (
    await pool.query(
      `SELECT *
         FROM checkpoint_inspections
        WHERE manifest_id = $1
        ORDER BY inspected_at DESC
        LIMIT 20`,
      [manifest.id],
    )
  ).rows;
  const inspectionIds = inspectionRows.map((row) => row.id).filter(Boolean);
  const inspectionItems =
    inspectionIds.length > 0
      ? (
          await pool.query(
            `SELECT *
               FROM checkpoint_inspection_items
              WHERE inspection_id = ANY($1::uuid[])
              ORDER BY display_order ASC, created_at ASC`,
            [inspectionIds],
          )
        ).rows
      : [];
  const itemsByInspectionId = new Map<string, any[]>();
  for (const item of inspectionItems) {
    const key = String(item.inspection_id);
    const list = itemsByInspectionId.get(key) ?? [];
    list.push(item);
    itemsByInspectionId.set(key, list);
  }
  const inspectionHistory = inspectionRows.map((inspection) => ({
    ...inspection,
    items: itemsByInspectionId.get(String(inspection.id)) ?? [],
  }));

  return {
    manifest: attachManifestVerifyRef(manifest),
    permit,
    calculation,
    taxDeclaration,
    documents,
    inspectionHistory,
  };
}

function buildManifestPatch(
  body: unknown,
  allowedKeys?: Set<string>,
): { sets: string[]; vals: unknown[]; error?: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { sets: [], vals: [], error: "Patch body must be an object" };
  }

  const sets: string[] = [];
  const vals: unknown[] = [];
  let idx = 1;

  for (const [k, rawValue] of Object.entries(body)) {
    if (allowedKeys && !allowedKeys.has(k)) {
      return { sets, vals, error: `Unsupported field: ${k}` };
    }
    const col = TRANSPORT_MANIFEST_PATCH_COLUMNS[k];
    if (!col) {
      return { sets, vals, error: `Unsupported field: ${k}` };
    }
    const normalized = normalizeManifestPatchValue(col, rawValue);
    if (normalized.error) {
      return { sets, vals, error: normalized.error };
    }
    sets.push(`${col} = $${idx}`);
    vals.push(normalized.value);
    idx++;
  }

  return { sets, vals };
}

// Returns a 409 descriptor when the manifest is in a dead (cancelled/rejected)
// state — used to stop mark-arrived/close from reviving it. Returns null when
// the manifest is absent (the handler's own UPDATE then 404s) or progressable.
async function assertManifestNotDead(
  id: string,
): Promise<{ code: number; body: any } | null> {
  const { rows } = await pool.query(
    `SELECT status FROM transport_manifests WHERE id = $1`,
    [id],
  );
  const status = String(rows[0]?.status ?? "").toLowerCase();
  if (status === "cancelled" || status === "rejected") {
    return {
      code: 409,
      body: {
        error: "MANIFEST_TERMINAL",
        message: `ໃບກຳກັບນີ້ຖືກຍົກເລີກ/ປະຕິເສດແລ້ວ (${status}) — ດຳເນີນການຕໍ່ບໍ່ໄດ້`,
      },
    };
  }
  return null;
}

function parsePositiveNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

function assertValidDateTime(value: unknown, field: string): string {
  if (value == null || value === "") {
    throw Object.assign(new Error(`${field} is required`), {
      status: 400,
      code: "VALIDATION_ERROR",
    });
  }
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) {
    throw Object.assign(new Error(`${field} must be a valid datetime`), {
      status: 400,
      code: "VALIDATION_ERROR",
    });
  }
  return d.toISOString();
}

function isCompanyVehicleActive(row: any): boolean {
  const status = safeString(row.status).toLowerCase();
  return ![
    "inactive",
    "disabled",
    "maintenance",
    "repair",
    "deleted",
    "ສ້ອມແປງ",
  ].includes(status);
}

function mapVehicleDocumentSnapshot(row: any) {
  return {
    id: Number(row.id),
    documentType: row.document_type ?? "other",
    documentNumber: row.document_number ?? null,
    issuedDate: row.issued_date ?? null,
    expiryDate: row.expiry_date ?? null,
    fileUrl: row.file_url ?? null,
    status: row.status ?? "active",
    notes: row.notes ?? null,
  };
}

function buildManifestGroupId() {
  const now = new Date();
  const stamp = now
    .toISOString()
    .replace(/[-:T.Z]/g, "")
    .slice(0, 14);
  return `TMG-${stamp}-${randomUUID().slice(0, 6)}`;
}

function buildManifestId() {
  const now = new Date();
  const stamp = now
    .toISOString()
    .replace(/[-:T.Z]/g, "")
    .slice(0, 14);
  return `QTM-${stamp}-${randomUUID().slice(0, 8)}`;
}

function sendCheckpointCapacityError(res: any, err: CheckpointCapacityError) {
  return res.status(err.status).json({
    error: err.code,
    message: err.message,
    ...err.details,
  });
}

type BatchTruck = {
  companyVehicleId: number;
  declaredWeight: number;
  checkpointId: string;
  scheduledDepartureAt: string;
  expectedCheckpointAt: string;
  checkpointBookingDate: string;
  driverName: string | null;
  originMine: string | null;
  destination: string | null;
};

function normalizeBatchTrucks(body: any, permit: any): BatchTruck[] {
  if (!Array.isArray(body?.trucks) || body.trucks.length === 0) {
    throw Object.assign(new Error("trucks must contain at least one vehicle"), {
      status: 400,
      code: "VALIDATION_ERROR",
    });
  }

  return body.trucks.map((truck: any, index: number): BatchTruck => {
    const companyVehicleId = Number(
      truck.companyVehicleId ?? truck.company_vehicle_id,
    );
    const declaredWeight = parsePositiveNumber(
      truck.declaredWeight ?? truck.declared_weight,
    );
    const checkpointId = safeString(
      truck.checkpointId ??
        truck.checkpoint_id ??
        body.checkpointId ??
        body.checkpoint_id ??
        permit.checkpoint_id ??
        permit.destination_checkpoint_id,
    );
    const scheduledDepartureAt = assertValidDateTime(
      truck.scheduledDepartureAt ?? truck.scheduled_departure_at,
      `trucks[${index}].scheduledDepartureAt`,
    );
    const expectedCheckpointAt = assertValidDateTime(
      truck.expectedCheckpointAt ?? truck.expected_checkpoint_at,
      `trucks[${index}].expectedCheckpointAt`,
    );

    if (!Number.isFinite(companyVehicleId) || companyVehicleId <= 0) {
      throw Object.assign(
        new Error(`trucks[${index}].companyVehicleId is required`),
        { status: 400, code: "VALIDATION_ERROR" },
      );
    }
    if (!declaredWeight) {
      throw Object.assign(
        new Error(`trucks[${index}].declaredWeight must be greater than 0`),
        { status: 400, code: "VALIDATION_ERROR" },
      );
    }
    if (!checkpointId) {
      throw Object.assign(new Error(`trucks[${index}].checkpointId is required`), {
        status: 400,
        code: "VALIDATION_ERROR",
      });
    }

    return {
      companyVehicleId: Math.trunc(companyVehicleId),
      declaredWeight,
      checkpointId,
      scheduledDepartureAt,
      expectedCheckpointAt,
      checkpointBookingDate: toCheckpointBookingDate(expectedCheckpointAt),
      driverName: safeNullableString(truck.driverName ?? truck.driver_name),
      originMine: safeNullableString(
        truck.originMine ?? truck.origin_mine ?? truck.origin ?? permit.origin,
      ),
      destination: safeNullableString(truck.destination ?? permit.destination),
    };
  });
}

async function fetchVehicleRowsForBatch(
  client: any,
  vehicleCompanyIds: number[],
  vehicleIds: number[],
): Promise<{
  vehicles: any[];
  docsByVehicle: Map<number, ReturnType<typeof mapVehicleDocumentSnapshot>[]>;
}> {
  const { rows } = await client.query(
    `SELECT *
       FROM company_vehicles
      WHERE company_id = ANY($1::int[])
        AND id = ANY($2::int[])`,
    [vehicleCompanyIds, vehicleIds],
  );
  const docs = vehicleIds.length
    ? await client.query(
        `SELECT *
           FROM company_vehicle_documents
          WHERE company_vehicle_id = ANY($1::int[])
          ORDER BY expiry_date ASC NULLS LAST, id ASC`,
        [vehicleIds],
      )
    : { rows: [] };
  const docsByVehicle = new Map<number, ReturnType<typeof mapVehicleDocumentSnapshot>[]>();
  for (const doc of docs.rows) {
    const vehicleId = Number(doc.company_vehicle_id);
    const bucket = docsByVehicle.get(vehicleId) ?? [];
    bucket.push(mapVehicleDocumentSnapshot(doc));
    docsByVehicle.set(vehicleId, bucket);
  }
  return {
    vehicles: rows,
    docsByVehicle,
  };
}

async function assertVehicleCompanyAllowedForBatch(
  client: any,
  vehicleCompanyId: number,
  permitOwnerCompanyId: number,
): Promise<void> {
  if (vehicleCompanyId === permitOwnerCompanyId) return;

  const { rows } = await client.query(
    `SELECT id
       FROM companies
      WHERE id = $1
        AND (
          lower(COALESCE(stage, '')) = $2
          OR lower(COALESCE(company_type, '')) = 'transport'
        )
        AND deleted IS NOT TRUE
      LIMIT 1`,
    [vehicleCompanyId, TRANSPORT_COMPANY_STAGE],
  );
  if (rows[0]?.id) return;

  throw Object.assign(
    new Error("Selected vehicle company must be a transport company"),
    { status: 422, code: "VEHICLE_COMPANY_MISMATCH" },
  );
}

function groupRequestedSlots(
  trucks: Array<{ checkpointId: string; checkpointBookingDate: string }>,
) {
  const groups = new Map<string, {
    checkpointId: string;
    serviceDate: string;
    requestedSlots: number;
  }>();
  for (const truck of trucks) {
    const key = `${truck.checkpointId}:${truck.checkpointBookingDate}`;
    const existing = groups.get(key);
    groups.set(key, {
      checkpointId: truck.checkpointId,
      serviceDate: truck.checkpointBookingDate,
      requestedSlots: (existing?.requestedSlots ?? 0) + 1,
    });
  }
  return Array.from(groups.values()).sort((a, b) =>
    `${a.checkpointId}:${a.serviceDate}`.localeCompare(
      `${b.checkpointId}:${b.serviceDate}`,
    ),
  );
}

// ─── CHECKPOINT DAILY QUEUE ──────────────────────────────────────────────────

router.get("/checkpoint-queue/availability", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const checkpointId = safeString(req.query.checkpointId ?? req.query.checkpoint_id);
    const serviceDate = safeString(req.query.date ?? req.query.serviceDate);
    if (!checkpointId || !serviceDate) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "checkpointId and date are required",
      });
    }
    const queue = await listCheckpointQueue({ checkpointId, serviceDate });
    return res.json({
      status: "ok",
      data: {
        checkpointId: queue.checkpointId,
        serviceDate: queue.serviceDate,
        capacity: queue.capacity,
        bookedCount: queue.bookedCount,
        remainingSlots: queue.remainingSlots,
      },
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/checkpoint-queue", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const checkpointId = safeString(req.query.checkpointId ?? req.query.checkpoint_id);
    const serviceDate = safeString(req.query.date ?? req.query.serviceDate);
    if (!checkpointId || !serviceDate) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "checkpointId and date are required",
      });
    }
    const queue = await listCheckpointQueue({ checkpointId, serviceDate });
    return res.json({ status: "ok", data: queue });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.patch("/checkpoints/:checkpointId/daily-capacity", requireApprover(), async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const checkpointId = safeString(req.params.checkpointId);
    const serviceDate = safeString(req.body?.serviceDate ?? req.body?.service_date);
    const capacity = Number(req.body?.capacity);
    if (!checkpointId || !serviceDate || !Number.isFinite(capacity) || capacity < 0) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "checkpointId, serviceDate and non-negative capacity are required",
      });
    }

    await pool.query(
      `INSERT INTO checkpoint_daily_capacities
         (checkpoint_id, service_date, capacity, notes, created_by, updated_by, created_at, updated_at)
       VALUES ($1, $2::date, $3, $4, $5, $5, NOW(), NOW())
       ON CONFLICT (checkpoint_id, service_date)
       DO UPDATE SET
         capacity = EXCLUDED.capacity,
         notes = EXCLUDED.notes,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [
        checkpointId,
        serviceDate,
        Math.trunc(capacity),
        safeNullableString(req.body?.notes),
        safeNullableString((req.user as any)?.id),
      ],
    );
    const queue = await listCheckpointQueue({ checkpointId, serviceDate });
    return res.json({
      status: "ok",
      data: {
        checkpointId: queue.checkpointId,
        serviceDate: queue.serviceDate,
        capacity: queue.capacity,
        bookedCount: queue.bookedCount,
        remainingSlots: queue.remainingSlots,
      },
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// ─── TRANSPORT MANIFESTS ─────────────────────────────────────────────────────

router.get("/transport-manifests", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
    const q = ownCompanyId ?? Number(req.query.companyId);
    const { rows } =
      transportCompanyId
        ? await pool.query(
            `SELECT ${TRANSPORT_MANIFEST_SELECT_WITH_PENALTIES}
               FROM transport_manifests tm
               JOIN company_vehicles cv ON cv.id = tm.company_vehicle_id
               ${TRANSPORT_MANIFEST_VEHICLE_AND_TAX_JOIN}
               ${TRANSPORT_MANIFEST_PENALTY_JOIN}
              WHERE cv.company_id = $1
              ORDER BY tm.created_at DESC NULLS LAST, tm.id DESC`,
            [transportCompanyId],
          )
        : Number.isFinite(q) && q > 0
        ? await pool.query(
            `SELECT ${TRANSPORT_MANIFEST_SELECT_WITH_PENALTIES}
               FROM transport_manifests tm
               ${TRANSPORT_MANIFEST_VEHICLE_AND_TAX_JOIN}
               ${TRANSPORT_MANIFEST_PENALTY_JOIN}
              WHERE tm.company_id = $1
              ORDER BY tm.created_at DESC NULLS LAST, tm.id DESC`,
            [q],
          )
        : await pool.query(
            `SELECT ${TRANSPORT_MANIFEST_SELECT_WITH_PENALTIES}
               FROM transport_manifests tm
               ${TRANSPORT_MANIFEST_VEHICLE_AND_TAX_JOIN}
               ${TRANSPORT_MANIFEST_PENALTY_JOIN}
              ORDER BY tm.created_at DESC NULLS LAST, tm.id DESC`,
          );
    res.json(rows.map(attachManifestVerifyRef));
  } catch (e: any) {
    res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

// ─── VEHICLE USAGE REPORT (trips + tonnage per vehicle) ──────────────────────
// GET /api/transport-usage-report?companyId=&from=&to=
// Transport company → aggregates over its OWN fleet (unused vehicles show 0);
// mine owner → aggregates vehicles USED in its manifests. Read-only, no table.
router.get("/transport-usage-report", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId
      ? null
      : await resolveOwnCompanyId(req);
    const q = ownCompanyId ?? Number(req.query.companyId);
    const from =
      typeof req.query.from === "string" && req.query.from
        ? req.query.from
        : null;
    const to =
      typeof req.query.to === "string" && req.query.to ? req.query.to : null;
    const dateExpr = "COALESCE(tm.scheduled_departure_at, tm.created_at)";
    const weightExpr =
      "COALESCE(NULLIF(tm.actual_weight, 0), tm.declared_weight, 0)";
    const notCancelled =
      "lower(COALESCE(tm.status, '')) NOT IN ('cancelled','rejected','deleted','void')";
    const dateFilter = `AND ($2::date IS NULL OR ${dateExpr} >= $2::date) AND ($3::date IS NULL OR ${dateExpr} < ($3::date + INTERVAL '1 day'))`;

    let rows: any[] = [];
    if (transportCompanyId) {
      rows = (
        await pool.query(
          `SELECT cv.id AS vehicle_id, cv.plate_number AS plate,
                  cv.max_weight_ton::float AS max_weight_ton,
                  COUNT(tm.id)::int AS trip_count,
                  COALESCE(SUM(${weightExpr}), 0)::float AS total_tonnage,
                  COUNT(DISTINCT DATE(${dateExpr}))::int AS active_days
             FROM company_vehicles cv
             LEFT JOIN transport_manifests tm
               ON tm.company_vehicle_id = cv.id AND ${notCancelled} ${dateFilter}
            WHERE cv.company_id = $1
            GROUP BY cv.id, cv.plate_number, cv.max_weight_ton
            ORDER BY total_tonnage DESC, trip_count DESC`,
          [transportCompanyId, from, to],
        )
      ).rows;
    } else if (Number.isFinite(q) && q > 0) {
      rows = (
        await pool.query(
          `SELECT cv.id AS vehicle_id, COALESCE(cv.plate_number, tm.plate) AS plate,
                  cv.max_weight_ton::float AS max_weight_ton,
                  COUNT(tm.id)::int AS trip_count,
                  COALESCE(SUM(${weightExpr}), 0)::float AS total_tonnage,
                  COUNT(DISTINCT DATE(${dateExpr}))::int AS active_days
             FROM transport_manifests tm
             LEFT JOIN company_vehicles cv ON cv.id = tm.company_vehicle_id
            WHERE tm.company_id = $1 AND ${notCancelled} ${dateFilter}
            GROUP BY cv.id, COALESCE(cv.plate_number, tm.plate), cv.max_weight_ton
            ORDER BY total_tonnage DESC, trip_count DESC`,
          [q, from, to],
        )
      ).rows;
    }
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

// ─── TRUCK QUEUE (scheduling view over manifests) ────────────────────────────
// GET /api/transport-queue?companyId= — manifests with a schedule/booking,
// ordered by scheduled departure. Reschedule via PATCH /transport-manifests/:id/booking.
router.get("/transport-queue", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId
      ? null
      : await resolveOwnCompanyId(req);
    const q = ownCompanyId ?? Number(req.query.companyId);
    const cols = `tm.id, tm.plate, tm.driver, tm.destination, tm.checkpoint_id,
      COALESCE(NULLIF(tm.actual_weight, 0), tm.declared_weight, 0)::float AS weight,
      tm.scheduled_departure_at, tm.checkpoint_booking_date,
      tm.checkpoint_booking_status, tm.status`;
    const active = `(tm.scheduled_departure_at IS NOT NULL OR tm.checkpoint_booking_status IS NOT NULL)
      AND lower(COALESCE(tm.status, '')) NOT IN ('cancelled','rejected','deleted','void','closed','completed')`;
    const order = `ORDER BY tm.scheduled_departure_at ASC NULLS LAST, tm.checkpoint_booking_date ASC NULLS LAST, tm.id ASC`;

    let rows: any[] = [];
    if (transportCompanyId) {
      rows = (
        await pool.query(
          `SELECT ${cols}
             FROM transport_manifests tm
             JOIN company_vehicles cv ON cv.id = tm.company_vehicle_id
            WHERE cv.company_id = $1 AND ${active} ${order}`,
          [transportCompanyId],
        )
      ).rows;
    } else if (Number.isFinite(q) && q > 0) {
      rows = (
        await pool.query(
          `SELECT ${cols} FROM transport_manifests tm
            WHERE tm.company_id = $1 AND ${active} ${order}`,
          [q],
        )
      ).rows;
    }
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

router.get("/transport-manifests/:id", async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
    const { rows } = await pool.query(
      `SELECT ${TRANSPORT_MANIFEST_SELECT_WITH_PENALTIES}
         FROM transport_manifests tm
         ${TRANSPORT_MANIFEST_VEHICLE_AND_TAX_JOIN}
         ${TRANSPORT_MANIFEST_PENALTY_JOIN}
        WHERE tm.id = $1`,
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    if (
      transportCompanyId &&
      !(await manifestUsesTransportCompany(String(req.params.id), transportCompanyId))
    ) {
      return res.status(404).json({ error: "Not found" });
    }
    if (ownCompanyId && Number(rows[0].company_id) !== ownCompanyId) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json(attachManifestVerifyRef(rows[0]));
  } catch (e: any) {
    return res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

router.get("/transport-manifests/:id/document-bundle", async (req, res) => {
  try {
    await ensureCheckpointInspectionSchema();
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
    const manifest = await fetchManifestWithCompany(req.params.id);
    if (!manifest) return res.status(404).json({ error: "Not found" });
    if (
      transportCompanyId &&
      !(await manifestUsesTransportCompany(String(req.params.id), transportCompanyId))
    ) {
      return res.status(404).json({ error: "Not found" });
    }
    if (ownCompanyId && Number(manifest.company_id) !== ownCompanyId) {
      return res.status(404).json({ error: "Not found" });
    }
    const data = await buildDocumentBundle(manifest);
    return res.json({ status: "ok", data });
  } catch (e: any) {
    return res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

router.post("/transport-manifests/batch", requireAuth, async (req, res) => {
  try {
    await ensureTransportQueueSchema();

    const body = req.body ?? {};
    const permitId = safeString(
      body.permitId ?? body.permit_id ?? body.ePermitRef ?? body.e_permit_ref,
    );
    const shipmentRoundWeight = parsePositiveNumber(
      body.shipmentRoundWeight ?? body.shipment_round_weight,
    );

    if (!permitId) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "permitId is required",
      });
    }
    if (!shipmentRoundWeight) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "shipmentRoundWeight must be greater than 0",
      });
    }

    const client = await pool.connect();
    let createdRows: any[] = [];
    let manifestGroupId = "";

    try {
      await client.query("BEGIN");

      const permitRes = await client.query(
        `SELECT *
           FROM permit_requests
          WHERE id = $1
          FOR UPDATE`,
        [permitId],
      );
      const permit = permitRes.rows[0];
      if (!permit) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          error: "NOT_FOUND",
          message: "Movement permit not found",
        });
      }

      const transportCompanyId = await resolveTransportCompanyId(req);
      const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
      if (ownCompanyId && Number(permit.company_id) !== ownCompanyId) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          error: "NOT_FOUND",
          message: "Movement permit not found",
        });
      }

      const companyId = Number(permit.company_id);
      if (!Number.isFinite(companyId) || companyId <= 0) {
        await client.query("ROLLBACK");
        return res.status(422).json({
          error: "PERMIT_COMPANY_REQUIRED",
          message: "Movement permit is not linked to a company",
        });
      }

      const trucks = normalizeBatchTrucks(body, permit);
      const vehicleIds = Array.from(
        new Set(trucks.map((truck) => truck.companyVehicleId)),
      );
      const requestedTransportCompanyId = safeNumberOrNull(
        body.transportCompanyId ?? body.transport_company_id,
      );
      const vehicleCompanyIds = [companyId];
      if (transportCompanyId) {
        vehicleCompanyIds.splice(0, vehicleCompanyIds.length, transportCompanyId);
      } else if (requestedTransportCompanyId) {
        await assertVehicleCompanyAllowedForBatch(
          client,
          requestedTransportCompanyId,
          companyId,
        );
        if (!vehicleCompanyIds.includes(requestedTransportCompanyId)) {
          vehicleCompanyIds.push(requestedTransportCompanyId);
        }
      } else {
        await assertVehicleCompanyAllowedForBatch(client, companyId, companyId);
      }
      const { vehicles, docsByVehicle } = await fetchVehicleRowsForBatch(
        client,
        vehicleCompanyIds,
        vehicleIds,
      );
      if (vehicles.length !== vehicleIds.length) {
        await client.query("ROLLBACK");
        return res.status(422).json({
          error: "VEHICLE_COMPANY_MISMATCH",
          message:
            "Selected vehicles must belong to the movement permit company or selected transport company",
        });
      }

      const vehiclesById = new Map<number, any>();
      for (const vehicle of vehicles) {
        vehiclesById.set(Number(vehicle.id), vehicle);
      }

      const allocationVehicles: AllocationVehicle[] = vehicles.map((vehicle) => ({
        id: Number(vehicle.id),
        plateNumber: safeString(vehicle.plate_number),
        maxWeightTon: Number(vehicle.max_weight_ton ?? 0),
        isActive: isCompanyVehicleActive(vehicle),
      }));
      const validation = validateTruckWeights({
        shipmentRoundWeight,
        trucks,
        vehicles: allocationVehicles,
      });
      if (!validation.ok) {
        await client.query("ROLLBACK");
        return res.status(422).json({
          error: validation.error,
          message: validation.error,
          details: validation,
        });
      }

      const usedRes = await client.query(
        `SELECT COALESCE(SUM(declared_weight::numeric), 0) AS used
           FROM transport_manifests
          WHERE (permit_id = $1 OR e_permit_ref = $1)
            AND lower(COALESCE(status, '')) NOT IN ('cancelled', 'rejected', 'flagged')`,
        [permitId],
      );
      const permitQty = Number(permit.qty) || 0;
      const alreadyUsed = Number(usedRes.rows[0]?.used) || 0;
      if (permitQty > 0 && alreadyUsed + shipmentRoundWeight > permitQty + 1e-3) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          error: "OVER_ALLOCATION",
          message: `ນ້ຳໜັກ ${shipmentRoundWeight} ເກີນໂຄຕ້າຄົງເຫຼືອຂອງໃບເຄື່ອນຍ້າຍ ${permitId} (ເຫຼືອ ${Math.max(0, permitQty - alreadyUsed)} / ${permitQty})`,
          permitId,
          permitQty,
          alreadyUsed,
          shipmentRoundWeight,
          remainingWeight: Math.max(0, permitQty - alreadyUsed),
        });
      }

      for (const group of groupRequestedSlots(trucks)) {
        await assertCheckpointCapacity({
          client,
          checkpointId: group.checkpointId,
          serviceDate: group.serviceDate,
          requestedSlots: group.requestedSlots,
        });
      }

      const isGovernment = isGovernmentRole((req.user as any)?.role);
      const approvalStatus = isGovernment
        ? ManifestApprovalStatus.APPROVED
        : ManifestApprovalStatus.PENDING_REVIEW;
      const status = isGovernment
        ? ManifestStatus.APPROVED
        : ManifestStatus.PENDING_REVIEW;
      manifestGroupId = buildManifestGroupId();

      for (const truck of trucks) {
        const vehicle = vehiclesById.get(truck.companyVehicleId);
        const docsSnapshot = docsByVehicle.get(truck.companyVehicleId) ?? [];
        const manifestId = buildManifestId();
        const driver =
          truck.driverName ||
          safeNullableString(vehicle?.driver) ||
          safeNullableString(permit.driver);
        const origin =
          truck.originMine ||
          safeNullableString(permit.origin) ||
          safeNullableString(body.origin);
        const destination =
          truck.destination ||
          safeNullableString(permit.destination) ||
          safeNullableString(body.destination);
        const inserted = await client.query(
          `INSERT INTO transport_manifests
             (id, company, mineral, plate, driver, e_permit_ref, origin, destination,
              checkpoint_id, declared_weight, actual_weight, status, qr_code, notes,
              permit_id, calculation_id, sales_declaration_id, concession_project_id,
              company_id, approval_status, approved_at, approved_by_user_id,
              origin_type, destination_type, stockyard_id, zone_id,
              manifest_group_id, company_vehicle_id, shipment_round_weight,
              vehicle_max_weight_ton, vehicle_documents_snapshot,
              scheduled_departure_at, expected_checkpoint_at,
              checkpoint_booking_date, checkpoint_booking_status,
              checkpoint_booking_updated_at, created_at, updated_at)
           VALUES
             ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$11,$12,$13,
              $14,$15,$16,$17,$18,$19,
              ${isGovernment ? "NOW()" : "NULL"},$20,
              $21,$22,$23,$24,
              $25,$26,$27,$28,$29::jsonb,
              $30,$31,$32,'booked',NOW(),NOW(),NOW())
           RETURNING *`,
          [
            manifestId,
            safeNullableString(permit.company),
            safeNullableString(permit.mineral),
            safeNullableString(vehicle?.plate_number),
            driver,
            permitId,
            origin,
            destination,
            truck.checkpointId,
            String(truck.declaredWeight),
            status,
            `QR-${manifestId}`,
            safeNullableString(body.notes),
            permitId,
            safeNullableString(permit.calculation_id),
            permit.sales_declaration_id ?? null,
            permit.concession_project_id ?? null,
            companyId,
            approvalStatus,
            Number((req.user as any)?.id) || null,
            safeNullableString(body.originType ?? body.origin_type),
            safeNullableString(body.destinationType ?? body.destination_type),
            safeNumberOrNull(body.stockyardId ?? body.stockyard_id),
            safeNumberOrNull(body.zoneId ?? body.zone_id),
            manifestGroupId,
            truck.companyVehicleId,
            String(shipmentRoundWeight),
            String(Number(vehicle?.max_weight_ton ?? 0)),
            JSON.stringify(docsSnapshot),
            truck.scheduledDepartureAt,
            truck.expectedCheckpointAt,
            truck.checkpointBookingDate,
          ],
        );
        const row = inserted.rows[0];
        await recordCheckpointQueueEvent(client, {
          manifestId: row.id,
          checkpointId: truck.checkpointId,
          companyVehicleId: truck.companyVehicleId,
          eventType: "booked",
          toServiceDate: truck.checkpointBookingDate,
          toExpectedCheckpointAt: truck.expectedCheckpointAt,
          createdBy: safeNullableString((req.user as any)?.id),
        });
        createdRows.push(row);
      }

      await client.query("COMMIT");
    } catch (e: any) {
      await client.query("ROLLBACK").catch(() => undefined);
      if (e instanceof CheckpointCapacityError) {
        client.release();
        return sendCheckpointCapacityError(res, e);
      }
      throw e;
    } finally {
      if (!(res.headersSent)) client.release();
    }

    const taxByManifestId = new Map<string, string | null>();
    if (isGovernmentRole((req.user as any)?.role)) {
      for (const row of createdRows) {
        taxByManifestId.set(row.id, await ensureTaxDeclarationForManifest(row));
      }
    }

    return res.status(201).json({
      status: "ok",
      data: {
        manifestGroupId,
        manifests: createdRows.map((row) => ({
          ...attachManifestVerifyRef(row),
          taxDeclarationId: taxByManifestId.get(row.id) ?? null,
        })),
      },
    });
  } catch (e: any) {
    const status = Number(e?.status) || 500;
    return res.status(status).json({
      error: e?.code || "INTERNAL_ERROR",
      message: e?.message || "Internal server error",
    });
  }
});

router.post("/transport-manifests", requireAuth, async (req, res) => {
  await ensureTransportQueueSchema();
  const b = req.body;
  const originType = normalizeManifestPatchValue(
    "origin_type",
    b.originType ?? b.origin_type,
  );
  if (originType.error) return res.status(400).json({ error: originType.error });
  const destinationType = normalizeManifestPatchValue(
    "destination_type",
    b.destinationType ?? b.destination_type,
  );
  if (destinationType.error) {
    return res.status(400).json({ error: destinationType.error });
  }
  const stockyardId = normalizeManifestPatchValue(
    "stockyard_id",
    b.stockyardId ?? b.stockyard_id,
  );
  if (stockyardId.error) return res.status(400).json({ error: stockyardId.error });
  const zoneId = normalizeManifestPatchValue("zone_id", b.zoneId ?? b.zone_id);
  if (zoneId.error) return res.status(400).json({ error: zoneId.error });
  try {
    const permitRef =
      b.permitId ?? b.permit_id ?? b.ePermitRef ?? b.e_permit_ref ?? null;
    const declaredWeight = Number(b.declaredWeight ?? b.declared_weight) || 0;
    let companyId = b.companyId ?? b.company_id ?? null;

    // Resolve company_id from the backing permit (P1#7: admin-created manifests
    // were persisting company_id=NULL → invisible to the owning company) and
    // enforce the permit's remaining-weight cap server-side (P1#8/#20: the
    // client cap was bypassable; over-allocation minted inflated per-truck tax).
    if (permitRef) {
      const pr = await pool.query(
        `SELECT company_id, qty FROM permit_requests WHERE id = $1 LIMIT 1`,
        [String(permitRef)],
      );
      const permit = pr.rows[0];
      if (permit) {
        if (companyId == null) companyId = permit.company_id ?? null;
        const usedRes = await pool.query(
          `SELECT COALESCE(SUM(declared_weight::numeric), 0) AS used
             FROM transport_manifests
            WHERE (permit_id = $1 OR e_permit_ref = $1)
              AND status NOT IN ('cancelled', 'rejected', 'flagged')`,
          [String(permitRef)],
        );
        const permitQty = Number(permit.qty) || 0;
        const alreadyUsed = Number(usedRes.rows[0]?.used) || 0;
        if (permitQty > 0 && alreadyUsed + declaredWeight > permitQty + 1e-3) {
          return res.status(409).json({
            error: "OVER_ALLOCATION",
            message: `ນ້ຳໜັກ ${declaredWeight} ເກີນໂຄຕ້າຄົງເຫຼືອຂອງໃບເຄື່ອນຍ້າຍ ${permitRef} (ເຫຼືອ ${Math.max(0, permitQty - alreadyUsed)} / ${permitQty})`,
          });
        }
      }
    }

    // P0#1: collision-PROOF id. The client mints QTM-2026-<seq> ids from a
    // client-side counter that REUSES values after deletes; the old
    // `ON CONFLICT (id) DO UPDATE` then silently OVERWROTE a different company's
    // manifest (data loss, still 201). Use the client id if free, else append a
    // unique suffix, and DO NOTHING on conflict so an existing row is never
    // clobbered.
    let manifestId =
      String(b.id || "").trim() || `QTM-${randomUUID().slice(0, 8)}`;
    const clash = await pool.query(
      `SELECT 1 FROM transport_manifests WHERE id = $1`,
      [manifestId],
    );
    if (clash.rows.length) manifestId = `${manifestId}-${randomUUID().slice(0, 6)}`;

    const { rows } = await pool.query(`
      INSERT INTO transport_manifests
        (id, company, mineral, plate, driver, e_permit_ref, origin, destination,
         checkpoint_id, declared_weight, actual_weight, status, qr_code, notes,
         permit_id, calculation_id, sales_declaration_id, concession_project_id,
         company_id, approval_status, origin_type, destination_type, stockyard_id,
         zone_id, created_at, updated_at)
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
         $15,$16,$17,$18,$19,$20,$21,$22,$23,$24,NOW(),NOW())
      ON CONFLICT (id) DO NOTHING
      RETURNING *
    `, [
      manifestId,
      b.company,
      b.mineral,
      b.plate,
      b.driver,
      b.ePermitRef ?? b.e_permit_ref,
      b.origin,
      b.destination,
      b.checkpointId ?? b.checkpoint_id,
      b.declaredWeight ?? b.declared_weight,
      b.actualWeight ?? b.actual_weight,
      b.status || ManifestStatus.PENDING_REVIEW,
      b.qrCode ?? b.qr_code,
      b.notes,
      permitRef,
      b.calculationId ?? b.calculation_id ?? null,
      b.salesDeclarationId ?? b.sales_declaration_id ?? null,
      b.concessionProjectId ?? b.concession_project_id ?? null,
      companyId,
      b.approvalStatus ?? b.approval_status ?? ManifestApprovalStatus.PENDING_REVIEW,
      originType.value,
      destinationType.value,
      stockyardId.value,
      zoneId.value,
    ]);
    if (!rows[0]) {
      // Lost the race for a generated id — extremely rare. Caller can retry.
      return res
        .status(409)
        .json({ error: "MANIFEST_ID_CONFLICT", message: "Manifest id already exists — retry." });
    }

    // Full-auto flow (user decision 2026-06-28): when an APPROVER (officer/admin)
    // issues the manifest, treat "ຍืนยัน/create" as create+approve — flip it to
    // approved and auto-create the per-truck tax (final-workflow §6.1) right away,
    // so the tax notice appears without a separate approve click. A non-approver
    // (company/portal) create stays pending_review for an officer to approve.
    let created = rows[0];
    let taxDeclarationId: string | null = null;
    if (isGovernmentRole((req.user as any)?.role)) {
      const approved = await pool.query(
        `UPDATE transport_manifests
            SET approval_status = $1, status = $2, approved_at = NOW(),
                approved_by_user_id = $3, updated_at = NOW()
          WHERE id = $4 RETURNING *`,
        [
          ManifestApprovalStatus.APPROVED,
          ManifestStatus.APPROVED,
          Number((req.user as any)?.id) || null,
          created.id,
        ],
      );
      created = approved.rows[0] ?? created;
      taxDeclarationId = await ensureTaxDeclarationForManifest(created);
    }
    return res.status(201).json({ ...attachManifestVerifyRef(created), taxDeclarationId });
  } catch (e: any) { return res.status(500).json({ error: e.message }); }
});

router.patch("/transport-manifests/:id", requireAuth, async (req, res) => {
  await ensureTransportQueueSchema();
  const patch = buildManifestPatch(req.body);
  if (patch.error) {
    res.status(400).json({ error: patch.error });
    return;
  }
  try {
    // Scope guard: a company user may only patch their OWN manifests (the GET
    // handlers scope by company_id; PATCH/DELETE used to skip it entirely).
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
    const cur = await pool.query(
      `SELECT * FROM transport_manifests WHERE id = $1`,
      [req.params.id],
    );
    const existing = cur.rows[0];
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (
      transportCompanyId &&
      !(await manifestUsesTransportCompany(String(req.params.id), transportCompanyId))
    ) {
      return res.status(404).json({ error: "Not found" });
    }
    if (ownCompanyId && Number(existing.company_id) !== ownCompanyId) {
      return res.status(404).json({ error: "Not found" });
    }

    // P1: the POST remaining-weight cap was bypassable via PATCH. Re-check it
    // whenever declared_weight is being changed, excluding THIS manifest's own
    // current contribution.
    const newWeightRaw = req.body.declaredWeight ?? req.body.declared_weight;
    const permitRef = existing.permit_id || existing.e_permit_ref;
    if (newWeightRaw != null && permitRef) {
      const w = Number(newWeightRaw) || 0;
      const permit = (
        await pool.query(`SELECT qty FROM permit_requests WHERE id = $1`, [
          String(permitRef),
        ])
      ).rows[0];
      const permitQty = Number(permit?.qty) || 0;
      const used = Number(
        (
          await pool.query(
            `SELECT COALESCE(SUM(declared_weight::numeric), 0) AS used
               FROM transport_manifests
              WHERE (permit_id = $1 OR e_permit_ref = $1)
                AND status NOT IN ('cancelled', 'rejected', 'flagged')
                AND id <> $2`,
            [String(permitRef), req.params.id],
          )
        ).rows[0]?.used,
      ) || 0;
      if (permitQty > 0 && used + w > permitQty + 1e-3) {
        return res.status(409).json({
          error: "OVER_ALLOCATION",
          message: `ນ້ຳໜັກ ${w} ເກີນໂຄຕ້າຄົງເຫຼືອຂອງໃບເຄື່ອນຍ້າຍ ${permitRef} (ເຫຼືອ ${Math.max(0, permitQty - used)} / ${permitQty})`,
        });
      }
    }

    const sets = [...patch.sets, `updated_at = NOW()`];
    const vals = [...patch.vals, req.params.id];
    const idx = vals.length;
    const { rows } = await pool.query(
      `UPDATE transport_manifests SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *`,
      vals,
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    return res.json(attachManifestVerifyRef(rows[0]));
  } catch (e: any) {
    return res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

router.patch("/transport-manifests/:id/booking", requireAuth, async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const expectedCheckpointAt = assertValidDateTime(
      req.body?.expectedCheckpointAt ?? req.body?.expected_checkpoint_at,
      "expectedCheckpointAt",
    );
    const scheduledDepartureAtRaw =
      req.body?.scheduledDepartureAt ?? req.body?.scheduled_departure_at;
    const scheduledDepartureAt =
      scheduledDepartureAtRaw == null || scheduledDepartureAtRaw === ""
        ? null
        : assertValidDateTime(scheduledDepartureAtRaw, "scheduledDepartureAt");
    const checkpointBookingDate = toCheckpointBookingDate(expectedCheckpointAt);
    const reason = safeNullableString(req.body?.reason);
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      const cur = await client.query(
        `SELECT *
           FROM transport_manifests
          WHERE id = $1
          FOR UPDATE`,
        [req.params.id],
      );
      const existing = cur.rows[0];
      if (!existing) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Not found" });
      }
      const transportCompanyId = await resolveTransportCompanyId(req);
      const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
      if (
        transportCompanyId &&
        !(await manifestUsesTransportCompany(String(req.params.id), transportCompanyId))
      ) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Not found" });
      }
      if (ownCompanyId && Number(existing.company_id) !== ownCompanyId) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Not found" });
      }

      const checkpointId = safeString(
        req.body?.checkpointId ?? req.body?.checkpoint_id ?? existing.checkpoint_id,
      );
      if (!checkpointId) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "VALIDATION_ERROR",
          message: "checkpointId is required",
        });
      }

      await assertCheckpointCapacity({
        client,
        checkpointId,
        serviceDate: checkpointBookingDate,
        requestedSlots: 1,
        excludeManifestIds: [String(req.params.id)],
      });

      const oldDate = existing.checkpoint_booking_date
        ? String(existing.checkpoint_booking_date).slice(0, 10)
        : null;
      const oldExpected = existing.expected_checkpoint_at
        ? new Date(existing.expected_checkpoint_at).toISOString()
        : null;
      const { rows } = await client.query(
        `UPDATE transport_manifests
            SET checkpoint_id = $1,
                scheduled_departure_at = COALESCE($2, scheduled_departure_at),
                expected_checkpoint_at = $3,
                checkpoint_booking_date = $4::date,
                checkpoint_booking_status = 'booked',
                checkpoint_booking_updated_at = NOW(),
                rescheduled_from_date = CASE
                  WHEN checkpoint_booking_date IS DISTINCT FROM $4::date
                  THEN checkpoint_booking_date
                  ELSE rescheduled_from_date
                END,
                no_show_marked_at = NULL,
                updated_at = NOW()
          WHERE id = $5
          RETURNING *`,
        [
          checkpointId,
          scheduledDepartureAt,
          expectedCheckpointAt,
          checkpointBookingDate,
          req.params.id,
        ],
      );
      const updated = rows[0];
      const checkpointPenalty = await ensureCheckpointTransportPenalty(client, {
        manifest: updated,
        penaltyEventType: "rescheduled",
        fromServiceDate: oldDate,
        toServiceDate: checkpointBookingDate,
        reason,
        createdBy: safeNullableString((req.user as any)?.id),
      });
      await recordCheckpointQueueEvent(client, {
        manifestId: updated.id,
        checkpointId,
        companyVehicleId: updated.company_vehicle_id,
        eventType: "rescheduled",
        fromServiceDate: oldDate,
        toServiceDate: checkpointBookingDate,
        fromExpectedCheckpointAt: oldExpected,
        toExpectedCheckpointAt: expectedCheckpointAt,
        reason,
        createdBy: safeNullableString((req.user as any)?.id),
      });
      await client.query("COMMIT");
      return res.json({ ...attachManifestVerifyRef(updated), checkpointPenalty });
    } catch (e: any) {
      await client.query("ROLLBACK").catch(() => undefined);
      if (e instanceof CheckpointCapacityError) {
        return sendCheckpointCapacityError(res, e);
      }
      throw e;
    } finally {
      client.release();
    }
  } catch (e: any) {
    const status = Number(e?.status) || 500;
    return res.status(status).json({
      error: e?.code || "INTERNAL_ERROR",
      message: e?.message || "Internal server error",
    });
  }
});

router.post("/transport-manifests/:id/no-show", requireApprover(), async (req, res) => {
  try {
    await ensureTransportQueueSchema();
    const reason = safeNullableString(req.body?.reason);
    const { rows } = await pool.query(
      `UPDATE transport_manifests
          SET checkpoint_booking_status = 'no_show',
              no_show_marked_at = NOW(),
              checkpoint_booking_updated_at = NOW(),
              updated_at = NOW()
        WHERE id = $1
        RETURNING *`,
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    const checkpointPenalty = await ensureCheckpointTransportPenalty(pool, {
      manifest: rows[0],
      penaltyEventType: "no_show",
      fromServiceDate: rows[0].checkpoint_booking_date,
      reason,
      createdBy: safeNullableString((req.user as any)?.id),
    });
    await recordCheckpointQueueEvent(pool, {
      manifestId: rows[0].id,
      checkpointId: rows[0].checkpoint_id,
      companyVehicleId: rows[0].company_vehicle_id,
      eventType: "no_show",
      fromServiceDate: rows[0].checkpoint_booking_date,
      fromExpectedCheckpointAt: rows[0].expected_checkpoint_at,
      reason,
      createdBy: safeNullableString((req.user as any)?.id),
    });
    return res.json({ ...attachManifestVerifyRef(rows[0]), checkpointPenalty });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.delete("/transport-manifests/:id", requireAuth, async (req, res) => {
  try {
    // Scope guard: a company user may only delete their OWN manifests.
    const transportCompanyId = await resolveTransportCompanyId(req);
    const ownCompanyId = transportCompanyId ? null : await resolveOwnCompanyId(req);
    if (transportCompanyId) {
      const allowed = await manifestUsesTransportCompany(
        String(req.params.id),
        transportCompanyId,
      );
      if (!allowed) return res.status(404).json({ error: "Not found" });
    }
    if (ownCompanyId) {
      const owner = await pool.query(
        `SELECT company_id FROM transport_manifests WHERE id = $1`,
        [req.params.id],
      );
      if (!owner.rows[0]) return res.status(404).json({ error: "Not found" });
      if (Number(owner.rows[0].company_id) !== ownCompanyId) {
        return res.status(404).json({ error: "Not found" });
      }
    }
    const { rows } = await pool.query(
      `DELETE FROM transport_manifests WHERE id = $1 RETURNING id`,
      [req.params.id],
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    return res.status(204).end();
  } catch (e: any) {
    return res
      .status(e?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ error: e.message, code: e?.code });
  }
});

router.post("/transport-manifests/:id/inspections", async (req, res) => {
  if (!isCheckpointInspectionRole((req.user as any)?.role)) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Only checkpoint/government officers can submit inspections",
    });
  }

  try {
    await ensureCheckpointInspectionSchema();
    const manifest = await fetchManifestWithCompany(req.params.id);
    if (!manifest) return res.status(404).json({ error: "Not found" });

    const b = req.body ?? {};
    const checkpointCode = safeNullableString(
      b.checkpointCode ?? b.checkpoint_code ?? manifest.checkpoint_id,
    );

    // Flow 06 migration (Task 10.1, ADDITIVE + flag-gated): when
    // checkpoint_inspection_v2_write is enabled for the caller, the officer must
    // ALSO hold an active assignment for the submitted checkpoint — closing the
    // "submit for a checkpoint you're not assigned to" gap. When the flag is OFF
    // (default), the legacy role-label gate above stands unchanged.
    if (
      await isFlagEnabled(WORKFLOW_FLAGS.CHECKPOINT_INSPECTION_V2_WRITE, {
        companyId: (req.user as any)?.companyId,
      })
    ) {
      try {
        await requireActiveAssignment(pool as any, Number((req.user as any)?.id), String(checkpointCode ?? ""));
      } catch (e: any) {
        return res
          .status(typeof e?.status === "number" ? e.status : 403)
          .json({ error: e?.code ?? "CHECKPOINT_ASSIGNMENT_REQUIRED", message: e?.message });
      }
    }

    const template =
      (b.checklistTemplateId
        ? await fetchTemplateById(String(b.checklistTemplateId))
        : null) || (await fetchActiveTemplate(checkpointCode));
    const incomingItems = new Map(
      Array.isArray(b.items)
        ? b.items.map((item: any) => [String(item?.key ?? ""), item])
        : [],
    );
    const normalizedItems = activeChecklistItems(template.items).map((item, index) => {
      const incoming = incomingItems.get(item.key) as any;
      const result = normalizeChecklistItemResult(incoming?.result);
      return {
        key: item.key,
        labelLao: item.labelLao,
        labelEn: item.labelEn || "",
        inputType: item.inputType,
        result,
        value: incoming?.value ?? null,
        notes: safeNullableString(incoming?.notes),
        blocksClearanceOnFail: item.blocksClearanceOnFail,
        displayOrder: index,
      };
    });
    const blockingFailure = normalizedItems.some(
      (item) => item.blocksClearanceOnFail && item.result === "fail",
    );
    const requestedResult = normalizeInspectionResult(b.result);
    const result = blockingFailure
      ? "fail"
      : requestedResult === "pass"
        ? "pass"
        : requestedResult;
    const notes = safeNullableString(b.notes);
    const evidence = safeJsonArray(b.evidence);
    if (result === "fail" && !notes && evidence.length === 0) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "Fail inspection requires notes or evidence",
      });
    }

    const actualWeight = safeNumberOrNull(b.actualWeight ?? b.actual_weight);
    const plateSeen = safeNullableString(b.plateSeen ?? b.plate_seen);
    const bundle = await buildDocumentBundle(manifest);
    const { rows } = await pool.query(
      `INSERT INTO checkpoint_inspections
         (manifest_id, checklist_template_id, checklist_template_version,
          checkpoint_code, checkpoint_name, officer_user_id, officer_name,
          plate_expected, plate_seen, declared_weight, actual_weight, result,
          notes, evidence, manifest_snapshot, document_snapshot)
       VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16::jsonb)
       RETURNING *`,
      [
        manifest.id,
        template.id,
        template.version,
        checkpointCode,
        safeNullableString(b.checkpointName ?? b.checkpoint_name),
        Number((req.user as any)?.id) || null,
        safeNullableString((req.user as any)?.name ?? b.officerName),
        safeNullableString(manifest.plate),
        plateSeen,
        safeNumberOrNull(manifest.declared_weight),
        actualWeight,
        result,
        notes,
        JSON.stringify(evidence),
        JSON.stringify(buildPublicManifestDocument(manifest)),
        JSON.stringify(bundle.documents),
      ],
    );
    const inspection = rows[0];
    for (const item of normalizedItems) {
      await pool.query(
        `INSERT INTO checkpoint_inspection_items
           (inspection_id, item_key, label_lao, label_en, input_type, result,
            value, notes, blocks_clearance_on_fail, display_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)`,
        [
          inspection.id,
          item.key,
          item.labelLao,
          item.labelEn,
          item.inputType,
          item.result,
          JSON.stringify(item.value),
          item.notes,
          item.blocksClearanceOnFail,
          item.displayOrder,
        ],
      );
    }
    if (actualWeight != null) {
      await pool.query(
        `UPDATE transport_manifests SET actual_weight = $1, updated_at = NOW() WHERE id = $2`,
        [actualWeight, manifest.id],
      );
    }
    const scanLog = (
      await pool.query(
        `INSERT INTO checkpoint_scan_logs
           (manifest_id, officer_name, checkpoint_name, scan_type, plate, result, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING *`,
        [
          manifest.id,
          inspection.officer_name,
          inspection.checkpoint_name,
          "inspection",
          plateSeen || manifest.plate,
          result,
          notes,
        ],
      )
    ).rows[0];
    return res.status(201).json({
      status: "ok",
      data: {
        inspection: { ...inspection, items: normalizedItems },
        manifest,
        scanLog,
      },
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// ── Manifest lifecycle (ADR 0005 / Phase 9) ─────────────────────────────────
// review (approve/reject) → mark-arrived → close. Stockyard posting fires on
// arrived/closed (D3), never on approve. The posting is idempotent and only
// moves stock when a stockyard origin/destination + resolvable zone are set on
// the manifest; otherwise it's a no-op (mine→export direct) or holds the
// manifest at pending_stockyard_assignment.

router.post("/transport-manifests/:id/review", requireApprover(), async (req, res) => {
  const decision = String(req.body?.decision || "").toLowerCase();
  if (decision !== "approve" && decision !== "reject") {
    return res
      .status(400)
      .json({ error: "decision must be 'approve' or 'reject'" });
  }
  try {
    const cur = await pool.query(
      `SELECT * FROM transport_manifests WHERE id = $1`,
      [req.params.id],
    );
    const existing = cur.rows[0];
    if (!existing) return res.status(404).json({ error: "Not found" });

    // P3#22: state guard — never re-review a manifest in a terminal/in-flight
    // state (re-approving a cancelled one resets it + re-mints tax).
    const TERMINAL = ["cancelled", "rejected", "arrived", "closed", "exported"];
    if (TERMINAL.includes(String(existing.status ?? "").toLowerCase())) {
      return res.status(409).json({
        error: "MANIFEST_TERMINAL",
        message: `ໃບກຳກັບນີ້ຢູ່ໃນສະຖານະ '${existing.status}' ແລ້ວ — review ຊ້ຳບໍ່ໄດ້`,
      });
    }

    if (decision === "reject") {
      // P0#2 / P1#3: a per-truck tax was auto-created when this manifest was
      // approved. On reject, that tax must not survive as an orphan payable row
      // (it would post a ledger qty_out for cancelled transport). If it is
      // already PAID + ledgered, block the reject (reversing money/stock needs
      // an explicit flow); otherwise delete the unpaid tax.
      const tax = await pool.query(
        `SELECT id, payment_status FROM tax_declarations WHERE manifest_id = $1`,
        [req.params.id],
      );
      if (tax.rows.some((t: any) => String(t.payment_status) === "paid")) {
        return res.status(409).json({
          error: "TAX_ALREADY_PAID",
          message:
            "ປະຕິເສດໃບກຳກັບບໍ່ໄດ້ — ໃບແຈ້ງພາສີຂອງມັນຊຳລະແລ້ວ (ຕ້ອງເຮັດ reversal ກ່ອນ)",
        });
      }
      await pool.query(
        `DELETE FROM tax_declarations WHERE manifest_id = $1 AND payment_status <> 'paid'`,
        [req.params.id],
      );
    }

    const approvalStatus =
      decision === "approve"
        ? ManifestApprovalStatus.APPROVED
        : ManifestApprovalStatus.REJECTED;
    const status =
      decision === "approve"
        ? ManifestStatus.APPROVED
        : ManifestStatus.CANCELLED;
    const { rows } = await pool.query(
      `UPDATE transport_manifests
          SET approval_status = $1, status = $2, approved_at = NOW(),
              approved_by_user_id = $3, updated_at = NOW()
        WHERE id = $4 RETURNING *`,
      [approvalStatus, status, Number((req.user as any)?.id) || null, req.params.id],
    );
    // Per-truck tax (final-workflow §6): approving this ໃບກຳກັບຂົນສົ່ງ (one
    // truck) auto-creates its PENDING tax declaration. Idempotent + best-effort.
    let taxDeclarationId: string | null = null;
    if (decision === "approve") {
      taxDeclarationId = await ensureTaxDeclarationForManifest(rows[0]);
    }
    return res.json({ ...rows[0], taxDeclarationId });
  } catch (e: any) { return res.status(500).json({ error: e.message }); }
});

router.post("/transport-manifests/:id/mark-arrived", requireApprover(), async (req, res) => {
  await ensureTransportQueueSchema();
  const patch = buildManifestPatch(req.body ?? {}, TRANSPORT_MANIFEST_ROUTING_KEYS);
  if (patch.error) {
    return res.status(400).json({ error: patch.error });
  }
  try {
    // P3#22 (extended): the terminal guard was on /review only. A cancelled or
    // rejected manifest must NOT be revived to 'arrived' (that would also re-arm
    // the stockyard posting for cancelled transport).
    const guard = await assertManifestNotDead(String(req.params.id));
    if (guard) return res.status(guard.code).json(guard.body);
    const current = await pool.query(
      `SELECT checkpoint_booking_date
         FROM transport_manifests
        WHERE id = $1`,
      [req.params.id],
    );
    const oldBookingDate = current.rows[0]?.checkpoint_booking_date
      ? String(current.rows[0].checkpoint_booking_date).slice(0, 10)
      : null;
    const actualCheckpointAt = assertValidDateTime(
      req.body?.actualCheckpointAt ??
        req.body?.actual_checkpoint_at ??
        new Date().toISOString(),
      "actualCheckpointAt",
    );
    const actualServiceDate = toCheckpointBookingDate(actualCheckpointAt);
    const sets = [
      ...patch.sets,
      `status = $${patch.vals.length + 1}`,
      `checkpoint_booking_status = 'arrived'`,
      `checkpoint_booking_date = $${patch.vals.length + 2}::date`,
      `rescheduled_from_date = CASE
        WHEN checkpoint_booking_date IS DISTINCT FROM $${patch.vals.length + 2}::date
        THEN checkpoint_booking_date
        ELSE rescheduled_from_date
      END`,
      `checkpoint_booking_updated_at = NOW()`,
      `arrived_at = $${patch.vals.length + 3}::timestamptz`,
      `updated_at = NOW()`,
    ];
    const vals = [
      ...patch.vals,
      ManifestStatus.ARRIVED,
      actualServiceDate,
      actualCheckpointAt,
      req.params.id,
    ];
    const { rows } = await pool.query(
      `UPDATE transport_manifests SET ${sets.join(", ")}
        WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    const checkpointPenalty = await ensureCheckpointTransportPenalty(pool, {
      manifest: rows[0],
      penaltyEventType: "late_arrival",
      fromServiceDate: oldBookingDate,
      toServiceDate: actualServiceDate,
      reason: safeNullableString(req.body?.reason) ?? "Arrived on a different checkpoint date",
      createdBy: safeNullableString((req.user as any)?.id),
    });
    await recordCheckpointQueueEvent(pool, {
      manifestId: rows[0].id,
      checkpointId: rows[0].checkpoint_id,
      companyVehicleId: rows[0].company_vehicle_id,
      eventType: "arrived",
      toServiceDate: rows[0].checkpoint_booking_date,
      toExpectedCheckpointAt: rows[0].expected_checkpoint_at,
      createdBy: safeNullableString((req.user as any)?.id),
    });
    const stockyard = await ensureStockyardTransactionForManifest(String(req.params.id));
    return res.json({ ...rows[0], stockyard, checkpointPenalty });
  } catch (e: any) { return res.status(500).json({ error: e.message }); }
});

router.post("/transport-manifests/:id/close", requireApprover(), async (req, res) => {
  await ensureTransportQueueSchema();
  const patch = buildManifestPatch(req.body ?? {}, TRANSPORT_MANIFEST_ROUTING_KEYS);
  if (patch.error) {
    return res.status(400).json({ error: patch.error });
  }
  try {
    // P3#22 (extended): don't revive a cancelled/rejected manifest via close.
    const guard = await assertManifestNotDead(String(req.params.id));
    if (guard) return res.status(guard.code).json(guard.body);
    const sets = [
      ...patch.sets,
      `status = $${patch.vals.length + 1}`,
      `checkpoint_booking_status = 'closed'`,
      `checkpoint_booking_updated_at = NOW()`,
      `closed_at = NOW()`,
      `updated_at = NOW()`,
    ];
    const vals = [...patch.vals, ManifestStatus.CLOSED, req.params.id];
    const { rows } = await pool.query(
      `UPDATE transport_manifests SET ${sets.join(", ")}
        WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    await recordCheckpointQueueEvent(pool, {
      manifestId: rows[0].id,
      checkpointId: rows[0].checkpoint_id,
      companyVehicleId: rows[0].company_vehicle_id,
      eventType: "closed",
      toServiceDate: rows[0].checkpoint_booking_date,
      toExpectedCheckpointAt: rows[0].expected_checkpoint_at,
      createdBy: safeNullableString((req.user as any)?.id),
    });
    const stockyard = await ensureStockyardTransactionForManifest(String(req.params.id));
    return res.json({ ...rows[0], stockyard });
  } catch (e: any) { return res.status(500).json({ error: e.message }); }
});

// ─── CHECKPOINT SCAN LOGS ────────────────────────────────────────────────────

router.get("/checkpoint-inspection/templates/active", async (req, res) => {
  try {
    await ensureCheckpointInspectionSchema();
    const template = await fetchActiveTemplate(
      String(req.query.checkpointCode ?? req.query.checkpoint_code ?? ""),
    );
    // Officers only ever see live items — soft-disabled ones are withheld
    // from the mobile checklist.
    return res.json({
      status: "ok",
      data: { ...template, items: activeChecklistItems(template.items) },
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/checkpoint-inspection/templates", checkpointTemplateConfigurePerm, async (_req, res) => {
  try {
    await ensureCheckpointInspectionSchema();
    const { rows } = await pool.query(
      `SELECT *
         FROM checkpoint_checklist_templates
        WHERE deleted_at IS NULL
        ORDER BY is_default DESC, is_active DESC, updated_at DESC`,
    );
    return res.json({
      status: "ok",
      data: rows.map((row) => normalizeChecklistTemplateRow(row)),
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.post("/checkpoint-inspection/templates", checkpointTemplateConfigurePerm, async (req, res) => {
  try {
    await ensureCheckpointInspectionSchema();
    const b = req.body ?? {};
    const id =
      safeNullableString(b.id) ||
      `transport_manifest_checkpoint_${Date.now().toString(36)}`;
    const items = templateItemsFromBody(b.items);
    const { rows } = await pool.query(
      `INSERT INTO checkpoint_checklist_templates
         (id, name_lao, name_en, version, checkpoint_code, is_active,
          is_default, items, created_by_user_id, updated_by_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$9)
       RETURNING *`,
      [
        id,
        safeString(b.nameLao ?? b.name_lao) || DEFAULT_CHECKPOINT_TEMPLATE.nameLao,
        safeString(b.nameEn ?? b.name_en) || "",
        Number(b.version ?? 1) || 1,
        safeNullableString(b.checkpointCode ?? b.checkpoint_code),
        b.isActive ?? b.is_active ?? true,
        Boolean(b.isDefault ?? b.is_default),
        JSON.stringify(items),
        Number((req.user as any)?.id) || null,
      ],
    );
    return res
      .status(201)
      .json({ status: "ok", data: normalizeChecklistTemplateRow(rows[0]) });
  } catch (e: any) {
    const conflict = String(e?.code) === "23505";
    return res.status(conflict ? 409 : 500).json({
      error: conflict ? "CONFLICT" : "INTERNAL_ERROR",
      message: e.message,
    });
  }
});

router.patch("/checkpoint-inspection/templates/:id", checkpointTemplateConfigurePerm, async (req, res) => {
  try {
    await ensureCheckpointInspectionSchema();
    const current = await fetchTemplateById(String(req.params.id));
    if (!current) return res.status(404).json({ error: "NOT_FOUND" });
    const b = req.body ?? {};
    const items =
      b.items !== undefined ? templateItemsFromBody(b.items) : current.items;
    const nextVersion = b.items !== undefined ? current.version + 1 : current.version;
    const { rows } = await pool.query(
      `UPDATE checkpoint_checklist_templates
          SET name_lao = $1,
              name_en = $2,
              version = $3,
              checkpoint_code = $4,
              is_active = $5,
              is_default = $6,
              items = $7::jsonb,
              updated_by_user_id = $8,
              updated_at = NOW()
        WHERE id = $9
        RETURNING *`,
      [
        safeString(b.nameLao ?? b.name_lao) || current.nameLao,
        safeString(b.nameEn ?? b.name_en) || current.nameEn,
        nextVersion,
        b.checkpointCode !== undefined || b.checkpoint_code !== undefined
          ? safeNullableString(b.checkpointCode ?? b.checkpoint_code)
          : current.checkpointCode,
        b.isActive ?? b.is_active ?? current.isActive,
        b.isDefault ?? b.is_default ?? current.isDefault,
        JSON.stringify(items),
        Number((req.user as any)?.id) || null,
        req.params.id,
      ],
    );
    return res.json({ status: "ok", data: normalizeChecklistTemplateRow(rows[0]) });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// Cross-manifest inspection history / report. Powers the admin checkpoint
// inspection history view and any filtered report. Government/checkpoint
// roles only — company users must not browse other companies' inspections.
router.get("/checkpoint-inspection/inspections", async (req, res) => {
  if (!isCheckpointInspectionRole((req.user as any)?.role)) {
    return res.status(403).json({
      error: "FORBIDDEN",
      message: "Only checkpoint/government officers can view inspections",
    });
  }
  try {
    await ensureCheckpointInspectionSchema();
    const conditions: string[] = [];
    const values: any[] = [];
    const add = (clause: (i: number) => string, val: any) => {
      values.push(val);
      conditions.push(clause(values.length));
    };

    const checkpointCode = safeNullableString(
      req.query.checkpointCode ?? req.query.checkpoint_code,
    );
    if (checkpointCode) add((i) => `checkpoint_code = $${i}`, checkpointCode);

    const result = safeNullableString(req.query.result);
    if (result && ["pass", "fail", "hold"].includes(result.toLowerCase())) {
      add((i) => `result = $${i}`, result.toLowerCase());
    }

    const manifestId = safeNullableString(
      req.query.manifestId ?? req.query.manifest_id,
    );
    if (manifestId) add((i) => `manifest_id = $${i}`, manifestId);

    const officer = safeNullableString(req.query.officer ?? req.query.officerName);
    if (officer) {
      if (/^\d+$/.test(officer)) add((i) => `officer_user_id = $${i}`, Number(officer));
      else add((i) => `officer_name ILIKE $${i}`, `%${officer}%`);
    }

    const startDate = safeNullableString(req.query.startDate ?? req.query.start_date);
    if (startDate) add((i) => `inspected_at >= $${i}`, startDate);

    const endDate = safeNullableString(req.query.endDate ?? req.query.end_date);
    if (endDate) add((i) => `inspected_at < ($${i}::date + INTERVAL '1 day')`, endDate);

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const total =
      (
        await pool.query(
          `SELECT COUNT(*)::int AS total FROM checkpoint_inspections ${where}`,
          values,
        )
      ).rows[0]?.total ?? 0;

    const inspectionRows = (
      await pool.query(
        `SELECT * FROM checkpoint_inspections
           ${where}
           ORDER BY inspected_at DESC
           LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, limit, offset],
      )
    ).rows;

    const inspectionIds = inspectionRows.map((row) => row.id).filter(Boolean);
    const items =
      inspectionIds.length > 0
        ? (
            await pool.query(
              `SELECT *
                 FROM checkpoint_inspection_items
                WHERE inspection_id = ANY($1::uuid[])
                ORDER BY display_order ASC, created_at ASC`,
              [inspectionIds],
            )
          ).rows
        : [];
    const itemsByInspection = new Map<string, any[]>();
    for (const item of items) {
      const key = String(item.inspection_id);
      const list = itemsByInspection.get(key) ?? [];
      list.push(item);
      itemsByInspection.set(key, list);
    }
    const inspections = inspectionRows.map((row) => ({
      ...row,
      items: itemsByInspection.get(String(row.id)) ?? [],
    }));

    return res.json({
      status: "ok",
      data: { inspections, total, limit, offset },
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

router.get("/checkpoint-scans", async (req, res) => {
  try {
    const manifestId = req.query.manifestId as string | undefined;
    const q = manifestId
      ? { text: `SELECT * FROM checkpoint_scan_logs WHERE manifest_id = $1 ORDER BY scanned_at DESC NULLS LAST, id DESC`, values: [manifestId] }
      : { text: `SELECT * FROM checkpoint_scan_logs ORDER BY scanned_at DESC NULLS LAST, id DESC LIMIT 200` };
    const { rows } = await pool.query(q.text, q.values);
    res.json(rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/checkpoint-scans", async (req, res) => {
  const b = req.body;
  try {
    const { rows } = await pool.query(`
      INSERT INTO checkpoint_scan_logs (manifest_id, officer_name, checkpoint_name, scan_type, plate, result, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING *
    `, [b.manifestId, b.officerName, b.checkpointName, b.scanType, b.plate, b.result, b.notes]);
    res.status(201).json(rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

// ─── MARKET PRICES ───────────────────────────────────────────────────────────

router.get("/market-prices", async (_req, res) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM market_prices ORDER BY fetched_at DESC`);
    res.json(rows);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.post("/market-prices", async (req, res) => {
  const b = req.body;
  try {
    const { rows } = await pool.query(`
      INSERT INTO market_prices (mineral_code, mineral_name, price_usd, unit, source)
      VALUES ($1,$2,$3,$4,$5)
      RETURNING *
    `, [b.mineralCode, b.mineralName, b.priceUsd, b.unit || "ton", b.source]);
    res.status(201).json(rows[0]);
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

router.put("/market-prices/bulk", async (req, res) => {
  const prices = req.body as Array<{ mineralCode: string; mineralName: string; priceUsd: number; unit?: string; source?: string }>;
  try {
    for (const p of prices) {
      await pool.query(`
        INSERT INTO market_prices (mineral_code, mineral_name, price_usd, unit, source)
        VALUES ($1,$2,$3,$4,$5)
      `, [p.mineralCode, p.mineralName, p.priceUsd, p.unit || "ton", p.source || "manual"]);
    }
    res.json({ saved: prices.length });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

export default router;
