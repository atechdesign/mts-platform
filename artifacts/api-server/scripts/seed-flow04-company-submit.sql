-- ============================================================================
-- Flow 04 company create+submit enablement — DEV/DEMO SEED (Phase 7 portal UX).
-- Run ONLY against a local dev DB (mts_db :5432). NEVER prod / :5555.
--   /opt/homebrew/opt/postgresql@18/bin/psql \
--     "postgresql://postgres:1234@localhost:5432/mts_db" -f scripts/seed-flow04-company-submit.sql
-- Idempotent (merge-safe upserts). After running, restart the API or wait ~30s
-- (permission + flag caches = 30s TTL).
-- Proves the company→gov loop: the company (portal) creates+submits a movement
-- request; it then shows in super_admin's gov review inbox on the admin app.
-- ============================================================================

-- HARD prod guard: this seed enables Flow 04 flags globally + writes a known-
-- password test account, so it must NEVER touch prod. Abort unless on mts_db.
-- ON_ERROR_STOP makes psql HALT on the RAISE (without it psql prints the error but
-- keeps running the writes); BEGIN/COMMIT wraps the seed so the guard aborts it all.
\set ON_ERROR_STOP on
BEGIN;

DO $$
BEGIN
  IF current_database() NOT IN ('mts_db') THEN
    RAISE EXCEPTION 'seed-flow04-company-submit: refusing to run outside the mts_db dev DB (current=%)', current_database();
  END IF;
END $$;

-- Self-heal: company-user login runs resolveCompanyForUser → SELECT company_type
-- FROM companies. On a self-heal-only dev DB that column may be absent → login 500s.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS company_type text;

-- ── Feature flags: read (list) + write (create/submit). Merge-safe (already on). ─
INSERT INTO system_config (key, data)
VALUES ('workflow_feature_flags',
        '{"transport_scenario_v2_read_enabled":{"enabled":true},"transport_scenario_v2_write_enabled":{"enabled":true}}'::jsonb)
ON CONFLICT (key) DO UPDATE
  SET data = system_config.data || EXCLUDED.data, updated_at = now();

-- ── Permission key: grant transport_movement.company to role 'company_user' ──
-- (the login user's canonical role; the perm middleware looks up role_permissions
-- WHERE role_name = canonicalRoleId(role). company_user is also in the portal's
-- COMPANY_ROLE_KEYS so the CompanyShell mounts.)
INSERT INTO role_permissions (role_name, display_name_lao, permission_keys)
VALUES ('company_user', 'ຜູ້ໃຊ້ບໍລິສັດ', '["transport_movement.company"]'::jsonb)
ON CONFLICT (role_name) DO UPDATE
  SET permission_keys = (
        SELECT jsonb_agg(DISTINCT k)
          FROM jsonb_array_elements_text(role_permissions.permission_keys || EXCLUDED.permission_keys) k
      ),
      updated_at = now();

-- ── A PUBLISHED scenario rule so a real company submit resolves an outcome ──
-- Matches destinationType='export_checkpoint' (the value the form sends) →
-- direct_permit. Homoglyph-free (avoids the Lao mineral-string pitfall). The
-- flow04_demo sentinel rule doesn't co-match, so no publish-time ambiguity.
INSERT INTO transport_scenario_rules
  (key, version, priority, condition, outcome, status, effective_from, published_by_user_id, definition_hash)
VALUES ('flow04_company_demo', 1, 20, '{"destinationType":["export_checkpoint"]}'::jsonb,
        'direct_permit', 'published', now(), 17, 'flow04-company-demo-hash')
ON CONFLICT (key, version) DO UPDATE
  SET condition = EXCLUDED.condition, outcome = EXCLUDED.outcome,
      status = 'published', priority = EXCLUDED.priority, updated_at = now();

-- ── Company login: company-aidc@mts.test / company123 (scrypt, self-verified) ──
-- role=company_user + company_id=231 (owner of quota_sales id=1) are load-bearing:
-- the JWT companyId claim = system_users.company_id, and Flow 04 requireCompany()
-- 403s if it's null. category='company' is fine (portal login sends no `app` field).
INSERT INTO system_users (name, email, role, category, status, approval_status, company_id, company_name, password_hash)
SELECT 'AIDC Test Company User', 'company-aidc@mts.test', 'company_user', 'company', 'active', 'approved',
       231, (SELECT name_lao FROM companies WHERE id = 231),
       '7983796a99fd4a10f9d8e8a235eb4d02:c4eb46af154ea3d9dbb22fe05d3c1e3b5178f776299d3adbf39818117dc719d0794717924bf3ffa64499a078163d1174c7312420c6894cccfec06ee59774183a'
ON CONFLICT (email) DO UPDATE
  SET role = 'company_user', category = 'company', status = 'active', approval_status = 'approved',
      company_id = 231, company_name = EXCLUDED.company_name, password_hash = EXCLUDED.password_hash, updated_at = now();

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT id, email, role, category, company_id FROM system_users WHERE email = 'company-aidc@mts.test';
SELECT role_name, permission_keys FROM role_permissions WHERE role_name = 'company_user';
SELECT key, status, outcome, condition FROM transport_scenario_rules WHERE status = 'published' ORDER BY key;
SELECT id AS plan_id, company_id, qty_total,
       COALESCE((SELECT SUM(quantity) FROM sales_plan_reservations WHERE sales_plan_id = 1 AND status = 'held'), 0) AS held
  FROM quota_sales WHERE id = 1;

COMMIT;
