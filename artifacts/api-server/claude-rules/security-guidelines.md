# Security Guidelines — mts-api-v3

## OWASP Top 10 Coverage

### A01. Broken Access Control
- ✅ JWT verify on every protected endpoint (`requireAuth` middleware)
- ✅ Role check via `requireRole(...)`
- ⚠️ Don't expose IDs that allow enumeration without checking ownership
- ⚠️ Resource access: check ownership (`createdBy === req.user.id`) for non-admin

### A02. Cryptographic Failures
- JWT signed with HS256 + secret >= 32 chars
- Passwords: bcrypt (recommended cost: 12)
- Use HTTPS in production (TLS terminate at reverse proxy)
- Set `secure: true` on cookies in production
- Never log JWT / refresh tokens / passwords

### A03. Injection
- ✅ Drizzle ORM auto-parameterizes — no raw SQL string concat
- ⚠️ If using `sql\`\`` template — only with bound vars: `sql\`SELECT * WHERE id = ${id}\``
- ✅ Zod validate all user input
- ⚠️ File uploads: validate mime type + extension (defense in depth)
- ⚠️ Don't `exec()` / `spawn()` with user input

### A04. Insecure Design
- Rate limiting on auth endpoints (TODO)
- Account lockout on repeated failures (TODO)
- 2FA for sensitive operations (future)

### A05. Security Misconfiguration
- ✅ `.env` gitignored (only `.env.example` committed)
- ✅ Helmet headers (TODO — add `helmet` middleware)
- ⚠️ CORS currently permissive — restrict in production
- ⚠️ Don't return stack traces to client

### A06. Vulnerable Components
- Run `pnpm audit` regularly
- Update deps quarterly
- Pin major versions ใน package.json

### A07. Identification & Authentication Failures
- ✅ Strong password requirements (Zod refinement)
- ✅ Refresh token rotation
- ⚠️ Rate limit login endpoint (TODO)
- Session expiry: access 15min-1d, refresh 7d-30d

### A08. Software & Data Integrity
- Drizzle migrations versioned (production should use `generate` + commit)
- Audit log all mutations (currently `audit-logs.ts` route exists)

### A09. Security Logging
- ⚠️ Currently using `console.log` — replace with structured logger (pino) for production
- Log: auth events, role changes, sensitive data access
- ⚠️ Never log: passwords, full JWT, PII without need

### A10. Server-Side Request Forgery (SSRF)
- ⚠️ TAXRIS/BCEL integrations call external URLs — validate URLs from config, not user input
- Block private IP ranges if accepting URLs from users

## JWT Security

### Generation
```typescript
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";

const accessToken = jwt.sign(
  { id: user.id, role: user.role },
  process.env.JWT_SECRET!,
  {
    expiresIn: "1d",
    issuer: "mts-api-v3",
    audience: "mts-frontend",
  }
);

// Refresh token — random + stored in DB
const refreshToken = randomBytes(32).toString("hex");
await db.insert(refreshTokensTable).values({
  userId: user.id,
  token: refreshToken,
  expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
});
```

### Verification
```typescript
try {
  const decoded = jwt.verify(token, process.env.JWT_SECRET!, {
    issuer: "mts-api-v3",
    audience: "mts-frontend",
  }) as { id: string; role: string };
  req.user = decoded;
} catch {
  return res.status(401).json({ error: "UNAUTHORIZED" });
}
```

### Cookie settings
```typescript
res.cookie("mts_jwt", token, {
  httpOnly: true,                                 // not accessible to JS
  sameSite: "lax",                                // CSRF protection
  secure: process.env.NODE_ENV === "production",  // HTTPS only in prod
  maxAge: 24 * 3600 * 1000,                       // 24h
  path: "/",
});
```

## Password Handling

```typescript
import bcrypt from "bcrypt";

// Hash on signup
const hash = await bcrypt.hash(password, 12);

// Verify on login
const valid = await bcrypt.compare(password, user.passwordHash);
if (!valid) return res.status(401).json({ error: "UNAUTHORIZED" });
```

⚠️ ตอนนี้โครงการยังไม่มี `bcrypt` ใน deps — เพิ่มเมื่อทำ auth endpoint:
```bash
pnpm add bcrypt
pnpm add -D @types/bcrypt
```

## Input Validation

### Always validate
- `req.body` (POST/PUT/PATCH)
- `req.params` (URL params — sanitize UUIDs etc.)
- `req.query` (filters, pagination)
- File uploads (mime, size, extension)

### Zod patterns
```typescript
// UUID param
const paramsSchema = z.object({
  id: z.string().uuid(),
});

// Email + password
const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(8).max(128),
});

// File upload validation (in multer fileFilter)
const allowedMimes = ["image/jpeg", "image/png", "application/pdf"];
const allowedExts = [".jpg", ".jpeg", ".png", ".pdf"];
```

## File Upload Security

### Multer config (already in `src/middlewares/upload.middleware.ts`)
```typescript
multer({
  storage: ...,
  limits: {
    fileSize: 10 * 1024 * 1024,    // 10MB
    files: 5,                       // max files per request
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts.includes(ext)) {
      return cb(new Error("File type not allowed"));
    }
    cb(null, true);
  },
});
```

### Additional checks
- **Rename uploaded files** — don't use user-provided filename (path traversal risk)
- **Scan for malware** if possible (clamav integration)
- **Don't serve user-uploaded files with executable headers** — use `Content-Disposition: attachment` for downloads
- **Limit total disk usage** — periodic cleanup of old files

## CORS in Production

```typescript
const allowedOrigins = [
  process.env.MTS_ADMIN_URL,      // e.g., https://admin.mts.la
  process.env.MTS_PORTAL_URL,
  // mobile uses no origin
];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) {
      cb(null, true);
    } else {
      cb(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
}));
```

⚠️ ตอนนี้ใช้ `cors()` (permissive) — เปลี่ยนก่อน production

## Helmet (recommended)

```bash
pnpm add helmet
```

```typescript
import helmet from "helmet";

app.use(helmet());  // sets various security headers
```

Headers ที่ helmet set:
- `Content-Security-Policy`
- `X-Frame-Options`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security`
- etc.

⚠️ ตอนนี้ยังไม่มี — เพิ่มก่อน production

## Rate Limiting

```bash
pnpm add express-rate-limit
```

```typescript
import rateLimit from "express-rate-limit";

// General API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
});
app.use("/api/", apiLimiter);

// Strict for auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
});
app.use("/api/auth/login", authLimiter);
```

## Secrets Management

### Never commit
- `.env` files (only `.env.example`)
- API keys (TAXRIS, BCEL, OpenAI)
- Database credentials
- JWT secret

### Environment validation at startup
```typescript
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  AI_INTEGRATIONS_OPENAI_API_KEY: z.string().optional(),
});

const env = envSchema.parse(process.env);
```

Fail-fast if env missing — prevent runtime crashes

## Audit Logging

`src/routes/audit-logs.ts` + `src/db/schema/audit-logs.ts` exists.

### What to log
- Auth events (login, logout, refresh)
- Role changes / permission changes
- Sensitive data access (financial reports, user PII)
- Mutations on business entities (create, update, soft delete)
- External API failures

### What NOT to log
- Passwords (even hashed in dev logs)
- Full JWT
- Credit card numbers / sensitive PII unless needed
- Bulk data dumps

### Pattern
```typescript
// In service, after mutation
await db.insert(auditLogsTable).values({
  action: "transport_order.approve",
  resourceType: "transport_order",
  resourceId: orderId,
  userId: actorId,
  metadata: { previousStatus: "pending", newStatus: "approved" },
});
```

## Error Messages

### Don't leak internals
```typescript
// ❌
catch (err) {
  res.status(500).json({ error: err.stack });   // exposes stack trace
}

// ✅
catch (err) {
  console.error("[api] error:", err);          // log internally
  res.status(500).json({ error: "INTERNAL_ERROR" });  // generic to client
}
```

### Specific but not too specific
```typescript
// ❌ Reveal field exists
"User not found with email john@example.com"

// ❌ Reveal field doesn't exist (login enumeration)
"Email not registered"

// ✅ Generic auth failure
"Invalid email or password"
```

## TAXRIS / BCEL / External Integrations

- Validate callback IPs (`TAXRIS_CALLBACK_ALLOWED_IPS`)
- HMAC signature verification on incoming webhooks
- TLS verify on outgoing calls (default ใน node fetch)
- Timeout outgoing requests (don't hang forever)

## Anti-Patterns

❌ **อย่าทำ:**
- Log JWT / refresh token / password
- Trust `req.body` without Zod
- Return stack traces in production
- Use weak JWT secret (< 32 chars)
- CORS `*` ใน production
- Skip helmet / rate limit
- Hardcode secrets ใน source code
- Use `eval()` / `Function()` with user input
- Skip mime/ext validation on file upload
- Return DB error messages directly to client

✅ **ทำ:**
- Validate env at startup
- Zod every external input
- Helmet + rate limit (when added)
- Hash passwords with bcrypt cost 12+
- Audit log mutations
- Restrict CORS in production
- HTTPS-only cookies in production
- Periodic `pnpm audit` + dep updates
