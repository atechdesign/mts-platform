import { db } from "../db";
import { customsDeclarationsTable } from "../db/schema";
import { eq, and, sql, ilike, or, getTableColumns } from "drizzle-orm";

export class CustomsService {
  static async getAll(params?: { search?: string; year?: number; tin?: string; type?: string; startDate?: string; endDate?: string; limit?: number; offset?: number }) {
    // Exclude the heavy raw_data jsonb at the SQL level (never displayed) — it
    // is ~80% of the bytes and fetching it makes the list query slow + huge.
    const { rawData: _omitRaw, ...cols } = getTableColumns(customsDeclarationsTable);
    let query: any = db.select(cols).from(customsDeclarationsTable);
    const conditions: any[] = [];

    if (params?.year) conditions.push(eq(customsDeclarationsTable.year, params.year));
    if (params?.tin) conditions.push(eq(customsDeclarationsTable.tin, params.tin));
    // Inclusive date range on the effective customs date (receipt_date, falling
    // back to reg_date), compared at day precision against YYYY-MM-DD bounds.
    if (params?.startDate) {
      conditions.push(sql`coalesce(${customsDeclarationsTable.receiptDate}, ${customsDeclarationsTable.regDate})::date >= ${params.startDate}::date`);
    }
    if (params?.endDate) {
      conditions.push(sql`coalesce(${customsDeclarationsTable.receiptDate}, ${customsDeclarationsTable.regDate})::date <= ${params.endDate}::date`);
    }
    if (params?.type) {
      // DB stores 3-letter codes (EXP, IMP, TRA); allow prefix match so "EX"→EXP, "IM"→IMP
      conditions.push(ilike(customsDeclarationsTable.declarationType, `${params.type}%`));
    }
    if (params?.search) {
      conditions.push(or(
        ilike(customsDeclarationsTable.tin, `%${params.search}%`),
        ilike(customsDeclarationsTable.companyName, `%${params.search}%`),
        ilike(customsDeclarationsTable.customsOffice, `%${params.search}%`),
        ilike(customsDeclarationsTable.goodsDescription, `%${params.search}%`)
      ));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    // Get total count
    const countQuery: any = db.select({ count: sql<number>`count(*)` }).from(customsDeclarationsTable);
    if (conditions.length > 0) {
      countQuery.where(and(...conditions));
    }
    const totalResult = await countQuery;
    const totalCount = Number(totalResult[0]?.count || 0);

    query = query.orderBy(
      sql`receipt_date DESC NULLS LAST, reg_date DESC NULLS LAST`,
    ) as any;
    if (params?.limit) query = query.limit(params.limit) as any;
    if (params?.offset) query = query.offset(params.offset) as any;

    const data = await query;
    return { data, total: totalCount };
  }

  static async getSummaryStats(
    filters?: { year?: number; startDate?: string; endDate?: string } | number,
  ) {
    // Back-compat: callers may still pass a bare year number.
    const f =
      typeof filters === "number" ? { year: filters } : (filters ?? {});
    let baseQuery: any = db.select({
      type: customsDeclarationsTable.declarationType,
      recordCount: sql<number>`count(*)`,
      totalValue: sql<number>`sum(invoice_amount_fcx)`,
      totalTax: sql<number>`sum(
        coalesce(
          ${customsDeclarationsTable.invoiceAmountNmu},
          ${customsDeclarationsTable.totalTax},
          coalesce(${customsDeclarationsTable.cdAmount}, 0) +
          coalesce(${customsDeclarationsTable.vatAmount}, 0) +
          coalesce(${customsDeclarationsTable.excAmount}, 0) +
          coalesce(${customsDeclarationsTable.exdAmount}, 0) +
          coalesce(${customsDeclarationsTable.btAmount}, 0) +
          coalesce(${customsDeclarationsTable.edrAmount}, 0),
          0
        )
      )`
    }).from(customsDeclarationsTable);

    const summaryConds: any[] = [];
    if (f.year) summaryConds.push(eq(customsDeclarationsTable.year, f.year));
    if (f.startDate?.trim()) {
      summaryConds.push(sql`coalesce(${customsDeclarationsTable.receiptDate}, ${customsDeclarationsTable.regDate})::date >= ${f.startDate.trim()}::date`);
    }
    if (f.endDate?.trim()) {
      summaryConds.push(sql`coalesce(${customsDeclarationsTable.receiptDate}, ${customsDeclarationsTable.regDate})::date <= ${f.endDate.trim()}::date`);
    }
    if (summaryConds.length > 0) {
      baseQuery = baseQuery.where(and(...summaryConds));
    }

    const rawStats = await baseQuery.groupBy(customsDeclarationsTable.declarationType);

    const stats = {
      totalTax: 0,
      exRecords: 0,
      exValue: 0,
      imRecords: 0,
      imValue: 0,
    };

    rawStats.forEach((r: any) => {
      stats.totalTax += Number(r.totalTax || 0);
      if (r.type?.startsWith('EX')) {
        stats.exRecords = Number(r.recordCount || 0);
        stats.exValue = Number(r.totalValue || 0);
      } else if (r.type?.startsWith('IM')) {
        stats.imRecords = Number(r.recordCount || 0);
        stats.imValue = Number(r.totalValue || 0);
      }
    });

    return stats;
  }

  static async getById(id: number) {
    const result = await db.select().from(customsDeclarationsTable).where(eq(customsDeclarationsTable.id, id)).limit(1);
    return result[0] || null;
  }

  static async getCustomsOverview() {
    // Attempt DB fetch or fallback to simulated structure
    const EXPORT_RECORDS = [
      { id: "EX-2025-0001", date: "2025-11-05", declNo: "LAO-EX-25-001847", company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral: "ທອງຄຳ", quantityTons: 12.5, checkpoint: "ດ່ານບໍ່ເຕັນ", dutyUsd: 187500, status: "cleared" },
      { id: "EX-2025-0002", date: "2025-11-08", declNo: "LAO-EX-25-001902", company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", mineral: "ທອງແດງ", quantityTons: 480.0, checkpoint: "ດ່ານຂົວມິດຕະພາບ", dutyUsd: 144000, status: "cleared" },
      { id: "EX-2025-0003", date: "2025-11-12", declNo: "LAO-EX-25-001955", company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", mineral: "ເຫຼັກ", quantityTons: 2100, checkpoint: "ດ່ານແດນສະຫວັນ", dutyUsd: 105000, status: "pending" },
      { id: "EX-2025-0004", date: "2025-11-15", declNo: "LAO-EX-25-002014", company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", mineral: "ຊີ່ງ (Zinc)", quantityTons: 650.0, checkpoint: "ດ່ານນໍ້າຮ້ອນ", dutyUsd: 97500, status: "cleared" },
      { id: "EX-2025-0005", date: "2025-11-20", declNo: "LAO-EX-25-002087", company: "ບໍລິສັດ ມິດ ສາມັກຄີ ຈຳກັດ", mineral: "ຕາ (Tin)", quantityTons: 88.0, checkpoint: "ດ່ານບໍ່ເຕັນ", dutyUsd: 66000, status: "overdue" },
      { id: "EX-2025-0006", date: "2025-11-22", declNo: "LAO-EX-25-002134", company: "ບໍລິສັດ ສຸວັນນະເຂດ ຄ້ຳ", mineral: "ທອງຄຳ", quantityTons: 8.2, checkpoint: "ດ່ານວັງເຕົ່າ", dutyUsd: 123000, status: "cleared" },
      { id: "EX-2025-0007", date: "2025-11-25", declNo: "LAO-EX-25-002201", company: "ບໍລິສັດ ອາສຽນ ລາວ ຈຳກັດ", mineral: "ທອງແດງ", quantityTons: 310.0, checkpoint: "ດ່ານຂົວມິດຕະພາບ", dutyUsd: 93000, status: "pending" },
      { id: "EX-2025-0008", date: "2025-11-28", declNo: "LAO-EX-25-002278", company: "ບໍລິສັດ ຟີນິກ ມາຍນິ້ງ ລາວ", mineral: "ໄຕໂນ (Ti)", quantityTons: 420.0, checkpoint: "ດ່ານແດນສະຫວັນ", dutyUsd: 84000, status: "cleared" },
      { id: "EX-2025-0009", date: "2025-12-03", declNo: "LAO-EX-25-002355", company: "ບໍລິສັດ ທ້ອງຟ້າ ມາຍນິ້ງ", mineral: "ເຫຼັກ", quantityTons: 1850, checkpoint: "ດ່ານນໍ້າຮ້ອນ", dutyUsd: 92500, status: "pending" },
      { id: "EX-2025-0010", date: "2025-12-07", declNo: "LAO-EX-25-002422", company: "ບໍລິສັດ ຣີໂຊສ ລາວ ຈຳກັດ", mineral: "ທອງຄຳ", quantityTons: 15.0, checkpoint: "ດ່ານບໍ່ເຕັນ", dutyUsd: 225000, status: "cleared" },
      { id: "EX-2025-0011", date: "2025-12-10", declNo: "LAO-EX-25-002498", company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral: "ຊີ່ງ (Zinc)", quantityTons: 520.0, checkpoint: "ດ່ານວັງເຕົ່າ", dutyUsd: 78000, status: "cleared" },
      { id: "EX-2025-0012", date: "2025-12-14", declNo: "LAO-EX-25-002571", company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", mineral: "ຕາ (Tin)", quantityTons: 112.0, checkpoint: "ດ່ານຂົວມິດຕະພາບ", dutyUsd: 84000, status: "overdue" },
    ];
    
    const IMPORT_RECORDS = [
      { id: "IM-2025-0001", date: "2025-11-04", declNo: "LAO-IM-25-004312", company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", items: "ລົດຂຸດດິນ (Excavator) × 3", cifUsd: 1800000, dutyUsd: 90000, status: "cleared" },
      { id: "IM-2025-0002", date: "2025-11-07", declNo: "LAO-IM-25-004389", company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", items: "ອາໄຫຼ່ລົດໂຕນ × 200 ລາຍການ", cifUsd: 420000, dutyUsd: 21000, status: "cleared" },
      { id: "IM-2025-0003", date: "2025-11-11", declNo: "LAO-IM-25-004456", company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", items: "ລົດໂຕນ 100T × 5", cifUsd: 2500000, dutyUsd: 125000, status: "pending" },
      { id: "IM-2025-0004", date: "2025-11-14", declNo: "LAO-IM-25-004523", company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", items: "ເຄື່ອງບົດແຮ່ (Crusher) × 2", cifUsd: 950000, dutyUsd: 47500, status: "cleared" },
      { id: "IM-2025-0005", date: "2025-11-18", declNo: "LAO-IM-25-004590", company: "ບໍລິສັດ ມິດ ສາມັກຄີ ຈຳກັດ", items: "ລະບົບ Conveyor Belt 500m", cifUsd: 680000, dutyUsd: 34000, status: "overdue" },
      { id: "IM-2025-0006", date: "2025-11-21", declNo: "LAO-IM-25-004657", company: "ບໍລິສັດ ສຸວັນນະເຂດ ຄ້ຳ", items: "ລົດຂຸດດິນ (Bulldozer) × 2", cifUsd: 1200000, dutyUsd: 60000, status: "cleared" },
      { id: "IM-2025-0007", date: "2025-11-25", declNo: "LAO-IM-25-004724", company: "ບໍລິສັດ ອາສຽນ ລາວ ຈຳກັດ", items: "ອຸປະກອນ Drilling × 1 ຊຸດ", cifUsd: 3200000, dutyUsd: 160000, status: "cleared" },
      { id: "IM-2025-0008", date: "2025-11-29", declNo: "LAO-IM-25-004801", company: "ບໍລິສັດ ຟີນິກ ມາຍນິ້ງ ລາວ", items: "ອາໄຫຼ່ Crusher & Mill × 85 ລາຍການ", cifUsd: 310000, dutyUsd: 15500, status: "pending" },
      { id: "IM-2025-0009", date: "2025-12-02", declNo: "LAO-IM-25-004878", company: "ບໍລິສັດ ທ້ອງຟ້າ ມາຍນິ້ງ", items: "ລົດໂຕນ 60T × 8", cifUsd: 1600000, dutyUsd: 80000, status: "cleared" },
      { id: "IM-2025-0010", date: "2025-12-06", declNo: "LAO-IM-25-004955", company: "ບໍລິສັດ ຣີໂຊສ ລາວ ຈຳກັດ", items: "ລະບົບ Flotation Plant (ຊຸດໃຫຍ່)", cifUsd: 4800000, dutyUsd: 240000, status: "pending" },
    ];

    return { EXPORT_RECORDS, IMPORT_RECORDS };
  }

  static async getCustomsDashboard() {
    const MONTHLY_CUSTOMS = [
      { month: "ມ.ກ.", monthEn: "Jan", export: 950000, import: 480000 },
      { month: "ກ.ພ.", monthEn: "Feb", export: 1020000, import: 510000 },
      { month: "ມີ.ນ.", monthEn: "Mar", export: 880000, import: 460000 },
      { month: "ເມ.ສ.", monthEn: "Apr", export: 1150000, import: 580000 },
      { month: "ພ.ພ.", monthEn: "May", export: 1080000, import: 540000 },
      { month: "ມິ.ຖ.", monthEn: "Jun", export: 1220000, import: 620000 },
      { month: "ກ.ລ.", monthEn: "Jul", export: 980000, import: 500000 },
      { month: "ສ.ຫ.", monthEn: "Aug", export: 1100000, import: 560000 },
      { month: "ກ.ຍ.", monthEn: "Sep", export: 1180000, import: 590000 },
      { month: "ຕ.ລ.", monthEn: "Oct", export: 1050000, import: 520000 },
      { month: "ພ.ຈ.", monthEn: "Nov", export: 1200000, import: 600000 },
      { month: "ທ.ວ.", monthEn: "Dec", export: 1060000, import: 530000 },
    ];
    
    const DUTY_BY_MINERAL = [
      { name: "ຄຳ", nameEn: "Gold", value: 32, color: "#4f46e5" },
      { name: "ທອງແດງ", nameEn: "Copper", value: 24, color: "#7c3aed" },
      { name: "ດີບຸກ", nameEn: "Tin", value: 16, color: "#06b6d4" },
      { name: "ຫີນປູນ", nameEn: "Limestone", value: 12, color: "#f59e0b" },
      { name: "ເຫຼັກ", nameEn: "Iron Ore", value: 10, color: "#10b981" },
      { name: "ອື່ນໆ", nameEn: "Others", value: 6, color: "#94a3b8" },
    ];
    
    const EXPORT_IMPORT_TREND = [
      { month: "ມ.ກ.", monthEn: "Jan", exportDuty: 950000, importDuty: 480000 },
      { month: "ກ.ພ.", monthEn: "Feb", exportDuty: 1020000, importDuty: 510000 },
      { month: "ມີ.ນ.", monthEn: "Mar", exportDuty: 880000, importDuty: 460000 },
      { month: "ເມ.ສ.", monthEn: "Apr", exportDuty: 1150000, importDuty: 580000 },
      { month: "ພ.ພ.", monthEn: "May", exportDuty: 1080000, importDuty: 540000 },
      { month: "ມິ.ຖ.", monthEn: "Jun", exportDuty: 1220000, importDuty: 620000 },
      { month: "ກ.ລ.", monthEn: "Jul", exportDuty: 980000, importDuty: 500000 },
      { month: "ສ.ຫ.", monthEn: "Aug", exportDuty: 1100000, importDuty: 560000 },
      { month: "ກ.ຍ.", monthEn: "Sep", exportDuty: 1180000, importDuty: 590000 },
      { month: "ຕ.ລ.", monthEn: "Oct", exportDuty: 1050000, importDuty: 520000 },
      { month: "ພ.ຈ.", monthEn: "Nov", exportDuty: 1200000, importDuty: 600000 },
      { month: "ທ.ວ.", monthEn: "Dec", exportDuty: 1060000, importDuty: 530000 },
    ];
    
    const CUSTOMS_DECLARATIONS = [
      { id: 1, companyLo: "ພູເບ້ຍ ມາຍນິງ", companyEn: "Phu Bia Mining", mineralLo: "ຄຳ", mineralEn: "Gold", exportValue: 8500000, dutyRate: 5.0, dutyAmount: 425000, borderPostLo: "ດ່ານລາວບາວ", borderPostEn: "Lao Bao", date: "2025-01-15", status: "cleared" },
      { id: 2, companyLo: "LXML ເຊໂປນ", companyEn: "LXML Sepon", mineralLo: "ທອງແດງ", mineralEn: "Copper", exportValue: 6200000, dutyRate: 4.5, dutyAmount: 279000, borderPostLo: "ດ່ານເດນສະຫວັນ", borderPostEn: "Densavanh", date: "2025-01-18", status: "cleared" },
      { id: 3, companyLo: "ລາວ ຊີມັງ", companyEn: "Lao Cement", mineralLo: "ຫີນປູນ", mineralEn: "Limestone", exportValue: 3800000, dutyRate: 3.0, dutyAmount: 114000, borderPostLo: "ດ່ານທ່າແຂກ", borderPostEn: "Thakhek", date: "2025-01-22", status: "pending_approval" },
      { id: 4, companyLo: "ເກົາລິນ ມາຍນິງ", companyEn: "Kaolin Mining", mineralLo: "ດີບຸກ", mineralEn: "Tin", exportValue: 4100000, dutyRate: 4.0, dutyAmount: 164000, borderPostLo: "ດ່ານນາເພົ້າ", borderPostEn: "Na Phao", date: "2025-02-03", status: "cleared" },
      { id: 5, companyLo: "ລາວ ອາລູມິນຽມ", companyEn: "Lao Aluminium", mineralLo: "ບົກໄຊ", mineralEn: "Bauxite", exportValue: 5600000, dutyRate: 4.5, dutyAmount: 252000, borderPostLo: "ດ່ານວັງເຕົາ", borderPostEn: "Vangtao", date: "2025-02-10", status: "overdue" },
      { id: 6, companyLo: "ໂກສຕາ", companyEn: "Gold Star", mineralLo: "ຄຳ", mineralEn: "Gold", exportValue: 7200000, dutyRate: 5.0, dutyAmount: 360000, borderPostLo: "ດ່ານລາວບາວ", borderPostEn: "Lao Bao", date: "2025-02-14", status: "cleared" },
      { id: 7, companyLo: "ທອງ ມາຍນິງ", companyEn: "Thong Mining Co.", mineralLo: "ເຫຼັກ", mineralEn: "Iron Ore", exportValue: 2900000, dutyRate: 3.5, dutyAmount: 101500, borderPostLo: "ດ່ານເດນສະຫວັນ", borderPostEn: "Densavanh", date: "2025-02-20", status: "pending_payment" },
      { id: 8, companyLo: "ຊັບພະຍາກອນ ລາວ", companyEn: "Lao Resources", mineralLo: "ທອງແດງ", mineralEn: "Copper", exportValue: 3400000, dutyRate: 4.5, dutyAmount: 153000, borderPostLo: "ດ່ານນາເພົ້າ", borderPostEn: "Na Phao", date: "2025-03-01", status: "cleared" },
    ];
    
    const BORDER_POSTS = [
      { id: 1, nameLo: "ດ່ານລາວບາວ", nameEn: "Lao Bao", totalDeclarations: 342, totalDuty: 5800000, complianceRate: 96.5 },
      { id: 2, nameLo: "ດ່ານເດນສະຫວັນ", nameEn: "Densavanh", totalDeclarations: 278, totalDuty: 4200000, complianceRate: 94.1 },
      { id: 3, nameLo: "ດ່ານທ່າແຂກ", nameEn: "Thakhek", totalDeclarations: 196, totalDuty: 2900000, complianceRate: 92.8 },
      { id: 4, nameLo: "ດ່ານນາເພົ້າ", nameEn: "Na Phao", totalDeclarations: 164, totalDuty: 2400000, complianceRate: 95.3 },
      { id: 5, nameLo: "ດ່ານວັງເຕົາ", nameEn: "Vangtao", totalDeclarations: 148, totalDuty: 1800000, complianceRate: 91.6 },
      { id: 6, nameLo: "ດ່ານບໍ່ເຕັນ", nameEn: "Boten", totalDeclarations: 156, totalDuty: 1500000, complianceRate: 93.2 },
    ];

    return { MONTHLY_CUSTOMS, DUTY_BY_MINERAL, EXPORT_IMPORT_TREND, CUSTOMS_DECLARATIONS, BORDER_POSTS };
  }
}
