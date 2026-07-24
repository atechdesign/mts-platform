# Project Overview — mts-api-v3

## Purpose

Backend API หลักของระบบ MTS — รับผิดชอบ:
- Business logic — concessions, transport permits, quotas, production tracking
- Data persistence — Postgres + Drizzle ORM
- Authentication / Authorization — JWT + cookies
- File upload — multer
- AI features — chatbot (OpenAI), document OCR, knowledge base
- External integrations — TAXRIS (tax revenue), BCEL (banking), LAOFIDA (scheduling)
- Audit logging
- Scheduled tasks — node-cron

## Tech Stack

| Concern | Tool | Version |
|---|---|---|
| Runtime | Node.js | LTS |
| Language | TypeScript | 5.9 (strict) |
| HTTP framework | Express | 5 (latest) |
| ORM | Drizzle ORM | 0.45 |
| Database | PostgreSQL | (via `pg` driver 8.20) |
| Migration | drizzle-kit | 0.31 (push for dev, generate for prod) |
| Validation | Zod | 3.25 + drizzle-zod 0.8 |
| Auth | jsonwebtoken + cookie-parser | — |
| File upload | multer | 2.1 |
| Scheduling | node-cron | 4.2 |
| AI | OpenAI SDK | 4.97 |
| Fuzzy match | fuzzball | 2.2 |
| Excel | xlsx | 0.18 |
| YAML | yaml | 2.9 |
| API docs | swagger-ui-express | 5 |
| CORS | cors | 2.8 |
| Build (dev) | tsx | 4.21 (watch mode) |
| Build (prod) | esbuild | 0.27 (via `build.ts`) |
| Process manager | PM2 | (via `ecosystem.config.cjs`) |
| Formatter | prettier | 3.8 |

## Architecture — Service-Oriented Layered

```
Client (mts-admin-v3 / mts-portal-v3 / mts-app-v3)
  │ HTTP request
  ▼
Express middleware (cors, json parser, cookie-parser, auth, ...)
  │
  ▼
Router (src/routes/<feature>.ts)         ← path matching + middleware chain
  │
  ▼
Controller (src/controllers/<feature>.controller.ts)  ← parse req, validate, call service, response
  │
  ▼
Service (src/services/<feature>.service.ts)           ← business logic, DB queries
  │
  ▼
Drizzle ORM (src/db/index.ts → src/db/schema/)
  │
  ▼
PostgreSQL
```

**Why this pattern (not Clean Architecture):**
- CRUD-heavy app — simple layered ดีพอ
- Faster onboarding — TS devs understand without learning DDD
- Single language stack — no need for repository interface abstraction
- See ADR 0001 for full rationale

## Folder Layout

```
mts-api-v3/
├── src/
│   ├── index.ts              # Server bootstrap + route registration + schedulers
│   ├── app.ts                # Express app instance + global middlewares
│   ├── routes/               # Express routers (~50)
│   ├── controllers/          # Request handlers (~12)
│   ├── services/             # Business logic + DB queries (~9)
│   ├── db/
│   │   ├── index.ts          # Drizzle client (db instance)
│   │   └── schema/           # Table schemas (~17 files)
│   ├── middlewares/          # Custom Express middlewares
│   ├── schemas/              # Zod validation schemas
│   │   └── generated/        # drizzle-zod auto-gen
│   └── lib/                  # Helpers — schedulers, integrations, swagger, doc number gen
├── drizzle/                  # drizzle-kit generated migrations (when generated)
├── scripts/                  # Maintenance scripts (audit, import)
├── api-spec/                 # API documentation (YAML/JSON)
├── data/                     # Static data files
├── public/uploads/           # File upload destination (multer)
├── claude-rules/             # 📚 best-practice rules
├── .vibecode/                # 📓 daily journals
├── .claude/                  # SessionStart hooks + slash commands
├── build.ts                  # esbuild production build
├── drizzle.config.ts         # Drizzle Kit config
├── ecosystem.config.cjs      # PM2 config
├── print_routes.ts           # Debug: list all routes
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
└── .env / .env.example
```

## Module System

- `"type": "module"` ใน package.json — TypeScript outputs ESM
- Imports ใช้ `.js` extension (Node ESM convention):
  ```typescript
  import { foo } from "./lib/bar.js";  // ✅ NOT "./lib/bar"
  ```
- Build output (`build.ts`) → CommonJS bundle (`dist/index.cjs`) for prod (faster cold start)

## Environment Variables

```bash
# .env (gitignored)
PORT=5001
NODE_ENV=development|production
DATABASE_URL=postgres://user:pass@host:5432/dbname
JWT_SECRET=<32+ chars>
COOKIE_SECRET=<32+ chars>

# AI / OCR
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
AI_SITE_URL=https://mts.example.la
AI_SITE_NAME="MTS Productions"

# TAXRIS
TAXRIS_MODE=sandbox|production
TAXRIS_SANDBOX_BASE_URL=...
TAXRIS_SANDBOX_API_TOKEN=...
TAXRIS_MTS_API_KEY=...
TAXRIS_CALLBACK_ALLOWED_IPS=1.2.3.4,5.6.7.8
TAXRIS_SANDBOX_EXCHANGE_RATE=...
TAXRIS_SANDBOX_DEFAULT_HS_CODE=...
TAXRIS_SANDBOX_DEFAULT_LICENSE_NUMBER=...
TAXRIS_SANDBOX_CREATE_DEBT_PATH=...
TAXRIS_SANDBOX_BILL_STATUS_PATH=...

# OCR token (for OCR endpoint auth)
VITE_MTS_OCR_TOKEN=...
VITE_OCR_API_BASE=...

# Import scripts
MTS_IMPORT_DRY_RUN=0|1
MTS_IMPORT_PURGE_BEFORE=0|1
```

ทุก `.env.example` checked in (ไม่มี secrets), `.env` จริง gitignored

## Build / Dev / Test

```bash
pnpm install              # install deps
pnpm dev                  # tsx watch — PORT=5001 NODE_ENV=development
pnpm typecheck            # tsc --noEmit
pnpm build                # esbuild → dist/index.cjs (CJS bundle, minified)
pnpm start                # node dist/index.cjs (prod)
pnpm db:push              # drizzle-kit push — schema diff to DB (DEV ONLY)
pnpm db:push-force        # force push (destroys data — careful!)

# Scripts
pnpm audit:json-readiness        # check raw data readiness
pnpm import:json-real            # import raw data
pnpm import:json-real:dry        # dry-run
pnpm import:json-real:replace    # purge + replace
pnpm import:json-real:replace:dry  # both
```

⚠️ **No test framework** configured. ถ้าจะเพิ่ม → suggest vitest (compatible with tsx + ESM)

## Production Deployment

- Build: `pnpm build` → `dist/index.cjs`
- Run with PM2: `pm2 start ecosystem.config.cjs`
- Logs: `pm2 logs mts-api-v3`
- Restart: `pm2 restart mts-api-v3`
- Stop: `pm2 stop mts-api-v3`

ecosystem.config.cjs ใช้ `pnpm run dev` ตอนนี้ — production ควรเปลี่ยนเป็น `node dist/index.cjs` (TODO)

## Auth Model

- **Login flow:**
  1. `POST /api/auth/login` { email, password }
  2. Server verify (bcrypt) → return `{ success, user, access_token, refresh_token }`
  3. Server set `Set-Cookie: mts_jwt=<token>; HttpOnly; SameSite=Lax`
- **Protected endpoint:** ตรวจ `Authorization: Bearer <token>` หรือ `Cookie: mts_jwt=<token>`
- **Refresh:** `POST /api/auth/refresh` ใช้ refresh_token
- **Logout:** `POST /api/auth/logout` clear cookie + revoke refresh token

JWT lib: `jsonwebtoken` (HS256)

## Schedulers

- **LAOFIDA Scheduler** (`src/lib/laofida-scheduler.ts`):
  - Loads config from DB on startup
  - Cron jobs for periodic LAOFIDA sync
  - Async startup (don't block server start)
- **Notification Scheduler** (`src/lib/notification-scheduler.ts`):
  - Periodic notification dispatch

Pattern in `src/index.ts`:
```typescript
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  void startLaofidaScheduler();      // async, don't await
  startNotificationScheduler();      // sync
});
```

## External Integrations

| Integration | Purpose | Routes | Lib |
|---|---|---|---|
| OpenAI | Chatbot, OCR | `/api/ai-chat`, `/api/ai-ocr-extract`, `/api/ai-tools` | OpenAI SDK direct in route |
| TAXRIS | Tax revenue | `/api/taxris-demo/*`, `/api/taxris-sandbox/*` | route files |
| BCEL | Bank payment | `/api/bcel/*` | route files |
| LAOFIDA | Scheduling | `/api/laofida/*` | `src/lib/laofida-*.ts` |

## Known Quirks

- `print_routes.ts` — helper script to list all registered routes (useful for verification)
- `update-paths.cjs` / `update-paths.js` — utility for path rewrites (one-off scripts)
- esbuild bundles selective deps (allowlist in `build.ts`) — others stay external
- Drizzle dev workflow: `pnpm db:push` (no migration files); production should use `generate` + commit files
