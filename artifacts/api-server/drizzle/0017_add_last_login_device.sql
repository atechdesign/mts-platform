-- 0017_add_last_login_device.sql
--
-- Adds `system_users.last_login_device` — a short human-readable label for
-- the device/browser used at the most recent successful login.
--
-- The label is computed from the User-Agent header on /api/auth/login and
-- looks like "Chrome on macOS" / "Safari on iPhone" / "Firefox on Windows".
-- NULL means the user hasn't logged in since the column was added.
--
-- Safe to run more than once.

BEGIN;

ALTER TABLE system_users
  ADD COLUMN IF NOT EXISTS last_login_device text;

COMMIT;
