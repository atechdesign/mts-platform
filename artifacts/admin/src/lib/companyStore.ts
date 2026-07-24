import { type CompanyData } from "./companyData";
import { apiRequest } from "./queryClient";

export async function getCompanies(): Promise<CompanyData[]> {
  const res = await fetch("/api/companies", {
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to fetch companies");
  return res.json();
}

export async function getCompanyById(id: number): Promise<CompanyData | null> {
  const res = await fetch(`/api/companies/${id}`, {
    credentials: "include",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to fetch company");
  return res.json();
}

export async function createCompany(
  data: Partial<CompanyData>,
): Promise<CompanyData> {
  const res = await apiRequest("POST", "/api/companies", data);
  return res.json();
}

export async function updateCompany(
  id: number,
  updates: Partial<CompanyData>,
): Promise<CompanyData> {
  const res = await apiRequest("PATCH", `/api/companies/${id}`, updates);
  return res.json();
}

export async function deleteCompany(
  id: number,
  options?: { hard?: boolean },
): Promise<void> {
  // Default is the legacy soft-delete (sets `deleted=true`). Pass
  // `{ hard: true }` to actually remove the row from the database — the
  // API handles CASCADE for attached documents/vehicles.
  const qs = options?.hard ? "?hard=true" : "";
  await apiRequest("DELETE", `/api/companies/${id}${qs}`);
}

export async function restoreCompany(id: number): Promise<void> {
  await apiRequest("PATCH", `/api/companies/${id}`, { deleted: false });
}
