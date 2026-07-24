/**
 * Master Data Reference API
 * ─────────────────────────
 *   /api/master-data/currencies
 *     GET    list (?activeOnly=1, ?search=...)
 *     POST   create   { code, nameLao, nameEn?, displayOrder?, isActive? }
 *     PUT    /:id     same body, partial
 *     DELETE /:id
 *
 *   /api/master-data/activities          (concession-project lifecycle)
 *     GET    list
 *     POST   create   { code, nameLao, nameEn?, category?, description?,
 *                       displayOrder?, isCanonical?, isActive? }
 *     PUT    /:id     same body, partial
 *     DELETE /:id
 *
 *   /api/master-data/stations            (mineral checkpoint stations)
 *     GET    list (?activeOnly=1, ?search=...)
 *     POST   create   { code, nameLao, nameEn?, displayOrder?, isActive? }
 *     PUT    /:id     same body, partial
 *     DELETE /:id
 *
 *   /api/master-data/checkpoints         (customs / border checkpoints)
 *     GET    list (?activeOnly=1, ?search=...)
 *     POST   create   { code, nameLao, nameEn?, displayOrder?, isActive? }
 *     PUT    /:id     same body, partial
 *     DELETE /:id
 *
 * Auth: requireAuth on every endpoint (any authenticated user can read;
 * any authenticated user can mutate — the master-data UI is gov-only,
 * gated client-side via sidebar role visibility).
 *
 * Schema: migrations 0012, 0013, 0014 are the canonical source.
 * ensureSchema() below creates the tables idempotently and seeds them
 * on first request so the routes work even in dev DBs that boot from
 * drizzle push (no migration applied).
 */
import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";

// Seed-file loader. Reads JSON from src/data/ which is committed alongside
// migration 0015. Used by ensureSchema() to populate tables on first request
// when the SQL migration hasn't been applied (e.g. dev DBs that boot from
// drizzle push). Wrapped in try/catch so missing files don't crash boot.
//
// Dev (tsx) runs in ESM so `import.meta.url` works. Production esbuild
// bundles to CJS where `import.meta` is empty and `__dirname` is injected
// as a real global instead. Derive a usable directory in both modes.
const __dirname = (() => {
  // CJS bundle — esbuild injects `__dirname` as a real global.
  if (typeof (globalThis as any).__dirname === "string") {
    return (globalThis as any).__dirname as string;
  }
  // ESM (tsx dev) — fall back to import.meta.url.
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const metaUrl = (import.meta as any)?.url;
    if (typeof metaUrl === "string" && metaUrl.length > 0) {
      return path.dirname(fileURLToPath(metaUrl));
    }
  } catch {
    /* fall through */
  }
  // Last-resort: project root.
  return path.join(process.cwd(), "src", "routes");
})();

function loadSeedJson(name: string): any[] | null {
  // The file lives at src/data/<name>. Depending on whether the code is
  // running via tsx (src/routes/...) or compiled (dist/routes/...), the
  // relative climb is different. Walk a handful of common candidates.
  const candidates = [
    path.join(__dirname, "..", "data", name), // src/routes → src/data
    path.join(__dirname, "..", "..", "src", "data", name), // dist/routes → src/data
    path.join(process.cwd(), "src", "data", name), // cwd at project root
    path.join(process.cwd(), "data", name), // cwd at src/
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, "utf8");
        return JSON.parse(raw);
      }
    } catch (err) {
      console.warn(
        `[master-data-ref] failed reading seed ${name} at ${p}:`,
        err,
      );
    }
  }
  console.warn(
    `[master-data-ref] seed ${name} not found in any of:`,
    candidates,
  );
  return null;
}

type MineralIconSeed = {
  code: string;
  iconKey: string;
  iconColor: string;
  iconBgColor: string;
};

const DEFAULT_MINERAL_ICON: Omit<MineralIconSeed, "code"> = {
  iconKey: "gem",
  iconColor: "#4f46e5",
  iconBgColor: "#eef2ff",
};

function normalizeText(value: unknown, maxLength: number): string {
  return String(value ?? "")
    .trim()
    .slice(0, maxLength);
}

function normalizeIconKey(value: unknown, fallback = DEFAULT_MINERAL_ICON.iconKey): string {
  const raw = normalizeText(value, 64).toLowerCase();
  return /^[a-z0-9-]+$/.test(raw) ? raw : fallback;
}

function normalizeHexColor(value: unknown, fallback: string): string {
  const raw = normalizeText(value, 16);
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : fallback;
}

function loadMineralIconSeedMap(): Map<string, MineralIconSeed> {
  const rows = loadSeedJson("mineral-type-icons-seed.json") as MineralIconSeed[] | null;
  const map = new Map<string, MineralIconSeed>();
  for (const row of rows ?? []) {
    if (!row?.code) continue;
    map.set(String(row.code), {
      code: String(row.code),
      iconKey: normalizeIconKey(row.iconKey),
      iconColor: normalizeHexColor(row.iconColor, DEFAULT_MINERAL_ICON.iconColor),
      iconBgColor: normalizeHexColor(row.iconBgColor, DEFAULT_MINERAL_ICON.iconBgColor),
    });
  }
  return map;
}

function defaultMineralIconForCode(code: string): Omit<MineralIconSeed, "code"> {
  return loadMineralIconSeedMap().get(code) ?? DEFAULT_MINERAL_ICON;
}

const router = Router();
export const masterDataRefRouter = router;

async function ensureSimpleRefColumns(tableName: string): Promise<void> {
  await pool.query(`
    ALTER TABLE ${tableName}
      ADD COLUMN IF NOT EXISTS name_en TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureMineralTypeIconColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE mineral_types
      ADD COLUMN IF NOT EXISTS icon_key TEXT,
      ADD COLUMN IF NOT EXISTS icon_color TEXT,
      ADD COLUMN IF NOT EXISTS icon_bg_color TEXT
  `);
}

async function seedMissingMineralTypeIcons(): Promise<void> {
  const seed = Array.from(loadMineralIconSeedMap().values());
  for (const row of seed) {
    await pool.query(
      `UPDATE mineral_types
          SET icon_key = COALESCE(NULLIF(btrim(icon_key), ''), $2),
              icon_color = COALESCE(NULLIF(btrim(icon_color), ''), $3),
              icon_bg_color = COALESCE(NULLIF(btrim(icon_bg_color), ''), $4),
              updated_at = NOW()
        WHERE code = $1
          AND (
            icon_key IS NULL OR btrim(icon_key) = ''
            OR icon_color IS NULL OR btrim(icon_color) = ''
            OR icon_bg_color IS NULL OR btrim(icon_bg_color) = ''
          )`,
      [row.code, row.iconKey, row.iconColor, row.iconBgColor],
    );
  }
}

async function ensureActivityStageColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE activity_stages
      ADD COLUMN IF NOT EXISTS name_en TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS category TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS is_canonical BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureAddressColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE addresses
      ADD COLUMN IF NOT EXISTS name_en TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS parent_code VARCHAR(16),
      ADD COLUMN IF NOT EXISTS level VARCHAR(16) NOT NULL DEFAULT 'village',
      ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

// ── Lazy schema / seed bootstrap ───────────────────────────────────────
let schemaReady: Promise<void> | null = null;
async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS currencies (
          id             SERIAL PRIMARY KEY,
          code           VARCHAR(16) NOT NULL,
          name_lao       TEXT NOT NULL,
          name_en        TEXT DEFAULT '',
          display_order  INTEGER NOT NULL DEFAULT 0,
          is_active      BOOLEAN NOT NULL DEFAULT TRUE,
          created_at     TIMESTAMP DEFAULT NOW(),
          updated_at     TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureSimpleRefColumns("currencies");
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS currencies_code_uq ON currencies (code)`,
      );
      await pool.query(`
        CREATE TABLE IF NOT EXISTS activity_stages (
          id              SERIAL PRIMARY KEY,
          code            VARCHAR(32) NOT NULL,
          name_lao        TEXT NOT NULL,
          name_en         TEXT DEFAULT '',
          category        TEXT DEFAULT '',
          description     TEXT DEFAULT '',
          display_order   INTEGER NOT NULL DEFAULT 0,
          is_canonical    BOOLEAN NOT NULL DEFAULT FALSE,
          is_active       BOOLEAN NOT NULL DEFAULT TRUE,
          created_at      TIMESTAMP DEFAULT NOW(),
          updated_at      TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureActivityStageColumns();
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS activity_stages_code_uq ON activity_stages (code)`,
      );

      // Seed canonical activity stages.
      const stages: Array<[string, string, string, string, string, number]> = [
        ["ACT001", "ຊອກຄົ້ນ", "Exploration",  "ໄລຍະທີ 1", "ຄົ້ນຫາແຫຼ່ງແຮ່ທາດເບື້ອງຕົ້ນ",     1],
        ["ACT002", "ສຳຫຼວດ", "Survey",       "ໄລຍະທີ 2", "ສຳຫຼວດເພື່ອປະເມີນປະລິມານສຳຮອງ",   2],
        ["ACT003", "ວິພາກ",  "Appraisal",    "ໄລຍະທີ 3", "ວິພາກວິໄຈຄຸນນະພາບ ແລະ ມູນຄ່າ",      3],
        ["ACT004", "ກໍ່ສ້າງ", "Construction", "ໄລຍະທີ 4", "ກໍ່ສ້າງໂຮງງານ ແລະ ໂຄງລ່າງພື້ນຖານ", 4],
        ["ACT005", "ຂຸດຄົ້ນ", "Extraction",   "ໄລຍະທີ 5", "ຂຸດຄົ້ນ-ປຸງແຕ່ງ ແລະ ສົ່ງອອກ",        5],
      ];
      for (const s of stages) {
        await pool.query(
          `INSERT INTO activity_stages
             (code, name_lao, name_en, category, description, display_order, is_canonical, is_active)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,TRUE)
           ON CONFLICT (code) DO NOTHING`,
          s,
        );
      }

      // Seed currencies — only if the table is empty (avoid re-inserting
      // every boot once the user has started editing the list).
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS n FROM currencies`,
      );
      if (Number(rows[0]?.n ?? 0) === 0) {
        const seed: Array<[string, string, string, number]> = [
          ["LAK", "ກີບ", "Kips", 1],
          ["USD", "ໂດລາສະຫະລັດອາເມລິກາ (USD)", "Dollars", 2],
          ["THB", "ບາດ (THB)", "Baht", 3],
          ["EUR", "ຢູໂລ (EUR)", "Euro", 4],
          ["CNY", "ຍວນ ເຣັນມິນບີ (CNY)", "Yuan Renminbi", 5],
          ["GBP", "ປອນ", "Pounds", 6],
          ["VND", "ດົງ (VND)", "Dong", 7],
          ["AUD", "ດອນລາ ໂອດສະຕາລີ", "Dollars", 8],
          ["MYR", "ຣິງກິດ", "Ringgit", 9],
          ["JPY", "ເຢນ", "Yen", 10],
          ["INR", "ຣູປີ", "Rupees", 11],
          ["SGD", "ດອນລາ", "Dollars", 12],
          ["MMK", "ຈັດ", "Kyat", 13],
          ["KHR", "ຣິວ", "Riels", 14],
          ["PHP", "ເປໂຊ", "Pesos", 15],
          ["IDR", "ຣູເປຍ", "Rupiah", 16],
          ["RUB", "ຣູເບິນ", "Rubles", 17],
          ["KRW", "ວອນ", "Won", 18],
          ["CAD", "ດອນລາ", "Dollars", 19],
          ["DKK", "ກຼໍເນີ", "Kroner", 20],
          ["HKD", "ດອນລາ", "Dollars", 21],
          ["SEK", "ກຼໍເນີ", "Kronor", 22],
          ["NOK", "ກຣອນ", "Krone", 23],
          ["ANG", "ໄກເດີ (ຫຼືເອີ້ນວ່າ ໂຟລຣິນ)", "Guilders (also called Florins)", 101],
          ["ARS", "ເປໂຊ", "Pesos", 102],
          ["AWG", "ໄກເດີ (ຫຼືເອີ້ນວ່າ ໂຟລຣິນ)", "Guilders (also called Florins)", 103],
          ["BBD", "ດອນລາ", "Dollars", 104],
          ["BEF", "ຟຼັງ (ຍົກເລີກນຳໃຊ້)", "Francs (obsolete)", 105],
          ["BMD", "ດອນລາ", "Dollars", 106],
          ["BND", "ດອນລາ", "Dollars", 107],
          ["BOB", "ໂບລິເວຍໂນ", "Bolivianos", 108],
          ["BRC", "ກຼູເຊຍໂຣ (ຍົກເລີກນຳໃຊ້)", "Cruzeiros (obsolete)", 109],
          ["BRL", "ຣີອິດສ໌", "Reais", 110],
          ["BSD", "ດອນລາ", "Dollars", 111],
          ["BZD", "ດອນລາ", "Dollars", 112],
          ["CLP", "ເປໂຊ", "Pesos", 113],
          ["COP", "ເປໂຊ", "Pesos", 114],
          ["CRC", "ໂຄລອນ", "Colón", 115],
          ["CUP", "ເປໂຊ", "Pesos", 116],
          ["CYP", "ປອນ", "Pounds", 117],
          ["DOP", "ເປໂຊ", "Pesos", 118],
          ["EGP", "ປອນ", "Pounds", 119],
          ["ESP", "ເປເຊຕາ (ຍົກເລີກນຳໃຊ້)", "Pesetas (obsolete)", 120],
          ["FJD", "ດອນລາ", "Dollars", 121],
          ["FKP", "ປອນ", "Pounds", 122],
          ["FRF", "ຟຼັງ (ຍົກເລີກນຳໃຊ້)", "Francs (obsolete)", 123],
          ["GGP", "ປອນ", "Pounds", 124],
          ["GIP", "ປອນ", "Pounds", 125],
          ["GRD", "ດຼາດຊ໌ແມ", "Drachmae (obsolete)", 126],
          ["GYD", "ດອນລາ", "Dollars", 127],
          ["IEP", "ປຸນ (ຍົກເລີກນຳໃຊ້)", "Punt (obsolete)", 128],
          ["ILS", "ນິວ ຊິເກນ", "New Shekels", 129],
          ["IMP", "ປອນ", "Pounds", 130],
          ["IRR", "ຣຽວ", "Rials", 131],
          ["ITL", "ໄລ (ຍົກເລີກນຳໃຊ້)", "Lire (obsolete)", 132],
          ["JEP", "ປອນ", "Pounds", 133],
          ["JMD", "ດອນລາ", "Dollars", 134],
          ["KPW", "ວອນ", "Won", 135],
          ["KYD", "ດອນລາ", "Dollars", 136],
          ["LBP", "ປອນ", "Pounds", 137],
          ["LKR", "ຣູປີ", "Rupees", 138],
          ["LRD", "ດອນລາ", "Dollars", 139],
          ["LUF", "ຟຼັ່ງ (ຍົກເລີກນຳໃຊ້)", "Francs (obsolete)", 140],
          ["MNT", "ຕຸກຼິກ", "Tugriks", 141],
          ["MTL", "ລິຣິ", "Liri", 142],
          ["MUR", "ຣູປີ", "Rupees", 143],
          ["MXN", "ເປໂຊ", "Pesos", 144],
          ["NAD", "ດອນລາ", "Dollars", 145],
          ["NGN", "ໄນລາ", "Nairas", 146],
          ["NLG", "ໄກເດີ", "Guilders", 147],
          ["NPR", "ຣູປີ", "Rupees", 148],
          ["NZD", "ດອນລາ", "Dollars", 149],
          ["OMR", "ຣຽວ", "Rials", 150],
          ["PEN", "ນູໂວ ໂຊນ", "Nuevos Soles", 151],
          ["PKR", "ຣູປີ", "Rupees", 152],
          ["QAR", "ຣຽວ", "Rials", 153],
          ["SAR", "ຣິຢອນ", "Riyals", 154],
          ["SBD", "ດອນລາ", "Dollars", 155],
          ["SCR", "ຣູປີ", "Rupees", 156],
          ["SHP", "ປອນ", "Pounds", 157],
          ["SRD", "ດອນລາ", "Dollars", 158],
          ["SVC", "ໂຄລອນ", "Colón", 159],
          ["SYP", "ປອນ", "Pounds", 160],
          ["TRL", "ໄລຣາ", "Liras", 161],
          ["TRY", "ນິວ ໄລຣາ", "New Lira", 162],
          ["TTD", "ດອນລາ", "Dollars", 163],
          ["TVD", "ດອນລາ", "Dollars", 164],
          ["TWD", "ນິວດອນລາ", "New Dollars", 165],
          ["UYU", "ເປໂຊ", "Pesos", 166],
          ["VAL", "ໄລ (ຍົກເລີກນຳໃຊ້)", "Lire (obsolete)", 167],
          ["XCD", "ດອນລາ", "Dollars", 168],
          ["XEU", "ຫົວໜ່ວຍເງິນຕາຂອງຢູໂຣ (ຍົກເລີກນຳໃຊ້)", "European Currency Unit (obsolete)", 169],
          ["YER", "ຣຽວ", "Rials", 170],
          ["ZAR", "ແຣນ", "Rand", 171],
          ["ZWD", "ດອນລາ", "Dollars", 172],
        ];
        for (const c of seed) {
          await pool.query(
            `INSERT INTO currencies (code, name_lao, name_en, display_order, is_active)
             VALUES ($1, $2, $3, $4, TRUE)
             ON CONFLICT (code) DO NOTHING`,
            c,
          );
        }
      }

      // Stations table + seed (mirror of migration 0013).
      await pool.query(`
        CREATE TABLE IF NOT EXISTS stations (
          id             SERIAL PRIMARY KEY,
          code           VARCHAR(16) NOT NULL,
          name_lao       TEXT NOT NULL,
          name_en        TEXT DEFAULT '',
          display_order  INTEGER NOT NULL DEFAULT 0,
          is_active      BOOLEAN NOT NULL DEFAULT TRUE,
          created_at     TIMESTAMP DEFAULT NOW(),
          updated_at     TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureSimpleRefColumns("stations");
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS stations_code_uq ON stations (code)`,
      );

      const stationsRowCount = await pool.query(
        `SELECT COUNT(*)::int AS n FROM stations`,
      );
      if (Number(stationsRowCount.rows[0]?.n ?? 0) === 0) {
        const stationSeed: Array<[string, string, string, number]> = [
          ["01", "ສະຖານີນະຄອນຫຼວງວຽງຈັນ", "Vientiane Capital Station", 1],
          ["02", "ສະຖານີໂພນໂຮງ", "PhonHong Station", 2],
          ["03", "ສະຖານີວັງວຽງ", "VangVieng Station", 3],
          ["04", "ສະຖານີຫຼວງພະບາງ", "LuangPraBang Station", 4],
          ["05", "ສະຖານີເມືອງໄຊ", "MeuangXay Station", 5],
          ["06", "ສະຖານີນາເລີຍ", "NaTaer Station", 6],
          ["07", "ສະຖານີບໍ່ເຕນ", "BoTen Station", 7],
        ];
        for (const s of stationSeed) {
          await pool.query(
            `INSERT INTO stations (code, name_lao, name_en, display_order, is_active)
             VALUES ($1, $2, $3, $4, TRUE)
             ON CONFLICT (code) DO NOTHING`,
            s,
          );
        }
      }

      // Checkpoints table + seed (mirror of migration 0014).
      await pool.query(`
        CREATE TABLE IF NOT EXISTS checkpoints (
          id             SERIAL PRIMARY KEY,
          code           VARCHAR(32) NOT NULL,
          name_lao       TEXT NOT NULL,
          name_en        TEXT DEFAULT '',
          display_order  INTEGER NOT NULL DEFAULT 0,
          is_active      BOOLEAN NOT NULL DEFAULT TRUE,
          created_at     TIMESTAMP DEFAULT NOW(),
          updated_at     TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureSimpleRefColumns("checkpoints");
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS checkpoints_code_uq ON checkpoints (code)`,
      );

      const checkpointsRowCount = await pool.query(
        `SELECT COUNT(*)::int AS n FROM checkpoints`,
      );
      if (Number(checkpointsRowCount.rows[0]?.n ?? 0) === 0) {
        const checkpointSeed: Array<[string, string, string, number]> = [
          ["R2C50", "ດ່ານນ້ຳກັ່ນ", "ດ່ານນ້ຳກັ່ນ", 1],
          ["R5C10", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 1", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 1", 2],
          ["R4C30", "ດ່ານພູເກືອ", "ດ່ານພູເກືອ", 3],
          ["R4C20", "ດ່ານພາສີສາກົນໜອງນົກຂຽນ", "ດ່ານພາສີສາກົນໜອງນົກຂຽນ", 4],
          ["R5C30", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 1", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 1", 5],
          ["LAVLP", "ດ່ານພາສີສາກົນສິນຄ້າທ່າບົກທ່ານາແລ້ງ", "ດ່ານພາສີສາກົນສິນຄ້າທ່າບົກທ່ານາແລ້ງ", 6],
          ["R4C50", "ດ່ານພາສີສາກົນ ລະໄລ", "ດ່ານພາສີສາກົນ ລະໄລ", 7],
          ["R4C10", "ດ່ານພາສີສາກົນວັງເຕົ່າ", "ດ່ານພາສີສາກົນວັງເຕົ່າ", 8],
          ["R1C60", "ດ່ານພາສີສາກົນລານຕຸ້ຍ", "ດ່ານພາສີສາກົນລານຕຸ້ຍ", 9],
          ["R2C30", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບນ້ຳເຫືອງ", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບນ້ຳເຫືອງ", 10],
          ["R3C36", "ໜ່ວຍງານຄູ້ມຄອງແລະບໍລິການວຽກງານພາສີ", "ໜ່ວຍງານຄູ້ມຄອງແລະບໍລິການວຽກງານພາສີ", 14],
          ["D10B2", "ພາສີປະຈຳແຂວງ ຫຼວງພະບາງ", "ພາສີປະຈຳແຂວງ ຫຼວງພະບາງ", 15],
          ["R4C60", "ຫ້ອງການພາສີ ປະຈຳທ່າບົກວັງເຕົ່າ", "ຫ້ອງການພາສີ ປະຈຳທ່າບົກວັງເຕົ່າ", 16],
          ["R3C10", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 2", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ 2", 17],
          ["R4C31", "ດ່ານພາສີທ້ອງຖິ່ນດາກຕະອອ໋ກ", "ດ່ານພາສີທ້ອງຖິ່ນດາກຕະອອ໋ກ", 19],
          ["R3C40", "ດ່ານພາສີສາກົນປາກຊັນ", "ດ່ານພາສີສາກົນປາກຊັນ", 20],
          ["R2C70", "ດ່ານພາສີສາກົນປາງມອນ", "ດ່ານພາສີສາກົນປາງມອນ", 21],
          ["R5U30", "ໜ່ວຍງານຂໍ້ມູນຂ່າສານແຜນການແລະບໍລິຫານ", "ໜ່ວຍງານຂໍ້ມູນຂ່າສານແຜນການແລະບໍລິຫານ", 25],
          ["D09B2", "ພາສີປະຈຳແຂວງ ວຽງຈັນ", "ພາສີປະຈຳແຂວງ ວຽງຈັນ", 26],
          ["R1C18", "ເຂດເສດຖະກິດສະເພາະບໍ່ເຕັນແດນງາມ", "ເຂດເສດຖະກິດສະເພາະບໍ່ເຕັນແດນງາມ", 27],
          ["R3C50", "ດ່ານພາສີສາກົນນ້ຳພ້າວ", "ດ່ານພາສີສາກົນນ້ຳພ້າວ", 28],
          ["D09B1", "ພາສີປະຈຳ ນະຄອນຫລວງວຽງຈັນ", "ພາສີປະຈຳ ນະຄອນຫລວງວຽງຈັນ", 29],
          ["R2C20", "ດ່ານພາສີສາກົນນ້ຳໂສຍ", "ດ່ານພາສີສາກົນນ້ຳໂສຍ", 30],
          ["R3C30", "ດ່ານຂົວມິດຕະພາບ III", "ດ່ານຂົວມິດຕະພາບ III", 31],
          ["R5000", "ພາສີເຂດ V", "ພາສີເຂດ V", 32],
          ["R1C50", "ດ່ານພາສີສາກົນສາມຫລ່ຽມຄໍາ", "ດ່ານພາສີສາກົນສາມຫລ່ຽມຄໍາ", 34],
          ["R1C15", "ດ່ານພາສີລານຕູ້ຍ", "ດ່ານພາສີລານຕູ້ຍ", 36],
          ["R2C40", "ດ່ານພາສີສາກົນນ້ຳເງິນ", "ດ່ານພາສີສາກົນນ້ຳເງິນ", 37],
          ["R1C12", "ຈຸງານຊຽງກົກ", "ຈຸງານຊຽງກົກ", 38],
          ["R3C20", "ດ່ານພາສີສາກົນແດນສະຫວັນ", "ດ່ານພາສີສາກົນແດນສະຫວັນ", 40],
          ["R1C20", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ IV", "ດ່ານພາສີສາກົນຂົວມິດຕະພາບ IV", 42],
          ["R3C16", "ເຂດເສດຖະກິດພິເສດສະຫວັນໂລຈິກຕິກສ", "ເຂດເສດຖະກິດພິເສດສະຫວັນໂລຈິກຕິກສ", 43],
          ["R5C20", "ດ່ານສະໜາມບິນວັດໄຕ", "ດ່ານສະໜາມບິນວັດໄຕ", 44],
          ["R5C40", "ຫ້ອງການພາສີເຂດພັດທະນາກວມລວມໄຊເສດຖາ", "ຫ້ອງການພາສີເຂດພັດທະນາກວມລວມໄຊເສດຖາ", 45],
          ["R1C40", "ດ່ານພາສີສາກົນປາງຫົກ", "ດ່ານພາສີສາກົນປາງຫົກ", 46],
          ["R3C60", "ດ່ານພາສີສາກົນນາເພົ້າ", "ດ່ານພາສີສາກົນນາເພົ້າ", 47],
          ["R1C10", "ດ່ານພາສີສາກົນບໍ່ເຕັນ", "ດ່ານພາສີສາກົນບໍ່ເຕັນ", 49],
          ["R2C60", "ດ່ານພາສີສາກົນພູດູ່", "ດ່ານພາສີສາກົນພູດູ່", 54],
          ["R1C30", "ດ່ານບ້ານມອມ", "ດ່ານບ້ານມອມ", 55],
          ["R3000", "ຫ້ອງການພາສີປະຈຳເຂດ III", "ຫ້ອງການພາສີປະຈຳເຂດ III", 56],
          ["R1000", "ພາສີປະຈຳເຂດ I", "ພາສີປະຈຳເຂດ I", 57],
          ["D0500", "ພະແນກແຜນການ ແລະ ຂໍ້ມູນຂ່າວສານ", "ພະແນກແຜນການ ແລະ ຂໍ້ມູນຂ່າວສານ", 60],
        ];
        for (const c of checkpointSeed) {
          await pool.query(
            `INSERT INTO checkpoints (code, name_lao, name_en, display_order, is_active)
             VALUES ($1, $2, $3, $4, TRUE)
             ON CONFLICT (code) DO NOTHING`,
            c,
          );
        }
      }

      // ── Migration 0015 tables: countries, units, mineral_types,
      // transport_types, addresses. Created + seeded via JSON files
      // under src/data/. The seed only runs when the table is empty.
      for (const table of [
        "countries",
        "units",
        "mineral_types",
        "transport_types",
      ]) {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ${table} (
            id             SERIAL PRIMARY KEY,
            code           VARCHAR(16) NOT NULL,
            name_lao       TEXT NOT NULL,
            name_en        TEXT DEFAULT '',
            display_order  INTEGER NOT NULL DEFAULT 0,
            is_active      BOOLEAN NOT NULL DEFAULT TRUE,
            created_at     TIMESTAMP DEFAULT NOW(),
            updated_at     TIMESTAMP DEFAULT NOW()
          )
        `);
        await ensureSimpleRefColumns(table);
        if (table === "mineral_types") {
          await ensureMineralTypeIconColumns();
        }
        await pool.query(
          `CREATE UNIQUE INDEX IF NOT EXISTS ${table}_code_uq ON ${table} (code)`,
        );
        const { rows: count } = await pool.query(
          `SELECT COUNT(*)::int AS n FROM ${table}`,
        );
        if (Number(count[0]?.n ?? 0) === 0) {
          const slugMap: Record<string, string> = {
            countries: "countries-seed.json",
            units: "units-seed.json",
            mineral_types: "mineral-types-seed.json",
            transport_types: "transport-types-seed.json",
          };
          const seed = loadSeedJson(slugMap[table]);
          if (seed) {
            for (const r of seed as Array<
              [string, string, string, number, boolean]
            >) {
              await pool.query(
                `INSERT INTO ${table} (code, name_lao, name_en, display_order, is_active)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT (code) DO NOTHING`,
                r,
              );
            }
          }
        }
        if (table === "mineral_types") {
          await seedMissingMineralTypeIcons();
        }
      }

      // Addresses — hierarchical (province → district → village).
      await pool.query(`
        CREATE TABLE IF NOT EXISTS addresses (
          id             SERIAL PRIMARY KEY,
          code           VARCHAR(16) NOT NULL,
          name_lao       TEXT NOT NULL,
          name_en        TEXT DEFAULT '',
          parent_code    VARCHAR(16),
          level          VARCHAR(16) NOT NULL,
          display_order  INTEGER NOT NULL DEFAULT 0,
          is_active      BOOLEAN NOT NULL DEFAULT TRUE,
          created_at     TIMESTAMP DEFAULT NOW(),
          updated_at     TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureAddressColumns();
      await pool.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS addresses_code_uq ON addresses (code)`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS addresses_parent_idx ON addresses (parent_code)`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS addresses_level_idx ON addresses (level)`,
      );
      const { rows: addrCount } = await pool.query(
        `SELECT COUNT(*)::int AS n FROM addresses`,
      );
      if (Number(addrCount[0]?.n ?? 0) === 0) {
        const seed = loadSeedJson("addresses-seed.json");
        if (seed) {
          // 13K rows is heavy in many small INSERTs. Batch into multi-row
          // VALUES (...) statements of 500 rows each — one round trip per
          // batch, gets us under ~30 seconds on a typical dev DB.
          const BATCH = 500;
          for (let i = 0; i < seed.length; i += BATCH) {
            const slice = seed.slice(i, i + BATCH);
            const values: string[] = [];
            const params: any[] = [];
            for (const r of slice) {
              const base = params.length;
              values.push(
                `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7})`,
              );
              // [code, nameLao, nameEn, parentCode, level, displayOrder, isActive]
              params.push(r[0], r[1], r[2], r[3], r[4], r[5], r[6]);
            }
            await pool.query(
              `INSERT INTO addresses (code, name_lao, name_en, parent_code, level, display_order, is_active)
               VALUES ${values.join(", ")}
               ON CONFLICT (code) DO NOTHING`,
              params,
            );
          }
          console.log(
            `[master-data-ref] seeded ${seed.length} addresses`,
          );
        }
      }
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

// ── Row → API shape helpers ────────────────────────────────────────────
function mapCurrency(r: any) {
  return {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    displayOrder: Number(r.display_order ?? 0),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapCheckpoint(r: any) {
  return {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    displayOrder: Number(r.display_order ?? 0),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapStation(r: any) {
  return {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    displayOrder: Number(r.display_order ?? 0),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapStage(r: any) {
  return {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    category: r.category ?? "",
    description: r.description ?? "",
    displayOrder: Number(r.display_order ?? 0),
    isCanonical: Boolean(r.is_canonical),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// Normalise incoming status field — accept either "active"/"inactive"
// strings (from the admin UI) or a boolean isActive.
function readActive(body: any): boolean {
  if (typeof body?.isActive === "boolean") return body.isActive;
  if (typeof body?.status === "string") {
    return body.status.toLowerCase() === "active";
  }
  return true;
}

// ─────────────────────────────────────────────────────────────────────
// CURRENCIES
// ─────────────────────────────────────────────────────────────────────

router.get(
  "/master-data/currencies",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const activeOnly =
        String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
        String(req.query.activeOnly ?? "").toLowerCase() === "true";
      const search = String(req.query.search ?? "").trim();
      let sql = `SELECT * FROM currencies`;
      const params: any[] = [];
      const where: string[] = [];
      if (activeOnly) where.push(`is_active = TRUE`);
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length})`,
        );
      }
      if (where.length) sql += ` WHERE ` + where.join(" AND ");
      sql += ` ORDER BY display_order ASC, code ASC`;
      const result = await pool.query(sql, params);
      res.json({ data: result.rows.map(mapCurrency) });
    } catch (err: any) {
      console.error("[master-data/currencies GET]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.post(
  "/master-data/currencies",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const code = String(req.body?.code ?? "")
        .trim()
        .toUpperCase();
      const nameLao = String(req.body?.nameLao ?? "").trim();
      const nameEn = String(req.body?.nameEn ?? "").trim();
      const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
      const isActive = readActive(req.body);
      if (!code || !nameLao) {
        res
          .status(400)
          .json({ error: "code and nameLao are required" });
        return;
      }
      const result = await pool.query(
        `INSERT INTO currencies (code, name_lao, name_en, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive],
      );
      res.status(201).json(mapCurrency(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate currency code", detail: err?.message });
        return;
      }
      console.error("[master-data/currencies POST]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.put(
  "/master-data/currencies/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      // Pull current row so we can fall back on omitted fields.
      const { rows: existing } = await pool.query(
        `SELECT * FROM currencies WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const cur = existing[0];
      const code =
        req.body?.code != null
          ? String(req.body.code).trim().toUpperCase()
          : cur.code;
      const nameLao =
        req.body?.nameLao != null
          ? String(req.body.nameLao).trim()
          : cur.name_lao;
      const nameEn =
        req.body?.nameEn != null
          ? String(req.body.nameEn).trim()
          : cur.name_en ?? "";
      const displayOrder =
        req.body?.displayOrder != null
          ? Number(req.body.displayOrder) || 0
          : Number(cur.display_order ?? 0);
      const isActive =
        req.body?.isActive != null || req.body?.status != null
          ? readActive(req.body)
          : Boolean(cur.is_active);
      const result = await pool.query(
        `UPDATE currencies
            SET code = $1, name_lao = $2, name_en = $3,
                display_order = $4, is_active = $5, updated_at = NOW()
          WHERE id = $6
        RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive, id],
      );
      res.json(mapCurrency(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate currency code", detail: err?.message });
        return;
      }
      console.error("[master-data/currencies PUT]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.delete(
  "/master-data/currencies/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM currencies WHERE id = $1 RETURNING id`,
        [id],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      console.error("[master-data/currencies DELETE]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

// ─────────────────────────────────────────────────────────────────────
// ACTIVITY STAGES
// ─────────────────────────────────────────────────────────────────────

router.get(
  "/master-data/activities",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const activeOnly =
        String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
        String(req.query.activeOnly ?? "").toLowerCase() === "true";
      const search = String(req.query.search ?? "").trim();
      let sql = `SELECT * FROM activity_stages`;
      const params: any[] = [];
      const where: string[] = [];
      if (activeOnly) where.push(`is_active = TRUE`);
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length} OR category ILIKE $${params.length})`,
        );
      }
      if (where.length) sql += ` WHERE ` + where.join(" AND ");
      // Canonical stages first, then by display order. Keeps the five
      // lifecycle stages pinned to the top of the table.
      sql += ` ORDER BY is_canonical DESC, display_order ASC, code ASC`;
      const result = await pool.query(sql, params);
      res.json({ data: result.rows.map(mapStage) });
    } catch (err: any) {
      console.error("[master-data/activities GET]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.post(
  "/master-data/activities",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const code = String(req.body?.code ?? "").trim();
      const nameLao = String(req.body?.nameLao ?? "").trim();
      const nameEn = String(req.body?.nameEn ?? "").trim();
      const category = String(req.body?.category ?? "").trim();
      const description = String(req.body?.description ?? "").trim();
      const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
      const isCanonical = Boolean(req.body?.isCanonical);
      const isActive = readActive(req.body);
      if (!code || !nameLao) {
        res
          .status(400)
          .json({ error: "code and nameLao are required" });
        return;
      }
      const result = await pool.query(
        `INSERT INTO activity_stages
           (code, name_lao, name_en, category, description, display_order, is_canonical, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          code,
          nameLao,
          nameEn,
          category,
          description,
          displayOrder,
          isCanonical,
          isActive,
        ],
      );
      res.status(201).json(mapStage(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate activity code", detail: err?.message });
        return;
      }
      console.error("[master-data/activities POST]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.put(
  "/master-data/activities/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const { rows: existing } = await pool.query(
        `SELECT * FROM activity_stages WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const cur = existing[0];
      const code =
        req.body?.code != null ? String(req.body.code).trim() : cur.code;
      // Lao name is the join key for canonical rows; lock it down so the
      // concession-project module keeps rendering the right chip.
      const nameLao = cur.is_canonical
        ? cur.name_lao
        : req.body?.nameLao != null
          ? String(req.body.nameLao).trim()
          : cur.name_lao;
      const nameEn =
        req.body?.nameEn != null
          ? String(req.body.nameEn).trim()
          : cur.name_en ?? "";
      const category =
        req.body?.category != null
          ? String(req.body.category).trim()
          : cur.category ?? "";
      const description =
        req.body?.description != null
          ? String(req.body.description).trim()
          : cur.description ?? "";
      const displayOrder =
        req.body?.displayOrder != null
          ? Number(req.body.displayOrder) || 0
          : Number(cur.display_order ?? 0);
      const isActive =
        req.body?.isActive != null || req.body?.status != null
          ? readActive(req.body)
          : Boolean(cur.is_active);
      const result = await pool.query(
        `UPDATE activity_stages
            SET code = $1, name_lao = $2, name_en = $3, category = $4,
                description = $5, display_order = $6, is_active = $7,
                updated_at = NOW()
          WHERE id = $8
        RETURNING *`,
        [
          code,
          nameLao,
          nameEn,
          category,
          description,
          displayOrder,
          isActive,
          id,
        ],
      );
      res.json(mapStage(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate activity code", detail: err?.message });
        return;
      }
      console.error("[master-data/activities PUT]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.delete(
  "/master-data/activities/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM activity_stages WHERE id = $1 RETURNING id`,
        [id],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      console.error("[master-data/activities DELETE]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

// ─────────────────────────────────────────────────────────────────────
// STATIONS
// ─────────────────────────────────────────────────────────────────────

router.get(
  "/master-data/stations",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const activeOnly =
        String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
        String(req.query.activeOnly ?? "").toLowerCase() === "true";
      const search = String(req.query.search ?? "").trim();
      let sql = `SELECT * FROM stations`;
      const params: any[] = [];
      const where: string[] = [];
      if (activeOnly) where.push(`is_active = TRUE`);
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length})`,
        );
      }
      if (where.length) sql += ` WHERE ` + where.join(" AND ");
      sql += ` ORDER BY display_order ASC, code ASC`;
      const result = await pool.query(sql, params);
      res.json({ data: result.rows.map(mapStation) });
    } catch (err: any) {
      console.error("[master-data/stations GET]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.post(
  "/master-data/stations",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const code = String(req.body?.code ?? "").trim();
      const nameLao = String(req.body?.nameLao ?? "").trim();
      const nameEn = String(req.body?.nameEn ?? "").trim();
      const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
      const isActive = readActive(req.body);
      if (!code || !nameLao) {
        res
          .status(400)
          .json({ error: "code and nameLao are required" });
        return;
      }
      const result = await pool.query(
        `INSERT INTO stations (code, name_lao, name_en, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive],
      );
      res.status(201).json(mapStation(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate station code", detail: err?.message });
        return;
      }
      console.error("[master-data/stations POST]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.put(
  "/master-data/stations/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const { rows: existing } = await pool.query(
        `SELECT * FROM stations WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const cur = existing[0];
      const code =
        req.body?.code != null ? String(req.body.code).trim() : cur.code;
      const nameLao =
        req.body?.nameLao != null
          ? String(req.body.nameLao).trim()
          : cur.name_lao;
      const nameEn =
        req.body?.nameEn != null
          ? String(req.body.nameEn).trim()
          : cur.name_en ?? "";
      const displayOrder =
        req.body?.displayOrder != null
          ? Number(req.body.displayOrder) || 0
          : Number(cur.display_order ?? 0);
      const isActive =
        req.body?.isActive != null || req.body?.status != null
          ? readActive(req.body)
          : Boolean(cur.is_active);
      const result = await pool.query(
        `UPDATE stations
            SET code = $1, name_lao = $2, name_en = $3,
                display_order = $4, is_active = $5, updated_at = NOW()
          WHERE id = $6
        RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive, id],
      );
      res.json(mapStation(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate station code", detail: err?.message });
        return;
      }
      console.error("[master-data/stations PUT]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.delete(
  "/master-data/stations/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM stations WHERE id = $1 RETURNING id`,
        [id],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      console.error("[master-data/stations DELETE]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

// ─────────────────────────────────────────────────────────────────────
// CHECKPOINTS
// ─────────────────────────────────────────────────────────────────────

router.get(
  "/master-data/checkpoints",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const activeOnly =
        String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
        String(req.query.activeOnly ?? "").toLowerCase() === "true";
      const search = String(req.query.search ?? "").trim();
      let sql = `SELECT * FROM checkpoints`;
      const params: any[] = [];
      const where: string[] = [];
      if (activeOnly) where.push(`is_active = TRUE`);
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length})`,
        );
      }
      if (where.length) sql += ` WHERE ` + where.join(" AND ");
      sql += ` ORDER BY display_order ASC, code ASC`;
      const result = await pool.query(sql, params);
      res.json({ data: result.rows.map(mapCheckpoint) });
    } catch (err: any) {
      console.error("[master-data/checkpoints GET]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.post(
  "/master-data/checkpoints",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const code = String(req.body?.code ?? "").trim();
      const nameLao = String(req.body?.nameLao ?? "").trim();
      const nameEn = String(req.body?.nameEn ?? "").trim();
      const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
      const isActive = readActive(req.body);
      if (!code || !nameLao) {
        res
          .status(400)
          .json({ error: "code and nameLao are required" });
        return;
      }
      const result = await pool.query(
        `INSERT INTO checkpoints (code, name_lao, name_en, display_order, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive],
      );
      res.status(201).json(mapCheckpoint(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate checkpoint code", detail: err?.message });
        return;
      }
      console.error("[master-data/checkpoints POST]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.put(
  "/master-data/checkpoints/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const { rows: existing } = await pool.query(
        `SELECT * FROM checkpoints WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const cur = existing[0];
      const code =
        req.body?.code != null ? String(req.body.code).trim() : cur.code;
      const nameLao =
        req.body?.nameLao != null
          ? String(req.body.nameLao).trim()
          : cur.name_lao;
      const nameEn =
        req.body?.nameEn != null
          ? String(req.body.nameEn).trim()
          : cur.name_en ?? "";
      const displayOrder =
        req.body?.displayOrder != null
          ? Number(req.body.displayOrder) || 0
          : Number(cur.display_order ?? 0);
      const isActive =
        req.body?.isActive != null || req.body?.status != null
          ? readActive(req.body)
          : Boolean(cur.is_active);
      const result = await pool.query(
        `UPDATE checkpoints
            SET code = $1, name_lao = $2, name_en = $3,
                display_order = $4, is_active = $5, updated_at = NOW()
          WHERE id = $6
        RETURNING *`,
        [code, nameLao, nameEn, displayOrder, isActive, id],
      );
      res.json(mapCheckpoint(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: "Duplicate checkpoint code", detail: err?.message });
        return;
      }
      console.error("[master-data/checkpoints PUT]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.delete(
  "/master-data/checkpoints/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM checkpoints WHERE id = $1 RETURNING id`,
        [id],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      console.error("[master-data/checkpoints DELETE]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

// ─────────────────────────────────────────────────────────────────────
// SIMPLE REFERENCE TABLES (countries, units, mineral_types, transport_types)
//
// All four share the (code, nameLao, nameEn, displayOrder, isActive) shape,
// so the CRUD handlers are generated by a factory rather than duplicated.
// ─────────────────────────────────────────────────────────────────────

function mapSimpleRef(r: any) {
  const row: Record<string, unknown> = {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    displayOrder: Number(r.display_order ?? 0),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if ("icon_key" in r) {
    row.iconKey = r.icon_key ?? "";
    row.iconColor = r.icon_color ?? DEFAULT_MINERAL_ICON.iconColor;
    row.iconBgColor = r.icon_bg_color ?? DEFAULT_MINERAL_ICON.iconBgColor;
  }
  return row;
}

function mountSimpleRef(
  routePath: string,
  tableName: string,
  entityLabel: string,
  options: { iconFields?: boolean } = {},
) {
  router.get(`/master-data/${routePath}`, requireAuth, async (req, res) => {
    try {
      await ensureSchema();
      const activeOnly =
        String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
        String(req.query.activeOnly ?? "").toLowerCase() === "true";
      const search = String(req.query.search ?? "").trim();
      let sql = `SELECT * FROM ${tableName}`;
      const params: any[] = [];
      const where: string[] = [];
      if (activeOnly) where.push(`is_active = TRUE`);
      if (search) {
        params.push(`%${search}%`);
        where.push(
          `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length})`,
        );
      }
      if (where.length) sql += ` WHERE ` + where.join(" AND ");
      sql += ` ORDER BY display_order ASC, code ASC`;
      const result = await pool.query(sql, params);
      res.json({ data: result.rows.map(mapSimpleRef) });
    } catch (err: any) {
      console.error(`[master-data/${routePath} GET]`, err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  });

  router.post(`/master-data/${routePath}`, requireAuth, async (req, res) => {
    try {
      await ensureSchema();
      const code = String(req.body?.code ?? "").trim();
      const nameLao = String(req.body?.nameLao ?? "").trim();
      const nameEn = String(req.body?.nameEn ?? "").trim();
      const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
      const isActive = readActive(req.body);
      if (!code || !nameLao) {
        res.status(400).json({ error: "code and nameLao are required" });
        return;
      }
      const defaultIcon = defaultMineralIconForCode(code);
      const iconKey = normalizeIconKey(req.body?.iconKey ?? req.body?.icon_key, defaultIcon.iconKey);
      const iconColor = normalizeHexColor(
        req.body?.iconColor ?? req.body?.icon_color,
        defaultIcon.iconColor,
      );
      const iconBgColor = normalizeHexColor(
        req.body?.iconBgColor ?? req.body?.icon_bg_color,
        defaultIcon.iconBgColor,
      );
      const result = options.iconFields
        ? await pool.query(
            `INSERT INTO ${tableName} (code, name_lao, name_en, display_order, is_active, icon_key, icon_color, icon_bg_color)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [code, nameLao, nameEn, displayOrder, isActive, iconKey, iconColor, iconBgColor],
          )
        : await pool.query(
            `INSERT INTO ${tableName} (code, name_lao, name_en, display_order, is_active)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [code, nameLao, nameEn, displayOrder, isActive],
          );
      res.status(201).json(mapSimpleRef(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: `Duplicate ${entityLabel} code`, detail: err?.message });
        return;
      }
      console.error(`[master-data/${routePath} POST]`, err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  });

  router.put(`/master-data/${routePath}/:id`, requireAuth, async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      const { rows: existing } = await pool.query(
        `SELECT * FROM ${tableName} WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const cur = existing[0];
      const code =
        req.body?.code != null ? String(req.body.code).trim() : cur.code;
      const nameLao =
        req.body?.nameLao != null
          ? String(req.body.nameLao).trim()
          : cur.name_lao;
      const nameEn =
        req.body?.nameEn != null
          ? String(req.body.nameEn).trim()
          : cur.name_en ?? "";
      const displayOrder =
        req.body?.displayOrder != null
          ? Number(req.body.displayOrder) || 0
          : Number(cur.display_order ?? 0);
      const isActive =
        req.body?.isActive != null || req.body?.status != null
          ? readActive(req.body)
          : Boolean(cur.is_active);
      const defaultIcon = defaultMineralIconForCode(code);
      const iconKey =
        req.body?.iconKey != null || req.body?.icon_key != null
          ? normalizeIconKey(req.body?.iconKey ?? req.body?.icon_key, defaultIcon.iconKey)
          : cur.icon_key ?? defaultIcon.iconKey;
      const iconColor =
        req.body?.iconColor != null || req.body?.icon_color != null
          ? normalizeHexColor(req.body?.iconColor ?? req.body?.icon_color, defaultIcon.iconColor)
          : cur.icon_color ?? defaultIcon.iconColor;
      const iconBgColor =
        req.body?.iconBgColor != null || req.body?.icon_bg_color != null
          ? normalizeHexColor(req.body?.iconBgColor ?? req.body?.icon_bg_color, defaultIcon.iconBgColor)
          : cur.icon_bg_color ?? defaultIcon.iconBgColor;
      const result = options.iconFields
        ? await pool.query(
            `UPDATE ${tableName}
                SET code = $1, name_lao = $2, name_en = $3,
                    display_order = $4, is_active = $5,
                    icon_key = $6, icon_color = $7, icon_bg_color = $8,
                    updated_at = NOW()
              WHERE id = $9
            RETURNING *`,
            [code, nameLao, nameEn, displayOrder, isActive, iconKey, iconColor, iconBgColor, id],
          )
        : await pool.query(
            `UPDATE ${tableName}
                SET code = $1, name_lao = $2, name_en = $3,
                    display_order = $4, is_active = $5, updated_at = NOW()
              WHERE id = $6
            RETURNING *`,
            [code, nameLao, nameEn, displayOrder, isActive, id],
          );
      res.json(mapSimpleRef(result.rows[0]));
    } catch (err: any) {
      if (err?.code === "23505") {
        res
          .status(409)
          .json({ error: `Duplicate ${entityLabel} code`, detail: err?.message });
        return;
      }
      console.error(`[master-data/${routePath} PUT]`, err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  });

  router.delete(
    `/master-data/${routePath}/:id`,
    requireAuth,
    async (req, res) => {
      try {
        await ensureSchema();
        const id = Number(req.params.id);
        if (!Number.isFinite(id)) {
          res.status(400).json({ error: "invalid id" });
          return;
        }
        const result = await pool.query(
          `DELETE FROM ${tableName} WHERE id = $1 RETURNING id`,
          [id],
        );
        if (result.rowCount === 0) {
          res.status(404).json({ error: "Not found" });
          return;
        }
        res.json({ ok: true, id });
      } catch (err: any) {
        console.error(`[master-data/${routePath} DELETE]`, err);
        res
          .status(500)
          .json({ error: "Database error", detail: err?.message || String(err) });
      }
    },
  );
}

mountSimpleRef("countries", "countries", "country");
mountSimpleRef("units", "units", "unit");
mountSimpleRef("mineral-types", "mineral_types", "mineral type", {
  iconFields: true,
});
mountSimpleRef("transport-types", "transport_types", "transport type");

// ─────────────────────────────────────────────────────────────────────
// ADDRESSES (province / district / village hierarchy)
//
// Endpoints:
//   GET    /api/master-data/addresses?level=province                — top level
//   GET    /api/master-data/addresses?parentCode=01                  — children of `01`
//   GET    /api/master-data/addresses/tree?provinceCode=01          — whole subtree
//   POST   /api/master-data/addresses                                — create
//   PUT    /api/master-data/addresses/:id
//   DELETE /api/master-data/addresses/:id  (cascades children too)
// ─────────────────────────────────────────────────────────────────────

function mapAddress(r: any) {
  return {
    id: r.id,
    code: r.code,
    nameLao: r.name_lao,
    nameEn: r.name_en ?? "",
    parentCode: r.parent_code ?? null,
    level: r.level,
    displayOrder: Number(r.display_order ?? 0),
    isActive: Boolean(r.is_active),
    status: r.is_active ? "active" : "inactive",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

router.get("/master-data/addresses", requireAuth, async (req, res) => {
  try {
    await ensureSchema();
    const level = String(req.query.level ?? "").trim();
    const parentCode = String(req.query.parentCode ?? "").trim();
    const search = String(req.query.search ?? "").trim();
    const activeOnly =
      String(req.query.activeOnly ?? "").toLowerCase() === "1" ||
      String(req.query.activeOnly ?? "").toLowerCase() === "true";

    let sql = `SELECT * FROM addresses`;
    const params: any[] = [];
    const where: string[] = [];
    if (level) {
      params.push(level);
      where.push(`level = $${params.length}`);
    }
    if (parentCode) {
      params.push(parentCode);
      where.push(`parent_code = $${params.length}`);
    }
    if (activeOnly) where.push(`is_active = TRUE`);
    if (search) {
      params.push(`%${search}%`);
      where.push(
        `(code ILIKE $${params.length} OR name_lao ILIKE $${params.length} OR name_en ILIKE $${params.length})`,
      );
    }
    if (where.length) sql += ` WHERE ` + where.join(" AND ");
    sql += ` ORDER BY display_order ASC, code ASC`;
    const result = await pool.query(sql, params);
    res.json({ data: result.rows.map(mapAddress) });
  } catch (err: any) {
    console.error("[master-data/addresses GET]", err);
    res
      .status(500)
      .json({ error: "Database error", detail: err?.message || String(err) });
  }
});

// Subtree of a province — returns districts + villages in one shot so the
// grouped-view UI can render the entire selected province without N round
// trips. Capped at the natural province size (~800 rows worst case).
router.get(
  "/master-data/addresses/tree",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const provinceCode = String(req.query.provinceCode ?? "").trim();
      if (!provinceCode) {
        res.status(400).json({ error: "provinceCode is required" });
        return;
      }
      // Province + (districts whose parent_code = provinceCode) +
      // (villages whose parent_code matches any of those districts).
      const result = await pool.query(
        `WITH prov AS (
           SELECT * FROM addresses
            WHERE code = $1 AND level = 'province'
         ),
         dist AS (
           SELECT * FROM addresses
            WHERE parent_code = $1 AND level = 'district'
         ),
         vill AS (
           SELECT v.* FROM addresses v
            WHERE v.level = 'village'
              AND v.parent_code IN (SELECT code FROM dist)
         )
         SELECT * FROM prov
         UNION ALL SELECT * FROM dist
         UNION ALL SELECT * FROM vill
         ORDER BY level DESC, display_order ASC, code ASC`,
        [provinceCode],
      );
      res.json({ data: result.rows.map(mapAddress) });
    } catch (err: any) {
      console.error("[master-data/addresses/tree GET]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

router.post("/master-data/addresses", requireAuth, async (req, res) => {
  try {
    await ensureSchema();
    const code = String(req.body?.code ?? "").trim();
    const nameLao = String(req.body?.nameLao ?? "").trim();
    const nameEn = String(req.body?.nameEn ?? "").trim();
    const parentCode = String(req.body?.parentCode ?? "").trim() || null;
    const level = String(req.body?.level ?? "").trim();
    const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;
    const isActive = readActive(req.body);
    if (!code || !nameLao || !level) {
      res
        .status(400)
        .json({ error: "code, nameLao and level are required" });
      return;
    }
    if (!["province", "district", "village"].includes(level)) {
      res.status(400).json({
        error: "level must be one of province / district / village",
      });
      return;
    }
    const result = await pool.query(
      `INSERT INTO addresses
         (code, name_lao, name_en, parent_code, level, display_order, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [code, nameLao, nameEn, parentCode, level, displayOrder, isActive],
    );
    res.status(201).json(mapAddress(result.rows[0]));
  } catch (err: any) {
    if (err?.code === "23505") {
      res
        .status(409)
        .json({ error: "Duplicate address code", detail: err?.message });
      return;
    }
    console.error("[master-data/addresses POST]", err);
    res
      .status(500)
      .json({ error: "Database error", detail: err?.message || String(err) });
  }
});

router.put("/master-data/addresses/:id", requireAuth, async (req, res) => {
  try {
    await ensureSchema();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "invalid id" });
      return;
    }
    const { rows: existing } = await pool.query(
      `SELECT * FROM addresses WHERE id = $1`,
      [id],
    );
    if (existing.length === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const cur = existing[0];
    const code =
      req.body?.code != null ? String(req.body.code).trim() : cur.code;
    const nameLao =
      req.body?.nameLao != null
        ? String(req.body.nameLao).trim()
        : cur.name_lao;
    const nameEn =
      req.body?.nameEn != null
        ? String(req.body.nameEn).trim()
        : cur.name_en ?? "";
    const parentCode =
      req.body?.parentCode !== undefined
        ? String(req.body.parentCode || "").trim() || null
        : cur.parent_code;
    const level =
      req.body?.level != null ? String(req.body.level).trim() : cur.level;
    const displayOrder =
      req.body?.displayOrder != null
        ? Number(req.body.displayOrder) || 0
        : Number(cur.display_order ?? 0);
    const isActive =
      req.body?.isActive != null || req.body?.status != null
        ? readActive(req.body)
        : Boolean(cur.is_active);
    const result = await pool.query(
      `UPDATE addresses
          SET code = $1, name_lao = $2, name_en = $3, parent_code = $4,
              level = $5, display_order = $6, is_active = $7, updated_at = NOW()
        WHERE id = $8
      RETURNING *`,
      [code, nameLao, nameEn, parentCode, level, displayOrder, isActive, id],
    );
    res.json(mapAddress(result.rows[0]));
  } catch (err: any) {
    if (err?.code === "23505") {
      res
        .status(409)
        .json({ error: "Duplicate address code", detail: err?.message });
      return;
    }
    console.error("[master-data/addresses PUT]", err);
    res
      .status(500)
      .json({ error: "Database error", detail: err?.message || String(err) });
  }
});

// DELETE cascades children — deleting a province also drops its districts
// and villages so the hierarchy stays consistent. Returns the total
// number of rows removed.
router.delete(
  "/master-data/addresses/:id",
  requireAuth,
  async (req, res) => {
    try {
      await ensureSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "invalid id" });
        return;
      }
      // Look up the row so we know its code (cascade key) and level.
      const { rows: existing } = await pool.query(
        `SELECT * FROM addresses WHERE id = $1`,
        [id],
      );
      if (existing.length === 0) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      const target = existing[0];
      let cascadeCodes: string[] = [];
      if (target.level === "province") {
        const { rows: districts } = await pool.query(
          `SELECT code FROM addresses WHERE parent_code = $1 AND level = 'district'`,
          [target.code],
        );
        const districtCodes = districts.map((d: any) => d.code);
        cascadeCodes = [target.code, ...districtCodes];
      } else if (target.level === "district") {
        cascadeCodes = [target.code];
      }
      // Delete villages whose parent is in the cascade set, then the row.
      let removed = 0;
      if (cascadeCodes.length > 0) {
        const villageDel = await pool.query(
          `DELETE FROM addresses
            WHERE level = 'village' AND parent_code = ANY($1)`,
          [cascadeCodes],
        );
        removed += villageDel.rowCount ?? 0;
        // Districts of the province
        if (target.level === "province") {
          const distDel = await pool.query(
            `DELETE FROM addresses
              WHERE level = 'district' AND parent_code = $1`,
            [target.code],
          );
          removed += distDel.rowCount ?? 0;
        }
      }
      const selfDel = await pool.query(
        `DELETE FROM addresses WHERE id = $1 RETURNING id`,
        [id],
      );
      removed += selfDel.rowCount ?? 0;
      res.json({ ok: true, id, removed });
    } catch (err: any) {
      console.error("[master-data/addresses DELETE]", err);
      res
        .status(500)
        .json({ error: "Database error", detail: err?.message || String(err) });
    }
  },
);

export default router;
