# Portal admin-app ↔ Admin parity gap analysis — 2026-06-26

Scope: `mts-portal-v3/admin-app/src/pages/*` (the Wouter SPA mounted inside the
Next.js portal, `@admin` → `admin-app/src`) compared page-by-page against
`mts-admin-v3/src/pages/*`. Built from a 46-agent automated audit (line counts +
audience + missing deps + port mode + effort/risk).

## Porting model (learned from already-ported pages)

A port = copy the admin page → rewrite imports `@/`→`@admin/` → **also port any
supporting components/hooks/lib that don't yet exist** under `admin-app/src`
(portal is missing ~26 of them). Some pages are deliberately **trimmed
read-only / company-scoped** for company users (e.g. StockYard dropped its
edit/delete mutations). The portal admin-app serves BOTH:
- **company/operator** accounts → `CompanyShell`
- **government/internal** roles → MoF `Layout`
…gated by `RoutePermissionGuard` + `moduleConfig`.

**Verification gate:** `next build` has `typescript.ignoreBuildErrors:true` and
`type-check` excludes `admin-app/**`, so a port must be validated with a
dedicated `tsc --noEmit` scoped to admin-app + a build + live preview.

## Critical finding — "looks like a stub" ≠ "is broken"

Several portal pages that *look* like minimal stubs are actually **deliberate,
correct, company-scoped, real-API** versions. Blindly copying the admin version
over them would **regress live data → mock** or **leak other companies' data to
company accounts**. These must be LEFT ALONE.

---

## Category 1 — KEEP AS-IS (no work; portal version is correct or superior) — 13 pages

| Page | Why leave it |
|---|---|
| MachineryTrackingPage | Portal = live `/api/companies/:id/vehicles`; admin = static mock → copy regresses |
| WeighbridgeIntegrationPage | Portal = live `/api/weighbridge/records`; admin = mock |
| IoTDevicesPage | Portal = live `/api/iot/devices`; admin = mock + leaks IP/firmware |
| CompanyWalletPage | Portal = real `/api/wallet/*` single-company; admin = localStorage multi-company (DB-first violation) |
| QuotaManagementPage | Portal = complete company-scoped reimpl; admin = 14.5k officer CRUD (not needed for companies) |
| InventoryPage | Portal = company-scoped ledger trim, complete |
| LicensesPage | Portal = company-scoped read-only port, complete |
| MineralQualityPage | Portal = company submission+history variant, complete |
| HeavyMachineryPage | Portal = company self-service trim, correct |
| TransportManifestPage | Portal = company-scoped read-only trim (admin console is gov-only) |
| TaxDeclarationPage | Near-parity, company-scoped |
| ResourceCalculationPage | Portal = company-scoped list trim, complete |
| ChangePasswordPage | Functionally different (self-service vs reset tool) — decide intent |

## Category 2 — REAL GAPS: gov-internal stubs to port (verbatim copy + role-gate) — 23 pages

Portal currently shows a wrong/minimal `DataPage` table; admin has the rich page.
Audience is **government-internal**, so port the admin page + gate route to
gov roles (hide from company accounts). Most have 0 missing deps.

**Small (S):** AuditLogPage · CmsIntegrationPage · ConcessionDocumentPage · ESignatureApprovalPage · FinesAndPenaltiesPage · GpsIntegrationPage* · InternetStarlinkPage* · LifmisIntegrationPage*

**Medium (M):** AIKnowledgeManagementPage · CalculationDocumentPage `[+CommitmentNoticeViewer]` · CustomsOverviewPage · EPermitDocumentPage `[+movementCertFields,laoNumberWords]` · FeesServicesPage · ModuleManagementPage · OrgChartPage · OrganizationManagementPage `[+OrgEntityMasterTab,OrgPositionMasterTab]` · RoyaltyRevenuePage · SystemSettingsPage · TaxCollectionPage

**Large (L):** ApprovalWorkflowPage · FormulaManagementPage `[+PriceTargetPickerDialog,pricePresets]` · MasterDataPage `[+7 MasterTab components]` · StaffManagementPage

`* = admin page is mock-data only; ports a richer UI but no live backend yet.`
Data-safety note: aggregate revenue/tax/customs/audit/master-data pages must be
gated away from company accounts (they expose cross-company data).

## Category 3 — NUANCED: company-trim + gov top-up (bigger, higher risk) — 9 pages

Portal already has a company-scoped version; admin adds gov-officer machinery.
"Parity" = add the officer surface **behind a role gate** while preserving the
company view — NOT a wholesale overwrite.

| Page | Effort | Risk | Note |
|---|---|---|---|
| LaborManagementPage | M | low | add gov cross-company oversight behind role |
| SalesDeclarationPage | M | med | restore admin edit/delete/workflow behind `getIsAdmin` |
| ProductionMonitoringPage | L | med | add officer review+analytics behind role |
| ConcessionProjectDetailPage | M | med | gov tabs behind role |
| ConcessionFeePage | L | med | full gov dashboard for gov; keep company read-only |
| EPermitPage | L | med | `[+SignedDocumentSection,SignedPermitUploadModal,formatCertRef]` gov workflow behind role |
| CompanyManagementPage | L | high | admin = officer company-list CRUD; would clobber company detail/verify → separate route |
| ConcessionProjectPage | XL | high | 9k-line gov console behind role; keep company trim |
| ResourceCalculationDetailPage | XL | high | `[+15 deps]` incl. TaxRIS calculationStore — keep company read-only; gov workflow stays in admin |

## Category 4 — EXCLUDE (admin-only, not for portal) — 1 page

- QuickLoginManagementPage — manages system-wide login roster + credentials; super-admin only. Leave stub or drop route.

---

## Recommended execution order

1. **Batch A — Cat-2 verbatim ports (23 pages).** Highest value, lowest risk.
   Pipeline: port missing deps → copy+swap page → role-gate → `tsc`/build/preview.
2. **Batch B — Cat-3 nuanced (9 pages).** Per-page role-branching; review each.
3. Leave Cat-1 (13) and Cat-4 (1) untouched (documented above).

---

## EXECUTION LOG — 2026-06-26

**Done. `next build` passes (`✓ Compiled successfully`, 19/19 static pages).**

### Batch A — 22 verbatim gov-internal ports
Replaced 22 stub pages with the full admin UI (CalculationDocumentPage **excluded**
— had an uncommitted user edit; flagged separately). Mechanical: copy admin page →
`@/`→`@admin/`, `@assets/`→`@admin/assets/` → copy-IF-MISSING dep closure (a
deterministic Node script reached a fixpoint). Created 14 dep files (MasterTab
components, PriceTargetPickerDialog, laoNumberWords, movementCertFields, pricePresets).
Reconciliation fixes for portal-forked shared modules:
- `DateRangeFilter.tsx` — added `dateRangeToQueryParams` + `toLocalIsoDate` (used by Tax/Royalty).
- `currencyFormat.ts` — re-added `OFFICIAL_USD_LAK_RATE` static fallback (used by Fines).
- `MovementCertificate.tsx` — replaced 47-line stub with full 141-line admin version (EPermit doc).

### Batch B — 8 role-branched dual-audience pages
Pattern: keep the existing company view, add `if (!isCompanyView()) return <FooGov/>;`
at the top (helper `lib/activeRole.ts` = `isCompanyRoleKey(roleKey)`, mirrors `ActiveShell`).
Ported the full admin page as `FooPageGov.tsx` for: ConcessionProject, ConcessionProjectDetail,
ConcessionFee, Labor, ProductionMonitoring, EPermit, SalesDeclaration, CompanyManagement.
Created 6 more deps (AddressPicker, DatePickerField, SignedDocumentSection,
SignedPermitUploadModal, formatCertRef, ConcessionMapPage).

### Deviations from the original plan
- **ResourceCalculationDetailPage — NOT ported (reverted).** The full officer workflow
  needs TaxRIS-gateway / signed-doc / commitment-notice exports that the portal's
  deliberately-trimmed `calculationStore`/`ocrScanner` don't provide; porting would
  mean overwriting `calculationStore` (which `CreateResourceCalculationPage` depends on)
  — high risk. Per the analysis, the officer calc workflow stays in mts-admin-v3; the
  portal keeps its company read-only view for all roles on that route.
- **CalculationDocumentPage — skipped** (uncommitted user edit conflicts; needs a decision:
  the route `/resource-calculation/:id/document` implies the admin *document viewer*, but
  the current edit makes it a company-scoped *list*).

### Verification
- Dedicated `tsc` (jsx:react-jsx probe) → 0 missing-module/missing-export errors in all touched files.
- `next build` (real webpack pipeline) → compiles + generates pages, exit 0.
- NOT yet done: interactive role-based browser smoke test (company vs gov rendering) — recommended next.
