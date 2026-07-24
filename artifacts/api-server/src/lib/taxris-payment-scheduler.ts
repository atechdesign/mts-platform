import cron from "node-cron";
import type { ScheduledTask } from "node-cron";
import { pool, hasDatabase } from "../db";
import { inquireMiningBarcdInfo, type GatewayResponse } from "./taxris-gateway";
import { logger } from "./logger";

/**
 * Hourly poller: for every calculation that has a real TaxRIS barcode and is not
 * yet paid, call inquireMiningBarcdInfo and update its payment status.
 *
 * Gated by TAXRIS_GATEWAY_ENABLED (same as the create route). Reuses the
 * existing taxris_status / taxris_paid_at columns; reads taxris_barcode (set by
 * recordTaxrisBarcode on create).
 */

function gatewayEnabled(): boolean {
  return (
    String(process.env["TAXRIS_GATEWAY_ENABLED"] ?? "").toLowerCase() === "true"
  );
}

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

function allowCd000TestPaid(): boolean {
  const value = String(
    process.env["TAXRIS_PAYMENT_ALLOW_CD000_TEST_PAID"] ?? "",
  ).toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}

/**
 * Payment detection is intentionally conservative.
 *
 * A confirmed receipt number (`TaxBill.TRY_RECT_NO` present and not "NA") is
 * treated as paid. A plain CD 000 lookup only proves the barcode exists; it does
 * not prove payment. For local/sandbox demos that still need the old end-to-end
 * shortcut, set TAXRIS_PAYMENT_ALLOW_CD000_TEST_PAID=true explicitly.
 */
function detectPaid(resp: GatewayResponse): {
  paid: boolean;
  receiptNo: string | null;
} {
  const tb = extractTaxBill(resp.raw);
  const rect = String(tb?.["TRY_RECT_NO"] ?? "").trim();
  if (rect && rect.toUpperCase() !== "NA") return { paid: true, receiptNo: rect };
  const paid = allowCd000TestPaid() && resp.result?.CD === "000" && !!tb;
  return { paid, receiptNo: paid ? "TEST-CD000" : null };
}

let running = false;
let task: ScheduledTask | null = null;

/**
 * Poll pending barcodes. Pass `calcId` to refresh a single calculation on demand
 * (manual "check now" endpoint); otherwise sweeps all non-paid barcoded calcs.
 */
export async function pollPendingPayments(opts?: {
  calcId?: string;
}): Promise<{
  checked: number;
  paid: number;
  details: Array<{
    barcode: string;
    cd: string;
    msg: string;
    paid: boolean;
    error?: string;
  }>;
}> {
  if (!hasDatabase) return { checked: 0, paid: 0, details: [] };
  const sweep = !opts?.calcId;
  if (sweep && running) {
    logger.info("[TaxRIS Payment] previous sweep still running — skip");
    return { checked: 0, paid: 0, details: [] };
  }
  if (sweep) running = true;
  let checked = 0;
  let paid = 0;
  const details: Array<{
    barcode: string;
    cd: string;
    msg: string;
    paid: boolean;
    error?: string;
  }> = [];
  try {
    const { rows } = opts?.calcId
      ? await pool.query(
          `SELECT id, taxris_barcode FROM calculations
            WHERE taxris_barcode IS NOT NULL AND id = $1`,
          [opts.calcId],
        )
      : await pool.query(
          `SELECT id, taxris_barcode FROM calculations
            WHERE taxris_barcode IS NOT NULL
              AND COALESCE(taxris_status, '') <> 'paid'
            ORDER BY taxris_barcode_created_at DESC NULLS LAST
            LIMIT 500`,
        );
    for (const row of rows as Array<{ id: string; taxris_barcode: string }>) {
      const barcode = String(row.taxris_barcode);
      const r = await inquireMiningBarcdInfo(barcode);
      checked++;
      const rawJson = JSON.stringify(r.raw ?? null);
      const { paid: isPaid, receiptNo } = detectPaid(r);
      details.push({
        barcode,
        cd: r.result?.CD ?? "?",
        msg: r.result?.MSG ?? r.errorMessage ?? "",
        paid: isPaid,
      });
      try {
        if (isPaid) {
          await pool.query(
            // taxris_paid_at is a legacy TEXT column — COALESCE it with a TEXT
            // ISO string ($4), NOT now() (timestamptz), or the types mismatch
            // and the UPDATE throws (the bug that left status stuck on pending).
            `UPDATE calculations
                SET taxris_status = 'paid',
                    taxris_paid_at = COALESCE(taxris_paid_at, $4),
                    taxris_payment_ref = COALESCE($2, taxris_payment_ref),
                    taxris_last_checked_at = now(),
                    taxris_payment_raw = $3::jsonb
              WHERE id = $1`,
            [row.id, receiptNo, rawJson, new Date().toISOString()],
          );
          paid++;
          // Payment just flipped to paid → auto-settle the workflow tail (OBL
          // certificate + E-Permit auto-issue with the director's e-signature).
          // Dynamic import breaks the static import cycle (permits →
          // calculations → …). Best-effort — never fail the poll on this.
          try {
            const { settleCalculationAfterPayment } = await import(
              "../routes/permits"
            );
            await settleCalculationAfterPayment(row.id);
          } catch (e) {
            logger.error(
              `[TaxRIS Payment] auto-settle failed for ${row.id}: ${
                e instanceof Error ? e.message : String(e)
              }`,
            );
          }
        } else {
          await pool.query(
            `UPDATE calculations
                SET taxris_last_checked_at = now(),
                    taxris_payment_raw = $2::jsonb
              WHERE id = $1`,
            [row.id, rawJson],
          );
        }
      } catch (e) {
        const emsg = e instanceof Error ? e.message : String(e);
        details[details.length - 1]!.error = emsg;
        logger.error(
          `[TaxRIS Payment] update failed for ${barcode}: ${emsg}`,
        );
      }
    }
    if (sweep) {
      logger.info(
        `[TaxRIS Payment] polled ${checked} pending barcode(s), ${paid} newly paid`,
      );
    }
  } catch (err) {
    logger.error(
      `[TaxRIS Payment] poll error: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    if (sweep) running = false;
  }
  return { checked, paid, details };
}

/** Start the hourly payment poller (top of every hour). No-op if disabled. */
export function startTaxrisPaymentScheduler(): void {
  if (!gatewayEnabled()) {
    logger.info(
      "[TaxRIS Payment] TAXRIS_GATEWAY_ENABLED != true — payment poller off",
    );
    return;
  }
  if (task) return;
  task = cron.schedule("0 * * * *", () => {
    void pollPendingPayments();
  });
  logger.info("[TaxRIS Payment] scheduler started — hourly (0 * * * *)");
}
