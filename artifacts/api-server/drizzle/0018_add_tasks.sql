-- 0018_add_tasks.sql
--
-- Adds the `tasks` table — backing store for the unified Inbox/Tasks
-- surface in mts-admin-v3.
--
-- The table holds BOTH manually-created tasks and system-generated
-- entries (approval queue items, alarm follow-ups). The `source`
-- column lets the frontend filter the three buckets:
--   - manual            → user created via /tasks UI
--   - system:approval   → auto-created when an SD/Quota/etc. is submitted
--   - system:alert      → auto-created from an alarm (license expiry, …)
--
-- `target_url` is the deep-link back to the source module so the
-- "Go to source" button on each task row knows where to navigate.
-- `source_module` + `source_ref_id` is the reverse pointer used by the
-- auto-close logic (when an SD is approved we look up its task by
-- ("sales_declaration", :id) and mark it done).
--
-- Safe to run more than once.

BEGIN;

CREATE TABLE IF NOT EXISTS tasks (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  description   TEXT DEFAULT '',
  status        VARCHAR(32) NOT NULL DEFAULT 'open',
  priority      VARCHAR(16) NOT NULL DEFAULT 'normal',
  source        VARCHAR(32) NOT NULL DEFAULT 'manual',
  project       TEXT DEFAULT '',
  assignee      TEXT DEFAULT '',
  owner_email   VARCHAR(255) DEFAULT '',
  due           TIMESTAMP,
  tags          JSONB DEFAULT '[]'::jsonb,
  target_url    TEXT DEFAULT '',
  target_label  TEXT DEFAULT '',
  source_module VARCHAR(64) DEFAULT '',
  source_ref_id INTEGER,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at  TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tasks_owner       ON tasks (owner_email);
CREATE INDEX IF NOT EXISTS idx_tasks_status      ON tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_source      ON tasks (source);
CREATE INDEX IF NOT EXISTS idx_tasks_source_ref  ON tasks (source_module, source_ref_id);

COMMIT;
