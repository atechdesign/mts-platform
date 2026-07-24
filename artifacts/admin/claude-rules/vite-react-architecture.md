# Vite + React Architecture — mts-admin-v3

## Entry Points

```
index.html → src/main.tsx → src/App.tsx → <Switch> with ~150 routes
```

### `main.tsx`
```tsx
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
```

### `App.tsx`
รวม:
- QueryClientProvider (TanStack Query)
- AuthContext.Provider
- ThemeProvider (next-themes)
- Wouter `<Switch>` + `<Route>` definitions
- Toaster (sonner)

## Build

```typescript
// vite.config.ts highlights
- React plugin (@vitejs/plugin-react)
- Tailwind CSS v4 plugin (@tailwindcss/vite)
- Runtime error overlay (@replit/vite-plugin-runtime-error-modal)
- Replit dev plugins (cartographer, dev-banner) — conditional on REPL_ID

build:
  outDir: dist/public
  emptyOutDir: true

server:
  port: PORT env (default 3000)
  host: "0.0.0.0"
  proxy:
    /api      → API_SERVER_URL || http://localhost:5001
    /uploads  → API_SERVER_URL || http://localhost:5001
```

## Code Splitting

Vite ทำ automatic code-splitting per dynamic import:

```tsx
import { lazy, Suspense } from "react";

const HeavyPage = lazy(() => import("@/pages/HeavyPage"));

// in Wouter route:
<Route path="/heavy">
  {() => (
    <Suspense fallback={<div>Loading...</div>}>
      <HeavyPage />
    </Suspense>
  )}
</Route>
```

ใช้กับ:
- Pages ที่ใหญ่ (เช่น GIS map, CCTV center, AI chatbot)
- Routes ที่ user ไม่ค่อยใช้ (admin-only, settings)

## Asset Handling

- `import logo from "@assets/logo.svg"` — Vite handles
- Public assets ใน `public/` → served as-is at `/file.ext`
- Fonts: `public/fonts/` หรือ `src/assets/fonts/` แล้ว `@font-face` ใน `index.css`

## Environment Variables (Client-Side)

ใช้ prefix `VITE_*`:

```typescript
// Available at build time
const apiBase = import.meta.env.VITE_MTS_API_BASE;
```

⚠️ **Server-only secrets** (e.g., DATABASE_URL) ห้ามใช้ใน mts-admin-v3 (frontend) — ให้ใส่ใน mts-api-v3 backend

## Hot Module Replacement

ทำงาน auto. React Fast Refresh ผ่าน `@vitejs/plugin-react`

## TypeScript Config

```json
// tsconfig.json
- target: ES2022
- module: ESNext
- moduleResolution: bundler
- strict: true
- paths: { "@/*", "@assets/*", "@shared/*" }
```

`tsc --noEmit` สำหรับ typecheck only — Vite handles build

## Deployment Considerations

- Output: `dist/public/`
- Set `base` ใน `vite.config.ts` หาก deploy ที่ subpath (e.g., `/admin/`) — ใช้ `BASE_PATH` env
- Cache headers: hash-named assets (Vite default) — long cache OK
- `index.html` → no-cache (SPA routing fallback)
- Server config: route 404 → `index.html` (Wouter handles client-side routing)

## Anti-Patterns

❌ **อย่าทำ:**
- Import จาก `src/...` relative paths ลึก — ใช้ `@/...` alias
- Import `next/*` (this is Vite, not Next.js)
- Embed secrets ใน `VITE_*` env (exposed to client!)
- Inline large constants ใน component — ย้ายไป `src/lib/<name>Data.ts`
- Synchronous `JSON.parse` ของไฟล์ใหญ่ — ใช้ dynamic import + lazy

✅ **ทำ:**
- Lazy load heavy pages
- Use path aliases consistently
- Keep `App.tsx` route table flat + scannable
- Group related routes (e.g., all permits under `/permits/*`)
