import AsyncStorage from "@react-native-async-storage/async-storage";
import { HttpError, apiRequest } from "./query-client";
import type { ApprovalDomain } from "./use-approve-mutation";

export type ApprovalDocType = "calc" | "permit";
export type OtpChannel = "sms" | "email";
export type SignatureKind = "draw" | "upload";

export interface SignatureProfile {
  signatureImage: string | null;
  signatureKind: SignatureKind | null;
  stampImage: string | null;
  signatureUpdatedAt: string | null;
}

export interface RequestApprovalOtpInput {
  docType: ApprovalDocType;
  entityId: string;
  stepIndex: number;
  channel?: OtpChannel;
  showDevCode?: boolean;
}

export interface RequestApprovalOtpResult {
  channel: OtpChannel;
  contact?: string;
  contactMasked: string;
  expiresInSec: number;
  delivered: boolean;
  devCode?: string;
}

export interface ConfirmApprovalOtpInput extends RequestApprovalOtpInput {
  otp: string;
  comment?: string;
}

export interface CurrentApprovalContact {
  id?: string;
  email: string;
  phone: string;
}

const CURRENT_USER_KEY = "public_work_current_user";

function normalizeContact(user: any, fallback?: CurrentApprovalContact): CurrentApprovalContact {
  return {
    id: String(user?.id ?? fallback?.id ?? "").trim() || undefined,
    email: String(user?.email ?? fallback?.email ?? "").trim(),
    phone: String(user?.phone ?? fallback?.phone ?? "").trim(),
  };
}

async function readCachedApprovalContact(): Promise<CurrentApprovalContact> {
  try {
    const cached = await AsyncStorage.getItem(CURRENT_USER_KEY);
    if (!cached) return { email: "", phone: "" };
    return normalizeContact(JSON.parse(cached));
  } catch {
    return { email: "", phone: "" };
  }
}

async function readSystemUserApprovalContact(
  seed: CurrentApprovalContact,
): Promise<CurrentApprovalContact> {
  if (!seed.id && !seed.email) return seed;
  try {
    const payload = await readJson<any>(apiRequest("GET", "/api/system-users"));
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.users)
          ? payload.users
          : [];
    const email = seed.email.toLowerCase();
    const row = rows.find((candidate: any) => {
      const sameId = seed.id && String(candidate?.id ?? "") === String(seed.id);
      const sameEmail =
        email && String(candidate?.email ?? "").trim().toLowerCase() === email;
      return sameId || sameEmail;
    });
    return row ? normalizeContact(row, seed) : seed;
  } catch {
    return seed;
  }
}

export interface ApiErrorInfo {
  code: string;
  message?: string;
  status?: number;
  attemptsLeft?: number;
  retryAfterSec?: number;
}

export class ApprovalApiError extends Error {
  readonly info: ApiErrorInfo;

  constructor(info: ApiErrorInfo) {
    super(info.message || info.code);
    this.name = "ApprovalApiError";
    this.info = info;
  }
}

function parseBody(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

async function readJson<T>(promise: Promise<Response>): Promise<T> {
  try {
    const res = await promise;
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof HttpError) {
      const body = parseBody(err.body);
      throw new ApprovalApiError({
        code: String(body?.error || "request_failed"),
        message: body?.message || body?.error || err.body,
        status: err.status,
        attemptsLeft: body?.attemptsLeft,
        retryAfterSec: body?.retryAfterSec,
      });
    }
    throw err;
  }
}

export async function getMySignature(): Promise<SignatureProfile> {
  return readJson<SignatureProfile>(apiRequest("GET", "/api/me/signature"));
}

export async function saveMySignature(payload: {
  signatureImage?: string;
  signatureKind?: SignatureKind;
  stampImage?: string;
}): Promise<SignatureProfile> {
  return readJson<SignatureProfile>(apiRequest("PUT", "/api/me/signature", payload));
}

export async function clearMySignature(target: "signature" | "stamp"): Promise<SignatureProfile> {
  return readJson<SignatureProfile>(
    apiRequest("DELETE", `/api/me/signature?target=${encodeURIComponent(target)}`),
  );
}

export async function getCurrentApprovalContact(): Promise<CurrentApprovalContact> {
  const fallback = await readCachedApprovalContact();
  let merged = fallback;
  try {
    const payload = await readJson<{ user?: any; email?: string; phone?: string }>(
      apiRequest("GET", "/api/auth/me"),
    );
    const user = payload.user ?? payload;
    merged = normalizeContact(user, fallback);
  } catch (err) {
    if (!fallback.email && !fallback.phone && !fallback.id) throw err;
  }
  if (!merged.phone) {
    return readSystemUserApprovalContact(merged);
  }
  return merged;
}

export async function requestApprovalOtp(
  input: RequestApprovalOtpInput,
): Promise<RequestApprovalOtpResult> {
  return readJson<RequestApprovalOtpResult>(apiRequest("POST", "/api/approvals/otp", input));
}

export async function confirmApprovalOtp(input: ConfirmApprovalOtpInput): Promise<any> {
  return readJson<any>(apiRequest("POST", "/api/approvals/approve", input));
}

export function approvalDocTypeForDomain(domain: ApprovalDomain): ApprovalDocType | null {
  if (domain === "calculation") return "calc";
  if (domain === "permit") return "permit";
  return null;
}

export function requiresOtpApproval(domain: ApprovalDomain): boolean {
  return approvalDocTypeForDomain(domain) !== null;
}

export function resolveActiveApprovalStep(steps: unknown): number {
  if (!Array.isArray(steps)) return 0;
  const idx = steps.findIndex((step: any) => {
    const status = String(step?.statusType ?? step?.status ?? "").toLowerCase();
    return status === "pending" || status === "active";
  });
  return idx >= 0 ? idx : 0;
}
