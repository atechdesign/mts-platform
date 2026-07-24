import type { QuotaSummaryRow } from "@admin/types/quotaSummary";

export const ACTIVE_PROJECT_ACTIVITY_STATUS = "ດຳເນີນການຢູ່" as const;
export const INACTIVE_PROJECT_ACTIVITY_STATUS = "ບໍ່ມີການເຄື່ອນໄຫວ" as const;

export type ConcessionProjectActivityStatus =
  | typeof ACTIVE_PROJECT_ACTIVITY_STATUS
  | typeof INACTIVE_PROJECT_ACTIVITY_STATUS;

type QuotaSummaryActivityRow = Partial<QuotaSummaryRow> & {
  concessionProjectId?: unknown;
  concession_project_id?: unknown;
  concessionProjectIds?: unknown;
  concession_project_ids?: unknown;
  approvalStatus?: unknown;
  status?: unknown;
};

function toPositiveProjectId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function readProjectIds(row: QuotaSummaryActivityRow): number[] {
  const rawValues = [
    row.concessionProjectId,
    row.concession_project_id,
    ...(Array.isArray(row.concessionProjectIds)
      ? row.concessionProjectIds
      : []),
    ...(Array.isArray(row.concession_project_ids)
      ? row.concession_project_ids
      : []),
  ];

  return Array.from(
    new Set(
      rawValues
        .map(toPositiveProjectId)
        .filter((id): id is number => id !== null),
    ),
  );
}

function numericSignal(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function isRejectedOrCancelled(row: QuotaSummaryActivityRow): boolean {
  const statuses = [
    row.approval,
    row.approvalStatus,
    row.status,
    row.planStatus,
  ].map((value) =>
    String(value ?? "")
      .trim()
      .toLowerCase(),
  );

  return statuses.some((status) =>
    ["rejected", "cancelled", "canceled"].includes(status),
  );
}

function hasActivitySignal(row: QuotaSummaryActivityRow): boolean {
  if (isRejectedOrCancelled(row)) return false;

  return (
    numericSignal(row.annual) > 0 ||
    numericSignal(row.salesPlanQty) > 0 ||
    numericSignal(row.declaration) > 0 ||
    numericSignal(row.transport) > 0 ||
    numericSignal(row.used) > 0 ||
    numericSignal(row.quantityConsumed) > 0
  );
}

export function buildActiveConcessionProjectIdSet(
  rows: readonly QuotaSummaryActivityRow[],
): Set<number> {
  const activeIds = new Set<number>();

  for (const row of rows) {
    if (!hasActivitySignal(row)) continue;
    for (const projectId of readProjectIds(row)) {
      activeIds.add(projectId);
    }
  }

  return activeIds;
}

export function getConcessionProjectActivityStatus(
  project: { id?: unknown },
  activeProjectIds: ReadonlySet<number>,
): ConcessionProjectActivityStatus {
  const projectId = toPositiveProjectId(project.id);
  if (projectId != null && activeProjectIds.has(projectId)) {
    return ACTIVE_PROJECT_ACTIVITY_STATUS;
  }
  return INACTIVE_PROJECT_ACTIVITY_STATUS;
}
