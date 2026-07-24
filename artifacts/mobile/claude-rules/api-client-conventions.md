# API Client Conventions

mts-app ใช้ **custom fetch wrapper** (`apiRequest`) + **TanStack Query** — ไม่ใช้ axios

## Setup

`lib/query-client.ts` มี:
- `queryClient` — TanStack Query client config
- `apiRequest()` — fetch wrapper
- `getQueryFn()` — default query fn ที่ derive URL จาก queryKey
- `getApiUrl()` — base URL จาก `EXPO_PUBLIC_API_URL` env var

## Base URL

```ts
const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:5000";
```

ตอน dev บนเครื่องจริง (iOS/Android device) ต้องใช้ **LAN IP** เช่น `http://10.0.1.42:5000` — `localhost` ไม่ work

## apiRequest Pattern

```tsx
import { apiRequest } from "@/lib/query-client";

// GET
const data = await apiRequest("/api/permits");

// POST
const result = await apiRequest("/api/permits", {
  method: "POST",
  body: JSON.stringify({ type: "transport", ... }),
});

// PUT / DELETE same pattern
```

`apiRequest` ทำสิ่งเหล่านี้อัตโนมัติ:
- เพิ่ม `Content-Type: application/json`
- `credentials: "include"` (cookies)
- เพิ่ม `Authorization: Bearer <token>` (ถ้ามี token ใน AsyncStorage)
- Parse JSON response
- Throw error ถ้า status >= 400

## TanStack Query Integration

```tsx
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/query-client";

// queryKey ทำเป็น URL อัตโนมัติ
const { data, isLoading, error } = useQuery({
  queryKey: ["/api/permits"],
  queryFn: getQueryFn(),
});

// With params
useQuery({
  queryKey: ["/api/permits", { status: "pending" }],
  queryFn: getQueryFn(),
});
```

## Mutation Pattern

```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query-client";

const queryClient = useQueryClient();

const createPermit = useMutation({
  mutationFn: (input: CreatePermitInput) =>
    apiRequest("/api/permits", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["/api/permits"] });
  },
  onError: (err) => {
    Alert.alert("Error", err.message);
  },
});

// Use in handler
const handleSubmit = () => createPermit.mutate(formValues);
```

## Auth Header

JWT token เก็บใน AsyncStorage key `public_work_current_user.token`. `apiRequest` ดึงอัตโนมัติ — ไม่ต้องส่ง header เอง

ถ้าจำเป็นต้อง override (เช่น call public endpoint):
```tsx
apiRequest("/api/public", { headers: { Authorization: "" } });
```

## Error Handling

`apiRequest` throw `Error` object ที่มี:
- `message` — error message จาก server
- `code` — error code (e.g., `VALIDATION_ERROR`)
- `status` — HTTP status
- `details` — field-level errors (ถ้ามี)

```tsx
try {
  await apiRequest("/api/permits", { method: "POST", body: ... });
} catch (err) {
  if (err.code === "VALIDATION_ERROR") {
    // show field errors
  } else if (err.status === 401) {
    // token expired
  } else {
    Alert.alert("Error", err.message);
  }
}
```

ใน mutation onError จะได้ error object เดียวกัน

## Retry Policy

TanStack Query default retry: **3 ครั้ง** + exponential backoff. ตั้งใน `queryClient`:

```ts
new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
      refetchOnWindowFocus: false,
      staleTime: Infinity,
    },
  },
});
```

อย่า retry บน 400/401/403/404 (client errors). Default behavior สำหรับ 4xx = no retry

## Pagination

API response มี `pagination` object:
```json
{
  "data": [...],
  "pagination": { "page": 1, "limit": 20, "total": 145, "has_next": true }
}
```

ใช้ `useInfiniteQuery`:
```tsx
const { data, fetchNextPage, hasNextPage } = useInfiniteQuery({
  queryKey: ["/api/permits"],
  queryFn: ({ pageParam = 1 }) => apiRequest(`/api/permits?page=${pageParam}`),
  getNextPageParam: (lastPage) => lastPage.pagination.has_next ? lastPage.pagination.page + 1 : undefined,
  initialPageParam: 1,
});
```

## File Upload

```tsx
const formData = new FormData();
formData.append("file", { uri, name: "photo.jpg", type: "image/jpeg" } as any);

await apiRequest("/api/upload", {
  method: "POST",
  body: formData,
  headers: {}, // ไม่ต้องตั้ง Content-Type — let fetch กำหนด boundary เอง
});
```

## Cache Invalidation

หลัง mutation success:
```tsx
queryClient.invalidateQueries({ queryKey: ["/api/permits"] });          // invalidate all permits queries
queryClient.invalidateQueries({ queryKey: ["/api/permits", id] });      // specific permit
queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] === "/api/permits" }); // function-based
```

## Common Mistakes

❌ **ห้าม:**
- `fetch()` ตรง — ใช้ `apiRequest` (มี auth + error handling)
- Skip `queryKey` invalidation หลัง mutation → UI ไม่ update
- `setState` ใน useEffect เพื่อ fetch — ใช้ `useQuery`
- Hardcode `http://localhost` — ใช้ `EXPO_PUBLIC_API_URL`
- Catch ใน mutationFn (swallow error) — ปล่อย throw, ใช้ `onError`
