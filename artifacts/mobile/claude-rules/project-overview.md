# Project Overview — mts-app

## What It Is

**MTS Mobile App** — แอป mobile cross-platform (iOS + Android + Web) สำหรับระบบ **MTS (Mineral Tracking System)** ของกระทรวงโยธาธิการและขนส่ง สปป.ลาว

ระบบ ERP เต็มสำหรับ:
- ติดตามการขุดแร่ + รายงานผลผลิต
- จัดเก็บรายได้ (Customs, Tax, Royalty, Fees, Concession, Fines)
- ออกใบอนุญาต (quota, transport permit, sales notification, license)
- จัดการด่านตรวจ (checkpoint operations + QR scan + manifest)

## Users (4 Roles)

| Role | กลุ่ม | ใช้แอปทำอะไร |
|---|---|---|
| **Officer / Minister** | ภาครัฐ | อนุมัติคำขอ, ดู KPI ระดับประเทศ, GIS map |
| **Company** | ผู้ประกอบการเอกชน | จ่ายค่าธรรมเนียม, ขอใบอนุญาต, รายงานผลผลิต |
| **Admin / Superadmin** | IT/Ops ภาครัฐ | จัดการ users, dashboard ระดับชาติ, all-requests |
| **Operator** | เจ้าหน้าที่ด่าน | QR scan, weigh bridge, gate control, ออก manifest |

## Tech Stack

- **Framework:** Expo SDK 54, React Native 0.81, React 19
- **Routing:** expo-router v6
- **State:** React Context (11+) + TanStack Query v5 + AsyncStorage
- **Data:** Drizzle ORM + Zod (validation) + `shared/schema.ts`
- **UI:** No single UI library — Native + Expo modules (linear-gradient, blur, symbols)
- **Animations:** react-native-reanimated, react-native-gesture-handler
- **Fonts:** Noto Sans Lao (4 weights)
- **Backend (dev):** Express + tsx ใน `server/` (`:5000`)
- **Database (dev):** PostgreSQL via Drizzle Kit

## Design System

- **Brand color:** `#0035BD` (Royal Blue)
- **Style:** Glassmorphic — translucent cards, gradient backgrounds, blur effects
- **Dark / Light:** รองรับทั้งคู่ผ่าน `useTheme()`
- **Web insets:** top `67px`, bottom `34px` (for safe area on web mode)
- **Role colors:**
  - Officer/Minister/Admin → `#0035BD` (blue)
  - Company → `#0891b2` (cyan)
  - Operator → `#059669` (green)

## 5-Tab Structure (ทุก role ใช้โครงเดียวกัน)

ทุก role มี 5 tabs เสมอ แต่เนื้อหา + path ต่างกัน:

1. **Overview** — GIS map + KPI dashboard
2. **Revenue** — Financial hub (6 categories)
3. **Workspace** — Field tools (QR Scanner, Production Logs, role-specific)
4. **Requests** — Approval hub (with badge)
5. **Profile** — Account, Security, Language

ดูรายละเอียดที่ [role-architecture.md](role-architecture.md)

## AI Features

- AI compliance check ใน Officer Requests — endpoint `/api/ai/compliance-check`
- AI risk scores pre-populated ทุก request item (low / medium / high; score 0-100)
- Color coding: low=green, medium=amber, high=red
- High-risk requests มี red left-border ใน admin/officer views

## Key Reusable Components

| Component | Purpose |
|---|---|
| `GradientBackground` | full-screen gradient wrapper |
| `GlassCard` | glassmorphic card container |
| `LaoText` (import as `Text`) | bilingual-aware text |
| `LaoPDRMap` | Laos province GIS map |
| `useTheme()` | `{ colors, isDark }` |
| `useLanguage()` | `{ language }` → derive `lo` flag |
| `useSafeAreaInsets()` | safe area on every screen |
| `LinearGradient` | hero cards + summary strips |

## Workflows (dev commands)

| Command | Purpose |
|---|---|
| `npm run server:dev` | Express dev server ใน `server/` on `:5000` |
| `npm run expo:dev` | Expo dev server on `:8081` |
| HMR | auto refresh ทันที |
