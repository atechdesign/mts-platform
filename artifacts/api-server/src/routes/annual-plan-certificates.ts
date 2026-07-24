import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middlewares/require-auth";
import {
  requirePermission,
  requireAnyPermission,
  loadRolePermissionKeys,
} from "../middlewares/require-permission";
import { canonicalRoleId } from "../middlewares/require-role";
import {
  WORKFLOW_PERMISSION_KEYS,
  configurePermissionForSigningScope,
  resolvePermission,
} from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import { ok, okPaginated } from "../lib/api-response";
import { parsePagination } from "../lib/pagination";
import {
  getCertificate,
  listCertificateRegister,
  renderAnnualPlanCertificateArtifact,
  verifyCertificateByToken,
  revokeCertificate,
} from "../services/annual-plan-certificate.service";
import {
  createSigningAuthority,
  listSigningAuthorities,
} from "../services/annual-plan-signing-authority.service";

/**
 * Annual Plan certificate + signing-authority routes (Task 1.4). Public verify
 * is unauthenticated and returns NO signature/stamp. Certificate detail is
 * scoped; revoke and signing-authority config are permission-gated.
 */

const router = Router();

function actorOf(req: Request) {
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

async function readFlag(req: Request, res: Response, next: NextFunction): Promise<void> {
  const cid = (req.user as { companyId?: unknown } | undefined)?.companyId;
  const enabled = await isFlagEnabled(WORKFLOW_FLAGS.ANNUAL_PLAN_V2_READ, {
    companyId: cid != null ? Number(cid) : null,
  });
  if (!enabled) {
    res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
    return;
  }
  next();
}

// PUBLIC — verify by high-entropy token; never returns signature/stamp.
router.get("/verify/annual-plan-certificates/:token", async (req: Request, res: Response) => {
  const result = await verifyCertificateByToken(String(req.params.token));
  if (!result) {
    res.status(404).json({ error: "NOT_FOUND", message: "Certificate not found" });
    return;
  }
  res.json(ok(result));
});

router.get(
  "/annual-plan-certificates/register",
  requireAuth,
  readFlag,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_MINISTER_REGISTER_READ),
  async (req: Request, res: Response) => {
    try {
      const params = parsePagination(req, {
        sortable: ["issuedAt", "createdAt", "certificateNumber", "companyName", "planYear", "status"],
        defaultSort: "issuedAt",
        defaultOrder: "desc",
      });
      const rawYear = req.query.year;
      const yearValue = rawYear == null || rawYear === "" ? undefined : Number(rawYear);
      if (yearValue !== undefined && (!Number.isInteger(yearValue) || yearValue < 2000)) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "year must be a valid integer" });
        return;
      }
      const status =
        typeof req.query.status === "string" && req.query.status.trim()
          ? req.query.status.trim()
          : undefined;
      const result = await listCertificateRegister(params, {
        status,
        year: yearValue,
      });
      res.json(okPaginated(result.data, result.pagination));
    } catch (err) {
      respondError(res, err);
    }
  },
);

router.get(
  "/annual-plan-certificates/:id/document",
  requireAuth,
  readFlag,
  async (req: Request, res: Response) => {
    try {
      const artifact = await renderAnnualPlanCertificateArtifact(actorOf(req), String(req.params.id));
      if (!artifact) {
        res.status(404).json({ error: "NOT_FOUND", message: "Certificate not found" });
        return;
      }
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
  "/annual-plan-certificates/:id",
  requireAuth,
  readFlag,
  async (req: Request, res: Response) => {
    try {
      const cert = await getCertificate(actorOf(req), String(req.params.id));
      if (!cert) {
        res.status(404).json({ error: "NOT_FOUND", message: "Certificate not found" });
        return;
      }
      res.json(ok(cert));
    } catch (err) {
      respondError(res, err);
    }
  },
);

router.post(
  "/annual-plan-certificates/:id/revoke",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_CERTIFICATE_REVOKE),
  async (req: Request, res: Response) => {
    const reason = String(req.body?.reason ?? "").trim();
    if (!reason) {
      res.status(400).json({ error: "VALIDATION_ERROR", message: "reason is required" });
      return;
    }
    try {
      const a = actorOf(req);
      await revokeCertificate(
        String(req.params.id),
        reason,
        a.id != null ? `user:${a.id}` : a.role,
      );
      res.json(ok({ id: String(req.params.id), status: "revoked" }));
    } catch (err) {
      respondError(res, err);
    }
  },
);

// Any config role may reach the endpoint; the handler enforces the strict
// scope→permission allowlist (annual config → annual scope only, quality config
// → quality_inspection_result only, movement config → the OBL + E-Permit
// scopes). Cross-scope config is 403.
const anySigningConfig = requireAnyPermission([
  WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_SIGNING_AUTHORITY_CONFIGURE,
  WORKFLOW_PERMISSION_KEYS.QUALITY_INSPECTION_SIGNING_AUTHORITY_CONFIGURE,
  WORKFLOW_PERMISSION_KEYS.MOVEMENT_SIGNING_AUTHORITY_CONFIGURE,
]);

/** True if the caller holds the specific configure permission for `scope`. */
async function callerCanConfigureScope(req: Request, scope: string): Promise<boolean> {
  const required = configurePermissionForSigningScope(scope);
  if (!required) return false; // unknown scope
  const canonical = canonicalRoleId(String((req.user as { role?: unknown })?.role ?? ""));
  const granted = await loadRolePermissionKeys(canonical);
  return resolvePermission(granted, required, canonical);
}

router.post(
  "/document-signing-authorities",
  requireAuth,
  anySigningConfig,
  async (req: Request, res: Response) => {
    const { scope, signerUserId, validFrom, validTo } = req.body ?? {};
    if (!scope || !signerUserId || !validFrom) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: "scope, signerUserId and validFrom are required",
      });
      return;
    }
    if (!configurePermissionForSigningScope(String(scope))) {
      res.status(400).json({ error: "VALIDATION_ERROR", message: `Unknown signing scope '${scope}'` });
      return;
    }
    if (!(await callerCanConfigureScope(req, String(scope)))) {
      res.status(403).json({ error: "FORBIDDEN", message: `Not permitted to configure scope '${scope}'` });
      return;
    }
    try {
      const a = actorOf(req);
      const result = await createSigningAuthority({
        scope: String(scope),
        signerUserId: Number(signerUserId),
        validFrom: new Date(validFrom),
        validTo: validTo ? new Date(validTo) : null,
        createdBy: a.id != null ? `user:${a.id}` : a.role,
      });
      res.status(201).json(ok(result));
    } catch (err) {
      respondError(res, err);
    }
  },
);

router.get(
  "/document-signing-authorities",
  requireAuth,
  anySigningConfig,
  async (req: Request, res: Response) => {
    try {
      const scope = req.query.scope ? String(req.query.scope) : undefined;
      // A scoped list requires the caller to hold that scope's configure permission.
      if (scope) {
        if (!(await callerCanConfigureScope(req, scope))) {
          res.status(403).json({ error: "FORBIDDEN", message: `Not permitted to read scope '${scope}'` });
          return;
        }
        res.json(ok(await listSigningAuthorities(scope)));
        return;
      }
      // Unscoped: return only the scopes the caller is authorized to configure.
      const all = await listSigningAuthorities();
      const filtered = [];
      for (const a of all) {
        if (await callerCanConfigureScope(req, a.scope)) filtered.push(a);
      }
      res.json(ok(filtered));
    } catch (err) {
      respondError(res, err);
    }
  },
);

export default router;
