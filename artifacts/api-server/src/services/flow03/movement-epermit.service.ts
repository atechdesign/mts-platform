import { createHash, randomBytes } from "node:crypto";
import { pool } from "../../db";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";
import { allocateDocumentNumber } from "../document-sequences.service";
import { resolveActiveSigner } from "../annual-plan-signing-authority.service";
import { appendWorkflowEvent } from "../workflow-events.service";
import { isValidLegalTransition } from "../../lib/movement-status";

/**
 * Shared movement E-Permit issuer (Task 5.4 / 6.4 convergence point).
 *
 * ONE reusable, idempotent issuer keyed by movement case. Both Flow 03
 * (quality-origin) and Flow 04 (scenario transport) converge here after their
 * prerequisites are met, so a movement case can only ever hold one E-Permit.
 *
 * Preconditions: the legal lane must be at `obl_issued` (OBL issued) — verified
 * resource payment issues the OBL/readiness, this issues the permit. It resolves
 * its OWN effective signing authority for scope `movement_epermit` and NEVER
 * issues an unsigned permit (no signer → not issued, the caller retries). On
 * success it snapshots the signer + a document hash + a verification-token hash,
 * allocates a concurrency-safe document number, and advances the legal lane to
 * `epermit_issued`.
 *
 * CRITICAL INVARIANT: issuance sets legal `epermit_issued` + `issued_at` only —
 * it MUST NOT touch the physical lane (issued ≠ departed; a truck departs only
 * when a dispatcher actually dispatches).
 */

const SIGNER_SCOPE = "movement_epermit";
const AGG = "movement_case";

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export interface EnsureEpermitResult {
  issued: boolean;
  reason?: string;
  epermitId?: string;
  documentNumber?: string;
  legalStatus?: string;
}

export async function ensureMovementEPermit(
  movementCaseId: string,
): Promise<EnsureEpermitResult> {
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

    // Idempotent — a permit already exists for this case.
    const existing = (
      await client.query(
        `SELECT id, document_number FROM movement_epermits WHERE movement_case_id=$1`,
        [movementCaseId],
      )
    ).rows[0];
    if (existing) {
      await client.query("COMMIT");
      return {
        issued: true,
        epermitId: existing.id,
        documentNumber: existing.document_number,
        legalStatus: mc.legal_status,
      };
    }

    // Prerequisite: OBL issued (legal lane can advance obl_issued → epermit_issued).
    if (!isValidLegalTransition(String(mc.legal_status), "epermit_issued")) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "prerequisite_not_ready" };
    }
    // Source-aware prerequisite (Task 6.4). Quality-origin cases gate on an issued
    // OBL (unchanged — every existing case defaults to this source). A DIRECT
    // transport case has no OBL/calc, so it gates instead on its transport
    // authorization tax being verified paid.
    if (mc.source_type === "direct_transport") {
      const taxPaid =
        (
          await client.query(
            `SELECT 1 FROM payment_orders
              WHERE entity_type='transport_movement_request' AND entity_id=$1
                AND purpose='transport_authorization_tax' AND status='paid'
              LIMIT 1`,
            [mc.transport_movement_request_id],
          )
        ).rowCount ?? 0;
      if (!taxPaid) {
        await client.query("ROLLBACK");
        return { issued: false, reason: "transport_tax_not_verified" };
      }
    } else if (!mc.obligation_certificate_id) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "obl_not_issued" };
    }

    // Resolve the E-Permit signer; never issue unsigned.
    const signer = await resolveActiveSigner(client, SIGNER_SCOPE, new Date());
    if (!signer) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "no_signer" };
    }

    const year = new Date().getFullYear();
    const counter = await allocateDocumentNumber(SIGNER_SCOPE, year, client);
    const documentNumber = `EP-${year}-${String(counter).padStart(5, "0")}`;

    const payload = {
      movementCaseId,
      salesDeclarationId: mc.sales_declaration_id,
      calculationId: mc.calculation_id,
      obligationCertificateId: mc.obligation_certificate_id,
      documentNumber,
    };
    const documentHash = sha256(JSON.stringify(payload));
    const signedHash = sha256(
      `${documentHash}:${signer.signerUserId}:${sha256(signer.signatureImage)}:${sha256(signer.stampImage)}`,
    );
    const verificationTokenHash = sha256(randomBytes(32).toString("hex"));

    const ins = await client.query(
      `INSERT INTO movement_epermits
         (movement_case_id, document_number, status, signer_user_id, signer_name,
          signer_role, signature_image, stamp_image, payload, document_hash,
          verification_token_hash, issued_at, created_by)
       VALUES ($1,$2,'issued',$3,$4,$5,$6,$7,$8::jsonb,$9,$10, now(), 'system')
       ON CONFLICT (movement_case_id) DO NOTHING
       RETURNING id`,
      [
        movementCaseId,
        documentNumber,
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
      // Concurrent issue won the race — return the existing one.
      await client.query("COMMIT");
      const raced = (
        await client.query(
          `SELECT id, document_number FROM movement_epermits WHERE movement_case_id=$1`,
          [movementCaseId],
        )
      ).rows[0];
      return { issued: true, epermitId: raced.id, documentNumber: raced.document_number, legalStatus: "epermit_issued" };
    }
    const epermitId = ins.rows[0].id as string;

    // Advance the LEGAL lane only — never the physical lane (issued ≠ departed).
    await client.query(
      `UPDATE movement_cases
          SET legal_status='epermit_issued', permit_id=$2, version=version+1, updated_at=now()
        WHERE id=$1`,
      [movementCaseId, documentNumber],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: movementCaseId,
        eventType: "movement_epermit_issued",
        fromStatus: String(mc.legal_status),
        toStatus: "epermit_issued",
        actorType: "system",
        metadata: { epermitId, documentNumber },
        idempotencyKey: `mc:${movementCaseId}:epermit_issued`,
      },
      client,
    );
    await client.query("COMMIT");
    return { issued: true, epermitId, documentNumber, legalStatus: "epermit_issued" };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Register the durable outbox handler. A `mc:<caseId>:epermit` job (event type
 * `movement_epermit`) issues the permit; while no signer is configured the job
 * retries (throws) rather than producing an unsigned permit.
 */
export function registerMovementEPermitHandler(): void {
  registerOutboxHandler("movement_epermit", async (job) => {
    const payload = (job.payload ?? {}) as { movementCaseId?: string };
    const result = await ensureMovementEPermit(String(payload.movementCaseId ?? ""));
    if (!result.issued) {
      throw new Error(`movement e-permit not issuable yet (${result.reason})`);
    }
  });
}
