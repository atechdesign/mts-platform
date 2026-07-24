import fs from "fs";
import path from "path";

export interface CompanyInfo {
  tin: string;
  co_nm: string;
  hp_no?: string;
  nat_tp?: string;
  road_nm?: string;
  taxr_fam_nm?: string;
  taxr_gv_nm?: string;
  tel_no?: string;
  unit_no?: string | null;
  busn_opr_stat_tp?: string;
}

export interface FilingDetail {
  acc_cd?: string;
  acc_cd_nm?: string;
  pay_amt?: string;
}

export interface FilingInfo {
  barcd: string;
  filing_type: string;
  tax_category_code: string;
  tax_category_name: string;
  pay_amt: string;
  payment_date: string;
  payment_ref: string;
  detail?: FilingDetail[];
}

export interface SmartTaxEntry {
  instanceid?: string;
  ide_cuo_cod?: string;
  ide_cuo_nam?: string;
  ide_typ_sad?: string;
  ide_reg_ser?: string;
  ide_reg_nbr?: string;
  ide_reg_dat?: string;
  ide_rcp_nbr?: string;
  ide_rcp_dat?: string;
  dec_cod?: string;
  decnam?: string;
  cmp_exp_cod?: string;
  cmp_exp_nam?: string;
  status?: string;
  total?: string;
  exd?: string;
  vat?: string;
  cd?: string;
  [key: string]: unknown;
}

export interface MasterRecord {
  tin: string;
  year: number;
  companyInfo: {
    companyInfo: CompanyInfo[];
    filingInfo: FilingInfo[];
  };
  smartTax: {
    data: SmartTaxEntry[];
  } | null;
  business_type?: string;
}

interface IndexedData {
  records: MasterRecord[];
  byTin: Map<string, MasterRecord[]>;
  byYear: Map<number, MasterRecord[]>;
  byTinYear: Map<string, MasterRecord>;
  loadedAt: number;
}

const DATA_FILES: { year: number; filename: string }[] = [
  { year: 2024, filename: "results_merged_2024_1775037763581.json" },
  { year: 2025, filename: "results_merged_2025_1775037763582.json" },
  { year: 2026, filename: "results_merged_2026_1775037763582.json" },
];

const ASSETS_DIR = path.join(process.cwd(), "..", "..", "attached_assets");

let cache: IndexedData | null = null;
let loading = false;
let loadPromise: Promise<IndexedData> | null = null;

function buildIndex(records: MasterRecord[]): IndexedData {
  const byTin = new Map<string, MasterRecord[]>();
  const byYear = new Map<number, MasterRecord[]>();
  const byTinYear = new Map<string, MasterRecord>();

  for (const record of records) {
    const tin = record.tin;
    const year = Number(record.year);

    if (!byTin.has(tin)) byTin.set(tin, []);
    byTin.get(tin)!.push(record);

    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year)!.push(record);

    byTinYear.set(`${tin}:${year}`, record);
  }

  return { records, byTin, byYear, byTinYear, loadedAt: Date.now() };
}

async function loadData(): Promise<IndexedData> {
  if (loading && loadPromise) return loadPromise;

  loading = true;
  loadPromise = (async () => {
    const allRecords: MasterRecord[] = [];

    for (const { year, filename } of DATA_FILES) {
      const filePath = path.join(ASSETS_DIR, filename);
      if (!fs.existsSync(filePath)) {
        console.warn(`[master-data] Missing data file: ${filePath}`);
        continue;
      }
      try {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed: MasterRecord[] = JSON.parse(raw);
        for (const record of parsed) {
          record.year = year;
          allRecords.push(record);
        }
      } catch (err) {
        console.error("[master-data] Failed to parse file:", err);
      }
    }

    const indexed = buildIndex(allRecords);
    cache = indexed;
    loading = false;
    loadPromise = null;
    console.log("[master-data] Index built");
    return indexed;
  })();

  return loadPromise;
}

export async function getData(): Promise<IndexedData> {
  if (cache) return cache;
  return loadData();
}

export function preloadData(): void {
  loadData().catch((err) =>
    console.error("[master-data] Preload failed:", err),
  );
}
