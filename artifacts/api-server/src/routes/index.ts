import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import companyUsersRouter from "./company-users";
import configRouter from "./config";
import companiesRouter from "./companies";
import calculationsRouter from "./calculations";
import resourceCalcDataEntryRouter from "./resource-calculation-data-entry";
import organizationRouter from "./organization";
import auditLogsRouter from "./audit-logs";
import internalAdminRouter from "./internal-admin";
import laofidaRouter from "./laofida";
import resourcesRouter from "./resources";
import dedupRouter from "./dedup";
import concessionFeesRouter from "./concession-fees";
import mineralResourceFeesRouter from "./mineral-resource-fees";
import financialDashboardRouter from "./financial-dashboard";
import bcelRouter from "./bcel";
import dbAdminRouter from "./db-admin";
import companyDocumentsRouter from "./company-documents";
import excelImportRouter from "./excel-import";
import syncRouter from "./sync";
import { masterDataRouter } from "./master-data";
import { masterDataRefRouter } from "./master-data-ref";
import licensesRouter from "./licenses";
import concessionPolygonsRouter from "./concession-polygons";
import concessionAttachmentsRouter from "./concession-attachments";
import notificationsRouter from "./notifications";
import taxrisDemoRouter from "./taxris-demo";
import taxrisSandboxRouter from "./taxris-sandbox";
import taxrisGatewayRouter from "./taxris-gateway";
import quotasRouter from "./quotas";
import permitsRouter from "./permits";
import taxRouter from "./tax";
import { hrRouter } from "./hr";
import { productionRouter } from "./production";
import transportDataRouter from "./transport-data";
import transportManifestLifecycleRouter from "./transport-manifest-lifecycle";
import gpsTrackingRouter from "./gps-tracking";
import transportMovementRequestsRouter from "./transport-movement-requests";
import checkpointClearanceRouter from "./checkpoint-clearance";
import monitoringRouter from "./monitoring";
import workflowV2ReadinessRouter from "./workflow-v2-readiness";
import quickLoginRouter from "./quick-login";
import inventoryRouter from "./inventory";
import mineralLedgerRouter from "./mineral-ledger";
import companyBranchesBanksRouter from "./company-branches-banks";
import companyDashboardRouter from "./company-dashboard";
import tasksRouter from "./tasks";
import opsReportRouter from "./ops-report";
import approvalsRouter from "./approvals";

// Portal-facing endpoints (public-portal + admin CMS)
import portalRegisterRouter from "./portal-register";
import portalMenuAccessRouter from "./portal-menu-access";
import portalMonthlyReportsRouter from "./portal-monthly-reports";
import portalCompanyVerificationsRouter from "./portal-company-verifications";
import portalCmsRouter from "./portal-cms";
import adminRegistrationsRouter from "./admin-registrations";
import adminVerificationsRouter from "./admin-verifications";
import workflowTemplatesRouter from "./workflow-templates";
import wimRouter from "./wim";

// Portal infra modules (alerts, integrations, telemetry)
import portalAlertsRouter from "./portal-alerts";
import portalCmsIntegrationRouter from "./portal-cms-integration";
import portalGpsRouter from "./portal-gps";
import portalIotRouter from "./portal-iot";
import portalStarlinkRouter from "./portal-internet-starlink";
import portalWeighbridgeRouter from "./portal-weighbridge";
import portalLifmisRouter from "./portal-lifmis";

// DB API routes replacing JSON files
import govRevenueApiRouter from "./gov-revenue-api";
import concessionsApiRouter from "./concessions-api";
import customsApiRouter from "./customs-api";
import dashboardApiRouter from "./dashboard-api";

const router: IRouter = Router();

// Public portal CMS reads (GET /admin/portal, GET /admin/news) must be mounted
// BEFORE the router-level requireAuth/requireRole guards used by quotas, users,
// notifications, db-admin and audit-logs. Those guards are registered without a
// path prefix, so they run for every request that flows past them and would
// 401/403 the public landing page's CMS fetch before it ever reaches this
// handler. The write routes inside portalCmsRouter are protected per-route, so
// mounting it first does not expose any mutation.
router.use(portalCmsRouter);

// healthRouter (GET /healthz) must be mounted BEFORE any router that calls
// `router.use(requireAuth)` without a path prefix (quotasRouter below), or
// the deployment's startup health-check probe gets 401'd by that guard
// instead of reaching the health route, which fails the publish promote
// step even though the app itself started fine.
router.use(healthRouter);

// quickLoginRouter must come BEFORE any router that calls
// `router.use(requireAuth)` at its top level. Several routers below
// (quotasRouter, permitsRouter — both at line ~28 / per-route, plus
// usersRouter / dbAdminRouter / auditLogsRouter further down) are
// mounted WITHOUT a path prefix, so their auth middleware runs for
// EVERY request that flows past them — not just their own routes.
// Mounting quick-login here keeps `GET /quick-login`,
// `GET /quick-login-enabled`, and `POST /quick-login/:email/auto-login`
// reachable from the unauthenticated /login page. Previously this
// router sat after quotasRouter, which has `router.use(requireAuth)`
// at line 28 of quotas.ts — that 401'd anonymous callers before
// they hit the quick-login handler.
router.use(quickLoginRouter);

router.use(govRevenueApiRouter);
router.use(concessionsApiRouter);
router.use(customsApiRouter);
router.use(dashboardApiRouter);
router.use(quotasRouter);
router.use(permitsRouter);

router.use(concessionPolygonsRouter);
router.use(concessionAttachmentsRouter);
router.use(licensesRouter);

// inventoryRouter manages its own requireAuth so it sits anywhere after
// quick-login but before the leaky guards on dbAdmin/auditLogs.
router.use(inventoryRouter);
// Mineral Ledger — immutable national mineral movement ledger. Mounted
// at /api/mineral-ledger. Manages its own requireAuth.
router.use("/mineral-ledger", mineralLedgerRouter);
// Company branches + bank accounts — also manages its own requireAuth.
router.use(companyBranchesBanksRouter);

router.use(usersRouter);
router.use(companyUsersRouter);
router.use(organizationRouter);   // must be before configRouter – see config.ts:104 which shadows GET /organization
router.use(configRouter);
router.use(companiesRouter);
// Company-scoped overview dashboard (GET /companies/:id/dashboard). Mounted
// before the leaky dbAdmin/auditLogs router-level guards below so company-role
// callers aren't 403'd. Its own handler enforces that company users may only
// read their OWN company.
router.use(companyDashboardRouter);
router.use(resourceCalcDataEntryRouter); // Task 5.3 — before calculationsRouter
router.use(calculationsRouter);
// E-signature approval (OTP-verified). Endpoints self-gate with requireAuth.
router.use(approvalsRouter);
router.use(internalAdminRouter);
router.use(laofidaRouter);
router.use(resourcesRouter);
router.use(dedupRouter);
router.use(concessionFeesRouter);
router.use(mineralResourceFeesRouter);
router.use(financialDashboardRouter);
router.use(bcelRouter);
router.use(companyDocumentsRouter);
router.use(excelImportRouter);
router.use(syncRouter);
router.use(masterDataRouter);
// Master-data CRUD for currencies + activity stages. Routes start with
// /master-data/* so the final URLs are /api/master-data/currencies and
// /api/master-data/activities. Mounted next to the read-only LaoFIDA
// master-data router so the path family is grouped.
router.use(masterDataRefRouter);
router.use(notificationsRouter);
router.use(tasksRouter);
router.use(opsReportRouter);
router.use(taxrisDemoRouter);
router.use(taxrisSandboxRouter);
router.use(taxrisGatewayRouter);
router.use("/tax", taxRouter);
router.use("/hr", hrRouter);
router.use("/production", productionRouter);
router.use(transportManifestLifecycleRouter); // Task 5.5 — before transportDataRouter
router.use(gpsTrackingRouter); // Task 5.5 — device-scoped GPS
router.use(transportMovementRequestsRouter); // Task 6.2 — Flow 04 scenario-based requests
router.use(checkpointClearanceRouter); // Task 10.1–10.3 — Flow 06 export checkpoint clearance
router.use(monitoringRouter); // Task 8.1/8.3 tail — Flow 05 scoped monitoring projections
router.use(workflowV2ReadinessRouter); // Task 12.3 — workflow v2 shadow reconciliation / readiness
router.use(transportDataRouter);
// WIM (Weigh-In-Motion) overload-detection proxy — self-gates with requireAuth.
router.use(wimRouter);
// quickLoginRouter was previously mounted here — moved to BEFORE
// usersRouter (see comment above) so /login can read the master toggle
// + tile list without a cookie.
// Moved here (was right after calculationsRouter) — see note above.
router.use(dbAdminRouter);
router.use(auditLogsRouter);

// Portal-facing endpoints
router.use(portalRegisterRouter);
// Per-company portal menu override — self-scoped (GET /api/portal/my-menu-access),
// resolves the caller's company server-side. Self-gates with requireAuth.
router.use(portalMenuAccessRouter);
router.use(portalMonthlyReportsRouter);
router.use(portalCompanyVerificationsRouter);
// portalCmsRouter is mounted at the very top of this chain (see comment above)
// so its public GET routes aren't blocked by the leaky router-level auth
// guards. Do not re-mount it here.
router.use(adminRegistrationsRouter);
router.use(adminVerificationsRouter);
router.use(workflowTemplatesRouter);

// Portal infra modules
router.use(portalAlertsRouter);
router.use(portalCmsIntegrationRouter);
router.use(portalGpsRouter);
router.use(portalIotRouter);
router.use(portalStarlinkRouter);
router.use(portalWeighbridgeRouter);
router.use(portalLifmisRouter);

export default router;
