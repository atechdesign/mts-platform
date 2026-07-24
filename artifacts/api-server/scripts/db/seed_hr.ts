import { db } from "../../src/db/index";
import { companiesTable } from "../../src/db/schema/companies";
import { employeesTable, foreignWorkersTable } from "../../src/db/schema/hr";
import { eq } from "drizzle-orm";

const MOCK_COMPANY_PROFILES = [
  { name: "ພູເບ້ຍ ມາຍນິ້ງ", areaHa: 3250, transportTons: 108.5 },
  { name: "ລ້ານຊ້າງ ມິເນີລາວ", areaHa: 1820, transportTons: 42.0 },
  { name: "ລາວ ໂກນ", areaHa: 980, transportTons: 31.2 },
  { name: "ພູຄຳ ມາຍນິ້ງ", areaHa: 2100, transportTons: 25.8 },
  { name: "ແຮ່ທາດລາວ", areaHa: 1450, transportTons: 70.0 },
];

const MOCK_LABOR_LIST = [
  { empCode: "E001", firstName: "ສົມສັກ", lastName: "ພົມມະວົງ", nationality: "ລາວ", category: "lao", subType: "ພາຍໃນແຂວງ", role: "ຄຸ້ມຄອງ", company: "ພູເບ້ຍ ມາຍນິ້ງ", position: "ຜູ້ອຳນວຍການ", salaryAmount: "10500000", currency: "LAK", verifyStatus: "verified" },
  { empCode: "E002", firstName: "ບຸນມີ", lastName: "ສີສະຫວາດ", nationality: "ລາວ", category: "lao", subType: "ພາຍໃນແຂວງ", role: "ວິຊາການ", company: "ລ້ານຊ້າງ ມິເນີລາວ", position: "ວິສະວະກອນ", salaryAmount: "6200000", currency: "LAK", verifyStatus: "verified" },
  { empCode: "E003", firstName: "ຄຳພອນ", lastName: "ແສງສະຫວ່າງ", nationality: "ລາວ", category: "lao", subType: "ພາຍໃນແຂວງ", role: "ກຳມະກອນ", company: "ລາວ ໂກນ", position: "ຜູ້ຄວບຄຸມ", salaryAmount: "3200000", currency: "LAK", verifyStatus: "pending" },
  { empCode: "E004", firstName: "ສີທອນ", lastName: "ວົງພະຈັນ", nationality: "ລາວ", category: "lao", subType: "ຕ່າງແຂວງ", role: "ວິຊາການ", company: "ພູຄຳ ມາຍນິ້ງ", position: "ຊ່າງເຄື່ອງ", salaryAmount: "5800000", currency: "LAK", verifyStatus: "verified" },
  { empCode: "E005", firstName: "ວັນນາ", lastName: "ບຸນລອດ", nationality: "ລາວ", category: "lao", subType: "ຕ່າງແຂວງ", role: "ກຳມະກອນ", company: "ແຮ່ທາດລາວ", position: "ຄົນຂັບລົດ", salaryAmount: "2900000", currency: "LAK", verifyStatus: "pending" },
  { empCode: "E006", firstName: "ດາລາ", lastName: "ສຸວັນນະພາ", nationality: "ລາວ", category: "lao", subType: "ຕ່າງແຂວງ", role: "ຄຸ້ມຄອງ", company: "ລ້ານຊ້າງ ມິເນີລາວ", position: "ຫົວໜ້າພະແນກ", salaryAmount: "9800000", currency: "LAK", verifyStatus: "verified" },
  { empCode: "E007", firstName: "Zhang", lastName: "Wei", nationality: "ຈີນ", category: "foreign", subType: "ຕ່າງປະເທດ", role: "ວິຊາການ", company: "ພູຄຳ ມາຍນິ້ງ", position: "Geologist", salaryAmount: "3800", currency: "USD", verifyStatus: "verified" },
  { empCode: "E008", firstName: "Nguyen Van", lastName: "Minh", nationality: "ຫວຽດນາມ", category: "foreign", subType: "ຕ່າງປະເທດ", role: "ກຳມະກອນ", company: "ແຮ່ທາດລາວ", position: "Driller", salaryAmount: "1100", currency: "USD", verifyStatus: "pending" },
  { empCode: "E009", firstName: "Park", lastName: "Joon", nationality: "ເກົາຫຼີ", category: "foreign", subType: "ຕ່າງປະເທດ", role: "ຄຸ້ມຄອງ", company: "ພູເບ້ຍ ມາຍນິ້ງ", position: "Safety Manager", salaryAmount: "5500", currency: "USD", verifyStatus: "verified" },
  { empCode: "E010", firstName: "Tanaka", lastName: "Yuki", nationality: "ຍີ່ປຸ່ນ", category: "foreign", subType: "ຕ່າງປະເທດ", role: "ວິຊາການ", company: "ລາວ ໂກນ", position: "Surveyor", salaryAmount: "4200", currency: "USD", verifyStatus: "verified" },
];

async function seed() {
  console.log("Seeding HR data...");
  for (const c of MOCK_COMPANY_PROFILES) {
    const existing = await db.select().from(companiesTable).where(eq(companiesTable.nameLao, c.name));
    if (existing.length === 0) {
      await db.insert(companiesTable).values({
        nameLao: c.name,
        area: c.areaHa.toString(),
      });
    }
  }

  const companies = await db.select().from(companiesTable);

  for (const l of MOCK_LABOR_LIST) {
    const c = companies.find((comp) => comp.nameLao === l.company);
    const existing = await db.select().from(employeesTable).where(eq(employeesTable.empCode, l.empCode));
    if (existing.length === 0) {
      await db.insert(employeesTable).values({
        empCode: l.empCode,
        firstName: l.firstName,
        lastName: l.lastName,
        companyId: c?.id,
        nationality: l.nationality,
        category: l.category,
        subType: l.subType,
        role: l.role,
        position: l.position,
        salaryAmount: l.salaryAmount,
        currency: l.currency,
        verifyStatus: l.verifyStatus,
        status: "Active",
      });
    }
  }
  console.log("Seed complete!");
  process.exit(0);
}

seed().catch(console.error);
