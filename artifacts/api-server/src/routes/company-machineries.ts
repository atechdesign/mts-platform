import { Router } from "express";
import { db, pool } from "../db";
import {
  companiesTable,
  companyMachineriesTable,
  companyMachineryContractsTable,
} from "../db/schema";
import { and, desc, eq, getTableColumns, inArray } from "drizzle-orm";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";
import {
  isGovernmentRole,
  resolveCompanyForUser,
} from "../lib/resolve-company";
import {
  assertApprovedConcessionForCompany,
  CONCESSION_POLICY_ERROR_CODES,
} from "../lib/concession-policy";

const router = Router();

router.use(requireAuth);

const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
]);

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role);
}

function policyStatus(err: any): number {
  if (CONCESSION_POLICY_ERROR_CODES.includes(err?.code)) return 409;
  return /not found/i.test(String(err?.message ?? "")) ? 404 : 500;
}

type ContractStatus = "active" | "expiring_soon" | "expired" | "upcoming";

type MachineryContractRow = typeof companyMachineryContractsTable.$inferSelect;

function dateOnly(value: string | Date | null | undefined): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function todayDateOnly(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function daysBetween(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return Number.POSITIVE_INFINITY;
  return Math.round((end - start) / 86_400_000);
}

function resolveContractStatus(
  contract: Pick<MachineryContractRow, "startDate" | "endDate">,
  today = todayDateOnly(),
): ContractStatus {
  const startDate = dateOnly(contract.startDate);
  const endDate = dateOnly(contract.endDate);
  if (endDate < today) return "expired";
  if (startDate > today) return "upcoming";
  return daysBetween(today, endDate) <= 30 ? "expiring_soon" : "active";
}

function mapContract(row: MachineryContractRow) {
  return {
    id: row.id,
    machineryId: row.machineryId,
    contractNumber: row.contractNumber,
    contractYear: row.contractYear,
    startDate: dateOnly(row.startDate),
    endDate: dateOnly(row.endDate),
    status: resolveContractStatus(row),
    documentUrl: row.documentUrl ?? null,
    note: row.note ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function pickCurrentContract(rows: MachineryContractRow[]) {
  const mapped = rows.map(mapContract);
  const active = mapped
    .filter((row) => row.status === "active" || row.status === "expiring_soon")
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
  if (active[0]) return active[0];

  const upcoming = mapped
    .filter((row) => row.status === "upcoming")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (upcoming[0]) return upcoming[0];

  const expired = mapped
    .filter((row) => row.status === "expired")
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
  return expired[0] ?? null;
}

async function attachCurrentContracts<T extends { id: number }>(rows: T[]) {
  if (rows.length === 0) return rows.map((row) => ({ ...row, currentContract: null }));
  const ids = rows
    .map((row) => Number(row.id))
    .filter((id) => Number.isFinite(id));
  if (ids.length === 0) return rows.map((row) => ({ ...row, currentContract: null }));

  const contracts = await db
    .select()
    .from(companyMachineryContractsTable)
    .where(inArray(companyMachineryContractsTable.machineryId, ids))
    .orderBy(desc(companyMachineryContractsTable.endDate));

  const byMachinery = new Map<number, MachineryContractRow[]>();
  for (const contract of contracts) {
    const existing = byMachinery.get(contract.machineryId) ?? [];
    existing.push(contract);
    byMachinery.set(contract.machineryId, existing);
  }

  return rows.map((row) => ({
    ...row,
    currentContract: pickCurrentContract(byMachinery.get(Number(row.id)) ?? []),
  }));
}

function assertDateOnly(value: unknown, field: string): string {
  const text = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const err: any = new Error(`${field} must be YYYY-MM-DD`);
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }
  return text;
}

function normalizeContractBody(body: Record<string, any>, userId: number | null) {
  const contractNumber = String(body.contractNumber ?? body.contract_number ?? "").trim();
  if (!contractNumber) {
    const err: any = new Error("contractNumber is required");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }
  const startDate = assertDateOnly(body.startDate ?? body.start_date, "startDate");
  const endDate = assertDateOnly(body.endDate ?? body.end_date, "endDate");
  if (endDate < startDate) {
    const err: any = new Error("endDate must be on or after startDate");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }
  const contractYear = Number(body.contractYear ?? body.contract_year ?? startDate.slice(0, 4));
  if (!Number.isInteger(contractYear) || contractYear < 2000 || contractYear > 2100) {
    const err: any = new Error("contractYear must be between 2000 and 2100");
    err.status = 400;
    err.code = "VALIDATION_ERROR";
    throw err;
  }
  return {
    contractNumber,
    contractYear,
    startDate,
    endDate,
    status: resolveContractStatus({ startDate, endDate }),
    documentUrl: String(body.documentUrl ?? body.document_url ?? "").trim() || null,
    note: String(body.note ?? "").trim() || null,
    createdByUserId: userId,
    updatedByUserId: userId,
  };
}

let machinerySyncDone = false;
async function ensureMachineryTable() {
  if (machinerySyncDone) return;
  // Create the table at runtime if it doesn't already exist (matches the
  // pattern used by companies.ts → syncCompaniesFromOperationalData).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_machineries (
      id serial PRIMARY KEY,
      company_id integer NOT NULL REFERENCES companies(id),
      name varchar(255) NOT NULL,
      brand varchar(100),
      model varchar(100),
      year integer,
      serial_no varchar(100),
      photo_url text,
      document_url text,
      status varchar(50) DEFAULT 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ',
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )
  `);

  // Idempotent ALTER for the asset-type discriminator + type-specific
  // columns. Include the base columns too so legacy partial tables don't
  // fail at SELECT/INSERT time. Existing rows default to 'equipment'.
  await pool.query(`
    ALTER TABLE company_machineries
      ADD COLUMN IF NOT EXISTS company_id integer,
      ADD COLUMN IF NOT EXISTS name varchar(255) DEFAULT '',
      ADD COLUMN IF NOT EXISTS brand varchar(100),
      ADD COLUMN IF NOT EXISTS model varchar(100),
      ADD COLUMN IF NOT EXISTS year integer,
      ADD COLUMN IF NOT EXISTS serial_no varchar(100),
      ADD COLUMN IF NOT EXISTS photo_url text,
      ADD COLUMN IF NOT EXISTS document_url text,
      ADD COLUMN IF NOT EXISTS status varchar(50) DEFAULT 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ',
      ADD COLUMN IF NOT EXISTS concession_project_id integer,
      ADD COLUMN IF NOT EXISTS asset_type varchar(20) DEFAULT 'equipment',
      ADD COLUMN IF NOT EXISTS registration_no varchar(50),
      ADD COLUMN IF NOT EXISTS capacity_tons integer,
      ADD COLUMN IF NOT EXISTS gps_imei varchar(50),
      ADD COLUMN IF NOT EXISTS operating_hours integer,
      ADD COLUMN IF NOT EXISTS calibration_due_date timestamp,
      ADD COLUMN IF NOT EXISTS last_inspection_date timestamp,
      ADD COLUMN IF NOT EXISTS approval_status varchar(32) DEFAULT 'approved',
      ADD COLUMN IF NOT EXISTS submitted_by_user_id integer,
      ADD COLUMN IF NOT EXISTS submitted_at timestamp,
      ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
      ADD COLUMN IF NOT EXISTS approved_at timestamp,
      ADD COLUMN IF NOT EXISTS rejection_reason text,
      ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now(),
      ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now()
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_cm_company ON company_machineries(company_id);
    CREATE INDEX IF NOT EXISTS idx_cm_concession_project ON company_machineries(concession_project_id);
    CREATE INDEX IF NOT EXISTS idx_cm_approval_status ON company_machineries(approval_status);
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_machinery_contracts (
      id serial PRIMARY KEY,
      machinery_id integer NOT NULL REFERENCES company_machineries(id) ON DELETE CASCADE,
      contract_number varchar(100) NOT NULL,
      contract_year integer NOT NULL,
      start_date date NOT NULL,
      end_date date NOT NULL,
      status varchar(32) DEFAULT 'active',
      document_url text,
      note text,
      created_by_user_id integer,
      updated_by_user_id integer,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    )
  `);
  await pool.query(`
    ALTER TABLE company_machinery_contracts
      ADD COLUMN IF NOT EXISTS machinery_id integer,
      ADD COLUMN IF NOT EXISTS contract_number varchar(100),
      ADD COLUMN IF NOT EXISTS contract_year integer,
      ADD COLUMN IF NOT EXISTS start_date date,
      ADD COLUMN IF NOT EXISTS end_date date,
      ADD COLUMN IF NOT EXISTS status varchar(32) DEFAULT 'active',
      ADD COLUMN IF NOT EXISTS document_url text,
      ADD COLUMN IF NOT EXISTS note text,
      ADD COLUMN IF NOT EXISTS created_by_user_id integer,
      ADD COLUMN IF NOT EXISTS updated_by_user_id integer,
      ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now(),
      ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now()
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_cmc_machinery ON company_machinery_contracts(machinery_id);
    CREATE INDEX IF NOT EXISTS idx_cmc_year ON company_machinery_contracts(contract_year);
    CREATE INDEX IF NOT EXISTS idx_cmc_period ON company_machinery_contracts(start_date, end_date);
  `);

  // Idempotent demo seed for AIDC (company_id = 1) — three excavators
  const aidc = await pool.query(
    `SELECT id FROM companies WHERE id = 1 LIMIT 1`,
  );
  if (aidc.rowCount && aidc.rowCount > 0) {
    const existing = await pool.query(
      `SELECT COUNT(*)::int AS n FROM company_machineries WHERE company_id = 1`,
    );
    const n = existing.rows[0]?.n ?? 0;
    if (n === 0) {
      await pool.query(
        `INSERT INTO company_machineries
           (company_id, name, brand, model, year, serial_no, status, approval_status)
         VALUES
           (1, 'Excavator ລົດຂຸດ', 'Komatsu', 'CAT 320D', 2020, 'EX92830', 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ', 'pending_review'),
           (1, 'Excavator ລົດຂຸດ', 'Komatsu', 'CAT 320D', 2020, 'EX92830', 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ', 'pending_review'),
           (1, 'Excavator ລົດຂຸດ', 'Komatsu', 'CAT 320D', 2020, 'EX92830', 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ', 'pending_review')`,
      );
    }
  }

  machinerySyncDone = true;
}

async function resolveCompanyScope(req: any) {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  if (!company) {
    const err: any = new Error("User is not linked to a company");
    err.code = "COMPANY_NOT_RESOLVED";
    throw err;
  }
  return company;
}

function cleanWriteBody(body: Record<string, any>) {
  const out = { ...body };
  delete out.id;
  delete out.createdAt;
  delete out.created_at;
  delete out.updatedAt;
  delete out.updated_at;
  delete out.approvedByUserId;
  delete out.approved_by_user_id;
  delete out.approvedAt;
  delete out.approved_at;
  delete out.rejectionReason;
  delete out.rejection_reason;
  return out;
}

async function getMachineryForRequest(id: number, company: Awaited<ReturnType<typeof resolveCompanyScope>>) {
  const rows = await db
    .select()
    .from(companyMachineriesTable)
    .where(eq(companyMachineriesTable.id, id))
    .limit(1);
  const machinery = rows[0];
  if (!machinery) {
    const err: any = new Error("Not found");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  if (company && Number(machinery.companyId) !== company.id) {
    const err: any = new Error("Forbidden");
    err.status = 403;
    err.code = "FORBIDDEN";
    throw err;
  }
  return machinery;
}

router.get("/", async (req, res) => {
  try {
    await ensureMachineryTable();
    const company = await resolveCompanyScope(req);
    const companyIdParam = company?.id ?? req.query.companyId;
    const baseQuery = db
      .select({
        ...getTableColumns(companyMachineriesTable),
        companyName: companiesTable.nameLao,
        companyTin: companiesTable.tin,
        companyProvince: companiesTable.province,
      })
      .from(companyMachineriesTable)
      .leftJoin(
        companiesTable,
        eq(companyMachineriesTable.companyId, companiesTable.id),
      );
    const rows = companyIdParam
      ? await baseQuery.where(
          eq(companyMachineriesTable.companyId, Number(companyIdParam)),
        )
      : await baseQuery;
    const rowsWithContracts = await attachCurrentContracts(rows);
    res.json({ status: "ok", data: rowsWithContracts });
  } catch (err) {
    console.error("GET /company-machineries error:", err);
    res.status((err as any)?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500).json({
      status: "error",
      error: (err as Error).message,
      data: [],
    });
  }
});

router.get("/:id/contracts", async (req, res) => {
  try {
    await ensureMachineryTable();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "VALIDATION_ERROR", message: "Invalid id" });
      return;
    }
    const company = await resolveCompanyScope(req);
    await getMachineryForRequest(id, company);
    const contracts = await db
      .select()
      .from(companyMachineryContractsTable)
      .where(eq(companyMachineryContractsTable.machineryId, id))
      .orderBy(desc(companyMachineryContractsTable.endDate));
    res.json({
      status: "ok",
      data: contracts.map(mapContract),
      currentContract: pickCurrentContract(contracts),
    });
  } catch (err: any) {
    res.status(err?.status ?? 500).json({
      status: "error",
      error: err?.code ?? "INTERNAL_ERROR",
      message: err?.message ?? "Internal server error",
    });
  }
});

router.post("/:id/contracts", async (req, res) => {
  try {
    await ensureMachineryTable();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "VALIDATION_ERROR", message: "Invalid id" });
      return;
    }
    const company = await resolveCompanyScope(req);
    await getMachineryForRequest(id, company);
    const input = normalizeContractBody(
      req.body ?? {},
      req.user?.id ? Number(req.user.id) : null,
    );
    const existing = await db
      .select({ id: companyMachineryContractsTable.id })
      .from(companyMachineryContractsTable)
      .where(
        and(
          eq(companyMachineryContractsTable.machineryId, id),
          eq(companyMachineryContractsTable.contractYear, input.contractYear),
        ),
      )
      .limit(1);
    if (existing.length > 0) {
      res.status(409).json({
        status: "error",
        error: "CONFLICT",
        message: "Contract for this machinery and year already exists",
      });
      return;
    }
    const inserted = await db
      .insert(companyMachineryContractsTable)
      .values({
        ...input,
        machineryId: id,
      })
      .returning();
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    res.status(201).json({ status: "ok", data: mapContract(inserted[0]) });
  } catch (err: any) {
    res.status(err?.status ?? 500).json({
      status: "error",
      error: err?.code ?? "INTERNAL_ERROR",
      message: err?.message ?? "Internal server error",
    });
  }
});

router.post("/", async (req, res) => {
  try {
    await ensureMachineryTable();
    const company = await resolveCompanyScope(req);
    const body = cleanWriteBody(req.body ?? {});
    if (company) {
      body.companyId = company.id;
      body.company_id = company.id;
      body.approvalStatus = "pending_review";
      body.submittedByUserId = Number(req.user?.id);
      body.submittedAt = new Date();
    }
    const concessionProjectId = Number(
      body.concessionProjectId ?? body.concession_project_id,
    );
    await assertApprovedConcessionForCompany({
      concessionProjectId,
      companyId: body.companyId ?? body.company_id,
      tin: company?.tin,
      required: Boolean(company) || Number.isFinite(concessionProjectId),
    });
    if (Number.isFinite(concessionProjectId)) {
      body.concessionProjectId = concessionProjectId;
    }
    const inserted = await db
      .insert(companyMachineriesTable)
      .values(body as any)
      .returning();
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    res.json({ status: "ok", data: inserted[0] });
  } catch (err: any) {
    res
      .status(err?.code === "COMPANY_NOT_RESOLVED" ? 400 : policyStatus(err))
      .json({ status: "error", error: err.message, code: err.code });
  }
});

router.patch("/:id/decision", requireApprover(), async (req, res) => {
  try {
    await ensureMachineryTable();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const decision = String(req.body?.decision || "").toLowerCase();
    if (decision !== "approve" && decision !== "reject") {
      res.status(400).json({ error: "decision must be 'approve' or 'reject'" });
      return;
    }
    const updated = await db
      .update(companyMachineriesTable)
      .set({
        approvalStatus: decision === "approve" ? "approved" : "rejected",
        status: decision === "approve" ? "ຢືນຢັນແລ້ວ" : "ຖືກປະຕິເສດ",
        approvedByUserId: req.user?.id ? Number(req.user.id) : null,
        approvedAt: new Date(),
        rejectionReason:
          decision === "reject" ? String(req.body?.comment || "") : null,
        updatedAt: new Date(),
      })
      .where(eq(companyMachineriesTable.id, id))
      .returning();
    if (!updated.length) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    res.json({ status: "ok", data: updated[0] });
  } catch (err: any) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    await ensureMachineryTable();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const company = await resolveCompanyScope(req);
    if (company) {
      const existing = await db
        .select()
        .from(companyMachineriesTable)
        .where(eq(companyMachineriesTable.id, id))
        .limit(1);
      if (!existing.length) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (Number(existing[0].companyId) !== company.id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }
    const body = cleanWriteBody(req.body ?? {});
    if (company) {
      body.companyId = company.id;
      body.company_id = company.id;
    }
    const concessionProjectId = Number(
      body.concessionProjectId ?? body.concession_project_id,
    );
    if (Number.isFinite(concessionProjectId)) {
      await assertApprovedConcessionForCompany({
        concessionProjectId,
        companyId: body.companyId ?? body.company_id,
        tin: company?.tin,
        required: true,
      });
      body.concessionProjectId = concessionProjectId;
    }
    const updated = await db
      .update(companyMachineriesTable)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(companyMachineriesTable.id, id))
      .returning();
    if (!updated.length) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    res.json({ status: "ok", data: updated[0] });
  } catch (err: any) {
    res
      .status(err?.code === "COMPANY_NOT_RESOLVED" ? 400 : policyStatus(err))
      .json({ status: "error", error: err.message, code: err.code });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await ensureMachineryTable();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const company = await resolveCompanyScope(req);
    if (company) {
      const existing = await db
        .select()
        .from(companyMachineriesTable)
        .where(eq(companyMachineriesTable.id, id))
        .limit(1);
      if (!existing.length) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      if (Number(existing[0].companyId) !== company.id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }
    await db
      .delete(companyMachineriesTable)
      .where(eq(companyMachineriesTable.id, id));
    await cache.invalidate(CACHE_TAGS.COMPANY_MACHINERIES);
    res.status(204).send();
  } catch (err: any) {
    res
      .status(err?.code === "COMPANY_NOT_RESOLVED" ? 400 : 500)
      .json({ status: "error", error: err.message, code: err.code });
  }
});

export { router as companyMachineriesRouter };
