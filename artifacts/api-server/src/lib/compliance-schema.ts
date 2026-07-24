import { pool } from "../db";
import { logger } from "./logger";

let ensured = false;

async function run(label: string, sql: string) {
  try {
    await pool.query(sql);
  } catch (err) {
    logger.warn({ err }, `[compliance-schema] ${label} failed`);
  }
}

export async function ensureComplianceWorkflowSchema() {
  if (ensured) return;
  await run(
    "production_plans.compliance",
    `ALTER TABLE production_plans
       ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
       ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
       ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
       ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now()`,
  );
  await run(
    "production_actuals.compliance",
    `ALTER TABLE production_actuals
       ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id),
       ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
       ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
       ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
       ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now()`,
  );
  await run(
    "mineral_quality.compliance",
    `ALTER TABLE mineral_quality
       ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
       ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
       ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
       ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
       ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
       ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now()`,
  );
  await run(
    "company_machineries.table",
    `CREATE TABLE IF NOT EXISTS company_machineries (
       id serial PRIMARY KEY,
       company_id integer NOT NULL REFERENCES companies(id),
       name varchar(255) NOT NULL,
       brand varchar(100),
       model varchar(100),
       year integer,
       serial_no varchar(100),
       photo_url text,
       document_url text,
       status varchar(50) DEFAULT 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ',
       created_at timestamp DEFAULT now(),
       updated_at timestamp DEFAULT now()
     )`,
  );
  await run(
    "company_machineries.compliance",
    `ALTER TABLE company_machineries
       ADD COLUMN IF NOT EXISTS company_id integer,
       ADD COLUMN IF NOT EXISTS name varchar(255) DEFAULT '',
       ADD COLUMN IF NOT EXISTS brand varchar(100),
       ADD COLUMN IF NOT EXISTS model varchar(100),
       ADD COLUMN IF NOT EXISTS year integer,
       ADD COLUMN IF NOT EXISTS serial_no varchar(100),
       ADD COLUMN IF NOT EXISTS photo_url text,
       ADD COLUMN IF NOT EXISTS document_url text,
       ADD COLUMN IF NOT EXISTS status varchar(50) DEFAULT 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ',
       ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
       ADD COLUMN IF NOT EXISTS asset_type varchar(20) DEFAULT 'equipment',
       ADD COLUMN IF NOT EXISTS registration_no varchar(50),
       ADD COLUMN IF NOT EXISTS capacity_tons integer,
       ADD COLUMN IF NOT EXISTS gps_imei varchar(50),
       ADD COLUMN IF NOT EXISTS operating_hours integer,
       ADD COLUMN IF NOT EXISTS calibration_due_date timestamp,
       ADD COLUMN IF NOT EXISTS last_inspection_date timestamp,
       ADD COLUMN IF NOT EXISTS approval_status varchar(32) DEFAULT 'approved',
       ADD COLUMN IF NOT EXISTS submitted_by_user_id integer,
       ADD COLUMN IF NOT EXISTS submitted_at timestamp,
       ADD COLUMN IF NOT EXISTS approved_by_user_id integer,
       ADD COLUMN IF NOT EXISTS approved_at timestamp,
       ADD COLUMN IF NOT EXISTS rejection_reason text,
       ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now(),
       ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now()`,
  );
  await run(
    "compliance.indexes",
    `CREATE INDEX IF NOT EXISTS idx_pp_company ON production_plans(company_id);
     CREATE INDEX IF NOT EXISTS idx_pp_concession_project ON production_plans(concession_project_id);
     CREATE INDEX IF NOT EXISTS idx_pp_approval_status ON production_plans(approval_status);
     CREATE INDEX IF NOT EXISTS idx_pa_company ON production_actuals(company_id);
     CREATE INDEX IF NOT EXISTS idx_pa_concession_project ON production_actuals(concession_project_id);
     CREATE INDEX IF NOT EXISTS idx_pa_approval_status ON production_actuals(approval_status);
     CREATE INDEX IF NOT EXISTS idx_mq_company ON mineral_quality(company_id);
     CREATE INDEX IF NOT EXISTS idx_mq_concession_project ON mineral_quality(concession_project_id);
     CREATE INDEX IF NOT EXISTS idx_mq_approval_status ON mineral_quality(approval_status);
     CREATE INDEX IF NOT EXISTS idx_cm_company ON company_machineries(company_id);
     CREATE INDEX IF NOT EXISTS idx_cm_concession_project ON company_machineries(concession_project_id);
     CREATE INDEX IF NOT EXISTS idx_cm_approval_status ON company_machineries(approval_status);`,
  );
  await run(
    "company_machineries.demo_seed_status",
    `UPDATE company_machineries
        SET approval_status = 'pending_review',
            status = 'ລໍຖ້າຢືນຢັນຂໍ້ມູນ',
            updated_at = now()
      WHERE company_id = 1
        AND concession_project_id IS NULL
        AND serial_no = 'EX92830'
        AND name = 'Excavator ລົດຂຸດ'
        AND COALESCE(approval_status, 'approved') = 'approved'`,
  );
  ensured = true;
}
