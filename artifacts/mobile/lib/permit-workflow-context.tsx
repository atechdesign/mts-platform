import React, { createContext, useContext, useCallback, useMemo, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";

export interface PermitWorkflowItem {
  id: string;
  ref: string;
  status: "approved" | "rejected" | "in_progress" | "draft" | "submitted" | "reviewing";
  permitNumber?: string;
  title: string;
  submittedDate: string;
  type: string;
  location: string;
  applicantName: string;
  applicantId: string;
  formData: {
    docLandTitle?: string;
    docIdCard?: string;
    docProjectPlan?: string;
    docProjectBlueprint?: string;
    [key: string]: string | undefined;
  };
  history: { action: string; comment?: string; date?: string }[];
}

interface PermitWorkflowContextType {
  permits: PermitWorkflowItem[];
  isLoading: boolean;
  getPermitsForApplicant: (applicantIdOrPhone: string) => PermitWorkflowItem[];
}

const PermitWorkflowContext = createContext<PermitWorkflowContextType>({
  permits: [],
  isLoading: false,
  getPermitsForApplicant: () => [],
});

function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  try {
    const date = new Date(d as string);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const h = String(date.getHours()).padStart(2, "0");
    const m = String(date.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year}, ${h}:${m}`;
  } catch {
    return String(d);
  }
}

function mapStatus(status: string): PermitWorkflowItem["status"] {
  if (status === "approved") return "approved";
  if (status === "rejected") return "rejected";
  if (status === "reviewing" || status === "submitted") return "in_progress";
  if (status === "draft") return "draft";
  return "in_progress";
}

export function PermitWorkflowProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  // mts-api /api/permits returns a bare array of permit_requests rows
  // (not wrapped in {data, total}); accept either shape for resilience.
  const { data, isLoading } = useQuery<any[] | { data: any[]; total: number }>({
    queryKey: ["/api/permits"],
    enabled: !!user,
  });

  const permits = useMemo<PermitWorkflowItem[]>(() => {
    const rows: any[] = Array.isArray(data) ? data : (data?.data ?? []);
    const applicantName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
    return rows.map((p: any) => {
      // permit_requests.documents is JSONB — surface attached file references
      // so the detail screen can show "ເອກະສານທີ່ແນບ" without an extra fetch.
      const docs = (p.documents && typeof p.documents === "object" && !Array.isArray(p.documents)) ? p.documents : {};
      const formData: PermitWorkflowItem["formData"] = {};
      const files = Array.isArray(docs.uploadedFiles) ? docs.uploadedFiles : [];
      if (files[0]) formData.docLandTitle = String(files[0]);
      if (files[1]) formData.docIdCard = String(files[1]);
      if (files[2]) formData.docProjectPlan = String(files[2]);
      if (files[3]) formData.docProjectBlueprint = String(files[3]);
      // Mirror remaining JSONB keys verbatim — UI screens read by key name.
      for (const [k, v] of Object.entries(docs)) {
        if (typeof v === "string") formData[k] = v;
      }

      // Synthesise a minimal history from status + timestamps so the detail
      // screen can render at least the submission + approval transitions until
      // a dedicated /api/permits/:id/history endpoint exists.
      const history: PermitWorkflowItem["history"] = [];
      if (p.created_at || p.request_date) {
        history.push({ action: "submitted", date: formatDate(p.request_date || p.created_at) });
      }
      if (p.status === "approved" && (p.permit_date || p.approved_at)) {
        history.push({ action: "approved", comment: p.approved_by, date: formatDate(p.permit_date || p.approved_at) });
      }
      if (p.status === "rejected") {
        history.push({ action: "rejected" });
      }

      return {
        id: p.id,
        ref: `PM-${String(p.id).substring(0, 8).toUpperCase()}`,
        status: mapStatus(p.status),
        permitNumber: p.movement_cert_number || (p.status === "approved" ? `PERM-${String(p.id).substring(0, 6).toUpperCase()}` : undefined),
        title: p.title || p.permit_number || p.id || "",
        submittedDate: formatDate(p.submittedAt || p.createdAt || p.request_date || p.created_at),
        type: p.type || p.request_type || p.mineral || "",
        location: p.location || [p.origin, p.destination].filter(Boolean).join(" → "),
        applicantName: p.company || applicantName,
        applicantId: p.applicantId || p.applicant_id || p.company_id || "",
        formData,
        history,
      };
    });
  }, [data, user]);

  const getPermitsForApplicant = useCallback(
    (applicantIdOrPhone: string) =>
      permits.filter((p) => p.applicantId === applicantIdOrPhone),
    [permits]
  );

  const value = useMemo(
    () => ({ permits, isLoading, getPermitsForApplicant }),
    [permits, isLoading, getPermitsForApplicant]
  );

  return (
    <PermitWorkflowContext.Provider value={value}>
      {children}
    </PermitWorkflowContext.Provider>
  );
}

export function usePermitWorkflow() {
  return useContext(PermitWorkflowContext);
}
