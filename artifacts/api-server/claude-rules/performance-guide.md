# Performance Guide — mts-api-v3

## Database

### Connection pooling
```typescript
// src/db/index.ts
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,                            // max connections
  idleTimeoutMillis: 30_000,          // 30s
  connectionTimeoutMillis: 5_000,     // 5s
});

export const db = drizzle(pool);
```

⚠️ Default Pool max = 10 — bump up for high traffic but watch DB-side max_connections

### Indexing

```typescript
// In Drizzle schema
import { index, uniqueIndex } from "drizzle-orm/pg-core";

export const transportOrdersTable = pgTable("transport_orders", {
  // ...columns
}, (table) => ({
  // Index for foreign key lookups
  companyIdIdx: index("idx_transport_orders_company_id").on(table.companyId),

  // Index for filter+sort
  statusCreatedIdx: index("idx_transport_orders_status_created").on(table.status, table.createdAt),

  // Unique index
  permitNumberIdx: uniqueIndex("idx_transport_orders_permit_number").on(table.permitNumber),
}));
```

**Index these:**
- Foreign key columns (`company_id`, `user_id`)
- Columns used in WHERE clauses (status, deleted_at)
- Columns used in ORDER BY
- Columns used in JOIN conditions

**Don't over-index:**
- Indexes slow writes
- Each index = disk space
- Compound index covers prefix queries (`idx (a, b)` covers `WHERE a = ?` and `WHERE a = ? AND b = ?`)

### Query optimization

#### Avoid N+1 queries

```typescript
// ❌ N+1
const orders = await db.select().from(orders);
for (const order of orders) {
  const company = await db.select().from(companies).where(eq(companies.id, order.companyId));
  // ...
}

// ✅ Use JOIN or relations
const ordersWithCompany = await db
  .select({ order: orders, company: companies })
  .from(orders)
  .leftJoin(companies, eq(orders.companyId, companies.id));

// ✅ Or with relations + db.query
const ordersWithCompany = await db.query.ordersTable.findMany({
  with: { company: true },
});
```

#### Select only needed columns

```typescript
// ❌ Select all (returns large rows)
const items = await db.select().from(transportOrders);

// ✅ Select specific
const items = await db.select({
  id: transportOrders.id,
  permitNumber: transportOrders.permitNumber,
  status: transportOrders.status,
}).from(transportOrders);
```

#### Pagination

```typescript
// ✅ Limit always
const items = await db.select().from(table).limit(20).offset(0);

// ❌ Don't return 10K rows
const items = await db.select().from(table);
```

### Transactions

Use transactions for multi-step writes that need atomicity:

```typescript
await db.transaction(async (tx) => {
  const [order] = await tx.insert(orders).values(input).returning();
  await tx.insert(auditLogs).values({ action: "create", resourceId: order.id });
  await tx.update(companies).set({ orderCount: sql`order_count + 1` }).where(eq(companies.id, input.companyId));
});
```

⚠️ Keep transactions short — long transactions block other queries

## Express

### Response compression

```bash
pnpm add compression
pnpm add -D @types/compression
```

```typescript
import compression from "compression";
app.use(compression());
```

⚠️ Not yet installed — add for production

### Body size limits

```typescript
app.use(express.json({ limit: "5mb" }));        // already set
app.use(express.urlencoded({ extended: true, limit: "5mb" }));
```

ใหญ่ขึ้นถ้าต้องการ — แต่ระวัง memory + abuse

### Async patterns

```typescript
// ✅ Express 5 auto-catches async errors
router.get("/:id", async (req, res) => {
  const row = await service.getById(req.params.id);
  res.json(row);
});

// ✅ Parallel awaits (when independent)
const [orders, companies, permits] = await Promise.all([
  ordersService.list(),
  companiesService.list(),
  permitsService.list(),
]);

// ❌ Sequential when could be parallel
const orders = await ordersService.list();
const companies = await companiesService.list();
```

## Caching

### Redis cache layer (recommended)

ใช้ helper จาก [`src/lib/cache.ts`](../src/lib/cache.ts) — tag-based invalidation, fail-open (Redis down ก็ไม่ break API).

**Read-through pattern:**
```typescript
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";

return cache.getOrSet(
  `mts:concession-projects:id:${id}`,
  async () => db.select().from(concessionProjectsTable).where(eq(t.id, id)),
  { tags: [CACHE_TAGS.CONCESSIONS], ttl: 300 },
);
```

**Paginated list (built into `paginate()`):**
```typescript
import { paginate } from "../lib/pagination";

return paginate(dataQuery, countQuery, params, {
  tag: CACHE_TAGS.CONCESSIONS,
  keyPrefix: "concession-projects",
  ttl: 60,
});
```

**Invalidate on write — THIS IS NON-NEGOTIABLE:**
```typescript
await db.update(table).set({...}).where(...);
await cache.invalidate(CACHE_TAGS.CONCESSIONS);
// cascades automatically per src/lib/cache-tags.ts → TAG_DEPENDENCIES
```

**Rules:**
- Every write site (service method, route handler, scheduler post-sync, bulk script) MUST call `cache.invalidate(...)` for affected tag(s)
- Cascading is automatic — update companies → concession-projects/quotas/master-data also invalidated (see `TAG_DEPENDENCIES`)
- Tag selection: use constants from `CACHE_TAGS`, never raw strings
- TTL defaults: 60s for lists, 5min for single reads, 1h for reference data
- Cache key prefix: always `mts:<resource>:<view>:<hash>`
- Health probe: `GET /api/health/cache` → `{ status, latencyMs }`

**Config:** `REDIS_URL`, `CACHE_ENABLED` (set `CACHE_ENABLED=false` to disable for debugging).

### In-memory cache (per-process)

For data that doesn't need cross-instance sharing (e.g. token cache):
```typescript
let cached: { value: T; expiresAt: number } | null = null;
// see src/lib/laofida-sync.ts tokenManager for full example
```

### HTTP caching headers

```typescript
res.set("Cache-Control", "public, max-age=3600");   // static assets
res.set("Cache-Control", "private, no-cache");      // dynamic data
res.set("ETag", computeETag(data));                  // conditional GET
```

## Schedulers (node-cron)

### Don't block startup

```typescript
// ✅ Pattern in src/index.ts
app.listen(port, () => {
  void startLaofidaScheduler();   // async, fire-and-forget
  startNotificationScheduler();   // sync
});
```

### Long-running jobs

```typescript
import cron from "node-cron";

cron.schedule("0 2 * * *", async () => {
  console.log("[scheduler] daily sync starting...");
  try {
    await runDailySync();
  } catch (err) {
    console.error("[scheduler] daily sync failed:", err);
    // optional: alert / retry / notify
  }
});
```

⚠️ Cron runs in same process — heavy job will block API requests. For heavy work:
- Use child_process / worker_threads
- Or move to separate worker service

## Profiling

### Node.js built-in
```bash
# CPU profile
node --inspect dist/index.cjs
# → open chrome://inspect → click "inspect"

# Heap snapshot
node --inspect dist/index.cjs
# → DevTools → Memory → Take heap snapshot
```

### Query profiling

Add slow query log:
```typescript
import { drizzle } from "drizzle-orm/node-postgres";

const db = drizzle(pool, {
  logger: {
    logQuery(query, params) {
      const start = Date.now();
      // ... track via process.hrtime
    },
  },
});
```

Or use Postgres `log_min_duration_statement` to log slow queries DB-side

### Memory leak detection

ใช้ `clinic.js`:
```bash
npx clinic doctor -- node dist/index.cjs
# Visit your API, then Ctrl+C
# Opens HTML report
```

## Common Bottlenecks

### 1. Missing indexes
**Symptom:** Slow query on large table (>10K rows)
**Fix:** Add index on WHERE columns

### 2. SELECT *
**Symptom:** Network/serialization overhead with wide rows
**Fix:** Select only needed columns

### 3. N+1 queries
**Symptom:** Many small queries per request
**Fix:** Use JOIN or `db.query.<table>.findMany({ with: ... })`

### 4. Synchronous JSON.stringify on large arrays
**Symptom:** Event loop blocked
**Fix:** Stream response or paginate

### 5. Large file uploads buffer in memory
**Symptom:** Memory spike per upload
**Fix:** Use multer disk storage (already doing this), stream to S3 if cloud

### 6. Cold start (esbuild bundle)
**Symptom:** Slow first request
**Fix:** Already using esbuild + allowlist bundling (in `build.ts`)

### 7. Blocking cron job
**Symptom:** API slows during scheduled task
**Fix:** Move heavy work to worker thread / separate process

## Anti-Patterns

❌ **อย่าทำ:**
- Skip pagination on list endpoints
- Use `SELECT *` for wide tables
- Run heavy work in cron callback (blocks event loop)
- Forget connection pool config
- Skip indexes on FK columns
- Hold DB transactions open for long
- Re-read same data multiple times in single request — cache in request scope

✅ **ทำ:**
- Limit + offset on list queries
- Index FKs + WHERE/ORDER BY columns
- Select specific columns
- `Promise.all()` for independent async work
- Use transactions for multi-write atomicity
- Profile before optimizing
- Add structured logger (pino) for production
- Add compression middleware

## Production Tuning

```bash
# Node.js heap size
NODE_OPTIONS="--max-old-space-size=2048" node dist/index.cjs

# PM2 cluster mode (multi-process)
pm2 start dist/index.cjs -i max --name mts-api-v3
# But: cron schedulers will run on each instance — use --instances 1 or external scheduler
```

⚠️ Schedulers (laofida, notifications) ต้อง run on 1 instance only — ใน cluster mode ใช้ flag `instance_var: NODE_APP_INSTANCE` + check `process.env.NODE_APP_INSTANCE === "0"`
