import ApiClient from "@/shared/services/ApiClient";
import type {
  CompanyUser,
  CreateCompanyUserInput,
  UpdateCompanyUserInput,
  UserMenuAccess,
} from "../types/companyUser";

// The portal proxy (src/app/api/[...path]/route.ts) strips the leading `v1/`
// and forwards to the backend's /api/company/users. The backend scopes every
// query to the caller's own company via the JWT — the client never sends a
// companyId.
const BASE = "/api/v1/company/users";

export const companyUsersService = {
  list() {
    return ApiClient.get<CompanyUser[]>(BASE);
  },
  create(input: CreateCompanyUserInput) {
    return ApiClient.post<CompanyUser>(BASE, input);
  },
  update(id: number, input: UpdateCompanyUserInput) {
    return ApiClient.patch<CompanyUser>(`${BASE}/${id}`, input);
  },
  // Soft delete — the backend sets status="inactive" rather than hard-deleting.
  deactivate(id: number) {
    return ApiClient.delete<CompanyUser>(`${BASE}/${id}`);
  },
  // Save a user's per-portal-menu access (company-scoped on the server).
  updatePermissions(id: number, userMenuAccess: UserMenuAccess[]) {
    return ApiClient.patch<CompanyUser>(`${BASE}/${id}`, { userMenuAccess });
  },
};
