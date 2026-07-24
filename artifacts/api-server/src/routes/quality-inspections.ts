import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import { ok } from "../lib/api-response";
import {
  createRequest,
  submitRequest,
  cancelRequest,
  reviewRequest,
  markNoShow,
  getRequestDetail,
  listMyRequests,
  listInbox,
  listExecutionInbox,
  type Actor,
} from "../services/quality-inspections.service";
import {
  startInspection,
  saveResultDraft,
  completeInspection,
  voidInspection,
  getResult,
  getActiveTemplate,
  createTemplate,
  publishTemplate,
} from "../services/quality-inspection-results.service";
import { assessQualityInspectionFee } from "../services/quality-inspection-fee.service";
import {
  createQualityPaymentSession,
  getQualityPayment,
  confirmDevQualityPayment,
} from "../services/quality-inspection-payment.service";
import {
  getSignedResult,
  renderQualitySignedResultArtifact,
} from "../services/quality-inspection-signing.service";
import {
  uploadEvidence,
  listEvidence,
  downloadEvidence,
  removeEvidence,
} from "../services/quality-inspection-evidence.service";
import {
  buildDownloadHeaders,
  DEFAULT_MAX_ATTACHMENT_BYTES,
} from "../lib/private-attachment-storage";
import multer from "multer";
import { pool } from "../db";

// In-MEMORY multer for evidence: registerAttachment needs req.file.buffer, which
// the shared disk-storage multer does not provide. Cap matches the service (15MB).
const evidenceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: DEFAULT_MAX_ATTACHMENT_BYTES },
}).single("file");

/**
 * Flow 02 quality inspection request routes (Task 3.1). `{status,data}`
 * envelope, behind the quality_inspection_v2 flags; company self-service is
 * ownership-authorized (service), the government inbox is `quality_inspection.review`.
 */
const router = Router();

function actorOf(req: Request): Actor {
  const u = req.user as { id?: unknown; role?: unknown; companyId?: unknown } | undefined;
  return {
    id: u?.id != null ? Number(u.id) : null,
    role: String(u?.role ?? ""),
    companyId: u?.companyId != null ? Number(u.companyId) : null,
  };
}
function respondError(res: Response, err: unknown): void {
  const e = err as { status?: number; code?: string; message?: string };
  if (e && typeof e.status === "number" && e.code) {
    res.status(e.status).json({ error: e.code, message: e.message ?? "Request failed" });
    return;
  }
  res.status(500).json({ error: "INTERNAL_ERROR", message: "Internal server error" });
}
function flag(flagKey: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const cid = (req.user as { companyId?: unknown } | undefined)?.companyId;
    if (!(await isFlagEnabled(flagKey, { companyId: cid != null ? Number(cid) : null }))) {
      res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
      return;
    }
    next();
  };
}
const readFlag = flag(WORKFLOW_FLAGS.QUALITY_INSPECTION_V2_READ);
const writeFlag = flag(WORKFLOW_FLAGS.QUALITY_INSPECTION_V2_WRITE);
function page(req: Request) {
  const p = Number(req.query.page ?? 1);
  const ps = Number(req.query.pageSize ?? 20);
  return { page: Number.isFinite(p) ? p : 1, pageSize: Number.isFinite(ps) ? ps : 20 };
}

router.post("/quality-inspection-requests", requireAuth, writeFlag, async (req, res) => {
  try {
    res.status(201).json(ok(await createRequest(actorOf(req), req.body ?? {})));
  } catch (err) {
    respondError(res, err);
  }
});
router.get("/quality-inspection-requests/me", requireAuth, readFlag, async (req, res) => {
  try {
    const r = await listMyRequests(actorOf(req), page(req).page, page(req).pageSize);
    res.json({ status: "ok", data: r.data, pagination: r.pagination });
  } catch (err) {
    respondError(res, err);
  }
});
router.get(
  "/quality-inspection-requests/inbox",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_REVIEW),
  async (req, res) => {
    try {
      const r = await listInbox(actorOf(req), page(req).page, page(req).pageSize);
      res.json({ status: "ok", data: r.data, pagination: r.pagination });
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get(
  "/quality-inspection-requests/execution-inbox",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_EXECUTE),
  async (req, res) => {
    try {
      const r = await listExecutionInbox(actorOf(req), page(req).page, page(req).pageSize);
      res.json({ status: "ok", data: r.data, pagination: r.pagination });
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get("/quality-inspection-requests/:id", requireAuth, readFlag, async (req, res) => {
  try {
    res.json(ok(await getRequestDetail(actorOf(req), String(req.params.id))));
  } catch (err) {
    respondError(res, err);
  }
});
// Task 3.5 — fee assessment (assess-on-read; idempotent per inspection). Both
// passed and failed completed inspections are assessable (lab work performed).
router.get(
  "/quality-inspection-requests/:id/fee-assessment",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      const a = actorOf(req);
      res.json(ok(await assessQualityInspectionFee(pool, String(req.params.id), { id: a.id, companyId: a.companyId })));
    } catch (err) {
      respondError(res, err);
    }
  },
);
// Task 3.5 (payment slice) — quality-fee payment session/status. No production
// "mark paid" action; paid proof comes only from a verified provider event.
router.post(
  "/quality-inspection-requests/:id/quality-payment-session",
  requireAuth,
  writeFlag,
  async (req, res) => {
    try {
      res.status(201).json(ok(await createQualityPaymentSession(actorOf(req), String(req.params.id))));
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get(
  "/quality-inspection-requests/:id/quality-payment",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      res.json(ok(await getQualityPayment(actorOf(req), String(req.params.id))));
    } catch (err) {
      respondError(res, err);
    }
  },
);
// Task 3.5 — scoped signed-result metadata (content hash + signer identity only;
// never the raw signature/stamp images or the private artifact key).
router.get(
  "/quality-inspection-requests/:id/signed-result/document",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      const a = actorOf(req);
      const artifact = await renderQualitySignedResultArtifact({ companyId: a.companyId }, String(req.params.id));
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", `${disposition}; filename="${artifact.filename}"`);
      res.send(artifact.html);
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get(
  "/quality-inspection-requests/:id/signed-result",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      const a = actorOf(req);
      res.json(ok(await getSignedResult({ companyId: a.companyId }, String(req.params.id))));
    } catch (err) {
      respondError(res, err);
    }
  },
);

// ── Task 3.3-tail — inspection evidence (photos/docs) with content hash + GPS ──
// Bytes go through the private, content-addressed attachment pipeline; downloads
// re-hash before serving (tamper detection). Evidence is per-inspection and only
// mutable while inspection_in_progress by the assigned officer.
function runEvidenceUpload(req: Request, res: Response, next: NextFunction): void {
  evidenceUpload(req, res, (err: unknown) => {
    if (err) {
      const tooBig = (err as { code?: string })?.code === "LIMIT_FILE_SIZE";
      res.status(tooBig ? 413 : 400).json({
        error: tooBig ? "FILE_TOO_LARGE" : "UPLOAD_ERROR",
        message: (err as { message?: string })?.message ?? "Upload failed",
      });
      return;
    }
    next();
  });
}
router.post(
  "/quality-inspection-requests/:id/evidence",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_EXECUTE),
  writeFlag,
  runEvidenceUpload,
  async (req, res) => {
    try {
      const file = (req as unknown as {
        file?: { buffer: Buffer; originalname?: string; mimetype?: string };
      }).file;
      if (!file?.buffer) {
        res.status(422).json({ error: "QI_EVIDENCE_INVALID", message: "A file is required" });
        return;
      }
      let gps: unknown;
      try {
        gps = req.body?.gps ? JSON.parse(String(req.body.gps)) : undefined;
      } catch {
        res.status(422).json({ error: "QI_EVIDENCE_INVALID", message: "gps must be valid JSON" });
        return;
      }
      const view = await uploadEvidence(actorOf(req), String(req.params.id), {
        bytes: file.buffer,
        filename: file.originalname ?? null,
        declaredMime: file.mimetype ?? null,
        capturedAt: req.body?.capturedAt,
        deviceId: req.body?.deviceId ?? null,
        gps,
      });
      res.status(201).json(ok(view));
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get(
  "/quality-inspection-requests/:id/evidence",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      res.json(ok(await listEvidence(actorOf(req), String(req.params.id))));
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get(
  "/quality-inspection-requests/:id/evidence/:fileId/download",
  requireAuth,
  readFlag,
  async (req, res) => {
    try {
      const { attachment, bytes } = await downloadEvidence(
        actorOf(req),
        String(req.params.id),
        String(req.params.fileId),
      );
      const headers = buildDownloadHeaders({
        filename: attachment.originalFilename,
        mimeType: attachment.mimeType,
        disposition: "attachment",
      });
      for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
      res.send(bytes);
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.delete(
  "/quality-inspection-requests/:id/evidence/:fileId",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_EXECUTE),
  writeFlag,
  async (req, res) => {
    try {
      res.json(ok(await removeEvidence(actorOf(req), String(req.params.id), String(req.params.fileId))));
    } catch (err) {
      respondError(res, err);
    }
  },
);
// DEV/TEST ONLY — simulate a verified paid callback; never mounts in production.
router.post(
  "/dev/quality-payment-orders/:id/confirm",
  (req, res, next) => {
    if (process.env.NODE_ENV === "production") {
      res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
      return;
    }
    next();
  },
  requireAuth,
  async (req, res) => {
    try {
      res.json(ok(await confirmDevQualityPayment(String(req.params.id))));
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.post("/quality-inspection-requests/:id/submit", requireAuth, writeFlag, async (req, res) => {
  const ev = req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined;
  try {
    res.json(ok(await submitRequest(actorOf(req), String(req.params.id), ev)));
  } catch (err) {
    respondError(res, err);
  }
});
router.post("/quality-inspection-requests/:id/cancel", requireAuth, writeFlag, async (req, res) => {
  const reason = String(req.body?.reason ?? "").trim();
  if (!reason) {
    res.status(400).json({ error: "VALIDATION_ERROR", message: "reason is required" });
    return;
  }
  const ev = req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined;
  try {
    res.json(ok(await cancelRequest(actorOf(req), String(req.params.id), reason, ev)));
  } catch (err) {
    respondError(res, err);
  }
});
// changes_requested → pending_review (reuses the submit reserve/revision path).
router.post("/quality-inspection-requests/:id/resubmit", requireAuth, writeFlag, async (req, res) => {
  const ev = req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined;
  try {
    res.json(ok(await submitRequest(actorOf(req), String(req.params.id), ev)));
  } catch (err) {
    respondError(res, err);
  }
});
// DGM review — accept (schedule) / reject / request_changes.
router.post(
  "/quality-inspection-requests/:id/review",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_REVIEW),
  async (req, res) => {
    try {
      res.json(ok(await reviewRequest(actorOf(req), String(req.params.id), req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.post(
  "/quality-inspection-requests/:id/appointments/:appointmentId/no-show",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_REVIEW),
  async (req, res) => {
    try {
      res.json(ok(await markNoShow(actorOf(req), String(req.params.id), String(req.params.appointmentId))));
    } catch (err) {
      respondError(res, err);
    }
  },
);

// ── Execution (assigned officer) ──
const execPerm = requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_EXECUTE);
router.post("/quality-inspection-requests/:id/start-inspection", requireAuth, execPerm, async (req, res) => {
  try {
    res.status(201).json(ok(await startInspection(actorOf(req), String(req.params.id))));
  } catch (err) {
    respondError(res, err);
  }
});
router.put("/quality-inspection-requests/:id/result-draft", requireAuth, execPerm, async (req, res) => {
  try {
    res.json(
      ok(
        await saveResultDraft(
          actorOf(req),
          String(req.params.id),
          req.body?.items ?? [],
          req.body?.measurementGroups,
          {
            // Optional offline-lease coordinates (backward-compatible; online path omits them).
            sessionId: req.body?.sessionId ?? null,
            baseServerVersion: req.body?.baseServerVersion != null ? Number(req.body.baseServerVersion) : null,
            inspectionId: req.body?.inspectionId ?? null,
          },
          req.body?.measurementGroupsClientUpdatedAt ?? null,
        ),
      ),
    );
  } catch (err) {
    respondError(res, err);
  }
});
router.post("/quality-inspection-requests/:id/complete-inspection", requireAuth, execPerm, async (req, res) => {
  try {
    res.json(
      ok(
        await completeInspection(actorOf(req), String(req.params.id), {
          sessionId: req.body?.sessionId ?? null,
          baseServerVersion: req.body?.baseServerVersion != null ? Number(req.body.baseServerVersion) : null,
          inspectionId: req.body?.inspectionId ?? null,
        }),
      ),
    );
  } catch (err) {
    respondError(res, err);
  }
});
// Task 3.3-tail — void the active inspection + reopen for a superseding re-inspection.
// Government correction action; blocked once the fee is paid / result signed / SD issued.
router.post(
  "/quality-inspection-requests/:id/void-inspection",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_RESULT_VOID),
  async (req, res) => {
    try {
      res.json(
        ok(
          await voidInspection(actorOf(req), String(req.params.id), {
            reason: String(req.body?.reason ?? ""),
            expectedVersion: req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined,
          }),
        ),
      );
    } catch (err) {
      respondError(res, err);
    }
  },
);
router.get("/quality-inspection-requests/:id/result", requireAuth, readFlag, async (req, res) => {
  try {
    res.json(ok(await getResult(actorOf(req), String(req.params.id))));
  } catch (err) {
    respondError(res, err);
  }
});

// ── Templates (admin) ──
const tmplPerm = requirePermission(WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_REVIEW);
router.get("/quality-inspection-templates/active", requireAuth, async (req, res) => {
  try {
    res.json(ok(await getActiveTemplate(req.query.mineral ? String(req.query.mineral) : null)));
  } catch (err) {
    respondError(res, err);
  }
});
router.post("/quality-inspection-templates", requireAuth, tmplPerm, async (req, res) => {
  try {
    res.status(201).json(ok(await createTemplate(req.body?.mineralScope ?? null, req.body?.items ?? [])));
  } catch (err) {
    respondError(res, err);
  }
});
router.post("/quality-inspection-templates/:id/publish", requireAuth, tmplPerm, async (req, res) => {
  try {
    await publishTemplate(String(req.params.id));
    res.json(ok({ id: String(req.params.id), status: "published" }));
  } catch (err) {
    respondError(res, err);
  }
});

export default router;
