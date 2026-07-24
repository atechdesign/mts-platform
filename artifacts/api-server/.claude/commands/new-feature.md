---
description: Scaffold a new feature in mts-api-v3 (Drizzle schema → Service → Controller → Route)
---

Scaffold a new feature in mts-api-v3 — service-oriented layered:

ขั้นตอน:

1. **เข้าใจ scope กับ user:**
   - ชื่อ feature: `<feature>` (kebab-case, e.g., `transport-orders`, `concession-applications`)
   - Singular noun for entity: `<X>` (e.g., `TransportOrder`, `ConcessionApplication`)
   - DB table: `<feature>` (snake_case, plural — `transport_orders`)
   - Endpoints to scaffold: CRUD (list, get, create, update, delete)?
   - Auth required? Role gating?

2. **Check existing patterns:**
   - `ls src/routes/` — มี feature คล้ายไหม
   - `ls src/db/schema/` — มี schema pattern ใช้ copy ได้ไหม
   - Reference: `transport`, `concessions-api`, `production` มี pattern ครบ

3. **Files to create:**

   **a. Drizzle schema** `src/db/schema/<feature>.ts`:
   ```typescript
   import { pgTable, uuid, text, timestamp, varchar } from "drizzle-orm/pg-core";

   export const <feature>Table = pgTable("<feature>", {
     id: uuid("id").defaultRandom().primaryKey(),
     name: text("name").notNull(),
     // ... business fields ...
     createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
     updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
     deletedAt: timestamp("deleted_at", { mode: "string", withTimezone: true }),
   });
   ```
   Export from `src/db/schema/index.ts`.

   **b. Zod schema** `src/schemas/<feature>.ts`:
   ```typescript
   import { createInsertSchema, createSelectSchema } from "drizzle-zod";
   import { <feature>Table } from "../db/schema/<feature>.js";
   import { z } from "zod";

   export const insert<X>Schema = createInsertSchema(<feature>Table).omit({
     id: true, createdAt: true, updatedAt: true, deletedAt: true,
   });
   export const select<X>Schema = createSelectSchema(<feature>Table);
   export type <X>Input = z.infer<typeof insert<X>Schema>;
   ```

   **c. Service** `src/services/<feature>.service.ts`:
   ```typescript
   import { db } from "../db/index.js";
   import { <feature>Table } from "../db/schema/<feature>.js";
   import { eq, desc, isNull } from "drizzle-orm";
   import type { <X>Input } from "../schemas/<feature>.js";

   export const <feature>Service = {
     async list() {
       return db.select().from(<feature>Table).where(isNull(<feature>Table.deletedAt)).orderBy(desc(<feature>Table.createdAt));
     },
     async getById(id: string) {
       const [row] = await db.select().from(<feature>Table).where(eq(<feature>Table.id, id));
       return row;
     },
     async create(input: <X>Input) {
       const [row] = await db.insert(<feature>Table).values(input).returning();
       return row;
     },
     async update(id: string, input: Partial<<X>Input>) {
       const [row] = await db.update(<feature>Table)
         .set({ ...input, updatedAt: new Date().toISOString() })
         .where(eq(<feature>Table.id, id))
         .returning();
       return row;
     },
     async softDelete(id: string) {
       await db.update(<feature>Table)
         .set({ deletedAt: new Date().toISOString() })
         .where(eq(<feature>Table.id, id));
     },
   };
   ```

   **d. Controller** `src/controllers/<feature>.controller.ts`:
   ```typescript
   import type { Request, Response } from "express";
   import { <feature>Service } from "../services/<feature>.service.js";
   import { insert<X>Schema } from "../schemas/<feature>.js";

   export const <feature>Controller = {
     async list(_req: Request, res: Response) {
       const items = await <feature>Service.list();
       res.json({ items, total: items.length });
     },
     async get(req: Request, res: Response) {
       const row = await <feature>Service.getById(req.params.id);
       if (!row) return res.status(404).json({ error: "NOT_FOUND" });
       res.json(row);
     },
     async create(req: Request, res: Response) {
       const parsed = insert<X>Schema.safeParse(req.body);
       if (!parsed.success) {
         return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
       }
       const row = await <feature>Service.create(parsed.data);
       res.status(201).json(row);
     },
     async update(req: Request, res: Response) {
       const parsed = insert<X>Schema.partial().safeParse(req.body);
       if (!parsed.success) {
         return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
       }
       const row = await <feature>Service.update(req.params.id, parsed.data);
       if (!row) return res.status(404).json({ error: "NOT_FOUND" });
       res.json(row);
     },
     async delete(req: Request, res: Response) {
       await <feature>Service.softDelete(req.params.id);
       res.status(204).end();
     },
   };
   ```

   **e. Route** `src/routes/<feature>.ts`:
   ```typescript
   import { Router } from "express";
   import { <feature>Controller } from "../controllers/<feature>.controller.js";

   const router = Router();

   router.get("/", <feature>Controller.list);
   router.get("/:id", <feature>Controller.get);
   router.post("/", <feature>Controller.create);
   router.put("/:id", <feature>Controller.update);
   router.delete("/:id", <feature>Controller.delete);

   export default router;
   ```

4. **Register route** ใน `src/index.ts`:
   ```typescript
   import <feature>Router from "./routes/<feature>";
   app.use("/api/<feature>", <feature>Router);
   ```

5. **Push schema** to DB:
   ```bash
   pnpm db:push
   ```
   - ✅ Dev DB updated
   - ❓ If destructive change → confirm with user before `db:push-force`

6. **Test:**
   - `pnpm dev` — start server
   - `curl http://localhost:5001/api/<feature>` — verify list endpoint
   - `node print_routes.ts` — verify route registered

7. **Journal:** append session block — ระบุ schema + new endpoints + mirror ไป root ถ้ากระทบ frontend

⚠️ **Don't:**
- Skip Zod validation on req.body
- Forget audit fields (`createdAt`, `updatedAt`, `deletedAt`)
- Hard-delete rows — use `softDelete` (`deletedAt`) pattern
- Forget `isNull(table.deletedAt)` in list queries
- Skip role/auth check if endpoint needs gating (use middleware)

ก่อน implement ถาม user confirm scope ก่อน — อย่า scaffold เกินที่ต้องการ
