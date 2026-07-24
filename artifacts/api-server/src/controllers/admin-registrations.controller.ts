import { Request, Response } from "express";
import { z } from "zod";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "../db";
import { registerRequestsTable } from "../db/schema";
import { ok, okPaginated, fail } from "../lib/api-response";
import { parsePagination } from "../lib/pagination";
import { CACHE_TAGS } from "../lib/cache-tags";
import { cache } from "../lib/cache";
import { registrationApprovalService } from "../services/registration-approval.service";

const SORTABLE = ["id", "trackId", "status", "createdAt"] as const;

function parseId(raw: string | string[]): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return parseInt(v ?? "", 10);
}

function buildActor(req: Request) {
  if (!req.user) throw new Error("UNAUTHENTICATED");
  return {
    id: parseInt(req.user.id, 10) || 0,
    name: req.user.email,
    role: req.user.role,
    email: req.user.email,
    ipAddress: req.ip || req.headers["x-forwarded-for"]?.toString() || "0.0.0.0",
  };
}

const approveSchema = z.object({ comment: z.string().optional() });
const rejectSchema = z.object({
  reason: z.string().min(10),
  notifyApplicant: z.boolean().optional(),
});
const bulkApproveSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
  comment: z.string().optional(),
});
const bulkRejectSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
  reason: z.string().min(10),
});

export class AdminRegistrationsController {
  static async list(req: Request, res: Response) {
    try {
      const params = parsePagination(req, {
        sortable: SORTABLE,
        defaultSort: "createdAt",
        defaultOrder: "desc",
      });
      const status = (req.query.status as string | undefined)?.trim();

      const filters = [];
      if (status && status !== "all") {
        filters.push(eq(registerRequestsTable.status, status));
      }
      if (params.search) {
        const like = `%${params.search}%`;
        filters.push(
          or(
            ilike(registerRequestsTable.trackId, like),
            ilike(registerRequestsTable.businessId, like),
            ilike(registerRequestsTable.contactEmail, like),
            ilike(registerRequestsTable.contactPhone, like),
          )!,
        );
      }
      const where = filters.length ? and(...filters) : undefined;

      const sortCol =
        params.sort === "trackId"
          ? registerRequestsTable.trackId
          : params.sort === "status"
            ? registerRequestsTable.status
            : params.sort === "id"
              ? registerRequestsTable.id
              : registerRequestsTable.createdAt;
      const orderBy =
        params.order === "asc" ? asc(sortCol) : desc(sortCol);

      const key = `mts:registrations:list:${cache.hashKey({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
        sort: params.sort,
        order: params.order,
        status,
      })}`;
      const result = await cache.getOrSet(
        key,
        async () => {
          const dataQuery = where
            ? db
                .select()
                .from(registerRequestsTable)
                .where(where)
                .orderBy(orderBy)
                .limit(params.pageSize)
                .offset(params.offset)
            : db
                .select()
                .from(registerRequestsTable)
                .orderBy(orderBy)
                .limit(params.pageSize)
                .offset(params.offset);
          const countQuery = where
            ? db
                .select({ count: sql<number>`count(*)::int` })
                .from(registerRequestsTable)
                .where(where)
            : db
                .select({ count: sql<number>`count(*)::int` })
                .from(registerRequestsTable);
          const [rows, countRows] = await Promise.all([dataQuery, countQuery]);
          const total = Number(countRows[0]?.count ?? 0);
          return { rows, total };
        },
        { tags: [CACHE_TAGS.REGISTRATIONS], ttl: 30 },
      );

      const totalPages =
        params.pageSize > 0 ? Math.ceil(result.total / params.pageSize) : 0;
      return res.json(
        okPaginated(result.rows, {
          page: params.page,
          pageSize: params.pageSize,
          total: result.total,
          totalPages,
          hasMore: params.page < totalPages,
        }),
      );
    } catch (err: any) {
      console.error("[admin-registrations] list error:", err);
      return res.status(500).json(fail(err.message ?? "Database error"));
    }
  }

  static async pendingCount(_req: Request, res: Response) {
    try {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(registerRequestsTable)
        .where(eq(registerRequestsTable.status, "pending"));
      return res.json(ok({ count: Number(row?.count ?? 0) }));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async statistics(_req: Request, res: Response) {
    try {
      const rows = await db
        .select({
          status: registerRequestsTable.status,
          count: sql<number>`count(*)::int`,
        })
        .from(registerRequestsTable)
        .groupBy(registerRequestsTable.status);
      const breakdown = { pending: 0, approved: 0, rejected: 0, total: 0 };
      for (const r of rows) {
        const n = Number(r.count ?? 0);
        breakdown.total += n;
        if (r.status === "pending") breakdown.pending = n;
        else if (r.status === "approved") breakdown.approved = n;
        else if (r.status === "rejected") breakdown.rejected = n;
      }
      return res.json(ok(breakdown));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async getOne(req: Request, res: Response) {
    try {
      const id = parseId(req.params.id);
      if (!Number.isFinite(id))
        return res.status(400).json(fail("Invalid id"));
      const [row] = await db
        .select()
        .from(registerRequestsTable)
        .where(eq(registerRequestsTable.id, id))
        .limit(1);
      if (!row) return res.status(404).json(fail("Not found"));
      const approvals =
        await registrationApprovalService.getApprovalHistory(id);
      return res.json(ok({ registration: row, approvals }));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async getApprovals(req: Request, res: Response) {
    try {
      const id = parseId(req.params.id);
      if (!Number.isFinite(id))
        return res.status(400).json(fail("Invalid id"));
      const rows =
        await registrationApprovalService.getApprovalHistory(id);
      return res.json(ok(rows));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async approve(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = approveSchema.safeParse(req.body ?? {});
    if (!parsed.success)
      return res
        .status(400)
        .json(fail("Invalid body", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const result = await registrationApprovalService.approveCurrentStep(
        id,
        actor,
        parsed.data.comment,
      );
      return res.json(ok(result));
    } catch (err: any) {
      const msg = err?.message ?? "Server error";
      if (msg === "NO_PENDING_STEP")
        return res
          .status(409)
          .json(fail("Already terminal", "ALREADY_TERMINAL"));
      if (msg.startsWith("EMAIL_TAKEN"))
        return res.status(409).json(fail(msg, "EMAIL_TAKEN"));
      console.error("[admin-registrations] approve error:", err);
      return res.status(500).json(fail(msg));
    }
  }

  static async bulkApprove(req: Request, res: Response) {
    const parsed = bulkApproveSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    const actor = buildActor(req);
    const results: Array<{ id: number; ok: boolean; error?: string }> = [];
    for (const id of parsed.data.ids) {
      try {
        await registrationApprovalService.approveCurrentStep(
          id,
          actor,
          parsed.data.comment,
        );
        results.push({ id, ok: true });
      } catch (err: any) {
        results.push({ id, ok: false, error: err?.message ?? "error" });
      }
    }
    return res.json(ok({ results }));
  }

  static async bulkReject(req: Request, res: Response) {
    const parsed = bulkRejectSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    const actor = buildActor(req);
    const results: Array<{ id: number; ok: boolean; error?: string }> = [];
    for (const id of parsed.data.ids) {
      try {
        await registrationApprovalService.rejectAtCurrentStep(
          id,
          actor,
          parsed.data.reason,
          true,
        );
        results.push({ id, ok: true });
      } catch (err: any) {
        results.push({ id, ok: false, error: err?.message ?? "error" });
      }
    }
    return res.json(ok({ results }));
  }

  static async reject(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = rejectSchema.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json(
          fail(
            "Reason required (min 10 chars)",
            "INVALID_BODY",
          ),
        );
    try {
      const actor = buildActor(req);
      const result = await registrationApprovalService.rejectAtCurrentStep(
        id,
        actor,
        parsed.data.reason,
        parsed.data.notifyApplicant ?? true,
      );
      return res.json(ok(result));
    } catch (err: any) {
      const msg = err?.message ?? "Server error";
      if (msg === "NO_PENDING_STEP")
        return res
          .status(409)
          .json(fail("Already terminal", "ALREADY_TERMINAL"));
      if (msg === "REASON_TOO_SHORT")
        return res
          .status(400)
          .json(fail("Reason too short", "REASON_TOO_SHORT"));
      console.error("[admin-registrations] reject error:", err);
      return res.status(500).json(fail(msg));
    }
  }
}
