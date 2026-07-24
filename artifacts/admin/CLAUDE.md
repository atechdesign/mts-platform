# MTS Admin v3 — CLAUDE.md

## Project Overview

**MTS Admin v3** — Internal admin dashboard สำหรับระบบ **MTS (Mineral Tracking System)** ที่ superadmin / admin / officer ใช้บริหารงานทั้งระบบ.

**Status:** ✅ Has code (~150 pages — concessions, transport, customs, quotas, AI knowledge, certificate, GIS, CCTV, etc.)

**Stack:**
- **Vite 7** + **React 19** (SPA, no Next.js)
- **Wouter** routing — lightweight, ใช้ใน `src/App.tsx`
- **shadcn/ui** + **Radix UI** + **Tailwind v4** (`@tailwindcss/vite`)
- **TanStack React Query v5**
- **Recharts** + **Leaflet** + **leaflet-draw** + **Lucide icons**
- **jspdf** + **jspdf-autotable** + **xlsx** (export)
- **tesseract.js** (OCR client-side)
- **pdfjs-dist** (PDF preview)
- **framer-motion** (animation)
- Auth: cookie-based (`mts_jwt`) backed by JWT from mts-api-v3
- Storage: `localStorage.mts_auth` for user profile
- Path aliases: `@/*` → `src/`, `@assets/*` → `src/assets/`, `@shared/*` → `src/shared/`

---

## 🌀 Vibecode Workflow

**ตอน start session:**
1. อ่านไฟล์ล่าสุดใน `.vibecode/` (SessionStart hook จะ cat ให้)
2. อ่าน CLAUDE.md นี้ + `claude-rules/*.md` ที่เกี่ยวกับงาน
3. ถ้ามี **Chat Handoff** block — อ่านส่วนนั้นก่อน + ทำตาม "Next chat should start by"
4. ยืนยัน goal กับ user

**ตอน end session:**
1. Append session block ใน `.vibecode/YYYY-MM-DD.md`
2. กระทบ project อื่น → mirror ลง root `.vibecode/YYYY-MM-DD.md`
3. ถ้า context ใกล้เต็ม → `/handoff`

---

## Folder Structure

```
mts-admin-v3/
├── src/
│   ├── App.tsx                       # Wouter routes (mounts all ~150 pages)
│   ├── main.tsx                      # ReactDOM root
│   ├── index.css                     # Tailwind v4 + shadcn theme tokens
│   ├── assets/                       # logo, fonts, certificate borders
│   ├── components/                   # business components + shadcn ui/
│   │   └── ui/                       # shadcn primitives (Radix-based)
│   ├── context/                      # AuthContext, etc.
│   ├── features/                     # feature modules (cross-cutting helpers)
│   ├── hooks/                        # use-toast, use-mobile, custom hooks
│   ├── lib/                          # queryClient, stores, formulaConfig, utils, store data
│   ├── pages/                        # ~150 pages (PascalCase, e.g. CompanyManagementPage.tsx)
│   ├── shared/                       # shared types + constants
│   ├── data/                         # static seed data
│   └── types/                        # global TS types
├── public/                           # static assets (fonts, images)
├── dist/public/                      # vite build output
├── claude-rules/                     # 📚 best-practice rules
├── .vibecode/                        # 📓 daily journals
├── .env                              # VITE_MTS_API_BASE, API_SERVER_URL, ...
├── .env.example
├── components.json                   # shadcn config
├── index.html                        # vite entry
├── package.json
├── tsconfig.json                     # standalone
├── vite.config.ts                    # alias @ → src/, proxy /api + /uploads → :5001
├── patch-quota.js                    # bundled-modules quota patch script
└── docs/                             # auto-generated docs
```

---

## API Contract (with mts-api-v3)

| | Detail |
|---|---|
| **Path prefix** | `/api/*` — fetches use bare `/api/companies` etc. |
| **Proxy** | Vite dev proxies `/api` + `/uploads` → `process.env.API_SERVER_URL` or `http://localhost:5001` |
| **mts-api-v3 receives** | `/api/foo` (Express routers mounted as `app.use("/api", ...)`) |
| **Login** | `POST /api/auth/login` → returns flat `{success, user, access_token, refresh_token}` |
| **Auth cookie** | mts-api-v3 sets `mts_jwt` (httpOnly, SameSite=Lax) on login |
| **Auth header** | Also supported — `Authorization: Bearer <jwt>` |
| **Logout** | `POST /api/auth/logout` clears cookie + revokes refresh token |

---

## Commands

```bash
pnpm install         # หรือ npm install
pnpm dev             # vite dev :3000 (or PORT env) — proxies /api → :5001
pnpm build           # → dist/public
pnpm serve           # preview built artifacts
pnpm typecheck       # tsc --noEmit

# pages list helper
ls src/pages/ | wc -l   # ~150 pages
```

⚠️ Default Vite PORT is **3000** (set via env `PORT=3001` if ต้องการ separate from Next.js portal)

---

## 🗺️ What Goes Where

| ทำงาน... | ไป folder ไหน |
|---|---|
| New page route | `src/pages/<PascalCaseName>Page.tsx` + register in `src/App.tsx` |
| shadcn primitive | `npx shadcn@latest add <component>` → `src/components/ui/` |
| Business component | `src/components/<PascalCaseName>.tsx` (flat structure) |
| Custom hook (cross-feature) | `src/hooks/use-<name>.ts` |
| Hook (feature-specific) | `src/features/<feature>/hooks/` |
| API call | `lib/queryClient.ts` (apiRequest) or `useQuery({ queryFn })` |
| Local storage helper | `src/lib/<feature>Store.ts` (camelCase, e.g. `companyStore`, `fleetStore`) |
| Tailwind theme tokens | `src/index.css` (`:root { --primary: ... }`) |
| Static seed data | `src/lib/<name>Data.ts` (e.g. `approvalWorkflowData.ts`) |
| Shared type | `src/shared/types.ts` |

---

## 📚 Rules Reference

| Rule | สำหรับ |
|---|---|
| [Project Overview](claude-rules/project-overview.md) | scope, tech stack, env setup |
| [Vite + React Architecture](claude-rules/vite-react-architecture.md) | SPA bootstrap, code-splitting, build setup |
| [Wouter Routing](claude-rules/wouter-routing.md) | route patterns, navigation, protected routes |
| [Shadcn + Tailwind Standards](claude-rules/shadcn-tailwind-standards.md) | theme tokens, component variants, Tailwind v4 conventions |
| [API Conventions](claude-rules/api-conventions.md) | fetch patterns, error handling, TanStack Query |
| [TypeScript Standards](claude-rules/typescript-standards.md) | types vs interfaces, strict mode, generics |
| [Performance Guide](claude-rules/performance-guide.md) | code-splitting, lazy load, memoization, bundle |
| [Decision Log (ADR)](claude-rules/decisions/README.md) | project-specific decisions |

## ⚡ Slash Commands

- `/start-day` — load yesterday's journal + git state + propose plan
- `/end-day` — append session block + carry-over
- `/new-feature <name>` — scaffold new page + register route
- `/handoff` — prepare context handoff for new chat (when context full)

## 🤝 Multi-Agent
- **Claude Code:** อ่าน `CLAUDE.md` (this file)
- **Codex / Cursor / others:** อ่าน `AGENTS.md`

---

## 🔗 Cross-Project Touchpoints

- **mts-api-v3** (`localhost:5001`) — Express + Drizzle + JWT. ทุก fetch ใช้ `/api/*` (ผ่าน Vite proxy)
- **mts-portal-v3** (`localhost:3000`) — ใช้ shared API; not directly imported
- **mts-app-v3** (Expo, `localhost:8081`) — separate; mobile counterpart

ดู root `claude-rules/cross-project-conventions.md` สำหรับ API contract เต็ม

---

## ⚠️ Notes

- ⚠️ **Default PORT collision:** `vite.config.ts` default port = 3000 (เหมือน mts-portal-v3) — ต้อง set `PORT=3001` ใน `.env` หรือ shell ก่อนรัน dev
- Components flat ไม่มี subfolder ตาม feature — ทุก reusable component อยู่ใน `src/components/<Name>.tsx`
- Pages flat: `src/pages/<Name>Page.tsx` — registered in `src/App.tsx` (`<Switch>` block)
- `patch-quota.js` — runs ที่ install time เพื่อ patch bundled modules quota (อย่าลบ)
- Path aliases: `@/*`, `@assets/*`, `@shared/*` — ใช้ tsconfig + vite resolved
