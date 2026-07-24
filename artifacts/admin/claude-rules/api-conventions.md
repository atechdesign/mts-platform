# API Conventions — mts-admin-v3

## Base Setup

- API base URL: `/api/*` (bare path, no host)
- Vite dev proxy: `/api/*` → `process.env.API_SERVER_URL` or `http://localhost:5001`
- Production: same-origin (configure reverse proxy at deploy time)

## Auth

### Login
```typescript
const res = await fetch("/api/auth/login", {
  method: "POST",
  credentials: "include",  // cookies!
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});

// Response (flat shape):
// { success: true, user: {...}, access_token: "...", refresh_token: "..." }
```

### Authenticated requests
- Cookie `mts_jwt` (httpOnly) sent automatically ใน same-origin requests (`credentials: "include"`)
- หรือ `Authorization: Bearer <access_token>` header

### Logout
```typescript
await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
localStorage.removeItem("mts_auth");
```

## TanStack Query Pattern

### Single resource

```tsx
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

function CompanyDetail({ id }: { id: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["company", id],
    queryFn: () => apiRequest(`/api/companies/${id}`),
  });

  if (isLoading) return <Skeleton />;
  if (error) return <Alert variant="destructive">{String(error)}</Alert>;
  return <div>{data.name}</div>;
}
```

### List with pagination/filters

**Preferred:** use `usePaginatedQuery` (handles search debounce, URL sync, page reset on filter change, envelope parsing):

```tsx
import { usePaginatedQuery } from "@/hooks/usePaginatedQuery";
import { DataTable, type ColumnDef } from "@/components/ui/DataTable";

const {
  data, pagination,
  page, setPage, pageSize, setPageSize,
  search, setSearch,
  sort, order, setSort, setOrder,
  isLoading, isFetching,
} = usePaginatedQuery<Company>({
  endpoint: "/api/companies",
  defaultPageSize: 20,
  defaultSort: "createdAt",
  defaultOrder: "desc",
  syncToUrl: true,            // mirror state into ?page=&pageSize=&search=&sort=&order=
  debounceSearch: 300,        // ms
});

<DataTable
  columns={columns}
  data={data}
  rowKey={(r) => r.id}
  total={pagination.total}
  page={page}
  pageSize={pageSize}
  onPageChange={setPage}
  onPageSizeChange={setPageSize}
  isLoading={isLoading}
  isFetching={isFetching}
  searchValue={search}
  onSearchChange={setSearch}
  sort={sort}
  order={order}
  onSortChange={(c, o) => { setSort(c); setOrder(o); }}
/>
```

The backend endpoint must accept `?page=N&pageSize=N&search=&sort=&order=` and respond with the standard envelope `{ status, data, pagination }`. See:
- Server helper: `mts-api-v3/src/lib/pagination.ts`
- Reference page: `src/pages/PaginationExamplePage.tsx`
- Route: `/dev/pagination-example`

**Migration recipe** (page-by-page):
1. Backend: switch service to accept `PaginationParams` + return `{ data, pagination }` via `paginate()` helper; controller uses `parsePagination` + `okPaginated`
2. Frontend: replace `useQuery(["/api/foo"])` + `useMemo` filter with `usePaginatedQuery`
3. Replace custom pagination UI with `<DataTable>` extended props (or keep custom UI but read `pagination.total`)
4. Drop client-side `searchQuery` filter — server handles it now

**When NOT to migrate to server-side pagination:**
- Page does cross-source client-side merges (e.g. DB rows + master-data + payments). Either move the join server-side first, or keep client-side filtering on the merged set.
- Page renders fewer than ~500 rows total and UX is fine.

**Legacy raw-fetch pattern** (still works for non-paginated endpoints):

```tsx
const { data } = useQuery({
  queryKey: ["companies", { page, limit, search }],
  queryFn: () => apiRequest(`/api/companies?page=${page}&limit=${limit}&search=${search}`),
  placeholderData: keepPreviousData,
});
```

### Mutation

```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";

const queryClient = useQueryClient();

const { mutate, isPending } = useMutation({
  mutationFn: (input: CompanyInput) =>
    apiRequest("/api/companies", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["companies"] });
    toast.success("Company created");
  },
  onError: (err) => {
    toast.error(String(err));
  },
});
```

## `apiRequest` Helper

`src/lib/queryClient.ts` มี `apiRequest()` wrapper:

```typescript
// Approximate implementation
export async function apiRequest(path: string, options: RequestInit = {}) {
  const res = await fetch(path, {
    credentials: "include",  // always send cookies
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || errorBody.error || `HTTP ${res.status}`);
  }

  return res.json();
}
```

## Error Handling

### Backend error shape (v3)
```json
// Flat (most endpoints)
{
  "error": "VALIDATION_ERROR",
  "message": "Email is required"
}

// Or Express default
{
  "error": "Internal server error"
}
```

### Frontend handling pattern

```tsx
const { error } = useQuery({...});

if (error instanceof Error) {
  // Show error.message via toast / Alert component
  return <Alert variant="destructive">{error.message}</Alert>;
}
```

### Global error boundary

ใช้ ErrorBoundary ที่ root + per-route (สำหรับ recoverable errors):

```tsx
// src/App.tsx
<ErrorBoundary fallback={<ErrorPage />}>
  <Switch>
    {/* routes */}
  </Switch>
</ErrorBoundary>
```

## Endpoint Catalog (jacked from mts-api-v3)

### Auth
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/refresh`
- `GET /api/auth/me`

### Resources
- `GET/POST/PUT/DELETE /api/companies/*`
- `GET/POST/PUT/DELETE /api/concessions-api/*`
- `GET/POST/PUT/DELETE /api/permits/*`
- `GET/POST/PUT/DELETE /api/quotas/*`
- `GET/POST/PUT/DELETE /api/transport/*`
- `GET/POST/PUT/DELETE /api/movement-requests/*`
- `GET/POST/PUT/DELETE /api/stockpiles/*`
- `GET/POST/PUT/DELETE /api/company-machineries/*`
- `GET/POST/PUT/DELETE /api/production/*`
- `GET/POST/PUT/DELETE /api/hr/*`
- `GET/POST /api/upload/*` — multer-based file upload
- `GET /api/master-data/*` — reference data

### AI / OCR
- `POST /api/ai-chat/*` — chatbot
- `POST /api/ai-knowledge/*` — knowledge base
- `POST /api/ai-ocr-extract/*` — OCR backend
- `POST /api/ai-tools/*` — AI utility endpoints
- `POST /api/ocr-screenshot/*`

### Integrations
- `/api/taxris-demo/*`, `/api/taxris-sandbox/*` — TAXRIS bridge
- `/api/bcel/*` — BCEL banking
- `/api/laofida/*` — LAOFIDA scheduling

### Other
- `/api/dashboard-api/*` — dashboard data
- `/api/financial-dashboard/*`
- `/api/gov-revenue-api/*`
- `/api/notifications/*`, `/api/notifications-sync/*`
- `/api/audit-logs/*`
- `/api/users/*`

Full list: see `mts-api-v3/src/index.ts` + `mts-api-v3/src/routes/`

## Anti-Patterns

❌ **อย่าทำ:**
- Fetch direct ใน component body — ใช้ `useQuery`
- Skip `credentials: "include"` — cookies won't send → auth fails
- Hardcode `http://localhost:5001` — ใช้ `/api/*` (Vite proxy)
- Return raw `res.json()` ใน queryFn ถ้า error case — wrap ผ่าน `apiRequest()`
- Mutate cache directly — ใช้ `queryClient.invalidateQueries()` หรือ `setQueryData()`

✅ **ทำ:**
- ใช้ `apiRequest()` helper เสมอ
- Set `queryKey` ให้ specific (มี filters/params ใน array)
- `invalidateQueries` หลัง mutation success
- Show loading/error states ทุก useQuery — UX matters
- Use `keepPreviousData` for paginated lists (no flicker on page change)
