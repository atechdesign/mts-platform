-- ============================================================================
-- Flow 05 monitoring — DEV/DEMO SEED (Phase 9 admin dashboard).
-- Run ONLY against a local dev DB (mts_db :5432). NEVER prod / :5555.
--   /opt/homebrew/opt/postgresql@18/bin/psql \
--     "postgresql://postgres:1234@localhost:5432/mts_db" -f scripts/seed-flow05-monitoring.sql
-- Idempotent: demo rows are marked (device_id 'DEMO-*', dedupe_key 'demo:*') and
-- cleared before re-insert. Feature-flag + permission grants are merge-idempotent.
-- After running, restart the API or wait ~30s (flag + permission caches = 30s TTL).
-- ============================================================================

-- Dev helper: the checkpoint projection LEFT JOINs transport_manifests (a
-- Drizzle-only table absent from a self-heal-only dev DB). This stub carries ONLY
-- the two columns that JOIN needs (id, company_id) — it is NOT the full Flow 03
-- manifest table. If you later exercise real Flow 03 manifest code on this dev DB,
-- run `pnpm db:push` first so the real full-shape table is created (db:push then
-- non-destructively adds the remaining columns to this stub). No-op on prod (the
-- real table already exists there).
CREATE TABLE IF NOT EXISTS transport_manifests (id text PRIMARY KEY, company_id integer);

-- ── Clear prior demo rows (idempotent re-run) ──────────────────────────────
DELETE FROM monitoring_alert_events WHERE incident_id IN
  (SELECT id FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'demo:%');
DELETE FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'demo:%';
DELETE FROM checkpoint_passage_events WHERE source_event_id LIKE 'demo:%';
DELETE FROM monitoring_sources WHERE device_id LIKE 'DEMO-%';

-- ── monitoring_sources: 2 LIVE, 1 STALE, 1 UNAVAILABLE, 1 NOT_CONFIGURED ────
-- classifyFreshness: age<fresh=live, fresh<age<ceiling=stale, age>ceiling|NULL=
-- unavailable, disabled=not_configured. (fresh=5min, ceiling=1h by default.)
INSERT INTO monitoring_sources
  (source_type, company_id, concession_project_id, checkpoint_id, device_id, location, fresh_window_ms, stale_ceiling_ms, enabled, last_observed_at) VALUES
 ('gps',             1, 1, NULL,     'DEMO-GPS-01',  'Route SVK–VTE',          300000, 3600000, true,  now() - interval '30 seconds'), -- LIVE (in-transit)
 ('drone',           1, 1, NULL,     'DEMO-DRONE-A1','Sepon pit',              300000, 3600000, true,  now() - interval '2 minutes'),  -- LIVE (mine-area)
 ('wim',             1, 1, 'CP-SVK', 'DEMO-WIM-01',  'Savannakhet weighbridge',300000, 3600000, true,  now() - interval '20 minutes'), -- STALE (checkpoint)
 ('cctv',            2, 2, NULL,     'DEMO-CCTV-B2', 'Phonsavan gate',         300000, 3600000, true,  NULL),                          -- UNAVAILABLE (never reported)
 ('production_feed', 3, 3, NULL,     'DEMO-PROD-C3', 'Crusher line',           NULL,   NULL,    false, now());                         -- NOT_CONFIGURED (disabled)

-- ── monitoring_alert_incidents: 1 OPEN orange + 2 OPEN red (distinct keys) ──
INSERT INTO monitoring_alert_incidents
  (dedupe_key, rule_key, rule_version, severity, company_id, concession_project_id, manifest_id, status, first_observed_at, last_observed_at) VALUES
 ('demo:overweight_soft|CP-SVK', 'overweight_soft', 1, 'orange', 1, 1, NULL,     'open', now() - interval '15 minutes', now() - interval '3 minutes'),
 ('demo:overweight_hard|CP-SVK', 'overweight_hard', 1, 'red',    1, 1, NULL,     'open', now() - interval '10 minutes', now() - interval '1 minute'),
 ('demo:route_deviation|M-DEMO', 'route_deviation', 1, 'red',    2, 2, 'M-DEMO', 'open', now() - interval '25 minutes', now() - interval '5 minutes');
INSERT INTO monitoring_alert_events (incident_id, event_type, actor_role, payload)
  SELECT id, 'opened', 'system', jsonb_build_object('reason', rule_key)
    FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'demo:%';

-- ── checkpoint_passage_events: recentPassages for the checkpoint dimension ──
INSERT INTO checkpoint_passage_events
  (manifest_id, checkpoint_id, device_id, plate, observed_weight_kg, correlation_status, source_event_id, observed_at) VALUES
 (NULL, 'CP-SVK', 'DEMO-WIM-01', 'ກຂ 1234', 42000, 'unmatched', 'demo:evt-1', now() - interval '20 minutes'),
 (NULL, 'CP-SVK', 'DEMO-WIM-01', 'ກຂ 5678', 51000, 'unmatched', 'demo:evt-2', now() - interval '18 minutes');

-- ── Feature flags: gate the read projections + the incident actions ─────────
-- UPSERT (not bare UPDATE) so a fresh DB with no workflow_feature_flags row still
-- gets the flags instead of a silent 0-row no-op.
INSERT INTO system_config (key, data)
VALUES ('workflow_feature_flags', '{"monitoring_v2_read_enabled":{"enabled":true},"monitoring_alert_actions_enabled":{"enabled":true}}'::jsonb)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data, updated_at = now();

-- ── Permission keys: super_admin is NOT implicitly granted these ────────────
-- UPSERT + dedupe-merge (display_name_lao has no default, so it's supplied for the
-- fresh-insert path; the DO UPDATE preserves any keys already granted).
INSERT INTO role_permissions (role_name, display_name_lao, permission_keys)
VALUES ('super_admin', 'ຜູ້ດູແລລະບົບສູງສຸດ',
        '["monitoring.read.own","monitoring.read.national","monitoring.alert.acknowledge","monitoring.alert.resolve","monitoring.source.configure"]'::jsonb)
ON CONFLICT (role_name) DO UPDATE
  SET permission_keys = (
        SELECT jsonb_agg(DISTINCT k)
          FROM jsonb_array_elements_text(role_permissions.permission_keys || EXCLUDED.permission_keys) k
      ),
      updated_at = now();

-- ── Verify (a 0-row flag/perm write would show here) ────────────────────────
SELECT source_type, enabled, last_observed_at FROM monitoring_sources WHERE device_id LIKE 'DEMO-%' ORDER BY source_type;
SELECT severity, status, count(*) FROM monitoring_alert_incidents WHERE dedupe_key LIKE 'demo:%' GROUP BY 1,2 ORDER BY 1,2;
SELECT data->'monitoring_v2_read_enabled' AS read_flag, data->'monitoring_alert_actions_enabled' AS action_flag
  FROM system_config WHERE key='workflow_feature_flags';
SELECT permission_keys FROM role_permissions WHERE role_name='super_admin';
