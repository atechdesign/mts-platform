-- Migration 0012 — Master-data reference tables for currencies + activity stages.
--
-- currencies         : 95 ISO 4217 codes seeded from
--                      "Master Data/ຂໍ້ມູນສະກຸນເງິນ.xlsx"
-- activity_stages    : 5 concession-project lifecycle stages (canonical)
--
-- Both tables back the admin /master-data tabs and are safe to re-run
-- (ON CONFLICT DO NOTHING on the unique `code`).

CREATE TABLE IF NOT EXISTS currencies (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(16) NOT NULL,
  name_lao       TEXT NOT NULL,
  name_en        TEXT DEFAULT '',
  display_order  INTEGER NOT NULL DEFAULT 0,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP DEFAULT NOW(),
  updated_at     TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS currencies_code_uq
  ON currencies (code);
CREATE INDEX IF NOT EXISTS currencies_active_idx
  ON currencies (is_active);
CREATE INDEX IF NOT EXISTS currencies_order_idx
  ON currencies (display_order);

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
);

CREATE UNIQUE INDEX IF NOT EXISTS activity_stages_code_uq
  ON activity_stages (code);
CREATE INDEX IF NOT EXISTS activity_stages_name_lao_idx
  ON activity_stages (name_lao);
CREATE INDEX IF NOT EXISTS activity_stages_active_idx
  ON activity_stages (is_active);
CREATE INDEX IF NOT EXISTS activity_stages_order_idx
  ON activity_stages (display_order);

-- Seed: 5 canonical concession-project lifecycle stages.
INSERT INTO activity_stages
  (code, name_lao, name_en, category, description, display_order, is_canonical, is_active)
VALUES
  ('ACT001', 'ຊອກຄົ້ນ', 'Exploration',  'ໄລຍະທີ 1', 'ຄົ້ນຫາແຫຼ່ງແຮ່ທາດເບື້ອງຕົ້ນ',          1, TRUE, TRUE),
  ('ACT002', 'ສຳຫຼວດ', 'Survey',       'ໄລຍະທີ 2', 'ສຳຫຼວດເພື່ອປະເມີນປະລິມານສຳຮອງ',       2, TRUE, TRUE),
  ('ACT003', 'ວິພາກ',  'Appraisal',    'ໄລຍະທີ 3', 'ວິພາກວິໄຈຄຸນນະພາບ ແລະ ມູນຄ່າ',          3, TRUE, TRUE),
  ('ACT004', 'ກໍ່ສ້າງ', 'Construction', 'ໄລຍະທີ 4', 'ກໍ່ສ້າງໂຮງງານ ແລະ ໂຄງລ່າງພື້ນຖານ',    4, TRUE, TRUE),
  ('ACT005', 'ຂຸດຄົ້ນ', 'Extraction',   'ໄລຍະທີ 5', 'ຂຸດຄົ້ນ-ປຸງແຕ່ງ ແລະ ສົ່ງອອກ',           5, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Seed: 95 currencies from ຂໍ້ມູນສະກຸນເງິນ.xlsx.
INSERT INTO currencies (code, name_lao, name_en, display_order, is_active) VALUES
  ('LAK', 'ກີບ', 'Kips', 1, TRUE),
  ('USD', 'ໂດລາສະຫະລັດອາເມລິກາ (USD)', 'Dollars', 2, TRUE),
  ('THB', 'ບາດ (THB)', 'Baht', 3, TRUE),
  ('EUR', 'ຢູໂລ (EUR)', 'Euro', 4, TRUE),
  ('CNY', 'ຍວນ ເຣັນມິນບີ (CNY)', 'Yuan Renminbi', 5, TRUE),
  ('GBP', 'ປອນ', 'Pounds', 6, TRUE),
  ('VND', 'ດົງ (VND)', 'Dong', 7, TRUE),
  ('AUD', 'ດອນລາ ໂອດສະຕາລີ', 'Dollars', 8, TRUE),
  ('MYR', 'ຣິງກິດ', 'Ringgit', 9, TRUE),
  ('JPY', 'ເຢນ', 'Yen', 10, TRUE),
  ('INR', 'ຣູປີ', 'Rupees', 11, TRUE),
  ('SGD', 'ດອນລາ', 'Dollars', 12, TRUE),
  ('MMK', 'ຈັດ', 'Kyat', 13, TRUE),
  ('KHR', 'ຣິວ', 'Riels', 14, TRUE),
  ('PHP', 'ເປໂຊ', 'Pesos', 15, TRUE),
  ('IDR', 'ຣູເປຍ', 'Rupiah', 16, TRUE),
  ('RUB', 'ຣູເບິນ', 'Rubles', 17, TRUE),
  ('KRW', 'ວອນ', 'Won', 18, TRUE),
  ('CAD', 'ດອນລາ', 'Dollars', 19, TRUE),
  ('DKK', 'ກຼໍເນີ', 'Kroner', 20, TRUE),
  ('HKD', 'ດອນລາ', 'Dollars', 21, TRUE),
  ('SEK', 'ກຼໍເນີ', 'Kronor', 22, TRUE),
  ('NOK', 'ກຣອນ', 'Krone', 23, TRUE),
  ('ANG', 'ໄກເດີ (ຫຼືເອີ້ນວ່າ ໂຟລຣິນ)', 'Guilders (also called Florins)', 101, TRUE),
  ('ARS', 'ເປໂຊ', 'Pesos', 102, TRUE),
  ('AWG', 'ໄກເດີ (ຫຼືເອີ້ນວ່າ ໂຟລຣິນ)', 'Guilders (also called Florins)', 103, TRUE),
  ('BBD', 'ດອນລາ', 'Dollars', 104, TRUE),
  ('BEF', 'ຟຼັງ (ຍົກເລີກນຳໃຊ້)', 'Francs (obsolete)', 105, TRUE),
  ('BMD', 'ດອນລາ', 'Dollars', 106, TRUE),
  ('BND', 'ດອນລາ', 'Dollars', 107, TRUE),
  ('BOB', 'ໂບລິເວຍໂນ', 'Bolivianos', 108, TRUE),
  ('BRC', 'ກຼູເຊຍໂຣ (ຍົກເລີກນຳໃຊ້)', 'Cruzeiros (obsolete)', 109, TRUE),
  ('BRL', 'ຣີອິດສ໌', 'Reais', 110, TRUE),
  ('BSD', 'ດອນລາ', 'Dollars', 111, TRUE),
  ('BZD', 'ດອນລາ', 'Dollars', 112, TRUE),
  ('CLP', 'ເປໂຊ', 'Pesos', 113, TRUE),
  ('COP', 'ເປໂຊ', 'Pesos', 114, TRUE),
  ('CRC', 'ໂຄລອນ', 'Colón', 115, TRUE),
  ('CUP', 'ເປໂຊ', 'Pesos', 116, TRUE),
  ('CYP', 'ປອນ', 'Pounds', 117, TRUE),
  ('DOP', 'ເປໂຊ', 'Pesos', 118, TRUE),
  ('EGP', 'ປອນ', 'Pounds', 119, TRUE),
  ('ESP', 'ເປເຊຕາ (ຍົກເລີກນຳໃຊ້)', 'Pesetas (obsolete)', 120, TRUE),
  ('FJD', 'ດອນລາ', 'Dollars', 121, TRUE),
  ('FKP', 'ປອນ', 'Pounds', 122, TRUE),
  ('FRF', 'ຟຼັງ (ຍົກເລີກນຳໃຊ້)', 'Francs (obsolete)', 123, TRUE),
  ('GGP', 'ປອນ', 'Pounds', 124, TRUE),
  ('GIP', 'ປອນ', 'Pounds', 125, TRUE),
  ('GRD', 'ດຼາດຊ໌ແມ', 'Drachmae (obsolete)', 126, TRUE),
  ('GYD', 'ດອນລາ', 'Dollars', 127, TRUE),
  ('IEP', 'ປຸນ (ຍົກເລີກນຳໃຊ້)', 'Punt (obsolete)', 128, TRUE),
  ('ILS', 'ນິວ ຊິເກນ', 'New Shekels', 129, TRUE),
  ('IMP', 'ປອນ', 'Pounds', 130, TRUE),
  ('IRR', 'ຣຽວ', 'Rials', 131, TRUE),
  ('ITL', 'ໄລ (ຍົກເລີກນຳໃຊ້)', 'Lire (obsolete)', 132, TRUE),
  ('JEP', 'ປອນ', 'Pounds', 133, TRUE),
  ('JMD', 'ດອນລາ', 'Dollars', 134, TRUE),
  ('KPW', 'ວອນ', 'Won', 135, TRUE),
  ('KYD', 'ດອນລາ', 'Dollars', 136, TRUE),
  ('LBP', 'ປອນ', 'Pounds', 137, TRUE),
  ('LKR', 'ຣູປີ', 'Rupees', 138, TRUE),
  ('LRD', 'ດອນລາ', 'Dollars', 139, TRUE),
  ('LUF', 'ຟຼັ່ງ (ຍົກເລີກນຳໃຊ້)', 'Francs (obsolete)', 140, TRUE),
  ('MNT', 'ຕຸກຼິກ', 'Tugriks', 141, TRUE),
  ('MTL', 'ລິຣິ', 'Liri', 142, TRUE),
  ('MUR', 'ຣູປີ', 'Rupees', 143, TRUE),
  ('MXN', 'ເປໂຊ', 'Pesos', 144, TRUE),
  ('NAD', 'ດອນລາ', 'Dollars', 145, TRUE),
  ('NGN', 'ໄນລາ', 'Nairas', 146, TRUE),
  ('NLG', 'ໄກເດີ', 'Guilders', 147, TRUE),
  ('NPR', 'ຣູປີ', 'Rupees', 148, TRUE),
  ('NZD', 'ດອນລາ', 'Dollars', 149, TRUE),
  ('OMR', 'ຣຽວ', 'Rials', 150, TRUE),
  ('PEN', 'ນູໂວ ໂຊນ', 'Nuevos Soles', 151, TRUE),
  ('PKR', 'ຣູປີ', 'Rupees', 152, TRUE),
  ('QAR', 'ຣຽວ', 'Rials', 153, TRUE),
  ('SAR', 'ຣິຢອນ', 'Riyals', 154, TRUE),
  ('SBD', 'ດອນລາ', 'Dollars', 155, TRUE),
  ('SCR', 'ຣູປີ', 'Rupees', 156, TRUE),
  ('SHP', 'ປອນ', 'Pounds', 157, TRUE),
  ('SRD', 'ດອນລາ', 'Dollars', 158, TRUE),
  ('SVC', 'ໂຄລອນ', 'Colón', 159, TRUE),
  ('SYP', 'ປອນ', 'Pounds', 160, TRUE),
  ('TRL', 'ໄລຣາ', 'Liras', 161, TRUE),
  ('TRY', 'ນິວ ໄລຣາ', 'New Lira', 162, TRUE),
  ('TTD', 'ດອນລາ', 'Dollars', 163, TRUE),
  ('TVD', 'ດອນລາ', 'Dollars', 164, TRUE),
  ('TWD', 'ນິວດອນລາ', 'New Dollars', 165, TRUE),
  ('UYU', 'ເປໂຊ', 'Pesos', 166, TRUE),
  ('VAL', 'ໄລ (ຍົກເລີກນຳໃຊ້)', 'Lire (obsolete)', 167, TRUE),
  ('XCD', 'ດອນລາ', 'Dollars', 168, TRUE),
  ('XEU', 'ຫົວໜ່ວຍເງິນຕາຂອງຢູໂຣ (ຍົກເລີກນຳໃຊ້)', 'European Currency Unit (obsolete)', 169, TRUE),
  ('YER', 'ຣຽວ', 'Rials', 170, TRUE),
  ('ZAR', 'ແຣນ', 'Rand', 171, TRUE),
  ('ZWD', 'ດອນລາ', 'Dollars', 172, TRUE)
ON CONFLICT (code) DO NOTHING;
