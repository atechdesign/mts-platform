# AGENTS.md — mts-admin-v3 (Universal Agent Instructions)

> **For:** ChatGPT Codex CLI, Cursor, or any AI coding agent
> **Claude Code:** see `CLAUDE.md` (same info + slash commands + hooks)

---

## Project

**MTS Admin v3** — Internal admin dashboard for MTS (Mineral Tracking System)

**Status:** Has existing code (~150 pages). Vite + React + Wouter SPA.

**Stack:** Vite 7 • React 19 • Wouter (routing) • TypeScript • Tailwind v4 (`@tailwindcss/vite`) • shadcn/ui • Radix UI • TanStack Query v5 • Recharts • Leaflet + leaflet-draw • jspdf + jspdf-autotable • xlsx • tesseract.js (OCR) • pdfjs-dist • framer-motion

---

## Quick Start

```bash
# 1. Make sure mts-api-v3 is running on :5001
cd ../mts-api-v3 && pnpm dev

# 2. Run admin dev server
pnpm install
PORT=3001 pnpm dev   # → http://localhost:3001
```

Login: admin user (e.g., `admin@aidc.la`) — create via mts-api-v3 script or seed.

---

## Read Before Coding

1. **`.vibecode/<latest>.md`** — yesterday's journal (check for Chat Handoff block)
2. **`claude-rules/vite-react-architecture.md`** — SPA setup, routing patterns
3. **`claude-rules/wouter-routing.md`** — protected routes, navigation
4. **`claude-rules/shadcn-tailwind-standards.md`** — Tailwind v4 conventions, theme tokens
5. **`claude-rules/<topic>.md`** for specific task
6. Root `claude-rules/cross-project-conventions.md` — API envelope, auth, errors

---

## Where Things Live

| | Path |
|---|---|
| Pages (~150) | `src/pages/<Name>Page.tsx` |
| Routes | `src/App.tsx` (Wouter `<Switch>`) |
| shadcn primitives | `src/components/ui/*` |
| Business components | `src/components/<Name>.tsx` (flat) |
| Hooks | `src/hooks/use-<name>.ts` |
| API client | `src/lib/queryClient.ts` |
| Auth | `src/context/AuthContext.tsx` + `localStorage.mts_auth` |
| Stores (localStorage) | `src/lib/<feature>Store.ts` |
| Static seed data | `src/lib/<name>Data.ts` |
| Theme | `src/index.css` (CSS variables) |

Path aliases: `@/*` → `src/`, `@assets/*` → `src/assets/`, `@shared/*` → `src/shared/`

---

## API Contract

- Fetch URLs use bare `/api/*`
- Vite proxies to `process.env.API_SERVER_URL` or `http://localhost:5001`
- Login response is flat: `{ success, user, access_token, refresh_token }`
- Auth via httpOnly cookie `mts_jwt` (Bearer header also supported)

---

## Adding a Page

1. Create `src/pages/<Name>Page.tsx` — PascalCase + `Page` suffix
2. Register route in `src/App.tsx`:
   ```tsx
   <Route path="/my-route" component={MyPage} />
   ```
3. Wrap with `<ProtectedRoute>` if requires auth
4. Add navigation entry (sidebar/menu) if applicable
5. Use shadcn components from `@/components/ui/*`

---

## State Management Decision

- **Server data** → TanStack Query (`useQuery`, `useMutation`) — never fetch direct in components
- **Cross-component UI state** → React Context (`src/context/*` หรือ `src/lib/<Feature>Context.tsx`)
- **Local UI state** → `useState`
- **Persistent (localStorage)** → `src/lib/<feature>Store.ts` helper functions

**NO Redux / Zustand** — โครงสร้างนี้ใช้ React Query + Context พอ

---

## Build

```bash
pnpm build      # vite build → dist/public/
pnpm typecheck  # tsc --noEmit
pnpm serve      # preview dist
```

---

## Track Progress

`.vibecode/<today>.md` session block. Cross-project (API contract) → mirror to root journal.

---

## Don't

- Add new top-level folder without checking existing convention
- Import `next/*` — this is Vite, not Next.js
- Use `react-router-dom` — project uses **Wouter** (lighter)
- Hardcode API URLs — use `/api/*` paths (let Vite proxy handle target)
- Add Redux/Zustand — project uses Context + React Query
- Skip `<ProtectedRoute>` wrapper for authed pages
- Modify `patch-quota.js` (build-time patch script)

---

## Reference

- **Components count:** 35+ business components in `src/components/`
- **Pages count:** ~150 in `src/pages/`
- **Lib stores:** `companyStore`, `fleetStore`, `calculationStore`, `billingNoticeStore`, `knowledgeStore`, `notificationSettings`, etc.
- **Features include:** AI Chatbot (MTSChatbot), BCEL rates, Polygon draw map, Notification panel, Certificate generation, CCTV, Border gate inspection, Audit trail

---

## See Also

- `CLAUDE.md` — same content but Claude-specific (with slash commands)
- `claude-rules/` — best-practice docs
- `.vibecode/` — daily journals + handoff blocks
