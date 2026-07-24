// useMyCompany — the single source of truth for "which company is the
// logged-in user?". Every company-scoped page MUST derive its companyId / tin
// from here, NEVER from the URL (`:id` / `?companyId=`). The backend's
// resolveCompanyForUser() is the real guard, but while it runs in TEST MODE
// (MTS_SCOPE_BY_COMPANY unset → all roles see all data) the frontend is the
// only thing keeping a company from reading another company's data by editing
// the URL. Building every hook against this from day one means flipping the
// flag later "just works" with no leak.
//
// companyId is read SYNCHRONOUSLY from mts_auth (stored at login) so a
// company-scoped page never briefly fetches the URL's id before an async
// profile resolves — that one-render gap would leak another company's data.
// /auth/profile is only hit as a fallback for older sessions whose mts_auth
// predates the companyId field. The company record (/api/companies/:id) is
// fetched lazily for tin + display name.

import { useQuery } from "@tanstack/react-query";

export interface MyCompany {
  /** Numeric company id (sync from mts_auth, profile fallback), null for gov/super-admin. */
  companyId: number | null;
  /** Tax identification number, resolved from the company record. */
  tin: string | null;
  /** Display name (Lao) — from the company record. */
  companyName: string | null;
  /** Business type ('mining' | 'trading' | 'transport'), from mts_auth / record. */
  companyType: string | null;
  /** Full /api/companies/:id record once loaded (null until then / for gov users). */
  company: Record<string, unknown> | null;
  /** Raw backend role string (mts_auth, profile fallback). */
  role: string | null;
  /** True when the account is bound to a company (i.e. a company portal user). */
  isCompanyUser: boolean;
  isLoading: boolean;
  error: unknown;
}

function readAuth(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem("mts_auth") || "{}");
  } catch {
    return {};
  }
}

function toNumericId(raw: unknown): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Synchronous own-company id from mts_auth — safe to use as the authoritative
 * scope key for company users without waiting for any network round-trip.
 * Returns null for government/super-admin accounts (no companyId) and for old
 * sessions whose mts_auth predates the field (those fall back to the profile
 * query inside useMyCompany).
 */
export function getOwnCompanyIdSync(): number | null {
  return toNumericId(readAuth().companyId);
}

async function fetchProfile(): Promise<Record<string, unknown>> {
  const res = await fetch("/api/v1/auth/profile", { credentials: "include" });
  if (!res.ok) throw new Error(`profile ${res.status}`);
  const json = await res.json();
  return (json?.user ?? json?.data ?? json) as Record<string, unknown>;
}

async function fetchCompany(id: number): Promise<Record<string, unknown>> {
  const res = await fetch(`/api/companies/${id}`, { credentials: "include" });
  if (!res.ok) return {};
  const json = await res.json();
  return (json?.data ?? json) as Record<string, unknown>;
}

/**
 * Resolve the logged-in user's own company. companyId is available
 * synchronously on first render (from mts_auth); tin + name load lazily.
 */
export function useMyCompany(): MyCompany {
  const auth = readAuth();
  const authCompanyId = toNumericId(auth.companyId);

  // Only hit /auth/profile when mts_auth has no companyId (legacy session).
  const profileQ = useQuery({
    queryKey: ["my-company", "profile"],
    queryFn: fetchProfile,
    staleTime: 5 * 60 * 1000,
    retry: false,
    enabled: authCompanyId == null,
  });

  const companyId = authCompanyId ?? toNumericId(profileQ.data?.companyId);
  const hasCompany = companyId != null;

  const companyQ = useQuery({
    queryKey: ["my-company", "record", companyId],
    queryFn: () => fetchCompany(companyId as number),
    enabled: hasCompany,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return {
    companyId: hasCompany ? companyId : null,
    tin:
      (auth.tin as string | undefined) ??
      (auth.companyTin as string | undefined) ??
      (companyQ.data?.tin as string | undefined) ??
      null,
    companyName:
      (auth.companyName as string | undefined) ??
      (companyQ.data?.nameLao as string | undefined) ??
      (companyQ.data?.nameEn as string | undefined) ??
      null,
    company: companyQ.data ?? null,
    companyType:
      (auth.companyType as string | undefined) ??
      (companyQ.data?.companyType as string | undefined) ??
      (profileQ.data?.companyType as string | undefined) ??
      null,
    role:
      (auth.role as string | undefined) ??
      (profileQ.data?.role as string | undefined) ??
      null,
    isCompanyUser: hasCompany,
    isLoading:
      (authCompanyId == null && profileQ.isLoading) ||
      (hasCompany && companyQ.isLoading),
    error: profileQ.error ?? companyQ.error ?? null,
  };
}
