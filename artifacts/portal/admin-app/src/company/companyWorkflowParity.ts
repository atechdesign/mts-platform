export type PortalWorkflowStatus =
  | "admin_parity"
  | "company_scoped"
  | "admin_only";

export interface CompanyWorkflowParity {
  id: string;
  portalRoute: string;
  routePatterns: string[];
  adminRoute: string;
  labelLo: string;
  labelEn: string;
  status: PortalWorkflowStatus;
  companyScoped: true;
  currentStateLo: string;
  currentStateEn: string;
  nextStepLo: string;
  nextStepEn: string;
}

export const COMPANY_WORKFLOW_PARITY: CompanyWorkflowParity[] = [
  {
    id: "company-profile",
    portalRoute: "/company-management",
    routePatterns: ["/company-management", "/company-management/:id"],
    adminRoute: "/company-management",
    labelLo: "ຂໍ້ມູນບໍລິສັດ",
    labelEn: "Company Profile",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງຂໍ້ມູນ 360 ອົງສາຂອງບໍລິສັດທີ່ເຂົ້າລະບົບ",
    currentStateEn: "Shows the signed-in company's own 360 profile.",
    nextStepLo: "ຮັກສາ company scope ຈາກ backend/JWT ເປັນຫຼັກ",
    nextStepEn: "Keep backend/JWT company scoping as the source of truth.",
  },
  {
    id: "concession-project",
    portalRoute: "/concession-project",
    routePatterns: [
      "/concession-project",
      "/concession-project/:id",
      "/concession-project/:id/document",
    ],
    adminRoute: "/concession-project",
    labelLo: "ໂຄງການສຳປະທານ",
    labelEn: "Concession Projects",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງລາຍການ ແລະ ລາຍລະອຽດໂຄງການຂອງບໍລິສັດ",
    currentStateEn: "Shows the company's concession projects and details.",
    nextStepLo: "ກວດສິດສ້າງ/ແກ້ໄຂວ່າຄວນເປີດໃຫ້ບໍລິສັດ ຫຼື admin ເທົ່ານັ້ນ",
    nextStepEn: "Decide whether create/edit belongs in portal or remains admin-only.",
  },
  {
    id: "concession-project-create",
    portalRoute: "/concession-project/create",
    routePatterns: ["/concession-project/create"],
    adminRoute: "/concession-project/create",
    labelLo: "ສ້າງໂຄງການສຳປະທານ",
    labelEn: "Create Concession Project",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ເປີດ dialog ສ້າງໂຄງການແບບ company-scoped ໃນພອຣ໌ທັລ",
    currentStateEn: "Opens the company-scoped project create dialog in the portal.",
    nextStepLo: "ກວດສອບການສົ່ງ draft/submit ດ້ວຍບັນຊີບໍລິສັດຈິງ",
    nextStepEn: "Smoke-test draft/submit with a real company account.",
  },
  {
    id: "concession-project-edit",
    portalRoute: "/concession-project/:id/edit",
    routePatterns: ["/concession-project/:id/edit"],
    adminRoute: "/concession-project/:id/edit",
    labelLo: "ແກ້ໄຂໂຄງການສຳປະທານ",
    labelEn: "Edit Concession Project",
    status: "admin_only",
    companyScoped: true,
    currentStateLo: "ການແກ້ໄຂໂຄງການຫຼັງຈາກສ້າງແລ້ວ ໃຫ້ຈັດການໃນລະບົບ Admin",
    currentStateEn: "Post-create project editing is managed in the Admin system.",
    nextStepLo: "ບໍລິສັດຄວນເບິ່ງສະຖານະ/ລາຍລະອຽດ ແລະ ສ້າງຄຳຮ້ອງໃໝ່ເທົ່ານັ້ນ",
    nextStepEn: "Companies should view details/status and submit new requests only.",
  },
  {
    id: "quota-management",
    portalRoute: "/quota-management",
    routePatterns: ["/quota-management", "/quota-management/quota-detail"],
    adminRoute: "/quota-management",
    labelLo: "ໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
    labelEn: "Quota and Sales Plan",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງສະຫຼຸບໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍຂອງບໍລິສັດ",
    currentStateEn: "Shows company quota and sales-plan summaries.",
    nextStepLo: "ທຽບ tab ແລະ action ກັບ admin ໃຫ້ຄົບ",
    nextStepEn: "Compare tabs and actions against the admin workflow.",
  },
  {
    id: "quota-annual-create",
    portalRoute: "/quota-management/create-annual",
    routePatterns: ["/quota-management/create-annual"],
    adminRoute: "/quota-management/create-annual",
    labelLo: "ຂໍແຜນໂຄຕ້າປະຈຳປີ",
    labelEn: "Annual Quota Request",
    status: "admin_parity",
    companyScoped: true,
    currentStateLo: "ໃຊ້ຟອມຮູບແບບ admin ໃນພອຣ໌ທັລ",
    currentStateEn: "Uses the admin-style form inside the portal.",
    nextStepLo: "ກວດ browser smoke test ດ້ວຍບັນຊີບໍລິສັດຈິງ",
    nextStepEn: "Browser-smoke with a real company account.",
  },
  {
    id: "quota-sales-plan-create",
    portalRoute: "/quota-management/create-sales-plan",
    routePatterns: ["/quota-management/create-sales-plan"],
    adminRoute: "/quota-management/create-sales-plan",
    labelLo: "ຂໍແຜນຈຳໜ່າຍ",
    labelEn: "Sales Plan Request",
    status: "admin_parity",
    companyScoped: true,
    currentStateLo: "ໃຊ້ຟອມຮູບແບບ admin ໃນພອຣ໌ທັລ",
    currentStateEn: "Uses the admin-style form inside the portal.",
    nextStepLo: "ກວດ field ທີ່ຕ້ອງລັອກຕາມບໍລິສັດ",
    nextStepEn: "Verify fields that must be locked to the signed-in company.",
  },
  {
    id: "resource-calculation",
    portalRoute: "/resource-calculation",
    routePatterns: [
      "/resource-calculation",
      "/resource-calculation/:id",
      "/resource-calculation/:id/document",
    ],
    adminRoute: "/resource-calculation",
    labelLo: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    labelEn: "Resource Calculation",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງຄຳນວນ, QR, ແລະ ສະຖານະຂອງບໍລິສັດ",
    currentStateEn: "Shows company calculations, QR payment, and status.",
    nextStepLo: "ຍົກລະດັບ detail page ໃຫ້ໃກ້ admin ຫຼາຍຂຶ້ນແບບ company-only",
    nextStepEn: "Bring the detail view closer to admin parity, company-only.",
  },
  {
    id: "resource-calculation-create",
    portalRoute: "/resource-calculation/create",
    routePatterns: ["/resource-calculation/create"],
    adminRoute: "/resource-calculation/create",
    labelLo: "ຂໍຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    labelEn: "Create Resource Calculation",
    status: "admin_parity",
    companyScoped: true,
    currentStateLo: "ໃຊ້ຟອມຮູບແບບ admin ໃນພອຣ໌ທັລ",
    currentStateEn: "Uses the admin-style create form inside the portal.",
    nextStepLo: "ກວດ OCR, upload, ແລະ TaxRIS smoke test",
    nextStepEn: "Smoke-test OCR, upload, and TaxRIS handoff.",
  },
  {
    id: "sales-declaration",
    portalRoute: "/sales-declaration",
    routePatterns: ["/sales-declaration"],
    adminRoute: "/sales-declaration",
    labelLo: "ການແຈ້ງຈຳໜ່າຍ",
    labelEn: "Sales Declaration",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງລາຍການແຈ້ງຈຳໜ່າຍຂອງບໍລິສັດ",
    currentStateEn: "Shows the company's sales declarations.",
    nextStepLo: "ກວດ create/detail route smoke test ດ້ວຍແຜນຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ",
    nextStepEn: "Smoke-test create/detail routes with an approved sales plan.",
  },
  {
    id: "sales-declaration-create-detail",
    portalRoute: "/sales-declaration/create",
    routePatterns: ["/sales-declaration/create", "/sales-declaration/:id"],
    adminRoute: "/sales-declaration/create",
    labelLo: "ສ້າງ/ເບິ່ງແຈ້ງຈຳໜ່າຍ",
    labelEn: "Create/View Sales Declaration",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ເປີດ form ສ້າງ ຫຼື workflow/detail ຂອງບໍລິສັດໃນພອຣ໌ທັລ",
    currentStateEn: "Opens the company create form or workflow/detail state in the portal.",
    nextStepLo: "ຕ້ອງເລືອກແຜນຈຳໜ່າຍທີ່ approved ກ່ອນ submit",
    nextStepEn: "Requires an approved sales plan before submit.",
  },
  {
    id: "e-permit",
    portalRoute: "/e-permit",
    routePatterns: ["/e-permit", "/e-permit/:id", "/e-permit/:id/document"],
    adminRoute: "/e-permit",
    labelLo: "ການເຄື່ອນຍ້າຍແຮ່ທາດ",
    labelEn: "Mineral Movement E-Permit",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງໃບອະນຸຍາດ ແລະ ເອກະສານຂອງບໍລິສັດ",
    currentStateEn: "Shows company permits and documents.",
    nextStepLo: "ກວດ approval, payment, ແລະ document parity",
    nextStepEn: "Check approval, payment, and document parity.",
  },
  {
    id: "tax-declaration",
    portalRoute: "/tax-declaration",
    routePatterns: ["/tax-declaration"],
    adminRoute: "/tax-declaration",
    labelLo: "ການແຈ້ງພາສີ",
    labelEn: "Tax Declaration",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງການແຈ້ງພາສີຂອງບໍລິສັດ",
    currentStateEn: "Shows company tax declarations.",
    nextStepLo: "ກວດວ່າຂໍ້ມູນມາຈາກບໍລິສັດປັດຈຸບັນເທົ່ານັ້ນ",
    nextStepEn: "Verify data is limited to the current company.",
  },
  {
    id: "transport-manifest",
    portalRoute: "/transport-manifest",
    routePatterns: ["/transport-manifest"],
    adminRoute: "/transport-manifest",
    labelLo: "ໃບຂົນສົ່ງແຮ່ທາດ",
    labelEn: "Transport Manifest",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງ manifest ຂອງບໍລິສັດ",
    currentStateEn: "Shows company transport manifests.",
    nextStepLo: "ເພີ່ມ create/detail parity ຈາກ admin ຖ້າບໍລິສັດຕ້ອງສ້າງເອງ",
    nextStepEn: "Add create/detail parity if companies should create manifests.",
  },
  {
    id: "mineral-ledger",
    portalRoute: "/mineral-ledger",
    routePatterns: ["/mineral-ledger", "/mineral-ledger/company"],
    adminRoute: "/mineral-ledger",
    labelLo: "ບັນຊີແຮ່ທາດ",
    labelEn: "Mineral Ledger",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "redirect ໄປລາຍລະອຽດ ledger ຂອງບໍລິສັດ",
    currentStateEn: "Redirects to the company's own ledger detail.",
    nextStepLo: "ກວດ inventory ແລະ stockyard linkage",
    nextStepEn: "Verify inventory and stockyard linkage.",
  },
  {
    id: "stockyard",
    portalRoute: "/stockyard",
    routePatterns: ["/stockyard"],
    adminRoute: "/stockyard",
    labelLo: "ລານພັກແຮ່ທາດ",
    labelEn: "Stockyard",
    status: "company_scoped",
    companyScoped: true,
    currentStateLo: "ສະແດງລານພັກແຮ່ທາດຂອງບໍລິສັດ",
    currentStateEn: "Shows company stockyards.",
    nextStepLo: "ກວດ deduction ຈາກ manifest ແລະ ledger activity",
    nextStepEn: "Verify deduction from manifest and ledger activity.",
  },
];

function patternToRegExp(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/:id/g, "[^/]+");
  return new RegExp(`^${escaped}/?$`);
}

export function getPortalWorkflowNotice(
  pathname: string,
): CompanyWorkflowParity | null {
  const cleanPath = pathname.split("?")[0]?.split("#")[0] || "/";
  return (
    COMPANY_WORKFLOW_PARITY.find((workflow) =>
      workflow.routePatterns.some((pattern) =>
        patternToRegExp(pattern).test(cleanPath),
      ),
    ) ?? null
  );
}
