# MTS API v3 — CLAUDE.md

## Project Overview

**MTS API v3** — Backend API หลักของระบบ **MTS (Mineral Tracking System)** — รับผิดชอบ business logic, data persistence, auth, audit, AI/OCR, external integrations (TAXRIS / BCEL / LAOFIDA)

**Status:** ✅ Has code (~50 routes, ~17 DB schema files, ~12 controllers, ~9 services)

**Stack:** Node.js + TypeScript + Express 5 + Drizzle ORM + PostgreSQL + Zod + OpenAI SDK + multer + node-cron + Swagger UI

⚠️ **v3 ≠ v2** — v3 ใช้ Node/Express/Drizzle. v2 ใช้ Go/Echo/GORM. อย่าใช้ Clean Architecture (4 layers) จาก v2 — v3 ใช้ layered pattern แบบง่ายกว่า: Route → Controller → Service → Drizzle

---

## 🌀 Vibecode Workflow

**ตอน start session:**
1. อ่านไฟล์ล่าสุดใน `.vibecode/` (SessionStart hook จะ cat ให้)
2. อ่าน CLAUDE.md นี้ + `claude-rules/*.md` ที่เกี่ยวกับงาน
3. ถ้ามี **Chat Handoff** block → อ่านส่วนนั้นก่อน
4. ยืนยัน goal กับ user

**ตอน end session:**
1. Append session block ใน `.vibecode/YYYY-MM-DD.md`
2. กระทบ project อื่น (API contract เปลี่ยน, DB schema เปลี่ยน) → mirror ลง root `.vibecode/YYYY-MM-DD.md`
3. ถ้า context ใกล้เต็ม → `/handoff`

---

## Tech Stack (Actual)

| Concern | Tool |
|---|---|
| Runtime | Node.js (latest LTS) |
| Language | TypeScript 5.9 (strict) |
| Web framework | Express 5 (latest, native async) |
| ORM | Drizzle ORM v0.45 |
| Database | PostgreSQL (driver: `pg`) |
| Schema migration (dev) | drizzle-kit push (no migration files) |
| Schema migration (prod) | drizzle-kit generate (output → `drizzle/`) |
| Validation | Zod + drizzle-zod |
| Auth | JWT (jsonwebtoken — see lib/) + cookie-parser |
| File upload | multer (in `src/middlewares/upload.middleware.ts`) |
| Logging | console (TODO: pino) |
| API docs | Swagger UI (`/api-docs` via `lib/swagger.ts`) |
| Cache | Redis 8.x via `ioredis` (`lib/cache.ts` — tag-based invalidation, fail-open) |
| Scheduling | node-cron (laofida-scheduler, notification-scheduler) |
| AI | OpenAI SDK |
| OCR | tesseract.js (in deps), backend OCR via `/api/ai-ocr-extract` |
| Fuzzy matching | fuzzball |
| Excel | xlsx |
| Hot reload | tsx watch (`tsx watch --env-file=.env ./src/index.ts`) |
| Production build | esbuild via `build.ts` → `dist/index.cjs` (CJS bundle) |
| Production process manager | PM2 via `ecosystem.config.cjs` |
| CORS | `cors` middleware |
| External integrations | TAXRIS, BCEL, LAOFIDA, OpenAI |

---

## Architecture — Service-Oriented Layered

```
Request → Express middleware (cors, auth, body parser)
        → Router (src/routes/<feature>.ts)
        → Controller (src/controllers/<feature>.controller.ts)
        → Service (src/services/<feature>.service.ts)
        → Drizzle (src/db/...)
        → PostgreSQL
```

⚠️ **ไม่ใช่** Clean Architecture / Hexagonal — v3 ใช้ pattern ง่ายกว่า:
- **Route** = HTTP path + middleware + delegate to controller
- **Controller** = parse req, validate (Zod), call service, format response
- **Service** = business logic + DB queries (via Drizzle)
- **Schema** = Drizzle table definitions (`src/db/schema/*.ts`)

Controllers/services อาจ optional ถ้า route เล็ก — บาง route handler เขียน inline ใน `src/routes/<feature>.ts` เลยก็ได้

---

## Folder Structure (Actual)

```
mts-api-v3/
├── src/
│   ├── index.ts              # Entry point — Express bootstrap, register routes, start schedulers
│   ├── app.ts                # Express app instance + global middlewares
│   ├── routes/               # ~50 Express routers
│   │   ├── index.ts          # Default router (mounts sub-routes at /api)
│   │   ├── companies.ts
│   │   ├── concessions-api.ts
│   │   ├── permits.ts
│   │   ├── quotas.ts
│   │   ├── transport.ts
│   │   ├── movement-requests.ts
│   │   ├── stockpiles.ts
│   │   ├── company-machineries.ts
│   │   ├── master-data.ts
│   │   ├── hr.ts
│   │   ├── production.ts
│   │   ├── organization.ts
│   │   ├── upload.ts
│   │   ├── ai-chat.ts        # AI endpoints
│   │   ├── ai-knowledge.ts
│   │   ├── ai-ocr-extract.ts
│   │   ├── ai-tools.ts
│   │   ├── ocr-screenshot.ts
│   │   ├── taxris-demo.ts    # External integrations
│   │   ├── taxris-sandbox.ts
│   │   ├── bcel.ts
│   │   ├── laofida.ts
│   │   ├── dashboard-api.ts
│   │   ├── financial-dashboard.ts
│   │   ├── gov-revenue-api.ts
│   │   ├── notifications.ts
│   │   ├── audit-logs.ts
│   │   ├── users.ts
│   │   ├── health.ts
│   │   ├── config.ts
│   │   └── __tests__/        # Tests
│   ├── controllers/          # Request handlers (~12)
│   │   ├── concessions.controller.ts
│   │   ├── customs.controller.ts
│   │   ├── dashboard.controller.ts
│   │   ├── gov-revenue.controller.ts
│   │   ├── hr.controller.ts
│   │   ├── master-data.controller.ts
│   │   ├── production.controller.ts
│   │   ├── quotas.controller.ts
│   │   ├── stockpiles.controller.ts
│   │   ├── tax.controller.ts
│   │   ├── transport.controller.ts
│   │   └── upload.controller.ts
│   ├── services/             # Business logic + DB queries (~9)
│   │   ├── concession-projects.service.ts
│   │   ├── customs.service.ts
│   │   ├── gov-revenue.service.ts
│   │   ├── hr.service.ts
│   │   ├── master-data.service.ts
│   │   ├── production.service.ts
│   │   ├── quotas-db.service.ts
│   │   ├── stockpiles.service.ts
│   │   └── transport.service.ts
│   ├── db/
│   │   ├── index.ts          # Drizzle client (db instance)
│   │   └── schema/           # Drizzle table schemas
│   │       ├── index.ts      # re-exports all
│   │       ├── companies.ts
│   │       ├── concessions.ts
│   │       ├── customs.ts
│   │       ├── hr.ts
│   │       ├── machineries.ts
│   │       ├── production.ts
│   │       ├── quotas.ts
│   │       ├── revenue.ts
│   │       ├── stockpiles.ts
│   │       ├── transport.ts
│   │       ├── audit-logs.ts
│   │       ├── ai-knowledge.ts
│   │       ├── admin.ts
│   │       ├── internal.ts
│   │       ├── laofida.ts
│   │       ├── market.ts
│   │       └── taxris.ts
│   ├── middlewares/
│   │   └── upload.middleware.ts  # multer file upload
│   ├── schemas/              # Zod validation schemas
│   │   ├── index.ts
│   │   └── generated/        # drizzle-zod auto-gen
│   └── lib/
│       ├── documentNumber.ts        # Doc number generator
│       ├── laofida-scheduler.ts     # node-cron LAOFIDA sync
│       ├── laofida-sync.ts
│       ├── notification-scheduler.ts # node-cron notifications
│       ├── storage.ts                # File storage helper
│       ├── swagger.ts                # Swagger UI setup
│       ├── workflowPermissions.ts
│       └── sync/                     # Cross-system sync logic
├── drizzle/                   # drizzle-kit generated migrations (when generated)
├── scripts/                   # Maintenance scripts (audit, import, etc.)
│   ├── audit-json-readiness.ts
│   ├── import-json-to-db.ts
│   └── ...
├── api-spec/                  # API spec docs (YAML/JSON)
├── data/                      # Static data files (json/xlsx)
├── public/                    # Static assets
│   └── uploads/               # Uploaded files (multer destination)
├── claude-rules/              # 📚 best-practice rules
├── .vibecode/                 # 📓 daily journals
├── .claude/
│   ├── settings.json
│   └── commands/
├── .env                       # PORT, DATABASE_URL, JWT_SECRET, AI_*, TAXRIS_*, ...
├── .env.example
├── build.ts                   # esbuild script
├── drizzle.config.ts          # Drizzle Kit config
├── ecosystem.config.cjs       # PM2 config
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
└── print_routes.ts            # Debug helper — list all registered routes
```

---

## 📚 Rules Reference

| Rule | สำหรับเมื่อ |
|---|---|
| [Project Overview](claude-rules/project-overview.md) | scope, tech stack, env setup |
| [Express Architecture](claude-rules/express-architecture.md) | Route → Controller → Service pattern, middlewares, error handling |
| [Drizzle Database Rules](claude-rules/drizzle-database-rules.md) | schema patterns, migrations, audit fields, transactions, query patterns |
| [API Conventions](claude-rules/api-conventions.md) | REST patterns, response shape, request validation (Zod), error codes |
| [TypeScript Standards](claude-rules/typescript-standards.md) | strict mode, types, imports |
| [Security Guidelines](claude-rules/security-guidelines.md) | OWASP, input validation, secrets, auth, rate limiting |
| [Performance Guide](claude-rules/performance-guide.md) | connection pooling, indexing, caching, profiling |
| [AI/OCR Integration](claude-rules/ai-ocr-integration.md) | OpenAI SDK, OCR endpoints, AI tools |
| [External Integrations](claude-rules/external-integrations.md) | TAXRIS, BCEL, LAOFIDA patterns |
| [Decision Log (ADR)](claude-rules/decisions/README.md) | architectural decisions |

## ⚡ Slash Commands

- `/start-day` — load yesterday's journal + git state + propose plan
- `/end-day` — append session block + carry-over
- `/new-feature <name>` — scaffold new feature ตาม Route → Controller → Service recipe
- `/new-endpoint <name>` — scaffold new endpoint ใน existing feature
- `/api-contract-change` — guide ผ่าน checklist + mirror to affected projects
- `/handoff` — prepare context handoff for new chat

## 🤝 Multi-Agent
- **Claude Code:** อ่าน `CLAUDE.md` (this file)
- **Codex / Cursor / others:** อ่าน `AGENTS.md`

---

## ⚡ Quick Reference

### Feature Recipe (5 steps)

When adding a new feature `X`:

1. **Drizzle schema** → `src/db/schema/x.ts` + export from `index.ts` → `pnpm db:push` (dev)
2. **Zod schema** (optional) → `src/schemas/x.ts` via `drizzle-zod` `createInsertSchema(table)`
3. **Service** → `src/services/x.service.ts` (DB queries via Drizzle, business logic)
4. **Controller** → `src/controllers/x.controller.ts` (parse req, validate, call service, response)
5. **Route** → `src/routes/x.ts` + register ใน `src/index.ts`:
   ```typescript
   import xRouter from "./routes/x";
   app.use("/api/x", xRouter);
   ```

Full example in `claude-rules/express-architecture.md`

---

## Commands

```bash
# Development
pnpm install
pnpm dev              # tsx watch — PORT=5001 NODE_ENV=development
pnpm typecheck        # tsc --noEmit

# Database (Drizzle)
pnpm db:push          # push schema diff to DEV DB (no migration files)
pnpm db:push-force    # force push (drops/renames data — careful!)
# Production: ใช้ drizzle-kit generate + commit migration files

# Build / Production
pnpm build            # esbuild → dist/index.cjs (CJS bundle)
pnpm start            # node dist/index.cjs

# PM2 (Production)
pm2 start ecosystem.config.cjs
pm2 logs mts-api-v3

# Data import scripts
pnpm audit:json-readiness
pnpm import:json-real
pnpm import:json-real:dry           # MTS_IMPORT_DRY_RUN=1
pnpm import:json-real:replace       # MTS_IMPORT_PURGE_BEFORE=1
pnpm import:json-real:replace:dry   # both
```

---

## 🗺️ What Goes Where

| ทำงาน... | ไป folder ไหน |
|---|---|
| New DB table / column | `src/db/schema/<feature>.ts` + export from `index.ts` |
| Zod validation | `src/schemas/<feature>.ts` (via `drizzle-zod`) |
| Business logic | `src/services/<feature>.service.ts` |
| HTTP request handler | `src/controllers/<feature>.controller.ts` |
| Route + middleware | `src/routes/<feature>.ts` |
| Express middleware | `src/middlewares/<name>.middleware.ts` |
| Helper / utility | `src/lib/<name>.ts` |
| Cache read/invalidate | `src/lib/cache.ts` + `src/lib/cache-tags.ts` (tag-based, cascading) — **every write site MUST call `cache.invalidate(tag)`** |
| Scheduled job | `src/lib/<feature>-scheduler.ts` + register in `src/index.ts` |
| External integration | `src/lib/<integration>.ts` + route in `src/routes/<integration>.ts` |
| Maintenance script | `scripts/<name>.ts` (one-off ops, not in regular code path) |

---

## 🔗 Cross-Project Touchpoints

- **Consumers:** mts-admin-v3, mts-portal-v3, mts-app-v3
- **API response shape** → ตาม root `claude-rules/cross-project-conventions.md` (flat shape)
- **JWT format** → ตรงกับทุก project (jsonwebtoken HS256)
- **User roles enum** → ใน `src/db/schema/admin.ts` หรือ `internal.ts` (verify in schema)
- **Swagger docs** → `/api-docs` (mounted by `lib/swagger.ts`)
- **CORS** → open (`cors()` default) — production ควร restrict to specific origins

---

## Key Differences from v2 mts-api (Go)

⚠️ Read this if migrating concepts from v2:

| Concept | v2 (Go) | v3 (Node/Express) |
|---|---|---|
| HTTP framework | Echo v4 | Express 5 |
| ORM | GORM | Drizzle ORM |
| Architecture | Clean Architecture (4 layers) | Service-oriented (3 layers) |
| Migrations | golang-migrate (SQL up/down) | drizzle-kit push (dev) / generate (prod) |
| Entity model | Go struct + business methods | Drizzle schema + Zod (drizzle-zod) |
| Validation | go-playground/validator | Zod |
| Auth lib | github.com/golang-jwt/jwt | jsonwebtoken |
| Hot reload | air | tsx watch |
| Build | go build | esbuild via build.ts |
| Process manager | systemd / supervisor | PM2 |
| Folder pattern | `internal/{domain,usecase,interfaces,infrastructure}/` | `src/{routes,controllers,services,db,lib,middlewares,schemas}/` |
| Dependency injection | Manual wiring in main.go | Direct imports (no DI container) |
| Error handling | wrapped errors + presenter | try/catch + Express error middleware |

⚠️ **Don't:**
- ❌ Try to apply Clean Architecture (4 layers) here — v3 is simpler by design
- ❌ Use entity-based methods (business logic in Drizzle schema) — keep schema = data shape only
- ❌ Manually wire dependencies — Node module system handles imports
- ❌ Reference v2 architectural patterns in `claude-rules/` — write fresh for v3
