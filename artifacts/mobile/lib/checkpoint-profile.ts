export type AppLanguage = "lo" | "en";

export type CheckpointProfileUser = {
  role?: string | null;
  backendRole?: string | null;
  category?: string | null;
  department?: string | null;
  checkpointCode?: string | null;
  checkpoint_code?: string | null;
  assignedCheckpointCode?: string | null;
  checkpointId?: string | null;
};

export type CheckpointMasterRecord = {
  id?: number | string | null;
  code?: string | null;
  name?: string | null;
  nameLao?: string | null;
  nameEn?: string | null;
  name_lao?: string | null;
  name_en?: string | null;
  displayOrder?: number | string | null;
  display_order?: number | string | null;
  status?: string | null;
  isActive?: boolean | null;
  is_active?: boolean | null;
};

function cleanText(value: unknown): string {
  return String(value ?? "").trim();
}

function normalizeKey(value: unknown): string {
  return cleanText(value).toLowerCase();
}

function isActiveCheckpoint(row: CheckpointMasterRecord): boolean {
  if (typeof row.isActive === "boolean") return row.isActive;
  if (typeof row.is_active === "boolean") return row.is_active;
  const status = normalizeKey(row.status);
  return !status || status === "active";
}

export function isCheckpointOfficerProfile(user?: CheckpointProfileUser | null): boolean {
  if (!user) return false;
  const role = normalizeKey(user.backendRole || user.role);
  const category = normalizeKey(user.category);
  return role === "checkpoint_officer" || role === "checkpoint-officer" || category === "checkpoint";
}

export function unwrapCheckpointRecords(raw: unknown): CheckpointMasterRecord[] {
  const body = raw as any;
  const value =
    body?.data?.items ??
    body?.data?.CHECKPOINTS ??
    body?.data?.checkpoints ??
    body?.data ??
    body?.items ??
    body?.CHECKPOINTS ??
    body?.checkpoints ??
    raw;
  return Array.isArray(value) ? value : [];
}

export function checkpointDisplayName(
  checkpoint: CheckpointMasterRecord | null | undefined,
  language: AppLanguage,
): string {
  if (!checkpoint) return "";
  const primary =
    language === "lo"
      ? checkpoint.nameLao ?? checkpoint.name_lao ?? checkpoint.name
      : checkpoint.nameEn ?? checkpoint.name_en ?? checkpoint.nameLao ?? checkpoint.name_lao ?? checkpoint.name;
  return cleanText(primary) || cleanText(checkpoint.code) || cleanText(checkpoint.id);
}

export function checkpointCode(checkpoint: CheckpointMasterRecord | null | undefined): string {
  return cleanText(checkpoint?.code) || cleanText(checkpoint?.id);
}

export function checkpointStatusLabel(
  checkpoint: CheckpointMasterRecord | null | undefined,
  language: AppLanguage,
): string {
  if (!checkpoint) return language === "lo" ? "ລໍຖ້າຂໍ້ມູນ" : "Waiting for data";
  return isActiveCheckpoint(checkpoint)
    ? language === "lo"
      ? "ເປີດໃຊ້ງານ"
      : "Active"
    : language === "lo"
      ? "ປິດໃຊ້ງານ"
      : "Inactive";
}

export function resolveCheckpointForUser(
  user: CheckpointProfileUser | null | undefined,
  checkpoints: CheckpointMasterRecord[],
): CheckpointMasterRecord | null {
  const activeRows = checkpoints.filter(isActiveCheckpoint);
  const candidates = [
    user?.checkpointCode,
    user?.checkpoint_code,
    user?.assignedCheckpointCode,
    user?.checkpointId,
    user?.department,
  ]
    .map(cleanText)
    .filter(Boolean)
    .filter((value) => normalizeKey(value) !== "checkpoint operations");

  for (const candidate of candidates) {
    const key = normalizeKey(candidate);
    const match = checkpoints.find((row) => {
      return [
        row.code,
        row.id,
        row.name,
        row.nameLao,
        row.name_lao,
        row.nameEn,
        row.name_en,
      ].some((value) => normalizeKey(value) === key);
    });
    if (match) return match;
  }

  return activeRows[0] ?? checkpoints[0] ?? null;
}
