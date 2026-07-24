# Drizzle Database Rules — mts-api-v3

## Setup

### `src/db/index.ts` (client)
```typescript
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });
export { pool };
```

### `drizzle.config.ts`
```typescript
import { defineConfig } from "drizzle-kit";
import path from "path";
import * as dotenv from "dotenv";
dotenv.config({ path: path.join(__dirname, ".env") });

export default defineConfig({
  schema: path.join(__dirname, "./src/db/schema/index.ts"),
  out: path.join(__dirname, "./drizzle"),
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

## Schema Patterns

### Standard business table
```typescript
// src/db/schema/<feature>.ts
import { pgTable, uuid, text, varchar, timestamp, boolean, integer, numeric, jsonb } from "drizzle-orm/pg-core";

export const transportOrdersTable = pgTable("transport_orders", {
  // Primary key — UUID v4
  id: uuid("id").defaultRandom().primaryKey(),

  // Business fields
  permitNumber: varchar("permit_number", { length: 50 }).notNull().unique(),
  vehicleType: text("vehicle_type").notNull(),
  cargoWeight: numeric("cargo_weight", { precision: 12, scale: 2 }),
  status: text("status").notNull().default("pending"),
  metadata: jsonb("metadata").$type<{ note?: string; flags?: string[] }>(),

  // Foreign key
  companyId: uuid("company_id").references(() => companiesTable.id),

  // Audit fields (mandatory)
  createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { mode: "string", withTimezone: true }),
  createdBy: uuid("created_by"),
  updatedBy: uuid("updated_by"),
});
```

### Column types

| Concept | Drizzle column | SQL |
|---|---|---|
| Primary key | `uuid("id").defaultRandom().primaryKey()` | `UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| Foreign key | `uuid("user_id").references(() => usersTable.id)` | `UUID REFERENCES users(id)` |
| Short string | `varchar("code", { length: 20 })` | `VARCHAR(20)` |
| Long text | `text("description")` | `TEXT` |
| Number | `integer("count")` / `numeric("amount", { precision: 12, scale: 2 })` | `INTEGER` / `NUMERIC(12,2)` |
| Boolean | `boolean("is_active")` | `BOOLEAN` |
| Timestamp | `timestamp("created_at", { mode: "string", withTimezone: true })` | `TIMESTAMP WITH TIME ZONE` |
| JSON | `jsonb("metadata").$type<MyShape>()` | `JSONB` |
| Enum (text) | `text("role").$type<"admin" \| "user">()` | `TEXT` (constrained in TS) |
| Date only | `date("birthday", { mode: "string" })` | `DATE` |

⚠️ **Timestamp mode:** ใช้ `mode: "string"` ทุกที่ — return ISO 8601 string โดยตรง (no Date object conversion needed)
⚠️ **Numeric scale:** สำหรับ money/decimal — ใช้ `numeric` not `real`/`double` (avoid float rounding)

### Export from index
```typescript
// src/db/schema/index.ts
export * from "./companies.js";
export * from "./transport.js";
export * from "./concessions.js";
// ... all schemas
```

## Relations

### Define relations (optional but useful for queries)
```typescript
import { relations } from "drizzle-orm";

export const companiesRelations = relations(companiesTable, ({ many }) => ({
  permits: many(permitsTable),
  transportOrders: many(transportOrdersTable),
}));

export const transportOrdersRelations = relations(transportOrdersTable, ({ one }) => ({
  company: one(companiesTable, {
    fields: [transportOrdersTable.companyId],
    references: [companiesTable.id],
  }),
}));
```

### Query with relations
```typescript
const ordersWithCompany = await db.query.transportOrdersTable.findMany({
  with: { company: true },
  where: isNull(transportOrdersTable.deletedAt),
});
// ordersWithCompany: { ..., company: { id, name, ... } }[]
```

## Migrations

### Dev workflow — `db:push`
```bash
# Edit src/db/schema/<feature>.ts
pnpm db:push           # diff → apply to DB
# No migration files created — direct schema sync
```

⚠️ `db:push` will **prompt** for destructive changes (rename column, drop column). Read carefully before pressing Y.

### Force push (dangerous)
```bash
pnpm db:push-force     # skip prompts — drops data if rename ambiguous
```
ใช้เฉพาะ dev DB ที่ data ทดสอบ — **อย่า** run on production

### Production workflow — `generate` + commit
```bash
# Edit src/db/schema/<feature>.ts
npx drizzle-kit generate --name "add_approved_at_to_transport_orders"
# → drizzle/0042_xxx.sql created
git add drizzle/
git commit -m "migration: add approved_at to transport_orders"

# Run on prod (manually or via deploy script)
npx drizzle-kit migrate
```

### When to choose which
| Stage | Method |
|---|---|
| Dev (local, frequent changes) | `db:push` |
| Staging (shared, controlled) | `generate` + apply manually |
| Production | `generate` + commit + deploy script |

## Query Patterns

### Select
```typescript
import { db } from "../db";
import { transportOrdersTable } from "../db/schema";
import { eq, and, isNull, desc, asc, gt, lt, like, ilike, inArray, sql } from "drizzle-orm";

// All
await db.select().from(transportOrdersTable);

// Where
await db.select().from(transportOrdersTable)
  .where(eq(transportOrdersTable.status, "pending"));

// Multiple conditions
await db.select().from(transportOrdersTable)
  .where(and(
    eq(transportOrdersTable.status, "pending"),
    isNull(transportOrdersTable.deletedAt),
  ));

// Order
await db.select().from(transportOrdersTable)
  .orderBy(desc(transportOrdersTable.createdAt));

// Limit + offset
await db.select().from(transportOrdersTable)
  .limit(20)
  .offset(0);

// Single row
const [row] = await db.select().from(transportOrdersTable)
  .where(eq(transportOrdersTable.id, id));
if (!row) throw new Error("Not found");

// Count
const [{ count }] = await db
  .select({ count: sql<number>`count(*)::int` })
  .from(transportOrdersTable);
```

### Insert
```typescript
// Single insert + return
const [row] = await db.insert(transportOrdersTable)
  .values({ permitNumber: "MTS-001", vehicleType: "truck" })
  .returning();

// Bulk insert
const rows = await db.insert(transportOrdersTable)
  .values([
    { permitNumber: "MTS-001", vehicleType: "truck" },
    { permitNumber: "MTS-002", vehicleType: "van" },
  ])
  .returning();
```

### Update
```typescript
const [updated] = await db.update(transportOrdersTable)
  .set({ status: "approved", updatedAt: new Date().toISOString() })
  .where(eq(transportOrdersTable.id, id))
  .returning();
```

### Delete (prefer soft delete)
```typescript
// ✅ Soft delete (preferred for business entities)
await db.update(transportOrdersTable)
  .set({ deletedAt: new Date().toISOString() })
  .where(eq(transportOrdersTable.id, id));

// ❌ Hard delete (only for join tables / cache)
await db.delete(transportOrdersTable)
  .where(eq(transportOrdersTable.id, id));
```

### Join
```typescript
import { transportOrdersTable, companiesTable } from "../db/schema";

const rows = await db
  .select({
    order: transportOrdersTable,
    company: companiesTable,
  })
  .from(transportOrdersTable)
  .leftJoin(companiesTable, eq(transportOrdersTable.companyId, companiesTable.id))
  .where(isNull(transportOrdersTable.deletedAt));
```

### Transactions
```typescript
await db.transaction(async (tx) => {
  const [order] = await tx.insert(transportOrdersTable).values(input).returning();
  await tx.insert(auditLogsTable).values({
    action: "transport_order.create",
    resourceId: order.id,
    userId,
  });
  // rollback if any throws
});
```

### Raw SQL (escape hatch)
```typescript
import { sql } from "drizzle-orm";

const result = await db.execute(sql`
  SELECT * FROM transport_orders WHERE created_at > now() - interval '7 days'
`);
```

## Zod Integration (drizzle-zod)

### Auto-generate schemas
```typescript
// src/schemas/transport.ts
import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-zod";
import { transportOrdersTable } from "../db/schema/transport.js";
import { z } from "zod";

// For POST request body (omit auto fields)
export const insertTransportOrderSchema = createInsertSchema(transportOrdersTable, {
  permitNumber: z.string().regex(/^MTS-\d+$/),
  cargoWeight: z.number().positive().optional(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
  createdBy: true,
  updatedBy: true,
});

// For PATCH request body — all optional
export const updateTransportOrderSchema = insertTransportOrderSchema.partial();

// For response typing
export const selectTransportOrderSchema = createSelectSchema(transportOrdersTable);

// Types
export type TransportOrderInput = z.infer<typeof insertTransportOrderSchema>;
export type TransportOrderUpdateInput = z.infer<typeof updateTransportOrderSchema>;
export type TransportOrder = z.infer<typeof selectTransportOrderSchema>;
```

### Use in controller
```typescript
const parsed = insertTransportOrderSchema.safeParse(req.body);
if (!parsed.success) {
  return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
}
const order = await service.create(parsed.data);
```

## Audit Fields (Mandatory)

ทุก business table:
```typescript
{
  createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { mode: "string", withTimezone: true }),       // nullable for soft-delete
  createdBy: uuid("created_by"),                                                     // who created
  updatedBy: uuid("updated_by"),                                                     // who last updated
}
```

### Auto-update `updatedAt`
Drizzle ไม่มี built-in `onUpdate` trigger. ต้อง set ใน service:
```typescript
await db.update(table)
  .set({ ...input, updatedAt: new Date().toISOString(), updatedBy: userId })
  .where(eq(table.id, id));
```

หรือใช้ Postgres trigger (advanced — see `migrations/`):
```sql
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$ BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON transport_orders
FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

### Always filter `deletedAt` in queries
```typescript
// ✅
.where(and(eq(table.id, id), isNull(table.deletedAt)))

// ❌ Forgot — will return soft-deleted rows
.where(eq(table.id, id))
```

## Indexing

```typescript
import { index, uniqueIndex } from "drizzle-orm/pg-core";

export const transportOrdersTable = pgTable("transport_orders", {
  // ... columns ...
}, (table) => ({
  permitNumberIdx: uniqueIndex("transport_orders_permit_idx").on(table.permitNumber),
  statusIdx: index("transport_orders_status_idx").on(table.status),
  companyCreatedIdx: index("transport_orders_company_created_idx").on(table.companyId, table.createdAt),
}));
```

⚠️ Indexes don't auto-apply unless schema synced via `db:push` or migration

## Anti-Patterns

❌ **อย่าทำ:**
- Hard-delete business data — use `deletedAt` soft delete
- Skip `isNull(deletedAt)` in list queries — leaks deleted rows
- Use `real`/`double` for money — float precision issues, use `numeric`
- Mix camelCase column names — use `snake_case` SQL names (Drizzle handles JS mapping)
- Run `db:push-force` on production
- Skip audit fields on business tables
- Update without setting `updatedAt` (unless trigger exists)
- Skip transactions when multiple inserts/updates need atomicity
- Use raw SQL when Drizzle query builder works (lose type safety)
- Return `null`/`undefined` to client — check existence + throw `NOT_FOUND`

✅ **ทำ:**
- UUID v4 for all primary keys
- `mode: "string"` for timestamps (ISO 8601)
- Define `relations()` for tables with FKs — enables `db.query.<table>.findMany({ with: { ... } })`
- Index foreign keys + common query columns
- Use Zod via drizzle-zod for input validation
- Use transactions for multi-step writes
- Update via `.returning()` to get back updated row
- Pagination on list endpoints (don't return 10K rows)

## Reference Files

- Schema: `src/db/schema/companies.ts`, `transport.ts`, `concessions.ts`
- Service: `src/services/transport.service.ts`, `quotas-db.service.ts`
- Config: `drizzle.config.ts`
- Db client: `src/db/index.ts`
