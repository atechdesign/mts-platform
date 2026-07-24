import crypto from "node:crypto";
import { pool, hasDatabase } from "../db";
import {
  deriveCalcStatusFromNextStep,
  type WorkflowStep,
} from "../routes/calculations-workflow";

export type TaxrisQrPaymentStatus = "pending" | "paid" | "expired";

export interface TaxrisQrPaymentSummary {
  ok: true;
  token: string;
  status: TaxrisQrPaymentStatus;
  paymentUrl: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  paymentRef: string | null;
  barcode: string | null;
  calculation: {
    id: string;
    documentNumber: string | null;
    company: string | null;
    companyTin: string | null;
    mineral: string | null;
    taxrisStatus: string | null;
    taxrisPaidAt: string | null;
  };
}

export interface TaxrisQrPaymentConfirmResult extends TaxrisQrPaymentSummary {
  workflowAdvanced: boolean;
}

type CalculationPaymentRow = {
  id: string;
  company: string | null;
  company_tin: string | null;
  mineral: string | null;
  grand_total_numeric: string | number | null;
  document_number: string | null;
  status: string | null;
  status_label: string | null;
  current_step_index: number | null;
  workflow_steps: unknown;
  taxris_tracking_number: string | null;
  taxris_status: string | null;
  taxris_paid_at: string | null;
  taxris_payment_ref: string | null;
  taxris_barcode: string | null;
  taxris_pay_due_date: string | null;
  taxris_pay_amount: string | number | null;
  taxris_pay_amount_cur: string | number | null;
  taxris_pay_currency: string | null;
};

type PaymentSessionRow = {
  token: string;
  calculation_id: string;
  status: string;
  payment_url: string;
  amount: string | number | null;
  currency: string | null;
  due_date: string | null;
  barcode: string | null;
  payment_ref: string | null;
  expires_at: string;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
};

let schemaReady: Promise<void> | null = null;

export function taxrisPaymentPublicBaseUrl(): string {
  return (
    process.env.TAXRIS_PAYMENT_PUBLIC_BASE_URL ||
    process.env.PORTAL_BASE_URL ||
    "https://mts.mof.gov.la"
  ).replace(/\/+$/, "");
}

export function buildTaxrisPaymentUrl(token: string): string {
  return `${taxrisPaymentPublicBaseUrl()}/taxris-payment/${encodeURIComponent(
    token,
  )}`;
}

function generatePaymentToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

async function ensureTaxrisQrPaymentSchema(): Promise<void> {
  if (!hasDatabase) return;
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        ALTER TABLE calculations
        ADD COLUMN IF NOT EXISTS taxris_barcode text,
        ADD COLUMN IF NOT EXISTS taxris_barcode_created_at timestamptz,
        ADD COLUMN IF NOT EXISTS taxris_pay_due_date date,
        ADD COLUMN IF NOT EXISTS taxris_pay_amount numeric,
        ADD COLUMN IF NOT EXISTS taxris_pay_amount_cur numeric,
        ADD COLUMN IF NOT EXISTS taxris_pay_currency text,
        ADD COLUMN IF NOT EXISTS taxris_last_checked_at timestamptz,
        ADD COLUMN IF NOT EXISTS taxris_payment_raw jsonb
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS taxris_payment_sessions (
          token text PRIMARY KEY,
          calculation_id text NOT NULL,
          status text NOT NULL DEFAULT 'pending',
          payment_url text NOT NULL,
          amount numeric,
          currency text,
          due_date date,
          barcode text,
          payment_ref text,
          expires_at timestamptz NOT NULL,
          confirmed_at timestamptz,
          confirmation_source text,
          raw jsonb,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await pool.query(`
        ALTER TABLE taxris_payment_sessions
        ADD COLUMN IF NOT EXISTS calculation_id text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS payment_url text NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS amount numeric,
        ADD COLUMN IF NOT EXISTS currency text,
        ADD COLUMN IF NOT EXISTS due_date date,
        ADD COLUMN IF NOT EXISTS barcode text,
        ADD COLUMN IF NOT EXISTS payment_ref text,
        ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
        ADD COLUMN IF NOT EXISTS confirmation_source text,
        ADD COLUMN IF NOT EXISTS raw jsonb,
        ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_payment_sessions_calc
        ON taxris_payment_sessions(calculation_id, created_at DESC)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_payment_sessions_status
        ON taxris_payment_sessions(status, expires_at)
      `);
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

function idCandidates(id: string): string[] {
  const clean = String(id || "").trim().replace(/^#/, "");
  return Array.from(new Set([id, clean, `#${clean}`].filter(Boolean)));
}

async function getCalculationForPayment(
  id: string,
): Promise<CalculationPaymentRow | null> {
  const { rows } = await pool.query<CalculationPaymentRow>(
    `SELECT id, company, company_tin, mineral, grand_total_numeric,
            document_number, status, status_label, current_step_index,
            workflow_steps, taxris_tracking_number, taxris_status,
            taxris_paid_at, taxris_payment_ref, taxris_barcode,
            taxris_pay_due_date, taxris_pay_amount, taxris_pay_amount_cur,
            taxris_pay_currency
       FROM calculations
      WHERE id = ANY($1::text[])
      LIMIT 1`,
    [idCandidates(id)],
  );
  return rows[0] ?? null;
}

function parseNumber(value: unknown): number {
  const n = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function amountFor(calc: CalculationPaymentRow): number {
  return (
    parseNumber(calc.taxris_pay_amount_cur) ||
    parseNumber(calc.taxris_pay_amount) ||
    parseNumber(calc.grand_total_numeric)
  );
}

function currencyFor(calc: CalculationPaymentRow): string {
  return String(calc.taxris_pay_currency || "LAK").trim() || "LAK";
}

function parseWorkflowSteps(raw: unknown): WorkflowStep[] {
  if (Array.isArray(raw)) return raw as WorkflowStep[];
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as WorkflowStep[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function isTaxrisWorkflowStep(step: WorkflowStep | undefined): boolean {
  if (!step) return false;
  const action = String(step.action ?? "");
  const role = String(step.role ?? "");
  const name = String(step.name ?? "");
  return (
    step.stepType === "api" ||
    action.includes("TaxRIS") ||
    action.includes("ຊຳລະ") ||
    role.includes("TaxRIS") ||
    role.includes("API") ||
    name.includes("TaxRIS")
  );
}

function maybeAdvanceTaxrisStep(
  calc: CalculationPaymentRow,
  nowIso: string,
  paymentRef: string,
): {
  workflowAdvanced: boolean;
  workflowSteps: WorkflowStep[] | null;
  nextStatus: string | null;
  nextStatusLabel: string | null;
  currentStepIndex: number | null;
} {
  const steps = parseWorkflowSteps(calc.workflow_steps);
  if (steps.length === 0) {
    return {
      workflowAdvanced: false,
      workflowSteps: null,
      nextStatus: null,
      nextStatusLabel: null,
      currentStepIndex: null,
    };
  }
  const stepIndex = steps.findIndex(
    (step) => step.statusType === "pending" || step.statusType === "active",
  );
  const target = steps[stepIndex];
  if (stepIndex < 0 || !isTaxrisWorkflowStep(target)) {
    return {
      workflowAdvanced: false,
      workflowSteps: null,
      nextStatus: null,
      nextStatusLabel: null,
      currentStepIndex: null,
    };
  }

  const nextIndex = stepIndex + 1;
  steps[stepIndex] = {
    ...target,
    statusType: "completed",
    status: "ຊຳລະແລ້ວ",
    comment:
      target.comment ||
      `ຢືນຢັນການຊຳລະຜ່ານ QR Portal (Ref: ${paymentRef})`,
    completedAt: target.completedAt || nowIso,
  };

  if (nextIndex >= steps.length) {
    return {
      workflowAdvanced: true,
      workflowSteps: steps,
      nextStatus: calc.status,
      nextStatusLabel: calc.status_label,
      currentStepIndex: stepIndex,
    };
  }

  steps[nextIndex] = {
    ...steps[nextIndex],
    statusType: "pending",
    status: "ກຳລັງດຳເນີນການ",
  };
  const derived = deriveCalcStatusFromNextStep({
    action: steps[nextIndex]?.action || "",
    role: steps[nextIndex]?.role || "",
    isLastStep: nextIndex === steps.length - 1,
  });

  return {
    workflowAdvanced: true,
    workflowSteps: steps,
    nextStatus: derived.status,
    nextStatusLabel: derived.statusLabel,
    currentStepIndex: nextIndex,
  };
}

function sessionStatus(row: PaymentSessionRow): TaxrisQrPaymentStatus {
  if (row.status === "paid") return "paid";
  if (new Date(row.expires_at).getTime() < Date.now()) return "expired";
  return "pending";
}

function summarize(
  session: PaymentSessionRow,
  calc: CalculationPaymentRow,
): TaxrisQrPaymentSummary {
  const status =
    calc.taxris_status === "paid" || session.status === "paid"
      ? "paid"
      : sessionStatus(session);
  return {
    ok: true,
    token: session.token,
    status,
    paymentUrl: session.payment_url,
    amount: parseNumber(session.amount) || amountFor(calc),
    currency: session.currency || currencyFor(calc),
    dueDate: session.due_date,
    expiresAt: session.expires_at,
    confirmedAt: session.confirmed_at,
    paymentRef:
      calc.taxris_payment_ref || session.payment_ref || calc.taxris_tracking_number,
    barcode: calc.taxris_barcode || session.barcode || calc.taxris_tracking_number,
    calculation: {
      id: calc.id,
      documentNumber: calc.document_number,
      company: calc.company,
      companyTin: calc.company_tin,
      mineral: calc.mineral,
      taxrisStatus: calc.taxris_status,
      taxrisPaidAt: calc.taxris_paid_at,
    },
  };
}

export async function createTaxrisQrPaymentSession(
  calculationId: string,
): Promise<TaxrisQrPaymentSummary> {
  await ensureTaxrisQrPaymentSchema();
  const calc = await getCalculationForPayment(calculationId);
  if (!calc) {
    throw Object.assign(new Error("Calculation not found"), { statusCode: 404 });
  }

  const existing = await pool.query<PaymentSessionRow>(
    `SELECT *
       FROM taxris_payment_sessions
      WHERE calculation_id = $1
        AND status = 'pending'
        AND expires_at > now()
      ORDER BY created_at DESC
      LIMIT 1`,
    [calc.id],
  );
  if (existing.rows[0]) return summarize(existing.rows[0], calc);

  const token = generatePaymentToken();
  const paymentUrl = buildTaxrisPaymentUrl(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { rows } = await pool.query<PaymentSessionRow>(
    `INSERT INTO taxris_payment_sessions (
       token, calculation_id, status, payment_url, amount, currency,
       due_date, barcode, payment_ref, expires_at, raw
     ) VALUES ($1, $2, 'pending', $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
     RETURNING *`,
    [
      token,
      calc.id,
      paymentUrl,
      amountFor(calc) || null,
      currencyFor(calc),
      calc.taxris_pay_due_date,
      calc.taxris_barcode || calc.taxris_tracking_number,
      calc.taxris_payment_ref,
      expiresAt,
      JSON.stringify({ source: "admin_qr_session", calculationId: calc.id }),
    ],
  );
  return summarize(rows[0]!, calc);
}

export async function getTaxrisQrPayment(
  token: string,
): Promise<TaxrisQrPaymentSummary | null> {
  await ensureTaxrisQrPaymentSchema();
  const { rows } = await pool.query<PaymentSessionRow>(
    `SELECT * FROM taxris_payment_sessions WHERE token = $1 LIMIT 1`,
    [token],
  );
  const session = rows[0];
  if (!session) return null;
  const calc = await getCalculationForPayment(session.calculation_id);
  if (!calc) return null;
  return summarize(session, calc);
}

export async function confirmTaxrisQrPayment(
  token: string,
): Promise<TaxrisQrPaymentConfirmResult | null> {
  await ensureTaxrisQrPaymentSchema();
  const client = await pool.connect();
  let workflowAdvanced = false;
  try {
    await client.query("BEGIN");
    const sessionRes = await client.query<PaymentSessionRow>(
      `SELECT * FROM taxris_payment_sessions WHERE token = $1 FOR UPDATE`,
      [token],
    );
    const session = sessionRes.rows[0];
    if (!session) {
      await client.query("ROLLBACK");
      return null;
    }
    const calcRes = await client.query<CalculationPaymentRow>(
      `SELECT id, company, company_tin, mineral, grand_total_numeric,
              document_number, status, status_label, current_step_index,
              workflow_steps, taxris_tracking_number, taxris_status,
              taxris_paid_at, taxris_payment_ref, taxris_barcode,
              taxris_pay_due_date, taxris_pay_amount, taxris_pay_amount_cur,
              taxris_pay_currency
         FROM calculations
        WHERE id = $1
        FOR UPDATE`,
      [session.calculation_id],
    );
    const calc = calcRes.rows[0];
    if (!calc) {
      await client.query("ROLLBACK");
      return null;
    }

    const expired = new Date(session.expires_at).getTime() < Date.now();
    if (expired && session.status !== "paid" && calc.taxris_status !== "paid") {
      await client.query(
        `UPDATE taxris_payment_sessions
            SET status = 'expired', updated_at = now()
          WHERE token = $1`,
        [token],
      );
      await client.query("COMMIT");
      return { ...summarize({ ...session, status: "expired" }, calc), workflowAdvanced };
    }

    const nowIso = new Date().toISOString();
    const paymentRef =
      calc.taxris_payment_ref ||
      session.payment_ref ||
      `QR-${calc.id.replace(/^#/, "")}-${Date.now().toString(36).toUpperCase()}`;
    const advance = maybeAdvanceTaxrisStep(calc, nowIso, paymentRef);
    workflowAdvanced = advance.workflowAdvanced;

    const updateFields = [
      "taxris_status = 'paid'",
      "taxris_paid_at = COALESCE(taxris_paid_at, $2)",
      "taxris_payment_ref = COALESCE(taxris_payment_ref, $3)",
      "taxris_last_checked_at = now()",
      "taxris_payment_raw = $4::jsonb",
    ];
    const values: unknown[] = [
      calc.id,
      nowIso,
      paymentRef,
      JSON.stringify({
        source: "qr_portal_confirm",
        token,
        paymentUrl: session.payment_url,
        confirmedAt: nowIso,
      }),
    ];

    if (advance.workflowSteps) {
      values.push(JSON.stringify(advance.workflowSteps));
      updateFields.push(`workflow_steps = $${values.length}`);
      values.push(advance.nextStatus);
      updateFields.push(`status = COALESCE($${values.length}, status)`);
      values.push(advance.nextStatusLabel);
      updateFields.push(`status_label = COALESCE($${values.length}, status_label)`);
      values.push(advance.currentStepIndex);
      updateFields.push(
        `current_step_index = COALESCE($${values.length}, current_step_index)`,
      );
    }

    await client.query(
      `UPDATE calculations
          SET ${updateFields.join(", ")}
        WHERE id = $1`,
      values,
    );

    const paidSessionRes = await client.query<PaymentSessionRow>(
      `UPDATE taxris_payment_sessions
          SET status = 'paid',
              payment_ref = COALESCE(payment_ref, $2),
              confirmed_at = COALESCE(confirmed_at, $3),
              confirmation_source = 'qr_portal_confirm',
              updated_at = now(),
              raw = $4::jsonb
        WHERE token = $1
        RETURNING *`,
      [
        token,
        paymentRef,
        nowIso,
        JSON.stringify({
          source: "qr_portal_confirm",
          calculationId: calc.id,
          paymentRef,
          confirmedAt: nowIso,
        }),
      ],
    );

    const updatedCalcRes = await client.query<CalculationPaymentRow>(
      `SELECT id, company, company_tin, mineral, grand_total_numeric,
              document_number, status, status_label, current_step_index,
              workflow_steps, taxris_tracking_number, taxris_status,
              taxris_paid_at, taxris_payment_ref, taxris_barcode,
              taxris_pay_due_date, taxris_pay_amount, taxris_pay_amount_cur,
              taxris_pay_currency
         FROM calculations
        WHERE id = $1
        LIMIT 1`,
      [calc.id],
    );
    await client.query("COMMIT");
    return {
      ...summarize(paidSessionRes.rows[0]!, updatedCalcRes.rows[0] || calc),
      workflowAdvanced,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore rollback failure */
    }
    throw err;
  } finally {
    client.release();
  }
}
