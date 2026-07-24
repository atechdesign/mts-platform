import { Router } from "express";
import { db } from "../db";
import { taxrisInvoicesTable } from "../db";
import { eq } from "drizzle-orm";

const router = Router();

function generateTrackingNumber(): string {
  const year = new Date().getFullYear();
  const id = Math.floor(10000 + Math.random() * 90000);
  return `TRX-${year}-${id}`;
}

function generatePaymentRef(): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `PAY-BCEL-${rand}`;
}

router.post("/taxris/submit-invoice", async (req, res) => {
  const { calculationId, company, companyTin, mineral, amount } = req.body;

  if (!calculationId) {
    res.status(400).json({ error: "Missing calculationId" });
    return;
  }

  try {
    // Check if already submitted
    const existing = await db
      .select()
      .from(taxrisInvoicesTable)
      .where(eq(taxrisInvoicesTable.calculationId, calculationId));

    if (existing.length > 0) {
      const inv = existing[0];
      res.json({
        trackingNumber: inv.trackingNumber,
        calculationId: inv.calculationId,
        company: inv.company,
        companyTin: inv.companyTin,
        mineral: inv.mineral,
        amount: inv.amount,
        currency: inv.currency,
        status: inv.status,
        submittedAt: inv.submittedAt?.toISOString?.() ?? inv.submittedAt,
        paidAt: inv.paidAt?.toISOString?.() ?? inv.paidAt,
        paymentRef: inv.paymentRef,
      });
      return;
    }

    const [newInvoice] = await db
      .insert(taxrisInvoicesTable)
      .values({
        trackingNumber: generateTrackingNumber(),
        calculationId,
        company: company || "Unknown Company",
        companyTin: companyTin || "0000000",
        mineral: mineral || "Unknown Mineral",
        amount: typeof amount === "number" ? String(amount) : "0",
      })
      .returning();

    res.status(201).json({
      trackingNumber: newInvoice.trackingNumber,
      calculationId: newInvoice.calculationId,
      company: newInvoice.company,
      companyTin: newInvoice.companyTin,
      mineral: newInvoice.mineral,
      amount: newInvoice.amount,
      currency: newInvoice.currency,
      status: newInvoice.status,
      submittedAt:
        newInvoice.submittedAt?.toISOString?.() ?? newInvoice.submittedAt,
      paidAt: newInvoice.paidAt?.toISOString?.() ?? newInvoice.paidAt,
      paymentRef: newInvoice.paymentRef,
    });
  } catch (e: any) {
    console.error("[taxris] POST /taxris/submit-invoice failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.get("/taxris/status/:trackingNumber", async (req, res) => {
  const trackingNumber = req.params.trackingNumber;
  try {
    const rows = await db
      .select()
      .from(taxrisInvoicesTable)
      .where(eq(taxrisInvoicesTable.trackingNumber, trackingNumber));

    if (rows.length === 0) {
      res.status(404).json({ error: "Invoice not found in TaxRIS" });
      return;
    }

    const inv = rows[0];
    res.json({
      trackingNumber: inv.trackingNumber,
      calculationId: inv.calculationId,
      company: inv.company,
      companyTin: inv.companyTin,
      mineral: inv.mineral,
      amount: inv.amount,
      currency: inv.currency,
      status: inv.status,
      submittedAt: inv.submittedAt?.toISOString?.() ?? inv.submittedAt,
      paidAt: inv.paidAt?.toISOString?.() ?? inv.paidAt,
      paymentRef: inv.paymentRef,
    });
  } catch (e: any) {
    console.error(
      "[taxris] GET /taxris/status/:trackingNumber failed:",
      e.message,
    );
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.post("/taxris/simulate-payment/:trackingNumber", async (req, res) => {
  const trackingNumber = req.params.trackingNumber;
  try {
    const rows = await db
      .select()
      .from(taxrisInvoicesTable)
      .where(eq(taxrisInvoicesTable.trackingNumber, trackingNumber));

    if (rows.length === 0) {
      res.status(404).json({ error: "Invoice not found in TaxRIS" });
      return;
    }

    const inv = rows[0];
    if (inv.status === "paid") {
      res.json({
        trackingNumber: inv.trackingNumber,
        calculationId: inv.calculationId,
        company: inv.company,
        companyTin: inv.companyTin,
        mineral: inv.mineral,
        amount: inv.amount,
        currency: inv.currency,
        status: inv.status,
        submittedAt: inv.submittedAt?.toISOString?.() ?? inv.submittedAt,
        paidAt: inv.paidAt?.toISOString?.() ?? inv.paidAt,
        paymentRef: inv.paymentRef,
      });
      return;
    }

    const [updated] = await db
      .update(taxrisInvoicesTable)
      .set({
        status: "paid",
        paidAt: new Date(),
        paymentRef: generatePaymentRef(),
      })
      .where(eq(taxrisInvoicesTable.trackingNumber, trackingNumber))
      .returning();

    res.json({
      trackingNumber: updated.trackingNumber,
      calculationId: updated.calculationId,
      company: updated.company,
      companyTin: updated.companyTin,
      mineral: updated.mineral,
      amount: updated.amount,
      currency: updated.currency,
      status: updated.status,
      submittedAt: updated.submittedAt?.toISOString?.() ?? updated.submittedAt,
      paidAt: updated.paidAt?.toISOString?.() ?? updated.paidAt,
      paymentRef: updated.paymentRef,
    });
  } catch (e: any) {
    console.error(
      "[taxris] POST /taxris/simulate-payment/:trackingNumber failed:",
      e.message,
    );
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
