/**
 * Apply the portal-approvals.ts schema by issuing CREATE TABLE IF NOT EXISTS
 * statements directly via the pool. This sidesteps drizzle-kit's interactive
 * rename-conflict prompt while still being idempotent. Run once per env:
 *
 *   pnpm tsx scripts/push-approval-tables.ts
 */
import { pool } from "../src/db";

const STATEMENTS = [
  // Base tables (some may already exist from earlier migrations)
  `CREATE TABLE IF NOT EXISTS register_requests (
    id SERIAL PRIMARY KEY,
    track_id TEXT NOT NULL UNIQUE,
    business_id TEXT,
    business_data JSONB,
    contact_email TEXT,
    contact_phone TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    reviewer_notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS otp_codes (
    id SERIAL PRIMARY KEY,
    contact TEXT NOT NULL,
    channel TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS company_verifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER,
    company_id INTEGER,
    tin TEXT,
    company_data JSONB,
    sections JSONB,
    location_details JSONB,
    status TEXT NOT NULL DEFAULT 'pending',
    reviewer_notes TEXT,
    submitted_at TIMESTAMP DEFAULT NOW(),
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS workflow_templates (
    id SERIAL PRIMARY KEY,
    module_id TEXT NOT NULL,
    name_lao TEXT NOT NULL,
    name_en TEXT DEFAULT '',
    description TEXT DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_wf_templates_module ON workflow_templates (module_id)`,
  `CREATE INDEX IF NOT EXISTS idx_wf_templates_active ON workflow_templates (is_active)`,

  `CREATE TABLE IF NOT EXISTS workflow_steps (
    id SERIAL PRIMARY KEY,
    workflow_id INTEGER NOT NULL REFERENCES workflow_templates(id) ON DELETE CASCADE,
    step_name TEXT NOT NULL,
    step_order INTEGER NOT NULL,
    assigned_role TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_terminal BOOLEAN NOT NULL DEFAULT FALSE,
    sla_hours INTEGER,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_wf_step_order ON workflow_steps (workflow_id, step_order)`,
  `CREATE INDEX IF NOT EXISTS idx_wf_steps_workflow ON workflow_steps (workflow_id)`,

  `CREATE TABLE IF NOT EXISTS registration_approvals (
    id SERIAL PRIMARY KEY,
    registration_id INTEGER NOT NULL REFERENCES register_requests(id) ON DELETE CASCADE,
    workflow_step_id INTEGER NOT NULL REFERENCES workflow_steps(id),
    step_order INTEGER NOT NULL,
    assigned_role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    comment TEXT,
    actor_id INTEGER,
    actor_name TEXT,
    actor_role TEXT,
    acted_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_reg_approvals_reg ON registration_approvals (registration_id)`,
  `CREATE INDEX IF NOT EXISTS idx_reg_approvals_status ON registration_approvals (status)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_reg_approval_step ON registration_approvals (registration_id, workflow_step_id)`,

  `CREATE TABLE IF NOT EXISTS company_verification_approvals (
    id SERIAL PRIMARY KEY,
    verification_id INTEGER NOT NULL REFERENCES company_verifications(id) ON DELETE CASCADE,
    section_key TEXT NOT NULL,
    workflow_step_id INTEGER REFERENCES workflow_steps(id),
    step_order INTEGER,
    assigned_role TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    comment TEXT,
    actor_id INTEGER,
    actor_name TEXT,
    actor_role TEXT,
    acted_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cv_approvals_ver ON company_verification_approvals (verification_id)`,
  `CREATE INDEX IF NOT EXISTS idx_cv_approvals_section ON company_verification_approvals (section_key)`,
  `CREATE INDEX IF NOT EXISTS idx_cv_approvals_status ON company_verification_approvals (status)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_cv_approval_section ON company_verification_approvals (verification_id, section_key)`,
];

async function main() {
  console.log("[push-approval-tables] starting");
  for (const stmt of STATEMENTS) {
    const preview = stmt.replace(/\s+/g, " ").slice(0, 70);
    console.log(`  → ${preview}...`);
    await pool.query(stmt);
  }
  console.log("[push-approval-tables] done");
  await pool.end();
  process.exit(0);
}

main().catch(async (err) => {
  console.error("[push-approval-tables] FAILED:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
