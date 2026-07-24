import { createHash, randomBytes } from "node:crypto";
import { pool } from "../db";
import {
  buildPaginationMeta,
  type PaginationMeta,
  type PaginationParams,
} from "../lib/pagination";
import { registerOutboxHandler } from "../lib/workflow-outbox-worker";
import { allocateDocumentNumber } from "./document-sequences.service";
import { resolveActiveSigner } from "./annual-plan-signing-authority.service";
import { appendWorkflowEvent } from "./workflow-events.service";
import { computeContentHash } from "../lib/annual-plan-allocations";
import { renderOfficialHtmlArtifact } from "./workflow-document-artifact.service";

/**
 * Annual Plan certificate issuance (ADR 0006 E2/E3, Task 1.4 business core).
 *
 * Triggered by the `annual:<id>:certificate` outbox job after verified payment.
 * Idempotent; requires approved + paid status. Resolves the effective signer (or fails
 * and lets the outbox retry until a signer is configured — never issues
 * unsigned), allocates a concurrency-safe certificate number, snapshots the
 * signer/signature/stamp immutably with document + signature hashes and a
 * high-entropy verification token (only its hash is stored), and — the
 * load-bearing effect — ACTIVATES one quota_plan per application+mineral,
 * backlinking every period allocation to that shared quota row.
 *
 * The printable PDF artifact (pdf-lib + Lao font) is a deferred rendering step;
 * the machine-readable certificate (payload + hashes + snapshot) is the record
 * of truth, so storage_key/attachment stay null until rendered.
 */

const CERT_SCOPE = "annual_plan_certificate";
const AGG = "annual_plan_application";
const ANNUAL_PLAN_DOCUMENT_TITLE =
  "ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ";
const ANNUAL_PLAN_MINISTER_AUTHORITY =
  "ລັດຖະມົນຕີກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ";

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function isAnnualPlanMinisterSigner(role: unknown): boolean {
  const normalized = String(role ?? "").trim().toLowerCase();
  if (!normalized || normalized.includes("vice_minister") || normalized.includes("vice minister")) {
    return false;
  }
  if (normalized === "minister" || normalized.startsWith("minister ")) return true;
  return normalized.includes("ລັດຖະມົນຕີ") && !normalized.includes("ຮອງ");
}

function annualPlanSignerAuthorityLabel(role: unknown): string {
  return isAnnualPlanMinisterSigner(role)
    ? ANNUAL_PLAN_MINISTER_AUTHORITY
    : String(role ?? "");
}

export interface IssueResult {
  issued: boolean;
  reason?: string;
  certificateId?: string;
  certificateNumber?: string;
}

export async function issueAnnualPlanCertificate(
  applicationId: string,
): Promise<IssueResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const app = (
      await client.query(
        `SELECT * FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,
        [applicationId],
      )
    ).rows[0];
    if (!app) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "application_not_found" };
    }
    if (app.review_status !== "approved") {
      await client.query("ROLLBACK");
      return { issued: false, reason: "not_approved" };
    }
    const paidOk = app.current_payment_order_id
      ? (
          await client.query(`SELECT status FROM payment_orders WHERE id=$1`, [
            app.current_payment_order_id,
          ])
        ).rows[0]?.status === "paid"
      : false;
    if (!paidOk) {
      await client.query("ROLLBACK");
      return { issued: false, reason: "not_paid" };
    }
    // Idempotent — already issued.
    const existing = (
      await client.query(
        `SELECT id, status, certificate_number FROM annual_plan_certificates WHERE application_id=$1`,
        [applicationId],
      )
    ).rows[0];
    if (existing?.status === "issued") {
      await client.query("COMMIT");
      return {
        issued: true,
        certificateId: existing.id,
        certificateNumber: existing.certificate_number,
      };
    }

    const resolvedSigner = await resolveActiveSigner(client, CERT_SCOPE, new Date());
    const failSigner = async (
      reason: "no_signer" | "signer_not_minister",
      comment: string,
    ): Promise<IssueResult> => {
      await client.query(
        `INSERT INTO annual_plan_certificates (application_id, status, failed_at)
         VALUES ($1,'failed',now())
         ON CONFLICT (application_id) DO UPDATE SET status='failed', failed_at=now(), updated_at=now()`,
        [applicationId],
      );
      await appendWorkflowEvent(
        {
          aggregateType: AGG,
          aggregateId: applicationId,
          eventType: "certificate_signer_unavailable",
          actorType: "system",
          comment,
          idempotencyKey: `annual:${applicationId}:cert_${reason}`,
        },
        client,
      );
      await client.query("COMMIT");
      return { issued: false, reason };
    };
    if (!resolvedSigner) {
      return await failSigner("no_signer", "no active signer configured");
    }
    if (!isAnnualPlanMinisterSigner(resolvedSigner.role)) {
      return await failSigner(
        "signer_not_minister",
        `annual certificate signer must be ${ANNUAL_PLAN_MINISTER_AUTHORITY}`,
      );
    }
    const signer = resolvedSigner;

    // Company display fields for quota_plans NOT NULL columns.
    const co = (
      await client.query(`SELECT tin, name_lao FROM companies WHERE id=$1`, [app.company_id])
    ).rows[0] ?? {};
    const tin = String(co.tin ?? "");
    const companyName = String(co.name_lao ?? "");
    const year = Number(app.plan_year);

    const counter = await allocateDocumentNumber(CERT_SCOPE, year, client);
    const certificateNumber = `APC-${year}-${String(counter).padStart(5, "0")}`;

    const allocs = (
      await client.query(
        `SELECT id, mineral_normalized, mineral_label, unit, period_id,
                COALESCE(approved_quantity, requested_quantity) AS qty
           FROM annual_plan_allocations WHERE application_id=$1 AND active=true`,
        [applicationId],
      )
    ).rows;

    // Quota activation — one quota_plan per application + normalized mineral.
    type MineralGroup = { label: string; unit: string; total: number; ids: string[] };
    const byMineral = new Map<string, MineralGroup>();
    for (const a of allocs) {
      const key = a.mineral_normalized as string;
      const g: MineralGroup = byMineral.get(key) ?? { label: a.mineral_label ?? key, unit: a.unit, total: 0, ids: [] };
      g.total += Number(a.qty ?? 0);
      g.ids.push(a.id);
      byMineral.set(key, g);
    }
    const activatedQuotas: Array<{ mineral: string; quotaPlanId: number; total: number }> = [];
    for (const [mineral, g] of byMineral) {
      const qp = await client.query(
        `INSERT INTO quota_plans
           (company_id, year, tin, company_name, mineral_type, unit, plan_amount, quantity_remaining,
            concession_project_id, status, approval_status, annual_plan_application_id, updated_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,'active','approved',$9, now(), 'system')
         ON CONFLICT (annual_plan_application_id, mineral_type) WHERE annual_plan_application_id IS NOT NULL
         DO UPDATE SET plan_amount=EXCLUDED.plan_amount, quantity_remaining=EXCLUDED.plan_amount,
                       status='active', approval_status='approved', updated_at=now()
         RETURNING id`,
        [app.company_id, year, tin, companyName, mineral, g.unit, String(g.total), app.concession_project_id, applicationId],
      );
      const quotaPlanId = qp.rows[0].id as number;
      await client.query(
        `UPDATE annual_plan_allocations SET quota_plan_id=$2, updated_at=now() WHERE id = ANY($1::uuid[])`,
        [g.ids, quotaPlanId],
      );
      activatedQuotas.push({ mineral, quotaPlanId, total: g.total });
    }

    // Immutable payload + hashes + verification token.
    const payload = {
      certificateNumber,
      applicationId,
      companyId: app.company_id,
      concessionProjectId: app.concession_project_id,
      planYear: year,
      allocations: allocs.map((a) => ({
        mineral: a.mineral_normalized,
        label: a.mineral_label,
        unit: a.unit,
        periodId: a.period_id,
        quantity: String(a.qty),
      })),
      signer: {
        userId: signer.signerUserId,
        name: signer.name,
        role: signer.role,
        authorityLabel: ANNUAL_PLAN_MINISTER_AUTHORITY,
      },
    };
    const documentHash = computeContentHash(payload);
    const signatureHash = sha256(`${signer.signatureImage}|${signer.stampImage}|${documentHash}`);
    const verificationToken = randomBytes(24).toString("hex");
    const verificationTokenHash = sha256(verificationToken);

    const certRes = await client.query(
      `INSERT INTO annual_plan_certificates
         (application_id, certificate_number, payload, signer_user_id, signer_name, signer_role,
          signature_image, stamp_image, document_hash, signature_hash, verification_token_hash,
          status, issued_at, created_by)
       VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11,'issued',now(),'system')
       ON CONFLICT (application_id) DO UPDATE SET
         certificate_number=EXCLUDED.certificate_number, payload=EXCLUDED.payload,
         signer_user_id=EXCLUDED.signer_user_id, signer_name=EXCLUDED.signer_name,
         signer_role=EXCLUDED.signer_role, signature_image=EXCLUDED.signature_image,
         stamp_image=EXCLUDED.stamp_image, document_hash=EXCLUDED.document_hash,
         signature_hash=EXCLUDED.signature_hash, verification_token_hash=EXCLUDED.verification_token_hash,
         status='issued', issued_at=now(), failed_at=null, updated_at=now()
       RETURNING id`,
      [
        applicationId,
        certificateNumber,
        JSON.stringify(payload),
        signer.signerUserId,
        signer.name,
        signer.role,
        signer.signatureImage,
        signer.stampImage,
        documentHash,
        signatureHash,
        verificationTokenHash,
      ],
    );
    const certificateId = certRes.rows[0].id as string;
    await client.query(
      `UPDATE annual_plan_applications SET current_certificate_id=$2, updated_at=now() WHERE id=$1`,
      [applicationId, certificateId],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: applicationId,
        eventType: "certificate_issued",
        toStatus: "certificate_issued",
        // Ministry auto-sign: the transition is driven by the system pipeline,
        // but the SIGNATURE is attributed to the resolved ministry signer so the
        // audit trail records who signed (actor id + role + timestamp).
        actorType: "system",
        actorUserId: signer.signerUserId,
        actorRole: signer.role,
        metadata: { certificateNumber, activatedQuotas, signerName: signer.name },
        idempotencyKey: `annual:${applicationId}:cert_issued`,
      },
      client,
    );
    await client.query("COMMIT");
    return { issued: true, certificateId, certificateNumber };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export interface CertificateView {
  id: string;
  applicationId: string;
  certificateNumber: string | null;
  status: string;
  issuedAt: string | null;
  documentHash: string | null;
  signerName: string | null;
  signerRole: string | null;
  payload: unknown;
}

export interface CertificateRegisterRow {
  id: string;
  applicationId: string;
  certificateNumber: string | null;
  status: string;
  issuedAt: string | null;
  revokedAt: string | null;
  documentHash: string | null;
  signerName: string | null;
  signerRole: string | null;
  application: {
    companyId: number;
    concessionProjectId: number;
    planYear: number;
    reviewStatus: string;
    submittedAt: string | null;
    reviewedAt: string | null;
  };
  company: {
    tin: string | null;
    nameLao: string | null;
    nameEnglish: string | null;
  };
  concession: {
    companyName: string | null;
    mineralType: string | null;
    province: string | null;
    district: string | null;
    village: string | null;
  };
  payment: {
    orderId: string | null;
    status: string | null;
  };
  allocations: Array<{
    mineral: string;
    label: string | null;
    unit: string | null;
    requestedQuantity: string | null;
    approvedQuantity: string | null;
    periodId: string | null;
  }>;
}

export interface CertificateRegisterFilters {
  status?: string;
  year?: number;
}

export interface CertificateRegisterResult {
  data: CertificateRegisterRow[];
  pagination: PaginationMeta;
}

const REGISTER_SORT_SQL: Record<string, string> = {
  issuedAt: "c.issued_at",
  createdAt: "c.created_at",
  certificateNumber: "c.certificate_number",
  companyName: "COALESCE(co.name_lao, cp.company_name)",
  planYear: "a.plan_year",
  status: "c.status",
};

function toRegisterRow(row: Record<string, any>): CertificateRegisterRow {
  const allocations = Array.isArray(row.allocations) ? row.allocations : [];
  return {
    id: row.id,
    applicationId: row.application_id,
    certificateNumber: row.certificate_number,
    status: row.status,
    issuedAt: row.issued_at,
    revokedAt: row.revoked_at,
    documentHash: row.document_hash,
    signerName: row.signer_name,
    signerRole: row.signer_role,
    application: {
      companyId: Number(row.company_id),
      concessionProjectId: Number(row.concession_project_id),
      planYear: Number(row.plan_year),
      reviewStatus: row.review_status,
      submittedAt: row.submitted_at,
      reviewedAt: row.reviewed_at,
    },
    company: {
      tin: row.tin,
      nameLao: row.name_lao,
      nameEnglish: row.name_english,
    },
    concession: {
      companyName: row.concession_company_name,
      mineralType: row.concession_mineral_type,
      province: row.concession_province,
      district: row.concession_district,
      village: row.concession_village,
    },
    payment: {
      orderId: row.payment_order_id,
      status: row.payment_status,
    },
    allocations: allocations.map((item: Record<string, any>) => ({
      mineral: String(item.mineral ?? ""),
      label: item.label ?? null,
      unit: item.unit ?? null,
      requestedQuantity: item.requestedQuantity ?? null,
      approvedQuantity: item.approvedQuantity ?? null,
      periodId: item.periodId ?? null,
    })),
  };
}

/**
 * Minister-facing read-only annual plan certificate register.
 *
 * This intentionally exposes only register metadata and allocation summaries:
 * no immutable signature/stamp images, no verification token hash, no raw
 * payload. The route layer gates this with annual_plan.minister_register.read.
 */
export async function listCertificateRegister(
  params: PaginationParams,
  filters: CertificateRegisterFilters = {},
): Promise<CertificateRegisterResult> {
  const where: string[] = ["a.deleted_at IS NULL"];
  const values: unknown[] = [];

  if (params.search) {
    values.push(`%${params.search}%`);
    const p = `$${values.length}`;
    where.push(
      `(c.certificate_number ILIKE ${p}
        OR c.document_hash ILIKE ${p}
        OR co.tin ILIKE ${p}
        OR co.name_lao ILIKE ${p}
        OR co.name_english ILIKE ${p}
        OR cp.company_name ILIKE ${p}
        OR cp.mineral_type ILIKE ${p})`,
    );
  }

  if (filters.status) {
    values.push(filters.status);
    where.push(`c.status = $${values.length}`);
  }

  if (filters.year != null) {
    values.push(filters.year);
    where.push(`a.plan_year = $${values.length}`);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const sortSql = REGISTER_SORT_SQL[params.sort ?? "issuedAt"] ?? REGISTER_SORT_SQL.issuedAt;
  const orderSql = params.order === "asc" ? "ASC" : "DESC";
  const listValues = [...values, params.pageSize, params.offset];
  const limitIdx = values.length + 1;
  const offsetIdx = values.length + 2;

  const commonSql = `
    FROM annual_plan_certificates c
    JOIN annual_plan_applications a ON a.id = c.application_id
    LEFT JOIN companies co ON co.id = a.company_id
    LEFT JOIN concession_projects cp ON cp.id = a.concession_project_id
    LEFT JOIN payment_orders po ON po.id = a.current_payment_order_id
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(
        jsonb_build_object(
          'mineral', al.mineral_normalized,
          'label', al.mineral_label,
          'unit', al.unit,
          'requestedQuantity', al.requested_quantity,
          'approvedQuantity', al.approved_quantity,
          'periodId', al.period_id
        )
        ORDER BY al.mineral_normalized, al.period_id
      ) AS allocations
      FROM annual_plan_allocations al
      WHERE al.application_id = a.id AND al.active = true
    ) alloc ON true
    ${whereSql}
  `;

  const [listRes, countRes] = await Promise.all([
    pool.query(
      `SELECT
         c.id,
         c.application_id,
         c.certificate_number,
         c.status,
         c.issued_at,
         c.revoked_at,
         c.document_hash,
         c.signer_name,
         c.signer_role,
         a.company_id,
         a.concession_project_id,
         a.plan_year,
         a.review_status,
         a.submitted_at,
         a.reviewed_at,
         a.current_payment_order_id AS payment_order_id,
         co.tin,
         co.name_lao,
         co.name_english,
         cp.company_name AS concession_company_name,
         cp.mineral_type AS concession_mineral_type,
         cp.province AS concession_province,
         cp.district AS concession_district,
         cp.village AS concession_village,
         po.status AS payment_status,
         COALESCE(alloc.allocations, '[]'::jsonb) AS allocations
       ${commonSql}
       ORDER BY ${sortSql} ${orderSql} NULLS LAST, c.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      listValues,
    ),
    pool.query(`SELECT count(*)::int AS count ${commonSql}`, values),
  ]);

  const total = Number(countRes.rows[0]?.count ?? 0);
  return {
    data: listRes.rows.map(toRegisterRow),
    pagination: buildPaginationMeta(total, params),
  };
}

/** Scoped certificate detail (own company or government). */
export async function getCertificate(
  actor: { companyId?: number | null },
  certificateId: string,
): Promise<CertificateView | null> {
  const res = await pool.query(
    `SELECT c.*, a.company_id FROM annual_plan_certificates c
       JOIN annual_plan_applications a ON a.id = c.application_id
      WHERE c.id=$1`,
    [certificateId],
  );
  const row = res.rows[0];
  if (!row) return null;
  if (actor.companyId != null && row.company_id !== actor.companyId) return null;
  return toCertificateView(row);
}

export interface PublicVerifyResult {
  certificateNumber: string | null;
  status: string;
  issuerName: string | null;
  issuerRole: string | null;
  issuedAt: string | null;
  documentHash: string | null;
}

/** Public verification by high-entropy token — never returns signature/stamp. */
export async function verifyCertificateByToken(
  token: string,
): Promise<PublicVerifyResult | null> {
  const tokenHash = sha256(token);
  const res = await pool.query(
    `SELECT certificate_number, status, signer_name, signer_role, issued_at, document_hash
       FROM annual_plan_certificates WHERE verification_token_hash=$1`,
    [tokenHash],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    certificateNumber: row.certificate_number,
    status: row.status,
    issuerName: row.signer_name,
    issuerRole: row.signer_role,
    issuedAt: row.issued_at,
    documentHash: row.document_hash,
  };
}

function certificatePayload(cert: CertificateView): Record<string, any> {
  return cert.payload && typeof cert.payload === "object" && !Array.isArray(cert.payload)
    ? (cert.payload as Record<string, any>)
    : {};
}

function certificateAllocations(payload: Record<string, any>): string {
  const allocations = Array.isArray(payload.allocations) ? payload.allocations : [];
  if (!allocations.length) return "-";
  return allocations
    .map((item: Record<string, any>) => {
      const label = item.label ?? item.mineral ?? "-";
      const qty = item.quantity ?? "-";
      const unit = item.unit ?? "";
      const period = item.periodId ? ` (${item.periodId})` : "";
      return `${label}: ${qty} ${unit}${period}`.trim();
    })
    .join("; ");
}

export interface CertificateArtifact {
  filename: string;
  html: string;
}

export async function renderAnnualPlanCertificateArtifact(
  actor: { companyId?: number | null },
  certificateId: string,
): Promise<CertificateArtifact | null> {
  const cert = await getCertificate(actor, certificateId);
  if (!cert) return null;
  const payload = certificatePayload(cert);
  const documentNumber = cert.certificateNumber ?? `annual-certificate-${cert.id}`;
  const filename = `${String(documentNumber).replace(/[^A-Za-z0-9_.-]+/g, "_")}.html`;
  return {
    filename,
    html: renderOfficialHtmlArtifact({
      title: ANNUAL_PLAN_DOCUMENT_TITLE,
      subtitle: "Annual plan quota approval certificate",
      documentNumber,
      status: cert.status,
      issuedAt: cert.issuedAt,
      signerName: cert.signerName,
      signerRole: annualPlanSignerAuthorityLabel(cert.signerRole),
      primaryHash: cert.documentHash,
      sections: [
        {
          title: "Certificate identity",
          fields: [
            { label: "Certificate ID", value: cert.id, mono: true },
            { label: "Application ID", value: cert.applicationId, mono: true },
            { label: "Plan year", value: payload.planYear },
            { label: "Company ID", value: payload.companyId },
            { label: "Concession project ID", value: payload.concessionProjectId },
            { label: "Document hash", value: cert.documentHash, mono: true },
          ],
        },
        {
          title: "Approved allocations",
          fields: [
            { label: "Minerals / quantity", value: certificateAllocations(payload) },
          ],
        },
        {
          title: "Signing metadata",
          fields: [
            { label: "Signer name", value: cert.signerName },
            { label: "Signer authority", value: annualPlanSignerAuthorityLabel(cert.signerRole) },
            { label: "Signer role", value: cert.signerRole },
            { label: "Issued at", value: cert.issuedAt },
            { label: "Status", value: cert.status },
          ],
        },
      ],
    }),
  };
}

export class CertificateRevokeError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/**
 * Revoke an unused certificate: allowed only before any downstream Sales Plan
 * uses its quota; suspends the linked quotas and blocks readiness. Otherwise a
 * separate compensating regulatory case is required (409).
 */
export async function revokeCertificate(
  certificateId: string,
  reason: string,
  actorLabel: string,
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cert = (
      await client.query(
        `SELECT c.*, a.id AS app_id FROM annual_plan_certificates c
           JOIN annual_plan_applications a ON a.id = c.application_id
          WHERE c.id=$1 FOR UPDATE`,
        [certificateId],
      )
    ).rows[0];
    if (!cert) {
      await client.query("ROLLBACK");
      throw new CertificateRevokeError("NOT_FOUND", 404, "Certificate not found");
    }
    if (cert.status !== "issued") {
      await client.query("ROLLBACK");
      throw new CertificateRevokeError("CONFLICT", 409, `Certificate is ${cert.status}`);
    }
    // Block if any linked quota has been consumed by a downstream sales plan.
    const consumed = (
      await client.query(
        `SELECT 1 FROM quota_plans
          WHERE annual_plan_application_id=$1
            AND COALESCE(quantity_consumed, '0')::numeric > 0
          LIMIT 1`,
        [cert.app_id],
      )
    ).rows.length;
    if (consumed > 0) {
      await client.query("ROLLBACK");
      throw new CertificateRevokeError(
        "BUSINESS_RULE_VIOLATION",
        409,
        "Certificate quota is already in use; a compensating regulatory case is required",
      );
    }
    await client.query(
      `UPDATE annual_plan_certificates SET status='revoked', revoked_at=now(), revoke_reason=$2, updated_by=$3, updated_at=now() WHERE id=$1`,
      [certificateId, reason, actorLabel],
    );
    // Suspend the linked quotas so readiness fails closed.
    await client.query(
      `UPDATE quota_plans SET status='suspended', updated_at=now() WHERE annual_plan_application_id=$1`,
      [cert.app_id],
    );
    await appendWorkflowEvent(
      {
        aggregateType: AGG,
        aggregateId: cert.app_id,
        eventType: "certificate_revoked",
        toStatus: "certificate_revoked",
        actorType: "user",
        comment: reason,
      },
      client,
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Register the certificate outbox handler. On failure to issue (e.g. no signer
 * yet) it throws so the outbox retries with backoff until issuance succeeds —
 * an unsigned certificate is never produced.
 */
export function registerAnnualPlanCertificateHandler(): void {
  registerOutboxHandler("annual_plan_certificate", async (job) => {
    const applicationId = (job.payload as { applicationId?: string })?.applicationId;
    if (!applicationId) return;
    const result = await issueAnnualPlanCertificate(String(applicationId));
    if (!result.issued) {
      throw new Error(`annual plan certificate not issued: ${result.reason}`);
    }
  });
}

function toCertificateView(row: Record<string, any>): CertificateView {
  return {
    id: row.id,
    applicationId: row.application_id,
    certificateNumber: row.certificate_number,
    status: row.status,
    issuedAt: row.issued_at,
    documentHash: row.document_hash,
    signerName: row.signer_name,
    signerRole: row.signer_role,
    payload: row.payload,
  };
}
