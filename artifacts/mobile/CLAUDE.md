# MTS App — CLAUDE.md

## Project Overview

**MTS Mobile App** — Bilingual (Lao/English) cross-platform mobile app สำหรับระบบ MTS (Mineral Tracking System) ของกระทรวงโยธาธิการและขนส่ง สปป.ลาว. ระบบ ERP เต็มสำหรับ การติดตามการขุดแร่, จัดเก็บรายได้, ออกใบอนุญาต, และจัดการด่านตรวจ.

**Stack:** Expo SDK 54 + React Native 0.81 + expo-router + TanStack Query + React Context (11+ providers) + Drizzle ORM (dev server)

**Brand color:** `#0035BD` | **Design:** Glassmorphic + gradient backgrounds

---

## 🌀 Vibecode Workflow

**ตอน start session:**
1. อ่านไฟล์ล่าสุดใน `.vibecode/` (SessionStart hook จะ cat ให้)
2. อ่าน `claude-rules/*.md` ที่เกี่ยวกับงาน (เช่น `expo-architecture.md` สำหรับ screen ใหม่)
3. ยืนยัน goal กับ user ก่อนเริ่ม code

**ตอน end session:**
1. Append session block ใน `.vibecode/YYYY-MM-DD.md`
2. กระทบ project อื่น → mirror ลง root `.vibecode/YYYY-MM-DD.md`

Template: `.vibecode/README.md`

---

## Tech Stack

- **Framework:** Expo SDK 54, React Native 0.81, React 19
- **Routing:** expo-router v6 (file-based, like Next.js)
- **State:** React Context (11+ providers ใน `lib/`) + TanStack Query v5 (server state) + AsyncStorage (persistence)
- **Data:** Drizzle ORM v0.39 (dev server `server/`), Zod v3.24 (validation), shared/schema.ts (single source of truth)
- **UI:** No single UI library — Native primitives + Expo modules (linear-gradient, blur, symbols, glass-effect) + custom StyleSheet
- **Animations:** react-native-reanimated v3, react-native-gesture-handler
- **Fonts:** Noto Sans Lao (400/500/600/700) ผ่าน `@expo-google-fonts/noto-sans-lao`
- **Backend (dev):** Express v5 + tsx ใน `server/` (port 5000)
- **Auth:** AsyncStorage token (key: `public_work_current_user`) + role-based routing
- **Types:** TypeScript, path aliases `@/*` และ `@shared/*`

---

## Folder Structure

```
mts-app/
├── app/                          # expo-router screens (file-based routing)
│   ├── _layout.tsx               # Root layout — 13 context providers + protected route logic
│   ├── (auth)/                   # Login/register
│   ├── (tabs)/                   # Company role (5 tabs)
│   ├── (admin)/                  # Admin/Superadmin role (5 tabs)
│   ├── (officer)/                # Officer/Minister role (5 tabs)
│   ├── (operator)/               # Operator role (5 tabs)
│   ├── (company)/                # Company-specific subscreens
│   ├── (designer)/               # Designer role
│   └── *.tsx                     # Feature screens (wallet-topup, transport-manifest, gis-map, ...)
├── components/                   # ~37 reusable components (flat structure, PascalCase)
│   ├── GlassCard.tsx             # glassmorphic card primitive
│   ├── GradientBackground.tsx    # full-screen gradient wrapper
│   ├── LaoText.tsx               # bilingual text — IMPORT as Text!
│   ├── LaoPDRMap.tsx             # Laos province GIS map
│   ├── GisMapView.native.tsx     # platform split (native)
│   ├── GisMapView.web.tsx        # platform split (web)
│   ├── ErrorBoundary.tsx
│   └── ...
├── lib/                          # contexts, query client, helpers
│   ├── auth-context.tsx          # JWT + role state
│   ├── theme-context.tsx         # dark/light + colors
│   ├── language-context.tsx      # lao/english
│   ├── policy-context.tsx
│   ├── module-context.tsx
│   ├── quick-action-context.tsx
│   ├── notification-context.tsx
│   ├── banner-context.tsx
│   ├── news-context.tsx
│   ├── permissions-context.tsx
│   ├── permit-workflow-context.tsx
│   ├── period-filter-context.tsx
│   ├── query-client.ts           # TanStack Query setup + apiRequest()
│   ├── lao-text-setup.ts         # patches RN Text globally
│   └── service-requests.ts
├── constants/colors.ts           # color tokens
├── shared/
│   └── schema.ts                 # Zod schemas (single source of truth for types)
├── server/                       # Express dev server (port 5000)
│   ├── index.ts
│   ├── routes.ts                 # mock/dev API routes
│   ├── seed.ts                   # seed data
│   └── db.ts                     # Drizzle setup
├── assets/                       # fonts, images
├── claude-rules/                 # 📚 best-practice rules (see below)
├── .vibecode/                    # 📓 daily journals
├── .claude/settings.json         # SessionStart + Stop hooks
└── replit.md                     # original Replit guide (still valid)
```

---

## 📚 Rules Reference

| Rule | สำหรับ |
|---|---|
| [Project Overview](claude-rules/project-overview.md) | สถาปัตยกรรมรวม + 5-tab × 4-role matrix |
| [Expo Architecture](claude-rules/expo-architecture.md) | expo-router, route groups, .native/.web splits, _layout patterns |
| [React Native Standards](claude-rules/react-native-standards.md) | component patterns, StyleSheet, prop typing, SafeAreaView |
| [State Management](claude-rules/state-management.md) | เมื่อไหร่ใช้ Context vs TanStack Query vs AsyncStorage |
| [Data Layer](claude-rules/data-layer.md) | Drizzle ORM, Zod schemas, shared/schema.ts |
| [Styling Standards](claude-rules/styling-standards.md) | theme tokens, LinearGradient, glassmorphic patterns, dark/light |
| [i18n Bilingual](claude-rules/i18n-bilingual.md) | `useLanguage()`, `lo` flag, LaoText, Noto Sans Lao |
| [Role Architecture](claude-rules/role-architecture.md) | 5-tab × 4-role matrix รายละเอียด |
| [API Client Conventions](claude-rules/api-client-conventions.md) | `/api/*` patterns, auth header, retry, error handling |
| [Performance Guide](claude-rules/performance-guide.md) | FlatList virtualization, Reanimated worklets, image caching |
| [Decision Log (ADR)](claude-rules/decisions/README.md) | architectural decisions (Context vs Redux, LaoText pattern) |

## ⚡ Slash Commands

- `/start-day` — load yesterday's journal + git state + reminders (LaoText, bilingual)
- `/end-day` — append session block + carry-over
- `/new-feature <name>` — scaffold new screen ตาม bilingual + role conventions

## 🤝 Multi-Agent
- **Claude Code:** อ่าน `CLAUDE.md` (this file)
- **Codex / Cursor / others:** อ่าน `AGENTS.md`

---

## ⚡ Quick Reference

### Import Text correctly (สำคัญ!)
```tsx
// ❌ wrong — ไม่รองรับ Lao font
import { Text } from "react-native";

// ✅ correct — bilingual + Noto Sans Lao
import { LaoText as Text } from "@/components/LaoText";
```

### Use language flag
```tsx
import { useLanguage } from "@/lib/language-context";
const { language } = useLanguage();
const lo = language === "lo";

<Text>{lo ? "ສະບາຍດີ" : "Hello"}</Text>
```

### Use theme
```tsx
import { useTheme } from "@/lib/theme-context";
const { colors, isDark } = useTheme();
<View style={{ backgroundColor: colors.background }} />
```

### API request
```tsx
import { apiRequest } from "@/lib/query-client";
const data = await apiRequest("/api/permits", { method: "GET" });
```

### Protected route — already auto-handled ใน `app/_layout.tsx` ผ่าน `useProtectedRoute()`. ไม่ต้องเช็คซ้ำใน screen

---

## Commands

```bash
# Frontend (Expo)
npm run expo:dev         # Expo dev server on :8081
npm run ios              # build + launch iOS sim
npm run android          # build + launch Android emu
npm run web              # web build

# Backend (Express dev server)
npm run server:dev       # Express on :5000 (mock/dev API)

# Database (Drizzle, dev only)
npx drizzle-kit push     # push schema to dev DB
npx drizzle-kit studio   # browse DB

# Linting
npm run lint
```

---

## 🗺️ What Goes Where (decision tree)

| Need to add... | Goes in... |
|---|---|
| New screen (role-specific) | `app/(role)/<screen-name>.tsx` |
| New screen (shared across roles) | `app/<screen-name>.tsx` |
| New reusable component | `components/<ComponentName>.tsx` (PascalCase, flat) |
| Platform-specific component | `components/<Name>.native.tsx` + `.web.tsx` |
| New context (global state) | `lib/<feature>-context.tsx` |
| New API call | use existing `apiRequest()` in screen / hook, define endpoint in `server/routes.ts` (if dev) |
| New Zod schema / type | `shared/schema.ts` |
| Color token | `constants/colors.ts` |
| New role group | `app/(role-name)/_layout.tsx` + 5 tab files |

---

## 🔗 Cross-Project Touchpoints

- เรียก **mts-api** (Go API) ที่ `EXPO_PUBLIC_API_URL` (ตอนนี้ใช้ dev `server/` ที่ `:5000`)
- API envelope, error codes, JWT format → ตาม root `claude-rules/cross-project-conventions.md`
- User roles enum → ตรงกับ mts-api: `superadmin | admin | officer | minister | operator | company | designer | citizen`
- Refresh token flow → centralize ที่ mts-api ในอนาคต (ตอนนี้ mock ใน `server/`)
