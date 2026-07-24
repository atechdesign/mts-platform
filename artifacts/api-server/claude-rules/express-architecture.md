# Express Architecture — mts-api-v3

## App Bootstrap

### `src/index.ts` (entry)
```typescript
import app from "./app";
import { startLaofidaScheduler } from "./lib/laofida-scheduler.js";
import { startNotificationScheduler } from "./lib/notification-scheduler.js";

// Sub-routers
import organizationRoutes from "./routes/organization";
import permitsRoutes from "./routes/permits";
import quotasRoutes from "./routes/quotas";
// ... more

// Register routes
app.use("/api", organizationRoutes);
app.use("/api", permitsRoutes);
app.use("/api/quotas", quotasRoutes);
// ...

// Global error handler (last)
app.use((err, _req, res, _next) => {
  console.error("[api] unhandled error:", err);
  res.status(500).json({
    error: err instanceof Error ? err.message : "Internal server error",
  });
});

// Start
const port = Number(process.env.PORT ?? "4000");
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  void startLaofidaScheduler();
  startNotificationScheduler();
});
```

### `src/app.ts` (express instance)
```typescript
import express, { type Express } from "express";
import cors from "cors";
import path from "path";
import router from "./routes";
import aiChatRouter from "./routes/ai-chat";
import { createSwaggerRouter } from "./lib/swagger";

const app: Express = express();

app.use(cors());                                  // TODO: restrict origins in prod
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

// Static — uploaded files
app.use("/uploads", express.static(path.join(process.cwd(), "public", "uploads")));

// Swagger UI
app.use(createSwaggerRouter());

// AI routes (auth handled per-route)
app.use("/api", router);
app.use("/api", aiChatRouter);
// ... more

export default app;
```

## Router Pattern

### Basic router
```typescript
// src/routes/<feature>.ts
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

### Mount in `src/index.ts`
```typescript
import <feature>Router from "./routes/<feature>";
app.use("/api/<feature>", <feature>Router);
```

⚠️ **Path collision:** Routes registered at `/api` (catch-all router) + specific paths (e.g., `/api/quotas`) — specific paths win if mounted after. Check order in `src/index.ts` and `src/app.ts`

## Controller Pattern

### Standard controller object
```typescript
// src/controllers/<feature>.controller.ts
import type { Request, Response } from "express";
import { <feature>Service } from "../services/<feature>.service.js";
import { insert<X>Schema, update<X>Schema } from "../schemas/<feature>.js";

export const <feature>Controller = {
  async list(req: Request, res: Response) {
    const { page = "1", limit = "20" } = req.query;
    const items = await <feature>Service.list({
      page: Number(page),
      limit: Number(limit),
    });
    res.json(items);
  },

  async get(req: Request, res: Response) {
    const item = await <feature>Service.getById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: "NOT_FOUND" });
    }
    res.json(item);
  },

  async create(req: Request, res: Response) {
    const parsed = insert<X>Schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten(),
      });
    }
    const created = await <feature>Service.create(parsed.data, req.user?.id);
    res.status(201).json(created);
  },

  async update(req: Request, res: Response) {
    const parsed = update<X>Schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten(),
      });
    }
    const updated = await <feature>Service.update(req.params.id, parsed.data, req.user?.id);
    if (!updated) {
      return res.status(404).json({ error: "NOT_FOUND" });
    }
    res.json(updated);
  },

  async delete(req: Request, res: Response) {
    await <feature>Service.softDelete(req.params.id);
    res.status(204).end();
  },
};
```

### Inline route handler (สำหรับ route เล็ก)
```typescript
// Simpler when no business logic — direct in route file
router.get("/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});
```

## Service Pattern

### Standard service
```typescript
// src/services/<feature>.service.ts
import { db } from "../db/index.js";
import { <feature>Table } from "../db/schema/<feature>.js";
import { eq, desc, isNull, and } from "drizzle-orm";
import type { <X>Input, <X>UpdateInput } from "../schemas/<feature>.js";

export const <feature>Service = {
  async list(opts: { page: number; limit: number } = { page: 1, limit: 20 }) {
    const offset = (opts.page - 1) * opts.limit;
    const items = await db
      .select()
      .from(<feature>Table)
      .where(isNull(<feature>Table.deletedAt))
      .orderBy(desc(<feature>Table.createdAt))
      .limit(opts.limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql`count(*)::int` })
      .from(<feature>Table)
      .where(isNull(<feature>Table.deletedAt));

    return { items, total: count, page: opts.page, limit: opts.limit };
  },

  async getById(id: string) {
    const [row] = await db
      .select()
      .from(<feature>Table)
      .where(and(
        eq(<feature>Table.id, id),
        isNull(<feature>Table.deletedAt),
      ));
    return row;
  },

  async create(input: <X>Input, userId?: string) {
    const [row] = await db
      .insert(<feature>Table)
      .values({ ...input, createdBy: userId, updatedBy: userId })
      .returning();
    return row;
  },

  async update(id: string, input: <X>UpdateInput, userId?: string) {
    const [row] = await db
      .update(<feature>Table)
      .set({
        ...input,
        updatedAt: new Date().toISOString(),
        updatedBy: userId,
      })
      .where(eq(<feature>Table.id, id))
      .returning();
    return row;
  },

  async softDelete(id: string) {
    await db
      .update(<feature>Table)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(<feature>Table.id, id));
  },
};
```

## Middlewares

### Custom middleware pattern
```typescript
// src/middlewares/auth.middleware.ts
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.mts_jwt ??
    req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string; role: string };
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "UNAUTHORIZED", message: "Invalid token" });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "UNAUTHORIZED" });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "FORBIDDEN" });
    }
    next();
  };
}
```

### Apply to routes
```typescript
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

router.get("/", requireAuth, controller.list);
router.post("/", requireAuth, requireRole("admin", "superadmin"), controller.create);
```

### File upload middleware (existing pattern)
```typescript
// src/middlewares/upload.middleware.ts — uses multer
import multer from "multer";
// ... config for destination, file size, etc.
export const upload = multer({ ... });
```

Use in route:
```typescript
router.post("/upload", upload.single("file"), controller.handleUpload);
// req.file is available in controller
```

## Error Handling

### Global error handler (in `src/index.ts`)
```typescript
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[api] unhandled error:", err);

  // Known errors with status
  if (err instanceof ZodError) {
    return res.status(400).json({ error: "VALIDATION_ERROR", details: err.flatten() });
  }
  if (err instanceof DatabaseError && err.code === "23505") {
    return res.status(409).json({ error: "CONFLICT", message: "Duplicate entry" });
  }

  // Default
  res.status(500).json({
    error: err instanceof Error ? err.message : "Internal server error",
  });
});
```

### Async error handling (Express 5 — auto)
Express 5 ทำ auto async error catching — ไม่ต้องใช้ `express-async-errors`:

```typescript
// ✅ Express 5 auto-catches thrown errors in async handlers
router.get("/:id", async (req, res) => {
  const row = await service.getById(req.params.id);  // ถ้า throw → ส่ง error middleware
  res.json(row);
});
```

⚠️ Express 4 จะ swallow async errors — ต้อง wrap. Express 5 ✅

## Async Schedulers

### Pattern: don't block startup
```typescript
// src/lib/laofida-scheduler.ts
export async function startLaofidaScheduler() {
  // Load config from DB (slow)
  const config = await db.select().from(laofidaConfigTable);

  // Arm cron jobs
  cron.schedule(config.cronExpression, async () => {
    await runLaofidaSync();
  });
}

// src/index.ts
app.listen(port, () => {
  void startLaofidaScheduler();  // ✅ async, don't await — server can serve requests immediately
});
```

## Swagger UI

Swagger setup ใน `src/lib/swagger.ts` — auto-mount at `/api-docs`

JSDoc annotations on routes (when adopted):
```typescript
/**
 * @swagger
 * /api/transport/orders:
 *   get:
 *     summary: List transport orders
 *     tags: [Transport]
 *     responses:
 *       200:
 *         description: List of orders
 */
router.get("/orders", controller.list);
```

ดู `src/lib/swagger.ts` สำหรับ config

## Anti-Patterns

❌ **อย่าทำ:**
- Skip Zod validation บน user input
- Throw raw DB errors → client (security + bad UX)
- Hardcode JWT secrets
- Block startup กับ async work — use `void` fire-and-forget pattern
- Use `console.log` ใน production code — use proper logger (TODO: pino)
- Import without `.js` extension (ESM requires it)
- Mix CommonJS `require()` with ESM `import`
- Return Drizzle "Promise<...>" types directly — unwrap with `await` + check undefined

✅ **ทำ:**
- Validate ทุก req.body / req.params / req.query ผ่าน Zod
- Layer separation: route = wire-up, controller = HTTP, service = business + DB
- Use `Router()` per feature for modular mounting
- Apply middleware chain (auth → role → handler)
- Return proper status codes (200, 201, 204, 400, 401, 403, 404, 409, 500)
- Use `try/catch` in async non-Express functions (express handles route handlers)

## Reference Files

- Bootstrap: `src/index.ts`, `src/app.ts`
- Router pattern: `src/routes/transport.ts`
- Controller pattern: `src/controllers/transport.controller.ts`
- Service pattern: `src/services/transport.service.ts`
- Middleware: `src/middlewares/upload.middleware.ts`
- Scheduler: `src/lib/laofida-scheduler.ts`
- Swagger: `src/lib/swagger.ts`
