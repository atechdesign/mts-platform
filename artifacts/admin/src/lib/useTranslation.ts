import { useLanguage } from "./useLanguage";

// Translation dictionary for chart/dashboard text
const dictionary: Record<string, { lo: string; en: string }> = {
  // Overview page
  title: { lo: "ພາບລວມທັງໝົດ", en: "Overall Overview" },
  noDataAvailable: { lo: "ບໍ່ມີຂໍ້ມູນ", en: "No data available" },
  // Sales charts
  totalSaleValue: { lo: "ມູນຄ່າການຄ້າທັງໝົດ (ກີບ)", en: "Total Trade Value (LAK)" },
  yearToDate: { lo: "ຕັ້ງແຕ່ຕົ້ນປີ", en: "Year to Date" },
  tradeValue: { lo: "ມູນຄ່າການຄ້າ", en: "Trade Value" },
  exports: { lo: "ສົ່ງອອກ", en: "Exports" },
  imports: { lo: "ນຳເຂົ້າ", en: "Imports" },
  monthly: { lo: "ລາຍເດືອນ", en: "Monthly" },
  quarterly: { lo: "ລາຍໄຕມາດ", en: "Quarterly" },
  // Domestic sale chart
  "domesticsale.title": { lo: "ມູນຄ່າສົ່ງອອກ vs ນຳເຂົ້າ", en: "Export vs Import Value" },
  "domesticsale.filters.yearToDate": { lo: "ຕັ້ງແຕ່ຕົ້ນປີ", en: "Year to Date" },
  "domesticsale.filters.monthly": { lo: "ລາຍເດືອນ", en: "Monthly" },
  "domesticsale.filters.quarterly": { lo: "ລາຍໄຕມາດ", en: "Quarterly" },
  "domesticsale.chart.exports": { lo: "ສົ່ງອອກ", en: "Exports" },
  "domesticsale.chart.domesticSales": { lo: "ນຳເຂົ້າ", en: "Imports" },
  // ChartTaxesFee
  "chartTaxesFee.title": { lo: "ພາສີ ແລະ ຄ່າທຳນຽມຕາມບໍລິສັດ", en: "Taxes & Fees by Company" },
  "chartTaxesFee.legend.concessions": { lo: "ຄ່າສຳປະທານ", en: "Concession Fee" },
  "chartTaxesFee.legend.naturalResourceFee": { lo: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fee" },
  "chartTaxesFee.legend.otherTaxes": { lo: "ພາສີອື່ນໆ", en: "Other Taxes" },
  "chartTaxesFee.tooltip.concessions": { lo: "ສຳປະທານ", en: "Concessions" },
  "chartTaxesFee.tooltip.naturalResourceFee": { lo: "ຄ່າຊັບພະຍາກອນ", en: "Resource Fee" },
  "chartTaxesFee.tooltip.otherTaxes": { lo: "ພາສີອື່ນໆ", en: "Other Taxes" },
  "chartTaxesFee.tooltip.total": { lo: "ລວມ", en: "Total" },
  "chartTaxesFee.unit": { lo: "ຕື້ (ກີບ)", en: "B (LAK)" },
  // ConcessionFeePayer
  "concessionFeePayer.title": { lo: "ຜູ້ຊຳລະຄ່າສຳປະທານສູງສຸດ", en: "Top Concession Fee Payers" },
  "concessionFeePayer.totalPaid": { lo: "ຊຳລະທັງໝົດ", en: "Total Paid" },
  "concessionFeePayer.valueInUSD": { lo: "ມູນຄ່າ (ກີບ)", en: "Value (LAK)" },
  "concessionFeePayer.filters.allProduct": { lo: "ສິນຄ້າທັງໝົດ", en: "All Products" },
  "concessionFeePayer.filters.concession": { lo: "ສຳປະທານ", en: "Concession" },
  "concessionFeePayer.filters.mining": { lo: "ຂຸດຄົ້ນ", en: "Mining" },
  // MineralMovementCard
  "mineralMovementCard.title": {
    lo: "ປະລິມານລາຍຮັບ ແລະ ການລະເມີດ ແຍກຕາມແຮ່ທາດ",
    en: "Revenue & Violations by Mineral",
  },
  "mineralMovementCard.colMineral": {
    lo: "ປະເພດແຮ່ທາດ",
    en: "Mineral Type",
  },
  "mineralMovementCard.colValue": { lo: "ມູນຄ່າ", en: "Value" },
  "mineralMovementCard.colShare": { lo: "ສັດສ່ວນ", en: "Share" },
  "mineralMovementCard.colRevenue": { lo: "ລາຍຮັບ", en: "Revenue" },
  "mineralMovementCard.colFines": { lo: "ຄ່າປັບໃໝ", en: "Fines" },
  "mineralMovementCard.colGrandTotal": {
    lo: "ລວມມູນຄ່າທັງໝົດ",
    en: "Grand Total",
  },
  "mineralMovementCard.statCombined": {
    lo: "ລວມລາຍຮັບ ແລະ ຄ່າລະເມີດທັງໝົດ",
    en: "Total Revenue & Fines",
  },
  "mineralMovementCard.statRevenueOnly": {
    lo: "ລາຍຮັບຈາກແຮ່ທາດ",
    en: "Revenue from Minerals",
  },
  "mineralMovementCard.statFinesOnly": {
    lo: "ການປັບໄໝຈາກແຮ່ທາດ",
    en: "Fines from Minerals",
  },
  "mineralMovementCard.overviewTitle": {
    lo: "ພາບລວມ",
    en: "Overview",
  },
  "mineralMovementCard.statMinerals": { lo: "ປະເພດແຮ່ທາດ", en: "Minerals" },
  "mineralMovementCard.statRevenue": { lo: "ລາຍຮັບລວມ", en: "Total Revenue" },
  "mineralMovementCard.statTop": { lo: "ສູງສຸດ", en: "Top mineral" },
  "mineralMovementCard.subtitle": {
    lo: "ພາສີ, ຄ່າຊັບພະຍາກອນ, ສຳປະທານ, ຄ່າທຳນຽມ ແລະ ຄ່າປັບໃໝ",
    en: "Taxes, royalty, concession, fees and fines",
  },
  "mineralMovementCard.table.product": {
    lo: "ແຮ່ທາດ / ໝວດ",
    en: "Mineral / Category",
  },
  "mineralMovementCard.table.concession": { lo: "ສຳປະທານ", en: "Concession" },
  "mineralMovementCard.table.royalty": { lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty" },
  "mineralMovementCard.table.taxes": { lo: "ພາສີ", en: "Taxes" },
  "mineralMovementCard.table.total": { lo: "ລວມ", en: "Total" },
  "mineralMovementCard.table.share": { lo: "% ສ່ວນແບ່ງ", en: "% Share" },
  "mineralMovementCard.table.otherRevenue": {
    lo: "ຄ່າທຳນຽມ + ຄ່າປັບໃໝ",
    en: "Fees + Fines",
  },
  // TopExportProduct
  "topExportProduct.title": {
    lo: "ສັດສ່ວນການສົ່ງອອກແຮ່ທາດ",
    en: "Mineral Export Composition",
  },
  "topExportProduct.total": { lo: "ລວມ", en: "Total" },
  "topExportProduct.others": { lo: "ແຮ່ທາດອື່ນໆ", en: "Other Minerals" },
  "topExportProduct.colMineral": { lo: "ປະເພດແຮ່ທາດ", en: "Mineral Type" },
  "topExportProduct.colQuantity": { lo: "ປະລິມານ", en: "Quantity" },
  "topExportProduct.colValue": { lo: "ມູນຄ່າ", en: "Value" },
  "topExportProduct.colShare": { lo: "ສັດສ່ວນ", en: "Share" },
  "topExportProduct.viewAll": {
    lo: "ເບິ່ງລາຍລະອຽດທັງໝົດ",
    en: "View All Transactions",
  },
  "topExportProduct.aiInsight": { lo: "ຂໍ້ສັງເກດ", en: "Insight" },
  // Top obligation payers
  "topObligationPayers.title": {
    lo: "ບໍລິສັດທີ່ເສຍພັນທະຫຼາຍທີ່ສຸດ",
    en: "Highest Obligation Payers",
  },
  "topObligationPayers.legend": {
    lo: "ແຍກສັດສ່ວນຕາມປະເພດພັນທະ (ກີບ)",
    en: "Breakdown by obligation type (LAK)",
  },
  "topObligationPayers.colCompany": {
    lo: "ບໍລິສັດ",
    en: "Company",
  },
  "topObligationPayers.colCustoms": {
    lo: "ພາສີ",
    en: "Customs",
  },
  "topObligationPayers.colTaxes": {
    lo: "ອາກອນ",
    en: "Tax",
  },
  "topObligationPayers.colRoyalty": {
    lo: "ຄ່າຊັບພະຍາກອນ",
    en: "Royalty",
  },
  "topObligationPayers.colFees": {
    lo: "ຄ່າທຳນຽມ",
    en: "Fees",
  },
  "topObligationPayers.colConcession": {
    lo: "ຄ່າສຳປະທານ",
    en: "Concession",
  },
  "topObligationPayers.colFines": {
    lo: "ຄ່າປັບໃໝ",
    en: "Fines",
  },
  "topObligationPayers.colTotal": {
    lo: "ລວມ",
    en: "Total",
  },
  // TopExporter
  "topExporter.title": { lo: "ຜູ້ສົ່ງອອກສູງສຸດ", en: "Top Exporters" },
  "topExporter.valueInLAK": { lo: "ມູນຄ່າ (ກີບ)", en: "Value (LAK)" },
  "topExporter.unregistered": {
    lo: "ບໍ່ມີຂໍ້ມູນບໍລິສັດ",
    en: "Unregistered exporter",
  },
  // TopExportByBorder
  "topExportByBorder.title": { lo: "ສົ່ງອອກສູງສຸດຕາມດ່ານ", en: "Top Export by Customs Office" },
  "topExportByBorder.valueInLAK": { lo: "ມູນຄ່າ (ກີບ)", en: "Value (LAK)" },
  // TopPaid (penalties)
  "topPaid.title": { lo: "10 ອັນດັບຄ່າປັບໃໝສູງສຸດ", en: "Top 10 Most Penalty Paid" },
  "topPaid.subtitle": { lo: "ຕາມມູນຄ່າທີ່ຈ່າຍ", en: "By Paid Value" },
  "topPaid.legend": { lo: "ຄ່າປັບໃໝທີ່ຈ່າຍ", en: "Paid Penalty" },
  // TopViolation
  "topViolation.title": { lo: "10 ອັນດັບການລະເມີດຫຼັກ", en: "Top 10 Main Violations" },
  "topViolation.subtitle": { lo: "ຕາມຈຳນວນຄະດີ", en: "By Cases" },
  "topViolation.legend": { lo: "ການລະເມີດ", en: "Violations" },
  // Year filter
  "filter.year": { lo: "ປີ", en: "Year" },
  "filter.allYears": { lo: "ທຸກປີ", en: "All Years" },
  // Province widget labels
  "province.quantityLabel": { lo: "ປະລິມານ", en: "Quantity" },
  "province.totalRevenue": { lo: "ລາຍຮັບລວມ (ປະລິມານ)", en: "Total Revenue (Quantity)" },
};

// Detects whether a string contains Lao characters
const hasLaoChars = (s: string) =>
  /[຀-໿]/.test(s);

export function useTranslation() {
  const { language } = useLanguage();
  return {
    t: (key: string, fallback?: string) => {
      // 1. Look up in explicit dictionary first
      const entry = dictionary[key];
      if (entry) return entry[language] || entry.lo;
      // 2. If key itself is Lao text, treat key=Lao, fallback=English
      if (hasLaoChars(key)) {
        if (language === "lo") return key;
        if (fallback) return fallback;
        return key;
      }
      // 3. Otherwise return fallback (English) or the key as-is
      return fallback || key;
    },
    currentLanguage: language,
  };
}
