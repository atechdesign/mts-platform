---
description: Scaffold a new feature in mts-portal (Next.js public side OR admin-app SPA side)
argument-hint: <feature_name>
---

User wants to scaffold feature: `$ARGUMENTS`

**Step 1 — Pick side:**

Ask user which side this feature belongs to:
- **Public-facing** (landing, register, document viewer) → Next.js side (`src/`)
- **Admin-only** (~150 admin pages) → Vite SPA side (`admin-app/`)

**Step 2 (if Public-facing) — Next.js side:**

1. Feature folder → `src/features/$ARGUMENTS/`
   - `components/`, `hooks/`, `services/`, `types.ts`
2. Route → `src/app/$ARGUMENTS/page.tsx` (thin wrapper)
3. Mock API route (until mts-api ready) → `src/app/api/$ARGUMENTS-kebab/route.ts`
4. Update `claude-rules/existing-features-audit.md`

**Step 2 (if Admin-only) — Vite SPA side:**

1. Page → `admin-app/src/pages/$ARGUMENTS.tsx`
2. Use Wouter for routing (not Next.js — different file is Vite)
3. Use shadcn/ui primitives + AntD for tables
4. Register route in admin-app routing config (`App.tsx` or similar)
5. Update `claude-rules/existing-features-audit.md`

**DON'T:**
- Mix `next/*` imports in admin-app/ (Vite project)
- Add admin pages to Next.js side — go to admin-app/
- Forget to update existing-features-audit.md after scaffold

Confirm side + scope with user before generating files.
