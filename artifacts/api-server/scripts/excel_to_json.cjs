const XLSX = require("xlsx");
const fs = require("fs");
const path = require("path");

const excelDir = path.resolve(__dirname, "../data/excel");
const jsonDir = path.resolve(__dirname, "../data/json");

// Ensure output directory exists
if (!fs.existsSync(jsonDir)) {
  fs.mkdirSync(jsonDir, { recursive: true });
}

const files = fs
  .readdirSync(excelDir)
  .filter((f) => f.endsWith(".xlsx") && !f.startsWith("~"));

if (files.length === 0) {
  console.log("No .xlsx files found in", excelDir);
  process.exit(1);
}

let successCount = 0;
let failCount = 0;

for (const file of files) {
  const filePath = path.join(excelDir, file);
  const baseName = path.basename(file, ".xlsx");
  const outputPath = path.join(jsonDir, `${baseName}.json`);

  try {
    console.log(`\nProcessing: ${file}`);
    const workbook = XLSX.readFile(filePath, {
      cellDates: true,
      cellNF: false,
      cellText: false,
    });

    // We will aggregate all sheets or we can just convert the first sheet
    // depending on the case. It's safer to output an object with sheet names as keys
    const result = {};

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      // Convert sheet to JSON array
      const data = XLSX.utils.sheet_to_json(sheet, {
        defval: null, // use null for empty cells
        raw: false, // use formatted text for numbers/dates where applicable formatting exists
        dateNF: "yyyy-mm-dd",
      });
      result[sheetName] = data;
      console.log(`  Sheet "${sheetName}": ${data.length} rows`);
    }

    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), "utf-8");
    console.log(`  ✅ Saved → ${outputPath}`);
    successCount++;
  } catch (err) {
    console.error(`  ❌ Error processing ${file}:`, err.message);
    failCount++;
  }
}

console.log(`\n=============================`);
console.log(`Done! ${successCount} succeeded, ${failCount} failed.`);
