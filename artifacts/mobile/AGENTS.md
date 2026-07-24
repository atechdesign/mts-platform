# AGENTS.md — mts-app (Universal Agent Instructions)

> **For:** ChatGPT Codex CLI, Cursor, or any AI coding agent
> **Claude Code:** see `CLAUDE.md`

---

## Project

**MTS Mobile App** — Bilingual (Lao/English) cross-platform mobile app — Officer / Company / Admin / Operator roles

**Status:** Has existing code (22+ feature screens). Need to follow conventions when extending.

**Stack:** Expo SDK 54 • React Native 0.81 • React 19 • expo-router v6 (file-based) • TanStack Query v5 • React Context (11+) • Drizzle ORM (dev server) • Zod • react-native-reanimated v3 • Noto Sans Lao

**Brand:** `#0035BD` (royal blue) • Glassmorphic design + LinearGradient hero

---

## Read Before Coding

1. **`.vibecode/<latest>.md`** — yesterday's journal
2. **`claude-rules/expo-architecture.md`** — file-based routing, route groups, .native/.web splits
3. **`claude-rules/role-architecture.md`** — 5-tab × 4-role matrix
4. **`claude-rules/i18n-bilingual.md`** — `useLanguage()`, `lo` flag, LaoText
5. **`claude-rules/<topic>.md`** for specific task

---

## Critical Imports

### Text component (must use LaoText)
```tsx
// ❌ NEVER
import { Text } from "react-native";

// ✅ ALWAYS
import { LaoText as Text } from "@/components/LaoText";
```

### Language flag
```tsx
const { language } = useLanguage();
const lo = language === "lo";
<Text>{lo ? "ສະບາຍດີ" : "Hello"}</Text>
```

### Theme
```tsx
const { colors, isDark } = useTheme();
```

---

## 5-Tab × 4-Role Matrix

| Role | Folder | Tab 1 | Tab 2 | Tab 3 | Tab 4 | Tab 5 |
|---|---|---|---|---|---|---|
| Officer/Minister | `app/(officer)/` | `index` | `reports` | `mywork` | `requests` | `profile` |
| Company | `app/(tabs)/` | `index` | `payments` | `documents` | `requests` | `profile` |
| Admin/Superadmin | `app/(admin)/` | `index` | `management` | `messages` | `chatbot` | `profile` |
| Operator | `app/(operator)/` | `index` | `tasks` | `today` | `reports` | `profile` |

Universal naming: Overview / Revenue / Workspace / Requests / Profile (content differs per role)

---

## Adding Screens

| Screen scope | Path |
|---|---|
| Role-specific | `app/(role)/<screen-name>.tsx` |
| Cross-role | `app/<screen-name>.tsx` |
| Reusable component | `components/<PascalCase>.tsx` |
| Platform-split component | `<Name>.native.tsx` + `<Name>.web.tsx` |

File names: screens **kebab-case** (`wallet-topup.tsx`), components **PascalCase** (`GlassCard.tsx`)

---

## State Decision

- Server data → **TanStack Query** (`useQuery`, `useMutation`)
- Cross-cutting global → **React Context** in `lib/<feature>-context.tsx` (already 11+ exist)
- Local UI → `useState`
- Persistent → `AsyncStorage` inside context's `useEffect`

**NO Redux** — this project deliberately uses Context instead

---

## Track Progress

`.vibecode/<today>.md` session block. Cross-project (API contract) → mirror to root journal.

---

## Commands

```bash
npm run expo:dev         # Expo :8081
npm run server:dev       # Express dev backend :5000
npm run ios / android / web
npx drizzle-kit push     # push schema to dev DB
```

---

## Don't

- Import `Text` from `react-native` directly (breaks Lao font)
- Hardcode strings without `lo` flag — must be bilingual
- Use `ScrollView` + `.map()` for long lists — use `FlatList` (virtualization)
- Inline `style={{}}` for static styles — use `StyleSheet.create()`
- Add providers outside root `_layout.tsx` (all 13 providers are there)
- Check auth in screen body — `useProtectedRoute()` in root layout handles it
- Add Redux / Zustand — project uses React Context
- Suggest removing `replit.md` — still source material

---

## Reference
- `replit.md` — original project guide (formalized in claude-rules/)
- `app/_layout.tsx` — provider stack + protected routing
- `lib/query-client.ts` — `apiRequest()` wrapper
- `shared/schema.ts` — Zod schemas (single source of truth for types)
