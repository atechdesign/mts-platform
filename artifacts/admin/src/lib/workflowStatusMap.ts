/**
 * Workflow Status Map — translates raw system statuses (the values stored
 * in the DB and emitted by API responses) into per-audience display labels.
 *
 *   Admin view   — full chain: Draft → Submitted → Manager Review →
 *                  Director Approval → Approved (or Rejected).
 *   Portal view  — collapsed: anything pre-approval renders as
 *                  "ກຳລັງດຳເນີນການ / In Progress", final states keep
 *                  their own labels.
 *
 * The PRD reasoning is that company users shouldn't see the intermediate
 * approval gates — it both reduces UI confusion and removes leverage for
 * lobbying / bribing specific approvers.
 *
 * Two layers exist:
 *   1. Local static defaults (this file) — used for synchronous render.
 *   2. /api/workflow-status-map (DB-backed) — same shape, overridable
 *      without a redeploy via `useWorkflowStatusMap()`.
 *
 * Callers can use the static helper for cheap one-off lookups, or the
 * hook when they want live updates from the DB.
 */

import { useQuery } from "@tanstack/react-query";

export type Audience = "admin" | "portal";

export interface WorkflowStatusRow {
  systemStatus: string;
  displayStatusAdminLo: string;
  displayStatusAdminEn: string;
  displayStatusPortalLo: string;
  displayStatusPortalEn: string;
  colorAdmin: string;
  colorPortal: string;
  sortOrder: number;
}

// Static fallback used when the API is unreachable or the call hasn't yet
// resolved. Keep in sync with the seed in
// mts-api-v3/drizzle/0011_add_inventory_module.sql.
export const DEFAULT_STATUS_MAP: Record<string, WorkflowStatusRow> = {
  awaiting_calculation: {
    systemStatus: "awaiting_calculation",
    displayStatusAdminLo: "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    displayStatusAdminEn: "Awaiting Calculation",
    displayStatusPortalLo: "ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    displayStatusPortalEn: "Awaiting Calculation",
    colorAdmin: "#7c3aed",
    colorPortal: "#7c3aed",
    sortOrder: 5,
  },
  draft: {
    systemStatus: "draft",
    displayStatusAdminLo: "ຮ່າງ",
    displayStatusAdminEn: "Draft",
    displayStatusPortalLo: "ກຳລັງດຳເນີນການ",
    displayStatusPortalEn: "In Progress",
    colorAdmin: "#94a3b8",
    colorPortal: "#0ea5e9",
    sortOrder: 10,
  },
  submitted: {
    systemStatus: "submitted",
    displayStatusAdminLo: "ສົ່ງແລ້ວ",
    displayStatusAdminEn: "Submitted",
    displayStatusPortalLo: "ກຳລັງດຳເນີນການ",
    displayStatusPortalEn: "In Progress",
    colorAdmin: "#0ea5e9",
    colorPortal: "#0ea5e9",
    sortOrder: 20,
  },
  manager_review: {
    systemStatus: "manager_review",
    displayStatusAdminLo: "ຫົວໜ້າກວດສອບ",
    displayStatusAdminEn: "Manager Review",
    displayStatusPortalLo: "ກຳລັງດຳເນີນການ",
    displayStatusPortalEn: "In Progress",
    colorAdmin: "#f59e0b",
    colorPortal: "#0ea5e9",
    sortOrder: 30,
  },
  director_approval: {
    systemStatus: "director_approval",
    displayStatusAdminLo: "ຫົວໜ້າກົມອະນຸມັດ",
    displayStatusAdminEn: "Director Approval",
    displayStatusPortalLo: "ກຳລັງດຳເນີນການ",
    displayStatusPortalEn: "In Progress",
    colorAdmin: "#f59e0b",
    colorPortal: "#0ea5e9",
    sortOrder: 40,
  },
  approved: {
    systemStatus: "approved",
    displayStatusAdminLo: "ອະນຸມັດແລ້ວ",
    displayStatusAdminEn: "Approved",
    displayStatusPortalLo: "ອະນຸມັດແລ້ວ",
    displayStatusPortalEn: "Approved",
    colorAdmin: "#16a34a",
    colorPortal: "#16a34a",
    sortOrder: 50,
  },
  rejected: {
    systemStatus: "rejected",
    displayStatusAdminLo: "ຖືກປະຕິເສດ",
    displayStatusAdminEn: "Rejected",
    displayStatusPortalLo: "ຖືກປະຕິເສດ",
    displayStatusPortalEn: "Rejected",
    colorAdmin: "#dc2626",
    colorPortal: "#dc2626",
    sortOrder: 60,
  },
};

/**
 * Resolve a status to its display label + colour for a given audience.
 * Unknown statuses pass through as-is with a neutral grey colour so we
 * never crash on values we haven't catalogued yet.
 */
export function getStatusDisplay(
  systemStatus: string | null | undefined,
  audience: Audience,
  lang: "lo" | "en" = "lo",
  overrides?: Record<string, WorkflowStatusRow>,
): { label: string; color: string } {
  const key = String(systemStatus || "").trim().toLowerCase();
  const row = overrides?.[key] ?? DEFAULT_STATUS_MAP[key];
  if (!row) {
    return { label: key || "—", color: "#94a3b8" };
  }
  if (audience === "admin") {
    return {
      label:
        lang === "lo" ? row.displayStatusAdminLo : row.displayStatusAdminEn,
      color: row.colorAdmin,
    };
  }
  return {
    label:
      lang === "lo" ? row.displayStatusPortalLo : row.displayStatusPortalEn,
    color: row.colorPortal,
  };
}

/**
 * React hook variant — fetches the latest map from the API (cached for
 * 5 min) and falls back to DEFAULT_STATUS_MAP if the call hasn't returned
 * yet. Returns a `display(status)` helper bound to the current audience +
 * language so call-sites stay terse.
 */
export function useWorkflowStatusMap(
  audience: Audience,
  lang: "lo" | "en",
): {
  display: (s: string | null | undefined) => { label: string; color: string };
  overrides: Record<string, WorkflowStatusRow>;
  isLoading: boolean;
} {
  const { data, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ["/api/workflow-status-map"],
    queryFn: async () => {
      const res = await fetch("/api/workflow-status-map", {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const overrides: Record<string, WorkflowStatusRow> = {};
  for (const r of data?.data ?? []) {
    if (!r?.system_status) continue;
    overrides[String(r.system_status).toLowerCase()] = {
      systemStatus: r.system_status,
      displayStatusAdminLo:
        r.display_status_admin_lo ??
        DEFAULT_STATUS_MAP[r.system_status]?.displayStatusAdminLo ??
        r.system_status,
      displayStatusAdminEn:
        r.display_status_admin_en ??
        DEFAULT_STATUS_MAP[r.system_status]?.displayStatusAdminEn ??
        r.system_status,
      displayStatusPortalLo:
        r.display_status_portal_lo ??
        DEFAULT_STATUS_MAP[r.system_status]?.displayStatusPortalLo ??
        r.system_status,
      displayStatusPortalEn:
        r.display_status_portal_en ??
        DEFAULT_STATUS_MAP[r.system_status]?.displayStatusPortalEn ??
        r.system_status,
      colorAdmin: r.color_admin ?? "#94a3b8",
      colorPortal: r.color_portal ?? "#94a3b8",
      sortOrder: Number(r.sort_order) || 0,
    };
  }

  return {
    display: (s) => getStatusDisplay(s, audience, lang, overrides),
    overrides,
    isLoading,
  };
}
