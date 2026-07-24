# TypeScript Standards — mts-api-v3

## Config

`tsconfig.json`:
- `target: ES2022`
- `module: NodeNext` (Node ESM)
- `moduleResolution: NodeNext`
- `strict: true`
- `esModuleInterop: true`

## Module System (ESM)

`package.json` มี `"type": "module"` → output ESM.

### Import extension (**สำคัญ**)
ต้อง include `.js` extension ใน imports:

```typescript
// ✅ Correct
import { foo } from "./lib/bar.js";
import { db } from "../db/index.js";

// ❌ Wrong — Node.js ESM throws
import { foo } from "./lib/bar";
import { db } from "../db";
```

TypeScript จะ resolve `.js` → `.ts` source file ตอน compile, แต่ output ใช้ `.js` literal.

### `__dirname` / `__filename` (no global in ESM)
```typescript
import { fileURLToPath } from "url";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
```

## Naming

| Category | Style | Example |
|---|---|---|
| Variable / function | camelCase | `userId`, `formatDate()` |
| Type / interface | PascalCase | `User`, `TransportOrderInput` |
| Constants | UPPER_SNAKE_CASE | `MAX_FILE_SIZE`, `JWT_EXPIRY` |
| File (route/util) | kebab-case | `transport.ts`, `document-number.ts` |
| File (layer) | `<feature>.<layer>.ts` | `transport.controller.ts` |
| Drizzle table var | camelCase + `Table` suffix | `transportOrdersTable` |
| DB column name (in SQL) | snake_case | `created_at`, `permit_number` |
| Drizzle property name | camelCase | `createdAt`, `permitNumber` |

## Types vs Interfaces

**Use `type` for:**
- Unions / intersections / mapped / utility
- Function signatures
- Inferred from Zod / Drizzle

**Use `interface` for:**
- Express request augmentation
- Extensible API

```typescript
// ✅ type for unions
type UserRole = "superadmin" | "admin" | "officer" | "minister" | "operator" | "company";

// ✅ type for input shape
type TransportOrderInput = z.infer<typeof insertTransportOrderSchema>;

// ✅ interface for Express augmentation
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
    }
  }
}
```

## Strict Typing Patterns

### Express handlers
```typescript
import type { Request, Response, NextFunction } from "express";

// Explicit types > letting it be `any`
async function handler(req: Request, res: Response) {
  // ...
}

// Or as object property
export const xController = {
  async list(req: Request, res: Response) { ... },
};
```

### Async functions — declare return type
```typescript
async function getUser(id: string): Promise<User | undefined> {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row;
}
```

### Avoid `any`
```typescript
// ❌
function process(data: any) { ... }

// ✅
function process<T>(data: T): T { ... }
function processUnknown(data: unknown) {
  const parsed = mySchema.parse(data);   // narrow via Zod
  return parsed;
}
```

### Type guards
```typescript
function isError(x: unknown): x is Error {
  return x instanceof Error;
}

try {
  // ...
} catch (err) {
  if (isError(err)) {
    console.error(err.message);
  }
}
```

### Discriminated unions
```typescript
type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function process(): Result<User> {
  // ...
}

const r = process();
if (r.ok) {
  console.log(r.data);   // r.data is User
} else {
  console.error(r.error); // r.error is string
}
```

## Zod Patterns

### Schema definition
```typescript
import { z } from "zod";

const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  age: z.number().int().min(0).max(150),
  role: z.enum(["admin", "user"]),
  metadata: z.record(z.unknown()).optional(),
});

type User = z.infer<typeof userSchema>;
```

### Parse vs safeParse
```typescript
// Parse — throws on invalid
const user = userSchema.parse(input);

// SafeParse — returns result (preferred in HTTP handlers)
const result = userSchema.safeParse(input);
if (!result.success) {
  return res.status(400).json({ error: "VALIDATION_ERROR", details: result.error.flatten() });
}
const user = result.data;
```

### Coerce (for query string)
```typescript
const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),   // "1" → 1
  enabled: z.coerce.boolean().default(false),            // "true" → true
});
```

### Refinements
```typescript
const passwordSchema = z.string()
  .min(8)
  .refine(s => /[A-Z]/.test(s), "Must have uppercase")
  .refine(s => /[0-9]/.test(s), "Must have digit");
```

### Transform
```typescript
const dateSchema = z.string().datetime().transform(s => new Date(s));
// input: "2026-05-17T10:30:00Z" → output: Date object
```

## Drizzle Type Inference

```typescript
// Drizzle infers types from schema
import { transportOrdersTable } from "../db/schema/transport.js";

type TransportOrder = typeof transportOrdersTable.$inferSelect;
type TransportOrderInsert = typeof transportOrdersTable.$inferInsert;

// Service methods auto-typed
async function getOrder(id: string) {
  const [row] = await db.select().from(transportOrdersTable).where(eq(transportOrdersTable.id, id));
  return row;   // Type: TransportOrder | undefined
}
```

## Generic Patterns

### Reusable helpers
```typescript
// Paginated list
type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

async function paginate<T>(query: () => Promise<T[]>, opts: { page: number; limit: number }): Promise<Paginated<T>> {
  // ...
}
```

### Type-safe Express handler with body validation
```typescript
type ValidatedHandler<T> = (req: Request & { validBody: T }, res: Response) => Promise<void>;

function withValidation<T>(schema: z.ZodSchema<T>, handler: ValidatedHandler<T>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
    (req as any).validBody = parsed.data;
    return handler(req as Request & { validBody: T }, res);
  };
}

// Usage
router.post("/", withValidation(insertTransportOrderSchema, async (req, res) => {
  const order = await service.create(req.validBody);  // req.validBody is typed!
  res.json(order);
}));
```

## Anti-Patterns

❌ **อย่าทำ:**
- ใช้ `any` (only OK in legacy or escape hatch with comment)
- `as Type` cast (use type guard / proper inference)
- Skip return type ใน exported function (other code can't infer reliably)
- Import without `.js` extension (ESM error)
- Mix `require()` + `import` (CommonJS vs ESM)
- Use `// @ts-ignore` without explanation comment
- Inline complex types > 5 lines — extract to named type

✅ **ทำ:**
- Explicit return types on exported / public functions
- `unknown` for external data
- Zod parse at boundaries (req body, env, external API responses)
- `as const` for literal narrowing
- `readonly` arrays/objects where appropriate
- Discriminated unions for state machines

## Linting

โครงการนี้ใช้ Prettier formatting only (ไม่มี ESLint config ตอนนี้). Add ESLint ถ้าจำเป็น:
- `@typescript-eslint/recommended-type-checked`
- `@typescript-eslint/strict`

## Reference

- TypeScript handbook: https://www.typescriptlang.org/docs/handbook/
- Zod docs: https://zod.dev/
- Drizzle types: https://orm.drizzle.team/docs/typescript
