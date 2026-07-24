// Client for the cross-manifest checkpoint inspection history/report endpoint
// (GET /api/checkpoint-inspection/inspections). Powers the inspection history
// view on /checkpoint-officer. Government/checkpoint roles only — the API
// returns 403 for company users.

export type CheckpointInspectionResult = "pass" | "fail" | "hold";

export type CheckpointInspectionItem = {
  id: string;
  inspection_id: string;
  item_key: string;
  label_lao: string;
  label_en: string | null;
  input_type: string;
  result: "pass" | "fail" | "na";
  value: unknown;
  notes: string | null;
  blocks_clearance_on_fail: boolean;
  display_order: number;
};

// Evidence is stored as a free-form jsonb array by the mobile app — an entry
// may be a bare URL string or an object with a url/uri field.
export type CheckpointInspectionEvidence =
  | string
  | { url?: string; uri?: string; type?: string; caption?: string; [k: string]: unknown };

export type CheckpointInspection = {
  id: string;
  manifest_id: string;
  checklist_template_id: string | null;
  checklist_template_version: number | null;
  checkpoint_code: string | null;
  checkpoint_name: string | null;
  officer_user_id: number | null;
  officer_name: string | null;
  plate_expected: string | null;
  plate_seen: string | null;
  declared_weight: string | null;
  actual_weight: string | null;
  result: CheckpointInspectionResult;
  notes: string | null;
  evidence: CheckpointInspectionEvidence[];
  inspected_at: string;
  items: CheckpointInspectionItem[];
};

export type CheckpointInspectionFilters = {
  checkpointCode?: string;
  officer?: string;
  result?: CheckpointInspectionResult | "";
  startDate?: string;
  endDate?: string;
  manifestId?: string;
  limit?: number;
  offset?: number;
};

export type CheckpointInspectionListResult = {
  inspections: CheckpointInspection[];
  total: number;
  limit: number;
  offset: number;
};

export const CHECKPOINT_INSPECTIONS_QUERY_KEY = [
  "/api/checkpoint-inspection/inspections",
] as const;

export async function fetchCheckpointInspections(
  filters: CheckpointInspectionFilters = {},
): Promise<CheckpointInspectionListResult> {
  const params = new URLSearchParams();
  if (filters.checkpointCode) params.set("checkpointCode", filters.checkpointCode);
  if (filters.officer) params.set("officer", filters.officer);
  if (filters.result) params.set("result", filters.result);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.manifestId) params.set("manifestId", filters.manifestId);
  if (filters.limit != null) params.set("limit", String(filters.limit));
  if (filters.offset != null) params.set("offset", String(filters.offset));

  const qs = params.toString();
  const res = await fetch(
    `/api/checkpoint-inspection/inspections${qs ? `?${qs}` : ""}`,
    { credentials: "include" },
  );
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.message || json?.error || `Request failed (${res.status})`,
    );
  }
  const data = json?.data ?? json ?? {};
  return {
    inspections: Array.isArray(data.inspections) ? data.inspections : [],
    total: Number(data.total) || 0,
    limit: Number(data.limit) || 0,
    offset: Number(data.offset) || 0,
  };
}

// Best-effort URL extraction from a free-form evidence entry.
export function evidenceUrl(e: CheckpointInspectionEvidence): string | null {
  if (typeof e === "string") return e || null;
  if (e && typeof e === "object") return e.url || e.uri || null;
  return null;
}

// ── Web inspection form (parity with mts-app-v3 checkpoint-duties) ──────────
// The mobile app was the only place an officer could actually PERFORM the
// checklist inspection; these clients let /checkpoint-officer submit the same
// POST /api/transport-manifests/:id/inspections payload from the browser.

export type ChecklistItemResult = "pass" | "fail" | "na";
export type ChecklistInputType = "pass_fail" | "number" | "text" | "photo";

export type CheckpointChecklistItem = {
  key: string;
  labelLao: string;
  labelEn?: string;
  inputType: ChecklistInputType;
  required: boolean;
  blocksClearanceOnFail: boolean;
  metadata?: Record<string, unknown>;
  conditional?: Record<string, unknown>;
};

export type CheckpointChecklistTemplate = {
  id: string;
  nameLao: string;
  nameEn?: string;
  version: number;
  checkpointCode: string | null;
  isActive: boolean;
  isDefault: boolean;
  items: CheckpointChecklistItem[];
};

export type ManifestDocumentBundle = {
  manifest: Record<string, any>;
  permit: Record<string, any> | null;
  calculation: Record<string, any> | null;
  taxDeclaration: Record<string, any> | null;
  documents: Array<{
    type: string;
    labelLao: string;
    url: string | null;
    code: string | null;
    required: boolean;
    present: boolean;
  }>;
  inspectionHistory: Array<Record<string, any>>;
};

export type InspectionChecklistAnswer = {
  key: string;
  result: ChecklistItemResult;
  value?: unknown;
  notes?: string | null;
};

export type SubmitManifestInspectionInput = {
  manifestId: string;
  checkpointCode?: string | null;
  checklistTemplateId: string;
  result: CheckpointInspectionResult;
  actualWeight?: number | null;
  plateSeen?: string | null;
  notes?: string | null;
  evidence?: unknown[];
  items: InspectionChecklistAnswer[];
  // API falls back to this when the JWT payload has no `name` (it usually
  // doesn't) — without it officer_name lands as null in the history.
  officerName?: string | null;
};

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, { credentials: "include", ...init });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.message || json?.error || `Request failed (${res.status})`,
    );
  }
  return (json?.data ?? json) as T;
}

export async function fetchManifestDocumentBundle(
  manifestId: string,
): Promise<ManifestDocumentBundle> {
  return requestJson<ManifestDocumentBundle>(
    `/api/transport-manifests/${encodeURIComponent(manifestId)}/document-bundle`,
  );
}

export async function fetchActiveCheckpointTemplate(
  checkpointCode?: string | null,
): Promise<CheckpointChecklistTemplate> {
  const suffix = checkpointCode
    ? `?checkpointCode=${encodeURIComponent(checkpointCode)}`
    : "";
  return requestJson<CheckpointChecklistTemplate>(
    `/api/checkpoint-inspection/templates/active${suffix}`,
  );
}

export async function submitManifestInspection(
  input: SubmitManifestInspectionInput,
): Promise<Record<string, any>> {
  return requestJson<Record<string, any>>(
    `/api/transport-manifests/${encodeURIComponent(input.manifestId)}/inspections`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkpointCode: input.checkpointCode,
        checklistTemplateId: input.checklistTemplateId,
        result: input.result,
        actualWeight: input.actualWeight,
        plateSeen: input.plateSeen,
        notes: input.notes,
        evidence: input.evidence ?? [],
        items: input.items,
        officerName: input.officerName ?? undefined,
      }),
    },
  );
}

// Pure submit gate — same rules as the mobile app's inspectionSubmitGate.ts:
// every required item must be answered (not left on N/A) and a fail verdict
// needs an overall note. Drives a disabled submit button + inline hint.
export type InspectionSubmitGate = {
  missingRequired: string[];
  needsFailNote: boolean;
  canSubmit: boolean;
};

export function evaluateInspectionSubmitGate(params: {
  template: CheckpointChecklistTemplate | null;
  answers: Record<string, InspectionChecklistAnswer>;
  finalResult: CheckpointInspectionResult;
  notes: string;
  lo: boolean;
}): InspectionSubmitGate {
  const { template, answers, finalResult, notes, lo } = params;

  const missingRequired = !template
    ? []
    : template.items
        .filter((item) => item.required && (answers[item.key]?.result ?? "na") === "na")
        .map(
          (item) =>
            (lo ? item.labelLao : item.labelEn || item.labelLao) || item.key,
        );

  const needsFailNote = finalResult === "fail" && notes.trim().length === 0;

  const canSubmit =
    !!template && missingRequired.length === 0 && !needsFailNote;

  return { missingRequired, needsFailNote, canSubmit };
}
