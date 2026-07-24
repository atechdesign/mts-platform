import app from "./app";
import { logger } from "./lib/logger";
import { startLaofidaScheduler } from "./lib/laofida-scheduler.js";
import { startNotificationScheduler } from "./lib/notification-scheduler.js";
import { startAuthCleanupScheduler } from "./lib/auth-cleanup-scheduler.js";
import { startTaxrisPaymentScheduler } from "./lib/taxris-payment-scheduler.js";
import { ensureWorkflowLineageSchema } from "./lib/workflow-schema";
import { ensureComplianceWorkflowSchema } from "./lib/compliance-schema";
import { ensureCheckpointInspectionSchema } from "./lib/checkpoint-inspection-schema";
import { ensureESignatureSchema } from "./lib/esignature-schema";
import { ensureWorkflowRuntimeSchema } from "./lib/workflow-runtime-schema";
import { ensureWorkflowFormulaSchema } from "./lib/workflow-formula-schema";
import { ensureWorkflowPermissionsSchema } from "./lib/workflow-permissions-schema";
import { ensureAnnualPlanSchema } from "./lib/annual-plan-schema";
import { ensureQualityInspectionSchema } from "./lib/quality-inspection-schema";
import { ensureFlow03Schema } from "./lib/flow03-schema";
import { ensureTransportMovementSchema } from "./lib/transport-movement-schema";
import { ensureMonitoringSchema } from "./lib/monitoring-schema";
import { ensureCheckpointClearanceSchema } from "./lib/checkpoint-clearance-schema";
import { ensureMineralQualityControlSchema } from "./lib/mineral-quality-control-schema";
import { startWorkflowOutboxWorker } from "./lib/workflow-outbox-worker";
import { registerWorkflowNotificationHandler } from "./services/workflow-notification-dispatcher.service";
import { registerAnnualPlanCertificateHandler } from "./services/annual-plan-certificate.service";
import { registerQualitySalesDeclarationHandler } from "./services/quality-sales-declaration.service";
import { registerQualityTechnicalSignHandler } from "./services/quality-inspection-signing.service";
import { registerSalesDeclarationCalculationHandler } from "./services/flow03/movement-case.service";
import { registerResourceCalculationFromMqcHandler } from "./services/resource-calculation-trigger.service";
import { registerMovementEPermitHandler } from "./services/flow03/movement-epermit.service";
import { registerMovementOblHandler } from "./services/flow03/movement-obl.service";
import { registerTransportQualityChildHandler } from "./services/flow04/transport-quality-orchestration.service";
import { registerTransportDirectPermitHandler } from "./services/flow04/transport-direct-permit.service";
import { registerTransportPermitIssueHandler } from "./services/flow04/transport-permit.service";
import { seedQuotaLetterTemplate } from "./db/seed-quota-letter-template";
import type { NextFunction, Request, Response } from "express";

// Capture any error that escapes the Express layer so the daily error file
// reflects real crashes, not just 5xx responses. unhandledRejection keeps
// running (a stray promise is recoverable); uncaughtException is fatal —
// node's process state is undefined after one, so log + exit.
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "uncaughtException — exiting");
  // Give the transport worker a beat to flush to logs/errors.*.json before
  // we tear down. 100 ms is enough in practice and short enough that an ops
  // person staring at the terminal still sees the process die promptly.
  setTimeout(() => process.exit(1), 100);
});
process.on("unhandledRejection", (reason) => {
  logger.error(
    reason instanceof Error ? { err: reason } : { reason },
    "unhandledRejection",
  );
});

// Fail fast on missing JWT_SECRET so the first login request doesn't return
// a confusing 500 — the operator sees the misconfiguration on the way up.
if (!process.env.JWT_SECRET) {
  logger.fatal(
    "[startup] JWT_SECRET is not set — refusing to start. Add it to .env before booting.",
  );
  setTimeout(() => process.exit(1), 100);
}

import organizationRoutes from "./routes/organization";
import taxrisDemoRoutes from "./routes/taxris-demo";
import excelImportRoutes from "./routes/excel-import";
import uploadRoutes from "./routes/upload";
import quotasRoutes from "./routes/quotas";
import workflowsRoutes from "./routes/workflows";
import permitsRoutes from "./routes/permits";
import movementRequestsRoutes from "./routes/movement-requests";
import { stockpilesRouter } from "./routes/stockpiles";
import { companyMachineriesRouter } from "./routes/company-machineries";
import { transportRouter } from "./routes/transport";
import { masterDataRouter } from "./routes/master-data";
import { hrRouter } from "./routes/hr";
import { productionRouter } from "./routes/production";
import mineralCalculationRoutes from "./routes/mineral-calculation";
import userPreferencesRouter from "./routes/user-preferences";
import taxDeclarationsRouter from "./routes/tax-declarations";
import incidentReportsRouter from "./routes/incident-reports";
import issueLogsRouter from "./routes/issue-logs";
import chatHistoryRouter from "./routes/chat-history";
import workflowOperationsRouter from "./routes/workflow-operations";
import annualPlansRouter from "./routes/annual-plans";
import annualPlanCertificatesRouter from "./routes/annual-plan-certificates";
import qualityInspectionsRouter from "./routes/quality-inspections";
import mineralQualityControlRouter from "./routes/mineral-quality-control";
import resourceCalculationsRouter from "./routes/resource-calculations";
import workflowTrackingRouter from "./routes/workflow-tracking";
import workflowFormulasRouter from "./routes/workflow-formulas";
import documentTemplatesRouter from "./routes/document-templates";

app.use("/api", organizationRoutes);
app.use("/api", taxrisDemoRoutes);
app.use("/api", excelImportRoutes);
app.use("/api", uploadRoutes);
app.use("/api", quotasRoutes);
app.use("/api", workflowsRoutes);
app.use("/api", permitsRoutes);
app.use("/api", movementRequestsRoutes);
app.use("/api/stockpiles", stockpilesRouter);
app.use("/api/company-machineries", companyMachineriesRouter);
app.use("/api/transport", transportRouter);
app.use("/api/master-data", masterDataRouter);
app.use("/api/hr", hrRouter);
app.use("/api/production", productionRouter);
app.use("/api/mineral-calculation", mineralCalculationRoutes);
app.use("/api", userPreferencesRouter);
app.use("/api", taxDeclarationsRouter);
app.use("/api", incidentReportsRouter);
app.use("/api", issueLogsRouter);
app.use("/api", chatHistoryRouter);
app.use("/api", workflowOperationsRouter);
app.use("/api", annualPlansRouter);
app.use("/api", annualPlanCertificatesRouter);
app.use("/api", qualityInspectionsRouter);
app.use("/api", mineralQualityControlRouter);
app.use("/api", resourceCalculationsRouter);
app.use("/api", workflowTrackingRouter);
app.use("/api", workflowFormulasRouter);
app.use("/api", documentTemplatesRouter);
app.use(
  (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) => {
    logger.error({ err }, "[api] unhandled error");
    res.status(500).json({
      error: err instanceof Error ? err.message : "Internal server error",
    });
  },
);

const rawPort = process.env["PORT"] ?? "4000";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Kick off the Phase-1 workflow lineage schema heal (ADR 0005) as the module
// finishes loading so it overlaps with route wiring, then await it before we
// start serving — a cold/un-migrated DB would otherwise 500 on the first
// request that selects a new lineage column. Soft-fails internally; never
// blocks boot.
const lineageReady = ensureWorkflowLineageSchema();
const complianceReady = ensureComplianceWorkflowSchema();
const checkpointInspectionReady = ensureCheckpointInspectionSchema();
const esignatureReady = ensureESignatureSchema();
const workflowRuntimeReady = ensureWorkflowRuntimeSchema();
const workflowFormulaReady = ensureWorkflowFormulaSchema();
const workflowPermissionsReady = ensureWorkflowPermissionsSchema();
const annualPlanReady = ensureAnnualPlanSchema();
const qualityInspectionReady = ensureQualityInspectionSchema();
const flow03Ready = ensureFlow03Schema();
const transportMovementReady = ensureTransportMovementSchema();
const monitoringReady = ensureMonitoringSchema();
const checkpointClearanceReady = ensureCheckpointClearanceSchema();
const mineralQualityControlReady = ensureMineralQualityControlSchema();

app.listen(port, async () => {
  await lineageReady;
  await complianceReady;
  await checkpointInspectionReady;
  await esignatureReady;
  await workflowRuntimeReady;
  await workflowPermissionsReady;
  await annualPlanReady;
  await qualityInspectionReady;
  await flow03Ready;
  await transportMovementReady;
  await monitoringReady;
  await checkpointClearanceReady;
  await mineralQualityControlReady;
  void seedQuotaLetterTemplate();
  logger.info(`Server listening on port ${port}`);
  // startLaofidaScheduler is async (it loads persisted config from DB before
  // arming the cron jobs). We don't block server startup on it — if the DB
  // load is slow, requests can still be served; the next scheduled run is
  // hours away so a brief load delay is harmless.
  void startLaofidaScheduler();
  startNotificationScheduler();
  startAuthCleanupScheduler();
  startTaxrisPaymentScheduler();
  // Durable workflow outbox worker (Workflow v2). Non-blocking; idles until a
  // downstream phase registers handlers. Disable with WORKFLOW_OUTBOX_ENABLED=false.
  registerWorkflowNotificationHandler();
  registerAnnualPlanCertificateHandler();
  registerQualitySalesDeclarationHandler();
  registerQualityTechnicalSignHandler();
  registerSalesDeclarationCalculationHandler();
  registerResourceCalculationFromMqcHandler();
  registerMovementOblHandler();
  registerMovementEPermitHandler();
  registerTransportQualityChildHandler();
  registerTransportDirectPermitHandler();
  registerTransportPermitIssueHandler();
  startWorkflowOutboxWorker();
});
