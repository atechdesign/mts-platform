import { pool } from "../db";

/**
 * Map an MTS `calculations` row → `createNaturalResourceBarCode` payload.
 *
 * Many gateway fields are not present in a calculation (export doc no, sale
 * type, buyer, country/border/transport codes…) and several need TaxRIS master
 * codes we don't have yet. The builder derives what it can and reports the rest
 * via `missingFields` (required but empty) + `unknownCodes` (needs a master code
 * / officer choice) so the UI can prompt for them. Officer/dev overrides win.
 */

export interface CalculationRow {
  id: string;
  company: string | null;
  company_tin: string | null;
  mineral: string | null;
  grand_total_numeric: number | string | null;
  created_at: Date | string | null;
  document_number: string | null;
  calculation_year: number | null;
  letter_doc_number: string | null;
  letter_doc_date: Date | string | null;
  cert_doc_number: string | null;
  cert_doc_date: Date | string | null;
  export_checkpoint: string | null;
  transit_country: string | null;
  destination_country: string | null;
  buyer_name: string | null;
  contract_date: Date | string | null;
  hs_code: string | null;
  items: unknown;
}

export interface CalculationItem {
  mineralType?: string;
  mineralLabel?: string;
  quantity?: string | number;
  quantityUnit?: string;
  quality?: string | number;
  moisture?: string | number;
  marketPrice?: string | number;
  totalValue?: string | number;
  unitPrice?: string | number;
  salesValue?: string | number;
  rate?: string | number;
  contractNumber?: string;
}

export interface BarcodeMineralItem {
  MIN_TP: string;
  MIN_WEIG_AMT: string;
  MIN_UNIT: string;
  MIN_WEIG_OUNCES: string;
  MIN_QLT_RATE: string;
  MIN_HMD_RATE: string;
  MIN_UNIT_PRICE: string;
  MIN_SALE_AMT: string;
  MIN_CACUL_RATE: string;
  MIN_PAY_AMT: string;
}

export interface BarcodePayload {
  ACT_CD: string;
  BARCD: string;
  TIN: string;
  EXP_DOC_NO: string;
  EXP_DOC_DD: string;
  MIN_SAL_NO: string;
  MIN_YEAR: string;
  MIN_SAL_TP: string;
  MIN_BY_TIN: string;
  MIN_BY_CO_NM: string;
  MIN_BY_AGMT_NO: string;
  MIN_BY_AGMT_DD: string;
  MIN_EXP_NAT_TP: string;
  MIN_EXP_BORDER: string;
  MIN_TRSPORT_TP: string;
  MIN_TRAIN_ST: string;
  PAY_TP: string;
  CACUL_DOC_NO: string;
  CACUL_DOC_DD: string;
  CUR_TP: string;
  RMK: string;
  MineralList: BarcodeMineralItem[];
}

export interface BarcodePreview {
  payload: BarcodePayload;
  missingFields: string[];
  unknownCodes: string[];
  warnings: string[];
}

/** Top-level fields required by the gateway (Postman ✓). */
const REQUIRED_TOP = [
  "TIN",
  "EXP_DOC_NO",
  "EXP_DOC_DD",
  "MIN_SAL_NO",
  "MIN_YEAR",
  "MIN_SAL_TP",
  "MIN_EXP_NAT_TP",
  "MIN_EXP_BORDER",
  // NOTE: MIN_TRAIN_ST (train station) is intentionally NOT required. It is
  // only meaningful for rail transport, is currently always sent empty, and
  // TaxRIS accepts barcodes without it (e.g. N261090000320, 2026-06-16). Listing
  // it here made every payload report a phantom "missing field", which in turn
  // would block the auto-create-barcode guard for ALL calculations.
  "CACUL_DOC_NO",
  "CACUL_DOC_DD",
  "CUR_TP",
] as const;

/** Fields whose values are TaxRIS master codes we don't have a mapping for yet. */
const UNKNOWN_CODE_TOP = [
  "MIN_SAL_TP",
  "MIN_EXP_NAT_TP",
  "MIN_EXP_BORDER",
  "MIN_TRSPORT_TP",
  "MIN_TRAIN_ST",
  "PAY_TP",
] as const;

function normalizeId(id: string): string {
  return id.startsWith("#") ? id.slice(1) : id;
}

function toStr(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

function toNumStr(value: unknown): string {
  if (value == null || value === "") return "";
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? String(n) : "";
}

/** Money fields are NUMBER(17,2) — gateway expects ≤2 decimals. */
function toMoneyStr(value: unknown): string {
  if (value == null || value === "") return "";
  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n.toFixed(2) : "";
}

function fmtYmd(value: Date | string | null | undefined): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10).replace(/-/g, "");
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10).replace(/-/g, "");
    }
  }
  return "";
}

function parseItems(rawItems: unknown): CalculationItem[] {
  if (Array.isArray(rawItems)) return rawItems as CalculationItem[];
  if (typeof rawItems === "string" && rawItems.trim()) {
    try {
      const parsed = JSON.parse(rawItems) as unknown;
      return Array.isArray(parsed) ? (parsed as CalculationItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function getCalculationRow(
  id: string,
): Promise<CalculationRow | null> {
  const normalized = normalizeId(id);
  const result = await pool.query<CalculationRow>(
    `SELECT id, company, company_tin, mineral, grand_total_numeric, created_at,
            document_number, calculation_year, letter_doc_number, letter_doc_date,
            cert_doc_number, cert_doc_date, export_checkpoint, transit_country,
            destination_country, buyer_name, contract_date, hs_code, items
       FROM calculations
      WHERE id = $1 OR id = $2 OR id = $3
      LIMIT 1`,
    [id, `#${normalized}`, normalized],
  );
  return result.rows[0] ?? null;
}

// ── Master-data code resolution ──────────────────────────────────────────────
// MTS already ships master tables whose codes line up with TaxRIS:
//   mineral_types.code (e.g. "05"=ສັງກະສີ), units.code ("01"=ton),
//   countries.code (ISO "JP"/"CN"), checkpoints.code ("R2C50").
// We resolve as much as the calculation data allows; codes the calc has no data
// for (or that aren't in a master) stay blank for the officer to pick.

export interface MasterMaps {
  mineralTypeByName: Map<string, string>;
  countryByName: Map<string, string>;
  checkpointByName: Map<string, string>;
  unitAliasToCode: Map<string, string>;
}

/** Canonicalize Lao text so ENCODING variants of the same word compare equal,
 *  WITHOUT merging genuinely-different words. Steps: NFC → decompose the sara-am
 *  ◌ຳ (U+0EB3) into ◌ໍ+◌າ → sort the combining marks inside each consonant
 *  cluster (calc free-text often orders tone/vowel differently than the master,
 *  e.g. ນໍ້າ vs ນ້ຳ). Misspellings (ລາຍຕຸຍ vs ລານຕຸ້ຍ) stay DISTINCT — we never
 *  guess a wrong customs code. */
const LAO_COMBINING = /[ັິ-ຼ່-ໍ]/;
function laoCanon(s: string): string {
  const a = [...s.normalize("NFC").replace(/ຳ/g, "ໍາ")];
  const out: string[] = [];
  for (let i = 0; i < a.length; ) {
    out.push(a[i]!);
    const marks: string[] = [];
    let j = i + 1;
    while (j < a.length && LAO_COMBINING.test(a[j]!)) marks.push(a[j++]!);
    marks.sort();
    out.push(...marks);
    i = j;
  }
  return out.join("").normalize("NFC");
}

function norm(value: unknown): string {
  return laoCanon(
    String(value ?? "")
      .trim()
      .toLowerCase(),
  );
}

/** Strip the customs-office prefix from a checkpoint name so a calc that stores
 *  only the place ("ນ້ຳພ້າວ") matches the master's full name
 *  ("ດ່ານພາສີສາກົນນ້ຳພ້າວ"). */
const CHECKPOINT_PREFIX =
  /^(ດ່ານພາສີສາກົນ|ດ່ານສາກົນ|ດ່ານພາສີ|ດ່ານ|ຫ້ອງການພາສີປະຈຳ|ຫ້ອງການພາສີ)\s*/;
function stripCheckpointPrefix(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(CHECKPOINT_PREFIX, "")
    .trim();
}

/** Curated country aliases for free-text variants the master `countries` names
 *  don't cover (mainly PRC abbreviations). canon-keyed at load. */
const COUNTRY_ALIASES: Record<string, string> = {
  "ສປ ຈີນ": "CN", // ສາທາລະນະລັດ ປະຊາຊົນ ຈີນ (PRC)
  "ສປປ ຈີນ": "CN",
  "ສສ ຈີນ": "CN",
  "ສບ ຈີນ": "CN",
  "ສບ ຈີ່ນ": "CN",
  "ສ.ປ.ຈີນ": "CN",
  ປະເທດຈີນ: "CN",
  ໄທ: "TH",
  ປະເທດໄທ: "TH",
  ຫວຽດນາມ: "VN",
  ຫວ່ຽດນາມ: "VN",
  ປະເທດຫວຽດນາມ: "VN",
};

/** Curated checkpoint aliases for free-text typos/abbreviations that
 *  normalization can't safely recover. Each entry maps an EXACT (canon-keyed)
 *  calc value to a master code — every line is a human judgment call about a
 *  real border, so keep it short and auditable. */
const CHECKPOINT_ALIASES: Record<string, string> = {
  ໂສຍ: "R2C20", // ດ່ານພາສີສາກົນນ້ຳໂສຍ (Nam Soy)
  "ດ່ານສາກົນນໍາໂສຍ-ນາແມວ": "R2C20",
  ລາຍຕຸຍ: "R1C60", // ດ່ານພາສີສາກົນລານຕຸ້ຍ (Lan Tui — calc misspells ຍ↔ນ)
  "ດ່ານສາກົນລາຍຕຸຍ": "R1C60",
  "ດ່ານສາກົນນາເພົ້າ-ຈາລໍ": "R3C60", // ດ່ານພາສີສາກົນນາເພົ້າ (Na Phao–Cha Lo)
  "ດ່ານຫາກນພາທົ້າຈາລໍ": "R3C60", // garbled Na Phao–Cha Lo
};

/** Map the calc's English mineral enum (`item.mineralType`, a clean value like
 *  "gold"/"lead"/"tin") to a `mineral_types` master code. Needed because many
 *  master rows store Lao text in `name_en`, so a name-based lookup misses — and
 *  the previous "02" fallback silently tagged every unmatched mineral as Gold.
 *  Only minerals with a confident master row are listed; the rest stay unmapped
 *  (surfaced as a warning) rather than mislabelled. */
const MINERAL_TYPE_ALIASES: Record<string, string> = {
  gold: "02",
  silver: "03",
  copper: "04",
  zinc: "05",
  iron: "07",
  lead: "08", // ແຮ່ກົ່ວ
  tin: "09", // ຊື່ນ
  potash: "20", // ເກືອໂປຕາສ
  gypsum: "23", // ຫີນກາວ
  rare_earth: "30", // ແຮ່ຫາຍາກ
  antimony: "31", // ແຮ່ອັນຕີມອນ
  coal: "16", // ຖ່ານຫີນ
  lignite: "16", // brown coal → ຖ່ານຫີນ
};

/** Default payment type for a newly-created barcode.
 *  Current TaxRIS demo body confirmed by the partner uses "03"; keep this as
 *  the fallback until the full PAY_TP master list is available in MTS. */
const DEFAULT_PAY_TP = "03";

function addName(map: Map<string, string>, name: unknown, code: string): void {
  const key = norm(name);
  if (key && !map.has(key)) map.set(key, code);
}

/** Load MTS master tables into name→code lookup maps. Best-effort — a missing
 *  table just yields an empty map. */
export async function loadMasterMaps(): Promise<MasterMaps> {
  const mineralTypeByName = new Map<string, string>();
  const countryByName = new Map<string, string>();
  const checkpointByName = new Map<string, string>();

  const safe = async (sql: string) => {
    try {
      return (
        await pool.query<{
          code: string;
          name_lao: string | null;
          name_en: string | null;
        }>(sql)
      ).rows;
    } catch {
      return [];
    }
  };

  for (const r of await safe(
    `SELECT code, name_lao, name_en FROM mineral_types`,
  )) {
    addName(mineralTypeByName, r.name_lao, r.code);
    addName(mineralTypeByName, r.name_en, r.code);
  }
  for (const r of await safe(`SELECT code, name_lao, name_en FROM countries`)) {
    addName(countryByName, r.name_lao, r.code);
    addName(countryByName, r.name_en, r.code);
    addName(countryByName, r.code, r.code); // a stored CODE maps to itself
  }
  for (const [alias, code] of Object.entries(COUNTRY_ALIASES)) {
    addName(countryByName, alias, code);
  }
  // Checkpoints: key by the full master name AND by the prefix-stripped place
  // name, so a calc can store either form. Stripped keys that would collide
  // (two checkpoints reduce to the same place) are dropped — never map to a
  // wrong customs code.
  const stripHits = new Map<string, Set<string>>();
  for (const r of await safe(`SELECT code, name_lao FROM checkpoints`)) {
    addName(checkpointByName, r.name_lao, r.code);
    addName(checkpointByName, r.code, r.code); // a stored CODE maps to itself
    const sk = norm(stripCheckpointPrefix(r.name_lao));
    if (sk && sk !== norm(r.name_lao)) {
      (stripHits.get(sk) ?? stripHits.set(sk, new Set()).get(sk)!).add(r.code);
    }
  }
  for (const [sk, codes] of stripHits) {
    if (codes.size === 1 && !checkpointByName.has(sk)) {
      checkpointByName.set(sk, [...codes][0]!);
    }
  }
  for (const [alias, code] of Object.entries(CHECKPOINT_ALIASES)) {
    addName(checkpointByName, alias, code);
  }

  // units.code: 01=ton 02=kg 03=g 04=ounces 05=square — map the calc's unit text.
  const unitAliasToCode = new Map<string, string>([
    ["ton", "01"],
    ["t", "01"],
    ["kg", "02"],
    ["kilogram", "02"],
    ["gram", "03"],
    ["g", "03"],
    ["oz", "04"],
    ["ounce", "04"],
    ["ounces", "04"],
    ["m3", "05"],
    ["square", "05"],
  ]);

  return { mineralTypeByName, countryByName, checkpointByName, unitAliasToCode };
}

/** Auto-generate an export document number from the calc (deterministic). */
function autoExpDocNo(calc: CalculationRow): string {
  const seq = String(calc.document_number ?? "").match(/(\d+)/)?.[1];
  if (seq) return String(parseInt(seq, 10));
  const idDigits = normalizeId(calc.id).match(/(\d+)/)?.[1];
  return idDigits ?? normalizeId(calc.id);
}

/** True when the calc carries any export indicator (→ default MIN_SAL_TP). */
function looksExport(calc: CalculationRow): boolean {
  return Boolean(
    toStr(calc.destination_country) ||
      toStr(calc.transit_country) ||
      toStr(calc.export_checkpoint),
  );
}

/** The exporter TIN to force in demo mode, from TAXRIS_GATEWAY_DEMO_TIN.
 *  Empty string = demo mode OFF (real/prod behaviour). */
export function demoBarcodeTin(): string {
  return process.env["TAXRIS_GATEWAY_DEMO_TIN"]?.trim() || "";
}

/**
 * Demo-mode override for createNaturalResourceBarCode.
 *
 * When `TAXRIS_GATEWAY_DEMO_TIN` is set, every barcode is created against the
 * single exporter TIN that has a registered concession agreement in the TaxRIS
 * gateway. Every other TIN passes `inquireTin` but fails the CREATE with
 * `CD 610 "No Consession Agreement Data List."`, which stalls the demo loop.
 *
 * Real mapped values always win — we only (a) force the TIN and (b) backfill
 * required master-code / numeric fields that dirty calc data left blank, using
 * the partner's proven-good demo defaults, so ANY calculation can mint a barcode
 * end-to-end. NO-OP when the env var is unset.
 *
 * Mutates `payload` in place and is idempotent (preview → sanitize → create all
 * re-apply it).
 */
export function applyDemoBarcodeDefaults(
  payload: Record<string, unknown>,
): void {
  const demoTin = demoBarcodeTin();
  if (!demoTin) return;

  // The only TIN with a concession agreement in the gateway — others → CD 610.
  payload["TIN"] = demoTin;

  const fill = (key: string, fallback: string) => {
    if (!toStr(payload[key])) payload[key] = fallback;
  };
  // Backfill only when the real value is blank (master lookup missed dirty data).
  fill("MIN_EXP_NAT_TP", "CN"); // China — dominant real destination; gateway takes ISO codes
  fill("MIN_EXP_BORDER", "0.00"); // accepted placeholder when the checkpoint can't be mapped
  fill("MIN_TRSPORT_TP", "02");
  fill("MIN_TRAIN_ST", "02");
  fill("PAY_TP", DEFAULT_PAY_TP);
  fill("MIN_BY_CO_NM", "Buyer");
  fill("CACUL_DOC_NO", toStr(payload["EXP_DOC_NO"]) || "1");

  // MIN_SAL_NO MUST be a small number. TaxRIS rejects large values with CD 003
  // (live-verified 2026-06-29: 2/26/5113/65535 → 000, but 20265113/99999999 →
  // 003). Calc contract numbers like "CTR-2026-5113" sanitize to digits
  // "20265113" → too big. Clamp to ≤4 digits (e.g. 20265113 → 5113).
  const salDigits = toStr(payload["MIN_SAL_NO"]).replace(/\D/g, "");
  const salNum = salDigits ? parseInt(salDigits, 10) : 0;
  payload["MIN_SAL_NO"] = String(salNum % 10000 || 1);

  // Minerals: a row with no real pricing (sales-declaration calcs carry qty
  // only) would mint a ₭0 bill. Fill those rows with the partner's proven demo
  // line so the loop produces a real non-zero tax bill. Priced rows keep their
  // real values (only MIN_TP / MIN_UNIT get a fallback when unmapped).
  if (Array.isArray(payload["MineralList"])) {
    payload["MineralList"] = (
      payload["MineralList"] as Array<Record<string, unknown>>
    ).map((m) => {
      const priced =
        Number(toStr(m["MIN_SALE_AMT"]).replace(/,/g, "")) > 0 ||
        Number(toStr(m["MIN_PAY_AMT"]).replace(/,/g, "")) > 0;
      if (priced) {
        return {
          ...m,
          MIN_TP: toStr(m["MIN_TP"]) || "02",
          MIN_UNIT: toStr(m["MIN_UNIT"]) || "01",
          MIN_WEIG_OUNCES: toStr(m["MIN_WEIG_OUNCES"]) || "0",
        };
      }
      return {
        ...m,
        MIN_TP: toStr(m["MIN_TP"]) || "02",
        MIN_UNIT: toStr(m["MIN_UNIT"]) || "01",
        MIN_WEIG_AMT: "50",
        MIN_WEIG_OUNCES: "0",
        MIN_QLT_RATE: "80",
        MIN_HMD_RATE: "2",
        MIN_UNIT_PRICE: "5000000",
        MIN_SALE_AMT: "250000000",
        MIN_CACUL_RATE: "12",
        MIN_PAY_AMT: "30000000",
      };
    });
  }
}

/**
 * Build the barcode payload from a calculation + optional overrides.
 * `overrides` is a partial payload keyed by exact gateway field names; scalar
 * overrides win over derived values. `overrides.mineralDefaults` ({MIN_TP,
 * MIN_UNIT}) fills the unknown per-item master codes for every mineral line.
 */
export function buildBarcodePayload(
  calc: CalculationRow,
  overrides: Record<string, unknown> = {},
  masterMaps?: MasterMaps,
): BarcodePreview {
  const warnings: string[] = [];
  const items = parseItems(calc.items);
  if (items.length === 0) warnings.push("calculation has no mineral items");

  const mineralDefaults =
    (overrides["mineralDefaults"] as Record<string, unknown> | undefined) ?? {};

  const MineralList: BarcodeMineralItem[] = items.map((item) => {
    const mineralName = item.mineralLabel || calc.mineral || item.mineralType;
    const minTp =
      toStr(mineralDefaults["MIN_TP"]) ||
      masterMaps?.mineralTypeByName.get(norm(mineralName)) ||
      MINERAL_TYPE_ALIASES[norm(item.mineralType)] ||
      "";
    if (!minTp && toStr(mineralName)) {
      warnings.push(
        `mineral "${toStr(mineralName)}" ບໍ່ພົບໃນ master mineral_types — MIN_TP fallback`,
      );
    }
    const minUnit =
      toStr(mineralDefaults["MIN_UNIT"]) ||
      masterMaps?.unitAliasToCode.get(norm(item.quantityUnit)) ||
      "";
    if (toStr(item.quantityUnit) && !minUnit) {
      warnings.push(`unit "${toStr(item.quantityUnit)}" ບໍ່ພົບໃນ master units`);
    }
    return {
      MIN_TP: minTp,
      MIN_WEIG_AMT: toNumStr(item.quantity),
      MIN_UNIT: minUnit,
      MIN_WEIG_OUNCES: "0",
      MIN_QLT_RATE: toNumStr(item.quality),
      MIN_HMD_RATE: toNumStr(item.moisture),
      MIN_UNIT_PRICE: toMoneyStr(item.unitPrice ?? item.marketPrice),
      MIN_SALE_AMT: toMoneyStr(item.salesValue),
      MIN_CACUL_RATE: toNumStr(item.rate),
      MIN_PAY_AMT: toMoneyStr(item.totalValue),
    };
  });

  const firstContract = toStr(items[0]?.contractNumber);

  const derived: BarcodePayload = {
    ACT_CD: "C",
    BARCD: "",
    TIN: toStr(calc.company_tin),
    EXP_DOC_NO: toStr(calc.letter_doc_number) || autoExpDocNo(calc),
    EXP_DOC_DD: fmtYmd(calc.letter_doc_date) || fmtYmd(calc.created_at),
    MIN_SAL_NO: firstContract,
    MIN_YEAR: toStr(calc.calculation_year) || fmtYmd(calc.created_at).slice(0, 4),
    MIN_SAL_TP: looksExport(calc) ? "02" : "01",
    MIN_BY_TIN: "",
    MIN_BY_CO_NM: toStr(calc.buyer_name),
    MIN_BY_AGMT_NO: firstContract,
    MIN_BY_AGMT_DD: fmtYmd(calc.contract_date),
    MIN_EXP_NAT_TP:
      masterMaps?.countryByName.get(norm(calc.destination_country)) || "",
    MIN_EXP_BORDER:
      masterMaps?.checkpointByName.get(norm(calc.export_checkpoint)) ||
      masterMaps?.checkpointByName.get(
        norm(stripCheckpointPrefix(calc.export_checkpoint)),
      ) ||
      "",
    MIN_TRSPORT_TP: "",
    MIN_TRAIN_ST: "",
    PAY_TP: DEFAULT_PAY_TP,
    CACUL_DOC_NO: toStr(calc.cert_doc_number) || toStr(calc.document_number),
    CACUL_DOC_DD: fmtYmd(calc.cert_doc_date) || fmtYmd(calc.created_at),
    CUR_TP: "USD",
    RMK: normalizeId(calc.id),
    MineralList,
  };

  // Apply scalar top-level overrides (exact gateway keys only).
  const payload: BarcodePayload = { ...derived };
  for (const key of Object.keys(derived) as (keyof BarcodePayload)[]) {
    if (key === "MineralList") continue;
    const ov = overrides[key];
    if (typeof ov === "string") {
      (payload[key] as string) = ov;
    }
  }
  if (Array.isArray(overrides["MineralList"])) {
    payload.MineralList = overrides["MineralList"] as BarcodeMineralItem[];
  }

  // Demo override (TAXRIS_GATEWAY_DEMO_TIN): force the one TIN that has a
  // concession agreement + backfill blanks so any calc completes the barcode
  // loop. Applied last so it wins over derived/override values; NO-OP in prod.
  applyDemoBarcodeDefaults(payload as unknown as Record<string, unknown>);

  // Diagnostics.
  const missingFields: string[] = [];
  for (const key of REQUIRED_TOP) {
    if (!toStr(payload[key])) missingFields.push(key);
  }
  if (payload.MineralList.length === 0) {
    missingFields.push("MineralList");
  }
  payload.MineralList.forEach((m, i) => {
    const req: (keyof BarcodeMineralItem)[] = [
      "MIN_TP",
      "MIN_WEIG_AMT",
      "MIN_UNIT",
      "MIN_QLT_RATE",
      "MIN_HMD_RATE",
      "MIN_UNIT_PRICE",
      "MIN_SALE_AMT",
      "MIN_CACUL_RATE",
      "MIN_PAY_AMT",
    ];
    for (const k of req) {
      if (!toStr(m[k])) missingFields.push(`MineralList[${i}].${k}`);
    }
  });

  const unknownCodes: string[] = [];
  for (const key of UNKNOWN_CODE_TOP) {
    if (!toStr(payload[key as keyof BarcodePayload])) unknownCodes.push(key);
  }
  payload.MineralList.forEach((m, i) => {
    if (!toStr(m.MIN_TP)) unknownCodes.push(`MineralList[${i}].MIN_TP`);
    if (!toStr(m.MIN_UNIT)) unknownCodes.push(`MineralList[${i}].MIN_UNIT`);
  });

  if (toStr(calc.export_checkpoint) && !toStr(payload.MIN_EXP_BORDER)) {
    warnings.push(
      `ດ່ານ "${calc.export_checkpoint}" ບໍ່ພົບໃນ master checkpoints — ເລືອກ MIN_EXP_BORDER ເອງ`,
    );
  }

  return { payload, missingFields, unknownCodes, warnings };
}

/**
 * Sanitize a built barcode payload so the gateway accepts it (server-side mirror
 * of the admin form's `buildSanitizedGatewayPayload`): MIN_TP / MIN_TRAIN_ST
 * default to "02" when blank (else CD 314); id fields MIN_SAL_NO /
 * MIN_BY_AGMT_NO must be alphanumeric and MIN_BY_CO_NM ASCII (Lao text or "/" →
 * CD 003). Placeholders to pass the gateway — real master-code correctness
 * pending. Used by the auto-create-on-workflow-advance path.
 */
export function sanitizeBarcodePayload(
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const ascii = (v: unknown) =>
    String(v ?? "")
      .replace(/[^\x20-\x7E]/g, "")
      .trim();
  const alnum = (v: unknown) => String(v ?? "").replace(/[^A-Za-z0-9]/g, "");
  const mineralList = Array.isArray(raw["MineralList"])
    ? (raw["MineralList"] as Array<Record<string, unknown>>).map((m) => ({
        ...m,
        MIN_TP: String(m?.["MIN_TP"] ?? "").trim() || "02",
      }))
    : raw["MineralList"];
  const payload = {
    ...raw,
    MIN_SAL_NO: alnum(raw["MIN_SAL_NO"]) || "1",
    MIN_BY_AGMT_NO: alnum(raw["MIN_BY_AGMT_NO"]),
    MIN_BY_CO_NM: ascii(raw["MIN_BY_CO_NM"]),
    MIN_TRAIN_ST: String(raw["MIN_TRAIN_ST"] ?? "").trim() || "02",
    MineralList: mineralList,
  };
  applyDemoBarcodeDefaults(payload);
  return payload;
}
