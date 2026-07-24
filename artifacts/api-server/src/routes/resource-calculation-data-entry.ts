import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { writeAuditLog } from "./audit-logs";
import { stateAssetsInputSchema } from "../schemas/resource-calculation";
import {
  calcRowToResourceInput,
  computeResourceCalcInputHash,
  recomputeResourceCalcTotals,
  requiresAmendment,
  RESOURCE_CALC_STEP_KEYS,
} from "../services/resource-calculation-workflow.service";

/**
 * State-Assets resource-calculation data-entry (Task 5.3, slice 3).
 *
 * The State-Assets preparer edits the calc inputs; the server is authoritative
 * for the derived totals and freezes a canonical INPUT HASH so the downstream
 * OTP signatures (approvals.ts) bind to exactly what was entered. Editing after
 * a signature is an AMENDMENT: it bumps the input version, invalidates pending
 * OTP challenges and restarts the signature chain. Gated by
 * `resource_calculation.prepare` — company / Revenue / minister cannot edit here.
 *
 * These are NEW endpoints; the legacy POST/PATCH /calculations paths are
 * untouched, so calcs that never opt into this flow behave exactly as before.
 */
const router: Router = Router();

function idCandidates(id: string): string[] {
  const bare = id.startsWith("#") ? id.slice(1) : id;
  return [bare, `#${bare}`];
}

function parseJsonArray(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
  return [];
}

function signatureCount(calc: any): number {
  return parseJsonArray(calc.workflow_steps).filter(
    (s: any) => s?.eSignature?.signatureImage,
  ).length;
}

const PREPARE = WORKFLOW_PERMISSION_KEYS.RESOURCE_CALCULATION_PREPARE;

async function loadCalc(id: string): Promise<any | null> {
  const { rows } = await pool.query(
    `SELECT * FROM calculations WHERE id = ANY($1::text[]) LIMIT 1`,
    [idCandidates(id)],
  );
  return rows[0] ?? null;
}

/**
 * PUT /api/calculations/:id/state-assets-input — replace the calc inputs. Server
 * recomputes totals (client totals are display hints), re-freezes the input hash
 * and bumps the input version. Optimistic-locked via `expectedVersion`; editing
 * signed inputs requires `amend:true`.
 */
router.put(
  "/calculations/:id/state-assets-input",
  requireAuth,
  requirePermission(PREPARE),
  async (req, res) => {
    try {
      const id = String(req.params.id);
      const parsed = stateAssetsInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
        return;
      }
      const input = parsed.data;
      const calc = await loadCalc(id);
      if (!calc) {
        res.status(404).json({ error: "not_found" });
        return;
      }
      const currentVersion = Number(calc.row_version ?? 0);
      if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
        res.status(409).json({ error: "stale_version", currentVersion });
        return;
      }

      // Resolve the effective input (top-level `mineral` falls back to the
      // stored value) and freeze the hash over THAT, so the frozen hash matches
      // exactly what is persisted (and what calcRowToResourceInput recomputes).
      const effectiveInput = { ...input, mineral: input.mineral ?? calc.mineral ?? undefined };
      const newHash = computeResourceCalcInputHash(effectiveInput);
      // Idempotent — identical inputs already frozen.
      if (calc.input_hash && calc.input_hash === newHash) {
        res.json({ ok: true, unchanged: true, rowVersion: currentVersion, inputHash: newHash });
        return;
      }

      const sigCount = signatureCount(calc);
      const amend = requiresAmendment(calc.input_hash, newHash, sigCount);
      if (amend && req.body?.amend !== true) {
        res.status(409).json({
          error: "amendment_required",
          message:
            "Editing signed inputs invalidates existing signatures — resubmit with amend:true to confirm.",
        });
        return;
      }

      const { items: recomputed, grandTotal } = recomputeResourceCalcTotals(effectiveInput);
      const storedItems = recomputed.map((it) => ({
        mineralType: it.mineralType,
        mineralLabel: it.mineralType,
        quantity: it.quantity,
        quantityUnit: it.quantityUnit ?? "",
        marketPrice: it.marketPrice ?? "",
        unitPrice: it.unitPrice ?? "",
        salesValue: it.salesValue,
        totalValue: it.totalValue,
        rate: it.rate ?? "",
        moisture: it.moisture ?? "",
        quality: it.quality ?? "",
        contractNumber: it.contractNumber ?? "",
        date: it.date ?? "",
      }));

      let nextSteps = parseJsonArray(calc.workflow_steps);
      let nextStepIndex = Number(calc.current_step_index ?? 0);
      if (amend) {
        // Restart the human signature chain: reset EVERY approve step (completed
        // OR in-flight) — drop its signature, set the first to pending and the
        // rest to waiting, so exactly one step is pending. History is preserved
        // in the audit log below; downstream re-signs against the new input hash
        // + version. (Pending-challenge invalidation runs after the CAS commits.)
        let firstSig = -1;
        nextSteps = nextSteps.map((s: any, i: number) => {
          if (s?.stepType !== "approve") return s;
          if (firstSig === -1) firstSig = i;
          const {
            eSignature: _sig,
            approvedByUserId: _u,
            approvedByEmail: _e,
            approvedByName: _n,
            completedAt: _c,
            ...rest
          } = s;
          return {
            ...rest,
            statusType: i === firstSig ? "pending" : "waiting",
            status: i === firstSig ? "ກຳລັງດຳເນີນການ" : "ລໍຖ້າ",
          };
        });
        if (firstSig >= 0) nextStepIndex = firstSig;
      }

      const nextVersion = currentVersion + 1;
      const upd = await pool.query(
        `UPDATE calculations
            SET items=$1::jsonb, mineral=$2, total_value=$3, grand_total_numeric=$4,
                input_hash=$5, row_version=$6, current_step_key=$7,
                export_checkpoint=$8, transit_country=$9, destination_country=$10,
                hs_code=$11, product_type=$12, workflow_steps=$13::jsonb, current_step_index=$14
          WHERE id=$15 AND row_version=$16
          RETURNING id, row_version, input_hash`,
        [
          JSON.stringify(storedItems),
          effectiveInput.mineral ?? null,
          String(grandTotal),
          String(grandTotal),
          newHash,
          nextVersion,
          RESOURCE_CALC_STEP_KEYS.CALCULATOR_SIGN,
          effectiveInput.exportCheckpoint ?? null,
          effectiveInput.transitCountry ?? null,
          effectiveInput.destinationCountry ?? null,
          effectiveInput.hsCode ?? null,
          effectiveInput.productType ?? null,
          JSON.stringify(nextSteps),
          nextStepIndex,
          calc.id,
          currentVersion,
        ],
      );
      if (upd.rows.length === 0) {
        // A concurrent signature (approve bumps row_version) or amendment landed
        // between load and CAS — refuse rather than clobber it (fixes the lost
        // update). Nothing was persisted; pending challenges are untouched.
        res.status(409).json({ error: "stale_version", currentVersion });
        return;
      }

      // Amendment committed — NOW invalidate outstanding OTP challenges (after
      // the CAS, so a rejected amendment never consumes live codes). Belt-and-
      // suspenders: the recompute-from-live-items freshness would reject them
      // anyway (input hash + version both moved).
      if (amend) {
        await pool.query(
          `UPDATE approval_otp_challenges SET consumed_at = now()
            WHERE doc_type='calc' AND entity_id = ANY($1::text[]) AND consumed_at IS NULL`,
          [idCandidates(calc.id)],
        );
      }

      void writeAuditLog(
        {
          action: amend ? "state_assets_amend" : "state_assets_input",
          moduleName: "ResourceCalculation",
          moduleLabel: "ປ້ອນຂໍ້ມູນຄິດໄລ່",
          recordId: String(calc.id),
          userId: req.user!.id,
          userName: req.user!.email,
          fieldName: "input_hash",
          oldValue: String(calc.input_hash ?? ""),
          newValue: newHash,
        },
        (req.socket as any)?.remoteAddress || (req as any).ip || "",
      );

      res.json({ ok: true, amended: amend, rowVersion: nextVersion, inputHash: newHash, grandTotal });
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "state-assets-input failed" });
    }
  },
);

/**
 * POST /api/calculations/:id/submit-data-entry — freeze the current inputs. Sets
 * the input hash + `calculator_sign` step key so the first OTP binds to it. Does
 * not rewrite items. Refuses (amendment_required) if the current inputs already
 * drifted from a signed hash.
 */
router.post(
  "/calculations/:id/submit-data-entry",
  requireAuth,
  requirePermission(PREPARE),
  async (req, res) => {
    try {
      const id = String(req.params.id);
      const calc = await loadCalc(id);
      if (!calc) {
        res.status(404).json({ error: "not_found" });
        return;
      }
      const input = calcRowToResourceInput(calc);
      const inputHash = computeResourceCalcInputHash(input);
      const currentVersion = Number(calc.row_version ?? 0);

      if (requiresAmendment(calc.input_hash, inputHash, signatureCount(calc))) {
        res.status(409).json({
          error: "amendment_required",
          message: "Inputs drifted from the signed version — amend via state-assets-input.",
        });
        return;
      }

      const bump = calc.input_hash !== inputHash;
      const nextVersion = bump ? currentVersion + 1 : currentVersion;
      const upd = await pool.query(
        `UPDATE calculations
            SET input_hash=$1, row_version=$2, current_step_key=$3
          WHERE id=$4 AND row_version=$5
          RETURNING id`,
        [inputHash, nextVersion, RESOURCE_CALC_STEP_KEYS.CALCULATOR_SIGN, calc.id, currentVersion],
      );
      if (upd.rows.length === 0) {
        res.status(409).json({ error: "stale_version", currentVersion });
        return;
      }
      res.json({
        ok: true,
        inputHash,
        rowVersion: nextVersion,
        stepKey: RESOURCE_CALC_STEP_KEYS.CALCULATOR_SIGN,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "submit-data-entry failed" });
    }
  },
);

export default router;
