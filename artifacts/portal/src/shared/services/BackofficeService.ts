import axios from "@/shared/services/axios";
import { DataUser } from "@/shared/types";
import { normalizeCompanyRole } from "@/shared/utils/roleLabel";

/**
 * Normalize the backend user payload into the `DataUser` shape the portal UI
 * (Navbar / ProfileMenuPopover / MobileProfileMenu) renders.
 *
 * The backend `/api/auth/profile` (== `/me`) returns the systemUsers record:
 *   { id, email, name, role, profileImage, companyName, companyId, ... }
 * but the UI consumes the richer registration-style shape:
 *   { id, first_name_en, last_name_en, profile_img, company_detail, ... }
 *
 * We map across the fields we have and leave the rest blank. If a future
 * endpoint already returns the canonical shape (has `first_name_en` or
 * `company_detail`), we pass it through untouched.
 */
export function toBackofficeDataUser(raw: any): DataUser | null {
  if (!raw || raw.id == null) return null;

  const normalizedRole = normalizeCompanyRole(raw.role);
  const role = normalizedRole || (raw.role ?? "");

  // Already canonical — pass through, but still normalize company aliases.
  if (raw.first_name_en !== undefined || raw.company_detail !== undefined) {
    return {
      ...raw,
      role,
    } as DataUser;
  }

  const fullName: string = (raw.name ?? "").toString().trim();
  const isCompanyAccount =
    role === "company_user" ||
    role === "company_admin" ||
    raw.category === "company";
  const [firstName, ...rest] = fullName.split(/\s+/);
  const companyName = (raw.companyName ?? raw.company_name ?? "").toString();

  return {
    id: String(raw.id),
    email: raw.email ?? "",
    first_name_en: isCompanyAccount
      ? fullName || companyName || (raw.email ?? "")
      : firstName || fullName || (raw.email ?? ""),
    last_name_en: isCompanyAccount ? "" : rest.join(" "),
    role,
    phone_main: raw.phone ?? raw.phone_main ?? "",
    profile_img: normalizeImageSrc(raw.profileImage ?? raw.profile_img) ?? null,
    company_verification_status: raw.approvalStatus ?? "",
    company_detail: {
      id: raw.companyId != null ? String(raw.companyId) : "",
      business_id: "",
      enterprise_number: "",
      company_name: companyName,
      tax_information_number:
        raw.tin ?? raw.companyTin ?? raw.tax_information_number ?? "",
      address: "",
      phone_of_business: "",
      email_of_business: "",
      logo_company:
        normalizeImageSrc(
          raw.logoUrl ?? raw.companyLogoUrl ?? raw.logo_company,
        ) ?? "",
      owner_name: fullName,
    },
  };
}

/**
 * Make a stored image reference usable directly as an <img src>. The profile
 * endpoint strips the leading `/uploads/` from company-logo paths, so a bare
 * filename would resolve relative to the current page and 404 — re-add the
 * prefix. Absolute URLs and inline base64 data: URIs pass through untouched.
 */
function normalizeImageSrc(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const s = v.trim();
  if (s.startsWith("http") || s.startsWith("data:") || s.startsWith("/")) {
    return s;
  }
  return `/uploads/${s}`;
}

export const backofficeService = {
  async getDataUser(): Promise<DataUser | null> {
    // Use the raw axios instance (not ApiClient, which extracts `.data.data`)
    // because the profile endpoint returns `{ success, user }`. We hit the
    // same-origin proxy so the httpOnly `mts_jwt` cookie authenticates the
    // request; we also forward the Bearer token when present for parity with
    // the rest of the app (the shared axios interceptor reads the wrong
    // localStorage key, so attach it explicitly here).
    const token =
      typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    const { data } = await axios.get("/api/v1/auth/profile", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const raw = data?.user ?? data?.data ?? data ?? null;
    return toBackofficeDataUser(raw);
  },
};
