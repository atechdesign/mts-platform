export interface CompanyScopeInput {
  companyId?: number | string | null;
  tin?: string | null;
  companyTin?: string | null;
  companyName?: string | null;
  company?: Record<string, unknown> | null;
  isCompanyUser?: boolean;
}

export interface CompanyScope {
  companyId: number | null;
  tin: string | null;
  companyName: string | null;
}

function readStoredAuth(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem("mts_auth");
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function toPositiveNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toCleanString(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

function pickCompanyName(source: CompanyScopeInput | Record<string, unknown>): string | null {
  const company =
    source.company && typeof source.company === "object"
      ? (source.company as Record<string, unknown>)
      : {};
  return (
    toCleanString(source.companyName) ||
    toCleanString((source as Record<string, unknown>).company) ||
    toCleanString(company.nameLao) ||
    toCleanString(company.name_lao) ||
    toCleanString(company.nameEn) ||
    toCleanString(company.name_en) ||
    null
  );
}

export function readStoredCompanyScope(): CompanyScope {
  const auth = readStoredAuth();
  return {
    companyId: toPositiveNumber(auth.companyId ?? auth.company_id),
    tin:
      toCleanString(auth.tin) ||
      toCleanString(auth.companyTin) ||
      toCleanString(auth.company_tin) ||
      null,
    companyName: pickCompanyName(auth),
  };
}

export function resolveCompanyScope(input?: CompanyScopeInput | null): CompanyScope {
  const stored = readStoredCompanyScope();
  if (!input) return stored;
  return {
    companyId: toPositiveNumber(input.companyId) ?? stored.companyId,
    tin:
      toCleanString(input.tin) ||
      toCleanString(input.companyTin) ||
      toCleanString(input.company?.tin) ||
      stored.tin,
    companyName: pickCompanyName(input) || stored.companyName,
  };
}

function isApiUrl(url: URL): boolean {
  if (typeof window === "undefined") return false;
  return url.origin === window.location.origin && url.pathname.startsWith("/api/");
}

export function appendCompanyScopeToUrl(
  rawUrl: string,
  input?: CompanyScopeInput | null,
): string {
  if (typeof window === "undefined") return rawUrl;

  let url: URL;
  try {
    url = new URL(rawUrl, window.location.origin);
  } catch {
    return rawUrl;
  }

  if (!isApiUrl(url)) return rawUrl;

  const scope = resolveCompanyScope(input);
  if (!scope.companyId && !scope.tin && !scope.companyName) return rawUrl;

  if (scope.companyId) {
    url.searchParams.set("companyId", String(scope.companyId));
  }
  if (scope.tin) {
    url.searchParams.set("tin", scope.tin);
    url.searchParams.set("companyTin", scope.tin);
  }
  if (scope.companyName) {
    url.searchParams.set("company", scope.companyName);
    url.searchParams.set("companyName", scope.companyName);
  }

  return rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
    ? url.toString()
    : `${url.pathname}${url.search}${url.hash}`;
}
