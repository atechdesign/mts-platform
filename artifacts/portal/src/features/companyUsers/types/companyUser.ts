// Types for the company user-management feature. A company admin
// (operator_admin) manages the user accounts belonging to their own company.
// All scoping is enforced server-side from the caller's token.

export type CompanyUserRole = "company_user" | "operator_admin";

// Per-user access to a single portal menu/route. Mirrors the admin app's
// per-user override shape so the matrix UI is consistent.
export interface UserMenuAccess {
  route: string;
  canView: boolean;
  canEdit?: boolean;
}

export interface CompanyUser {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string; // "active" | "inactive"
  phone: string | null;
  department: string | null;
  companyId: number | null;
  lastLogin: string | null;
  createdAt: string | null;
  // Per-user portal menu access overrides (company-scoped). Empty array means
  // the user inherits the default access for their role.
  userMenuAccess?: UserMenuAccess[];
  // Present only in the response right after creating a user when the server
  // generated a temporary password. Never stored.
  tempPassword?: string;
}

export interface CreateCompanyUserInput {
  name: string;
  email: string;
  phone?: string;
  department?: string;
  role?: CompanyUserRole;
  password?: string;
}

export interface UpdateCompanyUserInput {
  name?: string;
  phone?: string;
  department?: string;
  role?: CompanyUserRole;
  status?: "active" | "inactive";
  password?: string;
  userMenuAccess?: UserMenuAccess[];
}
