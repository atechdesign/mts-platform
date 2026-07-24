# 0030. React Context (11+) over Redux/Zustand (mobile)

**Date:** 2026-05-11 (decision made earlier — formalized today)
**Status:** Accepted

## Context

mts-app มี global state เยอะ: auth, theme, language, modules, permissions, notifications, banners, news, policy, period filters, permit workflow, quick actions, etc. ต้องเลือกระหว่าง Redux, Zustand, Jotai, หรือ React Context.

## Decision

ใช้ **React Context — แตกเป็น 11+ providers ตาม concern** ใน `lib/<feature>-context.tsx`:

- `auth-context`, `theme-context`, `language-context`, `policy-context`
- `module-context`, `quick-action-context`, `notification-context`
- `banner-context`, `news-context`, `permissions-context`
- `permit-workflow-context`, `period-filter-context`

Server state: **TanStack React Query**
Local UI: **useState**
Persistence: **AsyncStorage** inside context's `useEffect`

## Consequences

**Pros:**
- Granular re-render — แต่ละ context มี subscribers แค่ที่เกี่ยวข้อง
- ไม่ต้องการ Redux DevTools — context value debug ผ่าน React DevTools
- ลด bundle size (no Redux ~10KB, no Redux Persist ~5KB)
- API ง่าย — `useContext` + Provider
- Test easier — wrap test component ใน specific Providers ที่ต้องการ

**Cons:**
- Provider stack ที่ root `_layout.tsx` ลึก ~13 levels — readable แต่ยุ่ง
- Re-render เมื่อ context value object ใหม่ — ต้อง memo ระวัง
- ไม่มี time-travel debugging ของ Redux

**Mitigation:**
- Memoize context value object เสมอ
- แยก state + actions context สำหรับ contexts ที่ใหญ่ (actions stable, state ใช้ subscriber model)

## Alternatives considered

- **Redux Toolkit** — battle-tested, devtools มี time-travel, แต่ overkill สำหรับ 11 concerns ที่ส่วนใหญ่เก็บ flag/string ❌
- **Zustand** — lightweight + atomic, แต่ team familiar with Context แล้ว; switching cost > benefit ❌
- **Jotai** — beautiful atomic model, แต่ less mature on RN + learning curve ❌
- **MobX** — too much magic + decorators ❌
- **Single global Context** — re-render ทุก consumer ทุกครั้ง = perf disaster ❌

**Note:** mts-admin (web) ใช้ Redux เพราะ scale + features (Redux Persist + DevTools) มีค่ามากกว่า. ต่างจาก mobile ที่ Context พอ
