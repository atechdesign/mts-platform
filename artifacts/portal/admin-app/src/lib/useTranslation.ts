import { useLanguage } from "./useLanguage";

// Translation dictionary for chart/dashboard text
const dictionary: Record<string, { lo: string; en: string }> = {
  // Overview page
  title: { lo: "ພາບລວມທັງໝົດ", en: "Overall Overview" },
  noDataAvailable: { lo: "ບໍ່ມີຂໍ້ມູນ", en: "No data available" },
  // Sales charts
  totalSaleValue: { lo: "ມູນຄ່າການຄ້າທັງໝົດ (USD)", en: "Total Trade Value (USD)" },
  yearToDate: { lo: "ຕັ້ງແຕ່ຕົ້ນປີ", en: "Year to Date" },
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
    lo: "ລາຍຮັບແຍກຕາມແຮ່ທາດ / ໝວດ",
    en: "Revenue Breakdown by Mineral / Category",
  },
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
  "topExportProduct.title": { lo: "ສິນຄ້າສົ່ງອອກສູງສຸດ", en: "Top Export Products" },
  "topExportProduct.total": { lo: "ລວມ", en: "Total" },
  // TopExporter
  "topExporter.title": { lo: "ຜູ້ສົ່ງອອກສູງສຸດ", en: "Top Exporters" },
  "topExporter.valueInUSD": { lo: "ມູນຄ່າ USD", en: "Value in USD" },
  // TopExportByBorder
  "topExportByBorder.title": { lo: "ສົ່ງອອກສູງສຸດຕາມດ່ານ", en: "Top Export by Customs Office" },
  "topExportByBorder.valueInUSD": { lo: "ມູນຄ່າ USD", en: "Value in USD" },
  // TopPaid (penalties)
  "topPaid.title": { lo: "10 ອັນດັບຄ່າປັບໃໝສູງສຸດ", en: "Top 10 Most Penalty Paid" },
  "topPaid.subtitle": { lo: "ຕາມມູນຄ່າທີ່ຈ່າຍ", en: "By Paid Value" },
  "topPaid.legend": { lo: "ຄ່າປັບໃໝທີ່ຈ່າຍ", en: "Paid Penalty" },
  // TopViolation
  "topViolation.title": { lo: "10 ອັນດັບການລະເມີດຫຼັກ", en: "Top 10 Main Violations" },
  "topViolation.subtitle": { lo: "ຕາມຈຳນວນຄະດີ", en: "By Cases" },
  "topViolation.legend": { lo: "ການລະເມີດ", en: "Violations" },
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
