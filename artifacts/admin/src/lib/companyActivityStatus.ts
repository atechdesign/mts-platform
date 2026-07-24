export type CompanyActivityStatus =
  | "active"
  | "no_activity"
  | "missing_tin"
  | "unknown";

export type CompanyActivitySource =
  | "customs"
  | "taxes"
  | "resources"
  | "fees"
  | "concession_fees"
  | "fines";

export interface CompanyActivityApiItem {
  tin: string;
  activityStatus: CompanyActivityStatus;
  labelLo: string;
  labelEn: string;
  lastActivityDate: string | null;
  lastActivityYear: number | null;
  lastActivitySource: CompanyActivitySource | null;
  sources: CompanyActivitySource[];
  recordCount: number;
  totalAmount: number;
}

export interface CompanyActivityApiResponse {
  status: "ok" | string;
  year?: number;
  acceptedYears?: number[];
  data?: Record<string, CompanyActivityApiItem>;
  summary?: {
    active?: number;
    noActivity?: number;
    missingTin?: number;
  };
}

export interface CompanyActivityDisplayStatus extends CompanyActivityApiItem {
  activityStatus: CompanyActivityStatus;
  labelLo: string;
  labelEn: string;
}

interface CompanyLike {
  tin?: string | null;
  stage?: string | null;
}

export function normalizeCompanyTin(value: unknown): string {
  return String(value ?? "").trim();
}

export function buildCompanyActivityStatusMap(
  response?: CompanyActivityApiResponse | null,
): Record<string, CompanyActivityApiItem> {
  const rows = response?.data ?? {};
  const out: Record<string, CompanyActivityApiItem> = {};
  for (const [key, value] of Object.entries(rows)) {
    const tin = normalizeCompanyTin(value?.tin || key);
    if (!tin) continue;
    out[tin] = {
      ...value,
      tin,
      sources: Array.isArray(value.sources) ? value.sources : [],
      recordCount: Number(value.recordCount || 0),
      totalAmount: Number(value.totalAmount || 0),
      lastActivityDate: value.lastActivityDate ?? null,
      lastActivityYear: value.lastActivityYear ?? null,
      lastActivitySource: value.lastActivitySource ?? null,
    };
  }
  return out;
}

function emptyStatus(
  tin: string,
  activityStatus: CompanyActivityStatus,
): CompanyActivityDisplayStatus {
  const meta = getCompanyActivityBadgeMeta(activityStatus);
  return {
    tin,
    activityStatus,
    labelLo: meta.labelLo,
    labelEn: meta.labelEn,
    lastActivityDate: null,
    lastActivityYear: null,
    lastActivitySource: null,
    sources: [],
    recordCount: 0,
    totalAmount: 0,
  };
}

export function resolveCompanyActivityStatus(
  company: CompanyLike,
  statusMap: Record<string, CompanyActivityApiItem>,
  activityStatusUnavailable = false,
): CompanyActivityDisplayStatus {
  const tin = normalizeCompanyTin(company.tin);
  if (!tin) return emptyStatus("", "missing_tin");

  const found = statusMap[tin];
  if (found) {
    const meta = getCompanyActivityBadgeMeta(found.activityStatus);
    return {
      ...found,
      labelLo: found.labelLo || meta.labelLo,
      labelEn: found.labelEn || meta.labelEn,
    };
  }

  return emptyStatus(
    tin,
    activityStatusUnavailable ? "unknown" : "no_activity",
  );
}

export function getCompanyActivityBadgeMeta(status: CompanyActivityStatus): {
  labelLo: string;
  labelEn: string;
  dotClassName: string;
  badgeClassName: string;
} {
  if (status === "active") {
    return {
      labelLo: "ດຳເນີນງານ",
      labelEn: "Active",
      dotClassName: "bg-[#16a34a]",
      badgeClassName: "bg-[#dcfce7] text-[#16a34a]",
    };
  }
  if (status === "missing_tin") {
    return {
      labelLo: "ບໍ່ມີ TIN",
      labelEn: "Missing TIN",
      dotClassName: "bg-[#d97706]",
      badgeClassName: "bg-[#fef3c7] text-[#d97706]",
    };
  }
  if (status === "unknown") {
    return {
      labelLo: "ກຳລັງກວດສອບ",
      labelEn: "Checking",
      dotClassName: "bg-[#2563eb]",
      badgeClassName: "bg-[#dbeafe] text-[#2563eb]",
    };
  }
  return {
    labelLo: "ບໍ່ມີການເຄື່ອນໄຫວ",
    labelEn: "No activity",
    dotClassName: "bg-[#94a3b8]",
    badgeClassName: "bg-[#f1f5f9] text-[#64748b]",
  };
}

export function getCompanyActivityDetailText(
  status: CompanyActivityDisplayStatus,
): string {
  if (status.activityStatus === "unknown") {
    return "ກຳລັງກວດສອບການຊຳລະ";
  }
  if (status.recordCount > 0) {
    return `${status.lastActivityDate || "—"} · ${status.sources.length} ແຫຼ່ງ`;
  }
  if (status.activityStatus === "missing_tin") {
    return "ບໍ່ມີ TIN — ຈັບຄູ່ການຊຳລະບໍ່ໄດ້";
  }
  return "ບໍ່ພົບການຊຳລະໃນ 2 ປີຜ່ານມາ";
}

/**
 * Full "why" for the company activity badge, shown on hover. The badge label
 * ("ບໍ່ມີການເຄື່ອນໄຫວ") only names the state; this spells out *what was
 * checked* and *why* — so the reader understands it means "no government
 * payment record", not "the company was deleted".
 *
 * Activity here = any payment/revenue record across customs, tax, royalty,
 * concession fees, service fees or fines within the last ~2 years.
 */
export function getCompanyActivityTooltip(
  status: CompanyActivityDisplayStatus,
  isLo = true,
): string {
  const sourcesLo = "ພາສີ, ອາກອນ, ຄ່າພາກຫຼວງ, ຄ່າສຳປະທານ, ຄ່າທຳນຽມ ຫຼື ຄ່າປັບໃໝ";
  const sourcesEn = "customs, tax, royalty, concession fees, service fees or fines";

  if (status.activityStatus === "active") {
    const when = status.lastActivityDate || (status.lastActivityYear ?? "");
    return isLo
      ? `ພົບການຊຳລະ (${sourcesLo}) ພາຍໃນ 2 ປີຫຼ້າສຸດ${
          when ? ` — ຫຼ້າສຸດ ${when}` : ""
        }`
      : `Payment activity found (${sourcesEn}) within the last 2 years${
          when ? ` — latest ${when}` : ""
        }`;
  }
  if (status.activityStatus === "missing_tin") {
    return isLo
      ? "ບໍລິສັດນີ້ບໍ່ມີເລກ TIN ຈຶ່ງບໍ່ສາມາດຈັບຄູ່ກັບຂໍ້ມູນການຊຳລະໄດ້ — ກະລຸນາເພີ່ມ TIN"
      : "This company has no TIN, so it cannot be matched to any payment record — please add a TIN";
  }
  if (status.activityStatus === "unknown") {
    return isLo
      ? "ຂໍ້ມູນການເຄື່ອນໄຫວການຊຳລະຍັງບໍ່ພ້ອມໃຊ້ງານ — ກຳລັງໂຫຼດ ຫຼື ບໍລິການບໍ່ຕອບ"
      : "Payment activity data is not available yet — still loading, or the service did not respond";
  }
  return isLo
    ? `ບໍ່ພົບການຊຳລະໃດໆ (${sourcesLo}) ໃນ 2 ປີຜ່ານມາ — ບໍລິສັດອາດຢຸດເຄື່ອນໄຫວ ຫຼື ຍັງບໍ່ໄດ້ບັນທຶກຂໍ້ມູນເຂົ້າລະບົບ`
    : `No payment found (${sourcesEn}) in the last 2 years — the company may be dormant, or the data has not been recorded yet`;
}

export function getCompanyActivityFilterValue(
  status: CompanyActivityDisplayStatus,
): CompanyActivityStatus {
  return status.activityStatus;
}

export function countCompanyActivityStatuses(
  companies: CompanyLike[],
  statusMap: Record<string, CompanyActivityApiItem>,
  activityStatusUnavailable = false,
): { active: number; noActivity: number; missingTin: number; unknown: number } {
  return companies.reduce(
    (acc, company) => {
      const status = resolveCompanyActivityStatus(
        company,
        statusMap,
        activityStatusUnavailable,
      ).activityStatus;
      if (status === "active") acc.active += 1;
      else if (status === "missing_tin") acc.missingTin += 1;
      else if (status === "unknown") acc.unknown += 1;
      else acc.noActivity += 1;
      return acc;
    },
    { active: 0, noActivity: 0, missingTin: 0, unknown: 0 },
  );
}
