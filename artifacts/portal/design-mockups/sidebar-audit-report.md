# MTS Admin Portal — Sidebar &amp; Architecture Audit Report

Date: 2026-05-01 (revised)
Author: Atech Design
Scope: `admin-app/` Vite SPA — `lib/moduleConfig.ts` (ALL_MENU_ITEMS) + `App.tsx` (171 routes/pages)
Goal: ระบุ broken links + จัด pages ตาม role model ที่ confirm แล้ว

---

## Confirmed Architecture &amp; Role Model

```
┌─────────────────────────────────────────────────────────────┐
│  src/app/  (Next.js App Router)                             │
│  ├── /                — Landing page (public)               │
│  ├── /register, /login — Authentication flow                │
│  └── /document/...     — Document viewer (public link)      │
└─────────────────────────────────────────────────────────────┘
                              │
                              │  POST /api/login (company credentials)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  admin-app/  (Vite + Wouter SPA)  ←─ post-login portal      │
│                                                             │
│  Audience: บริษัทที่ผ่านการ register/login เท่านั้น          │
│  Purpose:  Self-service company portal — manage own data,   │
│            submit reports, verify info, track licenses      │
└─────────────────────────────────────────────────────────────┘
```

ผลกระทบสำคัญ — ชื่อ `admin-app/` เป็น misnomer ไม่ใช่ government admin แต่เป็น **company self-service portal** ใน iteration ถัดไปควร rename เป็น `portal-app/` หรือ `company-portal/` เพื่อลด confusion ของทีม dev

---

## Section 1 — Broken Menu Routes (URGENT)

Menu link มีอยู่ แต่ App.tsx ไม่มี matching `<Route>` คลิกแล้วตก fallback `NotFound`

| # | Menu (Lao) | Menu Route | สาเหตุ | ข้อเสนอแก้ไข |
|---|---|---|---|---|
| 1 | ລາຍຮັບລັດຖະບານ (ພາບລວມ) | `/government-revenue` | Government-only feature ที่ลบไปแล้ว (มี comment `// GovernmentRevenuePage removed`) | **ลบ menu item นี้ทิ้ง** — ไม่ควรอยู่ใน company portal |
| 2 | ລະບົບແຈ້ງເຕືອນ | `/alarm` | Naming mismatch กับ `/alert-system` | เพิ่ม alias `"/alarm": "/alert-system"` ใน `MENU_ROUTE_ALIASES` หรือเปลี่ยน menu route เป็น `/alert-system` |

แก้ทั้งสองรายการนี้ใช้เวลาไม่ถึง 5 นาที — ROI สูงสุด

---

## Section 2 — Page Categorization (171 pages)

จัด pages ทั้งหมดในรูปแบบ role-fit analysis บนสมมติฐานว่า portal นี้สำหรับบริษัท

### กลุ่ม A — Company-relevant (KEEP, ~80 pages)

หน้าที่ตรงกับ use case ของบริษัทตาม role model ใหม่ พร้อม implement ต่อได้เลย

```
Authentication & Profile (universal):
  LoginPage, ChangePasswordPage, ProfilePage, UnauthorizedPage, not-found, Layout

Dashboards (own data):
  OverviewPage, ProductionDashboardPage, QuotaDashboardPage, SalesDashboardPage,
  MiningPlanDashboardPage, TransportExportDashboardPage, ConcessionOverviewPage,
  OperationsDashboardPage

Company Identity:
  CompanyManagementPage, CompanyDetailPage, CompanyWalletPage, ContractManagementPage

Concession & Licensing (own):
  ConcessionProjectPage, ConcessionFeePage, ConcessionDocumentPage,
  LicensesPage, MiningLicensePage, EPermitPage, EPermitDocumentPage, PermitHistoryPage

Resource Calculation (own submission):
  ResourceCalculationPage, ResourceCalculationDetailPage,
  CreateResourceCalculationPage, CalculationDocumentPage

Mining Plan (own):
  MiningPlanSubmissionPage, ProductionMonitoringPage, ProductionVsPlanPage

Sales & Distribution (self-report):
  SalesMonitoringPage, SalesDeclarationPage, SalesVolumePage,
  MineralSalesDeclarationPage, MineralDistributionPage, MineralDistributionDetailPage,
  DomesticSalesPage, ExportSalesPage, ExportTrackingPage

Stockpile (own):
  MineralStockPage, StockpileManagementPage, StockYardPage

Transport & Logistics (own ops):
  TransportationTrackingPage, TransportRoutesPage, TransportManifestPage,
  MineralTransportPermitPage, ShipmentTrackingPage, FleetManagementPage,
  VehicleTrackingPage, MachineryTrackingPage, HeavyMachineryPage

Quality & Compliance (self-report):
  MineralQualityPage, IncidentReportPage

Certificate (own):
  CertificateVerificationPage, QrCertificatePage, ESignatureApprovalPage

Field Ops (own):
  FieldGpsPage, FieldMapsPage, MineMapPage, DigitalMapPage

IoT (own infra):
  IoTMonitoringPage, IoTDevicesPage, IoTInfrastructurePage

Workforce (own HR):
  StaffManagementPage, LaborManagementPage, EmployeeDataPage,
  EmploymentDocumentsPage, ForeignWorkersPage, WorkforcePlanningPage

Org (own):
  OrgChartPage, OrgStructurePage

Reports (own):
  ReportsPage, MonthlyReportPage, AlertSystemPage

Reference (read-only):
  GlobalMarketPricesPage, MineralPricePage

Quota (own allocation):
  QuotaManagementPage

Misc:
  AnalyticsAIPage (own analytics), DemoCertificate (public demo), InvoicingPage
```

### กลุ่ม B — Government-only (DEPRECATE/MOVE, ~30 pages)

หน้าที่ทำหน้าที่ของ government/regulator ไม่ควรอยู่ใน company portal เพราะ
1) บริษัทไม่ควรเห็น (ความปลอดภัยข้อมูล multi-company), 2) ไม่ตรงกับ mental model ของ user

```
Ministry / Executive (multi-company aggregate):
  MofDashboardScreen          — Ministry of Finance dashboard
  ExecDashboardPage           — Executive overview ข้ามหลายบริษัท
  CmsDashboardPage            — Customs Management Service dashboard
  RevenueOverviewPage         — Government revenue total
  FeesOverviewPage            — Government fees total
  CustomsOverviewPage         — Customs department overview
  TaxOverviewPage             — Government tax total
  StateAssetDeptPage          — State Asset Department

Tax/Revenue Collection (Government collects):
  TaxCollectionPage, FundManagementPage

Customs & Border (Government enforcement):
  CustomsPage, BorderGatePage, CheckpointInspectionPage,
  CheckpointOfficerPage, ExportControlPage, ExportCheckpointsPage

Compliance & Enforcement:
  EnforcementLogPage, DiscrepancyReportPage

Government Approval (gov approves company submissions):
  MiningPlanApprovalPage, ApprovalWorkflowPage,
  TransportRequestApprovalPage, MasterQuotaPage,
  FormulaManagementPage     — Government sets formulas

Government Integrations:
  CmsIntegrationPage          — Customs system
  LifmisIntegrationPage       — LIFMIS (Lao Info Financial Mgmt System)
  NswSyncPage                 — National Single Window

Sub-sections (in pages/sections/) — ใช้แค่บน gov dashboards:
  MinistryOfFinanceDashboardSection, ExecutiveDashboardSection,
  ProvinceRevenueMapSection, MineralRevenueBreakdownSection,
  EfficiencyRankingSection, RevenueByMineralTypeSection,
  RevenueSummarySection, OverviewQuotaRevenueSection,
  OverviewViolationPenaltySection, FinancialDashboardSection
```

ข้อเสนอ: deprecate ทั้งหมด หรือย้ายไปยัง gov portal แยก หากมีแผนสร้างในอนาคต

### กลุ่ม C — System Admin (ROLE-GATE, ~10 pages)

หน้าสำหรับ super-admin ของบริษัท (เช่น CEO/CTO) ไม่ใช่ user ทั่วไปในบริษัท ควร gate ด้วย role permission ไม่แสดงใน sidebar default

```
User & Role Mgmt:
  UserSettingsPage, RolePermissionsPage, QuickLoginManagementPage

System Config:
  ModuleManagementPage, SystemSettingsPage, MasterDataPage,
  OrganizationManagementPage

Audit:
  AuditLogPage, AuditTrailPage, DeduplicationPage

AI/Knowledge:
  AIKnowledgeManagementPage
```

### กลุ่ม D — Ambiguous (NEEDS BUSINESS DECISION, ~30 pages)

หน้าที่ทั้ง company และ government อาจใช้คนละมุม ต้อง confirm ผ่าน workshop กับ PM ก่อนตัดสินใจ

| Page | มุมบริษัท | มุม Government | ข้อเสนอ |
|---|---|---|---|
| RoyaltyRevenuePage | ดู royalty ที่ตัวเองจ่าย | รวม royalty ทุกบริษัท | แยก 2 view ด้วย role |
| FinesAndPenaltiesPage | ดูค่าปรับของตัวเอง | จัดการค่าปรับทุกบริษัท | บริษัท: read-only own |
| IncomeTaxPage / ProfitTaxPage / VatTaxPage / PrePaidTaxPage | filing/payment ของตน | collection อ้านบริษัท | บริษัทใช้ filing only |
| ExportDutyPage / ImportDutyPage | ค่าธรรมเนียมที่จ่าย | ค่าธรรมเนียมที่เก็บ | บริษัท: own payments |
| ServiceFeePage / DigitalServiceFeePage / FeesServicesPage | ค่าบริการที่จ่าย | ค่าบริการที่เก็บ | บริษัท: own only |
| ExportDeclarationPage | ยื่น declaration | review declaration | บริษัทยื่นเอง |
| ConcessionMapPage | แผนที่ concession ของตัวเอง | แผนที่ทุก concession | บริษัท: filtered |
| VehicleVerificationPage | verify vehicle ของตัวเอง | inspect vehicle | บริษัทดูเอง |
| MineralMovementCheckPage | ดูการเคลื่อนย้ายของตัวเอง | check ทุกการเคลื่อนย้าย | filtered |
| RouteLockingPage | route lock setup | gov-imposed locks | สำคัญ — ต้องชี้ชัด |
| GpsIntegrationPage / WeighbridgeIntegrationPage | setup company integrations | gov data ingestion | บริษัท setup own |
| CCTVCenterPage / DroneMonitoringPage | own surveillance | gov surveillance | บริษัท: own only |
| InternetStarlinkPage | own connectivity | gov ISP overview | บริษัท: own |
| ExcelImportPage | import own data | data ingestion | บริษัทใช้ |
| CertificateGenerationPage | request certs | issue certs | บริษัท: request only |
| PaymentTrackingPage | track own payments | track all | filtered own |

### กลุ่ม E — Internal/Dev (DELETE or HIDE, ~3 pages)

```
DesignSystemPage    — internal dev tool, hide behind dev flag
GenericModulePage   — placeholder, remove
```

---

## Section 3 — Sidebar Coverage Gap

ปัจจุบัน `ALL_MENU_ITEMS` ใน `moduleConfig.ts` มี 50 items ครอบคลุม pages แค่ ~30%
ของ 171 pages ส่วนใหญ่ของ orphan pages (pages ที่ไม่อยู่ใน menu) เกิดจาก 2 สาเหตุ

ก. หน้าที่อยู่ในกลุ่ม B (Government) ถูกใส่ route ไว้ในอดีตแต่ไม่อยู่ใน menu — ดี ตามที่ควรเป็นใน company portal context

ข. หน้าที่อยู่ในกลุ่ม A (Company-relevant) แต่ไม่มี menu link — เช่น
- `MiningPlanSubmissionPage`, `ProductionVsPlanPage`, `MonthlyReportPage`,
  `SalesDeclarationPage`, `SalesVolumePage`, `ExportSalesPage`,
  `DomesticSalesPage`, `MineralDistributionPage`, `MineralPricePage`,
  `RoyaltyRevenuePage`, `MonthlyReportPage`, `CertificateGenerationPage`,
  `CertificateVerificationPage`, `QrCertificatePage`, `EmployeeDataPage`,
  `WorkforcePlanningPage`, `ForeignWorkersPage`, `ContractManagementPage`,
  `EnforcementLogPage`, `MineMapPage`, `OrgStructurePage`,
  `IoTInfrastructurePage`, `AuditTrailPage`

หน้าเหล่านี้ควรเพิ่มเข้า menu ใหม่ตาม group structure ที่ปรับปรุงแล้ว

---

## Section 4 — Recommended Action Plan

ลำดับความสำคัญ ROI/cost ratio

ลำดับที่ 1 (วันนี้, 30 นาที) แก้ broken routes 2 รายการในตาราง §1 — ลบ `/government-revenue` ทิ้ง และเพิ่ม alias `/alarm` → `/alert-system`

ลำดับที่ 2 (sprint นี้, 1–2 วัน) สร้าง `ModuleScaffoldStub` แทน `EmptyModuleStub` — render เป็น list/detail skeleton พร้อม placeholder ตาม module name แก้ปัญหา "หน้าว่าง" สำหรับหน้ากลุ่ม A พร้อมกัน

ลำดับที่ 3 (1 sprint) ทำ pruning workshop กับ PM/stakeholder ตัดสินใจ
- หน้ากลุ่ม B (Government, ~30 pages): ตัดสินใจ deprecate / ย้าย / เก็บไว้แต่ซ่อน
- หน้ากลุ่ม D (Ambiguous, ~30 pages): ชี้ชัดตำแหน่งของแต่ละหน้า
- ปรับ `ALL_MENU_ITEMS` ให้ครอบคลุมเฉพาะหน้ากลุ่ม A พร้อม group structure ใหม่
- เพิ่ม role-gate สำหรับ system admin (กลุ่ม C)

ลำดับที่ 4 (parallel) implement companyVerify ใน CompanyManagementPage ตาม mockup — เป็นกรณีนำร่องของการ replace EmptyModuleStub ด้วย real implementation จะใช้เป็น pattern reference สำหรับหน้าอื่นๆ ในกลุ่ม A

ลำดับที่ 5 (long term) deprecate `src/app/(backoffice)/` — เพราะใน new architecture, post-login experience ทั้งหมดอยู่ที่ admin-app แล้ว หน้า `/(backoffice)/dashboard`, `/(backoffice)/profile`, `/(backoffice)/companyVerify`, `/(backoffice)/digitalMap`, `/(backoffice)/report/custom` ฯลฯ ทับซ้อนกับ admin-app pages ต้องตัดสินใจว่าจะใช้ตัวไหน — แนะนำ keep admin-app, deprecate (backoffice) เพราะ admin-app มี features รองรับครบกว่า

---

## Section 5 — Naming &amp; Refactor Concerns

ก. โฟลเดอร์ `admin-app/` ตั้งชื่อผิดเพราะไม่ใช่ admin จริง — ควร rename เป็น `portal-app/` หรือ `company-portal/` ใน sprint refactor

ข. URL path `/admin/*` ก็เช่นกัน — ผู้ใช้บริษัทเห็น URL ขึ้นต้น `/admin/` จะเข้าใจผิดว่าเป็นพื้นที่ของ admin staff ต้องเปลี่ยนเป็น `/portal/*` หรือ `/dashboard/*` หรือ `/app/*` ทำคู่กับการ rename folder

ค. `@admin/` import alias ใน `tsconfig`/`vite.config` ก็ต้องเปลี่ยนตาม

trade-off: rename เหล่านี้กระทบ commit history และ external links แต่ confusion จะหาย ทางเลือกคือ keep ชื่อเดิมแต่เพิ่ม code comment ทุกที่ — ทางนี้ขัดกับหลัก self-documenting code แนะนำให้ rename ครั้งเดียวให้จบ

---

## Appendix — Working Aliases (Reference)

ตรวจแล้วว่าใช้งานได้ปกติ ไม่ต้องแก้:

```ts
// admin-app/src/lib/moduleConfig.ts:572
const MENU_ROUTE_ALIASES = {
  "/digital-map": "/field-maps",                  // ✓
  "/mineral-sales-declaration": "/quota-management", // ✓
  "/role-permissions": "/user-settings",          // ✓
  "/royalty-revenue": "/royalty-calculation",     // ✓
  "/org-structure": "/organization",              // ✓
};
const NAVIGABLE_ROUTE_ALIASES = {
  "/royalty-calculation": "/royalty-revenue",     // ✓
};
```

## Appendix — File References

```
src/app/                                     Landing page + register/login (Next.js)
src/app/(backoffice)/                        Legacy company portal — แนะนำ deprecate
admin-app/                                   Company portal (post-login) — Vite SPA
admin-app/src/lib/moduleConfig.ts:175        ALL_MENU_ITEMS array (50 items)
admin-app/src/lib/moduleConfig.ts:572        MENU_ROUTE_ALIASES
admin-app/src/App.tsx:230                    Router with 171 Route entries
admin-app/src/components/EmptyModuleStub     Placeholder component to replace
admin-app/src/pages/sections/                Sub-section components (mostly gov-related)
```
