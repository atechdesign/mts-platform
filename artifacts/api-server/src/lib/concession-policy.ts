import { pool } from "../db";
import {
  mineralAllowedByConcession,
  normalizeMineralName,
  WorkflowPolicyError,
} from "./workflow-policy";

export type ApprovedConcessionPolicyInput = {
  concessionProjectId?: unknown;
  companyId?: unknown;
  tin?: unknown;
  mineralType?: unknown;
  required?: boolean;
};

export type ApprovedConcessionPolicyResult = {
  id: number;
  companyId: number | null;
  tin: string | null;
  mineralType: string | null;
  mineralsAllowed: unknown[];
};

export async function assertApprovedConcessionForCompany(
  input: ApprovedConcessionPolicyInput,
): Promise<ApprovedConcessionPolicyResult | null> {
  const projectId = Number(input.concessionProjectId);
  if (!Number.isFinite(projectId) || projectId <= 0) {
    if (!input.required) return null;
    throw new WorkflowPolicyError(
      "concessionProjectId is required",
      "CONCESSION_REQUIRED",
    );
  }

  const { rows } = await pool.query(
    `SELECT id, company_id, tin, mineral_type, approval_status, minerals_allowed
       FROM concession_projects
      WHERE id = $1
      LIMIT 1`,
    [projectId],
  );
  const project = rows[0];
  if (!project) {
    throw new WorkflowPolicyError(
      `Concession project ${projectId} not found`,
      "CONCESSION_INVALID",
    );
  }
  if (String(project.approval_status ?? "approved") !== "approved") {
    throw new WorkflowPolicyError(
      "Concession project is not approved",
      "CONCESSION_NOT_APPROVED",
    );
  }

  const companyId = Number(input.companyId);
  if (
    Number.isFinite(companyId) &&
    project.company_id != null &&
    Number(project.company_id) !== companyId
  ) {
    throw new WorkflowPolicyError(
      "Concession project does not belong to company",
      "CONCESSION_COMPANY_MISMATCH",
    );
  }

  const tin = String(input.tin ?? "").trim();
  if (tin && project.tin && String(project.tin).trim() !== tin) {
    throw new WorkflowPolicyError(
      "Concession project TIN does not match company",
      "CONCESSION_COMPANY_MISMATCH",
    );
  }

  const allowed = Array.isArray(project.minerals_allowed)
    ? project.minerals_allowed
    : [];
  const requestedMineral = normalizeMineralName(input.mineralType);
  const legacyProjectMineral = normalizeMineralName(project.mineral_type);
  if (
    requestedMineral &&
    !mineralAllowedByConcession(requestedMineral, allowed) &&
    (!legacyProjectMineral || legacyProjectMineral !== requestedMineral)
  ) {
    throw new WorkflowPolicyError(
      `Mineral "${input.mineralType}" is not within this concession project's allowed minerals`,
      "MINERAL_NOT_ALLOWED",
    );
  }

  return {
    id: Number(project.id),
    companyId: project.company_id == null ? null : Number(project.company_id),
    tin: project.tin ?? null,
    mineralType: project.mineral_type ?? null,
    mineralsAllowed: allowed,
  };
}

export const CONCESSION_POLICY_ERROR_CODES = [
  "CONCESSION_REQUIRED",
  "CONCESSION_INVALID",
  "CONCESSION_NOT_APPROVED",
  "CONCESSION_COMPANY_MISMATCH",
  "MINERAL_NOT_ALLOWED",
] as const;
