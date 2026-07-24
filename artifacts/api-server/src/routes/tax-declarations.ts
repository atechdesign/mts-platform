import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, pool, taxDeclarationsTable } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";
import { ensureLedgerTransactionForTaxDeclaration } from "../lib/workflow-orchestrator";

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

router.get("/tax-declarations", async (req, res) => {
  // Company roles see only their own company's declarations (matched on the
  // company name — the only company identifier this table carries). Government
  // roles see everything. Company portal roles are always forced to own-company
  // even in local/demo environments where MTS_SCOPE_BY_COMPANY=false.
  let scopedCompany: string | undefined;
  if (req.user && shouldForceOwnCompany(req.user.role)) {
    const company = await resolveCompanyForUser(req.user.id);
    if (!company) {
      res.status(400).json({
        error: "User is not linked to a company",
        code: "COMPANY_NOT_RESOLVED",
      });
      return;
    }
    scopedCompany = company.nameLao;
  }
  // Explicit company-name filter for portal reads (auth scope no-op while
  // MTS_SCOPE_BY_COMPANY off). This table carries only a company name.
  if (
    !scopedCompany &&
    typeof req.query.company === "string" &&
    req.query.company.trim()
  ) {
    scopedCompany = req.query.company.trim();
  }
  if (!scopedCompany) {
    const companyId = Number(req.query.companyId);
    if (Number.isFinite(companyId) && companyId > 0) {
      const { rows } = await pool.query(
        `SELECT name_lao FROM companies WHERE id = $1 LIMIT 1`,
        [companyId],
      );
      const name = String(rows[0]?.name_lao ?? "").trim();
      if (name) scopedCompany = name;
    }
  }
  const rows = scopedCompany
    ? await db
        .select()
        .from(taxDeclarationsTable)
        .where(eq(taxDeclarationsTable.company, scopedCompany))
        .orderBy(taxDeclarationsTable.createdAt)
    : await db
        .select()
        .from(taxDeclarationsTable)
        .orderBy(taxDeclarationsTable.createdAt);
  res.json({ data: rows });
});

router.post("/tax-declarations", async (req, res) => {
  const b = req.body ?? {};
  // A company caller may only file a declaration under its OWN company name —
  // never trust the client-supplied `company`. Government roles may target any.
  let company = String(b.company || "");
  if (req.user && shouldForceOwnCompany(req.user.role)) {
    const own = await resolveCompanyForUser(req.user.id);
    if (!own) {
      res.status(400).json({
        error: "User is not linked to a company",
        code: "COMPANY_NOT_RESOLVED",
      });
      return;
    }
    company = own.nameLao;
  }
  const taxedQty = Number(b.taxedQty || 0);
  const unitTaxRate = Number(b.unitTaxRate || 0);
  const taxAmount = Math.round(taxedQty * unitTaxRate * 100) / 100;
  const id = `TAX-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  const [row] = await db
    .insert(taxDeclarationsTable)
    .values({
      id,
      createdByUserId: Number(req.user!.id),
      permitId: String(b.permitId || ""),
      company,
      companyEn: b.companyEn ?? null,
      mineral: String(b.mineral || ""),
      declaredQty: String(b.declaredQty || 0),
      taxedQty: String(taxedQty),
      unitTaxRate: String(unitTaxRate),
      taxAmount: String(taxAmount),
      paymentStatus: String(b.paymentStatus || "pending"),
      remark: b.remark ?? null,
    })
    .returning();
  res.status(201).json({ data: row });
});

router.patch("/tax-declarations/:id", async (req, res) => {
  const b = req.body ?? {};
  // Payment-status changes (esp. → "paid") are an officer action only — the
  // spec's "Simulate payment" button lives on the Admin side, and real
  // payment confirmation flows through POST /:id/verify-payment (gov-only).
  // A company-side user must not be able to flip their own tax to paid.
  if (b.paymentStatus !== undefined && (!req.user || !isGovernmentRole(req.user.role))) {
    res.status(403).json({
      error: "Only officers can change payment status",
      code: "ROLE_NOT_PERMITTED",
    });
    return;
  }
  // A company caller may only patch its OWN company's declaration — a cross-
  // company id is reported as not-found (don't leak existence).
  let ownName: string | null = null;
  if (req.user && shouldForceOwnCompany(req.user.role)) {
    const own = await resolveCompanyForUser(req.user.id);
    const [existing] = await db
      .select()
      .from(taxDeclarationsTable)
      .where(eq(taxDeclarationsTable.id, req.params.id))
      .limit(1);
    if (!own || !existing || existing.company !== own.nameLao) {
      res.status(404).json({ error: "not found" });
      return;
    }
    ownName = own.nameLao;
  }
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of [
    "permitId",
    "company",
    "companyEn",
    "mineral",
    "paymentStatus",
    "remark",
  ] as const) {
    if (b[k] !== undefined) updates[k] = b[k];
  }
  if (b.taxedQty !== undefined || b.unitTaxRate !== undefined) {
    const [existing] = await db
      .select()
      .from(taxDeclarationsTable)
      .where(eq(taxDeclarationsTable.id, req.params.id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "not found" });
      return;
    }
    const tq = Number(b.taxedQty ?? existing.taxedQty);
    const ur = Number(b.unitTaxRate ?? existing.unitTaxRate);
    updates.taxedQty = String(tq);
    updates.unitTaxRate = String(ur);
    updates.taxAmount = String(Math.round(tq * ur * 100) / 100);
  }
  if (b.paymentStatus === "paid" && !b.paidAt) updates.paidAt = new Date();
  // A company caller cannot move a declaration to another company.
  if (ownName != null) updates.company = ownName;
  const [row] = await db
    .update(taxDeclarationsTable)
    .set(updates as any)
    .where(eq(taxDeclarationsTable.id, req.params.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json({ data: row });
});

// POST /tax-declarations/:id/review — approve/reject (government only).
// On approve, if the declaration is already paid, the qty_out ledger entry
// posts immediately (ADR 0005 / D2); otherwise it posts on payment verify.
router.post("/tax-declarations/:id/review", async (req, res) => {
  if (!req.user || !isGovernmentRole(req.user.role)) {
    res.status(403).json({ error: "forbidden", code: "ROLE_NOT_PERMITTED" });
    return;
  }
  const decision = String(req.body?.decision || "").toLowerCase();
  if (decision !== "approve" && decision !== "reject") {
    res.status(400).json({ error: "decision must be 'approve' or 'reject'" });
    return;
  }
  const updates: Record<string, unknown> = {
    updatedAt: new Date(),
    approvalStatus: decision === "approve" ? "approved" : "rejected",
    approvedByUserId: Number(req.user.id),
    approvedAt: new Date(),
  };
  if (decision === "reject" && req.body?.comment)
    updates.remark = req.body.comment;
  const [row] = await db
    .update(taxDeclarationsTable)
    .set(updates as any)
    .where(eq(taxDeclarationsTable.id, req.params.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "not found" });
    return;
  }
  let ledgerTransactionId: string | null = row.ledgerTransactionId ?? null;
  // Post the ledger qty_out once paid (and not rejected) — matches the relaxed
  // gate in ensureLedgerTransactionForTaxDeclaration so a paid pending_review/₭0
  // per-truck tax still records its truck's weight.
  if (row.paymentStatus === "paid" && row.approvalStatus !== "rejected") {
    ledgerTransactionId = await ensureLedgerTransactionForTaxDeclaration(row.id);
  }
  res.json({ data: { ...row, ledgerTransactionId } });
});

// POST /tax-declarations/:id/verify-payment — mark paid (government only) and,
// if already approved, post the single qty_out ledger entry (idempotent).
router.post("/tax-declarations/:id/verify-payment", async (req, res) => {
  if (!req.user || !isGovernmentRole(req.user.role)) {
    res.status(403).json({ error: "forbidden", code: "ROLE_NOT_PERMITTED" });
    return;
  }
  // P3#26: never mark a rejected/cancelled tax declaration as paid — that
  // produced a contradictory paid+rejected row (and could post a ledger
  // qty_out for cancelled goods). Only a live assessment is payable.
  const [current] = await db
    .select()
    .from(taxDeclarationsTable)
    .where(eq(taxDeclarationsTable.id, req.params.id))
    .limit(1);
  if (!current) {
    res.status(404).json({ error: "not found" });
    return;
  }
  // Per the spec §6 demo flow (user decision 2026-06-28): a per-truck tax that
  // has no TaxRIS kip amount yet is parked at pending_review/₭0 but is still
  // simulate-payable — paying it lets the flow reach the ledger, which then
  // records the truck's WEIGHT at ₭0 tax until a real assessment exists. Only a
  // REJECTED tax is non-payable (P3#26: never resurrect a rejected assessment).
  if (current.approvalStatus === "rejected") {
    res
      .status(409)
      .json({ error: "tax declaration is not payable", code: "NOT_PAYABLE" });
    return;
  }
  const [row] = await db
    .update(taxDeclarationsTable)
    .set({ paymentStatus: "paid", paidAt: new Date(), updatedAt: new Date() })
    .where(eq(taxDeclarationsTable.id, req.params.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "not found" });
    return;
  }
  let ledgerTransactionId: string | null = row.ledgerTransactionId ?? null;
  // Post the ledger qty_out once paid (and not rejected) — matches the relaxed
  // gate in ensureLedgerTransactionForTaxDeclaration so a paid pending_review/₭0
  // per-truck tax still records its truck's weight.
  if (row.paymentStatus === "paid" && row.approvalStatus !== "rejected") {
    ledgerTransactionId = await ensureLedgerTransactionForTaxDeclaration(row.id);
  }
  res.json({ data: { ...row, ledgerTransactionId } });
});

router.delete("/tax-declarations/:id", async (req, res) => {
  if (!req.user || !isGovernmentRole(req.user.role)) {
    res.status(403).json({ error: "forbidden", code: "ROLE_NOT_PERMITTED" });
    return;
  }
  await db
    .delete(taxDeclarationsTable)
    .where(eq(taxDeclarationsTable.id, req.params.id));
  res.json({ ok: true });
});

export default router;
