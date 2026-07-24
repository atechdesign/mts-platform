import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { loadRolePermissionKeys } from "../middlewares/require-permission";
import { canonicalRoleId } from "../middlewares/require-role";
import {
  configurePermissionForFormulaModule,
  resolvePermission,
} from "../lib/workflow-permission-keys";
import { ok } from "../lib/api-response";
import {
  createDraftSchema,
  previewSchema,
  publishSchema,
  listQuerySchema,
} from "../schemas/workflow-formulas";
import {
  listVersions,
  getVersion,
  createDraft,
  publishVersion,
  retireVersion,
  previewFormula,
  FormulaError,
  FormulaNotFound,
} from "../services/workflow-formula.service";
import { pool } from "../db";
import { z } from "zod";

/**
 * Versioned shared formula plane routes (Task 0.5). Every endpoint requires the
 * module's `*.configure` permission (Appendix C.2); a view permission never
 * implies configure/publish. The required key depends on the module, so it is
 * resolved per-request rather than by a static middleware. Cross-module IDOR is
 * fail-closed: an unknown module or a module the caller cannot configure returns
 * 404 (never leaks existence).
 */

const router = Router();

function actorOf(req: Request) {
  const u = req.user as { id?: unknown; role?: unknown } | undefined;
  return {
    id: u?.id != null ? Number(u.id) : null,
    role: String(u?.role ?? ""),
  };
}

function respondError(res: Response, err: unknown): void {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid request",
      details: err.flatten(),
    });
    return;
  }
  const e = err as FormulaError;
  if (e && typeof e.status === "number" && e.code) {
    res
      .status(e.status)
      .json({ error: e.code, message: e.message ?? "Request failed", details: e.details });
    return;
  }
  res.status(500).json({ error: "INTERNAL_ERROR", message: "Internal server error" });
}

/**
 * Resolve the configure permission for `moduleKey` and confirm the caller holds
 * it. Returns true if allowed; otherwise responds 404 (fail-closed) and returns
 * false. An unknown module is also masked as 404.
 */
async function assertConfigure(
  req: Request,
  res: Response,
  moduleKey: string,
): Promise<boolean> {
  const requiredKey = configurePermissionForFormulaModule(moduleKey);
  if (!requiredKey) {
    res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
    return false;
  }
  const canonical = canonicalRoleId(actorOf(req).role);
  const granted = await loadRolePermissionKeys(canonical);
  if (!resolvePermission(granted, requiredKey, canonical)) {
    // Mask as 404: do not reveal that the module/version exists to a caller who
    // cannot configure it (cross-module IDOR).
    res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
    return false;
  }
  return true;
}

// GET /api/workflow-formulas?module=… — list versions of one module.
router.get("/workflow-formulas", requireAuth, async (req: Request, res: Response) => {
  try {
    const q = listQuerySchema.parse(req.query);
    if (!(await assertConfigure(req, res, q.module))) return;
    const { rows, total } = await listVersions(pool, q.module, {
      page: q.page,
      pageSize: q.pageSize,
    });
    res.json(
      ok({
        items: rows,
        pagination: {
          page: q.page,
          pageSize: q.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
          hasMore: q.page * q.pageSize < total,
        },
      }),
    );
  } catch (err) {
    respondError(res, err);
  }
});

// POST /api/workflow-formulas/preview — safe evaluate, never persists.
router.post("/workflow-formulas/preview", requireAuth, async (req: Request, res: Response) => {
  try {
    const body = previewSchema.parse(req.body);
    if (!(await assertConfigure(req, res, body.moduleKey))) return;
    const result = previewFormula({
      expression: body.expression,
      variables: body.variables,
      sampleInputs: body.sampleInputs,
      currency: body.currency,
      unit: body.unit,
    });
    res.json(ok(result));
  } catch (err) {
    respondError(res, err);
  }
});

// POST /api/workflow-formulas — create a new draft.
router.post("/workflow-formulas", requireAuth, async (req: Request, res: Response) => {
  try {
    const body = createDraftSchema.parse(req.body);
    if (!(await assertConfigure(req, res, body.moduleKey))) return;
    const row = await createDraft(pool, {
      moduleKey: body.moduleKey,
      expression: body.expression,
      variables: body.variables,
      currency: body.currency,
      unit: body.unit,
      supersedesId: body.supersedesId ?? null,
      actor: actorOf(req).id != null ? String(actorOf(req).id) : null,
    });
    res.status(201).json(ok(row));
  } catch (err) {
    respondError(res, err);
  }
});

// GET /api/workflow-formulas/:id — one version.
router.get("/workflow-formulas/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const row = await getVersion(pool, String(req.params.id));
    if (!row) throw FormulaNotFound();
    if (!(await assertConfigure(req, res, row.moduleKey))) return;
    res.json(ok(row));
  } catch (err) {
    respondError(res, err);
  }
});

// POST /api/workflow-formulas/:id/versions — new draft version superseding one.
router.post(
  "/workflow-formulas/:id/versions",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const base = await getVersion(pool, String(req.params.id));
      if (!base) throw FormulaNotFound();
      if (!(await assertConfigure(req, res, base.moduleKey))) return;
      const body = createDraftSchema
        .omit({ moduleKey: true, supersedesId: true })
        .parse(req.body);
      const row = await createDraft(pool, {
        moduleKey: base.moduleKey,
        expression: body.expression,
        variables: body.variables,
        currency: body.currency,
        unit: body.unit,
        supersedesId: base.id,
        actor: actorOf(req).id != null ? String(actorOf(req).id) : null,
      });
      res.status(201).json(ok(row));
    } catch (err) {
      respondError(res, err);
    }
  },
);

// POST /api/workflow-formulas/:id/publish — immutable draft → published.
router.post(
  "/workflow-formulas/:id/publish",
  requireAuth,
  async (req: Request, res: Response) => {
    const client = await pool.connect();
    try {
      const base = await getVersion(client, String(req.params.id));
      if (!base) throw FormulaNotFound();
      if (!(await assertConfigure(req, res, base.moduleKey))) return;
      const body = publishSchema.parse(req.body ?? {});
      await client.query("BEGIN");
      const row = await publishVersion(client, String(req.params.id), {
        effectiveFrom: body.effectiveFrom,
        effectiveTo: body.effectiveTo,
        expectedVersion: body.expectedVersion,
        representativeInputs: body.representativeInputs,
        actor: actorOf(req).id,
      });
      await client.query("COMMIT");
      res.json(ok(row));
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      respondError(res, err);
    } finally {
      client.release();
    }
  },
);

// POST /api/workflow-formulas/:id/retire — immutable published/draft → retired.
router.post(
  "/workflow-formulas/:id/retire",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const base = await getVersion(pool, String(req.params.id));
      if (!base) throw FormulaNotFound();
      if (!(await assertConfigure(req, res, base.moduleKey))) return;
      const row = await retireVersion(pool, String(req.params.id), {
        actor: actorOf(req).id,
      });
      res.json(ok(row));
    } catch (err) {
      respondError(res, err);
    }
  },
);

export default router;
