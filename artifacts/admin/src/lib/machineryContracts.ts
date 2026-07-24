export type MachineryContractStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "upcoming"
  | "missing";

export interface MachineryContractView {
  id: number;
  machineryId: number;
  contractNumber: string;
  contractYear: number;
  startDate: string;
  endDate: string;
  status?: MachineryContractStatus | string | null;
  documentUrl?: string | null;
  note?: string | null;
}

export type MachineryContractLang = "lo" | "en";

function dateOnly(value: string | Date | null | undefined): string {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function todayDateOnly(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function daysBetween(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.round((end - start) / 86_400_000);
}

export function resolveMachineryContractStatus(
  contract?: Pick<MachineryContractView, "startDate" | "endDate" | "status"> | null,
  now = new Date(),
): MachineryContractStatus {
  if (!contract) return "missing";
  const explicit = String(contract.status ?? "").trim();
  if (
    explicit === "active" ||
    explicit === "expiring_soon" ||
    explicit === "expired" ||
    explicit === "upcoming"
  ) {
    return explicit;
  }
  const startDate = dateOnly(contract.startDate);
  const endDate = dateOnly(contract.endDate);
  if (!startDate || !endDate) return "missing";
  const today = todayDateOnly(now);
  if (endDate < today) return "expired";
  if (startDate > today) return "upcoming";
  return daysBetween(today, endDate) <= 30 ? "expiring_soon" : "active";
}

export function formatMachineryContractPeriod(
  contract?: Pick<MachineryContractView, "startDate" | "endDate"> | null,
  lang: MachineryContractLang = "lo",
): string {
  const startDate = dateOnly(contract?.startDate);
  const endDate = dateOnly(contract?.endDate);
  if (!startDate || !endDate) {
    return lang === "lo" ? "ຍັງບໍ່ມີສັນຍາ" : "No contract";
  }
  return `${startDate} - ${endDate}`;
}

export function getMachineryContractStatusLabel(
  status: MachineryContractStatus,
  lang: MachineryContractLang = "lo",
): string {
  const labels: Record<MachineryContractStatus, { lo: string; en: string }> = {
    active: { lo: "ໃຊ້ງານ", en: "Active" },
    expiring_soon: { lo: "ໃກ້ໝົດ", en: "Expiring Soon" },
    expired: { lo: "ໝົດອາຍຸ", en: "Expired" },
    upcoming: { lo: "ສັນຍາຕໍ່ໄປ", en: "Upcoming" },
    missing: { lo: "ລໍຕໍ່ສັນຍາ", en: "Pending Contract" },
  };
  return labels[status][lang];
}

export function getMachineryContractBadgeClass(status: MachineryContractStatus): string {
  const classes: Record<MachineryContractStatus, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    expiring_soon: "bg-amber-50 text-amber-700 border-amber-200",
    expired: "bg-red-50 text-red-700 border-red-200",
    upcoming: "bg-blue-50 text-blue-700 border-blue-200",
    missing: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 border-slate-200 dark:border-[#2d3348]",
  };
  return classes[status];
}

export function getMachineryContractSearchText(
  contract?: MachineryContractView | null,
): string {
  if (!contract) return "";
  return [
    contract.contractNumber,
    contract.contractYear,
    contract.startDate,
    contract.endDate,
    contract.status,
  ]
    .filter(Boolean)
    .join(" ");
}

export function parseCompanyMachineryId(machineId: string): number | null {
  const match = /^CM-(\d+)$/.exec(String(machineId));
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) ? id : null;
}
