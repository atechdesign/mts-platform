-- ============================================================================
-- Flow 04 transport-movement-request gov review — DEV/DEMO SEED (Phase 7 UX).
-- Run ONLY against a local dev DB (mts_db :5432). NEVER prod / :5555.
--   /opt/homebrew/opt/postgresql@18/bin/psql \
--     "postgresql://postgres:1234@localhost:5432/mts_db" -f scripts/seed-flow04-movement-review.sql
-- Idempotent: the demo request/reservation are reset each run (marker
-- scenario_rule_key='flow04_demo'); flag + permission + rule writes are merge-safe.
-- After running, restart the API or wait ~30s (flag + permission caches = 30s TTL).
-- Reviewer = super@mts.com (id 17, super_admin, national scope).
-- ============================================================================

-- HARD prod guard. ON_ERROR_STOP makes psql HALT on the RAISE (without it psql
-- prints the error but keeps running — so the DELETEs/INSERTs below would still
-- commit against a prod tunnel). BEGIN/COMMIT wraps the whole seed in one txn so
-- the guard aborts everything before a single row is touched.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF current_database() NOT IN ('mts_db') THEN
    RAISE EXCEPTION 'seed-flow04-movement-review: refusing to run outside the mts_db dev DB (current=%)', current_database();
  END IF;
END $$;

-- ── Reset prior demo rows (idempotent) ──────────────────────────────────────
-- Marker = decision_input_hash (a FIXED demo sentinel). NEVER key the reset on
-- scenario_rule_key: that is a runtime-computed classification the live scenario
-- engine also stamps onto REAL submits, so a real request could inherit the demo
-- key and be hard-deleted here. A real submit computes a genuine sha256, never
-- this literal, so this DELETE can only ever touch the seeded demo row.
DELETE FROM sales_plan_reservations
  WHERE transport_movement_request_id IN
    (SELECT id FROM transport_movement_requests WHERE decision_input_hash = 'flow04-demo-input-hash');
DELETE FROM transport_movement_requests WHERE decision_input_hash = 'flow04-demo-input-hash';
-- Drop the demo rule too (key 'flow04_demo' is demo-only) so the sentinel-condition
-- rule below is re-created each run instead of a stale wildcard from an old seed.
DELETE FROM transport_scenario_rules WHERE key = 'flow04_demo';

-- ── Feature flags: gate the read (inbox) + the write (review) ───────────────
INSERT INTO system_config (key, data)
VALUES ('workflow_feature_flags',
        '{"transport_scenario_v2_read_enabled":{"enabled":true},"transport_scenario_v2_write_enabled":{"enabled":true}}'::jsonb)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data, updated_at = now();

-- ── Permission key: gov review (super_admin is NOT implicitly granted) ──────
INSERT INTO role_permissions (role_name, display_name_lao, permission_keys)
VALUES ('super_admin', 'ຜູ້ດູແລລະບົບສູງສຸດ', '["transport_movement.review"]'::jsonb)
ON CONFLICT (role_name) DO UPDATE
  SET permission_keys = (
        SELECT jsonb_agg(DISTINCT k)
          FROM jsonb_array_elements_text(role_permissions.permission_keys || EXCLUDED.permission_keys) k
      ),
      updated_at = now();

-- ── A published scenario rule (feature "configured"). SENTINEL condition — it
-- matches nothing real, so it can't intercept/mis-classify a real dev submit
-- (the demo request is pre-inserted with its outcome, so it needs no live match). ─
INSERT INTO transport_scenario_rules
  (key, version, priority, condition, outcome, status, effective_from, published_by_user_id, definition_hash)
VALUES ('flow04_demo', 1, 10, '{"route":["__flow04_demo_sentinel__"]}'::jsonb, 'direct_permit', 'published', now(), 17, 'flow04-demo-hash')
ON CONFLICT DO NOTHING;

-- ── A SUBMITTED movement request (off quota_sales 1) + its HELD reservation ─
WITH plan AS (
  SELECT id AS sales_plan_id, company_id, mineral_type, unit FROM quota_sales WHERE id = 1
), ins AS (
  INSERT INTO transport_movement_requests
    (company_id, sales_plan_id, mineral, quantity, unit, origin, destination,
     destination_type, route, transport_mode, movement_date, status,
     scenario_rule_key, scenario_rule_version, scenario_outcome,
     decision_input_hash, decision_at, lock_version, created_by_user_id)
  SELECT company_id, sales_plan_id, mineral_type, 500, unit,
     'ຫຼວງພະບາງ', 'ດ່ານແດນສະຫວັນ', 'export_checkpoint', 'LPB → SVK', 'truck',
     now() + interval '2 days', 'submitted',
     'flow04_demo', 1, 'direct_permit', 'flow04-demo-input-hash', now(), 0, 17
  FROM plan
  RETURNING id, sales_plan_id
)
INSERT INTO sales_plan_reservations
  (sales_plan_id, transport_movement_request_id, quantity, status, source_type, held_at)
SELECT sales_plan_id, id, 500, 'held', 'transport_scenario', now() FROM ins;

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT r.id, r.status, r.mineral, r.quantity, r.scenario_outcome, r.lock_version,
       (SELECT status FROM sales_plan_reservations WHERE transport_movement_request_id = r.id) AS resv_status
  FROM transport_movement_requests r WHERE r.decision_input_hash = 'flow04-demo-input-hash';
SELECT data->'transport_scenario_v2_read_enabled' AS read_flag,
       data->'transport_scenario_v2_write_enabled' AS write_flag
  FROM system_config WHERE key = 'workflow_feature_flags';

COMMIT;
