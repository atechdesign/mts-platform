# Existing Features Audit — mts-portal

> **อ่านก่อนสร้างใหม่** — feature เหล่านี้มี code อยู่แล้ว ไม่ต้อง reinvent

> Last updated: 2026-07-13

## Next.js Side (`src/`)

### App Router Pages (`src/app/`)

| Route | File | Purpose |
|---|---|---|
| `/` | `page.tsx` + `HomePageClient.tsx` | Public landing page |
| `/login` | `login/` | Login flow |
| `/register` | `register/` | Public registration flow |
| `/document` | `document/` | Public document viewer |
| `/admin/*` | `admin/[[...slug]]/` | Catch-all — mount Vite SPA from `admin-app/dist/` |
| `(backoffice)/*` | `(backoffice)/` | Route group สำหรับ backoffice redirect logic |
| `/api/*` | `api/` | Mock API routes (จะถูกแทนด้วย mts-api) |

### Feature Modules (`src/features/`)

| Feature | Purpose |
|---|---|
| `landing/` | Landing page sections, hero, CTAs |
| `register/` | Multi-step registration wizard (ผู้ประกอบการ) |
| `company/` | Company profile page |
| `companyVerify/` | Company verification workflow + KYC docs |
| `dashboard/` | Backoffice dashboard widgets |
| `digitalMap/` | Public GIS map ของ concession areas |
| `report/` | Public report viewer |

## Admin SPA Side (`admin-app/`)

โครงสร้าง:
- Vite + Wouter routing (~150 pages)
- Shadcn/ui + Radix UI + Ant Design
- TanStack Query สำหรับ data fetching
- Mounted ภายใต้ `/admin/*` ผ่าน Next.js catch-all route

### Categories of Admin Pages (sample — รอ deep audit)

> **TODO:** ลงไปดู `admin-app/src/pages/` หรือ routing config แล้วเติม table นี้ให้ครบ

| Category | Path Prefix | Pages |
|---|---|---|
| Users / Permissions | `/admin/users/*` | (รอ list) |
| Companies | `/admin/companies/*` | (รอ list) |
| Quota / Annual Plan | `/quota-management`, `/quota-management/create-annual` | `QuotaManagementPage.tsx` is the company quota list/status surface and also shows the Flow 01 Annual Plan fee payment gate after Admin approval. `CreateAnnualQuotaForm.tsx` is the canonical company annual quota request form and submits to `/api/annual-plan-applications` for Admin review at `/approval-management?tab=quota_plan`. Do not add a separate request form/panel; integrate annual approval/payment/certificate status into these existing quota surfaces. |
| Mineral Quality | `/mineral-quality`, `/mineral-quality/create` | `MineralQualityPage.tsx` is the company Flow 02 quality stats/history surface and reads `/api/quality-inspection-requests/me`; keep this page to KPI cards, alerts, request history, QR/payment status and signed-result document links only. Do not mount inline quality submission forms or `CompanyQualityInspectionWorkflowPanel` here. Use the page CTA to open `MineralQualityCreatePage.tsx`, which submits a real `POST /api/quality-inspection-requests` request from issued annual certificate + active allocation + approved sales plan lineage, then submits it for Admin review. |
| Tracking / Flow 05 | `/tracking` | `CompanyTrackingPage.tsx` is the existing company tracking surface. Keep Flow 05 company UX here: trip monitoring, mine-area monitoring and checkpoint monitoring tabs read auth-scoped projections (`/api/monitoring/in-transit`, `/api/monitoring/mine-area`, `/api/monitoring/checkpoint`) and must stay read-only. Do not send caller-supplied `companyId`/TIN and do not add government incident actions (`acknowledge`/`resolve`/`dismiss`) to the company Portal. Drone/CCTV providers should show freshness/live-feed state only until a scoped short-lived snapshot/stream endpoint exists; never expose RTSP/provider credentials. |
| Permits | `/admin/permits/*` | (รอ list) |
| Reports | `/admin/reports/*` | (รอ list) |
| Settings | `/admin/settings/*` | (รอ list) |

## ห้ามทำซ้ำ

- ❌ ห้ามสร้าง register wizard ใหม่ — ใช้ `src/features/register/` ที่มี
- ❌ ห้ามสร้าง landing component ใหม่ — extend `src/features/landing/`
- ❌ ห้ามเพิ่ม admin page ใน Next.js side — ทุก admin page ไปใน `admin-app/`
- ❌ ห้าม mount routing library อื่นใน admin-app/ — ใช้ Wouter
- ❌ ห้ามสร้าง annual quota request panel ซ้ำบน `/quota-management` — ใช้ `/quota-management/create-annual` สำหรับฟอร์ม และให้ Admin อนุมัติผ่าน inbox เดิม

## เมื่อต้องเพิ่ม feature ใหม่

1. **ตรวจ audit นี้ก่อน** — feature มีแล้วไหม?
2. ถ้าไม่มี → ตัดสินใจฝั่งไหน:
   - Public-facing → `src/features/<new>/` + route ใน `src/app/<new>/`
   - Admin-only → `admin-app/src/pages/<new>.tsx`
3. Update audit นี้

## Updating This File

หลังเพิ่ม feature สำคัญ → กลับมา update file นี้ — เป็น living document ที่ Claude อ่านก่อนสร้างใหม่
