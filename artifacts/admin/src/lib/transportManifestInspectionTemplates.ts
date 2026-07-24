export type ChecklistInputType = "pass_fail" | "number" | "text" | "photo";

export type ManifestInspectionChecklistItem = {
  key: string;
  labelLao: string;
  labelEn: string;
  inputType: ChecklistInputType;
  required: boolean;
  blocksClearanceOnFail: boolean;
  /** Soft-disable: false hides the item from the mobile checklist but keeps
   *  it on the template for audit/version history. Absent/true = live. */
  enabled: boolean;
  metadata?: Record<string, unknown>;
  conditional?: Record<string, unknown>;
};

export type ManifestInspectionTemplate = {
  id: string;
  nameLao: string;
  nameEn: string;
  version: number;
  checkpointCode: string | null;
  isActive: boolean;
  isDefault: boolean;
  items: ManifestInspectionChecklistItem[];
  createdAt?: string;
  updatedAt?: string;
};

export type SaveManifestInspectionTemplateInput = {
  id?: string;
  nameLao: string;
  nameEn?: string;
  checkpointCode?: string | null;
  isActive: boolean;
  isDefault: boolean;
  /** Only sent when explicitly creating a new version (save-as-new-version). */
  version?: number;
  items: ManifestInspectionChecklistItem[];
};

export const MANIFEST_INSPECTION_TEMPLATE_QUERY_KEY = [
  "/api/checkpoint-inspection/templates",
] as const;

async function parseApiResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      json?.message || json?.error || `Request failed (${res.status})`,
    );
  }
  return (json?.data ?? json) as T;
}

export async function fetchManifestInspectionTemplates(): Promise<
  ManifestInspectionTemplate[]
> {
  const res = await fetch("/api/checkpoint-inspection/templates", {
    credentials: "include",
  });
  const data = await parseApiResponse<unknown>(res);
  return Array.isArray(data) ? (data as ManifestInspectionTemplate[]) : [];
}

export async function createManifestInspectionTemplate(
  input: SaveManifestInspectionTemplateInput,
): Promise<ManifestInspectionTemplate> {
  const res = await fetch("/api/checkpoint-inspection/templates", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseApiResponse<ManifestInspectionTemplate>(res);
}

export async function updateManifestInspectionTemplate(
  id: string,
  input: SaveManifestInspectionTemplateInput,
): Promise<ManifestInspectionTemplate> {
  const res = await fetch(
    `/api/checkpoint-inspection/templates/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  return parseApiResponse<ManifestInspectionTemplate>(res);
}

export function normalizeTemplateItem(
  item: Partial<ManifestInspectionChecklistItem>,
  index: number,
): ManifestInspectionChecklistItem {
  const key = String(item.key || `item_${index + 1}`)
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_:-]/g, "")
    .toLowerCase();
  const inputType = item.inputType || "pass_fail";

  return {
    key: key || `item_${index + 1}`,
    labelLao: String(item.labelLao || key || `ລາຍການ ${index + 1}`).trim(),
    labelEn: String(item.labelEn || key || `Item ${index + 1}`).trim(),
    inputType: ["pass_fail", "number", "text", "photo"].includes(inputType)
      ? inputType
      : "pass_fail",
    required: Boolean(item.required),
    blocksClearanceOnFail: Boolean(item.blocksClearanceOnFail),
    // Absent → enabled. Only an explicit false disables the item.
    enabled: item.enabled !== false,
    metadata: item.metadata,
    conditional: item.conditional,
  };
}
