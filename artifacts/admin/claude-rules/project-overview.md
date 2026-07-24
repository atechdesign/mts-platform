# Project Overview — mts-admin-v3

## Purpose

Internal admin dashboard สำหรับระบบ MTS (Mineral Tracking System) — ผู้ใช้คือ:
- **superadmin** — full access
- **admin** — manage users, companies, permits
- **officer / minister** — review and approve workflows
- (อาจรวม) **operator** — checkpoint operations

## Tech Stack

| Concern | Tool |
|---|---|
| Bundler | Vite 7 |
| Framework | React 19 |
| Language | TypeScript (strict) |
| Routing | Wouter (lightweight, no React Router) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| UI Components | shadcn/ui (Radix UI primitives) |
| Server State | TanStack React Query v5 |
| Client State | React Context + `useState` |
| Persistence | localStorage helpers in `src/lib/*Store.ts` |
| Forms | react-hook-form + `@hookform/resolvers` + Zod |
| Charts | Recharts |
| Maps | Leaflet + leaflet-draw + react-leaflet |
| PDF | jspdf + jspdf-autotable + pdfjs-dist (preview) |
| Excel | xlsx |
| OCR | tesseract.js (client-side) |
| Animation | framer-motion + tw-animate-css |
| Icons | lucide-react + react-icons |
| Date | date-fns |
| Toast | sonner |
| Theme | next-themes (dark/light) |

## Folder Layout

```
mts-admin-v3/src/
├── App.tsx              # Wouter routes — root navigation
├── main.tsx             # ReactDOM.createRoot
├── index.css            # Tailwind directives + CSS variables (theme tokens)
├── pages/               # ~150 page components (PascalCase + Page suffix)
├── components/          # business components (flat)
│   └── ui/              # shadcn primitives
├── context/             # AuthContext + other React Contexts
├── features/            # cross-cutting feature helpers
├── hooks/               # useToast, useMobile, custom hooks
├── lib/                 # queryClient, stores (localStorage), data, utils, configs
├── shared/              # shared types/constants
├── data/                # static seed JSON/TS
├── types/               # global TS types
└── assets/              # logo, fonts, certificate borders
```

## Path Aliases

```typescript
// tsconfig + vite.config.ts
"@/*"      → "src/*"
"@assets/*" → "src/assets/*"
"@shared/*" → "src/shared/*"
```

## Environment Variables

```bash
# .env (gitignored)
VITE_MTS_API_BASE=http://localhost:5001/api
VITE_OCR_API_BASE=...
API_SERVER_URL=http://localhost:5001    # for Vite dev proxy
VITE_MTS_OCR_TOKEN=...

# Optional override
PORT=3001              # default 3000 — set 3001 to avoid clash with mts-portal-v3
BASE_PATH=/             # for subpath deployment
```

## Build / Dev / Test

```bash
pnpm install
pnpm dev               # vite dev (PORT env or 3000)
pnpm build             # vite build → dist/public/
pnpm serve             # preview dist
pnpm typecheck         # tsc --noEmit
```

⚠️ ไม่มี test setup ใน v3 admin ตอนนี้ — ถ้าจะเพิ่ม ให้ใช้ vitest + @testing-library/react (เหมือน v2)

## Auth Model

- Login: `POST /api/auth/login` → ได้ `{ success, user, access_token, refresh_token }`
- Cookie `mts_jwt` (httpOnly) ตั้งโดย backend
- `localStorage.mts_auth` = user object (no token — cookie carries auth)
- AuthContext consumes localStorage + provides `user`, `role`, `logout()`
- `<ProtectedRoute>` — wrapper component ที่ check auth + redirect to `/login`

## Build Output

`dist/public/` ถูก serve โดย:
- (dev) Vite dev server ที่ port `PORT` (default 3000)
- (prod) static file server (nginx, fly.io, etc.) — `index.html` + assets

## Known Quirks

- `patch-quota.js` runs at install — patches bundled-modules quota (อย่าลบ)
- Replit plugins (cartographer, dev-banner) — only active if `REPL_ID` env set
- Some pages (e.g., MTSChatbot, BcelRateWidget) ต้องการ backend integration พร้อม:
  - MTSChatbot → `/api/ai-chat`
  - BcelRateWidget → `/api/bcel/rates`
  - PolygonDrawMap → ใช้ react-leaflet + leaflet-draw, requires CSS imports
