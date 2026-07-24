export type ApprovalStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "revision_requested"
  | string;

export interface ConcessionOption {
  id: number;
  name: string;
  code: string;
  companyId: number | null;
  province: string;
  approvalStatus: string;
  minerals: string[];
  raw: Record<string, unknown>;
}

type ApiOptions = RequestInit & {
  json?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toDisplayNumber(value: unknown, maximumFractionDigits = 2): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString(undefined, { maximumFractionDigits });
}

export function formatDate(value: unknown): string {
  const raw = String(value ?? "");
  if (!raw) return "—";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10) || "—";
  return parsed.toISOString().slice(0, 10);
}

export function normalizeApprovalStatus(value: unknown): string {
  return String(value ?? "pending_review")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

export function approvalLabel(status: unknown, lang: "lo" | "en"): string {
  const normalized = normalizeApprovalStatus(status);
  const labels: Record<string, { lo: string; en: string }> = {
    draft: { lo: "ຮ່າງ", en: "Draft" },
    pending_review: { lo: "ລໍຖ້າກວດສອບ", en: "Pending review" },
    approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
    rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
    revision_requested: { lo: "ຂໍແກ້ໄຂ", en: "Revision requested" },
  };
  return labels[normalized]?.[lang] ?? String(status ?? "—");
}

export function approvalClass(status: unknown): string {
  const normalized = normalizeApprovalStatus(status);
  if (normalized === "approved") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (normalized === "rejected") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (normalized === "revision_requested") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (normalized === "draft") {
    return "border-slate-200 bg-slate-50 text-slate-600";
  }
  return "border-blue-200 bg-blue-50 text-blue-700";
}

export async function apiJson<T>(url: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  let body = options.body;
  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.json);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body,
    credentials: "include",
  });
  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message =
      payload?.message ||
      payload?.error ||
      `${res.status} ${res.statusText}`.trim();
    throw new Error(message);
  }
  return payload as T;
}

export function unwrapArray<T>(payload: unknown): T[] {
  const json = asRecord(payload);
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(json.data)) return json.data as T[];
  if (Array.isArray(json.items)) return json.items as T[];
  if (Array.isArray(json.rows)) return json.rows as T[];
  return [];
}

/**
 * Fetch EVERY row of a paginated list endpoint, not just the first page.
 *
 * The backend clamps `pageSize` to 100 regardless of what we ask for, so a
 * single `?pageSize=500` call silently sees only the first 100 rows. Any item
 * past row 100 (e.g. a company whose concession sorts onto page 2) goes
 * missing — which is how a company with a real approved concession can wrongly
 * be told "no approved concession". Walk the pages instead, using the
 * `pagination` metadata the API returns (`{ total, totalPages, hasMore }`).
 */
export async function fetchAllPages<T>(
  basePath: string,
  pageSize = 100,
  // Safety ceiling only. Must stay well above the largest table's page count:
  // concession_projects is ~12,854 rows = 129 pages, so the old default of 100
  // silently dropped ~2,854 rows. 1000 pages (100k rows) is a generous guard.
  maxPages = 1000,
): Promise<T[]> {
  const sep = basePath.includes("?") ? "&" : "?";
  const first = await apiJson<unknown>(
    `${basePath}${sep}pageSize=${pageSize}&page=1`,
  );
  const rows = unwrapArray<T>(first);
  const pagination = asRecord(asRecord(first).pagination);
  const total = toNumber(pagination.total);
  const totalPages =
    toNumber(pagination.totalPages) ??
    (total != null ? Math.ceil(total / pageSize) : 1);
  const lastPage = Math.min(totalPages ?? 1, maxPages);
  if (lastPage <= 1) return rows;

  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, i) =>
      apiJson<unknown>(`${basePath}${sep}pageSize=${pageSize}&page=${i + 2}`)
        .then((p) => unwrapArray<T>(p))
        .catch(() => [] as T[]),
    ),
  );
  return rows.concat(...rest);
}

function readString(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  return "";
}

function readCompanyId(row: Record<string, unknown>): number | null {
  return toNumber(row.companyId ?? row.company_id ?? asRecord(row.company).id);
}

function splitMinerals(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => splitMinerals(item))
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    return splitMinerals(
      row.nameLao ?? row.name_lo ?? row.name ?? row.mineralType ?? row.type,
    );
  }
  return String(value ?? "")
    .split(/[,\n;/|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function mineralsFromConcession(row: Record<string, unknown>): string[] {
  const extras = asRecord(row.extra ?? row.extras ?? row.metadata);
  const candidates = [
    row.minerals,
    row.mineralTypes,
    row.mineral_types,
    row.allowedMinerals,
    row.allowed_minerals,
    row.mineralType,
    row.mineral_type,
    row.oreTypes,
    row.ore_types,
    row.commodity,
    extras.minerals,
    extras.mineralTypes,
    extras.allowedMinerals,
  ];
  const seen = new Set<string>();
  const minerals: string[] = [];
  candidates.forEach((candidate) => {
    splitMinerals(candidate).forEach((mineral) => {
      const key = mineral.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        minerals.push(mineral);
      }
    });
  });
  return minerals;
}

export function isApprovedConcession(row: Record<string, unknown>): boolean {
  const status = normalizeApprovalStatus(
    row.approvalStatus ??
      row.approval_status ??
      row.reviewStatus ??
      row.review_status ??
      row.status,
  );
  return status === "approved" || status === "active";
}

export async function fetchApprovedConcessions(
  companyId: number | null,
): Promise<ConcessionOption[]> {
  let allRows: Record<string, unknown>[];
  try {
    // Walk every page — the API caps pageSize at 100, so a single big-pageSize
    // request would miss any concession beyond row 100.
    allRows = await fetchAllPages<Record<string, unknown>>(
      "/api/concession-projects",
    );
  } catch {
    return [];
  }
  return allRows
    .filter((row) => {
      const rowCompanyId = readCompanyId(row);
      const matchesCompany =
        companyId == null || rowCompanyId == null || rowCompanyId === companyId;
      return matchesCompany && isApprovedConcession(row);
    })
    .map((row) => {
      const id = toNumber(row.id) ?? 0;
      return {
        id,
        name:
          readString(row, [
            "nameLao",
            "name_lao",
            "projectName",
            "project_name",
            "name",
            "title",
          ]) || `Concession #${id}`,
        code: readString(row, ["licenseNo", "license_no", "code", "projectCode"]),
        companyId: readCompanyId(row),
        province: readString(row, ["provinceLao", "province_lao", "province"]),
        approvalStatus: normalizeApprovalStatus(
          row.approvalStatus ?? row.approval_status ?? row.status,
        ),
        minerals: mineralsFromConcession(row),
        raw: row,
      };
    })
    .filter((row) => row.id > 0);
}

export function firstMineral(concession: ConcessionOption | undefined): string {
  return concession?.minerals?.[0] ?? "";
}

export function monthLabel(month: unknown, lang: "lo" | "en"): string {
  const n = Number(month);
  if (!Number.isFinite(n) || n < 1 || n > 12) return "—";
  const lo = [
    "ມ.ກ.",
    "ກ.ພ.",
    "ມ.ນ.",
    "ມ.ສ.",
    "ພ.ພ.",
    "ມິ.ຖ.",
    "ກ.ລ.",
    "ສ.ຫ.",
    "ກ.ຍ.",
    "ຕ.ລ.",
    "ພ.ຈ.",
    "ທ.ວ.",
  ];
  const en = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return lang === "lo" ? lo[n - 1] : en[n - 1];
}
