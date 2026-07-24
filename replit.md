# MTS Platform (Mineral Tracking System)

Lao government mineral tracking platform: public portal, admin back-office, mobile app, and a shared Express API. Ported as-is from four private GitHub repos (mts-portal-v3, mts-admin-v3, mts-app-v3, mts-api-v3).

## Run & Operate

- Workflows run all four artifacts; use `restart_workflow`, never root `pnpm dev`
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-server run db:push` — push Drizzle schema (dev only)
- API dev server loads `artifacts/api-server/.env` (gitignored) via `--env-file`; secrets `JWT_SECRET`, `QUICK_LOGIN_ENC_KEY`, `DATABASE_URL` come from workspace env
- Seed order (fresh DB): `seed-department-roles.ts` → `seed-checkpoint-officer.ts` (with `MTS_DEFAULT_CHECKPOINT_PASSWORD=12345678`) → `seed-wim-role.ts` → `seed-transport-role.ts` → `seed-company-test-user.ts` → `seed-calc-approvers.ts` → `seed-role-quick-login.ts` → `seed-role-display-labels.ts` (all via `npx tsx --env-file=.env scripts/<name>.ts` from `artifacts/api-server`)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Portal: Next.js 15 (standalone output), React 18, port 25265, path `/`
- Admin: Vite + React 19, port 23744, path `/admin`
- Mobile: Expo SDK 54 (expo-router), path `/mobile` (uses `$REPLIT_EXPO_DEV_DOMAIN`)
- API: Express 5 + Drizzle ORM + PostgreSQL, port 8080, paths `/api` and `/uploads`

## Where things live

- `artifacts/api-server/src/db/schema/` — Drizzle schema (source of truth for most tables)
- `artifacts/api-server/src/routes/index.ts` — route mount order (order matters, see Gotchas)
- `artifacts/portal/scripts/prepare-standalone.mjs` + `start-standalone.mjs` — production standalone launch
- `artifacts/mobile/.env` — `EXPO_PUBLIC_API_URL` (dev: points at the workspace proxy domain)

## Architecture decisions

- Legacy tables `calculations` and `permit_requests` are NOT in the Drizzle schema; they self-heal via `CREATE TABLE IF NOT EXISTS` inside `ensureCalculationSchema` (calculations.ts) and `ensurePermitSchema` (permits.ts)
- Portal legacy code calls `/api/v1/*`; the API server has a rewrite shim in `src/app.ts` mapping `/api/v1/*` → `/api/*`
- Quick-login tile passwords are AES-256-GCM encrypted with a key derived from `QUICK_LOGIN_SECRET || JWT_SECRET`
- `expo-asset@12.0.13` is patched via pnpm `patchedDependencies` (https scheme fix)
- Portal pins `react`/`react-dom` type resolution to its local `@types/react@18` via tsconfig `paths` (hoisted root has v19)

## Product

- Portal (`/`): public landing + company self-service (registration, declarations, monthly reports)
- Admin (`/admin`): ministry back-office — quotas, permits, calculations, approvals, checkpoints
- Mobile (`/mobile`): field app for officers and companies
- Demo logins: `it@mts.test`/`itdept123` (admin), see quick-login tiles on `/admin` login page

## Gotchas

- Route mount order in `src/routes/index.ts` is load-bearing: `quickLoginRouter`, `healthRouter`, and `portalCmsRouter` must stay BEFORE `quotasRouter` (its router-level `requireAuth` 401s everything mounted after it)
- Redis is optional; cache falls back gracefully (ECONNREFUSED warnings at startup are harmless)
- `LAOFIDA_USERNAME`/`LAOFIDA_PASSWORD` not set — gateway sync auth will fail (external gov API, needs real credentials)
- Package firewall blocks jspdf <4.2.1 and some next versions; portal uses jspdf ^4.2.0 and next 15.5.12
