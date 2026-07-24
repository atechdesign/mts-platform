import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import {
  recordArrival,
  submitInspection,
  recordExit,
  getClearance,
  getCompanyCheckpointStatus,
  getCheckpointInbox,
  type ClearanceActor,
} from "../services/flow06/checkpoint-clearance.service";
import { ok } from "../lib/api-response";
import { resolveCompanyForUser } from "../lib/resolve-company";
import { getCheckpointDossier } from "../services/flow06/checkpoint-dossier.service";
import {
  createAssignment,
  endAssignment,
  listAssignments,
  listOfficerAssignments,
} from "../services/flow06/checkpoint-assignment.service";

/**
 * Flow 06 (Task 10.1–10.3) — export checkpoint clearance APIs.
 *
 * Officer clearance actions are authorized by the officer↔checkpoint↔shift
 * ASSIGNMENT (rechecked in the service), never by a role label. All paths gate on
 * the existing Flow 06 flags (OFF by default). Assignment management is admin-only
 * via CHECKPOINT_ASSIGNMENT_CONFIGURE.
 */
const router: Router = Router();

function actorOf(req: Request): ClearanceActor {
  const u = req.user as { id?: number; role?: string; companyId?: number } | undefined;
  return { id: u?.id ?? null, role: u?.role ?? "", companyId: u?.companyId ?? null };
}

async function companyActorOf(req: Request): Promise<ClearanceActor> {
  const actor = actorOf(req);
  if (actor.companyId != null) return actor;
  if (actor.id == null) return actor;
  const company = await resolveCompanyForUser(actor.id);
  return { ...actor, companyId: company?.id ?? null };
}

function fail(res: Response, e: any): void {
  const status = typeof e?.status === "number" ? e.status : 500;
  res.status(status).json({ error: e?.code ?? "internal_error", message: e?.message, details: e?.details });
}

function flagGate(flag: string) {
  return async (req: Request, res: Response, next: () => void) => {
    const companyId = (req.user as { companyId?: number } | undefined)?.companyId;
    if (!(await isFlagEnabled(flag, { companyId }))) {
      res.status(404).json({ error: "checkpoint_clearance_v2_not_enabled" });
      return;
    }
    next();
  };
}

// ── Officer clearance actions (assignment-authorized in the service) ───────
router.post(
  "/checkpoint-clearances/:manifestId/arrival",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_INSPECTION_V2_WRITE),
  async (req: Request, res: Response) => {
    try {
      const { checkpointId, idempotencyKey, deviceId, evidenceHash } = req.body ?? {};
      const result = await recordArrival(String(req.params.manifestId), String(checkpointId ?? ""), actorOf(req), { idempotencyKey, deviceId, evidenceHash });
      res.json({ clearance: result });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/checkpoint-clearances/:manifestId/inspect",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_INSPECTION_V2_WRITE),
  requirePermission(WORKFLOW_PERMISSION_KEYS.CHECKPOINT_RELEASE_EXECUTE),
  async (req: Request, res: Response) => {
    try {
      const { checkpointId, answers, idempotencyKey } = req.body ?? {};
      const result = await submitInspection(String(req.params.manifestId), actorOf(req), {
        checkpointId: String(checkpointId ?? ""),
        answers: answers ?? {},
        idempotencyKey,
      });
      res.json({ clearance: result });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/checkpoint-clearances/:manifestId/exit",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_EXPORT_EXIT_ACTION),
  requirePermission(WORKFLOW_PERMISSION_KEYS.CHECKPOINT_RELEASE_EXECUTE),
  async (req: Request, res: Response) => {
    try {
      const { checkpointId, idempotencyKey, expectedVersion } = req.body ?? {};
      const result = await recordExit(String(req.params.manifestId), String(checkpointId ?? ""), actorOf(req), { idempotencyKey, expectedVersion });
      res.json({ clearance: result });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// Scenario-aware QR dossier — officer scans a manifest/e-permit QR. MUST precede
// /:manifestId. The token is the high-entropy verify-token the QR carries.
router.get(
  "/checkpoint-clearances/dossier",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_CLEARANCE_V2_READ),
  async (req: Request, res: Response) => {
    try {
      const token = typeof req.query.token === "string" ? req.query.token : "";
      res.json(await getCheckpointDossier(token, actorOf(req)));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// The officer's own inbox — MUST precede /:manifestId so "inbox" isn't a param.
router.get(
  "/checkpoint-clearances/inbox",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_CLEARANCE_V2_READ),
  async (req: Request, res: Response) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      res.json(await getCheckpointInbox(actorOf(req), { status }));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.get(
  "/checkpoint-clearances/company-status/:manifestId",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_CLEARANCE_V2_READ),
  async (req: Request, res: Response) => {
    try {
      const status = await getCompanyCheckpointStatus(String(req.params.manifestId), await companyActorOf(req));
      res.json(ok(status));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.get(
  "/checkpoint-clearances/:manifestId",
  requireAuth,
  flagGate(WORKFLOW_FLAGS.CHECKPOINT_CLEARANCE_V2_READ),
  async (req: Request, res: Response) => {
    try {
      res.json(await getClearance(String(req.params.manifestId), actorOf(req)));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Assignment management (admin) + own read ───────────────────────────────
router.get(
  "/checkpoint-officer-assignments",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.CHECKPOINT_ASSIGNMENT_CONFIGURE),
  async (req: Request, res: Response) => {
    try {
      const active =
        req.query.active === "true"
          ? true
          : req.query.active === "false"
            ? false
            : null;
      const officerUserId = typeof req.query.officerUserId === "string" ? Number(req.query.officerUserId) : null;
      const checkpointId = typeof req.query.checkpointId === "string" ? req.query.checkpointId : null;
      res.json({ assignments: await listAssignments({ active, officerUserId, checkpointId }) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/checkpoint-officer-assignments",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.CHECKPOINT_ASSIGNMENT_CONFIGURE),
  async (req: Request, res: Response) => {
    try {
      const b = req.body ?? {};
      const created = await createAssignment(
        { officerUserId: Number(b.officerUserId), checkpointId: String(b.checkpointId ?? ""), shiftStart: b.shiftStart, shiftEnd: b.shiftEnd, capability: b.capability, reason: b.reason },
        actorOf(req),
      );
      res.status(201).json({ assignment: created });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/checkpoint-officer-assignments/:id/end",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.CHECKPOINT_ASSIGNMENT_CONFIGURE),
  async (req: Request, res: Response) => {
    try {
      res.json({ assignment: await endAssignment(String(req.params.id), actorOf(req)) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.get("/checkpoint-officer-assignments/me", requireAuth, async (req: Request, res: Response) => {
  try {
    const u = req.user as { id?: number } | undefined;
    res.json({ assignments: await listOfficerAssignments(Number(u?.id)) });
  } catch (e: any) {
    fail(res, e);
  }
});

export default router;
