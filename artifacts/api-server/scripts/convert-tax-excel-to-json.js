/**
 * convert-tax-excel-to-json.js
 *
 * Reads all 4 ອາກອນ Excel files, converts each sheet (2024/2025/2026)
 * to records matching the existing ອາກອນ.json structure, adds:
 *   - taxCategory  : e.g. "ອາກອນກຳໄລ"
 *   - taxYear      : e.g. "2026"
 *
 * Then replaces the content of data/json/ອາກອນ.json with:
 * {
 *   "Tax2026": [...],   <- from Tax2026 sheet of all 4 files
 *   "Tax2025": [...],   <- from Tax2025 sheet of all 4 files
 *   "Tax2024": [...],   <- from Tax2024 sheet of all 4 files
 *   "TaxAll":  [...],   <- all records combined
 * }
 */

import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const EXCEL_DIR = path.join(ROOT, "data", "excel", "ອາກອນ");
const OUTPUT_FILE = path.join(ROOT, "data", "json", "ອາກອນ.json");

/** Map each Excel file to its taxCategory label */
const SOURCES = [
  {
    file: "ອາກອນກຳໄລ..xlsx",
    taxCategory: "ອາກອນກຳໄລ",
    taxType: "ອາກອນກຳໄລ",
  },
  {
    file: "ອາກອນເງິນເດືອນ ແລະ ແຮງງານທົ່ວໄປ..xlsx",
    taxCategory: "ອາກອນເງິນເດືອນ ແລະ ແຮງງານທົ່ວໄປ",
    taxType: "ອາກອນເງິນເດືອນ",
  },
  {
    file: "ອາກອນມອບເຫມົາ..xlsx",
    taxCategory: "ອາກອນມອບເຫມົາ",
    taxType: "ອາກອນມອບເຫມົາ",
  },
  {
    file: "ອາກອນມູນຄ່າເພີ່ມ..xlsx",
    taxCategory: "ອາກອນມູນຄ່າເພີ່ມ (VAT)",
    taxType: "ອາກອນມູນຄ່າເພີ່ມ",
  },
];

const YEARS = ["2026", "2025", "2024"];

/**
 * Parse one sheet into records using ExcelJS.
 * Returns an array of row objects.
 */
async function parseSheet(workbook, sheetName, source) {
  const ws = workbook.getWorksheet(sheetName);
  if (!ws) return [];

  const headers = [];
  const raw = [];

  ws.eachRow((row) => {
    raw.push((row.values).slice(1).map((v) => (v !== null && v !== undefined ? String(v).trim() : "")));
  });

  if (raw.length < 2) return [];

  const headerRow = raw[0];
  headerRow.forEach((h) => headers.push(String(h).trim()));

  return raw.slice(1).flatMap((row) => {
    if (row.every((cell) => cell === "" || cell === null || cell === undefined))
      return [];

    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i] !== undefined && row[i] !== null ? String(row[i]).trim() : "";
    });

    return [
      {
        "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)":
          obj["ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)"] || "",
        "ບາໂຄດ": obj["ບາໂຄດ"] || "",
        "ປະເພດການຍື່ນອາກອນ":
          obj["ປະເພດການຍື່ນອາກອນ"] || source.taxType,
        "ລະຫັດໝວດໝູ່ (Category Code)":
          obj["ລະຫັດໝວດໝູ່ (Category Code)"] || "",
        "ຊື່ໝວດໝູ່ (Category Name)":
          obj["ຊື່ໝວດໝູ່ (Category Name)"] || "",
        "ຈຳນວນເງິນຈ່າຍ": obj["ຈຳນວນເງິນຈ່າຍ"] || "0",
        "ວັນທີຈ່າຍອາກອນ": obj["ວັນທີຈ່າຍອາກອນ"] || "",
        "ເລກອ້າງອີງການຈ່າຍ": obj["ເລກອ້າງອີງການຈ່າຍ"] || "",
        "ລະຫັດອາກອນ": obj["ລະຫັດອາກອນ"] || "",
        "ລາຍການອາກອນ (Detail)":
          obj["ລາຍການອາກອນ (Detail)"] || obj["detail"] || "",
        detail: obj["detail"] || null,
        taxCategory: source.taxCategory,
        taxYear: sheetName,
      },
    ];
  });
}

// ─── Main ───────────────────────────────────────────────────────────────────

const byYear = { Tax2026: [], Tax2025: [], Tax2024: [] };

let totalRows = 0;

for (const source of SOURCES) {
  const filePath = path.join(EXCEL_DIR, source.file);

  if (!fs.existsSync(filePath)) {
    console.warn(`⚠️  File not found, skipping: ${source.file}`);
    continue;
  }

  console.log(`\n📂 Processing: ${source.file}`);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  for (const year of YEARS) {
    const key = `Tax${year}`;
    const records = await parseSheet(workbook, year, source);
    byYear[key].push(...records);
    totalRows += records.length;
    console.log(
      `   Sheet ${year}: ${records.length} records  (${source.taxCategory})`
    );
  }
}

const output = {
  ...byYear,
  TaxAll: [...byYear.Tax2026, ...byYear.Tax2025, ...byYear.Tax2024],
};

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf-8");

console.log(`\n✅ Done!`);
console.log(`   Tax2026 : ${byYear.Tax2026.length} records`);
console.log(`   Tax2025 : ${byYear.Tax2025.length} records`);
console.log(`   Tax2024 : ${byYear.Tax2024.length} records`);
console.log(`   TaxAll  : ${output.TaxAll.length} records`);
console.log(`   Output  : ${OUTPUT_FILE}`);
