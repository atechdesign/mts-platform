-- Add approval-workflow columns to sales_declarations.
-- Idempotent: uses ADD COLUMN IF NOT EXISTS so re-running on an
-- already-migrated DB is a no-op. The same shape is also enforced
-- at runtime by ProductionService.ensureSalesDeclarationApprovalCols
-- so cold environments self-heal on first POST.
ALTER TABLE sales_declarations
  ADD COLUMN IF NOT EXISTS workflow_id INTEGER,
  ADD COLUMN IF NOT EXISTS current_step INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_sd_workflow_id
  ON sales_declarations (workflow_id);
CREATE INDEX IF NOT EXISTS idx_sd_approval_status
  ON sales_declarations (approval_status);
