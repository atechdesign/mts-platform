-- Pre-selected user list for the quick-login screen on the auth page.
-- Each row is one tile shown to the user (email, display name, role, profile
-- image, optional PIN). Already defined in Drizzle TS (admin.ts) but never
-- had a matching migration file, so DBs built before pnpm push won't have it.
--
-- Run via: cd packages/db && pnpm push    (drizzle-kit push)
-- Or apply directly via psql: psql "$DATABASE_URL" -f drizzle/0009_add_quick_login_users.sql

CREATE TABLE IF NOT EXISTS "quick_login_users" (
  "id" serial PRIMARY KEY NOT NULL,
  "email" text NOT NULL UNIQUE,
  "name" text DEFAULT '' NOT NULL,
  "role" text DEFAULT '' NOT NULL,
  "profile_image" text,
  "pin" text,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
