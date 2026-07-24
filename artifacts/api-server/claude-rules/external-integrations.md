# External Integrations — mts-api-v3

## Overview

mts-api-v3 มี 3 external integrations:

| Integration | Purpose | Routes | Library |
|---|---|---|---|
| **TAXRIS** | Tax revenue (sandbox + production) | `/api/taxris-demo/*`, `/api/taxris-sandbox/*` | (custom in route files) |
| **BCEL** | Bank payment exchange rates | `/api/bcel/*` | (custom) |
| **LAOFIDA** | Scheduled data sync | `/api/laofida/*` + `src/lib/laofida-*.ts` | node-cron |

## TAXRIS

### Purpose
- Submit tax debt entries to government tax system
- Check bill payment status
- Used for revenue tracking (concession fees, royalties)

### Config (env)
```bash
TAXRIS_MODE=sandbox|production
TAXRIS_SANDBOX_BASE_URL=https://taxris-sandbox.example.la
TAXRIS_SANDBOX_API_TOKEN=...
TAXRIS_MTS_API_KEY=...
TAXRIS_CALLBACK_ALLOWED_IPS=1.2.3.4,5.6.7.8
TAXRIS_SANDBOX_EXCHANGE_RATE=21500
TAXRIS_SANDBOX_DEFAULT_HS_CODE=...
TAXRIS_SANDBOX_DEFAULT_LICENSE_NUMBER=...
TAXRIS_SANDBOX_CREATE_DEBT_PATH=/api/debts
TAXRIS_SANDBOX_BILL_STATUS_PATH=/api/bills/:id/status
```

### Calling TAXRIS

```typescript
// src/routes/taxris-sandbox.ts (or similar)
async function createDebt(input: CreateDebtInput) {
  const url = `${process.env.TAXRIS_SANDBOX_BASE_URL}${process.env.TAXRIS_SANDBOX_CREATE_DEBT_PATH}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.TAXRIS_SANDBOX_API_TOKEN}`,
      "X-MTS-API-Key": process.env.TAXRIS_MTS_API_KEY!,
    },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`TAXRIS error ${res.status}: ${errorBody}`);
  }

  return res.json();
}
```

### Receiving TAXRIS callbacks

```typescript
router.post("/taxris-callback", async (req, res) => {
  // 1. Verify IP whitelist
  const allowedIPs = (process.env.TAXRIS_CALLBACK_ALLOWED_IPS ?? "").split(",");
  if (!allowedIPs.includes(req.ip)) {
    return res.status(403).json({ error: "FORBIDDEN" });
  }

  // 2. Verify signature (if TAXRIS provides HMAC)
  const signature = req.headers["x-taxris-signature"];
  if (!verifySignature(req.body, signature, process.env.TAXRIS_MTS_API_KEY!)) {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }

  // 3. Validate payload
  const parsed = callbackSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "VALIDATION_ERROR" });

  // 4. Process
  await taxrisService.handleCallback(parsed.data);

  res.json({ success: true });
});
```

### Sandbox vs Production
- `TAXRIS_MODE=sandbox` → uses sandbox URLs + sandbox creds
- `TAXRIS_MODE=production` → live URLs (when ready)

Route convention:
- `/api/taxris-demo/*` — UI demo (no real tax data)
- `/api/taxris-sandbox/*` — sandbox integration tests
- (future) `/api/taxris/*` — production

## BCEL (Banque Pour Le Commerce Extérieur Lao)

### Purpose
- Get current exchange rates (LAK ↔ USD, THB, etc.)
- Display in admin UI (BcelRateWidget)
- Used for revenue conversion

### Pattern
```typescript
// Likely in src/routes/bcel.ts
async function getRates() {
  const res = await fetch("https://bcel.com.la/api/rates");
  // ...
}
```

⚠️ Real implementation detail — read `src/routes/bcel.ts` to confirm

## LAOFIDA

### Purpose
- Scheduled data sync (mineral data?)
- Configurable cron via DB

### Pattern (cron scheduler)
```typescript
// src/lib/laofida-scheduler.ts
import cron from "node-cron";
import { runLaofidaSync } from "./laofida-sync.js";
import { db } from "../db/index.js";
import { laofidaConfigTable } from "../db/schema/laofida.js";

export async function startLaofidaScheduler() {
  // Load config from DB
  const configs = await db.select().from(laofidaConfigTable).where(eq(laofidaConfigTable.enabled, true));

  for (const config of configs) {
    if (!cron.validate(config.cronExpression)) {
      console.warn(`[laofida] invalid cron: ${config.cronExpression}`);
      continue;
    }

    cron.schedule(config.cronExpression, async () => {
      try {
        console.log(`[laofida] running sync: ${config.name}`);
        await runLaofidaSync(config);
      } catch (err) {
        console.error("[laofida] sync failed:", err);
      }
    });
  }
}
```

### Start at boot (in `src/index.ts`)
```typescript
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  void startLaofidaScheduler();       // async, don't block startup
  startNotificationScheduler();
});
```

⚠️ Don't `await` schedulers ใน listen callback — slow startup blocks API readiness

## Notification Scheduler

```typescript
// src/lib/notification-scheduler.ts
export function startNotificationScheduler() {
  // Every 5 minutes: process pending notifications
  cron.schedule("*/5 * * * *", async () => {
    try {
      await processPendingNotifications();
    } catch (err) {
      console.error("[notification] scheduler error:", err);
    }
  });
}
```

## General External API Patterns

### Outgoing HTTP requests

```typescript
// Use fetch (built-in Node 18+) — no need for axios
const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json", ...auth },
  body: JSON.stringify(data),
  signal: AbortSignal.timeout(10_000),   // 10s timeout
});

if (!res.ok) {
  throw new Error(`HTTP ${res.status}`);
}

return res.json();
```

### Retry pattern (exponential backoff)

```typescript
async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
      if (res.status < 500) throw new Error(`HTTP ${res.status}`);   // don't retry 4xx
      // 5xx → retry
    } catch (err) {
      if (i === retries - 1) throw err;
      const delay = 1000 * Math.pow(2, i);   // 1s, 2s, 4s
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error("Max retries exceeded");
}
```

### Circuit breaker (advanced)

ใช้ library เช่น `opossum`:
```typescript
import CircuitBreaker from "opossum";

const breaker = new CircuitBreaker(fetchTaxris, {
  timeout: 10_000,
  errorThresholdPercentage: 50,
  resetTimeout: 30_000,
});

breaker.fallback(() => ({ error: "TAXRIS_UNAVAILABLE" }));

const result = await breaker.fire(input);
```

⚠️ Not installed yet — add if integration reliability matters

## Webhook Reception Security

### Verify signature
```typescript
import crypto from "crypto";

function verifyHmac(body: string, signature: string, secret: string): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex"),
  );
}

// Usage in route
app.use("/api/taxris-callback", express.raw({ type: "application/json" }), (req, res, next) => {
  const signature = req.headers["x-taxris-signature"] as string;
  if (!verifyHmac(req.body.toString(), signature, process.env.TAXRIS_SECRET!)) {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }
  req.body = JSON.parse(req.body.toString());
  next();
});
```

### IP whitelist
```typescript
function checkAllowedIPs(req: Request): boolean {
  const allowedIPs = (process.env.TAXRIS_CALLBACK_ALLOWED_IPS ?? "").split(",").map(s => s.trim());
  return allowedIPs.includes(req.ip!);
}
```

### Rate limit
```typescript
const callbackLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,   // 30 callbacks per minute
});
app.use("/api/taxris-callback", callbackLimiter);
```

## Anti-Patterns

❌ **อย่าทำ:**
- `await` slow integration call ใน startup (blocks `app.listen`)
- Forget timeout on outgoing requests (can hang forever)
- Trust webhook payload without signature verification
- Retry 4xx errors (won't help)
- Log full integration response (may contain secrets)
- Hardcode integration URLs (use env)
- Run scheduler on every cluster instance (duplicate work) — use single-instance flag

✅ **ทำ:**
- Timeout outgoing requests (AbortSignal.timeout)
- Verify webhook signatures + IP whitelist + rate limit
- Retry with exponential backoff for 5xx
- Circuit breaker for unreliable integrations
- Log integration calls (without secrets) for debugging
- Use env vars for URLs / API keys
- Schedulers run on 1 instance (PM2 instance_var check)

## Reference Files

- TAXRIS: `src/routes/taxris-demo.ts`, `taxris-sandbox.ts`
- BCEL: `src/routes/bcel.ts`
- LAOFIDA: `src/routes/laofida.ts` + `src/lib/laofida-scheduler.ts` + `laofida-sync.ts`
- Notification: `src/lib/notification-scheduler.ts`
