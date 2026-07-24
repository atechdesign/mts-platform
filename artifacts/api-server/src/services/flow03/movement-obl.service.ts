import { createHash, randomBytes } from "node:crypto";
import { pool } from "../../db";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";
import { allocateDocumentNumber } from "../document-sequences.service";
import { resolveActiveSigner } from "../annual-plan-signing-authority.service";
import { appendWorkflowEvent } from "../workflow-events.service";

/**
 * Shared movement OBL (Obligation Certificate) issuer (Task 5.4).
 *
 * Upstream of {@link ../flow03/movement-epermit.service.ensureMovementEPermit}:
 * on VERIFIED resource payment it issues ONE durable Obligation Certificate per
 * movement case (keyed 1:1 to the calculation), snapshots the verified Revenue
 * signer, allocates a concurrency-safe document number, backlinks
 * `movement_cases.obligation_certificate_id`, and advances the LEGAL lane to
 * `obl_issued`. It does NOT mint the E-Permit — that stays behind Flow 04 /
 * Task 6.4 (the shared E-Permit issuer is triggered separately once transport
 * prerequisites converge), so the OBL is readiness, not permission to move.
 *
 * GATE = the authoritative fact `calculations.taxris_status='paid'` (defense in
 * depth over the payment-path trigger), NOT the legal-lane state: Task 5.3 (which
 * would drive the lane through data-entry/signing to `awaiting_resource_payment`)
 * is not built yet, so the issuer accepts any pre-OBL legal state and refuses
 * only terminal/revoked ones. Forward-compatible — once 5.3 maintains the lane,
 * `awaiting_resource_payment` is still accepted.
 *
 * CRITICAL INVARIANT: advances the LEGAL lane only (`obl_issued`) — never the
 * fiscal or physical lane. issued ≠ departed.
 */

const SIGNER_SCOPE = "revenue_obligation_certificate";
const AGG = "movement_case";
// Legal states from which the OBL must NOT be (re)issued.
const OBL_BLOCKED_LEGAL = new Set(["revoked", "suspended", "expired"]);

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export interface EnsureOblResult {
  issued: boolean;
  reason?: string;
  obligationCertificateId?: string;
  documentNumber?: string;
  legalStatus?: string;
}

export async function ensureMovementObl(
  movementCaseId: string,
): Promise<EnsureOblResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mc = (
      await client.query(
        `SELECT * FROM movement_cases WHERE id=$1 FOR UPDATE`,
        [movementCaseId],
      )
    ).rows[0];
    if (!mc) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "case_not_found" };
    }
    if (!mc.calculation_id) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "no_calculation" };
    }

    // Idempotent — an OBL already exists for this calculation.
    const existing = (
      await client.query(
        `SELECT id, document_number FROM obligation_certificates WHERE calculation_id=$1`,
        [mc.calculation_id],
      )
    ).rows[0];
    if (existing) {
      await client.query("COMMIT");
      return {
        issued: true,
        obligationCertificateId: existing.id,
        documentNumber: existing.document_number,
        legalStatus: mc.legal_status,
      };
    }

    // Never (re)issue for a terminal / revoked case, or one whose truck movement
    // was already cancelled: the OBL is readiness, and readiness for a dead case
    // is meaningless — it would only mint a spurious signed certificate and burn
    // an official document number. (The physical lane is independent of the legal
    // lane, so a case can be physical=cancelled while legal is still pre-OBL.)
    if (
      OBL_BLOCKED_LEGAL.has(String(mc.legal_status)) ||
      mc.physical_status === "cancelled"
    ) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "case_not_issuable" };
    }

    // Authoritative gate: the resource payment must be VERIFIED-paid. `CD000`
    // alone is not proof — `taxris_status` flips to 'paid' only on a verified
    // receipt. SELECT * so a missing optional column can never throw here.
    const calc = (
      await client.query(`SELECT * FROM calculations WHERE id=$1`, [mc.calculation_id])
    ).rows[0];
    if (!calc) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "calculation_not_found" };
    }
    if (calc.taxris_status !== "paid") {
      await client.query("ROLLBACK");
      return { issued: false, reason: "resource_payment_not_verified" };
    }
    const paidReference =
      (calc.taxris_payment_ref as string) || (calc.taxris_barcode as string) || null;

    // Resolve the Revenue OBL signer; never issue unsigned (job retries).
    const signer = await resolveActiveSigner(client, SIGNER_SCOPE, new Date());
    if (!signer) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "no_signer" };
    }

    const year = new Date().getFullYear();
    const counter = await allocateDocumentNumber(SIGNER_SCOPE, year, client);
    const documentNumber = `OBL-${year}-${String(counter).padStart(5, "0")}`;

    const payload = {
      movementCaseId,
      salesDeclarationId: mc.sales_declaration_id,
      calculationId: mc.calculation_id,
      paidReference,
      documentNumber,
    };
    const documentHash = sha256(JSON.stringify(payload));
    const signedHash = sha256(
      `${documentHash}:${signer.signerUserId}:${sha256(signer.signatureImage)}:${sha256(signer.stampImage)}`,
    );
    const verificationTokenHash = sha256(randomBytes(32).toString("hex"));

    const ins = await client.query(
      `INSERT INTO obligation_certificates
         (calculation_id, document_number, paid_reference, status, signer_user_id,
          signer_name, signer_role, signature_image, stamp_image, payload,
          document_hash, verification_token_hash, issued_at, created_by)
       VALUES ($1,$2,$3,'issued',$4,$5,$6,$7,$8,$9::jsonb,$10,$11, now(), 'system')
       ON CONFLICT (calculation_id) DO NOTHING
       RETURNING id`,
      [
        mc.calculation_id,
        documentNumber,
        paidReference,
        signer.signerUserId,
        signer.name,
        signer.role,
        signer.signatureImage,
        signer.stampImage,
        JSON.stringify({ ...payload, signedHash }),
        documentHash,
        verificationTokenHash,
      ],
    );
    if (!ins.rows[0]) {
      // Concurrent issue won the race. ROLLBACK (not COMMIT) so the document
      // number allocated above rolls back with the no-op INSERT — no gap in the
      // official OBL sequence. The winner's row is already committed and visible
      // under READ COMMITTED, so the re-read below always finds it.
      await client.query("ROLLBACK");
      const raced = (
        await client.query(
          `SELECT id, document_number FROM obligation_certificates WHERE calculation_id=$1`,
          [mc.calculation_id],
        )
      ).rows[0];
      return {
        issued: true,
        obligationCertificateId: raced.id,
        documentNumber: raced.document_number,
        legalStatus: mc.legal_status,
      };
    }
    const obligationCertificateId = ins.rows[0].id as string;

    // Advance the LEGAL lane only → obl_issued + backlink the OBL. NEVER touch
    // the fiscal / physical lanes (issued ≠ departed).
    await client.query(
      `UPDATE movement_cases
          SET legal_status='obl_issued', obligation_certificate_id=$2,
              version=version+1, updated_at=now()
        WHERE id=$1`,
      [movementCaseId, obligationCertificateId],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: movementCaseId,
        eventType: "movement_obl_issued",
        fromStatus: String(mc.legal_status),
        toStatus: "obl_issued",
        actorType: "system",
        metadata: { obligationCertificateId, documentNumber },
        idempotencyKey: `mc:${movementCaseId}:obl_issued`,
      },
      client,
    );
    await client.query("COMMIT");
    return {
      issued: true,
      obligationCertificateId,
      documentNumber,
      legalStatus: "obl_issued",
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Reasons that resolve once ops/config/payment catches up → worth retrying.
// Every other reason is permanent (the case can NEVER become issuable), so the
// job completes as a terminal no-op instead of burning 10 retries into a
// dead-letter row that ops cannot meaningfully re-drive.
const OBL_TRANSIENT_REASONS = new Set([
  "no_signer",
  "resource_payment_not_verified",
]);

/**
 * Register the durable outbox handler. A `mc:<caseId>:obl` job (event type
 * `movement_obl`), enqueued on verified resource payment, issues the OBL.
 *
 * ⚠️ Rollout prerequisite: while no Revenue signer is configured the job THROWS
 * to retry, but retries are finite (dead-letters after ~9 min). The Revenue
 * signing authority for scope `revenue_obligation_certificate` MUST be seeded
 * (POST /document-signing-authorities — now permitted via
 * `movement.signing_authority.configure`) BEFORE the movement flags are enabled;
 * otherwise paid resource payments dead-letter and need a manual
 * workflow-operations retry. Permanent reasons complete as a no-op.
 */
export function registerMovementOblHandler(): void {
  registerOutboxHandler("movement_obl", async (job) => {
    const payload = (job.payload ?? {}) as { movementCaseId?: string };
    const result = await ensureMovementObl(String(payload.movementCaseId ?? ""));
    if (result.issued) return;
    if (OBL_TRANSIENT_REASONS.has(String(result.reason))) {
      throw new Error(`movement OBL not issuable yet (${result.reason})`);
    }
    // Permanent (case_not_found / no_calculation / calculation_not_found /
    // case_not_issuable) → terminal no-op; retrying can never succeed.
  });
}
