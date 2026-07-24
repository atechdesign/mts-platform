# Performance Guide — mts-admin-v3

## Bundle Size

### Check bundle size
```bash
pnpm build
ls -la dist/public/assets/  # see chunk sizes
```

### Goals
- Initial JS chunk < 200KB gzipped
- Total assets < 2MB gzipped
- LCP < 2.5s on 3G/4G

## Code Splitting

### Lazy load heavy pages

```tsx
import { lazy, Suspense } from "react";
import { Route } from "wouter";

const GISMapPage = lazy(() => import("@/pages/GISMapPage"));
const CCTVCenterPage = lazy(() => import("@/pages/CCTVCenterPage"));
const MTSChatbotPage = lazy(() => import("@/pages/MTSChatbotPage"));

<Route path="/gis-map">
  {() => (
    <Suspense fallback={<LoadingSpinner />}>
      <GISMapPage />
    </Suspense>
  )}
</Route>
```

### Heavy libraries ที่ควร dynamic import
- `leaflet` + `leaflet-draw` — ~150KB
- `react-leaflet` — ~50KB
- `recharts` — ~100KB
- `jspdf` + `jspdf-autotable` — ~150KB
- `xlsx` — ~600KB (!)
- `tesseract.js` — ~3MB (worker downloads)
- `pdfjs-dist` — ~1MB

### Pattern: dynamic import on demand

```tsx
async function generatePDF() {
  const { jsPDF } = await import("jspdf");
  await import("jspdf-autotable");
  const doc = new jsPDF();
  // ... use doc
}

<Button onClick={generatePDF}>Export PDF</Button>
```

## React Optimization

### Memoization

```tsx
import { memo, useMemo, useCallback } from "react";

// Component memoization — when props are stable
const CompanyRow = memo(function CompanyRow({ company }: { company: Company }) {
  return <tr>{company.name}</tr>;
});

// Value memoization — heavy computations
const totals = useMemo(() => {
  return companies.reduce((sum, c) => sum + c.amount, 0);
}, [companies]);

// Callback memoization — pass to memoized children
const handleClick = useCallback((id: string) => {
  setSelected(id);
}, []);
```

⚠️ **Don't over-memoize** — React 19 + React Compiler (when enabled) handles most cases. Memoize only when measurable benefit.

### Large lists

ถ้า list > 100 items + DOM-heavy rows → ใช้ virtualization:

```tsx
// Option 1: react-window (lightweight)
import { FixedSizeList } from "react-window";

<FixedSizeList height={600} itemCount={companies.length} itemSize={48}>
  {({ index, style }) => (
    <div style={style}>{companies[index].name}</div>
  )}
</FixedSizeList>

// Option 2: @tanstack/react-virtual (more flexible)
```

⚠️ Current v3 admin doesn't have virtualization library installed. หากต้องการ → `pnpm add react-window` หรือ `@tanstack/react-virtual`

### Table performance

- Use `<table>` element (faster than `<div>` grid for tabular data)
- Pagination > virtualization > load all (in that preference order)
- Use `key={item.id}` (stable) not `key={index}`

## Network

### TanStack Query defaults

```typescript
// src/lib/queryClient.ts
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,         // 30s — adjust per data freshness needs
      gcTime: 5 * 60_000,        // 5min cache
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
```

### Prefetching

```tsx
import { useQueryClient } from "@tanstack/react-query";

function CompanyRow({ company }: { company: Company }) {
  const queryClient = useQueryClient();

  return (
    <Link
      href={`/companies/${company.id}`}
      onMouseEnter={() => {
        queryClient.prefetchQuery({
          queryKey: ["company", company.id],
          queryFn: () => apiRequest(`/api/companies/${company.id}`),
        });
      }}
    >
      {company.name}
    </Link>
  );
}
```

### Pagination

```tsx
const { data } = useQuery({
  queryKey: ["companies", { page, limit }],
  queryFn: () => apiRequest(`/api/companies?page=${page}&limit=${limit}`),
  placeholderData: keepPreviousData,  // no flicker
});
```

## Image / Asset

- Use SVG for icons (lucide-react = SVG)
- For raster images:
  - WebP > JPEG > PNG (per modern browsers)
  - Specify `width` + `height` attrs to prevent CLS
  - Lazy load below-fold images: `loading="lazy"`

```tsx
<img src="/logo.svg" alt="MTS" width={120} height={40} loading="eager" />
<img src="/photo.webp" alt="..." width={800} height={600} loading="lazy" />
```

## Fonts

ถ้าใช้ custom font (e.g., Noto Sans Lao):
- Preload critical fonts ใน `index.html`:
  ```html
  <link rel="preload" href="/fonts/noto-lao.woff2" as="font" type="font/woff2" crossorigin>
  ```
- Use `font-display: swap` ใน `@font-face`

## CSS

### Tailwind purge (v4 auto)
Tailwind v4 + Vite plugin auto-purge — ไม่ต้อง config

### Avoid CSS-in-JS (project ไม่ใช้)
- ใช้ Tailwind class — runtime cost ~0
- ใช้ `cn()` + `cva` ใน lieu of styled-components

## Profiling

```bash
# Build with sourcemaps for analysis
pnpm build -- --sourcemap

# Use Chrome DevTools Performance + Coverage tabs
# Use React DevTools Profiler tab
```

### Common bottlenecks
1. **Unmemoized child re-renders** — wrap with `memo()` if props stable
2. **Heavy `useEffect` deps** — split into multiple effects
3. **Large JSON parsing** — move to web worker (e.g., for OCR results)
4. **Synchronous filter/map on big arrays** — debounce input, use web worker
5. **Leaflet map re-init on every render** — store map instance in ref

## Anti-Patterns

❌ **อย่าทำ:**
- Import entire library: `import _ from "lodash"` — ใช้ specific: `import debounce from "lodash/debounce"`
- Re-render parent on every keystroke → child re-renders heavy table
- Skip pagination on huge lists
- Bundle test files / dev tools in prod
- Use `JSON.parse(JSON.stringify(...))` for deep clone — use `structuredClone()`

✅ **ทำ:**
- Lazy-load routes ที่ user ไม่ค่อยเข้า
- Dynamic-import heavy libs (jspdf, xlsx, leaflet) on demand
- Use `staleTime` on stable queries (master data, user info)
- Pagination + sort/filter ที่ server-side ถ้า list ใหญ่
- Test bundle size after adding new lib
