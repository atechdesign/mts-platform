# AGENTS.md — mts-api-v3 (Universal Agent Instructions)

> **For:** ChatGPT Codex CLI, Cursor, or any AI coding agent
> **Claude Code:** see `CLAUDE.md` (same info + slash commands + hooks)

---

## Project

**MTS API v3** — Backend หลักของระบบ MTS. Node.js + Express 5 + Drizzle ORM + Postgres.

**Status:** Has code — ~50 routes, ~17 DB schemas, AI/OCR, external integrations (TAXRIS, BCEL, LAOFIDA)

⚠️ **v3 ≠ v2** — v3 ใช้ Node, v2 ใช้ Go. ห้าม copy Clean Architecture pattern จาก v2.

**Stack:** Node.js • TypeScript 5.9 • Express 5 • Drizzle ORM v0.45 • PostgreSQL • Zod • OpenAI SDK • multer • node-cron • Swagger UI • tsx (dev) • esbuild (prod) • PM2

**Architecture:** Service-oriented (Route → Controller → Service → Drizzle)

```
src/
├── routes/         Express routers (~50 files)
├── controllers/    Request handlers (~12 files)
├── services/       Business logic + DB queries (~9 files)
├── db/schema/      Drizzle table schemas (~17 files)
├── middlewares/    Express middlewares
├── schemas/        Zod validation
└── lib/            Helpers (schedulers, integrations, swagger)
```

---

## Quick Start

```bash
# 1. Create .env with at minimum:
# PORT=5001
# DATABASE_URL=postgres://...
# JWT_SECRET=<32+ chars>

# 2. Install deps + setup DB
pnpm install
pnpm db:push        # push schema to DB (dev only)

# 3. Run dev server
pnpm dev            # PORT=5001 with tsx watch + .env loaded
```

API ใช้งานได้ที่ `http://localhost:5001/api/*`
Swagger UI ที่ `http://localhost:5001/api-docs`

---

## Read Before Coding

1. **`.vibecode/<latest>.md`** — yesterday's journal (check Chat Handoff block!)
2. **`claude-rules/express-architecture.md`** — Route/Controller/Service pattern
3. **`claude-rules/drizzle-database-rules.md`** — schema patterns, migrations, queries
4. **`claude-rules/api-conventions.md`** — response shape, error handling, Zod validation
5. **`claude-rules/<topic>.md`** — for the task type (security / performance / AI / etc.)
6. **Root `claude-rules/cross-project-conventions.md`** — JWT format, error codes, naming

---

## Feature Recipe (5 steps)

When adding a new feature `X`:

1. **Drizzle schema** → `src/db/schema/x.ts`:
   ```typescript
   import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

   export const xTable = pgTable("x", {
     id: uuid("id").defaultRandom().primaryKey(),
     name: text("name").notNull(),
     createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
     updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
   });
   ```
   Export from `src/db/schema/index.ts`. Run `pnpm db:push` (dev).

2. **Zod schema** (optional) → `src/schemas/x.ts`:
   ```typescript
   import { createInsertSchema, createSelectSchema } from "drizzle-zod";
   import { xTable } from "../db/schema";

   export const insertXSchema = createInsertSchema(xTable);
   export const selectXSchema = createSelectSchema(xTable);
   export type XInput = z.infer<typeof insertXSchema>;
   ```

3. **Service** → `src/services/x.service.ts`:
   ```typescript
   import { db } from "../db";
   import { xTable } from "../db/schema";
   import { eq } from "drizzle-orm";

   export const xService = {
     async list() {
       return db.select().from(xTable);
     },
     async create(input: XInput) {
       const [row] = await db.insert(xTable).values(input).returning();
       return row;
     },
     async getById(id: string) {
       const [row] = await db.select().from(xTable).where(eq(xTable.id, id));
       return row;
     },
   };
   ```

4. **Controller** → `src/controllers/x.controller.ts`:
   ```typescript
   import type { Request, Response } from "express";
   import { xService } from "../services/x.service";
   import { insertXSchema } from "../schemas/x";

   export const xController = {
     async list(_req: Request, res: Response) {
       const items = await xService.list();
       res.json({ items });
     },
     async create(req: Request, res: Response) {
       const parsed = insertXSchema.safeParse(req.body);
       if (!parsed.success) return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
       const row = await xService.create(parsed.data);
       res.status(201).json(row);
     },
   };
   ```

5. **Route** → `src/routes/x.ts`:
   ```typescript
   import { Router } from "express";
   import { xController } from "../controllers/x.controller";

   const router = Router();

   router.get("/", xController.list);
   router.post("/", xController.create);

   export default router;
   ```

   Register ใน `src/index.ts`:
   ```typescript
   import xRouter from "./routes/x";
   app.use("/api/x", xRouter);
   ```

---

## Conventions

- File names: `kebab-case.ts` for routes/utilities, `<feature>.controller.ts` / `<feature>.service.ts` for layers
- Module imports: ใช้ extension `.js` ใน source (TypeScript with NodeNext) — e.g., `import { foo } from "./lib/bar.js"`
- All async DB calls: `await` properly — don't fire-and-forget
- Validate user input with Zod at controller layer
- Drizzle schemas: see `claude-rules/drizzle-database-rules.md` for column patterns
- Audit fields (`createdAt`, `updatedAt`) — ทุก business table
- Response shape: endpoint ใหม่ใช้ standard envelope `{ status, data, pagination? }` ผ่าน `ok`/`okPaginated`/`fail` (`src/lib/api-response.ts`); flat shapes (auth login, audit logs) เป็น legacy exception เท่านั้น. Error = flat `{ error, message }`. ดู `claude-rules/api-conventions.md` + root `cross-project-conventions.md §1`

---

## Track Progress

After non-trivial work, append to `.vibecode/<today>.md`:

```markdown
### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence>
**Worked on:** <bullets>
**Decisions made:** <decision> — *Why:* <reason>
**Files touched:** <paths>
**API contract changes:** <if any — mirror to root journal>
**DB schema changes:** <if any — mention `pnpm db:push` status>
**Next session should:** <actionable bullets>
```

Cross-project change (API contract, DB schema affecting frontend) → also append line to `/Users/sindev/Documents/AIDC/mts-productions-v3/.vibecode/<today>.md`

---

## Commands

```bash
pnpm dev                # tsx watch :5001 — hot reload
pnpm typecheck          # tsc --noEmit
pnpm db:push            # push schema diff (dev)
pnpm db:push-force      # force push (data may be lost — careful!)
pnpm build              # esbuild → dist/index.cjs
pnpm start              # node dist/index.cjs (prod)

# Data import / audit scripts
pnpm audit:json-readiness
pnpm import:json-real          # real import
pnpm import:json-real:dry      # dry run
pnpm import:json-real:replace  # purge + replace
```

---

## Don't

- ❌ Apply Clean Architecture (4 layers) — v3 is simpler by design
- ❌ Put business logic in Drizzle schema files — keep schema = column shapes only
- ❌ Run `db:push-force` without confirming with user — destroys data
- ❌ Forget audit fields on new tables
- ❌ Skip Zod validation on req.body / req.query
- ❌ Return raw Drizzle results without checking for `undefined` (single-row queries)
- ❌ Hardcode secrets — use `.env` (gitignored)
- ❌ Commit `.env` — only `.env.example`
- ❌ Add `console.log` for debugging in committed code — use proper logger or remove
- ❌ Block startup on slow async work — see `src/index.ts` `void startLaofidaScheduler()` pattern

---

## Reference v3 Patterns

- **Schema:** `src/db/schema/companies.ts` — typical business table
- **Service:** `src/services/concession-projects.service.ts` — typical query patterns
- **Controller:** `src/controllers/transport.controller.ts` — request/response handling
- **Route:** `src/routes/transport.ts` — Express router with middleware
- **Scheduler:** `src/lib/laofida-scheduler.ts` + `notification-scheduler.ts` — node-cron pattern
- **Integration:** `src/routes/taxris-demo.ts` + `taxris-sandbox.ts` — external API bridge
- **AI:** `src/routes/ai-chat.ts` + `ai-knowledge.ts` — OpenAI integration
- **Upload:** `src/middlewares/upload.middleware.ts` + `src/routes/upload.ts` — multer pattern
- **Print routes:** `print_routes.ts` — debug helper to list all registered routes
