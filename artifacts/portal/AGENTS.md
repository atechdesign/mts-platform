# AGENTS.md — mts-portal (Universal Agent Instructions)

> **For:** ChatGPT Codex CLI, Cursor, or any AI coding agent
> **Claude Code:** see `CLAUDE.md`

---

## Project

**MTS Portal** — Public-facing web for ผู้ประกอบการ + admin SPA hybrid

**Status:** Has existing code — Next.js (public side) + Vite/Wouter (admin SPA, ~150 pages, mounted at `/admin/*`)

**Stack:** Next.js 15 (App Router) + React 19 + Tailwind v4 + shadcn/ui + MUI (landing) + AntD (admin SPA) + TanStack Query + Redux (landing) + Wouter (admin SPA routing)

---

## Read Before Coding

1. **`.vibecode/<latest>.md`** — yesterday's journal
2. **`claude-rules/existing-features-audit.md`** ← **READ FIRST** to avoid reinventing existing features
3. **`claude-rules/<topic>.md`** for the task type
4. Root `claude-rules/cross-project-conventions.md`

---

## Folder Structure

```
mts-portal/
├── src/                          Next.js side
│   ├── app/
│   │   ├── (backoffice)/         route group
│   │   ├── admin/[[...slug]]/    catch-all → mounts admin-app/dist/
│   │   ├── api/                  mock API (replaced by mts-api later)
│   │   ├── document/, login/, register/
│   │   └── page.tsx              landing
│   └── features/                 Next.js feature modules
│       ├── landing/, register/, company/, companyVerify/
│       ├── dashboard/, digitalMap/, report/
├── admin-app/                    Vite + Wouter SPA
│   ├── src/                      ~150 admin pages
│   ├── components.json           shadcn config
│   └── index.html
├── claude-rules/
└── copilot-instructions/          KEEP — duplicate of claude-rules/, used historically
```

---

## When Adding a Feature

1. **Public-facing?** → `src/features/<new>/` + route in `src/app/<new>/page.tsx`
2. **Admin-only?** → `admin-app/src/pages/<new>.tsx` (Wouter route)
3. **Update** `claude-rules/existing-features-audit.md` after adding

**Don't:**
- Add admin page in Next.js side — goes to `admin-app/`
- Use `next/*` imports in `admin-app/` (it's Vite, not Next.js)
- Add business logic to `src/app/api/*` mock routes — they'll be replaced by mts-api

---

## Conventions

- Next.js side: same TypeScript / styling rules as mts-admin (see its claude-rules)
- Admin SPA: Wouter for routing (not Next.js), shadcn for primitives, AntD for tables
- API client target: mts-api at `NEXT_PUBLIC_API_URL` (mock at `src/app/api/*` for now)

---

## Track Progress

`.vibecode/<today>.md` session block. Same template as other projects.

---

## Commands

```bash
# Next.js side (root)
npm run dev          # :3000
npm run build

# Admin SPA
cd admin-app
npm run dev          # separate port
npm run build        # → admin-app/dist/ → served by Next.js at /admin
```
