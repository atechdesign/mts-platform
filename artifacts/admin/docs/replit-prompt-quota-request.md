# Replit Agent Prompt — ລະບົບຂໍໂຄຕ້າ (Quota Request Workflow)

## MTS – Mineral Tracking System | ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ສປປ ລາວ

---

## ສະພາບລວມໂຄງການ (Project Context)

ລະບົບ MTS (Mineral Tracking System) ເປັນເວັບແອັບຂອງລັດຖະບານ ສປປ ລາວ ສຳລັບຕິດຕາມ ແລະ ຄຸ້ມຄອງແຮ່ທາດ.

- **Tech Stack**: React 18 + TypeScript + Vite (frontend), Express.js + TypeScript (backend API port 8080), PostgreSQL + Drizzle ORM
- **Monorepo**: pnpm workspace — frontend ຢູ່ `artifacts/mts-website/src/`, API ຢູ່ `artifacts/api-server/src/`
- **Existing pages**: `QuotaManagementPage.tsx` ມີ UI ສຳລັບ workflow ແລ້ວ ແຕ່ ຍັງ ໃຊ້ mock data ຢູ່
- **UI Library**: Tailwind CSS, Radix UI, Lucide icons, React Query (tanstack/react-query)
- **Language**: ລາວ (lo) / ອັງກິດ (en) toggle, ໃຊ້ pattern `t(label.key, lang)` ທີ່ ມີ ຢູ່ແລ້ວ

---

## ສິ່ງທີ່ຕ້ອງສ້າງ (What to Build)

ສ້າງ **ລະບົບຄຳຂໍໂຄຕ້າ** (Quota Request System) ແບບ end-to-end ທີ່ ມີ:

### 1. ຕາຕະລາງ Database (PostgreSQL + Drizzle)

**ຕາຕະລາງ `quota_requests`**

```sql
id              serial PRIMARY KEY
company_id      integer REFERENCES companies(id)
company_name    varchar(255) NOT NULL
mineral_type    varchar(100) NOT NULL   -- ທອງຄຳ, ທອງແດງ, ແຮ່ເຫຼັກ, ຖ່ານຫີນ, ແຮ່ດີບຸກ, ຫີນກາວ, ຊີມັງ, ໂພແທດ, ບ໋ອກໄຊ
concession_code varchar(100) NOT NULL   -- ລະຫັດສຳປະທານ
request_qty     numeric(15,3) NOT NULL  -- ປະລິມານຂໍ (ໂຕນ)
period          varchar(20) NOT NULL    -- ສົກ ເຊັ່ນ: 2025-2026
reason          varchar(500)            -- ເຫດຜົນ: ເພີ່ມ / ຕໍ່ອາຍຸ / ໃໝ່
note            text
status          varchar(50) DEFAULT 'draft'
                -- draft → submitted → step_1 → step_2 → step_3 → step_4 → step_5 → approved | rejected
current_step    integer DEFAULT 0      -- 0=draft, 1-6=ຂັ້ນຕອນ, 7=ສຳເລັດ
submitted_at    timestamp
approved_at     timestamp
rejected_at     timestamp
approved_qty    numeric(15,3)           -- ປະລິມານທີ່ອະນຸມັດ (ອາດຕ່ຳກວ່າທີ່ຂໍ)
created_at      timestamp DEFAULT now()
updated_at      timestamp DEFAULT now()
```

**ຕາຕະລາງ `quota_request_steps`** (ບັນທຶກການດຳເນີນໃນແຕ່ລະຂັ້ນຕອນ)

```sql
id              serial PRIMARY KEY
request_id      integer REFERENCES quota_requests(id)
step_number     integer NOT NULL        -- 1 ຫາ 6
step_name_lo    varchar(200)
step_name_en    varchar(200)
department_lo   varchar(200)
department_en   varchar(200)
officer_name    varchar(200)
role_lo         varchar(100)
role_en         varchar(100)
action          varchar(50)             -- approved, rejected, returned, pending
comment         text
sla_hours       integer                 -- SLA ທີ່ກຳນົດ (ຊົ່ວໂມງ)
started_at      timestamp
completed_at    timestamp
created_at      timestamp DEFAULT now()
```

---

### 2. 6 ຂັ້ນຕອນ Workflow (ຕາມກົດໝາຍ)

| ຂັ້ນ | ຊື່ຂັ້ນຕອນ (ລາວ) | ຊື່ຂັ້ນຕອນ (ອັງກິດ)       | ໜ່ວຍງານ              | ຕຳແໜ່ງ        | SLA |
| ---- | ---------------- | ------------------------- | -------------------- | ------------- | --- |
| 1    | ພະແນກຮັບເອກະສານ  | Document Reception        | ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ | ຫົວໜ້າພະແນກ   | 8h  |
| 2    | ກວດທາງວິຊາທຳ     | Technical Review          | ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ | ວິດຸ          | 24h |
| 3    | ອະນຸມັດຊັ້ນກົມ   | Dept-level Approval       | ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ | ຫົວໜ້າກົມ     | 16h |
| 4    | ກວດກາກົມລຸ້ມ     | Assets Dept Review        | ກະຊວງການງິນ          | ຮອງຫົວໜ້າກົມ  | 24h |
| 5    | ຮອງລັດຖະມົນຕີ    | Vice Minister             | ກະຊວງການງິນ          | ຮອງລັດຖະມົນຕີ | 48h |
| 6    | ອອກໃບ & ອະນຸມັດ  | Issuance & Final Approval | ກະຊວງການງິນ          | ລັດຖະມົນຕີ    | 24h |

ສາຍ Status:

```
draft → submitted → step_1 (ຮັບ) → step_2 (ວິຊາ) → step_3 (ກົມ) → step_4 (ກົມລຸ້ມ) → step_5 (ຮອງ) → step_6 (ອອກໃບ) → approved
                                                                                                                              ↓
                                                                                                                           rejected
```

---

### 3. API Endpoints (Express.js — ໃນ `artifacts/api-server/src/routes/`)

ສ້າງ `quotaRequests.ts` ໃນ routes folder ແລ້ວ register ໃນ `index.ts`:

```
GET    /quota-requests              — ດຶງລາຍການທັງໝົດ (filter: status, company_id, period, mineral_type)
GET    /quota-requests/:id          — ດຶງລາຍລະອຽດ 1 ຄຳຂໍ + ທຸກ steps
POST   /quota-requests              — ຍື່ນຄຳຂໍໃໝ່ (status: draft/submitted)
PUT    /quota-requests/:id          — ແກ້ໄຂຄຳຂໍ (ພຽງ draft ເທົ່ານັ້ນ)
DELETE /quota-requests/:id          — ລຶບຄຳຂໍ (ພຽງ draft)

POST   /quota-requests/:id/submit   — ຍື່ນ (draft → submitted → step_1)
POST   /quota-requests/:id/advance  — ຜ່ານຂັ້ນຕອນ (step_N → step_N+1 ຫຼື → approved)
                                      body: { action: "approved"|"rejected"|"returned", comment: string, officer: string }
POST   /quota-requests/:id/reject   — ປະຕິເສດ (ສາມາດໃຊ້ໄດ້ທຸກຂັ້ນ)

GET    /quota-requests/stats        — ສະຖິຕິ: ຈຳນວນ per status, per mineral, ໝົດ SLA
```

**ຂໍ້ກຳນົດ API:**

- ໃຊ້ Drizzle ORM ຕໍ່ DB — ຢ່າ raw SQL
- Input validation ດ້ວຍ zod
- Return format: `{ success: boolean, data: T, message?: string }`
- ໃນ `advance`: auto-calculate `completed_at` ແລະ check SLA breach (completed_at > started_at + sla_hours)

---

### 4. UI Components (React + TypeScript)

**ໃນ `QuotaManagementPage.tsx` — ແທນ mock data ດ້ວຍ real API:**

#### A. ຟອມຍື່ນຄຳຂໍໃໝ່ (Create Request Dialog)

- ຊ່ອງ: ຊື່ບໍລິສັດ (select/search ຈາກ `companies` table), ປະເພດແຮ່ທາດ (select), ສຳປະທານ, ປະລິມານ (ໂຕນ), ສົກ, ເຫດຜົນ, ໝາຍເຫດ
- Validation: ທຸກ required field ຕ້ອງຕື່ມ, ປະລິມານ > 0
- ຫຼັງ submit: toast ສຳເລັດ, reload list

#### B. Workflow Timeline (ແທນ mock workflow ທີ່ ມີ ຢູ່ແລ້ວ)

- ສະແດງ 6 ຂັ້ນຕອນ ດ້ວຍ icon: ✅ done / 🔵 active / ⚪ pending
- ໃນ active step: ສະແດງ SLA countdown (ຈຳນວນ ຊົ່ວໂມງ ທີ່ ເຫຼືອ)
- ຖ້າ SLA breach: ສະແດງ icon ⚠️ ສີ ແດງ
- ປຸ່ມ "ຜ່ານ" (advance) / "ປະຕິເສດ" ສຳລັບ admin role

#### C. ລາຍການຄຳຂໍ (Request List Table)

- ຖັນ: ID, ບໍລິສັດ, ແຮ່ທາດ, ປະລິມານຂໍ, ສົກ, ຂັ້ນຕອນປັດຈຸບັນ, ສະຖານະ, ວັນທີ່ຍື່ນ
- Badge ສີ ຕາມ status: `approved`=ຂຽວ, `pending/step_X`=ເຫຼືອງ, `rejected`=ແດງ, `draft`=ເທົາ
- ກົດ row → ເປີດ dialog ລາຍລະອຽດ + timeline

#### D. Dashboard Widgets (ຢູ່ ຫົວ ໜ້າ tab)

- ໂຄຕ້າທັງໝົດທີ່ຮ້ອງຂໍ ປີນີ້ (ໂຕນ)
- ຈຳນວນຄຳຂໍ: draft / submitted / ກຳລັງດຳເນີນ / ອະນຸມັດ / ປະຕິເສດ
- ສະເລ່ຍ ໄລຍະ ເວລາ ດຳ ເນີນ (ວັນ)

---

### 5. ສ່ວນ RBAC / Role (ສຳຄັນ)

ລະ ບົບ ມີ role ເຫຼົ່ານີ້ (`user.role` ໃນ session):

- `super_admin` — ເຫັນທຸກຢ່າງ, ສາມາດ advance/reject ທຸກຂັ້ນ
- `admin` — ດຽວກັນ super_admin
- `company_user` — ເຫັນສະເພາະຄຳຂໍຂອງ company ຕົນ, ສ້າງ/ລຶບ draft ໄດ້ — advance ບໍ່ໄດ້
- `viewer` — ອ່ານ ຢ່າງ ດຽວ

ໃນ UI: ສ້າງ `useAuth()` hook ທີ່ ມີ ຢູ່ ໃນ `src/lib/auth.ts` — ກວດ role ກ່ອນ ສະ ແດງ ປຸ່ມ advance/reject

---

### 6. ໂຄງສ້າງ ໄຟລ໌ (File Structure)

```
artifacts/api-server/src/
├── routes/
│   ├── quotaRequests.ts        ← NEW: CRUD + workflow API
│   └── index.ts                ← register /quota-requests
├── lib/
│   └── db/schema.ts            ← add quota_requests + quota_request_steps tables
│
artifacts/mts-website/src/
├── pages/
│   └── QuotaManagementPage.tsx ← update: replace mock data with real API calls
├── components/
│   ├── QuotaRequestDialog.tsx  ← NEW: ຟອມຍື່ນຄຳຂໍ
│   ├── QuotaWorkflowTimeline.tsx ← NEW: 6-step timeline
│   └── QuotaRequestTable.tsx   ← NEW: ຕາຕະລາງ ລາຍ ການ ຄຳ ຂໍ
├── lib/
│   └── api/quotaRequests.ts    ← NEW: React Query hooks (useQuotaRequests, useQuotaRequest, useCreateQuotaRequest, useAdvanceStep)
```

---

### 7. ຂໍ້ກຳນົດ ທົ່ວ ໄປ (General Requirements)

1. **ພາສາ**: ທຸກ label ຕ້ອງ support ທັງ ລາວ (lo) ແລະ ອັງກິດ (en) — ໃຊ້ pattern `t({ lo: "...", en: "..." }, lang)` ທີ່ ມີ ຢູ່ ໃນ page ນັ້ນ
2. **Font**: `font-['Inter','Noto_Sans_Lao',sans-serif]` ສຳລັບ text ລາວ ທັງ ໝົດ
3. **Design**: ເຮັດ ໃຫ້ match ກັບ design system ທີ່ ມີ ຢູ່ — สี primary `#4f46e5`, border `#e2e8f0`, background `#f8faff`
4. **Error handling**: ສະ ແດງ toast error ຖ້າ API ລົ້ມ ເຫຼວ, ບໍ່ `console.log` ຢ່າງ ດຽວ
5. **Loading states**: ສະ ແດງ skeleton ຫຼື spinner ລະຫວ່າງ fetch
6. **Mobile**: responsive — ຕາຕະລາງ scroll horizontal ໃນ mobile, timeline stack vertical
7. **API Base**: frontend fetch ໃຊ້ `import.meta.env.BASE_URL` prefix — API port 8080

---

### 8. ຂັ້ນຕອນ ດຳ ເນີນ ງານ (Step-by-step ສຳ ລັບ Agent)

1. ກວດ schema ທີ່ ມີ ຢູ່ໃນ `db/schema.ts` ກ່ອນ
2. ເພີ່ມ 2 ຕາຕະລາງ ໃໝ່ → `npm run db:push` sync DB
3. ສ້າງ `quotaRequests.ts` router + register ໃນ `routes/index.ts`
4. ທົດ ສອບ API ດ້ວຍ curl ກ່ອນ ໄປ frontend
5. ສ້າງ React Query hooks ໃນ `lib/api/quotaRequests.ts`
6. ສ້າງ components ທີ ລະ ອ ງ (Dialog → Timeline → Table)
7. ແທນ mock data ໃນ `QuotaManagementPage.tsx` ດ້ວຍ hooks ໃໝ່
8. Restart ທັງ 2 workflows (API server + web) ແລ້ວ ທົດ ສອບ

---

_ລາຍ ລະ ອຽດ ເພີ່ມ ເຕີມ: ເຈົ້າ ສາ ມາດ ກວດ `QuotaManagementPage.tsx` ໃນ `artifacts/mts-website/src/pages/` ສຳ ລັບ mock data structure ທີ່ ມີ ຢູ່ ແລ້ວ ເພື່ອ ໃຫ້ design match._
