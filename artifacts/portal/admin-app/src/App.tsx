// ─── Silence known Wouter ↔ Next.js 15 incompatibility ───────────────────
// Wouter 3.3.5's `useBrowserLocation` schedules a state update inside
// `useInsertionEffect` when it dispatches the popstate event. React 18+
// flags this with the warning:
//   "useInsertionEffect must not schedule updates."
//
// The warning is harmless — routing still works correctly — but Next.js's
// dev overlay intercepts console.error and ticks the error counter on
// EVERY navigation (we were seeing 438 errors after a few clicks). That
// makes the badge look catastrophic and drowns out real errors.
//
// This guard runs once on module load and filters ONLY this specific
// warning. All other console.error calls pass through untouched.
//
// Remove this block once Wouter publishes a fix (tracked in
// https://github.com/molefrog/wouter — search "useInsertionEffect").
if (typeof window !== "undefined") {
  const __origError = console.error;
  console.error = (...args: unknown[]) => {
    const first = args[0];
    if (
      typeof first === "string" &&
      first.includes("useInsertionEffect must not schedule updates")
    ) {
      return;
    }
    __origError(...args);
  };
}

import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import {
  QueryClient,
  QueryClientProvider,
  useIsFetching,
  keepPreviousData,
} from "@tanstack/react-query";
import { Toaster } from "@admin/components/ui/toaster";
import { TooltipProvider } from "@admin/components/ui/tooltip";
import { LoadingJsonOverlay } from "@admin/components/LoadingJsonOverlay";
import NotFound from "@admin/pages/not-found";
import FeatureComingSoonPage from "@admin/pages/FeatureComingSoonPage";
import { MofDashboardScreen } from "@admin/pages/MofDashboardScreen";
import { OverviewPage } from "@admin/pages/OverviewPage";
import { ResourceCalculationPage } from "@admin/pages/ResourceCalculationPage";
import TransportMovementRequestPage from "@admin/pages/TransportMovementRequestPage";
import { ResourceCalculationDetailPage } from "@admin/pages/ResourceCalculationDetailPage";
import { CreateResourceCalculationPage } from "@admin/pages/CreateResourceCalculationPage";
import { CompanyManagementPage } from "@admin/pages/CompanyManagementPage";
import { CompanyDetailPage } from "@admin/pages/CompanyDetailPage";
import { CompanyVerifyWizard } from "@admin/features/companyVerify/CompanyVerifyWizard";
import { CalculationDocumentPage } from "@admin/pages/CalculationDocumentPage";
import { LoginPage } from "@admin/pages/LoginPage";
import { MasterDataPage } from "@admin/pages/MasterDataPage";
import { OrganizationManagementPage } from "@admin/pages/OrganizationManagementPage";
import { OrgChartPage } from "@admin/pages/OrgChartPage";

import { UserSettingsPage } from "@admin/pages/UserSettingsPage";
import { ReportsPage } from "@admin/pages/ReportsPage";
import ConcessionProjectPage from "@admin/pages/ConcessionProjectPage";
import { CreateConcessionProjectForm } from "@admin/components/CreateConcessionProjectForm";
import ConcessionProjectDetailPage from "@admin/pages/ConcessionProjectDetailPage";
import { LicensesPage } from "@admin/pages/LicensesPage";
import { CompanyTrackingPage } from "@admin/pages/CompanyTrackingPage";
import CompanyWalletPage from "@admin/pages/CompanyWalletPage";
import { ModuleManagementPage } from "@admin/pages/ModuleManagementPage";
import { SystemSettingsPage } from "@admin/pages/SystemSettingsPage";
import { FormulaManagementPage } from "@admin/pages/FormulaManagementPage";
import { AIKnowledgeManagementPage } from "@admin/pages/AIKnowledgeManagementPage";
import { ProfilePage } from "@admin/pages/ProfilePage";
import { MySignaturePage } from "@admin/pages/MySignaturePage";
import { ChangePasswordPage } from "@admin/pages/ChangePasswordPage";
import { QuotaManagementPage } from "@admin/pages/QuotaManagementPage";
import QuotaFullDetailPage from "@admin/pages/QuotaFullDetailPage";
import CreateAnnualQuotaForm from "@admin/components/CreateAnnualQuotaForm";
import CreateSalesPlanForm from "@admin/components/CreateSalesPlanForm";
import { ProductionMonitoringPage } from "@admin/pages/ProductionMonitoringPage";
import InventoryPage from "@admin/pages/InventoryPage";
import MineralLedgerPage from "@admin/pages/MineralLedgerPage";
import MineralLedgerRedirect from "@admin/pages/MineralLedgerRedirect";
import CompanyLedgerDetailPage from "@admin/pages/CompanyLedgerDetailPage";
import { SalesDeclarationPage } from "@admin/pages/SalesDeclarationPage";
import { MineralQualityControlPage } from "@admin/pages/MineralQualityControlPage";
import { MachineryTrackingPage } from "@admin/pages/MachineryTrackingPage";
import VehicleLicensesPage from "@admin/pages/VehicleLicensesPage";
import TransportUsageReportPage from "@admin/pages/TransportUsageReportPage";
import TransportQueuePage from "@admin/pages/TransportQueuePage";
import DemoCertificate from "@admin/pages/DemoCertificate";
import { RoyaltyRevenuePage } from "@admin/pages/RoyaltyRevenuePage";
// GovernmentRevenuePage removed
import { CustomsOverviewPage } from "@admin/pages/CustomsOverviewPage";
import { TaxCollectionPage } from "@admin/pages/TaxCollectionPage";
import { FeesServicesPage } from "@admin/pages/FeesServicesPage";
import { ConcessionFeePage } from "@admin/pages/ConcessionFeePage";
import { FinesAndPenaltiesPage } from "@admin/pages/FinesAndPenaltiesPage";
import { EPermitPage } from "@admin/pages/EPermitPage";
import { EPermitDetailPage } from "@admin/pages/EPermitDetailPage";
import { EPermitDocumentPage } from "./pages/EPermitDocumentPage";
import { ConcessionDocumentPage } from "./pages/ConcessionDocumentPage";
// CheckpointOfficerPage removed (2026-05): see moduleConfig.ts note.
import { HeavyMachineryPage } from "@admin/pages/HeavyMachineryPage";
import CreateHeavyMachineryForm from "@admin/components/CreateHeavyMachineryForm";
// IoTMonitoringPage removed (2026-05): see moduleConfig.ts note.
import { AuditLogPage } from "@admin/pages/AuditLogPage";
import { StaffManagementPage } from "@admin/pages/StaffManagementPage";
import { LaborManagementPage } from "@admin/pages/LaborManagementPage";
import { QuickLoginManagementPage } from "@admin/pages/QuickLoginManagementPage";

import ESignatureApprovalPage from "@admin/pages/ESignatureApprovalPage";
import { ApprovalWorkflowPage } from "@admin/pages/ApprovalWorkflowPage";
import InternetStarlinkPage from "@admin/pages/InternetStarlinkPage";
// CCTVCenterPage removed (2026-05): see moduleConfig.ts note.
import { StockYardPage } from "@admin/pages/StockYardPage";
// GlobalMarketPricesPage removed (2026-05): see moduleConfig.ts note.
// DroneMonitoringPage removed (2026-05): see moduleConfig.ts note.
// IncidentReportPage removed (2026-05): see moduleConfig.ts note.
import CmsIntegrationPage from "@admin/pages/CmsIntegrationPage";
import LifmisIntegrationPage from "@admin/pages/LifmisIntegrationPage";
import { GpsIntegrationPage } from "@admin/pages/GpsIntegrationPage";
import { WeighbridgeIntegrationPage } from "@admin/pages/WeighbridgeIntegrationPage";
import { IoTDevicesPage } from "@admin/pages/IoTDevicesPage";
import { ConcessionMapPage } from "@admin/pages/ConcessionMapPage";
import { TaxDeclarationPage } from "@admin/pages/TaxDeclarationPage";
import { TransportManifestPage } from "@admin/pages/TransportManifestPage";
import { Layout } from "@admin/pages/Layout";
import { CompanyShell } from "@admin/company/CompanyShell";
import { RoutePermissionGuard } from "@admin/components/RoutePermissionGuard";
import { TableSummaryEnhancer } from "@admin/components/TableSummaryEnhancer";
import { PageErrorBoundary } from "@admin/components/PageErrorBoundary";
import { installPortalAuthFetch, readPortalAuthToken } from "@admin/lib/authFetch";
import { getPreferredLandingRoute, syncConfigFromApi, isCompanyRoleKey } from "@admin/lib/moduleConfig";
import { isWebsiteView, subscribeViewChange } from "@admin/lib/portalView";

const POST_LOGIN_REDIRECT_KEY = "mts_post_login_redirect";

installPortalAuthFetch();

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        const res = await fetch(queryKey.join("/") as string, {
          credentials: "include",
        });
        await throwIfResNotOk(res);
        return await res.json();
      },
      refetchInterval: false,
      // Tuned down for the unified scaffold — no real backend, so aggressive
      // refetching just thrashes the mock API and triggers expensive
      // re-renders on every focus change.
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000,
      placeholderData: keepPreviousData,
      retry: false,
    },
    mutations: { retry: false },
  },
});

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

function getStoredRoleKey(): string {
  try {
    return JSON.parse(localStorage.getItem("mts_auth") || "{}").roleKey || "";
  } catch {
    return "";
  }
}

/**
 * Pick the layout frame by role. Company accounts (company_admin / company_user)
 * get the dedicated company-first shell (CompanySidebar); every other role keeps
 * the government MoF Layout. Role comes from mts_auth (stable for the session),
 * so this is a synchronous read — no flicker between shells on navigation.
 */
function ActiveShell({ children }: { children: React.ReactNode }) {
  const Shell = isCompanyRoleKey(getStoredRoleKey()) ? CompanyShell : Layout;
  return <Shell>{children}</Shell>;
}

/**
 * The public website, rendered from inside the SPA.
 *
 * On `/` the Next.js route (HomePageClient) picks landing-vs-SPA itself and
 * this never mounts. It exists for the other mount point: on a deep link like
 * `/quota-management` the tree is [...slug] → AdminAppClient → App, with no
 * HomePageClient anywhere, so App is the only component that can swap in the
 * landing when the user hits ໄປທີ່ໜ້າເວັບໄຊ໌. Lazy so the landing's chunk stays
 * out of the admin bundle until someone actually asks for it.
 */
const PortalLandingView = lazy(() =>
  import("@admin/pages/PortalLanding").then((m) => ({ default: m.PortalLanding })),
);

function BootSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1e1b4b] via-[#272463] to-[#312e81]">
      <div className="w-8 h-8 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />
    </div>
  );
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

        // After successful login, every user — including ລັດຖະມົນຕີ and
        // ກົມຄຸ້ມຄອງຊັບສິນ — lands on the Overview page (which is what the
        // root route `/` renders, with module=overview as the default).
        // Per-role landing routes were intentionally removed.
        clearPostLoginFlag();
        // No further redirect needed — the Router already shows OverviewPage
        // at "/", so leaving location alone is the correct behaviour.
        // Touch syncConfigFromApi/getPreferredLandingRoute so they remain
        // referenced (other call-sites may still use them).
        void syncConfigFromApi;
        void getPreferredLandingRoute;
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
      {/* All other pages wrapped in the role-aware shell (CompanyShell for
          company_user, MoF Layout otherwise). */}
      <Route>
        <ActiveShell>
          <RoutePermissionGuard>
          <PageErrorBoundary>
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
            {/* Static + create/edit sub-routes must come BEFORE the :id
                catch-all so "verify"/"create" aren't matched as an :id segment.
                CompanyManagementPage(Gov) self-handles /create (isCreateRoute)
                and /:id/edit (useRoute) with full-page create/edit forms backed
                by real createMutation/updateMutation — they only needed wiring. */}
            <Route
              path="/company-management/verify"
              component={CompanyVerifyWizard}
            />
            <Route
              path="/company-management/create"
              component={CompanyManagementPage}
            />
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
                (admin clone) — wizard stepper + FormSection layout. */}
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
            <Route path="/licenses" component={LicensesPage} />
            <Route path="/tracking" component={CompanyTrackingPage} />
            <Route path="/labor-management" component={LaborManagementPage} />
            <Route path="/company-wallet" component={CompanyWalletPage} />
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
            <Route
              path="/mineral-sales-declaration"
              component={RedirectToQuotaManagement}
            />
            <Route path="/master-data" component={MasterDataPage} />
            <Route
              path="/organization"
              component={OrganizationManagementPage}
            />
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
            <Route path="/change-password" component={ChangePasswordPage} />
            <Route
              path="/quota-management/create-annual"
              component={CreateAnnualQuotaForm}
            />
            <Route
              path="/quota-management/create-sales-plan"
              component={CreateSalesPlanForm}
            />
            <Route
              path="/quota-management/quota-detail"
              component={QuotaFullDetailPage}
            />
            <Route path="/quota-management" component={QuotaManagementPage} />
            <Route
              path="/production-monitoring"
              component={ProductionMonitoringPage}
            />
            {/* /mineral-quality module removed from the company portal
                (2026-07) — superseded by ກວດຄຸນນະພາບແຮ່ທາດ. Old links bounce
                to the QC module. */}
            <Route path="/mineral-quality/create">
              {() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/mineral-quality-control");
                }, []);
                return null;
              }}
            </Route>
            <Route path="/mineral-quality">
              {() => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  setLoc("/mineral-quality-control");
                }, []);
                return null;
              }}
            </Route>
            {/* Portal users only see their own company's ledger — never
                the multi-company list. /mineral-ledger resolves the
                user's companyId via /api/v1/auth/profile and forwards
                to /mineral-ledger/company?companyId=<id>. The list page
                component (MineralLedgerPage) stays imported so existing
                deep links still work for any internal-role accounts. */}
            <Route path="/mineral-ledger" component={MineralLedgerRedirect} />
            <Route
              path="/mineral-ledger/company"
              component={CompanyLedgerDetailPage}
            />
            {/* /inventory is the legacy alias — redirect to the new ledger
                module. Kept so old bookmarks/sidebars still resolve.
                InventoryPage.tsx is left in tree but no longer wired. */}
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
            {/* ກວດຄຸນນະພາບແຮ່ທາດ — admin-design clone. Create/detail render
                the declaration screens directly at these URLs (the page
                recognises both prefixes). */}
            <Route
              path="/mineral-quality-control/create"
              component={SalesDeclarationPage}
            />
            <Route
              path="/mineral-quality-control/:id"
              component={SalesDeclarationPage}
            />
            <Route
              path="/mineral-quality-control"
              component={MineralQualityControlPage}
            />
            {/* /sales-declaration module removed from the company portal
                (2026-07) — legacy alias of ກວດຄຸນນະພາບແຮ່ທາດ; old links
                (incl. /create?edit=<id> and /:id) bounce over with the
                query string intact. */}
            <Route path="/sales-declaration/:rest*">
              {(params: { rest?: string }) => {
                const [, setLoc] = useLocation();
                useEffect(() => {
                  const tail = params.rest ? `/${params.rest}` : "";
                  setLoc(
                    `/mineral-quality-control${tail}${window.location.search || ""}`,
                  );
                }, []);
                return null;
              }}
            </Route>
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
            <Route path="/heavy-machinery" component={HeavyMachineryPage} />
            {/* Transport-company pages (Phase 2) */}
            <Route path="/vehicle-licenses" component={VehicleLicensesPage} />
            <Route
              path="/transport-usage-report"
              component={TransportUsageReportPage}
            />
            <Route path="/transport-queue" component={TransportQueuePage} />
            <Route path="/royalty-revenue" component={RoyaltyRevenuePage} />
            <Route path="/concession-fee" component={ConcessionFeePage} />
            <Route path="/fines-penalties" component={FinesAndPenaltiesPage} />
            <Route path="/customs" component={CustomsOverviewPage} />
            <Route path="/tax-collection" component={TaxCollectionPage} />
            <Route path="/fees-services" component={FeesServicesPage} />
            <Route path="/e-permit" component={EPermitPage} />
            <Route path="/e-permit/:id" component={EPermitDetailPage} />
            <Route path="/my-signature" component={MySignaturePage} />
            <Route path="/internet-starlink" component={InternetStarlinkPage} />
            <Route path="/gps-integration" component={GpsIntegrationPage} />
            <Route path="/weighbridge-integration" component={WeighbridgeIntegrationPage} />
            <Route path="/iot-devices" component={IoTDevicesPage} />
            <Route path="/audit-log" component={AuditLogPage} />
            <Route path="/staff-management" component={StaffManagementPage} />
            <Route path="/quick-login-management" component={QuickLoginManagementPage} />
            <Route path="/approval-workflow" component={ApprovalWorkflowPage} />
            <Route
              path="/e-signature-approval"
              component={ESignatureApprovalPage}
            />
            <Route path="/stockyard" component={StockYardPage} />
            <Route path="/transport-movement-request" component={TransportMovementRequestPage} />
            <Route path="/cms-integration" component={CmsIntegrationPage} />
            <Route
              path="/lifmis-integration"
              component={LifmisIntegrationPage}
            />
            <Route path="/field-maps">{() => <ConcessionMapPage />}</Route>
            <Route path="/tax-declaration" component={TaxDeclarationPage} />
            {/* create/:id must precede the list route. All three render the
                cloned admin TransportManifestPage, which switches between
                list / create / detail off the current route. */}
            <Route
              path="/transport-manifest/create"
              component={TransportManifestPage}
            />
            <Route
              path="/transport-manifest/:id"
              component={TransportManifestPage}
            />
            <Route path="/transport-manifest" component={TransportManifestPage} />
            <Route component={NotFound} />
          </Switch>
          </PageErrorBoundary>
          </RoutePermissionGuard>
        </ActiveShell>
      </Route>
    </Switch>
  );
}

/**
 * Minimum visible duration for the loading overlay.
 * Without this, fast (<200 ms) requests cause a brief flicker of the
 * spinner; with it, the overlay stays on screen long enough for the
 * GIF to play at least one full cycle and read as intentional UI
 * rather than a glitch.
 */
const LOADING_MIN_VISIBLE_MS = 1500;

/**
 * Hook that keeps `active=true` for at least `minMs` after it first
 * went true, even if the underlying fetch finishes earlier. Used by
 * the global overlay so quick refetches don't flash the spinner.
 */
function useMinDurationFlag(active: boolean, minMs: number): boolean {
  const [show, setShow] = useState(active);
  const startedAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (active) {
      if (startedAtRef.current === null) startedAtRef.current = Date.now();
      setShow(true);
      return;
    }
    if (startedAtRef.current === null) {
      setShow(false);
      return;
    }
    const elapsed = Date.now() - startedAtRef.current;
    if (elapsed >= minMs) {
      setShow(false);
      startedAtRef.current = null;
      return;
    }
    const remaining = minMs - elapsed;
    const t = setTimeout(() => {
      setShow(false);
      startedAtRef.current = null;
    }, remaining);
    return () => clearTimeout(t);
  }, [active, minMs]);
  return show;
}

function GlobalLoadingOverlay() {
  const isFetching = useIsFetching({
    predicate: (query) =>
      (query.meta as { globalLoading?: boolean } | undefined)
        ?.globalLoading === true,
  });
  const showLoading = useMinDurationFlag(
    isFetching > 0,
    LOADING_MIN_VISIBLE_MS,
  );
  // No `title` prop — the GIF is presented on its own, without the
  // text label that previously sat beneath it.
  return <LoadingJsonOverlay loading={showLoading} />;
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  // Website ⇄ admin toggle. Re-read on our own switch and on back/forward, so
  // the swap is a re-render — the session and company scope are never reloaded
  // away. See lib/portalView.ts.
  const [websiteView, setWebsiteView] = useState(isWebsiteView);
  useEffect(() => subscribeViewChange(() => setWebsiteView(isWebsiteView())), []);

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
          "auth_token",
          "refresh_token",
        ].forEach((k) => localStorage.removeItem(k));
        window.location.replace("/");
        return;
      }
    }
    try {
      const stored = localStorage.getItem("mts_auth");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!readPortalAuthToken()) {
          localStorage.removeItem("mts_auth");
          localStorage.removeItem("auth_token");
          localStorage.removeItem("refresh_token");
        } else {
          setUser(parsed);
        }
      }
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    setChecking(false);
  }, []);

  if (checking) {
    return <BootSpinner />;
  }

  // Signed in, but the URL asks for the public website (the user pressed
  // ໄປທີ່ໜ້າເວັບໄຊ໌). Render the landing in place — same tree, same auth, same
  // React Query cache — and let its profile menu bring them back.
  if (user && websiteView) {
    return (
      <Suspense fallback={<BootSpinner />}>
        <PortalLandingView />
      </Suspense>
    );
  }

  if (!user) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <GlobalLoadingOverlay />
          <Toaster />
          <TableSummaryEnhancer />
          <WouterRouter base={getWouterBase()}>
            <Switch>
              <Route path="/demo-certificate" component={DemoCertificate} />
              <Route>
                <LoginPage
                  onLogin={(u) => {
                    setUser(u);
                    // Send the user to the public-root URL with the
                    // module query so HomePageClient at `/` detects it and
                    // mounts the admin SPA — we don't want the user stuck on
                    // `/admin/login`. Company users land on their own
                    // company-first shell (`/?module=company`); everyone else
                    // on the shared overview. Role is read from the freshly
                    // stored mts_auth (LoginPage writes it before onLogin).
                    if (typeof window !== "undefined") {
                      let roleKey = "";
                      try {
                        roleKey =
                          JSON.parse(localStorage.getItem("mts_auth") || "{}")
                            .roleKey || "";
                      } catch {
                        /* no-op — fall back to overview */
                      }
                      const landing = isCompanyRoleKey(roleKey)
                        ? "/?module=company"
                        : "/?module=overview";
                      window.history.replaceState({}, "", landing);
                    }
                  }}
                />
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
        <GlobalLoadingOverlay />
        <Toaster />
        <TableSummaryEnhancer />
        <WouterRouter base={getWouterBase()}>
          <Router />
        </WouterRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

/**
 * Pick the Wouter base prefix dynamically.
 *
 * The admin SPA can be mounted in two places:
 *   1. /admin/...          (legacy URL, still works)
 *   2. /?module=overview   (new public-root URL, post-login)
 *
 * Wouter's `base` strips the prefix from `window.location.pathname` before
 * matching routes. If we hardcode `/admin`, the root mount in (2) gets a
 * pathname mismatch and Wouter renders nothing.
 *
 * Returning `""` for the root mount lets Wouter match `/`, `/quota-management`
 * etc. directly. For the legacy `/admin/...` URLs we keep the prefix so all
 * existing internal `<Link to="/x">` calls continue producing `/admin/x`.
 */
function getWouterBase(): string {
  if (typeof window === "undefined") return "";
  return window.location.pathname.startsWith("/admin") ? "/admin" : "";
}

export default App;
