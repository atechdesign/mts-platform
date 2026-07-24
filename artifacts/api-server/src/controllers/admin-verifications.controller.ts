import { Request, Response } from "express";
import { z } from "zod";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "../db";
import { companyVerificationsTable } from "../db/schema";
import { ok, okPaginated, fail } from "../lib/api-response";
import { parsePagination } from "../lib/pagination";
import { CACHE_TAGS } from "../lib/cache-tags";
import { cache } from "../lib/cache";
import { companyVerificationApprovalService } from "../services/company-verification-approval.service";
import { createNotification } from "../lib/notify";

const SORTABLE = ["id", "tin", "status", "submittedAt", "createdAt"] as const;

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

const sectionApproveSchema = z.object({
  sectionKey: z.string().min(1),
  comment: z.string().optional(),
});
const sectionRejectSchema = z.object({
  sectionKey: z.string().min(1),
  reason: z.string().min(10),
});
const finalApproveSchema = z.object({ comment: z.string().optional() });
const finalRejectSchema = z.object({ reason: z.string().min(10) });
const bulkFinalApproveSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
  comment: z.string().optional(),
});
const bulkFinalRejectSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
  reason: z.string().min(10),
});

export class AdminVerificationsController {
  // Notify the submitting company that their business verification was decided.
  private static async notifyVerificationDecision(
    id: number,
    approved: boolean,
    req: Request,
  ): Promise<void> {
    try {
      const [row] = await db
        .select()
        .from(companyVerificationsTable)
        .where(eq(companyVerificationsTable.id, id))
        .limit(1);
      if (!row) return;
      await createNotification({
        type: approved ? "verification_approved" : "verification_rejected",
        titleLo: approved ? "ການຢືນຢັນທຸລະກິດຖືກອະນຸມັດ" : "ການຢືນຢັນທຸລະກິດຖືກປະຕິເສດ",
        titleEn: approved ? "Business verification approved" : "Business verification rejected",
        messageLo: approved
          ? "ບໍລິສັດຂອງທ່ານສາມາດແຈ້ງຈຳໜ່າຍ ຫຼື ຂໍໂຄວຕ້າໄດ້ແລ້ວ"
          : "ກະລຸນາກວດເບິ່ງ ແລະ ສົ່ງຂໍ້ມູນຄືນໃໝ່",
        messageEn: approved
          ? "Your company can now declare sales / request quota."
          : "Please review the notes and resubmit.",
        recipientUserIds: (row as any).userId ? [(row as any).userId] : undefined,
        recipientCompanyId: (row as any).companyId ?? undefined,
        link: `/verification/${id}`,
        entityId: id,
        actorName: req.user?.email,
      });
    } catch (e) {
      console.warn("[verifications] notify failed:", (e as Error).message);
    }
  }

  static async list(req: Request, res: Response) {
    try {
      await companyVerificationApprovalService.reconcileFinalApprovedVerificationState();
      const params = parsePagination(req, {
        sortable: SORTABLE,
        defaultSort: "createdAt",
        defaultOrder: "desc",
      });
      const status = (req.query.status as string | undefined)?.trim();
      const filters = [];
      if (status && status !== "all") {
        filters.push(eq(companyVerificationsTable.status, status));
      }
      if (params.search) {
        const like = `%${params.search}%`;
        filters.push(
          or(ilike(companyVerificationsTable.tin, like))!,
        );
      }
      const where = filters.length ? and(...filters) : undefined;

      const sortCol =
        params.sort === "tin"
          ? companyVerificationsTable.tin
          : params.sort === "status"
            ? companyVerificationsTable.status
            : params.sort === "submittedAt"
              ? companyVerificationsTable.submittedAt
              : params.sort === "id"
                ? companyVerificationsTable.id
                : companyVerificationsTable.createdAt;
      const orderBy =
        params.order === "asc" ? asc(sortCol) : desc(sortCol);

      const key = `mts:company-verifications:admin-list:${cache.hashKey({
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
                .from(companyVerificationsTable)
                .where(where)
                .orderBy(orderBy)
                .limit(params.pageSize)
                .offset(params.offset)
            : db
                .select()
                .from(companyVerificationsTable)
                .orderBy(orderBy)
                .limit(params.pageSize)
                .offset(params.offset);
          const countQuery = where
            ? db
                .select({ count: sql<number>`count(*)::int` })
                .from(companyVerificationsTable)
                .where(where)
            : db
                .select({ count: sql<number>`count(*)::int` })
                .from(companyVerificationsTable);
          const [rows, countRows] = await Promise.all([dataQuery, countQuery]);
          return { rows, total: Number(countRows[0]?.count ?? 0) };
        },
        { tags: [CACHE_TAGS.COMPANY_VERIFICATIONS], ttl: 30 },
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
      return res.status(500).json(fail(err.message));
    }
  }

  static async pendingCount(_req: Request, res: Response) {
    try {
      await companyVerificationApprovalService.reconcileFinalApprovedVerificationState();
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(companyVerificationsTable)
        .where(eq(companyVerificationsTable.status, "pending"));
      return res.json(ok({ count: Number(row?.count ?? 0) }));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async statistics(_req: Request, res: Response) {
    try {
      await companyVerificationApprovalService.reconcileFinalApprovedVerificationState();
      const rows = await db
        .select({
          status: companyVerificationsTable.status,
          count: sql<number>`count(*)::int`,
        })
        .from(companyVerificationsTable)
        .groupBy(companyVerificationsTable.status);
      const breakdown = {
        pending: 0,
        approved: 0,
        rejected: 0,
        section_in_review: 0,
        section_rejected: 0,
        total: 0,
      };
      for (const r of rows) {
        const n = Number(r.count ?? 0);
        breakdown.total += n;
        if (r.status === "pending") breakdown.pending = n;
        else if (r.status === "approved") breakdown.approved = n;
        else if (r.status === "rejected") breakdown.rejected = n;
        else if (r.status === "section_in_review") breakdown.section_in_review = n;
        else if (r.status === "section_rejected") breakdown.section_rejected = n;
      }
      return res.json(ok(breakdown));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async getOne(req: Request, res: Response) {
    try {
      await companyVerificationApprovalService.reconcileFinalApprovedVerificationState();
      const id = parseId(req.params.id);
      if (!Number.isFinite(id))
        return res.status(400).json(fail("Invalid id"));
      const [row] = await db
        .select()
        .from(companyVerificationsTable)
        .where(eq(companyVerificationsTable.id, id))
        .limit(1);
      if (!row) return res.status(404).json(fail("Not found"));
      const approvals =
        await companyVerificationApprovalService.getApprovalHistory(id);
      return res.json(ok({ verification: row, approvals }));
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
        await companyVerificationApprovalService.getApprovalHistory(id);
      return res.json(ok(rows));
    } catch (err: any) {
      return res.status(500).json(fail(err.message));
    }
  }

  static async approveSection(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = sectionApproveSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const result =
        await companyVerificationApprovalService.approveSection(
          id,
          parsed.data.sectionKey,
          actor,
          parsed.data.comment,
        );
      return res.json(ok(result));
    } catch (err: any) {
      const msg = err?.message ?? "Server error";
      if (msg.startsWith("INVALID_SECTION_KEY"))
        return res.status(400).json(fail(msg, "INVALID_SECTION_KEY"));
      return res.status(500).json(fail(msg));
    }
  }

  static async rejectSection(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = sectionRejectSchema.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json(fail("sectionKey + reason (min 10) required", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const result =
        await companyVerificationApprovalService.rejectSection(
          id,
          parsed.data.sectionKey,
          actor,
          parsed.data.reason,
        );
      return res.json(ok(result));
    } catch (err: any) {
      const msg = err?.message ?? "Server error";
      if (msg.startsWith("INVALID_SECTION_KEY"))
        return res.status(400).json(fail(msg, "INVALID_SECTION_KEY"));
      if (msg === "REASON_TOO_SHORT")
        return res
          .status(400)
          .json(fail("Reason too short", "REASON_TOO_SHORT"));
      return res.status(500).json(fail(msg));
    }
  }

  static async approveFinal(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = finalApproveSchema.safeParse(req.body ?? {});
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const result = await companyVerificationApprovalService.finalApprove(
        id,
        actor,
        parsed.data.comment,
      );
      void AdminVerificationsController.notifyVerificationDecision(id, true, req);
      return res.json(ok(result));
    } catch (err: any) {
      const msg = err?.message ?? "Server error";
      if (msg.startsWith("SECTIONS_NOT_ALL_APPROVED"))
        return res
          .status(409)
          .json(fail(msg, "SECTIONS_NOT_ALL_APPROVED"));
      return res.status(500).json(fail(msg));
    }
  }

  // Bulk variants — only operate on the final approval gate. Section-level
  // bulk operations would need a sectionKey per id and add little value; we
  // only support batch FINAL approve/reject (after all sections approved).
  static async bulkFinalApprove(req: Request, res: Response) {
    const parsed = bulkFinalApproveSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const results: Array<{ id: number; ok: boolean; error?: string }> = [];
      for (const id of parsed.data.ids) {
        try {
          await companyVerificationApprovalService.finalApprove(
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
    } catch (err: any) {
      return res.status(500).json(fail(err?.message ?? "Server error"));
    }
  }

  static async bulkFinalReject(req: Request, res: Response) {
    const parsed = bulkFinalRejectSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json(fail("Invalid body", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const results: Array<{ id: number; ok: boolean; error?: string }> = [];
      for (const id of parsed.data.ids) {
        try {
          await companyVerificationApprovalService.finalReject(
            id,
            actor,
            parsed.data.reason,
          );
          results.push({ id, ok: true });
        } catch (err: any) {
          results.push({ id, ok: false, error: err?.message ?? "error" });
        }
      }
      return res.json(ok({ results }));
    } catch (err: any) {
      return res.status(500).json(fail(err?.message ?? "Server error"));
    }
  }

  static async rejectFinal(req: Request, res: Response) {
    const id = parseId(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json(fail("Invalid id"));
    const parsed = finalRejectSchema.safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json(fail("reason (min 10) required", "INVALID_BODY"));
    try {
      const actor = buildActor(req);
      const result = await companyVerificationApprovalService.finalReject(
        id,
        actor,
        parsed.data.reason,
      );
      void AdminVerificationsController.notifyVerificationDecision(id, false, req);
      return res.json(ok(result));
    } catch (err: any) {
      return res.status(500).json(fail(err?.message ?? "Server error"));
    }
  }
}
