-- Inventory Ledger: append-only transaction log per company × mineral.
CREATE TABLE IF NOT EXISTS inventory_ledger (
  id            SERIAL PRIMARY KEY,
  company_id    INTEGER NOT NULL REFERENCES companies(id),
  company_name  VARCHAR(255),
  mineral_type  VARCHAR(100) NOT NULL,
  qty           NUMERIC(15, 3) NOT NULL,
  unit          VARCHAR(20) DEFAULT 'ໂຕນ',
  type          VARCHAR(10) NOT NULL CHECK (type IN ('IN', 'OUT')),
  permit_ref    VARCHAR(100),
  stockpile_id  INTEGER REFERENCES stockpiles(id),
  stockpile_name VARCHAR(255),
  occurred_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  status        VARCHAR(30) DEFAULT 'approved',
  note          TEXT,
  created_by    VARCHAR(100),
  created_at    TIMESTAMP DEFAULT NOW(),
  updated_at    TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_ledger_company
  ON inventory_ledger (company_id);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_mineral
  ON inventory_ledger (mineral_type);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_occurred
  ON inventory_ledger (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_ledger_stockpile
  ON inventory_ledger (stockpile_id);

-- Company Permissions: per-company menu ceiling set by government.
CREATE TABLE IF NOT EXISTS company_permissions (
  id          SERIAL PRIMARY KEY,
  company_id  INTEGER NOT NULL REFERENCES companies(id),
  module_key  VARCHAR(100) NOT NULL,
  is_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  reason      TEXT,
  updated_by  VARCHAR(100),
  created_at  TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW(),
  UNIQUE (company_id, module_key)
);

CREATE INDEX IF NOT EXISTS idx_company_permissions_company
  ON company_permissions (company_id);

-- Workflow Status Map: translation table for admin vs portal status display.
CREATE TABLE IF NOT EXISTS workflow_status_map (
  id                          SERIAL PRIMARY KEY,
  system_status               VARCHAR(50) NOT NULL UNIQUE,
  display_status_admin_lo     VARCHAR(100),
  display_status_admin_en     VARCHAR(100),
  display_status_portal_lo    VARCHAR(100),
  display_status_portal_en    VARCHAR(100),
  color_admin                 VARCHAR(30),
  color_portal                VARCHAR(30),
  sort_order                  INTEGER DEFAULT 0,
  created_at                  TIMESTAMP DEFAULT NOW(),
  updated_at                  TIMESTAMP DEFAULT NOW()
);

-- Seed the canonical workflow stages. Admin sees the full chain; portal
-- collapses pre-approval into a single "In Progress" so company users
-- can't see / lobby individual gates.
INSERT INTO workflow_status_map
  (system_status, display_status_admin_lo, display_status_admin_en,
   display_status_portal_lo, display_status_portal_en,
   color_admin, color_portal, sort_order)
VALUES
  ('draft',              'ຮ່າງ',             'Draft',
                         'ກຳລັງດຳເນີນການ',   'In Progress',
                         '#94a3b8', '#0ea5e9', 10),
  ('submitted',          'ສົ່ງແລ້ວ',         'Submitted',
                         'ກຳລັງດຳເນີນການ',   'In Progress',
                         '#0ea5e9', '#0ea5e9', 20),
  ('manager_review',     'ຫົວໜ້າກວດສອບ',     'Manager Review',
                         'ກຳລັງດຳເນີນການ',   'In Progress',
                         '#f59e0b', '#0ea5e9', 30),
  ('director_approval',  'ຫົວໜ້າກົມອະນຸມັດ', 'Director Approval',
                         'ກຳລັງດຳເນີນການ',   'In Progress',
                         '#f59e0b', '#0ea5e9', 40),
  ('approved',           'ອະນຸມັດແລ້ວ',      'Approved',
                         'ອະນຸມັດແລ້ວ',       'Approved',
                         '#16a34a', '#16a34a', 50),
  ('rejected',           'ຖືກປະຕິເສດ',       'Rejected',
                         'ຖືກປະຕິເສດ',        'Rejected',
                         '#dc2626', '#dc2626', 60)
ON CONFLICT (system_status) DO NOTHING;
