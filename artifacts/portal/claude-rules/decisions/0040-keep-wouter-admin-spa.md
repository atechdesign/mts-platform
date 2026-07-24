# 0040. Keep Wouter Admin SPA in admin-app/ (don't migrate to Next.js)

**Date:** 2026-05-11
**Status:** Accepted

## Context

mts-portal hybrid: Next.js (public side) + Vite + Wouter (admin SPA, ~150 pages) at `admin-app/`, served at `/admin/*` ผ่าน Next.js catch-all. คำถาม: migrate admin SPA → Next.js App Router หรือไม่?

## Decision

**Keep Wouter SPA** in `admin-app/`. ห้าม migrate to Next.js App Router

## Consequences

**Pros:**
- ~150 admin pages ทำงานอยู่แล้ว — migration cost สูง + introduce regressions
- SPA = no SSR overhead — admin doesn't need SEO/Core Web Vitals targets
- Wouter = tiny (~1KB) + simple — sufficient for admin routing
- Vite build = fast HMR + small chunks for ~150 pages
- mts-admin (separate project) จะรับบทบาทเป็น Next.js admin dashboard ใหม่ — overlap ลด

**Cons:**
- Two routing libraries ใน mts-portal — Next.js (public) + Wouter (admin)
- Developers ต้องรู้ทั้งคู่
- Build pipeline 2 steps: Next.js build + admin-app build → place dist/

**Mitigation:**
- AGENTS.md ระบุชัดเจน: admin pages → `admin-app/`, never Next.js side
- Pre-build script syncs `admin-app/dist/` → Next.js public folder
- New-feature slash command asks side first

## Alternatives considered

- **Migrate to Next.js App Router** — 150 pages = weeks of work, regressions risk, no clear benefit ❌
- **Migrate to Next.js + Pages Router** — same as above + Pages Router being deprecated ❌
- **Migrate to React Router (instead of Wouter)** — React Router มี features admin SPA ไม่ใช้ + larger bundle ❌
- **Move admin to separate domain** (`admin.mts.gov.la`) — infrastructure complexity + SSO setup, defer to future ❌

**Future revisit:** ถ้า admin SPA เริ่ม need SSR (e.g., shareable detail page) → reconsider per-page basis
