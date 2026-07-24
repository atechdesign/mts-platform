export const DUMMY_EMPLOYEE_PREFIX = "MTS-DMY-LAB";
export const EMPLOYEES_PER_COMPANY = 10;
export const TARGET_COMPANY_TINS = [
  "9990000001",
  "9990000002",
  "185589021900",
  "363118484900",
  "DOC1234",
  "TR-0001",
] as const;

export type CompanyLaborSeedSource = {
  id: number;
  tin: string;
  nameLao: string;
};

type ForeignDetails = {
  passportNo: string;
  visaType: string;
  visaExpiry: Date;
  workPermitNo: string;
  workPermitExpiry: Date;
};

export type DummyLaborSeedRow = {
  seedIndex: number;
  empCode: string;
  firstName: string;
  lastName: string;
  companyId: number;
  department: string;
  position: string;
  nationality: string;
  status: "Active";
  joinedAt: Date;
  salaryAmount: string;
  currency: "LAK";
  verifyStatus: "verified";
  category: "lao" | "foreign";
  subType: string;
  role: string;
  foreignDetails: ForeignDetails | null;
};

const PROFILES = [
  ["ຄຳພອນ", "ສີສຸວັນ", "ບໍລິຫານ", "ຜູ້ຈັດການ", "ຄຸ້ມຄອງ", "management", "9500000"],
  ["ນາລີ", "ພົມມະຈັນ", "ບັນຊີ", "ນັກບັນຊີ", "ການເງິນ", "technical", "7200000"],
  ["ສົມພອນ", "ແກ້ວມະນີ", "ຜະລິດ", "ຫົວໜ້າຜະລິດ", "ຄວບຄຸມຜະລິດ", "technical", "8000000"],
  ["ວິໄລ", "ຈັນທະວົງ", "ຄວາມປອດໄພ", "ຈປ. ວິຊາຊີບ", "ຄວາມປອດໄພ", "technical", "7500000"],
  ["ບຸນມີ", "ໄຊຍະສິດ", "ຂຸດຄົ້ນ", "ພະນັກງານຂຸດຄົ້ນ", "ຂຸດຄົ້ນ", "workers", "5200000"],
  ["ຄຳແພງ", "ພັນທະວົງ", "ຊ່າງ", "ຊ່າງກົນຈັກ", "ບຳລຸງຮັກສາ", "workers", "6000000"],
  ["ສຸກສະຫວັນ", "ອິນທະວົງ", "ຂົນສົ່ງ", "ພະນັກງານຂັບລົດ", "ຂົນສົ່ງ", "workers", "5500000"],
  ["ຈັນດາ", "ສຸລິຍະ", "ທົ່ວໄປ", "ພະນັກງານທົ່ວໄປ", "ສະໜັບສະໜູນ", "daily", "4200000"],
  ["Wei", "Li", "ວິສະວະກຳ", "ວິສະວະກອນບໍ່ແຮ່", "ວິສະວະກຳ", "technical", "12000000"],
  ["An", "Nguyen", "ເຕັກນິກ", "ຊ່າງເຕັກນິກ", "ບຳລຸງຮັກສາ", "technical", "10500000"],
] as const;

function codeTin(tin: string): string {
  return tin.toUpperCase().replace(/[^A-Z0-9]+/g, "");
}

export function employeeCodeFor(tin: string, index: number): string {
  return `${DUMMY_EMPLOYEE_PREFIX}-${codeTin(tin)}-${String(index).padStart(2, "0")}`;
}

export function findMissingTargetTins(
  companies: readonly CompanyLaborSeedSource[],
): string[] {
  const found = new Set(companies.map((company) => company.tin.trim()));
  return TARGET_COMPANY_TINS.filter((tin) => !found.has(tin));
}

export function buildDummyLaborRows(
  company: CompanyLaborSeedSource,
  existingCodes: ReadonlySet<string>,
): DummyLaborSeedRow[] {
  return PROFILES.flatMap((profile, zeroIndex) => {
    const seedIndex = zeroIndex + 1;
    const empCode = employeeCodeFor(company.tin, seedIndex);
    if (existingCodes.has(empCode)) return [];
    const foreign = seedIndex > 8;
    const nationality = seedIndex === 9 ? "Chinese" : seedIndex === 10 ? "Vietnamese" : "Lao";
    const foreignDetails = foreign
      ? {
          passportNo: `DUMMY-PASS-${codeTin(company.tin)}-${seedIndex}`,
          visaType: "DUMMY-WORK",
          visaExpiry: new Date("2027-12-31T00:00:00.000Z"),
          workPermitNo: `DUMMY-WP-${codeTin(company.tin)}-${seedIndex}`,
          workPermitExpiry: new Date("2027-12-31T00:00:00.000Z"),
        }
      : null;
    return [{
      seedIndex,
      empCode,
      firstName: profile[0],
      lastName: profile[1],
      companyId: company.id,
      department: profile[2],
      position: profile[3],
      nationality,
      status: "Active",
      joinedAt: new Date(`2026-${String(seedIndex).padStart(2, "0")}-01T00:00:00.000Z`),
      salaryAmount: profile[6],
      currency: "LAK",
      verifyStatus: "verified",
      category: foreign ? "foreign" : "lao",
      subType: profile[4],
      role: profile[5],
      foreignDetails,
    }];
  });
}
