import { Router } from "express";
import type { Request } from "express";
import { pool } from "../db";

const router = Router();

type TaxRisSandboxStatus =
  | "draft"
  | "sent"
  | "pending"
  | "paid"
  | "overdue"
  | "cancelled"
  | "rejected"
  | "duplicate"
  | "failed";

interface CalculationRow {
  id: string;
  company: string | null;
  company_tin: string | null;
  mineral: string | null;
  grand_total_numeric: number | string | null;
  created_at: Date | string | null;
  document_number: string | null;
  items: unknown;
}

interface CalculationItem {
  mineralType?: string;
  mineralLabel?: string;
  quantity?: string | number;
  quantityUnit?: "ton" | "gram" | "oz" | string;
  quality?: string | number;
  marketPrice?: string | number;
  totalValue?: string | number;
  unitPrice?: string | number;
  salesValue?: string | number;
  rate?: string | number;
}

interface TaxRisPayloadOverrides {
  hsCode?: string;
  licenseNumber?: string;
  exchangeRate?: number | string;
}

interface MineralFeeItemPayload {
  mineral_type: string;
  quantity_tons: number;
  mineral_quality_percent: number;
  resource_rate_percent: number;
  actual_price_usd_per_ton: number;
  calculated_resource_value: number;
  calculated_tax: number;
  total_payable_usd: number;
}

interface TaxRisCreateDebtPayload {
  mts_reference_id: string;
  tin: string;
  company_name: string;
  document_number: string;
  hs_code: string;
  calculation_date: string;
  license_number: string;
  mineral_items: MineralFeeItemPayload[];
  total_payable_usd: number;
  exchange_rate: number;
  total_payable_lak: number;
}

interface PayloadPreview {
  ready: boolean;
  missingFields: string[];
  warnings: string[];
  payload: TaxRisCreateDebtPayload;
}

let taxRisSandboxSchemaReady: Promise<void> | null = null;

function sqlJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function normalizeId(id: string): string {
  return id.startsWith("#") ? id.slice(1) : id;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toDateOnly(value: Date | string | null | undefined): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return value.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function parseItems(rawItems: unknown): CalculationItem[] {
  if (Array.isArray(rawItems)) return rawItems as CalculationItem[];
  if (typeof rawItems === "string" && rawItems.trim()) {
    try {
      const parsed = JSON.parse(rawItems) as unknown;
      return Array.isArray(parsed) ? (parsed as CalculationItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function convertQuantityToTons(
  quantity: unknown,
  unit: string | undefined,
  warnings: string[],
): number {
  const rawQuantity = toNumber(quantity);
  if (rawQuantity <= 0) return 0;
  if (unit === "gram") {
    warnings.push("quantityUnit=gram ถูกแปลงเป็น ton สำหรับ TaxRIS");
    return rawQuantity / 1_000_000;
  }
  if (unit === "oz") {
    warnings.push("quantityUnit=oz ถูกแปลงเป็น ton สำหรับ TaxRIS");
    return rawQuantity * 0.0000311034768;
  }
  return rawQuantity;
}

function normalizeStatus(value: unknown): TaxRisSandboxStatus {
  const status = String(value || "").trim().toUpperCase();
  if (status === "PAID" || status === "PAYMENT.COMPLETED") return "paid";
  if (status === "PENDING" || status === "SENT") return "pending";
  if (status === "OVERDUE") return "overdue";
  if (status === "CANCELLED" || status === "CANCELED") return "cancelled";
  if (status === "REJECTED") return "rejected";
  return "sent";
}

function getEnvironment(): string {
  return process.env["TAXRIS_MODE"] === "production" ? "production" : "sandbox";
}

function getCreateDebtPath(): string {
  return (
    process.env["TAXRIS_SANDBOX_CREATE_DEBT_PATH"] ||
    "/api/mineral-fee/v1/create-debt"
  );
}

function getBillStatusPath(billId: string): string {
  const template =
    process.env["TAXRIS_SANDBOX_BILL_STATUS_PATH"] ||
    "/api/bills/{bill_id}/status";
  return template.replace("{bill_id}", encodeURIComponent(billId));
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const raw =
    typeof forwarded === "string" && forwarded.trim()
      ? forwarded.split(",")[0]?.trim()
      : req.socket.remoteAddress || "";
  return raw.replace(/^::ffff:/, "");
}

function isCallbackIpAllowed(req: Request): boolean {
  const allowed = (process.env["TAXRIS_CALLBACK_ALLOWED_IPS"] || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  return allowed.includes(getClientIp(req));
}

function isCallbackApiKeyValid(req: Request): boolean {
  const expected = process.env["TAXRIS_MTS_API_KEY"];
  if (!expected) return true;
  return req.header("x-api-key") === expected;
}

async function ensureTaxRisSandboxSchema(): Promise<void> {
  if (!taxRisSandboxSchemaReady) {
    taxRisSandboxSchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS taxris_sandbox_debts (
          id serial PRIMARY KEY,
          environment text NOT NULL DEFAULT 'sandbox',
          calculation_id text NOT NULL,
          mts_reference_id text NOT NULL,
          document_number text,
          tin text,
          company_name text,
          request_payload jsonb,
          response_payload jsonb,
          last_callback_payload jsonb,
          ris_debt_id text,
          bill_id text,
          status text NOT NULL DEFAULT 'draft',
          last_error text,
          submitted_at timestamp with time zone,
          paid_at timestamp with time zone,
          receipt_number text,
          bank_reference text,
          created_at timestamp with time zone NOT NULL DEFAULT now(),
          updated_at timestamp with time zone NOT NULL DEFAULT now()
        )
      `);
      await pool.query(`
        ALTER TABLE taxris_sandbox_debts
          ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox',
          ADD COLUMN IF NOT EXISTS calculation_id text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS mts_reference_id text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS document_number text,
          ADD COLUMN IF NOT EXISTS tin text,
          ADD COLUMN IF NOT EXISTS company_name text,
          ADD COLUMN IF NOT EXISTS request_payload jsonb,
          ADD COLUMN IF NOT EXISTS response_payload jsonb,
          ADD COLUMN IF NOT EXISTS last_callback_payload jsonb,
          ADD COLUMN IF NOT EXISTS ris_debt_id text,
          ADD COLUMN IF NOT EXISTS bill_id text,
          ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft',
          ADD COLUMN IF NOT EXISTS last_error text,
          ADD COLUMN IF NOT EXISTS submitted_at timestamp with time zone,
          ADD COLUMN IF NOT EXISTS paid_at timestamp with time zone,
          ADD COLUMN IF NOT EXISTS receipt_number text,
          ADD COLUMN IF NOT EXISTS bank_reference text,
          ADD COLUMN IF NOT EXISTS created_at timestamp with time zone NOT NULL DEFAULT now(),
          ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone NOT NULL DEFAULT now()
      `);
      await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_taxris_sandbox_debts_env_ref
        ON taxris_sandbox_debts(environment, mts_reference_id)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_sandbox_debts_calc
        ON taxris_sandbox_debts(calculation_id)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_sandbox_debts_bill
        ON taxris_sandbox_debts(bill_id)
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS taxris_api_logs (
          id serial PRIMARY KEY,
          environment text NOT NULL DEFAULT 'sandbox',
          direction text NOT NULL,
          method text NOT NULL,
          endpoint text NOT NULL,
          request_headers jsonb,
          request_body jsonb,
          response_status integer,
          response_body jsonb,
          error_message text,
          correlation_id text,
          created_at timestamp with time zone NOT NULL DEFAULT now()
        )
      `);
      await pool.query(`
        ALTER TABLE taxris_api_logs
          ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox',
          ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'outbound',
          ADD COLUMN IF NOT EXISTS method text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS endpoint text NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS request_headers jsonb,
          ADD COLUMN IF NOT EXISTS request_body jsonb,
          ADD COLUMN IF NOT EXISTS response_status integer,
          ADD COLUMN IF NOT EXISTS response_body jsonb,
          ADD COLUMN IF NOT EXISTS error_message text,
          ADD COLUMN IF NOT EXISTS correlation_id text,
          ADD COLUMN IF NOT EXISTS created_at timestamp with time zone NOT NULL DEFAULT now()
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_api_logs_created_at
        ON taxris_api_logs(created_at DESC)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_taxris_api_logs_correlation
        ON taxris_api_logs(correlation_id)
      `);
    })().catch((error) => {
      taxRisSandboxSchemaReady = null;
      throw error;
    });
  }
  await taxRisSandboxSchemaReady;
}

async function logTaxRisApi(input: {
  environment: string;
  direction: "outbound" | "inbound" | "polling";
  method: string;
  endpoint: string;
  requestHeaders?: unknown;
  requestBody?: unknown;
  responseStatus?: number | null;
  responseBody?: unknown;
  errorMessage?: string | null;
  correlationId?: string | null;
}): Promise<void> {
  await ensureTaxRisSandboxSchema();
  await pool.query(
    `INSERT INTO taxris_api_logs
      (environment, direction, method, endpoint, request_headers, request_body,
       response_status, response_body, error_message, correlation_id)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8::jsonb,$9,$10)`,
    [
      input.environment,
      input.direction,
      input.method,
      input.endpoint,
      sqlJson(input.requestHeaders ?? null),
      sqlJson(input.requestBody ?? null),
      input.responseStatus ?? null,
      sqlJson(input.responseBody ?? null),
      input.errorMessage ?? null,
      input.correlationId ?? null,
    ],
  );
}

async function getCalculationRow(id: string): Promise<CalculationRow | null> {
  const normalizedId = normalizeId(id);
  const result = await pool.query<CalculationRow>(
    `SELECT id, company, company_tin, mineral, grand_total_numeric,
            created_at, document_number, items
       FROM calculations
      WHERE id = $1 OR id = $2
      LIMIT 1`,
    [id, `#${normalizedId}`],
  );
  return result.rows[0] ?? null;
}

function buildTaxRisPayload(
  calc: CalculationRow,
  overrides: TaxRisPayloadOverrides,
): PayloadPreview {
  const warnings: string[] = [];
  const missingFields: string[] = [];
  const items = parseItems(calc.items);
  const exchangeRate =
    toNumber(overrides.exchangeRate, 0) ||
    toNumber(process.env["TAXRIS_SANDBOX_EXCHANGE_RATE"], 0) ||
    21_000;
  const mtsReferenceId = normalizeId(calc.id);
  const documentNumber = String(calc.document_number || mtsReferenceId).trim();
  const hsCode = String(
    overrides.hsCode || process.env["TAXRIS_SANDBOX_DEFAULT_HS_CODE"] || "",
  ).trim();
  const licenseNumber = String(
    overrides.licenseNumber ||
      process.env["TAXRIS_SANDBOX_DEFAULT_LICENSE_NUMBER"] ||
      "",
  ).trim();

  const mineralItems = items.map((item) => {
    const totalPayableUsd = toNumber(item.totalValue);
    return {
      mineral_type: String(
        item.mineralLabel || item.mineralType || calc.mineral || "",
      ).trim(),
      quantity_tons: convertQuantityToTons(
        item.quantity,
        item.quantityUnit,
        warnings,
      ),
      mineral_quality_percent: toNumber(item.quality),
      resource_rate_percent: toNumber(item.rate),
      actual_price_usd_per_ton: toNumber(item.unitPrice || item.marketPrice),
      calculated_resource_value: toNumber(item.salesValue),
      calculated_tax: totalPayableUsd,
      total_payable_usd: totalPayableUsd,
    };
  });

  const totalPayableUsd =
    mineralItems.reduce((sum, item) => sum + item.total_payable_usd, 0) ||
    toNumber(calc.grand_total_numeric);

  const payload: TaxRisCreateDebtPayload = {
    mts_reference_id: mtsReferenceId,
    tin: String(calc.company_tin || "").trim(),
    company_name: String(calc.company || "").trim(),
    document_number: documentNumber,
    hs_code: hsCode,
    calculation_date: toDateOnly(calc.created_at),
    license_number: licenseNumber,
    mineral_items: mineralItems,
    total_payable_usd: totalPayableUsd,
    exchange_rate: exchangeRate,
    total_payable_lak: Math.round(totalPayableUsd * exchangeRate),
  };

  if (!payload.tin) missingFields.push("tin");
  if (!payload.company_name) missingFields.push("company_name");
  if (!payload.document_number) missingFields.push("document_number");
  if (!payload.hs_code) missingFields.push("hs_code");
  if (!payload.license_number) missingFields.push("license_number");
  if (payload.mineral_items.length === 0) missingFields.push("mineral_items");
  if (payload.total_payable_usd <= 0) missingFields.push("total_payable_usd");
  if (payload.exchange_rate <= 0) missingFields.push("exchange_rate");

  payload.mineral_items.forEach((item, index) => {
    const prefix = `mineral_items[${index}]`;
    if (!item.mineral_type) missingFields.push(`${prefix}.mineral_type`);
    if (item.quantity_tons <= 0) missingFields.push(`${prefix}.quantity_tons`);
    if (item.total_payable_usd <= 0) {
      missingFields.push(`${prefix}.total_payable_usd`);
    }
  });

  return {
    ready: missingFields.length === 0,
    missingFields,
    warnings,
    payload,
  };
}

async function upsertSandboxDebt(input: {
  environment: string;
  calculationId: string;
  payload: TaxRisCreateDebtPayload;
  responsePayload?: unknown;
  risDebtId?: string | null;
  billId?: string | null;
  status: TaxRisSandboxStatus;
  lastError?: string | null;
  submittedAt?: Date | null;
}): Promise<number> {
  const result = await pool.query<{ id: number }>(
    `INSERT INTO taxris_sandbox_debts
      (environment, calculation_id, mts_reference_id, document_number, tin,
       company_name, request_payload, response_payload, ris_debt_id, bill_id,
       status, last_error, submitted_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,now())
     ON CONFLICT (environment, mts_reference_id)
     DO UPDATE SET
       calculation_id = EXCLUDED.calculation_id,
       document_number = EXCLUDED.document_number,
       tin = EXCLUDED.tin,
       company_name = EXCLUDED.company_name,
       request_payload = EXCLUDED.request_payload,
       response_payload = EXCLUDED.response_payload,
       ris_debt_id = COALESCE(EXCLUDED.ris_debt_id, taxris_sandbox_debts.ris_debt_id),
       bill_id = COALESCE(EXCLUDED.bill_id, taxris_sandbox_debts.bill_id),
       status = EXCLUDED.status,
       last_error = EXCLUDED.last_error,
       submitted_at = COALESCE(EXCLUDED.submitted_at, taxris_sandbox_debts.submitted_at),
       updated_at = now()
     RETURNING id`,
    [
      input.environment,
      input.calculationId,
      input.payload.mts_reference_id,
      input.payload.document_number,
      input.payload.tin,
      input.payload.company_name,
      sqlJson(input.payload),
      sqlJson(input.responsePayload ?? null),
      input.risDebtId ?? null,
      input.billId ?? null,
      input.status,
      input.lastError ?? null,
      input.submittedAt ?? null,
    ],
  );
  return result.rows[0]!.id;
}

function pickString(source: unknown, key: string): string | null {
  if (!source || typeof source !== "object") return null;
  const value = (source as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text };
  }
}

router.get("/taxris-sandbox/calculations/:id/payload-preview", async (req, res) => {
  try {
    await ensureTaxRisSandboxSchema();
    const calc = await getCalculationRow(decodeURIComponent(req.params.id));
    if (!calc) {
      res.status(404).json({ error: "Calculation not found" });
      return;
    }
    const preview = buildTaxRisPayload(calc, {
      hsCode: typeof req.query.hsCode === "string" ? req.query.hsCode : undefined,
      licenseNumber:
        typeof req.query.licenseNumber === "string"
          ? req.query.licenseNumber
          : undefined,
      exchangeRate:
        typeof req.query.exchangeRate === "string"
          ? req.query.exchangeRate
          : undefined,
    });
    res.json({ environment: getEnvironment(), ...preview });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.get("/taxris-sandbox/calculations/:id/records", async (req, res) => {
  try {
    await ensureTaxRisSandboxSchema();
    const id = decodeURIComponent(req.params.id);
    const normalized = normalizeId(id);
    const result = await pool.query(
      `SELECT *
         FROM taxris_sandbox_debts
        WHERE calculation_id = $1 OR calculation_id = $2 OR mts_reference_id = $3
        ORDER BY updated_at DESC`,
      [id, `#${normalized}`, normalized],
    );
    res.json({ data: result.rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.post("/taxris-sandbox/calculations/:id/create-debt", async (req, res) => {
  const environment = getEnvironment();
  const endpointPath = getCreateDebtPath();
  try {
    await ensureTaxRisSandboxSchema();
    const calc = await getCalculationRow(decodeURIComponent(req.params.id));
    if (!calc) {
      res.status(404).json({ error: "Calculation not found" });
      return;
    }

    const body = (req.body || {}) as TaxRisPayloadOverrides;
    const preview = buildTaxRisPayload(calc, body);
    if (!preview.ready) {
      const recordId = await upsertSandboxDebt({
        environment,
        calculationId: calc.id,
        payload: preview.payload,
        status: "draft",
        lastError: `Missing required fields: ${preview.missingFields.join(", ")}`,
      });
      res.status(400).json({ ...preview, recordId });
      return;
    }

    const baseUrl = process.env["TAXRIS_SANDBOX_BASE_URL"];
    const token = process.env["TAXRIS_SANDBOX_API_TOKEN"];
    if (!baseUrl || !token) {
      const recordId = await upsertSandboxDebt({
        environment,
        calculationId: calc.id,
        payload: preview.payload,
        status: "draft",
        lastError: "TAXRIS_SANDBOX_BASE_URL or TAXRIS_SANDBOX_API_TOKEN is not configured",
      });
      res.status(400).json({
        error:
          "ยังไม่ได้ตั้งค่า TAXRIS_SANDBOX_BASE_URL หรือ TAXRIS_SANDBOX_API_TOKEN",
        recordId,
        ...preview,
      });
      return;
    }

    const url = joinUrl(baseUrl, endpointPath);
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    let responseStatus: number | null = null;
    let responseBody: unknown = null;
    let recordId: number | null = null;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(preview.payload),
        signal: AbortSignal.timeout(30_000),
      });
      responseStatus = response.status;
      responseBody = await readResponseBody(response);

      const risDebtId = pickString(responseBody, "ris_debt_id");
      const billId = pickString(responseBody, "bill_id");
      const status =
        response.status === 409
          ? "duplicate"
          : response.ok
            ? normalizeStatus(pickString(responseBody, "status") || "PENDING")
            : "failed";
      const errorMessage = response.ok
        ? null
        : pickString(responseBody, "message") ||
          pickString(responseBody, "error") ||
          `TaxRIS returned HTTP ${response.status}`;

      recordId = await upsertSandboxDebt({
        environment,
        calculationId: calc.id,
        payload: preview.payload,
        responsePayload: responseBody,
        risDebtId,
        billId,
        status,
        lastError: errorMessage,
        submittedAt: new Date(),
      });

      await logTaxRisApi({
        environment,
        direction: "outbound",
        method: "POST",
        endpoint: endpointPath,
        requestHeaders: { "Content-Type": "application/json", Authorization: "Bearer ***" },
        requestBody: preview.payload,
        responseStatus,
        responseBody,
        errorMessage,
        correlationId: preview.payload.mts_reference_id,
      });

      res.status(response.ok ? 200 : response.status).json({
        recordId,
        status,
        responseStatus,
        responseBody,
        ...preview,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown TaxRIS error";
      recordId = await upsertSandboxDebt({
        environment,
        calculationId: calc.id,
        payload: preview.payload,
        status: "failed",
        lastError: message,
        submittedAt: new Date(),
      });
      await logTaxRisApi({
        environment,
        direction: "outbound",
        method: "POST",
        endpoint: endpointPath,
        requestHeaders: { "Content-Type": "application/json", Authorization: "Bearer ***" },
        requestBody: preview.payload,
        responseStatus,
        responseBody,
        errorMessage: message,
        correlationId: preview.payload.mts_reference_id,
      });
      res.status(502).json({ error: message, recordId, ...preview });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

router.post("/taxris-sandbox/records/:id/poll-status", async (req, res) => {
  const environment = getEnvironment();
  try {
    await ensureTaxRisSandboxSchema();
    const recordId = Number(req.params.id);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      res.status(400).json({ error: "Invalid record id" });
      return;
    }

    const current = await pool.query<{
      bill_id: string | null;
      mts_reference_id: string;
    }>(
      `SELECT bill_id, mts_reference_id
         FROM taxris_sandbox_debts
        WHERE id = $1
        LIMIT 1`,
      [recordId],
    );
    const row = current.rows[0];
    if (!row) {
      res.status(404).json({ error: "TaxRIS sandbox record not found" });
      return;
    }
    if (!row.bill_id) {
      res.status(400).json({ error: "Record has no bill_id for polling" });
      return;
    }

    const baseUrl = process.env["TAXRIS_SANDBOX_BASE_URL"];
    const token = process.env["TAXRIS_SANDBOX_API_TOKEN"];
    if (!baseUrl || !token) {
      res.status(400).json({
        error:
          "ยังไม่ได้ตั้งค่า TAXRIS_SANDBOX_BASE_URL หรือ TAXRIS_SANDBOX_API_TOKEN",
      });
      return;
    }

    const endpointPath = getBillStatusPath(row.bill_id);
    const response = await fetch(joinUrl(baseUrl, endpointPath), {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
    const responseBody = await readResponseBody(response);
    const nextStatus = response.ok
      ? normalizeStatus(pickString(responseBody, "status") || "PENDING")
      : "failed";
    const paidAt = pickString(responseBody, "paid_at");
    const receiptNumber = pickString(responseBody, "receipt_number");

    await pool.query(
      `UPDATE taxris_sandbox_debts
          SET response_payload = $1::jsonb,
              status = $2,
              last_error = $3,
              paid_at = COALESCE($4::timestamptz, paid_at),
              receipt_number = COALESCE($5, receipt_number),
              updated_at = now()
        WHERE id = $6`,
      [
        sqlJson(responseBody),
        nextStatus,
        response.ok ? null : `TaxRIS returned HTTP ${response.status}`,
        paidAt,
        receiptNumber,
        recordId,
      ],
    );
    await logTaxRisApi({
      environment,
      direction: "polling",
      method: "GET",
      endpoint: endpointPath,
      requestHeaders: { Authorization: "Bearer ***" },
      responseStatus: response.status,
      responseBody,
      errorMessage: response.ok ? null : `TaxRIS returned HTTP ${response.status}`,
      correlationId: row.mts_reference_id,
    });

    res.status(response.ok ? 200 : response.status).json({
      recordId,
      status: nextStatus,
      responseStatus: response.status,
      responseBody,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(502).json({ error: message });
  }
});

router.post("/v1/ris/update-status", async (req, res) => {
  const environment = getEnvironment();
  const endpoint = "/api/v1/ris/update-status";
  try {
    await ensureTaxRisSandboxSchema();
    if (!isCallbackApiKeyValid(req)) {
      await logTaxRisApi({
        environment,
        direction: "inbound",
        method: "POST",
        endpoint,
        requestHeaders: { "x-api-key": req.header("x-api-key") ? "***" : null },
        requestBody: req.body,
        responseStatus: 401,
        responseBody: { error: "Invalid API key" },
        errorMessage: "Invalid API key",
        correlationId: pickString(req.body, "mts_reference_id"),
      });
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!isCallbackIpAllowed(req)) {
      await logTaxRisApi({
        environment,
        direction: "inbound",
        method: "POST",
        endpoint,
        requestHeaders: { sourceIp: getClientIp(req) },
        requestBody: req.body,
        responseStatus: 403,
        responseBody: { error: "Source IP is not allowed" },
        errorMessage: "Source IP is not allowed",
        correlationId: pickString(req.body, "mts_reference_id"),
      });
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const mtsReferenceId = pickString(req.body, "mts_reference_id");
    const billId = pickString(req.body, "bill_id");
    const receiptNumber = pickString(req.body, "receipt_number");
    const bankReference = pickString(req.body, "bank_reference");
    const paidAt = pickString(req.body, "paid_at");
    const event = pickString(req.body, "event") || "payment.completed";
    const nextStatus = normalizeStatus(event);

    if (!mtsReferenceId && !billId) {
      await logTaxRisApi({
        environment,
        direction: "inbound",
        method: "POST",
        endpoint,
        requestBody: req.body,
        responseStatus: 400,
        responseBody: { error: "Missing mts_reference_id or bill_id" },
        errorMessage: "Missing mts_reference_id or bill_id",
      });
      res.status(400).json({ error: "Missing mts_reference_id or bill_id" });
      return;
    }

    const matched = await pool.query<{ id: number }>(
      `UPDATE taxris_sandbox_debts
          SET status = $1,
              last_callback_payload = $2::jsonb,
              bill_id = COALESCE($3, bill_id),
              paid_at = COALESCE($4::timestamptz, paid_at),
              receipt_number = COALESCE($5, receipt_number),
              bank_reference = COALESCE($6, bank_reference),
              last_error = NULL,
              updated_at = now()
        WHERE environment = $7
          AND (($8::text IS NOT NULL AND mts_reference_id = $8)
            OR ($9::text IS NOT NULL AND bill_id = $9))
        RETURNING id`,
      [
        nextStatus,
        sqlJson(req.body),
        billId,
        paidAt,
        receiptNumber,
        bankReference,
        environment,
        mtsReferenceId,
        billId,
      ],
    );

    await logTaxRisApi({
      environment,
      direction: "inbound",
      method: "POST",
      endpoint,
      requestHeaders: {
        "x-api-key": req.header("x-api-key") ? "***" : null,
        sourceIp: getClientIp(req),
      },
      requestBody: req.body,
      responseStatus: 200,
      responseBody: {
        status: 200,
        message: "ok",
        matched: (matched.rowCount ?? 0) > 0,
      },
      correlationId: mtsReferenceId,
    });

    res.json({
      status: 200,
      message: "ok",
      sandbox: true,
      matched: (matched.rowCount ?? 0) > 0,
      recordIds: (matched.rows as Array<{ id: number }>).map((row) => row.id),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: message });
  }
});

export default router;
