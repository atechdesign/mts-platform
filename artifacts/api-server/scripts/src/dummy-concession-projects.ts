export const SEED_KEY = "dummy-concession-projects-per-company-v1";
export const PROJECTS_PER_COMPANY = 10;

const FALLBACK_MINERAL = "ແຮ່ທາດທົ່ວໄປ";
const FALLBACK_CURRENCY = "ໂດລາ";
const FALLBACK_RENT_RATE_PER_HA = "120000";

const STAGES = [
  "ສຳຫຼວດ",
  "ກໍ່ສ້າງ",
  "ຂຸດຄົ້ນ",
  "ຜະລິດ",
  "ປຸງແຕ່ງ",
] as const;

export type CompanySeedSource = {
  id: number;
  tin?: string | null;
  nameLao: string;
  companyType?: string | null;
  minerals?: string | null;
  area?: string | number | null;
  rentRate?: string | number | null;
  projectValue?: string | number | null;
  currency?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  contractDate?: string | null;
  contractExpiry?: string | null;
  transferToProvince?: string | null;
};

export type DummyConcessionRow = {
  tin: string;
  companyId: number;
  companyName: string;
  businessType: string;
  activity: string;
  mineralType: string;
  mineralsAllowed: string[];
  concessionArea: string;
  rentRatePerHa: string;
  projectValue: string;
  currency: string;
  province: string | null;
  district: string | null;
  village: string | null;
  latitude: string | null;
  longitude: string | null;
  signDate: string;
  endDate: string;
  transferToProvince: string | null;
  description: string;
  approvalStatus: "approved";
  approvedAt: Date;
  extras: {
    seedKey: string;
    seedIndex: number;
    dummy: true;
    sourceCompanyId: number;
    sourceCompanyTin: string;
    sourceCompanyName: string;
    sourceCompanyType: string | null;
    projectLabel: string;
  };
};

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanNullableText(value: unknown): string | null {
  const text = cleanText(value);
  return text.length > 0 ? text : null;
}

function numericString(value: unknown, fallback: string): string {
  const raw = cleanText(value).replace(/,/g, "");
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) return raw;
  return fallback;
}

function generatedArea(companyId: number, seedIndex: number): string {
  return String(100 + (companyId % 50) * 10 + seedIndex * 5);
}

function generatedProjectValue(companyId: number, seedIndex: number): string {
  return String(500000 + companyId * 1000 + seedIndex * 100000);
}

function businessTypeFor(companyType: string | null | undefined): string {
  const normalized = cleanText(companyType).toLowerCase();
  if (normalized === "transport") return "ຂົນສົ່ງແຮ່ທາດ";
  if (normalized === "trading") return "ຊື້-ຂາຍແຮ່ທາດ";
  return "ຂຸດຄົ້ນແຮ່ທາດ";
}

export function parseMinerals(raw: unknown): string[] {
  return cleanText(raw)
    .split(/\s+-\s+|[,，、/|;]+/u)
    .map((part) => cleanText(part))
    .filter((part) => part.length > 0)
    .slice(0, 5);
}

export function buildDummyConcessionRows(
  company: CompanySeedSource,
  existingSeedIndexes: ReadonlySet<number>,
): DummyConcessionRow[] {
  const tin = cleanText(company.tin);
  const companyName = cleanText(company.nameLao);
  if (!company.id || tin.length === 0 || companyName.length === 0) return [];

  const minerals = parseMinerals(company.minerals);
  const mineralsAllowed = minerals.length > 0 ? minerals : [FALLBACK_MINERAL];
  const companyType = cleanNullableText(company.companyType);
  const rows: DummyConcessionRow[] = [];

  for (let seedIndex = 1; seedIndex <= PROJECTS_PER_COMPANY; seedIndex += 1) {
    if (existingSeedIndexes.has(seedIndex)) continue;

    const mineralType = mineralsAllowed[(seedIndex - 1) % mineralsAllowed.length];
    const stage = STAGES[(seedIndex - 1) % STAGES.length];
    const projectLabel = `${companyName} — ໂຄງການຈຳລອງ ${seedIndex}`;

    rows.push({
      tin,
      companyId: company.id,
      companyName,
      businessType: businessTypeFor(company.companyType),
      activity: stage,
      mineralType,
      mineralsAllowed,
      concessionArea: numericString(
        company.area,
        generatedArea(company.id, seedIndex),
      ),
      rentRatePerHa: numericString(
        company.rentRate,
        FALLBACK_RENT_RATE_PER_HA,
      ),
      projectValue: numericString(
        company.projectValue,
        generatedProjectValue(company.id, seedIndex),
      ),
      currency: cleanNullableText(company.currency) ?? FALLBACK_CURRENCY,
      province: cleanNullableText(company.province),
      district: cleanNullableText(company.district),
      village: cleanNullableText(company.village),
      latitude: cleanNullableText(company.latitude),
      longitude: cleanNullableText(company.longitude),
      signDate: cleanNullableText(company.contractDate) ?? "01/01/2026",
      endDate: cleanNullableText(company.contractExpiry) ?? "31/12/2030",
      transferToProvince: cleanNullableText(company.transferToProvince),
      description: `${projectLabel} (${seedIndex}/${PROJECTS_PER_COMPANY})`,
      approvalStatus: "approved",
      approvedAt: new Date(),
      extras: {
        seedKey: SEED_KEY,
        seedIndex,
        dummy: true,
        sourceCompanyId: company.id,
        sourceCompanyTin: tin,
        sourceCompanyName: companyName,
        sourceCompanyType: companyType,
        projectLabel,
      },
    });
  }

  return rows;
}
