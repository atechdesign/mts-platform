/**
 * mineralQualityControlApi
 * ------------------------
 * Typed client for the AI-265 backend module (`wf_mqc`). Every endpoint
 * returns the envelope `{ status: "ok", data }` on success or
 * `{ status: "error", message, code }` on failure; these helpers unwrap
 * `data` and throw an `MqcApiError` carrying the backend `code`.
 *
 * Routes are mounted at `/api/mineral-quality-control/...` (Vite proxies
 * `/api` → mts-api-v3). Auth is the shared `mts_jwt` cookie.
 */
import type { QualityInspectionOption } from "@/components/RequestQualityInspectionModal";

export class MqcApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "MqcApiError";
    this.status = status;
    this.code = code;
  }
}

const BASE = "/api/mineral-quality-control";

async function unwrap<T>(res: Response): Promise<T> {
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON body */
  }
  if (!res.ok || body?.status === "error") {
    throw new MqcApiError(
      body?.message || `Request failed (${res.status})`,
      res.status,
      body?.code,
    );
  }
  return (body?.data ?? body) as T;
}

function jsonPost<T>(url: string, data: unknown): Promise<T> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "include",
  }).then((r) => unwrap<T>(r));
}

function get<T>(url: string): Promise<T> {
  return fetch(url, { credentials: "include" }).then((r) => unwrap<T>(r));
}

// ── Types ──────────────────────────────────────────────────────────────
export interface MqcReferenceData {
  routes: QualityInspectionOption[];
  vehicles: QualityInspectionOption[];
  borderGates: QualityInspectionOption[];
  transitCountries: QualityInspectionOption[];
  destinationCountries: QualityInspectionOption[];
  buyers: QualityInspectionOption[];
}

export interface MqcPayment {
  id: number;
  reference: string;
  amount: number | string;
  currency: string;
  qrPayload?: string | null;
  qrImageUrl?: string | null;
  status: "pending" | "paid" | "failed" | string;
}

export interface MqcAttachment {
  id: number;
  fileUrl: string;
  fileName?: string | null;
}

export interface MqcRequest {
  id: number;
  period?: string | null;
  route?: string | null;
  vehicle?: string | null;
  borderGate?: string | null;
  transitCountry?: string | null;
  destinationCountry?: string | null;
  buyer?: string | null;
  pitPrice?: number | string | null;
  currency?: string | null;
  appointmentDate?: string | null;
  appointmentTime?: string | null;
  company?: string | null;
  companyName?: string | null;
  year?: number | string | null;
  salesPlanId?: number | null;
  status?: "pending" | "confirmed" | "rejected" | string | null;
  currentStep?: number | null;
  rejectionReason?: string | null;
  // Step 3 quality report
  qualityGrade?: string | null;
  mineralSize?: string | null;
  moisture?: number | string | null;
  feeAmount?: number | string | null;
  // Step 5 issued document
  declarationLetterNo?: string | null;
  signedDocumentUrl?: string | null;
  signerName?: string | null;
  signedAt?: string | null;
  createdAt?: string | null;
  attachments?: MqcAttachment[];
  payment?: MqcPayment | null;
  payments?: MqcPayment[];
}

export interface CreateMqcRequestInput {
  period: string;
  route: string;
  vehicle: string;
  borderGate: string;
  transitCountry?: string;
  destinationCountry: string;
  buyer: string;
  pitPrice: number;
  currency: string;
  appointmentDate: string;
  appointmentTime: string;
  company: string;
  year?: number;
  salesPlanId?: number;
  contractFileUrls: string[];
}

// ── Endpoints ──────────────────────────────────────────────────────────

/** Upload contract files (multipart, field `files`) → array of stored URLs. */
export async function uploadFiles(files: File[]): Promise<string[]> {
  if (!files.length) return [];
  const fd = new FormData();
  for (const f of files) fd.append("files", f);
  const res = await fetch("/api/upload", {
    method: "POST",
    body: fd,
    credentials: "include",
  });
  const body = await unwrap<{ urls?: string[] } | string[]>(res);
  // Backend returns `{ urls: [...] }`; tolerate a bare array too.
  return Array.isArray(body) ? body : (body.urls ?? []);
}

export function fetchReferenceData(): Promise<MqcReferenceData> {
  return get<MqcReferenceData>(`${BASE}/reference-data`);
}

export function createRequest(
  input: CreateMqcRequestInput,
): Promise<MqcRequest> {
  return jsonPost<MqcRequest>(`${BASE}/requests`, input);
}

export function fetchRequest(id: number | string): Promise<MqcRequest> {
  return get<MqcRequest>(`${BASE}/requests/${id}`);
}

export function fetchRequests(scopeMe = false): Promise<MqcRequest[]> {
  return get<MqcRequest[]>(
    `${BASE}/requests${scopeMe ? "?scope=me" : ""}`,
  );
}

export function confirmAppointment(
  id: number | string,
  input:
    | { decision: "confirm"; appointmentDate?: string; appointmentTime?: string }
    | { decision: "reject"; reason: string },
): Promise<MqcRequest> {
  return jsonPost<MqcRequest>(`${BASE}/requests/${id}/confirm-appointment`, input);
}

export function submitQualityReport(
  id: number | string,
  input: {
    qualityGrade: string;
    mineralSize: string;
    moisture: number;
    feeAmount?: number;
  },
): Promise<MqcRequest> {
  return jsonPost<MqcRequest>(`${BASE}/requests/${id}/quality-report`, input);
}

export function fetchPayment(id: number | string): Promise<MqcPayment> {
  return get<MqcPayment>(`${BASE}/requests/${id}/payment`);
}

/** Dev/test mockup — simulate the company scanning the QR and paying. */
export function simulatePayment(id: number | string): Promise<MqcRequest> {
  return jsonPost<MqcRequest>(`${BASE}/requests/${id}/simulate-payment`, {});
}

export function issueDocument(id: number | string): Promise<MqcRequest> {
  return jsonPost<MqcRequest>(`${BASE}/requests/${id}/issue-document`, {});
}
