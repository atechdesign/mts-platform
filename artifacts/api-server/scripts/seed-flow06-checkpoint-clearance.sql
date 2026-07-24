-- ============================================================================
-- Flow 06 checkpoint clearance — DEV/DEMO SEED (Phase 11 officer UX).
-- Run ONLY against a local dev DB (mts_db :5432). NEVER prod / :5555.
--   /opt/homebrew/opt/postgresql@18/bin/psql \
--     "postgresql://postgres:1234@localhost:5432/mts_db" -f scripts/seed-flow06-checkpoint-clearance.sql
-- Idempotent: the demo clearance/manifest are reset to the start state each run;
-- flag + permission + assignment writes are merge/guard-idempotent.
-- After running, restart the API or wait ~30s (flag + permission caches = 30s TTL).
-- Officer = super@mts.com (system_users id 17). Template = the published default.
-- ============================================================================

-- Dev helper: the clearance flow references transport_manifests (Drizzle-only,
-- absent from a self-heal-only dev DB). Minimal stub (the clearance flow only
-- needs the row to exist by id); run `pnpm db:push` before real Flow 03 work.
CREATE TABLE IF NOT EXISTS transport_manifests (id text PRIMARY KEY, company_id integer);

-- ── Reset the demo clearance to the start state (idempotent re-run) ──────────
DELETE FROM checkpoint_clearance_events
  WHERE clearance_id IN (SELECT id FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-0601');
DELETE FROM checkpoint_inspections
  WHERE clearance_id IN (SELECT id FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-0601');
DELETE FROM checkpoint_clearances WHERE manifest_id = 'TM-DEMO-0601';

-- ── Feature flags: gate the clearance reads + inspection writes + exit ───────
-- UPSERT (not bare UPDATE) so a fresh DB with no flags row still gets them.
INSERT INTO system_config (key, data)
VALUES ('workflow_feature_flags',
        '{"checkpoint_clearance_v2_read_enabled":{"enabled":true},"checkpoint_inspection_v2_write_enabled":{"enabled":true},"checkpoint_export_exit_action_enabled":{"enabled":true}}'::jsonb)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data, updated_at = now();

-- ── Permission keys: inspect/exit + template management need explicit grants ─
-- (arrival + reads are flag+assignment only; super_admin is NOT implicitly granted.)
INSERT INTO role_permissions (role_name, display_name_lao, permission_keys)
VALUES ('super_admin', 'ຜູ້ດູແລລະບົບສູງສຸດ', '["checkpoint.release.execute","checkpoint.template.configure"]'::jsonb)
ON CONFLICT (role_name) DO UPDATE
  SET permission_keys = (
        SELECT jsonb_agg(DISTINCT k)
          FROM jsonb_array_elements_text(role_permissions.permission_keys || EXCLUDED.permission_keys) k
      ),
      updated_at = now();

-- ── Active officer assignment (THE authority — rechecked server-side) ───────
-- officer_user_id = system_users.id (=17); open-ended shift = always in-window.
INSERT INTO checkpoint_officer_assignments (officer_user_id, checkpoint_id, active, capability, reason)
SELECT 17, 'CKP-EXPORT-01', true, 'inspect', 'flow06 demo seed'
WHERE NOT EXISTS (
  SELECT 1 FROM checkpoint_officer_assignments
   WHERE officer_user_id = 17 AND checkpoint_id = 'CKP-EXPORT-01' AND active = true);

-- ── The manifest to clear + a clearance approaching that checkpoint ──────────
INSERT INTO transport_manifests (id, company_id) VALUES ('TM-DEMO-0601', NULL)
  ON CONFLICT (id) DO NOTHING;
INSERT INTO checkpoint_clearances (manifest_id, checkpoint_id, status)
  VALUES ('TM-DEMO-0601', 'CKP-EXPORT-01', 'awaiting_vehicle');

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT 'assignment' AS what, officer_user_id::text, checkpoint_id, active::text
  FROM checkpoint_officer_assignments WHERE officer_user_id=17 AND checkpoint_id='CKP-EXPORT-01' AND active=true
UNION ALL
SELECT 'clearance', manifest_id, checkpoint_id, status FROM checkpoint_clearances WHERE manifest_id='TM-DEMO-0601';
SELECT data->'checkpoint_clearance_v2_read_enabled' AS read_flag,
       data->'checkpoint_inspection_v2_write_enabled' AS write_flag,
       data->'checkpoint_export_exit_action_enabled' AS exit_flag
  FROM system_config WHERE key='workflow_feature_flags';
SELECT permission_keys FROM role_permissions WHERE role_name='super_admin';
