// /labor-management — the admin (3003) ຈັດການແຮງງານ design for every role.
// LaborManagementPageGov.tsx is a byte-level clone of the admin page; data
// stays company-scoped for company users because /api/hr/employees filters
// by the session server-side (verified: a company login only receives its
// own employees, super_admin receives all).
import { LaborManagementPage as LaborManagementPageAdminDesign } from "./LaborManagementPageGov";

function LaborManagementPage() {
  return <LaborManagementPageAdminDesign />;
}

export { LaborManagementPage };
