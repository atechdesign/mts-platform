import { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { taxAssessmentsTable, companiesTable } from "../db/schema";

export class TaxController {
  static async getTaxOverview(_req: Request, res: Response) {
    try {
      // Plain select + manual leftJoin — using db.query.X.findMany({with}) was
      // failing because the relations weren't registered in the Drizzle schema
      // (so taxAssessmentsTable's `company` relation was undefined). A simple
      // join is enough to enrich the rows the dashboard needs.
      const rows = await db
        .select({
          id: taxAssessmentsTable.id,
          taxType: taxAssessmentsTable.taxType,
          assessedAmount: taxAssessmentsTable.assessedAmount,
          paidAmount: taxAssessmentsTable.paidAmount,
          balance: taxAssessmentsTable.balance,
          dueDate: taxAssessmentsTable.dueDate,
          status: taxAssessmentsTable.status,
          companyNameLao: companiesTable.nameLao,
          companyNameEnglish: companiesTable.nameEnglish,
        })
        .from(taxAssessmentsTable)
        .leftJoin(
          companiesTable,
          eq(taxAssessmentsTable.companyId, companiesTable.id),
        )
        .limit(10);

      const TAX_ASSESSMENT_RECORDS = rows.map((r) => ({
        id: r.id,
        company: r.companyNameLao || "Company",
        companyEn: r.companyNameEnglish || "Company En",
        taxType:
          r.taxType === "profit"
            ? "ອາກອນກຳໄລ"
            : r.taxType === "vat"
              ? "ອາກອນມູນຄ່າເພີ່ມ"
              : r.taxType === "income"
                ? "ອາກອນລາຍໄດ້"
                : "ອາກອນສົ່ງອອກ",
        taxTypeEn:
          r.taxType === "profit"
            ? "Profit Tax"
            : r.taxType === "vat"
              ? "VAT"
              : r.taxType === "income"
                ? "Income Tax"
                : "Export Tax",
        assessed: Number(r.assessedAmount) || 0,
        paid: Number(r.paidAmount) || 0,
        balance: Number(r.balance) || 0,
        dueDate: r.dueDate
          ? new Date(r.dueDate).toISOString().split("T")[0]
          : "N/A",
        status: r.status ?? "pending",
      }));

      const KPI_CARDS = [
        { id: "total-tax-revenue", labelLo: "ລາຍຮັບອາກອນລວມ", labelEn: "Total Tax Revenue", value: 45200000, change: "+6.3%", up: true, icon: "DollarSignIcon", color: "bg-[#eef2ff]", iconColor: "text-[#4f46e5]" },
        { id: "profit-tax", labelLo: "ອາກອນກຳໄລ", labelEn: "Profit Tax", value: 18900000, change: "+4.2%", up: true, icon: "ReceiptIcon", color: "bg-[#f0fdf4]", iconColor: "text-[#16a34a]" },
        { id: "income-tax", labelLo: "ອາກອນລາຍໄດ້", labelEn: "Income Tax", value: 11300000, change: "+3.8%", up: true, icon: "FileTextIcon", color: "bg-[#eff6ff]", iconColor: "text-[#2563eb]" },
        { id: "vat", labelLo: "ອາກອນມູນຄ່າເພີ່ມ", labelEn: "VAT", value: 8500000, change: "+5.1%", up: true, icon: "ClipboardListIcon", color: "bg-[#fef3c7]", iconColor: "text-[#d97706]" },
        { id: "export-tax", labelLo: "ອາກອນສົ່ງອອກ", labelEn: "Export Tax", value: 6500000, change: "-2.1%", up: false, icon: "DollarSignIcon", color: "bg-[#fce7f3]", iconColor: "text-[#db2777]" },
        { id: "collection-rate", labelLo: "ອັດຕາການເກັບ", labelEn: "Tax Collection Rate", value: 87.5, change: "+2.3%", up: true, icon: "PercentIcon", color: "bg-[#f0fdf4]", iconColor: "text-[#16a34a]", isPercent: true },
        { id: "overdue-tax", labelLo: "ອາກອນຄ້າງຊຳລະ", labelEn: "Overdue Tax", value: 7800000, change: "+1.5%", up: true, icon: "AlertCircleIcon", color: "bg-[#fef2f2]", iconColor: "text-[#dc2626]" },
        { id: "total-assessments", labelLo: "ການປະເມີນທັງໝົດ", labelEn: "Total Assessments", value: 542, change: "+8.2%", up: true, icon: "ClipboardListIcon", color: "bg-[#f5f3ff]", iconColor: "text-[#7c3aed]" }
      ];

      const TAX_BY_TYPE = [
        { name: "ອາກອນກຳໄລ", nameEn: "Profit Tax", value: 42, color: "#4f46e5" },
        { name: "ອາກອນລາຍໄດ້", nameEn: "Income Tax", value: 25, color: "#7c3aed" },
        { name: "ອາກອນມູນຄ່າເພີ່ມ", nameEn: "VAT", value: 19, color: "#06b6d4" },
        { name: "ອາກອນສົ່ງອອກ", nameEn: "Export Tax", value: 14, color: "#f59e0b" }
      ];

      const MONTHLY_COLLECTION = [
        { month: "ມ.ກ.", monthEn: "Jan", target: 3800000, collected: 3500000 },
        { month: "ກ.ພ.", monthEn: "Feb", target: 3800000, collected: 3700000 },
        { month: "ມີ.ນ.", monthEn: "Mar", target: 3800000, collected: 3200000 },
        { month: "ເມ.ສ.", monthEn: "Apr", target: 3800000, collected: 4100000 },
        { month: "ພ.ພ.", monthEn: "May", target: 3800000, collected: 3600000 },
        { month: "ມິ.ຖ.", monthEn: "Jun", target: 3800000, collected: 4200000 },
        { month: "ກ.ລ.", monthEn: "Jul", target: 3800000, collected: 3400000 },
        { month: "ສ.ຫ.", monthEn: "Aug", target: 3800000, collected: 3900000 },
        { month: "ກ.ຍ.", monthEn: "Sep", target: 3800000, collected: 4000000 },
        { month: "ຕ.ລ.", monthEn: "Oct", target: 3800000, collected: 3550000 },
        { month: "ພ.ຈ.", monthEn: "Nov", target: 3800000, collected: 4100000 },
        { month: "ທ.ວ.", monthEn: "Dec", target: 3800000, collected: 3700000 }
      ];

      const TAX_TREND = [
        { month: "ມ.ກ.", monthEn: "Jan", profitTax: 1500000, incomeTax: 900000, vat: 700000, exportTax: 500000 },
        { month: "ກ.ພ.", monthEn: "Feb", profitTax: 1600000, incomeTax: 950000, vat: 720000, exportTax: 480000 },
        { month: "ມີ.ນ.", monthEn: "Mar", profitTax: 1400000, incomeTax: 850000, vat: 680000, exportTax: 520000 },
        { month: "ເມ.ສ.", monthEn: "Apr", profitTax: 1750000, incomeTax: 1000000, vat: 800000, exportTax: 550000 },
        { month: "ພ.ພ.", monthEn: "May", profitTax: 1550000, incomeTax: 920000, vat: 750000, exportTax: 480000 },
        { month: "ມິ.ຖ.", monthEn: "Jun", profitTax: 1800000, incomeTax: 1050000, vat: 820000, exportTax: 530000 },
        { month: "ກ.ລ.", monthEn: "Jul", profitTax: 1450000, incomeTax: 880000, vat: 690000, exportTax: 460000 },
        { month: "ສ.ຫ.", monthEn: "Aug", profitTax: 1650000, incomeTax: 960000, vat: 780000, exportTax: 510000 },
        { month: "ກ.ຍ.", monthEn: "Sep", profitTax: 1700000, incomeTax: 1000000, vat: 800000, exportTax: 500000 },
        { month: "ຕ.ລ.", monthEn: "Oct", profitTax: 1500000, incomeTax: 900000, vat: 720000, exportTax: 480000 },
        { month: "ພ.ຈ.", monthEn: "Nov", profitTax: 1750000, incomeTax: 1020000, vat: 810000, exportTax: 520000 },
        { month: "ທ.ວ.", monthEn: "Dec", profitTax: 1600000, incomeTax: 950000, vat: 740000, exportTax: 490000 }
      ];

      const TOP_TAXPAYERS = [
        { rank: 1, company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", companyEn: "Lao Gold Co., Ltd", mineral: "ທອງຄຳ", mineralEn: "Gold", taxType: "ອາກອນກຳໄລ", taxTypeEn: "Profit Tax", annualTax: 5400000, status: "excellent" },
        { rank: 2, company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", companyEn: "Phu Bia Mining", mineral: "ທອງແດງ", mineralEn: "Copper", taxType: "ອາກອນກຳໄລ", taxTypeEn: "Profit Tax", annualTax: 4150000, status: "excellent" },
        { rank: 3, company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", companyEn: "Lane Xang Minerals", mineral: "ທອງຄຳ", mineralEn: "Gold", taxType: "ອາກອນລາຍໄດ້", taxTypeEn: "Income Tax", annualTax: 3800000, status: "good" },
        { rank: 4, company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", companyEn: "Sino Lao Mining", mineral: "ເຫຼັກ", mineralEn: "Iron", taxType: "ອາກອນມູນຄ່າເພີ່ມ", taxTypeEn: "VAT", annualTax: 2950000, status: "good" },
        { rank: 5, company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", companyEn: "Lao Minerals Co., Ltd", mineral: "ຖ່ານຫີນ", mineralEn: "Coal", taxType: "ອາກອນສົ່ງອອກ", taxTypeEn: "Export Tax", annualTax: 2100000, status: "warning" }
      ];

      const MINERAL_TAX_DATA = [
        { mineral: "ທອງຄຳ", mineralEn: "Gold", tax: 16800000, color: "#f59e0b" },
        { mineral: "ທອງແດງ", mineralEn: "Copper", tax: 12400000, color: "#ea580c" },
        { mineral: "ຖ່ານຫີນ", mineralEn: "Coal", tax: 8200000, color: "#475569" },
        { mineral: "ເຫຼັກ", mineralEn: "Iron", tax: 5100000, color: "#64748b" },
        { mineral: "ດີບຸກ", mineralEn: "Tin", tax: 2700000, color: "#8b5cf6" }
      ];

      const RECENT_TRANSACTIONS = [
        { id: 1, company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ", mineral: "ທອງຄຳ", amount: 3200000, taxType: "ອາກອນກຳໄລ", status: "paid", time: "2 ຊົ່ວໂມງກ່ອນ" },
        { id: 2, company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ", mineral: "ທອງແດງ", amount: 1950000, taxType: "ອາກອນMVA", status: "paid", time: "4 ຊົ່ວໂມງກ່ອນ" },
        { id: 3, company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ", mineral: "ທອງຄຳ", amount: 2100000, taxType: "ອາກອນກຳໄລ", status: "partial", time: "5 ຊົ່ວໂມງກ່ອນ" },
        { id: 4, company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ", mineral: "ເຫຼັກ", amount: 750000, taxType: "ອາກອນMVA", status: "paid", time: "8 ຊົ່ວໂມງກ່ອນ" },
        { id: 5, company: "ບໍລິສັດ ຫົງສາ ລິກໄນ", mineral: "ຖ່ານຫີນ", amount: 980000, taxType: "ອາກອນສົ່ງອອກ", status: "paid", time: "12 ຊົ່ວໂມງກ່ອນ" },
        { id: 6, company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ", mineral: "ດີບຸກ", amount: 310000, taxType: "ອາກອນMVA", status: "partial", time: "ມື້ວານ" },
        { id: 7, company: "ບໍລິສັດ ສະຫວັນ ແຮ່ທາດ", mineral: "ເຫຼັກ", amount: 450000, taxType: "ອາກອນລາຍໄດ້", status: "overdue", time: "2 ວັນກ່ອນ" },
        { id: 8, company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ", mineral: "ຖ່ານຫີນ", amount: 980000, taxType: "ອາກອນສົ່ງອອກ", status: "paid", time: "3 ວັນກ່ອນ" }
      ];

      res.json({
        success: true,
        data: {
          TAX_ASSESSMENT_RECORDS,
          KPI_CARDS,
          TAX_BY_TYPE,
          MONTHLY_COLLECTION,
          TAX_TREND,
          TOP_TAXPAYERS,
          MINERAL_TAX_DATA,
          RECENT_TRANSACTIONS
        }
      });
    } catch (error: any) {
      console.error("[tax] GET /overview failed:", error?.message ?? error);
      res
        .status(500)
        .json({ error: "Failed to fetch tax overview data", detail: error?.message });
    }
  }
}
