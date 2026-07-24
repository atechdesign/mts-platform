# Data Layer

mts-app มี data layer 2 ฝั่ง:
1. **Server side** (`server/`) — Drizzle ORM + PostgreSQL (dev/test)
2. **Client side** (mobile) — TanStack Query + AsyncStorage

## Single Source of Truth: `shared/schema.ts`

ทุก type / Zod schema ต้องอยู่ใน `shared/schema.ts` — แชร์ระหว่าง server + client

```tsx
// shared/schema.ts
import { z } from "zod";

export const permitSchema = z.object({
  id: z.string().uuid(),
  number: z.string(),
  type: z.enum(["transport", "quota", "sales", "license"]),
  status: z.enum(["pending", "approved", "rejected"]),
  applicant_id: z.string().uuid(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
});

export type Permit = z.infer<typeof permitSchema>;

export const createPermitInputSchema = permitSchema.pick({
  type: true,
}).extend({
  // additional input-only fields
});

export type CreatePermitInput = z.infer<typeof createPermitInputSchema>;
```

**กฎ:**
- Type **ทุกตัว** ที่ใช้ทั้ง server + client → ใน `shared/schema.ts`
- Type ที่ใช้เฉพาะ UI (props, view models) → ใน component file หรือ `lib/types.ts`
- Zod schema เป็น authoritative — `type X = z.infer<typeof xSchema>` เสมอ ห้าม hand-write type ที่ duplicate schema

## Drizzle ORM (`server/`)

`server/db.ts` setup pg connection + drizzle instance

Schema ใน `server/schema.ts` (ถ้ามี) หรือ inline ใน `server/routes.ts`. ใน mts-app ปัจจุบันใช้ pg + raw queries บางจุดด้วย

```ts
// server/schema.ts (recommended pattern)
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const permits = pgTable("permits", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: text("number").notNull().unique(),
  type: text("type").notNull(),
  status: text("status").notNull().default("pending"),
  applicantId: uuid("applicant_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

### Drizzle Kit Commands

```bash
npx drizzle-kit generate    # gen migration from schema
npx drizzle-kit push        # push schema directly (dev only)
npx drizzle-kit studio      # browse DB
```

`drizzle.config.ts` กำหนด schema path + connection

## Validation Pattern

ทุก input ต้อง parse ผ่าน Zod ก่อนใช้:

```tsx
// ใน server/routes.ts
app.post("/api/permits", async (req, res) => {
  const parsed = createPermitInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", details: parsed.error.flatten() }
    });
  }
  // ... use parsed.data (fully typed)
});
```

ใน client ก่อนส่ง:

```tsx
// ใน screen / form
const handleSubmit = async (input: CreatePermitInput) => {
  const parsed = createPermitInputSchema.safeParse(input);
  if (!parsed.success) {
    Alert.alert("Validation Error", parsed.error.message);
    return;
  }
  await apiRequest("/api/permits", { method: "POST", body: JSON.stringify(parsed.data) });
};
```

## Form + Validation (react-hook-form + zod)

```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

const form = useForm<CreatePermitInput>({
  resolver: zodResolver(createPermitInputSchema),
  defaultValues: { type: "transport" },
});

const onSubmit = form.handleSubmit(async (data) => {
  await apiRequest("/api/permits", { method: "POST", body: JSON.stringify(data) });
});
```

## API Response Validation (optional but recommended)

```tsx
const { data } = useQuery({
  queryKey: ["permit", id],
  queryFn: async () => {
    const raw = await apiRequest(`/api/permits/${id}`);
    return permitSchema.parse(raw);  // throws if shape mismatch
  },
});
```

## Migration to Production API

ปัจจุบัน mts-app ใช้ `server/` (Express dev) ใน development. ในอนาคตเมื่อมี **mts-api** (Go) production:

1. Update `EXPO_PUBLIC_API_URL` → ชี้ที่ mts-api
2. ลบ `server/` ออก (หรือ keep สำหรับ offline dev)
3. ตรวจสอบ API envelope ตรงกับ `cross-project-conventions.md` ของ root
4. Update Zod schema ใน `shared/schema.ts` ให้ตรงกับ mts-api response

## Common Mistakes

❌ **ห้าม:**
- Hand-write type ที่ซ้ำกับ Zod schema (`type Permit = { id: string; ... }`) — ใช้ `z.infer<typeof permitSchema>`
- Skip validation บน untrusted input (form, API response, AsyncStorage)
- Import Drizzle types ใน client (`components/`, `app/`) — เฉพาะ `server/` เท่านั้น
- Hardcode date string — ใช้ `z.string().datetime({ offset: true })` validate
