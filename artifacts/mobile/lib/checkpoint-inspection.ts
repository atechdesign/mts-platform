import { apiRequest } from "@/lib/query-client";
import {
  parseManifestQrPayload,
  type ParsedManifestQrPayload,
} from "@/components/checkpoint/parseManifestQrPayload";

export type InspectionResult = "pass" | "fail" | "hold";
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
  result: InspectionResult;
  actualWeight?: number | null;
  plateSeen?: string | null;
  notes?: string | null;
  evidence?: unknown[];
  items: InspectionChecklistAnswer[];
};

async function readJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  return (json?.data ?? json) as T;
}

function route(path: string): string {
  return path.startsWith("/api") ? path : `/api${path}`;
}

export async function fetchManifestDocumentBundle(
  manifestId: string,
): Promise<ManifestDocumentBundle> {
  const res = await apiRequest(
    "GET",
    route(`/transport-manifests/${encodeURIComponent(manifestId)}/document-bundle`),
  );
  return readJson<ManifestDocumentBundle>(res);
}

export async function fetchActiveCheckpointTemplate(
  checkpointCode?: string | null,
): Promise<CheckpointChecklistTemplate> {
  const suffix = checkpointCode
    ? `?checkpointCode=${encodeURIComponent(checkpointCode)}`
    : "";
  const res = await apiRequest(
    "GET",
    route(`/checkpoint-inspection/templates/active${suffix}`),
  );
  return readJson<CheckpointChecklistTemplate>(res);
}

export async function resolveManifestQr(
  input: string,
): Promise<{
  parsed: ParsedManifestQrPayload;
  manifestId: string;
  bundle: ManifestDocumentBundle;
  template: CheckpointChecklistTemplate;
}> {
  const parsed = parseManifestQrPayload(input);
  if (parsed.kind === "invalid") {
    throw new Error("Invalid QR payload");
  }

  let manifestId =
    parsed.kind === "manifest_id" ? parsed.manifestId : "";

  if (parsed.kind === "verify_token") {
    const verifyRes = await apiRequest(
      "GET",
      route(`/public/verify/${encodeURIComponent(parsed.token)}`),
    );
    const verified = await readJson<any>(verifyRes);
    if (verified?.docType !== "manifest" && verified?.kind !== "transport_manifest") {
      throw new Error("QR is not a transport manifest");
    }
    manifestId = String(
      verified?.document?.id ?? verified?.code ?? "",
    ).trim();
  }

  if (!manifestId) throw new Error("Manifest id not found in QR");

  const bundle = await fetchManifestDocumentBundle(manifestId);
  const template = await fetchActiveCheckpointTemplate(
    bundle.manifest?.checkpoint_id ?? bundle.manifest?.checkpointId,
  );

  return { parsed, manifestId, bundle, template };
}

export async function submitManifestInspection(
  input: SubmitManifestInspectionInput,
): Promise<Record<string, any>> {
  const res = await apiRequest(
    "POST",
    route(`/transport-manifests/${encodeURIComponent(input.manifestId)}/inspections`),
    {
      checkpointCode: input.checkpointCode,
      checklistTemplateId: input.checklistTemplateId,
      result: input.result,
      actualWeight: input.actualWeight,
      plateSeen: input.plateSeen,
      notes: input.notes,
      evidence: input.evidence ?? [],
      items: input.items,
    },
  );
  return readJson<Record<string, any>>(res);
}
