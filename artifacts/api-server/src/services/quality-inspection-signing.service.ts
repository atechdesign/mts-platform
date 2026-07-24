import { createHash } from "node:crypto";
import { pool } from "../db";
import { registerOutboxHandler } from "../lib/workflow-outbox-worker";
import { resolveActiveSigner } from "./annual-plan-signing-authority.service";
import { appendWorkflowEvent } from "./workflow-events.service";
import { enqueueOutbox } from "./workflow-outbox.service";
import { renderOfficialHtmlArtifact } from "./workflow-document-artifact.service";

/**
 * Quality technical auto-sign (Task 3.5, signing slice).
 *
 * Consumes the `quality:<requestId>:technical_sign` job enqueued on a VERIFIED
 * quality-fee payment. Resolves the one effective signing authority for scope
 * `quality_inspection_result` at the paid timestamp (shared authority service);
 * if none is configured the result stays `failed` and the outbox RETRIES — an
 * unsigned result is never produced. On success it snapshots the signer/
 * signature/stamp immutably with unsigned+signed document hashes and a
 * deterministic private artifact key (the printable PDF is a deferred rendering
 * step, exactly like the annual certificate — the machine-readable record is the
 * source of truth), sets `signature_status=signed`, and:
 *   - passed  → enqueues the Sales-Declaration job (Task 3.4 issues the SD)
 *   - failed  → terminal non-conformity; NO Sales Declaration
 * Idempotent: an already-signed result is a no-op.
 */

const AGG = "quality_inspection_request";
const SCOPE = "quality_inspection_result";

export interface SignResult {
  signed: boolean;
  reason?: string;
  outcome?: string;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function signQualityInspectionResult(requestId: string): Promise<SignResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const req = (
      await client.query(
        `SELECT id, company_id, result_outcome, quality_payment_order_id
           FROM quality_inspection_requests WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
        [requestId],
      )
    ).rows[0];
    if (!req) {
      await client.query("ROLLBACK");
      return { signed: false, reason: "request_not_found" };
    }

    const insp = (
      await client.query(
        `SELECT id, overall_outcome, completed_at, signature_status, measurement_groups
           FROM quality_inspections WHERE request_id=$1 AND voided=false FOR UPDATE`,
        [requestId],
      )
    ).rows[0];
    if (!insp || !insp.completed_at) {
      await client.query("ROLLBACK");
      return { signed: false, reason: "not_completed" };
    }
    // Idempotent — already signed.
    if (insp.signature_status === "signed") {
      await client.query("COMMIT");
      return { signed: true, outcome: insp.overall_outcome };
    }

    // Verified paid is a precondition (the job is enqueued on paid, but defend it).
    let paidAt: Date = new Date();
    if (req.quality_payment_order_id) {
      const pay = (
        await client.query(`SELECT status, paid_at FROM payment_orders WHERE id=$1`, [
          req.quality_payment_order_id,
        ])
      ).rows[0];
      if (pay?.status !== "paid") {
        await client.query("ROLLBACK");
        return { signed: false, reason: "not_paid" };
      }
      if (pay.paid_at) paidAt = new Date(pay.paid_at);
    } else {
      await client.query("ROLLBACK");
      return { signed: false, reason: "not_paid" };
    }

    const signer = await resolveActiveSigner(client, SCOPE, paidAt);
    if (!signer) {
      await client.query(
        `UPDATE quality_inspections SET signature_status='failed', updated_at=now() WHERE id=$1`,
        [insp.id],
      );
      await appendWorkflowEvent(
        {
          aggregateType: AGG,
          aggregateId: requestId,
          eventType: "quality_result_signer_unavailable",
          actorType: "system",
          comment: "no active signer for quality_inspection_result",
          idempotencyKey: `quality:${requestId}:no_signer`,
        },
        client,
      );
      await client.query("COMMIT");
      return { signed: false, reason: "no_signer" };
    }

    const outcome = String(insp.overall_outcome);
    const snapshot = {
      requestId,
      inspectionId: insp.id,
      outcome,
      completedAt: insp.completed_at,
      // The three assay measurement groups are part of the signed record.
      measurementGroups: insp.measurement_groups ?? null,
    };
    const unsignedHash = sha256(canonical(snapshot));
    const signedHash = sha256(
      `${unsignedHash}:${signer.signerUserId}:${sha256(signer.signatureImage)}:${sha256(signer.stampImage)}`,
    );
    const artifactKey = `quality-result/${insp.id}.json`;

    await client.query(
      `UPDATE quality_inspections SET
         signature_status='signed', signer_user_id=$2, signer_name=$3, signer_role=$4,
         signature_image=$5, stamp_image=$6, unsigned_hash=$7, signed_hash=$8,
         signed_artifact_key=$9, signed_at=now(), updated_at=now()
       WHERE id=$1`,
      [
        insp.id,
        signer.signerUserId,
        signer.name,
        signer.role,
        signer.signatureImage,
        signer.stampImage,
        unsignedHash,
        signedHash,
        artifactKey,
      ],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: requestId,
        eventType: "quality_result_signed",
        actorType: "system",
        metadata: { inspectionId: insp.id, outcome, signedHash },
        idempotencyKey: `quality:${requestId}:signed`,
      },
      client,
    );

    // Only a passed + paid + signed result triggers the Sales Declaration.
    if (outcome === "passed") {
      await enqueueOutbox(
        {
          eventKey: `qi:${requestId}:sales_declaration`,
          eventType: "quality_sales_declaration",
          aggregateType: AGG,
          aggregateId: requestId,
          payload: { requestId, inspectionId: insp.id },
        },
        client,
      );
    }
    await client.query("COMMIT");
    return { signed: true, outcome };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export class SignedResultError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface SignedResultView {
  requestId: string;
  inspectionId: string;
  outcome: string;
  signatureStatus: string;
  signerName: string | null;
  signerRole: string | null;
  // Content hash only — never the raw signature/stamp images (verify-pattern).
  signedHash: string | null;
  signedAt: string | null;
  hasSignedArtifact: boolean;
}

/**
 * Scoped signed-result metadata for a request's completed inspection. Own-company
 * only (foreign → 404). Returns the content hash + signer identity, never the raw
 * signature/stamp images or the private artifact key. The printable document
 * stream is a deferred rendering step (PDF), so only metadata is returned for now.
 */
export async function getSignedResult(
  actor: { companyId?: number | null },
  requestId: string,
): Promise<SignedResultView> {
  const res = await pool.query(
    `SELECT r.company_id, i.id AS inspection_id, i.overall_outcome, i.signature_status,
            i.signer_name, i.signer_role, i.signed_hash, i.signed_at, i.signed_artifact_key
       FROM quality_inspections i
       JOIN quality_inspection_requests r ON r.id = i.request_id
      WHERE i.request_id = $1 AND i.voided = false
      ORDER BY i.created_at DESC LIMIT 1`,
    [requestId],
  );
  const row = res.rows[0];
  // Unknown OR foreign → 404 (never reveal another company's result).
  if (!row || (actor.companyId != null && row.company_id !== actor.companyId)) {
    throw new SignedResultError(404, "NOT_FOUND", "Signed result not found");
  }
  return {
    requestId,
    inspectionId: String(row.inspection_id),
    outcome: String(row.overall_outcome),
    signatureStatus: String(row.signature_status ?? "unsigned"),
    signerName: row.signer_name ?? null,
    signerRole: row.signer_role ?? null,
    signedHash: row.signed_hash ?? null,
    signedAt: row.signed_at ?? null,
    hasSignedArtifact: !!row.signed_artifact_key,
  };
}

export interface QualitySignedResultArtifact {
  filename: string;
  html: string;
}

export async function renderQualitySignedResultArtifact(
  actor: { companyId?: number | null },
  requestId: string,
): Promise<QualitySignedResultArtifact> {
  const signed = await getSignedResult(actor, requestId);
  if (signed.signatureStatus !== "signed" || !signed.signedHash) {
    throw new SignedResultError(409, "SIGNED_RESULT_NOT_READY", "Signed result is not ready");
  }
  const documentNumber = signed.inspectionId || requestId;
  const filename = `quality-signed-result-${documentNumber}`.replace(/[^A-Za-z0-9_.-]+/g, "_") + ".html";
  return {
    filename,
    html: renderOfficialHtmlArtifact({
      title: "ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບ",
      subtitle: "Quality inspection signed result",
      documentNumber,
      status: signed.signatureStatus,
      issuedAt: signed.signedAt,
      signerName: signed.signerName,
      signerRole: signed.signerRole,
      primaryHash: signed.signedHash,
      sections: [
        {
          title: "Request and inspection",
          fields: [
            { label: "Request ID", value: signed.requestId, mono: true },
            { label: "Inspection ID", value: signed.inspectionId, mono: true },
            { label: "Outcome", value: signed.outcome },
            { label: "Document artifact recorded", value: signed.hasSignedArtifact ? "yes" : "no" },
          ],
        },
        {
          title: "Technical signing metadata",
          fields: [
            { label: "Signature status", value: signed.signatureStatus },
            { label: "Signer name", value: signed.signerName },
            { label: "Signer role", value: signed.signerRole },
            { label: "Signed at", value: signed.signedAt },
            { label: "Signed hash", value: signed.signedHash, mono: true },
          ],
        },
      ],
    }),
  };
}

/** Register the outbox handler for the technical-sign job (wired in index.ts). */
export function registerQualityTechnicalSignHandler(): void {
  registerOutboxHandler("quality_technical_sign", async (job) => {
    const payload = (job.payload ?? {}) as { requestId?: string };
    const requestId = String(payload.requestId ?? "");
    const result = await signQualityInspectionResult(requestId);
    // Retry (throw) while not yet signable — signer not configured, not paid, etc.
    if (!result.signed) {
      throw new Error(`quality result not signable yet (${result.reason})`);
    }
  });
}
