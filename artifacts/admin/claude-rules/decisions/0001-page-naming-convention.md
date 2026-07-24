# 0001. Page Naming Convention — `<Name>Page.tsx`

**Date:** 2026-05-17
**Status:** Accepted

## Context

mts-admin-v3 มี ~150 page components ใน `src/pages/`. ต้องมี convention ชัดเจน:
- ชื่อไฟล์
- การ register route ใน `App.tsx`
- การแยก page vs reusable component

## Decision

**File naming:** `<PascalCaseName>Page.tsx`

ตัวอย่าง:
- `CompanyManagementPage.tsx` (route: `/companies`)
- `CompanyDetailPage.tsx` (route: `/companies/:id`)
- `TransportPermitListPage.tsx` (route: `/transport-permits`)

**Export:** default export
```tsx
export default function CompanyManagementPage() { ... }
```

**Route registration** ใน `src/App.tsx`:
```tsx
import CompanyManagementPage from "@/pages/CompanyManagementPage";

<Route path="/companies" component={CompanyManagementPage} />
```

**Folder structure:** flat — ทุก page อยู่ที่ root `src/pages/` ไม่มี sub-folder ตาม feature

## Consequences

### Pros
- Suffix `Page` ทำให้ scan ได้ง่ายว่าอันไหน page vs component
- Flat structure → import path สั้น (`@/pages/Foo`)
- Searchable: `ls src/pages/*Permit*` ค้น permit-related pages
- Auto-completion ใน editor ง่าย — ทุก page เริ่มต้นด้วย `<Name>Page`

### Cons
- Folder `pages/` ใหญ่ (~150 files) — scroll lag ใน editor
- ไม่ group ตาม feature — finding by domain ใช้ search

### What This Enables
- One-line route registration ใน `App.tsx`
- IDE jump-to-definition แม่นยำ (1 file per page)

### What This Forbids
- ❌ Sub-folders ภายใน `pages/` (e.g., `pages/companies/list.tsx`)
- ❌ Default export ใช้ ๆ ลืม `Page` suffix → ปนกับ component

## Alternatives considered

- **Feature folders (e.g., `pages/companies/{ListPage.tsx, DetailPage.tsx}`)** — rejected: import paths ยาว, ต้อง `pages/companies/list/index.tsx` ถ้า nested. v2 mts-admin ก็ flat.
- **No suffix (`Company.tsx`)** — rejected: ปนกับ component `Company.tsx` ใน `components/`
- **Suffix `View` แทน `Page`** — rejected: page = top-level route, View = abstract → less clear
