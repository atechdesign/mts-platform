import { pool } from "../db";

/**
 * Sales Plan / Quality-Inspection readiness gate (ADR 0006 A.2/A.3, Task 1.5).
 *
 * A v2 annual quota (a `quota_plans` row created BY the annual certificate, so
 * carrying `annual_plan_application_id`) is Flow-02-ready only while its
 * certificate is `issued` AND its quota is `active`. Revoking a certificate
 * suspends the quota (status `suspended`), which closes the gate. Legacy quotas
 * (no `annual_plan_application_id`) are reported as legacy and are NOT
 * automatically Flow-02-ready — they need an explicit legacy exception.
 *
 * NOTE: wiring this gate into the legacy `quota_sales` create/update path is a
 * separate, careful change to the 1138-line quotas service. It is deferred: v2
 * quotas can only exist via certificate issuance and are suspended on revoke, so
 * the gate is already inherent; this module makes it explicit + reusable and
 * powers the readiness endpoint Flow 02 consumes.
 */

export interface AnnualQuotaGateResult {
  legacy: boolean;
  ready: boolean;
  reason?: string;
  certificateId: string | null;
  applicationId: string | null;
}

export async function checkAnnualQuotaGate(
  quotaPlanId: number,
): Promise<AnnualQuotaGateResult> {
  const res = await pool.query(
    `SELECT qp.id, qp.status AS quota_status, qp.annual_plan_application_id,
            c.id AS cert_id, c.status AS cert_status
       FROM quota_plans qp
       LEFT JOIN annual_plan_certificates c
              ON c.application_id = qp.annual_plan_application_id
      WHERE qp.id = $1`,
    [quotaPlanId],
  );
  const row = res.rows[0];
  if (!row) {
    return { legacy: false, ready: false, reason: "quota_not_found", certificateId: null, applicationId: null };
  }
  if (!row.annual_plan_application_id) {
    return {
      legacy: true,
      ready: false,
      reason: "legacy_quota_requires_exception",
      certificateId: null,
      applicationId: null,
    };
  }
  const certIssued = row.cert_status === "issued";
  const quotaActive = row.quota_status === "active";
  const ready = certIssued && quotaActive;
  let reason: string | undefined;
  if (!ready) {
    reason =
      row.cert_status === "revoked"
        ? "certificate_revoked"
        : !certIssued
          ? "certificate_not_issued"
          : "quota_suspended";
  }
  return {
    legacy: false,
    ready,
    reason,
    certificateId: row.cert_id ?? null,
    applicationId: row.annual_plan_application_id,
  };
}

export interface QualityInspectionReadiness {
  applicationId: string;
  ready: boolean;
  certificate: { id: string; number: string | null; status: string } | null;
  quotas: Array<{
    id: number;
    mineral: string | null;
    unit: string | null;
    planAmount: string | null;
    consumed: string;
    remaining: string | null;
    status: string | null;
  }>;
  allocations: Array<{
    id: string;
    mineral: string;
    unit: string;
    periodId: string;
    approvedQuantity: string | null;
    quotaPlanId: number | null;
  }>;
}

/** Scoped readiness projection for an application (own company or government). */
export async function getQualityInspectionReadiness(
  actor: { companyId?: number | null },
  applicationId: string,
): Promise<QualityInspectionReadiness | null> {
  const app = (
    await pool.query(
      `SELECT id, company_id, current_certificate_id
         FROM annual_plan_applications WHERE id=$1 AND deleted_at IS NULL`,
      [applicationId],
    )
  ).rows[0];
  if (!app) return null;
  if (actor.companyId != null && app.company_id !== actor.companyId) return null;

  const cert = app.current_certificate_id
    ? (
        await pool.query(
          `SELECT id, certificate_number, status FROM annual_plan_certificates WHERE id=$1`,
          [app.current_certificate_id],
        )
      ).rows[0]
    : null;
  const quotas = (
    await pool.query(
      `SELECT id, mineral_type, unit, plan_amount, COALESCE(quantity_consumed,'0') AS consumed,
              quantity_remaining, status
         FROM quota_plans WHERE annual_plan_application_id=$1`,
      [applicationId],
    )
  ).rows;
  const allocations = (
    await pool.query(
      `SELECT id, mineral_normalized, unit, period_id, approved_quantity, quota_plan_id
         FROM annual_plan_allocations WHERE application_id=$1 AND active=true`,
      [applicationId],
    )
  ).rows;

  const certificateReady = cert?.status === "issued";
  const quotasActive = quotas.length > 0 && quotas.every((q) => q.status === "active");

  return {
    applicationId,
    ready: certificateReady && quotasActive,
    certificate: cert
      ? { id: cert.id, number: cert.certificate_number, status: cert.status }
      : null,
    quotas: quotas.map((q) => ({
      id: q.id,
      mineral: q.mineral_type,
      unit: q.unit,
      planAmount: q.plan_amount,
      consumed: String(q.consumed),
      remaining: q.quantity_remaining,
      status: q.status,
    })),
    allocations: allocations.map((a) => ({
      id: a.id,
      mineral: a.mineral_normalized,
      unit: a.unit,
      periodId: a.period_id,
      approvedQuantity: a.approved_quantity,
      quotaPlanId: a.quota_plan_id,
    })),
  };
}
