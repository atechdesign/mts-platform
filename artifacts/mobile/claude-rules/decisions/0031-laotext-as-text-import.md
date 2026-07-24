# 0031. `LaoText as Text` Import Pattern (instead of patching globally)

**Date:** 2026-05-11 (decision formalized today)
**Status:** Accepted

## Context

แอป bilingual Lao/English. RN default `Text` component ไม่ใช้ Noto Sans Lao → ตัวอักษรลาว render เป็น tofu (□) หรือ fallback ที่อ่านยาก. ต้องการให้ทุก text component ใช้ Lao font

## Decision

**ทุกที่ใน codebase:**
```tsx
import { LaoText as Text } from "@/components/LaoText";
```

แทนที่:
```tsx
import { Text } from "react-native";  // ❌ ห้าม
```

**Plus:** `lib/lao-text-setup.ts` patches RN `Text` globally — side-effect import ที่ root `_layout.tsx` (first import) เป็น **safety net** สำหรับ 3rd party libraries ที่ import `Text` ตรงจาก react-native

## Consequences

**Pros:**
- Explicit at use site — reading code ชัดเจนว่าใช้ LaoText
- Override per-screen ได้ (LaoText prop)
- 3rd party libs (Expo, libraries อื่น) ที่ import RN Text → patched globally too

**Cons:**
- Easy to forget when typing fast — `import { Text } from "react-native"` reflex
- Auto-import IDE จะ suggest react-native ก่อน — ต้องเลือก @/components/LaoText
- Linting ยังไม่ enforce — relies on convention + AI agent check

**Mitigation:**
- ESLint custom rule (future): forbid `Text` import from `react-native`
- AGENTS.md + CLAUDE.md เตือน + new-feature slash command include in template
- Reviewer check ใน PR

## Alternatives considered

- **Patch globally only** (`lao-text-setup.ts`) — works but doesn't allow override per screen + invisible at use site ❌
- **defaultProps on Text** — deprecated in RN ❌
- **Theme provider with fontFamily** — works for some cases but doesn't override Text ตรงๆ ❌
- **Babel plugin transform `Text` → `LaoText`** — too magic, IDE confused ❌
- **Codemod once + commit changes** — เคยทำ แต่ developer ใหม่ลืม + auto-import ผิด ❌
