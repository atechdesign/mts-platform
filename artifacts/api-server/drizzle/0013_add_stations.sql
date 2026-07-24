-- Migration 0013 — Stations master-data table.
-- Seeded from "Master Data/ຂໍ້ມູນສະຖານີ.xlsx" (7 mineral checkpoint stations).
-- Safe to re-run thanks to ON CONFLICT.

CREATE TABLE IF NOT EXISTS stations (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(16) NOT NULL,
  name_lao       TEXT NOT NULL,
  name_en        TEXT DEFAULT '',
  display_order  INTEGER NOT NULL DEFAULT 0,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMP DEFAULT NOW(),
  updated_at     TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS stations_code_uq
  ON stations (code);
CREATE INDEX IF NOT EXISTS stations_active_idx
  ON stations (is_active);
CREATE INDEX IF NOT EXISTS stations_order_idx
  ON stations (display_order);

INSERT INTO stations (code, name_lao, name_en, display_order, is_active) VALUES
  ('01', 'ສະຖານີນະຄອນຫຼວງວຽງຈັນ', 'Vientiane Capital Station', 1, TRUE),
  ('02', 'ສະຖານີໂພນໂຮງ', 'PhonHong Station', 2, TRUE),
  ('03', 'ສະຖານີວັງວຽງ', 'VangVieng Station', 3, TRUE),
  ('04', 'ສະຖານີຫຼວງພະບາງ', 'LuangPraBang Station', 4, TRUE),
  ('05', 'ສະຖານີເມືອງໄຊ', 'MeuangXay Station', 5, TRUE),
  ('06', 'ສະຖານີນາເລີຍ', 'NaTaer Station', 6, TRUE),
  ('07', 'ສະຖານີບໍ່ເຕນ', 'BoTen Station', 7, TRUE)
ON CONFLICT (code) DO NOTHING;
