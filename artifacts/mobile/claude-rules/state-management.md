# State Management

mts-app ใช้ **React Context (11+)** + **TanStack Query** + **AsyncStorage** — ไม่ใช้ Redux / Zustand

## Decision Tree (ใช้อะไรเมื่อไหร่)

```
มี state ใหม่ที่ต้องเก็บ?
│
├─ มาจาก server (API)?
│   └─ ✅ TanStack Query (useQuery / useMutation)
│
├─ ใช้ใน component เดียว / local form?
│   └─ ✅ useState
│
├─ ใช้ใน 2-3 components ที่เป็นพี่น้อง?
│   └─ ✅ Lift state ขึ้น parent แล้ว pass props
│
├─ ใช้ทั่วแอป (auth, theme, language) หรือ cross-cut?
│   └─ ✅ React Context — สร้างใหม่ใน lib/<feature>-context.tsx
│
└─ ต้อง persist หลังปิดแอป?
    └─ ✅ AsyncStorage (อ่าน/เขียนใน context provider's useEffect)
```

## Existing Contexts (11+ ใน `lib/`)

| Context | สำหรับ |
|---|---|
| `auth-context` | user, JWT token, role, login/logout (AsyncStorage key: `public_work_current_user`) |
| `theme-context` | dark/light + colors + isDark flag |
| `language-context` | lao / english + Lao font readiness |
| `policy-context` | policy state |
| `module-context` | module visibility per role |
| `quick-action-context` | quick action menu items |
| `notification-context` | push + in-app notifications |
| `banner-context` | banner promotions |
| `news-context` | news/articles |
| `permissions-context` | permission flags per user |
| `permit-workflow-context` | permit application state machine |
| `period-filter-context` | date range filter (used in revenue/reports) |

ทุก context provider อยู่ใน root `_layout.tsx` — **ห้าม** เพิ่ม provider ที่อื่น

## TanStack Query

`lib/query-client.ts` มี `queryClient` ที่ตั้งค่า:
- `refetchOnWindowFocus: false`
- `staleTime: Infinity` (manual invalidation only)

### Pattern

```tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, getQueryFn } from "@/lib/query-client";

// Read
const { data, isLoading, error } = useQuery({
  queryKey: ["permits", { status: "pending" }],
  queryFn: getQueryFn(),  // auto-derived from queryKey
});

// Write
const queryClient = useQueryClient();
const mutation = useMutation({
  mutationFn: (input: CreatePermitInput) =>
    apiRequest("/api/permits", { method: "POST", body: JSON.stringify(input) }),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["permits"] });
  },
});
```

### Query Key Convention

`[resource, filters?]` — array ของ string + optional filter object

```tsx
["permits"]                              // all permits
["permits", { status: "pending" }]       // filtered list
["permit", id]                           // single resource
["permit", id, "approvals"]              // nested
```

## Context Pattern (เมื่อต้องสร้างใหม่)

```tsx
// lib/example-context.tsx
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

type ExampleState = {
  value: string;
  setValue: (v: string) => void;
};

const ExampleContext = createContext<ExampleState | null>(null);

export function ExampleProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState("");

  // Optional: persist
  useEffect(() => {
    AsyncStorage.getItem("example:value").then((v) => v && setValue(v));
  }, []);

  useEffect(() => {
    AsyncStorage.setItem("example:value", value).catch(() => {});
  }, [value]);

  return (
    <ExampleContext.Provider value={{ value, setValue }}>
      {children}
    </ExampleContext.Provider>
  );
}

export function useExample() {
  const ctx = useContext(ExampleContext);
  if (!ctx) throw new Error("useExample must be used inside <ExampleProvider>");
  return ctx;
}
```

จากนั้น **เพิ่ม `<ExampleProvider>` ใน root `app/_layout.tsx`** — เรียงตามลำดับ dependency (provider ที่ขึ้นกับ Auth ต้องอยู่ใน AuthProvider)

## AsyncStorage Key Naming

Format: `<feature>:<key>` (colon-separated)

ตัวอย่าง:
- `public_work_current_user` (existing — auth)
- `theme:mode` → `dark` | `light`
- `language:current` → `lo` | `en`
- `notification:badge_count`

ห้ามใช้ underscore สำหรับ separator (ยกเว้น key ที่ existing แล้ว)

## Common Mistakes

❌ **ห้าม:**
- เพิ่ม `useEffect` ใน screen เพื่อ fetch — ใช้ `useQuery` แทน
- `setState` ใน loop / useEffect ที่ trigger ตัวเอง
- เก็บ server data ใน Context — ใช้ TanStack Query (มี cache + invalidation อยู่แล้ว)
- ใช้ `useReducer` complex state — ถ้ามากขนาดนั้น → state machine ไปเลย (xstate ในอนาคต)
- Context value object ที่ create ใหม่ทุก render — ใช้ `useMemo` หรือแยก useState หลายตัว
