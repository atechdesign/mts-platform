import { useState, useEffect, lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, useRoute } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  queryClient,
  resumeProactiveRefreshIfNeeded,
  cancelProactiveRefresh,
} from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
// Lazy: React Flow (+ its CSS and the flow data files) lands in its own async
// chunk so the diagram page costs nothing until someone opens it.
const SystemFlowDiagramPage = lazy(() =>
  import("@/pages/SystemFlowDiagramPage").then((m) => ({
    default: m.SystemFlowDiagramPage,
  })),
);
import { MofDashboardScreen } from "@/pages/MofDashboardScreen";
import { ExecDashboardPage } from "@/pages/ExecDashboardPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { ResourceCalculationPage } from "@/pages/ResourceCalculationPage";
import { ResourceCalculationDetailPage } from "@/pages/ResourceCalculationDetailPage";
import { CreateResourceCalculationPage } from "@/pages/CreateResourceCalculationPage";
import { CompanyManagementPage } from "@/pages/CompanyManagementPage";
import Flow06CheckpointClearancePage from "@/pages/Flow06CheckpointClearancePage";
import { CompanyDetailPage } from "@/pages/CompanyDetailPage";
import { CalculationDocumentPage } from "@/pages/CalculationDocumentPage";
import { LoginPage } from "@/pages/LoginPage";
import { LandingPage } from "@/pages/LandingPage";
import { MasterDataPage } from "@/pages/MasterDataPage";
import { OrganizationManagementPage } from "@/pages/OrganizationManagementPage";
import { OrgChartPage } from "@/pages/OrgChartPage";
import { OrgStructurePage } from "@/pages/OrgStructurePage";

import { UserSettingsPage } from "@/pages/UserSettingsPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { ConcessionOverviewPage } from "@/pages/ConcessionOverviewPage";
import ConcessionProjectPage from "@/pages/ConcessionProjectPage";
import { CreateConcessionProjectForm } from "@/components/CreateConcessionProjectForm";
import ConcessionProjectDetailPage from "@/pages/ConcessionProjectDetailPage";
import { LicensesPage } from "@/pages/LicensesPage";
import CompanyWalletPage from "@/pages/CompanyWalletPage";
import FleetManagementPage from "@/pages/FleetManagementPage";
import { ConcessionMapPage } from "@/pages/ConcessionMapPage";
import { ProductionDashboardPage } from "@/pages/ProductionDashboardPage";
import { TransportExportDashboardPage } from "@/pages/TransportExportDashboardPage";
import { MineralSalesDeclarationPage } from "@/pages/MineralSalesDeclarationPage";
import { TransportationTrackingPage } from "@/pages/TransportationTrackingPage";
import { SalesMonitoringPage } from "@/pages/SalesMonitoringPage";
import { ExportControlPage } from "@/pages/ExportControlPage";
import { ModuleManagementPage } from "@/pages/ModuleManagementPage";
import { SystemSettingsPage } from "@/pages/SystemSettingsPage";
import { FormulaManagementPage } from "@/pages/FormulaManagementPage";
import { AIKnowledgeManagementPage } from "@/pages/AIKnowledgeManagementPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { MySignaturePage } from "@/pages/MySignaturePage";
import { ChangePasswordPage } from "@/pages/ChangePasswordPage";
import { OperationsDashboardPage } from "@/pages/OperationsDashboardPage";
import { QuotaDashboardPage } from "@/pages/QuotaDashboardPage";
import { SalesDashboardPage } from "@/pages/SalesDashboardPage";
import { QuotaManagementPage } from "@/pages/QuotaManagementPage";
import QuotaFullDetailPage from "@/pages/QuotaFullDetailPage";
import SalesPlanDetailPage from "@/pages/SalesPlanDetailPage";
import { MachineryTrackingPage } from "@/pages/MachineryTrackingPage";
import { MineralStockPage } from "@/pages/MineralStockPage";
import ShipmentTrackingPage from "@/pages/ShipmentTrackingPage";
import DomesticSalesPage from "@/pages/DomesticSalesPage";
import DemoCertificate from "@/pages/DemoCertificate";
import MineralDistributionPage from "@/pages/MineralDistributionPage";
import MineralDistributionDetailPage from "@/pages/MineralDistributionDetailPage";
import MineralPricePage from "@/pages/MineralPricePage";
import { RoyaltyRevenuePage } from "@/pages/RoyaltyRevenuePage";
import MonthlyReportPage from "@/pages/MonthlyReportPage";
// GovernmentRevenuePage removed
import { TaxCollectionPage } from "@/pages/TaxCollectionPage";
import { CustomsPage } from "@/pages/CustomsPage";
import { ExportDutyPage } from "@/pages/ExportDutyPage";
import { ImportDutyPage } from "@/pages/ImportDutyPage";
import { FeesServicesPage } from "@/pages/FeesServicesPage";
import { ConcessionFeePage } from "@/pages/ConcessionFeePage";
import { FinesAndPenaltiesPage } from "@/pages/FinesAndPenaltiesPage";
import { MineralQualityPage } from "@/pages/MineralQualityPage";
import { MineralQualityControlRequestPage } from "@/pages/MineralQualityControlRequestPage";
import { EPermitDocumentPage } from "./pages/EPermitDocumentPage";
import { ConcessionDocumentPage } from "./pages/ConcessionDocumentPage";
import { BorderGatePage } from "@/pages/BorderGatePage";
import { CheckpointInspectionPage } from "@/pages/CheckpointInspectionPage";
import { CheckpointOfficerPage } from "@/pages/CheckpointOfficerPage";
import { HeavyMachineryPage } from "@/pages/HeavyMachineryPage";
import { HeavyMachineryDetailPage } from "@/pages/HeavyMachineryDetailPage";
import CreateHeavyMachineryForm from "@/components/CreateHeavyMachineryForm";
import { IoTMonitoringPage } from "@/pages/IoTMonitoringPage";
import { PrePaidTaxPage } from "@/pages/PrePaidTaxPage";
import { InvoicingPage } from "@/pages/InvoicingPage";
import { FundManagementPage } from "@/pages/FundManagementPage";
import { DiscrepancyReportPage } from "@/pages/DiscrepancyReportPage";
import { AlertSystemPage } from "@/pages/AlertSystemPage";
import { DataIntegrationPage } from "@/pages/DataIntegrationPage";
import { AuditTrailPage } from "@/pages/AuditTrailPage";
import { AuditLogPage } from "@/pages/AuditLogPage";
import DeduplicationPage from "@/pages/DeduplicationPage";
import { StaffManagementPage } from "@/pages/StaffManagementPage";
import { LaborManagementPage } from "@/pages/LaborManagementPage";
import { QuickLoginManagementPage } from "@/pages/QuickLoginManagementPage";

import { MiningPlanDashboardPage } from "@/pages/MiningPlanDashboardPage";
import { MiningPlanSubmissionPage } from "@/pages/MiningPlanSubmissionPage";
import { MiningPlanApprovalPage } from "@/pages/MiningPlanApprovalPage";
import { ProductionVsPlanPage } from "@/pages/ProductionVsPlanPage";
import { ProductionMonitoringPage } from "@/pages/ProductionMonitoringPage";
import InventoryPage from "@/pages/InventoryPage";
import MineralLedgerPage from "@/pages/MineralLedgerPage";
import CompanyLedgerDetailPage from "@/pages/CompanyLedgerDetailPage";
import { SalesDeclarationPage } from "@/pages/SalesDeclarationPage";
import { SalesDeclarationDetailPage } from "@/pages/SalesDeclarationDetailPage";
import CreateSalesDeclarationForm from "@/components/CreateSalesDeclarationForm";
// AI-303 Stage 1 — cloned quality-control subsystem from the team build (:3005).
import { MineralQualityControlPage } from "@/pages/MineralQualityControlPage";
import { QualityInspectionDetailRoutePage } from "@/pages/QualityInspectionDetailRoutePage";
import { QualityResultDocumentPage } from "@/pages/QualityResultDocumentPage";
import { ServiceFeePage } from "@/pages/ServiceFeePage";
import { DigitalServiceFeePage } from "@/pages/DigitalServiceFeePage";
import { NswSyncPage } from "@/pages/NswSyncPage";
import ExportSalesPage from "@/pages/ExportSalesPage";
import ExportDeclarationPage from "@/pages/ExportDeclarationPage";
import SalesVolumePage from "@/pages/SalesVolumePage";
import MineralTransportPermitPage from "@/pages/MineralTransportPermitPage";
import MineralMovementCheckPage from "@/pages/MineralMovementCheckPage";
import IoTInfrastructurePage from "@/pages/IoTInfrastructurePage";
import TransportRequestApprovalPage from "@/pages/TransportRequestApprovalPage";
import VehicleVerificationPage from "@/pages/VehicleVerificationPage";
import PermitHistoryPage from "@/pages/PermitHistoryPage";
import CertificateGenerationPage from "@/pages/CertificateGenerationPage";
import ESignatureApprovalPage from "@/pages/ESignatureApprovalPage";
import QrCertificatePage from "@/pages/QrCertificatePage";
import CertificateVerificationPage from "@/pages/CertificateVerificationPage";
import { CmsDashboardPage } from "@/pages/CmsDashboardPage";
import { WebsiteManagementPage } from "@/pages/WebsiteManagementPage";
import { EnforcementLogPage } from "@/pages/EnforcementLogPage";
import { MasterQuotaPage } from "@/pages/MasterQuotaPage";
import { ApprovalWorkflowPage } from "@/pages/ApprovalWorkflowPage";
import DocumentTemplatesPage from "@/pages/DocumentTemplatesPage";
import CreateApprovalWorkflow from "@/pages/CreateApprovalWorkflow";
import { ApprovalManagementPage } from "@/pages/ApprovalManagementPage";
import MyWorkspacePage from "@/pages/MyWorkspacePage";
import TasksPage from "@/pages/TasksPage";
import OperationsReportPage from "@/pages/OperationsReportPage";
import { StateAssetDeptPage } from "@/pages/StateAssetDeptPage";
import { CustomsIntegrationPage } from "@/pages/CustomsIntegrationPage";
import InternetStarlinkPage from "@/pages/InternetStarlinkPage";
import { ExcelImportPage } from "@/pages/ExcelImportPage";
import { CCTVCenterPage } from "@/pages/CCTVCenterPage";
import { StockYardPage } from "@/pages/StockYardPage";
import { CreateStockyardForm } from "@/components/CreateStockyardForm";
import { CreateEmployeeForm } from "@/components/CreateEmployeeForm";
import GlobalMarketPricesPage from "@/pages/GlobalMarketPricesPage";
import DroneMonitoringPage from "@/pages/DroneMonitoringPage";
import TransportRouteTrackingPage from "@/pages/TransportRouteTrackingPage";
import IncidentReportPage from "@/pages/IncidentReportPage";
import CmsIntegrationPage from "@/pages/CmsIntegrationPage";
import LifmisIntegrationPage from "@/pages/LifmisIntegrationPage";
import { FieldGpsPage } from "@/pages/FieldGpsPage";
import { GpsIntegrationPage } from "@/pages/GpsIntegrationPage";
import { WeighbridgeIntegrationPage } from "@/pages/WeighbridgeIntegrationPage";
import { IoTDevicesPage } from "@/pages/IoTDevicesPage";
import { FieldMapsPage } from "@/pages/FieldMapsPage";
import { TransportManifestPage } from "@/pages/TransportManifestPage";
import MonitoringInspectionPage from "@/pages/MonitoringInspectionPage";
import VehicleTrackingPage from "@/pages/VehicleTrackingPage";
import { DesignSystemPage } from "@/pages/DesignSystemPage";
import { PaginationExamplePage } from "@/pages/PaginationExamplePage";
import { Layout } from "@/pages/Layout";
import { RoutePermissionGuard } from "@/components/RoutePermissionGuard";
import { TableSummaryEnhancer } from "@/components/TableSummaryEnhancer";
import { getPreferredLandingRoute, syncConfigFromApi } from "@/lib/moduleConfig";

const POST_LOGIN_REDIRECT_KEY = "mts_post_login_redirect";

// queryClient is imported from `@/lib/queryClient` — that instance has the
// 401 -> auto-refresh interceptor wired into both getQueryFn and apiRequest,
// plus the global handleAuthError on QueryCache/MutationCache. We keep ONE
// QueryClient per app so cache invalidations and the refresh chain all
// flow through the same place.

interface AuthUser {
  name: string;
  role: string;
  email: string;
}

function RedirectToQuotaManagement() {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc("/quota-management");
  }, []);
  return null;
}

function RedirectToExistingWorkflowPage({ to }: { to: string }) {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc(to);
  }, [setLoc, to]);
  return null;
}

function RedirectToMineralQualityControlList() {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc(`/mineral-quality-control${window.location.search || ""}`);
  }, [setLoc]);
  return null;
}

function RedirectToMineralQualityControlCreate() {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc(`/mineral-quality-control/create${window.location.search || ""}`);
  }, [setLoc]);
  return null;
}

function RedirectToMineralQualityControlDetail() {
  const [, params] = useRoute<{ id: string }>("/sales-declaration/:id");
  const [, setLoc] = useLocation();
  useEffect(() => {
    if (!params?.id) return;
    setLoc(
      `/mineral-quality-control/${params.id}${window.location.search || ""}`,
    );
  }, [params?.id, setLoc]);
  return null;
}

// Legacy alias — the team build (:3005) served the movement-tracking module
// at /mineral-movement-tracking; target owns it at /resource-calculation.
// Old links bounce over with the query string intact. AI-303 Stage 1.
function RedirectToResourceCalculationList() {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc(`/resource-calculation${window.location.search || ""}`);
  }, [setLoc]);
  return null;
}

function RedirectToResourceCalculationCreate() {
  const [, setLoc] = useLocation();
  useEffect(() => {
    setLoc(`/resource-calculation/create${window.location.search || ""}`);
  }, [setLoc]);
  return null;
}

function RedirectToResourceCalculationDetail() {
  const [, params] = useRoute<{ id: string }>("/mineral-movement-tracking/:id");
  const [, setLoc] = useLocation();
  useEffect(() => {
    if (!params?.id) return;
    setLoc(`/resource-calculation/${params.id}${window.location.search || ""}`);
  }, [params?.id, setLoc]);
  return null;
}

function Router() {
  const [location, setLocation] = useLocation();
  useEffect(() => {
    let cancelled = false;

    const runRedirect = async () => {
      const isRoot = location === "/" || location === "";
      if (!isRoot) return;

      try {
        const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
        if (!stored) return;

        const clearPostLoginFlag = () => {
          try {
            sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);
          } catch (err) { console.warn("[Ignored Error]", err); }
        };

        // Land on the first sidebar destination the user actually has access
        // to. getPreferredLandingRoute() prefers Overview ("/") when visible
        // and falls back to the first real menu item — matching what the
        // user sees as the top entry in the sidebar. This keeps the post-
        // login experience fluid even if an admin has hidden Overview for
        // the user's role.
        //
        // Make sure the role-permissions cache reflects the latest server
        // state before deciding — otherwise a freshly-installed account or
        // a tab whose cache hasn't synced could redirect somewhere they
        // can't actually open.
        try {
          await syncConfigFromApi();
        } catch (err) {
          console.warn("[redirect] config sync failed:", err);
        }
        if (cancelled) return;

        const landing = getPreferredLandingRoute();
        clearPostLoginFlag();
        if (landing && landing !== "/" && !cancelled) {
          setLocation(landing);
        }
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
    };

    runRedirect();
    return () => {
      cancelled = true;
    };
  }, [location, setLocation]);
  return (
    <Switch>
      {/* Full-screen public pages: rendered without Layout (no sidebar/navbar).
          /landing lets a signed-in user preview the public landing page — it
          also serves logged-out visitors at "/" (see the !user branch). */}
      <Route path="/landing" component={LandingPage} />
      {/* Document-only pages: rendered without Layout (no sidebar/navbar) */}
      <Route
        path="/resource-calculation/:id/document"
        component={CalculationDocumentPage}
      />
      <Route path="/e-permit/:id/document" component={EPermitDocumentPage} />
      <Route
        path="/concession-project/:id/document"
        component={ConcessionDocumentPage}
      />
      {/* AI-303 Stage 1 — cloned QC result document (printable, no shell). */}
      <Route
        path="/mineral-quality-control/quality/:requestId/document"
        component={QualityResultDocumentPage}
      />
      {/* All other pages wrapped in Layout */}
      <Route>
        <Layout>
          <RoutePermissionGuard>
          <Switch>
            <Route path="/demo-certificate" component={DemoCertificate} />
            <Route path="/" component={OverviewPage} />
            <Route path="/dashboard" component={MofDashboardScreen} />
            <Route
              path="/resource-calculation"
              component={ResourceCalculationPage}
            />
            <Route
              path="/resource-calculation/create"
              component={CreateResourceCalculationPage}
            />
            <Route
              path="/resource-calculation/:id"
              component={ResourceCalculationDetailPage}
            />
            {/* Legacy alias for the team build's /mineral-movement-tracking
                route — order matters: /create before /:id before the bare
                path. AI-303 Stage 1. */}
            <Route
              path="/mineral-movement-tracking/create"
              component={RedirectToResourceCalculationCreate}
            />
            <Route
              path="/mineral-movement-tracking/:id"
              component={RedirectToResourceCalculationDetail}
            />
            <Route
              path="/mineral-movement-tracking"
              component={RedirectToResourceCalculationList}
            />
            <Route
              path="/company-management/create"
              component={CompanyManagementPage}
            />
            {/* Edit route mounts CompanyManagementPage too — the page's
                isEditRoute branch renders the full-page edit form (same
                CompanyFormFields used by /create). Must come BEFORE the
                :id detail route so wouter doesn't treat "edit" as part
                of an id segment. */}
            <Route
              path="/company-management/:id/edit"
              component={CompanyManagementPage}
            />
            <Route
              path="/company-management/:id"
              component={CompanyDetailPage}
            />
            <Route
              path="/company-management"
              component={CompanyManagementPage}
            />
            <Route path="/reports" component={ReportsPage} />
            <Route
              path="/concession-project"
              component={ConcessionProjectPage}
            />
            {/* Create + Edit use the dedicated CreateConcessionProjectForm
                (new in v3) — wizard stepper + FormSection layout that
                mirrors /quota-management/create-annual. The list page
                (ConcessionProjectPage) only serves /concession-project
                now. Routes registered BEFORE /:id so wouter's path
                matcher doesn't treat "create" as a project id. */}
            <Route
              path="/concession-project/create"
              component={CreateConcessionProjectForm}
            />
            <Route
              path="/concession-project/:id/edit"
              component={CreateConcessionProjectForm}
            />
            <Route
              path="/concession-project/:id"
              component={ConcessionProjectDetailPage}
            />
            <Route path="/concession-map">{() => <ConcessionMapPage />}</Route>
            <Route path="/licenses" component={LicensesPage} />
            {/* Create/Edit routes must come BEFORE the list route so wouter
                doesn't treat "create" / "edit" as part of the route. */}
            <Route path="/labor-management/create" component={CreateEmployeeForm} />
            <Route path="/labor-management/edit/:id" component={CreateEmployeeForm} />
            <Route path="/labor-management" component={LaborManagementPage} />
            <Route path="/company-wallet" component={CompanyWalletPage} />
            <Route path="/fleet-management" component={FleetManagementPage} />
            <Route
              path="/concession-overview"
              component={ConcessionOverviewPage}
            />
            <Route
              path="/digital-map"
              component={() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/field-maps");
                }, []);
                return null;
              }}
            />
            <Route path="/production" component={ProductionDashboardPage} />
            <Route
              path="/transport-export"
              component={TransportExportDashboardPage}
            />
            <Route
              path="/mineral-sales-declaration"
              component={RedirectToQuotaManagement}
            />
            <Route
              path="/mining-plan-dashboard"
              component={MiningPlanDashboardPage}
            />
            <Route
              path="/mining-plan-submission"
              component={MiningPlanSubmissionPage}
            />
            <Route
              path="/mining-plan-approval"
              component={MiningPlanApprovalPage}
            />
            <Route
              path="/production-vs-plan"
              component={ProductionVsPlanPage}
            />
            {/* Order matters: /create must precede /:id which must precede
                the bare route so wouter matches the more specific paths
                first. /sales-declaration stays as a legacy alias for old
                bookmarks while the visible menu now owns the canonical URL. */}
            <Route
              path="/mineral-quality-control-request/:id"
              component={MineralQualityControlRequestPage}
            />
            <Route
              path="/mineral-quality-control/create"
              component={CreateSalesDeclarationForm}
            />
            {/* AI-303 Stage 1 — cloned quality-inspection detail from the
                team build (:3005). Two-segment path, so it sits before the
                single-segment /:id sales-declaration detail. */}
            <Route
              path="/mineral-quality-control/quality/:requestId"
              component={QualityInspectionDetailRoutePage}
            />
            <Route
              path="/mineral-quality-control/:id"
              component={SalesDeclarationDetailPage}
            />
            {/* AI-303 Stage 1 — list surface re-pointed to the cloned QC page.
                Target's SalesDeclaration* pages stay in tree (reachable via
                /mineral-quality-control/:id, /create and the /sales-declaration
                aliases) — additive, nothing deleted. */}
            <Route
              path="/mineral-quality-control"
              component={MineralQualityControlPage}
            />
            <Route
              path="/sales-declaration/create"
              component={RedirectToMineralQualityControlCreate}
            />
            <Route
              path="/sales-declaration/:id"
              component={RedirectToMineralQualityControlDetail}
            />
            <Route
              path="/sales-declaration"
              component={RedirectToMineralQualityControlList}
            />
            <Route
              path="/production-monitoring"
              component={ProductionMonitoringPage}
            />
            <Route path="/mineral-ledger" component={MineralLedgerPage} />
            <Route
              path="/mineral-ledger/company"
              component={CompanyLedgerDetailPage}
            />
            {/* /inventory is the legacy alias — redirect to the new ledger module */}
            <Route
              path="/inventory"
              component={() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/mineral-ledger");
                }, []);
                return null;
              }}
            />
            <Route
              path="/transportation"
              component={TransportationTrackingPage}
            />
            <Route path="/sales" component={SalesMonitoringPage} />
            <Route path="/export-control" component={ExportControlPage} />
            <Route path="/master-data" component={MasterDataPage} />
            <Route
              path="/organization"
              component={OrganizationManagementPage}
            />
            <Route path="/org-structure" component={OrgStructurePage} />
            <Route path="/org-chart" component={OrgChartPage} />
            <Route path="/staff-list" component={StaffManagementPage} />
            <Route path="/user-settings" component={UserSettingsPage} />
            <Route path="/module-management" component={ModuleManagementPage} />
            <Route
              path="/role-permissions"
              component={() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/user-settings?tab=permissions");
                }, []);
                return null;
              }}
            />
            <Route path="/system-settings" component={SystemSettingsPage} />
            <Route
              path="/formula-management"
              component={FormulaManagementPage}
            />
            <Route path="/ai-knowledge" component={AIKnowledgeManagementPage} />
            <Route path="/profile" component={ProfilePage} />
            <Route path="/my-signature" component={MySignaturePage} />
            <Route path="/change-password" component={ChangePasswordPage} />
            <Route
              path="/operations-dashboard"
              component={OperationsDashboardPage}
            />
            <Route path="/quota-dashboard" component={QuotaDashboardPage} />
            <Route path="/sales-dashboard" component={SalesDashboardPage} />
            <Route
              path="/quota-management/create-annual"
              component={QuotaManagementPage}
            />
            <Route
              path="/quota-management/create-sales-plan"
              component={QuotaManagementPage}
            />
            <Route
              path="/quota-management/create-declaration"
              component={QuotaManagementPage}
            />
            <Route
              path="/quota-management/quota-detail"
              component={QuotaFullDetailPage}
            />
            <Route
              path="/quota-management/sales-plan-detail"
              component={SalesPlanDetailPage}
            />
            <Route path="/quota-management" component={QuotaManagementPage} />
            <Route
              path="/machinery-tracking"
              component={MachineryTrackingPage}
            />
            <Route
              path="/heavy-machinery/create"
              component={CreateHeavyMachineryForm}
            />
            <Route
              path="/heavy-machinery/edit/:id"
              component={CreateHeavyMachineryForm}
            />
            <Route
              path="/heavy-machinery/:id"
              component={HeavyMachineryDetailPage}
            />
            <Route path="/heavy-machinery" component={HeavyMachineryPage} />
            <Route path="/iot-monitoring" component={IoTMonitoringPage} />
            <Route path="/vehicle-tracking" component={VehicleTrackingPage} />
            <Route path="/mineral-stock" component={MineralStockPage} />
            <Route path="/shipment-tracking" component={ShipmentTrackingPage} />
            <Route path="/domestic-sales" component={DomesticSalesPage} />
            <Route
              path="/mineral-distribution"
              component={MineralDistributionPage}
            />
            <Route
              path="/mineral-distribution/:id"
              component={MineralDistributionDetailPage}
            />
            <Route path="/mineral-price" component={MineralPricePage} />
            <Route path="/royalty-revenue" component={RoyaltyRevenuePage} />
            <Route path="/concession-fee" component={ConcessionFeePage} />
            <Route path="/fines-penalties">
              {() => <FinesAndPenaltiesPage lockedCategory="ຄ່າປັບໄຫມ" />}
            </Route>
            <Route path="/other-revenue">
              {() => <FinesAndPenaltiesPage lockedCategory="ລາຍຮັບອື່ນໆ" />}
            </Route>
            <Route path="/monthly-report" component={MonthlyReportPage} />
            <Route path="/tax-collection" component={TaxCollectionPage} />
            <Route path="/customs" component={CustomsPage} />
            <Route path="/export-duty" component={ExportDutyPage} />
            <Route path="/import-duty" component={ImportDutyPage} />
            <Route path="/fees-services">
              {() => <FeesServicesPage />}
            </Route>
            <Route path="/services">
              {() => <FeesServicesPage serviceMode />}
            </Route>
            <Route path="/mineral-quality" component={MineralQualityPage} />
            <Route path="/border-gate" component={BorderGatePage} />
            <Route
              path="/checkpoint-inspection"
              component={CheckpointInspectionPage}
            />
            <Route
              path="/checkpoint-officer"
              component={CheckpointOfficerPage}
            />
            <Route path="/pre-paid-tax" component={PrePaidTaxPage} />
            <Route path="/invoicing" component={InvoicingPage} />
            <Route path="/fund-management" component={FundManagementPage} />
            <Route
              path="/discrepancy-report"
              component={DiscrepancyReportPage}
            />
            <Route path="/alert-system" component={AlertSystemPage} />
            <Route path="/data-integration" component={DataIntegrationPage} />
            <Route path="/internet-starlink" component={InternetStarlinkPage} />
            <Route path="/gps-integration" component={GpsIntegrationPage} />
            <Route path="/weighbridge-integration" component={WeighbridgeIntegrationPage} />
            <Route path="/iot-devices" component={IoTDevicesPage} />
            <Route
              path="/customs-integration"
              component={CustomsIntegrationPage}
            />
            <Route path="/audit-trail" component={AuditTrailPage} />
            <Route path="/audit-log" component={AuditLogPage} />
            <Route path="/deduplication" component={DeduplicationPage} />
            <Route path="/staff-management" component={StaffManagementPage} />
            <Route path="/quick-login-management" component={QuickLoginManagementPage} />
            <Route path="/service-fee" component={ServiceFeePage} />
            <Route
              path="/digital-service-fee"
              component={DigitalServiceFeePage}
            />
            <Route path="/nsw-sync" component={NswSyncPage} />
            <Route path="/cms-dashboard" component={CmsDashboardPage} />
            <Route path="/website-management" component={WebsiteManagementPage} />
            <Route path="/enforcement-log" component={EnforcementLogPage} />
            <Route path="/master-quota" component={MasterQuotaPage} />
            <Route path="/approval-workflow/create" component={CreateApprovalWorkflow} />
            <Route path="/approval-workflow" component={ApprovalWorkflowPage} />
            <Route path="/document-templates" component={DocumentTemplatesPage} />
            {/* /tasks is the canonical Task surface (formerly
                /my-workspace). The legacy path is preserved as a
                redirect so saved bookmarks resolve. */}
            <Route path="/tasks" component={TasksPage} />
            <Route
              path="/my-workspace"
              component={() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/tasks");
                }, []);
                return null;
              }}
            />
            <Route
              path="/operations-report"
              component={OperationsReportPage}
            />
            <Route
              path="/approval-management"
              component={ApprovalManagementPage}
            />
            <Route path="/export-sales" component={ExportSalesPage} />
            <Route
              path="/export-declaration"
              component={ExportDeclarationPage}
            />
            <Route path="/sales-volume" component={SalesVolumePage} />
            <Route
              path="/mineral-transport-permit"
              component={MineralTransportPermitPage}
            />
            <Route
              path="/mineral-movement-check"
              component={MineralMovementCheckPage}
            />
            <Route
              path="/iot-infrastructure"
              component={IoTInfrastructurePage}
            />
            <Route
              path="/transport-request-approval"
              component={TransportRequestApprovalPage}
            />
            <Route
              path="/vehicle-verification"
              component={VehicleVerificationPage}
            />
            <Route path="/permit-history" component={PermitHistoryPage} />
            <Route
              path="/certificate-generation"
              component={CertificateGenerationPage}
            />
            <Route
              path="/e-signature-approval"
              component={ESignatureApprovalPage}
            />
            <Route path="/qr-certificate" component={QrCertificatePage} />
            <Route
              path="/certificate-verification"
              component={CertificateVerificationPage}
            />
            <Route path="/exec-dashboard" component={ExecDashboardPage} />
            <Route path="/state-asset-dept" component={StateAssetDeptPage} />
            <Route path="/excel-import" component={ExcelImportPage} />
            <Route path="/cctv-center" component={CCTVCenterPage} />
            {/* Create/Edit routes must come BEFORE /stockyard so wouter
                doesn't treat "create" / "edit" as part of a yard id. */}
            <Route path="/stockyard/create" component={CreateStockyardForm} />
            <Route path="/stockyard/edit/:id" component={CreateStockyardForm} />
            <Route path="/stockyard" component={StockYardPage} />
            <Route path="/mineral-market" component={GlobalMarketPricesPage} />
            <Route path="/drone-monitoring" component={DroneMonitoringPage} />
            <Route
              path="/transport-route-tracking"
              component={TransportRouteTrackingPage}
            />
            <Route
              path="/incident-reports"
              component={IncidentReportPage}
            />
            <Route path="/cms-integration" component={CmsIntegrationPage} />
            <Route
              path="/lifmis-integration"
              component={LifmisIntegrationPage}
            />
            <Route path="/field-gps" component={FieldGpsPage} />
            <Route path="/field-maps">{() => <ConcessionMapPage />}</Route>
            <Route path="/monitoring-inspection" component={MonitoringInspectionPage} />
            {/* Create/detail routes must come before the list route so the URL
                reflects whether the user is creating or viewing a manifest. */}
            <Route
              path="/transport-manifest/create"
              component={TransportManifestPage}
            />
            <Route
              path="/transport-manifest/:id"
              component={TransportManifestPage}
            />
            <Route
              path="/transport-manifest"
              component={TransportManifestPage}
            />
            <Route path="/design-system" component={DesignSystemPage} />
            <Route
              path="/dev/pagination-example"
              component={PaginationExamplePage}
            />
            <Route path="/workflow-v2-readiness">
              <RedirectToExistingWorkflowPage to="/resource-calculation" />
            </Route>
            <Route path="/workflow-v2-ops">
              <RedirectToExistingWorkflowPage to="/resource-calculation" />
            </Route>
            <Route path="/annual-plan-certificate-register">
              <RedirectToExistingWorkflowPage to="/approval-management?tab=quota_plan" />
            </Route>
            <Route path="/annual-plan-review">
              <RedirectToExistingWorkflowPage to="/approval-management?tab=quota_plan" />
            </Route>
            <Route path="/quality-inspection-review">
              <RedirectToExistingWorkflowPage to="/mineral-quality-control" />
            </Route>
            <Route path="/quality-inspection-execution">
              <RedirectToExistingWorkflowPage to="/mineral-quality-control" />
            </Route>
            <Route path="/workflow-monitoring">
              <RedirectToExistingWorkflowPage to="/resource-calculation" />
            </Route>
            <Route path="/checkpoint-clearance/dossier">
              {() => <Flow06CheckpointClearancePage />}
            </Route>
            <Route path="/checkpoint-clearance">
              <RedirectToExistingWorkflowPage to="/checkpoint-officer" />
            </Route>
            <Route path="/transport-movement-review">
              <RedirectToExistingWorkflowPage to="/transport-manifest" />
            </Route>
            <Route path="/system-flow">
              {() => (
                <Suspense
                  fallback={
                    <div className="flex-1 pt-[64px] min-h-screen flex items-center justify-center bg-[#f8faff] dark:bg-[#0f111a]">
                      <div className="w-8 h-8 border-[3px] border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
                    </div>
                  }
                >
                  <SystemFlowDiagramPage />
                </Suspense>
              )}
            </Route>
            <Route component={NotFound} />
          </Switch>
          </RoutePermissionGuard>
        </Layout>
      </Route>
    </Switch>
  );
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // ?reset=1 → clear stale localStorage caches and redirect to login
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("reset") === "1") {
        [
          "mts_module_config",
          "mts_menu_config",
          "mts_role_permissions",
          "mts_user_permissions",
          "mts_auth",
          "mts_refresh_token",
        ].forEach((k) => localStorage.removeItem(k)); // allowed: auth session state — must be local
        window.location.replace("/");
        return;
      }
    }
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) setUser(JSON.parse(stored));
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    setChecking(false);

    // Re-arm the proactive-refresh timer if we already have a session from
    // a previous page load. If the stored exp is already past, this kicks
    // off an immediate /api/auth/refresh so the user is back online without
    // needing to interact first.
    resumeProactiveRefreshIfNeeded();

    // Refresh cached user from server so newly-added fields (e.g. roleDisplayLao)
    // appear without forcing the user to log out. Silently no-op on 401 — the
    // existing token might be expired and the user will get redirected to login
    // by the next authenticated request anyway.
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          localStorage.setItem("mts_auth", JSON.stringify(data.user)); // allowed: auth session state — must be local
          setUser(data.user);
          window.dispatchEvent(
            new CustomEvent("mts-auth-refreshed", { detail: data.user }),
          );
        }
      })
      .catch(() => {});
  }, []);

  // Cross-tab logout sync. When `mts_auth` is removed in ANOTHER tab (storage
  // events only fire across tabs, never in the originating tab), tear down
  // local state + cancel the refresh timer and bounce to /. This avoids the
  // confusing case where tab A logs out but tab B continues running until
  // its next API call.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "mts_auth" && e.newValue === null && e.oldValue !== null) {
        cancelProactiveRefresh();
        setUser(null);
        if (typeof window !== "undefined" && window.location.pathname !== "/") {
          window.location.href = "/";
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1e1b4b] via-[#272463] to-[#312e81]">
        <div className="w-8 h-8 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <TableSummaryEnhancer />
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Switch>
              <Route path="/demo-certificate" component={DemoCertificate} />
              {/* Admin goes straight to the login page for logged-out visitors.
                  The public marketing landing now lives on the portal
                  (localhost:3000); "/" and all deep links fall through to the
                  login form below. */}
              <Route path="/login">
                <LoginPage onLogin={(u) => setUser(u)} />
              </Route>
              <Route>
                <LoginPage onLogin={(u) => setUser(u)} />
              </Route>
            </Switch>
          </WouterRouter>
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <TableSummaryEnhancer />
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
