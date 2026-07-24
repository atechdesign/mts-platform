# API Conventions — mts-api-v3

## Response Shape

### Standard envelope (ใช้กับ endpoint ใหม่ทั้งหมด)

**Single resource:**
```json
{ "status": "ok", "data": { "id": 1, "name": "..." } }
```

**Paginated list:**
```json
{
  "status": "ok",
  "data": [/* ... */],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 145,
    "totalPages": 8,
    "hasMore": true
  }
}
```

**Error:**
```json
{ "status": "error", "message": "Not found", "code": "NOT_FOUND" }
```

ใช้ helper จาก `src/lib/api-response.ts`:
```typescript
import { ok, okPaginated, fail } from "../lib/api-response";

return res.json(ok(row));                       // single
return res.json(okPaginated(rows, pagination)); // list
return res.status(404).json(fail("Not found")); // error
```

### Pagination

**Server helper:** `src/lib/pagination.ts`
```typescript
import { parsePagination, paginate } from "../lib/pagination";

static async list(params: PaginationParams) {
  const where = params.search ? ilike(table.name, `%${params.search}%`) : undefined;
  const dataQ = db.select().from(table).where(where).orderBy(desc(table.createdAt));
  const countQ = db.select({ count: sql<number>`count(*)::int` }).from(table).where(where);
  return paginate(dataQ, countQ, params);  // → { data, pagination }
}

// Controller
const params = parsePagination(req, {
  sortable: ["createdAt", "name", "tin"],  // whitelist — กัน SQL injection
  defaultSort: "createdAt",
  defaultOrder: "desc",
});
const result = await Service.list(params);
return res.json(okPaginated(result.data, result.pagination));
```

**Query params (มาตรฐาน):** `?page=1&pageSize=20&search=foo&sort=createdAt&order=desc`
- `page` default 1, clamp ≥ 1
- `pageSize` default 20, clamp 1-100
- `sort` ถ้าไม่อยู่ใน `sortable` whitelist → ใช้ `defaultSort`
- `order` ∈ {asc, desc}, default desc

### Legacy shapes (อย่า break, แต่ห้ามใช้ใน endpoint ใหม่)

- Auth login: `{ success, user, access_token, refresh_token }` — flat
- Audit logs: `{ items, total, page, limit }` — เก่ากว่า standard envelope
- `GET /api/companies` (ไม่มี pagination param): raw `mapRow[]` — ใส่ `?page=1` → switch ไป envelope

⚠️ ดู existing endpoint ใน feature เดียวกันก่อนเลือก shape — endpoint ใหม่ใช้ standard envelope เสมอ

### Success — mutation (created/updated)
```json
{
  "id": "...",
  "name": "...",
  ...all fields...
}
```
Status 201 (created) หรือ 200 (updated)

### Success — delete
Status 204 No Content (no body)

### Auth login (special)
```json
{
  "success": true,
  "user": { ... },
  "access_token": "...",
  "refresh_token": "..."
}
```

### Error — standard
```json
{
  "error": "VALIDATION_ERROR",
  "message": "Email is required"
}
```

หรือ with details:
```json
{
  "error": "VALIDATION_ERROR",
  "details": { "fieldErrors": { "email": ["Required"] } }
}
```

## HTTP Status Codes

| Status | When |
|---|---|
| 200 | GET success, PUT/PATCH success with body |
| 201 | POST create success (return new resource) |
| 204 | DELETE success, no body |
| 400 | VALIDATION_ERROR — Zod failed, BAD_REQUEST — malformed |
| 401 | UNAUTHORIZED — missing/invalid token |
| 403 | FORBIDDEN — role not allowed |
| 404 | NOT_FOUND — resource doesn't exist or soft-deleted |
| 409 | CONFLICT — duplicate, state conflict |
| 422 | BUSINESS_RULE_VIOLATION — valid input but business rule fails |
| 429 | RATE_LIMITED |
| 500 | INTERNAL_ERROR — server bug, DB error |
| 502 | BAD_GATEWAY — upstream (TAXRIS/BCEL) failed |
| 503 | SERVICE_UNAVAILABLE — temporary |

## Error Codes Catalog

```typescript
// Suggested constants
export const ErrorCodes = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  BUSINESS_RULE_VIOLATION: "BUSINESS_RULE_VIOLATION",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
```

ดู root `claude-rules/cross-project-conventions.md` สำหรับเทียบกับ frontend

## URL / Path Conventions

| Pattern | Example |
|---|---|
| Collection | `GET /api/transport-orders` (plural, kebab-case) |
| Single resource | `GET /api/transport-orders/:id` |
| Nested | `GET /api/companies/:id/permits` |
| Action | `POST /api/transport-orders/:id/approve` |
| Search | `GET /api/companies?search=name&page=1` |

⚠️ **Plural** for collections, **kebab-case** for paths, **snake_case** is for query params (TODO: confirm — codebase mixes)

## Request Validation (Zod)

### Body
```typescript
const parsed = insertXSchema.safeParse(req.body);
if (!parsed.success) {
  return res.status(400).json({
    error: "VALIDATION_ERROR",
    details: parsed.error.flatten(),
  });
}
// parsed.data is typed
```

### Query params
```typescript
const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
});

const parsed = querySchema.safeParse(req.query);
if (!parsed.success) return res.status(400).json({...});
```

### URL params
```typescript
const paramsSchema = z.object({
  id: z.string().uuid(),
});

const parsed = paramsSchema.safeParse(req.params);
if (!parsed.success) return res.status(400).json({...});
```

## Auth

### JWT Issue
```typescript
// On login success
import jwt from "jsonwebtoken";

const accessToken = jwt.sign(
  { id: user.id, role: user.role, email: user.email },
  process.env.JWT_SECRET!,
  { expiresIn: "1d" }
);

res.cookie("mts_jwt", accessToken, {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 24 * 60 * 60 * 1000, // 24h
});

res.json({ success: true, user, access_token: accessToken, refresh_token: ... });
```

### JWT Verify (middleware)
```typescript
// src/middlewares/auth.middleware.ts
export function requireAuth(req, res, next) {
  const token = req.cookies?.mts_jwt
    ?? req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) return res.status(401).json({ error: "UNAUTHORIZED" });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET!) as { id: string; role: string };
    next();
  } catch {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }
}
```

### Apply
```typescript
router.get("/", requireAuth, controller.list);
router.post("/", requireAuth, requireRole("admin"), controller.create);
```

## Pagination

### Query params
- `page` (1-based, default 1)
- `limit` (default 20, max 100)
- (optional) `sort=field`, `order=asc|desc`

### Response
```json
{
  "items": [...],
  "total": 145,
  "page": 1,
  "limit": 20
}
```

### Service implementation
```typescript
async list({ page, limit }: { page: number; limit: number }) {
  const offset = (page - 1) * limit;

  const items = await db.select().from(table)
    .where(isNull(table.deletedAt))
    .orderBy(desc(table.createdAt))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(table)
    .where(isNull(table.deletedAt));

  return { items, total: count, page, limit };
}
```

## Filtering & Search

### Simple filter
```
GET /api/transport-orders?status=pending
```

```typescript
const querySchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

const parsed = querySchema.safeParse(req.query);
if (!parsed.success) return res.status(400).json({...});

const conditions = [isNull(table.deletedAt)];
if (parsed.data.status) conditions.push(eq(table.status, parsed.data.status));

await db.select().from(table).where(and(...conditions));
```

### Search (ILIKE)
```typescript
import { ilike, or } from "drizzle-orm";

const search = "%" + parsed.data.search + "%";
conditions.push(
  or(
    ilike(table.name, search),
    ilike(table.code, search),
  )
);
```

## File Upload

### Multer setup (`src/middlewares/upload.middleware.ts`)
```typescript
import multer from "multer";
import path from "path";

const storage = multer.diskStorage({
  destination: path.join(process.cwd(), "public/uploads"),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = [".pdf", ".jpg", ".jpeg", ".png", ".xlsx"];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed"));
    }
  },
});
```

### Route
```typescript
import { upload } from "../middlewares/upload.middleware.js";

router.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "VALIDATION_ERROR", message: "File required" });

  res.json({
    url: `/uploads/${req.file.filename}`,
    size: req.file.size,
    mimetype: req.file.mimetype,
  });
});
```

### Multiple files
```typescript
router.post("/upload-many", upload.array("files", 5), (req, res) => {
  const files = req.files as Express.Multer.File[];
  res.json({ files: files.map(f => ({ url: `/uploads/${f.filename}` })) });
});
```

## Rate Limiting (TODO — recommended)

```typescript
import rateLimit from "express-rate-limit";

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 min
  max: 100,                  // 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api/", apiLimiter);
```

⚠️ Currently not implemented — security concern, add when stable

## CORS

### Current (dev — permissive)
```typescript
app.use(cors());   // allow all origins
```

### Production (recommended — restricted)
```typescript
const allowedOrigins = [
  "https://mts-admin.example.la",
  "https://mts-portal.example.la",
  // mobile (Expo) uses origin-less requests
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,  // allow cookies
}));
```

## Anti-Patterns

❌ **อย่าทำ:**
- Return DB error message ตรง ๆ → leak schema info
- Skip Zod validation
- Return a bare array / flat ad-hoc keys ใน endpoint ใหม่ — new endpoints ใช้ standard `{ status, data }` envelope (ดูหัวไฟล์); flat = legacy exception เท่านั้น
- Hardcode field names ใน controller (use Zod schema as source of truth)
- Return UNIX timestamps — use ISO 8601 strings
- Mix response shapes within same feature (consistency!)
- Skip status code (default 200 for everything)
- Return non-JSON for API endpoints

✅ **ทำ:**
- Zod every input
- Proper status codes (201 created, 204 no content, 404 not found, etc.)
- ISO 8601 timestamps with timezone
- Consistent shape per feature
- Use try/catch + Express 5 auto-async-error
- Return `{ error: CODE, message?: "..." }` format on errors
- Use error codes from catalog (don't invent new ones without checking)
