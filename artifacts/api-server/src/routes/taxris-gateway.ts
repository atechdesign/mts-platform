import { Router } from "express";
import { pool } from "../db";
import {
  pingGateway,
  inquireTinTaxInfo,
  inquireMiningBarcdInfo,
  createNaturalResourceBarCode,
  PING_FIXTURES,
  TAXRIS_GATEWAY_BASE_URL,
  resolveHashKey,
  ENDPOINT_HASH_ENV,
  type GatewayPathKey,
} from "../lib/taxris-gateway";
import {
  buildBarcodePayload,
  getCalculationRow,
  loadMasterMaps,
  applyDemoBarcodeDefaults,
  sanitizeBarcodePayload,
  demoBarcodeTin,
} from "../lib/taxris-map";
import { recordTaxrisBarcode } from "./calculations";
import { pollPendingPayments } from "../lib/taxris-payment-scheduler";
import { createTaxrisQrPaymentSession } from "../lib/taxris-qr-payment";
import { requireAuth } from "../middlewares/require-auth";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

const router = Router();

router.use(requireAuth);

function gatewayEnabled(): boolean {
  return (
    String(process.env["TAXRIS_GATEWAY_ENABLED"] ?? "").toLowerCase() === "true"
  );
}

/**
 * Guard the per-calculation gateway actions (QR payment session, refresh):
 * a company-portal caller may only act on its OWN company's calculation.
 * Returns null when allowed, or `{status,error}` to send. Government roles
 * pass. A cross-company id is reported as not-found (don't leak existence).
 */
async function guardOwnCalculation(
  req: { user?: { id: string; role: string } },
  rawId: string,
): Promise<{ status: number; error: string } | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const own = await resolveCompanyForUser(req.user.id);
  if (!own) return { status: 400, error: "COMPANY_NOT_RESOLVED" };
  const { rows } = await pool.query(
    `SELECT company_id FROM calculations WHERE id = $1 OR id = $2`,
    [rawId, `#${rawId}`],
  );
  if (rows.length === 0) return { status: 404, error: "Calculation not found" };
  if (Number(rows[0].company_id) !== own.id) {
    return { status: 404, error: "Calculation not found" };
  }
  return null;
}

/** Pull the created BARCD out of a createNaturalResourceBarCode response
 *  (root is `TaxBill[]` on create, `TaxBill` object on lookup). */
function extractCreatedBarcode(raw: unknown): string | null {
  if (raw && typeof raw === "object" && "TaxBill" in raw) {
    const tb = (raw as Record<string, unknown>)["TaxBill"];
    const first = Array.isArray(tb) ? tb[0] : tb;
    if (first && typeof first === "object" && "BARCD" in first) {
      const v = (first as Record<string, unknown>)["BARCD"];
      return typeof v === "string" ? v : null;
    }
  }
  return null;
}

/** First TaxBill object from a create/lookup response (create root is `TaxBill[]`,
 *  lookup root is a `TaxBill` object). */
function extractTaxBill(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === "object" && "TaxBill" in raw) {
    const tb = (raw as Record<string, unknown>)["TaxBill"];
    const first = Array.isArray(tb) ? tb[0] : tb;
    return first && typeof first === "object"
      ? (first as Record<string, unknown>)
      : null;
  }
  return null;
}

// Config / credential status — lets the UI show whether the gateway is wired.
router.get("/taxris-gateway/status", (_req, res) => {
  const endpoints = Object.keys(ENDPOINT_HASH_ENV) as GatewayPathKey[];
  const credentials: Record<string, boolean> = {};
  for (const key of endpoints) credentials[key] = Boolean(resolveHashKey(key));
  res.json({
    baseUrl: TAXRIS_GATEWAY_BASE_URL,
    enabled: gatewayEnabled(),
    credentials,
    fixtures: Object.keys(PING_FIXTURES),
    // Demo override: when set, every barcode is created against this TIN (the
    // only one with a concession agreement → others get CD 610). null in prod.
    demoTin: demoBarcodeTin() || null,
  });
});

// Connectivity test — fires a known-good static fixture (read-only lookup).
router.post("/taxris-gateway/ping", async (req, res) => {
  const fixture =
    typeof req.body?.fixture === "string" ? req.body.fixture : "barcd";
  const key = fixture in PING_FIXTURES ? fixture : "barcd";
  const r = await pingGateway(key);
  res.status(r.ok ? 200 : 502).json(r);
});

// Lookup company by TIN.
router.get("/taxris-gateway/lookup/tin/:tin", async (req, res) => {
  const r = await inquireTinTaxInfo(decodeURIComponent(req.params.tin));
  res.status(r.ok ? 200 : 502).json(r);
});

// Lookup tax bill by BARCD.
router.get("/taxris-gateway/lookup/barcode/:barcd", async (req, res) => {
  const r = await inquireMiningBarcdInfo(decodeURIComponent(req.params.barcd));
  res.status(r.ok ? 200 : 502).json(r);
});

// Preview the createNaturalResourceBarCode payload mapped from a calculation.
router.get(
  "/taxris-gateway/calculations/:id/barcode-preview",
  async (req, res) => {
    try {
      const calc = await getCalculationRow(decodeURIComponent(req.params.id));
      if (!calc) {
        res.status(404).json({ error: "Calculation not found" });
        return;
      }
      const masterMaps = await loadMasterMaps();
      const preview = buildBarcodePayload(calc, {}, masterMaps);
      const tin = String(preview.payload.TIN || "").trim();
      let tinRegistered: boolean | null = null;
      let tinMessage: string | null = null;
      if (tin) {
        const tinRes = await inquireTinTaxInfo(tin);
        tinRegistered = tinRes.ok;
        tinMessage = tinRes.result
          ? `${tinRes.result.CD} ${tinRes.result.MSG}`
          : tinRes.errorMessage;
      }
      res.json({ ...preview, tin, tinRegistered, tinMessage });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  },
);

// Create a real barcode in TaxRIS for a calculation. Gated by
// TAXRIS_GATEWAY_ENABLED (mutating → off by default). Body may carry a
// fully-edited `payload`, otherwise we derive from the calc + optional
// `overrides`.
router.post(
  "/taxris-gateway/calculations/:id/create-barcode",
  async (req, res) => {
    try {
      if (!gatewayEnabled()) {
        res.status(403).json({
          error:
            "TaxRIS gateway disabled — set TAXRIS_GATEWAY_ENABLED=true to allow real barcode creation",
        });
        return;
      }
      const calc = await getCalculationRow(decodeURIComponent(req.params.id));
      if (!calc) {
        res.status(404).json({ error: "Calculation not found" });
        return;
      }

      // Idempotency: if this calc already has a barcode, return it WITHOUT
      // creating a second one in TAXRIS (= a duplicate tax bill). The gateway
      // card hides once a barcode exists, so this only guards the auto-create /
      // double-submit paths. A deliberate re-issue would be a separate flow.
      const existing = await pool.query<{ taxris_barcode: string | null }>(
        `SELECT taxris_barcode FROM calculations WHERE id = $1`,
        [String(calc.id)],
      );
      const existingBarcode = existing.rows[0]?.taxris_barcode;
      if (existingBarcode) {
        res.json({
          ok: true,
          httpStatus: 200,
          result: { CD: "000", MSG: "barcode already exists", CNT: "1" },
          raw: null,
          errorMessage: null,
          durationMs: 0,
          barcode: existingBarcode,
          preview: null,
        });
        return;
      }

      const body = (req.body ?? {}) as {
        payload?: Record<string, unknown>;
        overrides?: Record<string, unknown>;
        skipTinCheck?: boolean;
      };

      let payload: Record<string, unknown>;
      let preview: ReturnType<typeof buildBarcodePayload> | null = null;
      if (body.payload && typeof body.payload === "object") {
        payload = body.payload;
      } else {
        const masterMaps = await loadMasterMaps();
        preview = buildBarcodePayload(calc, body.overrides ?? {}, masterMaps);
        payload = preview.payload as unknown as Record<string, unknown>;
      }

      // Demo override safety-net: a UI-supplied `payload` may predate the demo
      // flag (or be hand-edited), so force the working TIN + blank backfills
      // here too. Then run the same pass-through sanitizer used by auto-create
      // so manual textarea edits cannot reintroduce gateway-invalid values.
      // No-op when TAXRIS_GATEWAY_DEMO_TIN is unset.
      applyDemoBarcodeDefaults(payload);
      payload = sanitizeBarcodePayload(payload);

      // Precheck: a barcode can only be created for a TAXRIS-registered TIN —
      // otherwise the gateway returns an opaque 999. Surface a clear reason
      // instead (unless the caller explicitly opts out).
      const tin = String(payload.TIN ?? "").trim();
      if (tin && body.skipTinCheck !== true) {
        const tinRes = await inquireTinTaxInfo(tin);
        if (!tinRes.ok) {
          res.status(422).json({
            error: `TIN ${tin} ບໍ່ໄດ້ລົງທະບຽນໃນ TAXRIS (${tinRes.result?.CD ?? "?"} ${tinRes.result?.MSG ?? ""}) — ສ້າງ barcode ບໍ່ໄດ້`,
            tinRegistered: false,
            tinResult: tinRes.result,
          });
          return;
        }
      }

      const correlationId = String(calc.id || "").replace(/^#/, "");
      const r = await createNaturalResourceBarCode(payload, correlationId);
      const barcode = extractCreatedBarcode(r.raw);
      if (r.ok && barcode) {
        // Persist the BARCD + bill details so the hourly poller can track payment.
        try {
          await recordTaxrisBarcode(
            String(calc.id),
            barcode,
            extractTaxBill(r.raw),
          );
        } catch (err) {
          console.error("[taxris-gateway] persist barcode failed:", err);
        }
      }
      res.status(r.ok ? 200 : 502).json({ ...r, barcode, preview });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  },
);

// Recent gateway calls for a calculation (audit trail from taxris_api_logs).
router.get("/taxris-gateway/calculations/:id/logs", async (req, res) => {
  try {
    const id = decodeURIComponent(req.params.id).replace(/^#/, "");
    const result = await pool.query(
      `SELECT id, direction, method, endpoint, response_status, error_message,
              response_body, created_at
         FROM taxris_api_logs
        WHERE environment = 'gateway' AND (correlation_id = $1 OR correlation_id = $2)
        ORDER BY created_at DESC
        LIMIT 20`,
      [id, `#${id}`],
    );
    res.json({ data: result.rows });
  } catch {
    res.json({ data: [] });
  }
});

// Manually refresh payment status for one calculation's barcode (UI "ກວດສະຖານະ").
router.post(
  "/taxris-gateway/calculations/:id/refresh-payment",
  async (req, res) => {
    try {
      const rawId = decodeURIComponent(req.params.id);
      const denied = await guardOwnCalculation(req, rawId);
      if (denied) {
        res.status(denied.status).json({ error: denied.error });
        return;
      }
      const calc = await getCalculationRow(rawId);
      if (!calc) {
        res.status(404).json({ error: "Calculation not found" });
        return;
      }
      const result = await pollPendingPayments({ calcId: String(calc.id) });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      res.status(500).json({ error: message });
    }
  },
);

// Create/reuse a public QR payment session for the calculation's TaxRIS bill.
router.post(
  "/taxris-gateway/calculations/:id/payment-session",
  async (req, res) => {
    try {
      const rawId = decodeURIComponent(req.params.id);
      const denied = await guardOwnCalculation(req, rawId);
      if (denied) {
        res.status(denied.status).json({ error: denied.error });
        return;
      }
      const payment = await createTaxrisQrPaymentSession(rawId);
      res.json(payment);
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" &&
        err !== null &&
        "statusCode" in err &&
        typeof (err as { statusCode?: unknown }).statusCode === "number"
          ? (err as { statusCode: number }).statusCode
          : 500;
      const message = err instanceof Error ? err.message : "Unknown error";
      res.status(statusCode).json({ error: message });
    }
  },
);

export default router;
