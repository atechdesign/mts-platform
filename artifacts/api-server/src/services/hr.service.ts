import { db } from "../db";
import { employeesTable, hiringPlansTable, companiesTable, foreignWorkersTable } from "../db/schema";
import { eq, desc } from "drizzle-orm";

export class HrService {
  static async getWorkforcePlanningSummary() {
    // 1. Fetch real hiring plans from DB
    const plansDb = await db
      .select({
        id: hiringPlansTable.id,
        company: companiesTable.nameLao,
        companyEn: companiesTable.nameLao,
        dept: hiringPlansTable.department,
        deptEn: hiringPlansTable.department,
        need: hiringPlansTable.need,
        deadline: hiringPlansTable.deadline,
        status: hiringPlansTable.status,
      })
      .from(hiringPlansTable)
      .leftJoin(companiesTable, eq(hiringPlansTable.companyId, companiesTable.id))
      .orderBy(desc(hiringPlansTable.createdAt));

    const TREND = [
      { m: "ມ.ກ.", mEn: "Jan", actual: 4620, required: 4900 },
      { m: "ກ.ພ.", mEn: "Feb", actual: 4680, required: 4950 },
      { m: "ມີ.ນ.", mEn: "Mar", actual: 4750, required: 5000 },
      { m: "ເມ.ສ.", mEn: "Apr", actual: 4790, required: 5050 },
      { m: "ພ.ພ.", mEn: "May", actual: 4810, required: 5150 },
      { m: "ມິ.ຖ.", mEn: "Jun", actual: 4825, required: 5200 },
    ];
    
    const DEPT_DATA = [
      { dept: "ຂຸດຄົ້ນ", deptEn: "Mining Ops", filled: 1240, vacant: 110 },
      { dept: "ວິສະວະກຳ", deptEn: "Engineering", filled: 680, vacant: 45 },
      { dept: "ຄວາມປອດໄພ", deptEn: "Safety", filled: 420, vacant: 30 },
      { dept: "ການຂົນສົ່ງ", deptEn: "Transport", filled: 560, vacant: 80 },
      { dept: "ການເງິນ/HR", deptEn: "Finance/HR", filled: 380, vacant: 20 },
      { dept: "ອື່ນໆ", deptEn: "Others", filled: 1545, vacant: 90 },
    ];

    return { TREND, DEPT_DATA, PLANS: plansDb };
  }

  static async getForeignWorkersSummary() {
    // 1. Fetch real foreign workers from DB
    const workersDb = await db
      .select()
      .from(foreignWorkersTable)
      .orderBy(desc(foreignWorkersTable.createdAt));

    const PIE_DATA = [
      { name: "ຈີນ / Chinese", nameEn: "Chinese", value: 485, color: "#4f46e5" },
      { name: "ຫວຽດນາມ / Vietnamese", nameEn: "Vietnamese", value: 312, color: "#0891b2" },
      { name: "ໄທ / Thai", nameEn: "Thai", value: 185, color: "#d97706" },
      { name: "ອົດສະຕຣາລີ / Australian", nameEn: "Australian", value: 92, color: "#16a34a" },
      { name: "ອື່ນໆ / Others", nameEn: "Others", value: 109, color: "#94a3b8" },
    ];
    
    const BAR_DATA = [
      { m: "ພູເບ້ຍ", mEn: "Phu Bia", v: 380 },
      { m: "ຊີໂນ ລາວ", mEn: "Sino Lao", v: 280 },
      { m: "ລາວ ໂກນ", mEn: "Lao Gold", v: 210 },
      { m: "ລ້ານຊ້າງ", mEn: "Lane Xang", v: 120 },
      { m: "ອື່ນໆ", mEn: "Others", v: 193 },
    ];

    return { PIE_DATA, BAR_DATA, ROWS: workersDb };
  }

  static async getLaborSummary() {
    // 1. Fetch Company Profiles
    const companiesDb = await db.select().from(companiesTable);
    const COMPANY_PROFILES = companiesDb.map(c => ({
      name: c.nameLao,
      areaHa: Number(c.area) || 0,
      transportTons: 0,
    }));

    // 2. Fetch Labor List from DB
    const employeesDb = await db
      .select({
        id: employeesTable.id,
        name: employeesTable.firstName,
        lastName: employeesTable.lastName,
        nationality: employeesTable.nationality,
        category: employeesTable.category,
        subType: employeesTable.subType,
        role: employeesTable.role,
        position: employeesTable.position,
        salaryAmount: employeesTable.salaryAmount,
        currency: employeesTable.currency,
        verifyStatus: employeesTable.verifyStatus,
        companyName: companiesTable.nameLao,
      })
      .from(employeesTable)
      .leftJoin(companiesTable, eq(employeesTable.companyId, companiesTable.id));

    const LABOR_LIST = employeesDb.map(e => ({
      id: e.id,
      name: `${e.name} ${e.lastName}`,
      nationality: e.nationality,
      category: e.category,
      subType: e.subType,
      role: e.role,
      company: e.companyName,
      position: e.position,
      salaryAmount: Number(e.salaryAmount) || 0,
      currency: e.currency,
      verifyStatus: e.verifyStatus,
    }));

    return { COMPANY_PROFILES, LABOR_LIST };
  }
}
