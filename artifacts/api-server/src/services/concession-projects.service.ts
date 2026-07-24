import { db, pool } from "../db";
import { concessionProjectsTable } from "../db/schema";
import { eq, ilike, or, and, desc, asc, sql, type SQL } from "drizzle-orm";

// Runtime auto-migration for the JSONB `extras` column added in
// drizzle/0019_add_concession_project_extras.sql. The drizzle schema
// declares the column, so `db.select()` generates `SELECT ..., extras,
// ...`; if migration 0019 hasn't been applied yet the query throws
// "column extras does not exist" and every list / detail / save call
// returns 500 — which is exactly the symptom the user reported as
// "no project data".
//
// We ALTER ... ADD COLUMN IF NOT EXISTS on first use, cache the
// promise to avoid redundant calls, and treat failures as soft —
// callers still get the original error in that path.
let extrasReady: Promise<void> | null = null;
async function ensureExtrasColumn(): Promise<void> {
  if (extrasReady) return extrasReady;
  extrasReady = (async () => {
    try {
      await pool.query(
        `ALTER TABLE concession_projects
           ADD COLUMN IF NOT EXISTS extras JSONB NOT NULL DEFAULT '{}'::jsonb`,
      );
    } catch (err) {
      // Don't trap the boot — log + clear the cached promise so a
      // retry on the next request can pick up a healed DB.
      extrasReady = null;
      console.warn("[concession-projects] ensureExtrasColumn failed", err);
    }
  })();
  return extrasReady;
}
import {
  paginate,
  type PaginatedResult,
  type PaginationParams,
} from "../lib/pagination";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { sanitizeConcessionProjectInput } from "../lib/concession-project-input";

interface CompanyScope {
  scopedTin?: string;
}

const SORTABLE_COLUMNS = {
  createdAt: concessionProjectsTable.createdAt,
  companyName: concessionProjectsTable.companyName,
  tin: concessionProjectsTable.tin,
  province: concessionProjectsTable.province,
} as const;

export type ConcessionProjectSortable = keyof typeof SORTABLE_COLUMNS;

export const CONCESSION_PROJECT_SORTABLE = Object.keys(
  SORTABLE_COLUMNS,
) as ConcessionProjectSortable[];

export class ConcessionProjectsService {
  /**
   * List concession projects with optional search + pagination.
   */
  static async list(
    params: PaginationParams,
    scope: CompanyScope = {},
  ): Promise<PaginatedResult<typeof concessionProjectsTable.$inferSelect>> {
    await ensureExtrasColumn();
    const searchClause: SQL | undefined = params.search
      ? or(
          ilike(concessionProjectsTable.tin, `%${params.search}%`),
          ilike(concessionProjectsTable.companyName, `%${params.search}%`),
          ilike(concessionProjectsTable.province, `%${params.search}%`),
        )
      : undefined;
    const scopeClause =
      scope.scopedTin !== undefined
        ? eq(concessionProjectsTable.tin, scope.scopedTin)
        : undefined;
    const where: SQL | undefined =
      scopeClause && searchClause
        ? and(scopeClause, searchClause)
        : (scopeClause ?? searchClause);

    const sortKey = (params.sort ?? "createdAt") as ConcessionProjectSortable;
    const sortCol =
      SORTABLE_COLUMNS[sortKey] ?? concessionProjectsTable.createdAt;
    const orderClause = params.order === "asc" ? asc(sortCol) : desc(sortCol);
    // Stable tiebreaker: every seed-imported row shares the same `created_at`,
    // so without a unique secondary key the page boundaries shuffle on any
    // UPDATE (MVCC heap rewrite) and a row can drop out of its page. Sort by
    // `id` second so pagination is deterministic across writes.
    const idTiebreak = desc(concessionProjectsTable.id);

    const dataQuery = where
      ? db
          .select()
          .from(concessionProjectsTable)
          .where(where)
          .orderBy(orderClause, idTiebreak)
      : db
          .select()
          .from(concessionProjectsTable)
          .orderBy(orderClause, idTiebreak);

    const countQuery = where
      ? db
          .select({ count: sql<number>`count(*)::int` })
          .from(concessionProjectsTable)
          .where(where)
      : db
          .select({ count: sql<number>`count(*)::int` })
          .from(concessionProjectsTable);

    return paginate(dataQuery, countQuery, params, {
      tag: CACHE_TAGS.CONCESSIONS,
      keyPrefix: scope.scopedTin
        ? `concession-projects:tin:${scope.scopedTin}`
        : "concession-projects",
      ttl: 60,
    });
  }

  static async getById(id: number) {
    await ensureExtrasColumn();
    return cache.getOrSet(
      `mts:concession-projects:id:${id}`,
      async () => {
        const result = await db
          .select()
          .from(concessionProjectsTable)
          .where(eq(concessionProjectsTable.id, id))
          .limit(1);
        return result[0] || null;
      },
      { tags: [CACHE_TAGS.CONCESSIONS], ttl: 300 },
    );
  }

  static async getByTin(tin: string) {
    await ensureExtrasColumn();
    return cache.getOrSet(
      `mts:concession-projects:tin:${tin}`,
      async () => {
        const result = await db
          .select()
          .from(concessionProjectsTable)
          .where(eq(concessionProjectsTable.tin, tin));
        return result;
      },
      { tags: [CACHE_TAGS.CONCESSIONS], ttl: 300 },
    );
  }

  static async create(data: any) {
    await ensureExtrasColumn();
    const result = await db
      .insert(concessionProjectsTable)
      .values(
        sanitizeConcessionProjectInput(data, { allowSubmitterStatus: true }),
      )
      .returning();
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
    return result[0];
  }

  static async update(id: number, data: any) {
    await ensureExtrasColumn();
    const result = await db
      .update(concessionProjectsTable)
      .set(
        sanitizeConcessionProjectInput(data, { allowSubmitterStatus: false }),
      )
      .where(eq(concessionProjectsTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
    return result[0];
  }

  /**
   * Find the id of an approved business-verification packet for a project's
   * company (matched by company_id or TIN). Null if the company hasn't passed
   * business verification. Used as the approval precondition.
   */
  private static async findApprovedVerificationId(scope: {
    companyId?: number | null;
    tin?: string | null;
  }): Promise<number | null> {
    try {
      const r = await pool.query(
        `SELECT id FROM company_verifications
          WHERE status = 'approved'
            AND ( ($1::int IS NOT NULL AND company_id = $1)
                  OR ($2::text <> '' AND tin = $2) )
          ORDER BY reviewed_at DESC NULLS LAST, id DESC
          LIMIT 1`,
        [scope.companyId ?? null, String(scope.tin ?? "")],
      );
      return r.rows[0]?.id ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Company action: move a draft/rejected project to `submitted` for admin
   * review. Idempotent-guarded against re-submitting an in-flight/approved one.
   */
  static async submit(id: number, actorUserId?: number | null) {
    await ensureExtrasColumn();
    const [row] = await db
      .select()
      .from(concessionProjectsTable)
      .where(eq(concessionProjectsTable.id, id))
      .limit(1);
    if (!row) return null;
    const cur = row.approvalStatus;
    if (cur === "submitted" || cur === "under_review" || cur === "approved") {
      const err: any = new Error(`Project is already ${cur}`);
      err.code = "INVALID_STATE";
      throw err;
    }
    const result = await db
      .update(concessionProjectsTable)
      .set({
        approvalStatus: "submitted",
        submittedAt: new Date(),
        submittedByUserId: actorUserId ?? null,
      })
      .where(eq(concessionProjectsTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
    return result[0];
  }

  /**
   * Admin action: approve or reject a submitted project. Approval requires the
   * company to be business-verified and the project to declare at least one
   * mineral plus a polygon or coordinates (ADR 0005 / Phase 2). Stamps the
   * approver, timestamp, and the verification packet id.
   */
  static async review(
    id: number,
    decision: "approve" | "reject",
    actorUserId?: number | null,
    comment?: string,
  ) {
    await ensureExtrasColumn();
    const [row] = await db
      .select()
      .from(concessionProjectsTable)
      .where(eq(concessionProjectsTable.id, id))
      .limit(1);
    if (!row) return null;

    if (decision === "reject") {
      const result = await db
        .update(concessionProjectsTable)
        .set({
          approvalStatus: "rejected",
          rejectedAt: new Date(),
          rejectionReason: comment ?? null,
          approvedByUserId: actorUserId ?? null,
        })
        .where(eq(concessionProjectsTable.id, id))
        .returning();
      await cache.invalidate(CACHE_TAGS.CONCESSIONS);
      return result[0];
    }

    // ── Approve preconditions ──
    const minerals = Array.isArray(row.mineralsAllowed)
      ? (row.mineralsAllowed as unknown[])
      : [];
    const hasMineral = minerals.length > 0 || Boolean(row.mineralType);
    if (!hasMineral) {
      const err: any = new Error(
        "Project must declare at least one mineral before approval",
      );
      err.code = "PRECONDITION_FAILED";
      throw err;
    }
    const hasGeo =
      Boolean(row.polygon) ||
      (row.latitude != null && row.longitude != null);
    if (!hasGeo) {
      const err: any = new Error(
        "Project must have a polygon or coordinates before approval",
      );
      err.code = "PRECONDITION_FAILED";
      throw err;
    }
    const verificationId =
      await ConcessionProjectsService.findApprovedVerificationId({
        companyId: row.companyId,
        tin: row.tin,
      });
    if (!verificationId) {
      const err: any = new Error(
        "Company business verification is not approved",
      );
      err.code = "BUSINESS_NOT_VERIFIED";
      throw err;
    }

    const result = await db
      .update(concessionProjectsTable)
      .set({
        approvalStatus: "approved",
        approvedAt: new Date(),
        approvedByUserId: actorUserId ?? null,
        businessVerificationId: verificationId,
        rejectionReason: null,
      })
      .where(eq(concessionProjectsTable.id, id))
      .returning();
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
    return result[0];
  }

  /**
   * Hard-delete the project row. Throws an Error tagged with code
   * `HAS_REFERENCES` when the project is referenced by other modules
   * — the controller maps that to a 409 with a human-readable message
   * so the UI can explain to the operator what blocks the delete.
   *
   * The check uses raw SQL so we don't have to import every
   * dependent module's schema here. Tables checked (all via the
   * concession_project_id lineage FK added in ADR 0005 / Phase 1):
   *   - quota_plans (concession_project_id)        — annual quota
   *   - quota_sales (concession_project_id)         — sales plan
   *   - calculations (concession_project_id)        — resource calculation
   *   - sales_declarations (concession_project_id)  — sales declaration
   *
   * NOTE: this previously pointed at annual_quotas / quota_sales.project_id /
   * resource_calculations.project_id — none of which exist — so every check
   * threw and was silently swallowed, making the guard a no-op. Fixed once
   * the real lineage column landed.
   */
  static async remove(id: number) {
    await ensureExtrasColumn();
    // Confirm the row exists first so 404 vs 409 stay distinct.
    const existing = await db
      .select({ id: concessionProjectsTable.id })
      .from(concessionProjectsTable)
      .where(eq(concessionProjectsTable.id, id))
      .limit(1);
    if (existing.length === 0) {
      return null;
    }

    const counts: Array<{ table: string; label: string; count: number }> = [];
    const checkTable = async (table: string, label: string, column: string) => {
      try {
        const r = await db.execute(
          sql.raw(
            `SELECT COUNT(*)::int AS c FROM ${table} WHERE ${column} = ${id}`,
          ),
        );
        const row = (r as any).rows?.[0] ?? (r as any)[0];
        const c = Number(row?.c ?? row?.count ?? 0);
        if (c > 0) counts.push({ table, label, count: c });
      } catch {
        // Table may not exist in this environment — skip silently.
      }
    };
    await checkTable("quota_plans", "ໂຄຕ້າປະຈຳປີ", "concession_project_id");
    await checkTable("quota_sales", "ແຜນຈຳໜ່າຍ", "concession_project_id");
    await checkTable(
      "calculations",
      "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
      "concession_project_id",
    );
    await checkTable(
      "sales_declarations",
      "ໃບແຈ້ງການຈຳໜ່າຍ",
      "concession_project_id",
    );

    if (counts.length > 0) {
      const summary = counts
        .map((c) => `${c.label} ${c.count} ລາຍການ`)
        .join(", ");
      const err: any = new Error(
        `ບໍ່ສາມາດລົບໂຄງການນີ້ໄດ້ — ມີ ${summary} ອ້າງອີງຢູ່`,
      );
      err.code = "HAS_REFERENCES";
      err.details = counts;
      throw err;
    }

    await db
      .delete(concessionProjectsTable)
      .where(eq(concessionProjectsTable.id, id));
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
    return { id };
  }
}
