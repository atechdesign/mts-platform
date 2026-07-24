import { useQuery } from "@tanstack/react-query";

/**
 * Shared shape used by officer + company "requests" screens. Mirrors the
 * legacy MTSRequest interface so existing UI keeps working unchanged.
 */
export type RequestCategory = "quota" | "sales" | "transport";
export type RequestStatus = "pending" | "paid" | "in_transit" | "completed" | "rejected";

export interface MTSRequest {
  id: string;
  ref: string;
  category: RequestCategory;
  companyName: string;
  companyCode: string;
  mineralType: string;
  volumeTon: number;
  submittedDate: string;
  status: RequestStatus;
  paymentVerified: boolean;
  period: string;
  location: string;
  aiChecked?: boolean;
  aiScore?: number;
  aiRisk?: "low" | "medium" | "high";
}

// id prefix → category. permit_requests stores quota apps, sales declarations,
// and transport permits in one table; the prefix is the only category cue.
function categoryFromId(id: string): RequestCategory {
  if (id.startsWith("QA")) return "quota";
  if (id.startsWith("SD")) return "sales";
  return "transport"; // MM / LP / unknown
}

function statusFromBackend(s: string | null | undefined): RequestStatus {
  switch ((s ?? "").toLowerCase()) {
    case "approved":
    case "paid":
      return "paid";
    case "in_transit":
      return "in_transit";
    case "completed":
    case "delivered":
    case "exported":
      return "completed";
    case "rejected":
    case "cancelled":
      return "rejected";
    default:
      return "pending"; // pending / pending_review / draft / submitted / reviewing
  }
}

function periodFromDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `Q${q}/${d.getUTCFullYear()}`;
}

function formatSubmittedDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

export function mapPermitRequest(row: any): MTSRequest {
  const id = String(row.id ?? "");
  const status = statusFromBackend(row.status);
  // mts-api `/api/permits` mapRow() emits camelCase keys (companyEn, companyTin,
  // companyId, mineralEn, requestDate, createdAt). Read those first; keep the
  // snake_case fallbacks so any legacy/dev payload still resolves.
  const companyTin = row.companyTin ?? row.company_tin;
  const companyId = row.companyId ?? row.company_id;
  const requestDate = row.requestDate ?? row.request_date;
  const createdAt = row.createdAt ?? row.created_at;
  return {
    id,
    ref: id,
    category: categoryFromId(id),
    companyName: row.company || row.companyEn || row.company_name || row.company_en || "",
    companyCode: companyTin ? String(companyTin).slice(-6) : (companyId ? `CO-${companyId}` : ""),
    mineralType: row.mineral || row.mineralEn || row.mineral_en || "",
    volumeTon: Number(row.qty ?? 0),
    submittedDate: formatSubmittedDate(requestDate || createdAt),
    status,
    paymentVerified: status === "paid" || status === "completed",
    period: periodFromDate(requestDate || createdAt),
    location: [row.origin, row.destination].filter(Boolean).join(" → "),
  };
}

/**
 * Fetches permit_requests via mts-api `/api/permits` (alias for permit_requests).
 * Pass `companyId` to filter to a specific company; omit for officer's full view.
 */
export function usePermitRequests(opts?: { companyId?: number | string; enabled?: boolean }) {
  const queryKey = opts?.companyId !== undefined
    ? ["/api/permits", `company_id=${opts.companyId}`]
    : ["/api/permits"];
  return useQuery<any[] | { data: any[] }>({
    queryKey,
    enabled: opts?.enabled ?? true,
    select: (raw) => {
      const rows: any[] = Array.isArray(raw) ? raw : (raw?.data ?? []);
      return rows.map(mapPermitRequest) as any;
    },
  });
}
