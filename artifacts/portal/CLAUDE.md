# MTS Portal — CLAUDE.md

## Project Overview

**MTS Portal** — Public-facing web portal สำหรับระบบ **MTS (Mineral Tracking System)** ที่ผู้ประกอบการเอกชนใช้ลงทะเบียน, จัดการเอกสาร, และเข้าถึง admin dashboard.

โครงสร้างเป็น **hybrid**:
- **Next.js 15 (App Router)** — landing, login/register, public pages
- **Vite SPA (Wouter routing)** — admin portal ใน `admin-app/` (mounted ผ่าน `/admin/*` ใน Next.js)

**Stack:** Next.js 15 + React 19 + Tailwind v4 + shadcn/ui + Radix UI + TanStack Query + Redux (landing) + Wouter (admin SPA)

---

## 🌀 Vibecode Workflow

**ตอน start session:**
1. อ่านไฟล์ล่าสุดใน `.vibecode/` (SessionStart hook จะ cat ให้)
2. อ่าน CLAUDE.md นี้ + `claude-rules/*.md` ที่เกี่ยวกับงาน
3. ยืนยัน goal กับ user ก่อนเริ่ม code

**ตอน end session:**
1. Append session block ใน `.vibecode/YYYY-MM-DD.md`
2. กระทบ project อื่น → mirror ลง root `.vibecode/YYYY-MM-DD.md`

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript strict
- **Styling:** Tailwind CSS v4 + shadcn/ui + MUI (landing) + Ant Design (admin)
- **State:** Redux Toolkit (landing) + TanStack Query (admin) + React Context
- **Forms:** React Hook Form + Zod
- **Admin SPA:** Vite + Wouter (file-based, ~150 pages) ใน `admin-app/`
- **API:** mock catch-all ใน `src/app/api/` (จะถูกแทนด้วย mts-api)

---

## Folder Structure

```
mts-portal/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── (backoffice)/             # Route group สำหรับ admin redirect
│   │   ├── admin/                    # Admin shell — mount Wouter SPA via [[...slug]]
│   │   ├── api/                      # Mock API routes (catch-all → mts-api ในอนาคต)
│   │   ├── document/                 # Public document pages
│   │   ├── login/                    # Auth pages
│   │   ├── register/                 # Registration flow
│   │   ├── layout.tsx                # Root layout
│   │   ├── page.tsx                  # Landing page
│   │   ├── HomePageClient.tsx
│   │   ├── loading.tsx
│   │   └── not-found.tsx
│   ├── features/                     # Feature modules (Next.js side)
│   │   ├── company/
│   │   ├── companyVerify/
│   │   ├── dashboard/
│   │   ├── digitalMap/
│   │   ├── landing/
│   │   ├── register/
│   │   └── report/
│   └── shared/                       # (ถ้ามี — shared components/hooks/store)
├── admin-app/                        # Vite SPA — Wouter routing
│   ├── src/                          # ~150 admin pages
│   ├── public/
│   ├── components.json               # shadcn config
│   └── index.html
├── public/                           # Next.js static
├── design-mockups/                   # Design references
├── claude-rules/                     # 📚 best-practice rules
├── copilot-instructions/             # ⚠️ kept ไว้ — duplicate ของ claude-rules
├── .vibecode/                        # 📓 daily journals
├── .claude/settings.json
├── MIGRATION.md                      # lifecycle / migration notes
├── README.md
└── (Next.js config files)
```

---

## 📚 Rules Reference

| Rule | สำหรับเมื่อ |
|---|---|
| [Project Overview](claude-rules/project-overview.md) | สถาปัตยกรรม + features |
| [Architecture Patterns](claude-rules/architecture-patterns.md) | App Router, Vite SPA mount, feature folders |
| [API Conventions](claude-rules/api-conventions.md) | API routes, mock pattern, future mts-api integration |
| [TypeScript Standards](claude-rules/typescript-standards.md) | strict mode, types vs interfaces |
| [Styling Standards](claude-rules/styling-standards.md) | Tailwind + shadcn + MUI hybrid |
| [Security Guidelines](claude-rules/security-guidelines.md) | OWASP, XSS, CSRF, auth |
| [Performance Guide](claude-rules/performance-guide.md) | Core Web Vitals, code splitting, image optimization |
| [Existing Features Audit](claude-rules/existing-features-audit.md) | inventory ของ features ที่ build แล้ว — อ่านก่อนสร้างใหม่ |
| [Decision Log (ADR)](claude-rules/decisions/README.md) | architectural decisions |

## ⚡ Slash Commands

- `/start-day` — load yesterday's journal + git state + features audit
- `/end-day` — append session block + carry-over
- `/new-feature <name>` — scaffold new feature (Next.js side OR admin-app SPA — ถามก่อน)

## 🤝 Multi-Agent
- **Claude Code:** อ่าน `CLAUDE.md` (this file)
- **Codex / Cursor / others:** อ่าน `AGENTS.md`

---

## ⚡ Quick Reference

### Next.js page (App Router)
```tsx
// src/app/example/page.tsx
export default function ExamplePage() {
  return <div>...</div>;
}

// Metadata
export const metadata = { title: "Example" };
```

### Admin SPA route (Wouter)
```tsx
// admin-app/src/pages/example.tsx
import { Route } from "wouter";
// Routes defined in App.tsx — ห้ามใช้ next/link, ใช้ wouter <Link>
```

### shadcn component
```bash
# ใน Next.js root
npx shadcn@latest add button card dialog

# ใน admin-app/
cd admin-app && npx shadcn@latest add button
```

---

## Commands

```bash
# Next.js (root)
npm run dev          # :3000
npm run build
npm run start
npm run lint

# Admin SPA (admin-app/)
cd admin-app
npm run dev          # Vite dev server (separate port)
npm run build        # output → admin-app/dist/, served by Next.js at /admin
```

---

## 🗺️ What Goes Where

| ทำงาน... | ไป folder ไหน |
|---|---|
| Public landing page | `src/app/page.tsx` หรือ `src/app/(public)/...` |
| Public feature (register, document) | `src/app/<feature>/` + `src/features/<feature>/` |
| API route (mock) | `src/app/api/<endpoint>/route.ts` |
| Admin page (SPA) | `admin-app/src/pages/<page>.tsx` (Wouter route) |
| Reusable Next.js component | `src/features/<feature>/components/` หรือ `src/shared/components/` |
| Admin SPA component | `admin-app/src/components/` |

---

## 🔗 Cross-Project Touchpoints

- เรียก **mts-api** ที่ `NEXT_PUBLIC_API_URL` (ตอนนี้ proxy ผ่าน mock `src/app/api/` ก่อน)
- API envelope, error codes, JWT format → ตาม root `claude-rules/cross-project-conventions.md`
- User roles enum (subset) → `superadmin | admin | officer | company`

---

## ⚠️ Notes

- `copilot-instructions/` ยังถูก keep ไว้ — เป็นต้นทางของ `claude-rules/`. **อย่าแก้ทั้ง 2 folder** — แก้ที่ `claude-rules/` แล้ว copy
- Admin SPA แยกจาก Next.js — ห้ามใช้ `next/*` import ใน `admin-app/`
- Mock API ใน `src/app/api/` จะถูกแทนด้วย mts-api ในอนาคต — ห้ามเพิ่ม business logic ลงไปลึก
