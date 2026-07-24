import { Router } from "express";
import { HrController } from "../controllers/hr.controller";
import { requireAuth } from "../middlewares/require-auth";
import { db, pool } from "../db";
import { employeesTable, foreignWorkersTable } from "../db/schema";
import { eq } from "drizzle-orm";
import {
  resolveCompanyForUser,
  isGovernmentRole,
} from "../lib/resolve-company";

/**
 * Resolve the company-id a request is allowed to read employees for.
 *  - Government / officer roles: may pass an explicit ?companyId, or null
 *    (all companies).
 *  - Company-side roles: ALWAYS forced to their own company — a client-
 *    supplied companyId is ignored so one company can't read another's
 *    workforce (passport / visa / work-permit PII).
 * Returns { companyId } on success or { error, status } when the company
 * user has no resolvable company link.
 */
async function resolveEmployeeScope(
  req: any,
  requestedCompanyId: number | null,
): Promise<{ companyId: number | null } | { error: string; status: number }> {
  if (req.user && !isGovernmentRole(req.user.role)) {
    const company = await resolveCompanyForUser(req.user.id);
    if (!company) {
      return { error: "User is not linked to a company", status: 403 };
    }
    return { companyId: company.id };
  }
  return { companyId: requestedCompanyId };
}

/**
 * Write-side scope guard. Government roles pass with `scopedCompanyId: null`
 * (may act on any employee). Company-side roles are resolved to their own
 * company AND the target employee row is verified to belong to it — a cross-
 * company id is reported as 404 (don't leak existence). `scopedCompanyId` is
 * the company the caller is locked to, used to stamp/lock writes.
 */
async function resolveEmployeeWriteScope(
  req: any,
  empId: number,
): Promise<{ scopedCompanyId: number | null } | { error: string; status: number }> {
  const scope = await resolveEmployeeScope(req, null);
  if ("error" in scope) return scope;
  if (scope.companyId == null) return { scopedCompanyId: null };
  const { rows } = await pool.query(
    `SELECT company_id FROM hr_employees WHERE id = $1`,
    [empId],
  );
  if (rows.length === 0) return { error: "Not found", status: 404 };
  if (Number(rows[0].company_id) !== scope.companyId) {
    return { error: "Not found", status: 404 };
  }
  return { scopedCompanyId: scope.companyId };
}

const router = Router();

router.get("/workforce-planning", HrController.getWorkforcePlanning);
router.get("/foreign-workers", HrController.getForeignWorkers);
router.get("/labor-management", HrController.getLaborManagement);

/* ═══════════════ Employees CRUD (labor-management module) ═══════════════
   Backs /labor-management standalone page + the ?tab=labor section on
   /company-management/:id. Foreign-worker rows (passport/visa/work
   permit) live in a lateral table; routes here keep both in sync. */

/** Helper — pick out the foreign-worker fields from a flat payload. */
function pickForeignFields(body: any) {
  return {
    passportNo: body?.passportNo ?? null,
    visaType: body?.visaType ?? null,
    visaExpiry: body?.visaExpiry ? new Date(body.visaExpiry) : null,
    workPermitNo: body?.workPermitNo ?? null,
    workPermitExpiry: body?.workPermitExpiry
      ? new Date(body.workPermitExpiry)
      : null,
  };
}

/** Helper — list employees with optional companyId filter. Joins the
 *  foreign-worker row when present so the frontend doesn't need a
 *  second round-trip. */
async function listEmployees(companyId: number | null) {
  const where = companyId
    ? `WHERE e.company_id = $1`
    : ``;
  const params = companyId ? [companyId] : [];
  const result = await pool.query(
    `SELECT
       e.id, e.emp_code AS "empCode",
       e.first_name AS "firstName", e.last_name AS "lastName",
       e.company_id AS "companyId", e.department, e.position,
       e.nationality, e.status, e.joined_at AS "joinedAt",
       e.salary_amount AS "salaryAmount", e.currency,
       e.verify_status AS "verifyStatus",
       e.category, e.sub_type AS "subType", e.role,
       fw.passport_no AS "passportNo",
       fw.visa_type AS "visaType",
       fw.visa_expiry AS "visaExpiry",
       fw.work_permit_no AS "workPermitNo",
       fw.work_permit_expiry AS "workPermitExpiry",
       c.name_lao AS "companyName"
     FROM hr_employees e
     LEFT JOIN hr_foreign_workers fw ON fw.emp_id = e.id
     LEFT JOIN companies c ON c.id = e.company_id
     ${where}
     ORDER BY e.id DESC`,
    params,
  );
  return result.rows;
}

router.get("/employees", requireAuth, async (req, res) => {
  try {
    const requested = req.query.companyId
      ? parseInt(String(req.query.companyId), 10)
      : null;
    const scope = await resolveEmployeeScope(
      req,
      Number.isFinite(requested as number) ? (requested as number) : null,
    );
    if ("error" in scope) {
      return res.status(scope.status).json({ status: "error", error: scope.error, data: [] });
    }
    const rows = await listEmployees(scope.companyId);
    return res.json({ status: "ok", data: rows });
  } catch (err: any) {
    console.error("GET /hr/employees error:", err);
    return res.status(500).json({ status: "error", data: [] });
  }
});

router.get("/employees/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id))
      return res.status(400).json({ error: "Invalid id" });
    const result = await pool.query(
      `SELECT
         e.*,
         fw.passport_no AS "passportNo",
         fw.visa_type AS "visaType",
         fw.visa_expiry AS "visaExpiry",
         fw.work_permit_no AS "workPermitNo",
         fw.work_permit_expiry AS "workPermitExpiry"
       FROM hr_employees e
       LEFT JOIN hr_foreign_workers fw ON fw.emp_id = e.id
       WHERE e.id = $1`,
      [id],
    );
    if (result.rowCount === 0)
      return res.status(404).json({ error: "Not found" });
    // Company-side users may only read their own company's employees. Treat a
    // cross-company id as not-found (don't leak existence).
    const scope = await resolveEmployeeScope(req, null);
    if ("error" in scope) {
      return res.status(scope.status).json({ status: "error", error: scope.error });
    }
    if (
      scope.companyId != null &&
      Number(result.rows[0].company_id) !== scope.companyId
    ) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json({ status: "ok", data: result.rows[0] });
  } catch (err: any) {
    console.error("GET /hr/employees/:id error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

router.post("/employees", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.empCode || !body.firstName || !body.lastName) {
      return res.status(400).json({
        error: "empCode, firstName, lastName are required",
      });
    }
    // Force company-side callers to create employees under their OWN company;
    // a government role may target the requested companyId (or null).
    const scope = await resolveEmployeeScope(
      req,
      body.companyId ? Number(body.companyId) : null,
    );
    if ("error" in scope) {
      return res
        .status(scope.status)
        .json({ status: "error", error: scope.error });
    }
    const inserted = await db
      .insert(employeesTable)
      .values({
        empCode: String(body.empCode).trim(),
        firstName: String(body.firstName).trim(),
        lastName: String(body.lastName).trim(),
        companyId: scope.companyId,
        department: body.department || null,
        position: body.position || null,
        nationality: body.nationality || "Lao",
        status: body.status || "Active",
        joinedAt: body.joinedAt ? new Date(body.joinedAt) : null,
        salaryAmount: body.salaryAmount != null ? String(body.salaryAmount) : null,
        currency: body.currency || "LAK",
        verifyStatus: body.verifyStatus || "pending",
        category: body.category || "lao",
        subType: body.subType || null,
        role: body.role || null,
      })
      .returning();
    const created = inserted[0];
    // Lateral foreign-worker row, only when category === foreign and at
    // least one foreign field came through.
    if (
      created &&
      (body.category === "foreign" || body.passportNo || body.visaType)
    ) {
      const fw = pickForeignFields(body);
      await db.insert(foreignWorkersTable).values({
        empId: created.id,
        ...fw,
      });
    }
    return res.json({ status: "ok", data: created });
  } catch (err: any) {
    console.error("POST /hr/employees error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

router.patch("/employees/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id))
      return res.status(400).json({ error: "Invalid id" });
    // Company callers may only edit their own company's employees.
    const wscope = await resolveEmployeeWriteScope(req, id);
    if ("error" in wscope) {
      return res.status(wscope.status).json({ error: wscope.error });
    }
    const body: any = req.body ?? {};
    const patch: any = {};
    if (body.empCode !== undefined) patch.empCode = String(body.empCode);
    if (body.firstName !== undefined) patch.firstName = String(body.firstName);
    if (body.lastName !== undefined) patch.lastName = String(body.lastName);
    if (body.companyId !== undefined)
      patch.companyId = body.companyId ? Number(body.companyId) : null;
    // A company caller cannot move an employee into/out of another company —
    // force the employee to stay under the caller's own company.
    if (wscope.scopedCompanyId != null) patch.companyId = wscope.scopedCompanyId;
    if (body.department !== undefined) patch.department = body.department;
    if (body.position !== undefined) patch.position = body.position;
    if (body.nationality !== undefined) patch.nationality = body.nationality;
    if (body.status !== undefined) patch.status = body.status;
    if (body.joinedAt !== undefined)
      patch.joinedAt = body.joinedAt ? new Date(body.joinedAt) : null;
    if (body.salaryAmount !== undefined)
      patch.salaryAmount = body.salaryAmount != null ? String(body.salaryAmount) : null;
    if (body.currency !== undefined) patch.currency = body.currency;
    if (body.verifyStatus !== undefined) patch.verifyStatus = body.verifyStatus;
    if (body.category !== undefined) patch.category = body.category;
    if (body.subType !== undefined) patch.subType = body.subType;
    if (body.role !== undefined) patch.role = body.role;

    const updated = await db
      .update(employeesTable)
      .set(patch)
      .where(eq(employeesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    // Foreign-worker upsert when relevant fields came in.
    const hasForeignField =
      body.passportNo !== undefined ||
      body.visaType !== undefined ||
      body.visaExpiry !== undefined ||
      body.workPermitNo !== undefined ||
      body.workPermitExpiry !== undefined;
    if (hasForeignField) {
      const fw = pickForeignFields(body);
      const existing = await db
        .select()
        .from(foreignWorkersTable)
        .where(eq(foreignWorkersTable.empId, id));
      if (existing.length > 0) {
        await db
          .update(foreignWorkersTable)
          .set(fw)
          .where(eq(foreignWorkersTable.empId, id));
      } else {
        await db.insert(foreignWorkersTable).values({ empId: id, ...fw });
      }
    }
    return res.json({ status: "ok", data: updated[0] });
  } catch (err: any) {
    console.error("PATCH /hr/employees/:id error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

router.delete("/employees/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id))
      return res.status(400).json({ error: "Invalid id" });
    // Company callers may only delete their own company's employees.
    const wscope = await resolveEmployeeWriteScope(req, id);
    if ("error" in wscope) {
      return res.status(wscope.status).json({ error: wscope.error });
    }
    // Cascade lateral foreign-worker row first to satisfy FK.
    await db
      .delete(foreignWorkersTable)
      .where(eq(foreignWorkersTable.empId, id));
    await db.delete(employeesTable).where(eq(employeesTable.id, id));
    return res.status(204).send();
  } catch (err: any) {
    console.error("DELETE /hr/employees/:id error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

// Verify toggle — flips verifyStatus between 'pending' / 'verified'.
router.post("/employees/:id/verify", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isFinite(id))
      return res.status(400).json({ error: "Invalid id" });
    // Company callers may only verify their own company's employees.
    const wscope = await resolveEmployeeWriteScope(req, id);
    if ("error" in wscope) {
      return res.status(wscope.status).json({ error: wscope.error });
    }
    const target =
      typeof req.body?.verifyStatus === "string"
        ? req.body.verifyStatus
        : null;
    const next: string =
      target === "pending" || target === "verified"
        ? target
        : "verified";
    const updated = await db
      .update(employeesTable)
      .set({ verifyStatus: next })
      .where(eq(employeesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    return res.json({ status: "ok", data: updated[0] });
  } catch (err: any) {
    console.error("POST /hr/employees/:id/verify error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

export { router as hrRouter };
