import { Router } from "express";
import { TransportController } from "../controllers/transport.controller";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();

// These dashboard/permit endpoints expose gov mineral-transport data and a
// status-mutating PATCH. All consumers are authenticated admin pages, so gate
// the whole router (there is no global auth middleware upstream).
router.use(requireAuth);

router.get("/summary", TransportController.getDashboardSummary);
router.get("/tracking", TransportController.getTracking);
router.get("/checkpoint-inspection", TransportController.getCheckpointInspection);
router.get("/permit-overview", TransportController.getTransportPermitOverview);
router.get("/checkpoint-officer", TransportController.getCheckpointOfficer);
router.get("/permit-history", TransportController.getPermitHistory);
router.patch("/permits/:permitNo/status", TransportController.updatePermitStatus);

export { router as transportRouter };
