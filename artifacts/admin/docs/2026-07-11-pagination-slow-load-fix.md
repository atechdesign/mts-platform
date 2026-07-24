# แก้ปัญหา "แต่ละหน้าโหลดข้อมูลช้า" — mts-admin-v3

> วันที่: 2026-07-11 · Scope: `mts-admin-v3` + `mts-portal-v3` + API root-cause · Status: ✅ แก้เสร็จ + verified
>
> **Round 1** (below) = admin frontend เท่านั้น. **Round 2** (§8) = leftover admin sites + ทั้ง portal + API `parsePagination` root-cause fix.

---

## 1. อาการ (Symptoms)

- เปิดหน้า **`/company-management`** (และอีกหลายหน้า) แล้วข้อมูลโหลดช้ามาก
- ใน DevTools → Network เห็น request `concession-projects?pageSize=100&page=N`
  **ยิงเป็นขั้นบันได (staircase) ทีละอันเรียงกันหลายสิบ–ร้อยอัน**
- รวม ~108+ requests, transfer ~18 MB ต่อการเปิดหน้าเดียว

---

## 2. สาเหตุที่แท้จริง (Root Cause)

### 🔴 Bug #1 — Serial pagination waterfall (ตัวหลักที่ทำให้ช้า)

หลายหน้าใช้ pattern เดินหน้าทีละหน้าแบบ **serial** (รอทีละ request):

```ts
// ❌ ของเดิม — ยิงทีละหน้า รอทีละอัน
const all = [];
let page = 1;
while (true) {
  const res = await fetch(`/api/concession-projects?pageSize=100&page=${page}`);
  const json = await res.json();
  all.push(...json.data);
  if (!json.pagination?.hasMore) break;
  page += 1;               // ← หน้า N+1 เริ่มได้ก็ต่อเมื่อหน้า N เสร็จ
}
```

API cap `pageSize` ไว้ที่ **100** (`mts-api-v3/lib/pagination.ts:MAX_PAGE_SIZE`)
→ ตารางใหญ่ = ต้องยิงหลายหน้า และเพราะเป็น serial เวลารวม = `จำนวนหน้า × latency`

**ระเบิดเวลา:** comment ในโค้ดเขียนว่า *"~162 rows today = 2 fetches"* — **ล้าสมัยไปแล้ว**
ตอนนี้ตาราง `concession_projects` โตเป็น:

| | ค่าจริง (วัดสด 2026-07-11) |
|---|---|
| จำนวนแถว | **12,854 rows** |
| จำนวนหน้า (pageSize=100) | **129 pages** |
| ขนาดต่อหน้า | ~120 KB (มี field `polygon`, `extras`) |
| รวมที่ต้องโหลด | **~15 MB** |

→ `/company-management` ยิง **129 requests เรียงกัน** เพื่อเอาไปนับ "จำนวนโครงการต่อ TIN" แค่นั้นเอง

### 🔴 Bug #2 — `?pageSize=500` โดน cap เงียบ ๆ → ข้อมูลขาด (truncation)

หลายจุดยิง fetch เดี่ยว ๆ ด้วย `?pageSize=500` โดยเข้าใจว่าจะได้ 500 แถว
แต่ API cap ที่ 100 → **ได้แค่ 100 แถวแรกแบบเงียบ ๆ**

ที่กระทบหนักสุดคือ **dropdown เลือกบริษัท**:

```ts
// ❌ ของเดิม — ได้บริษัทแค่ 100 จาก 2,570
const res = await fetch("/api/companies?pageSize=500");
return (await res.json()).data ?? [];   // ← .data ถูก cap เหลือ 100
```

ผลคือ **เลือกบริษัทตัวที่ 101 เป็นต้นไปไม่ได้เลย** ในฟอร์มต่าง ๆ (สร้างพนักงาน,
สร้างลานกอง, สร้างโควตา, ฯลฯ)

---

## 3. วิธีแก้ (How it was fixed)

### ✅ แก้ #1 — Helper กลาง `fetchAllPages` (serial → parallel)

สร้างไฟล์ใหม่ **[`src/lib/fetchAllPages.ts`](../src/lib/fetchAllPages.ts)**:

```ts
// ✅ ของใหม่ — ยิงหน้า 1 อ่าน totalPages แล้วยิงที่เหลือพร้อมกัน (pool ละ 8)
const first = await fetchJson(pageUrl(baseUrl, 1));        // หน้า 1
const totalPages = first.pagination.totalPages;           // API บอกจำนวนหน้ามาแล้ว
// → ยิงหน้า 2..N แบบ parallel (bounded concurrency = 8)
```

- เปลี่ยน call site จาก serial loop → `fetchAllPages("/api/...")`
- Wall-clock ลดจาก `N × latency` เหลือ ~2 รอบ (หน้า 1 + ที่เหลือ parallel)
- จำกัด concurrency ที่ 8 → ไม่ถล่ม DB, แต่ยังเร็วกว่า serial มาก
- มี serial fallback เผื่อ endpoint ไหนไม่ส่ง `totalPages` มา (ไม่พังแน่นอน)

**ตัวอย่าง before/after (CompanyManagementPage):**

```ts
// ✅ เหลือแค่บรรทัดเดียว + staleTime กันการ refetch ทั้งตารางทุกครั้งที่สลับหน้า
const { data: concessionProjects = [] } = useQuery({
  queryKey: ["/api/concession-projects", "all"],
  staleTime: 5 * 60_000,
  queryFn: () => fetchAllPages<any>("/api/concession-projects"),
});
```

### ✅ แก้ #2 — เลิกใช้ `?pageSize=500` ที่โดน cap

- **10 จุด company picker** → เปลี่ยนเป็น `/api/companies` (ไม่ใส่ param)
  ซึ่ง API จะคืน **bare array ของบริษัท "ทั้งหมด" ใน 1 request (cached)**
  พร้อม reader ที่ปลอดภัย: `Array.isArray(json) ? json : (json?.data ?? [])`
- **2 จุด** `concession-projects?pageSize=500` (ยิงเดี่ยว) → ใช้ `fetchAllPages`
- `/api/licenses` ไม่ cap (คืน bare array อยู่แล้ว) → ปล่อยไว้ ไม่ใช่บั๊ก

---

## 4. ไฟล์ที่แก้ (Files changed)

| ไฟล์ | แก้อะไร |
|---|---|
| `src/lib/fetchAllPages.ts` | 🆕 helper parallel pagination |
| `src/pages/CompanyManagementPage.tsx` | serial→parallel + staleTime 5 นาที |
| `src/pages/FieldMapsPage.tsx` | serial→parallel |
| `src/pages/ConcessionMapPage.tsx` | serial→parallel |
| `src/pages/ConcessionProjectPage.tsx` | serial→parallel |
| `src/pages/QuotaManagementPage.tsx` | serial→parallel (2 loops) |
| `src/pages/SalesPlanDetailPage.tsx` | serial→parallel |
| `src/pages/QuotaFullDetailPage.tsx` | serial→parallel (2 loops) + companies bare-array |
| `src/pages/InventoryPage.tsx` | companies bare-array |
| `src/pages/UserSettingsPage.tsx` | companies bare-array |
| `src/components/CreateAnnualQuotaForm.tsx` | serial→parallel + companies bare-array |
| `src/components/CreateSalesDeclarationForm.tsx` | serial→parallel (2) + companies bare-array |
| `src/components/CreateSalesPlanForm.tsx` | serial→parallel (2) + companies bare-array |
| `src/components/CreateHeavyMachineryForm.tsx` | concession single-shot→parallel + companies bare-array |
| `src/components/CreateStockyardForm.tsx` | companies bare-array |
| `src/components/CreateEmployeeForm.tsx` | companies bare-array |
| `src/components/EmployeeFormModal.tsx` | companies bare-array |
| `src/components/ActivitiesMasterTab.tsx` | concession single-shot→parallel |

**รวม: 1 ไฟล์ใหม่ + 17 ไฟล์แก้ไข**
(ไม่แตะ SSE streaming loops ใน `AIKnowledgeManagementPage.tsx` / `MTSChatbot.tsx` — คนละเรื่อง)

---

## 5. ผลการวัด + Verification

**วัดสดบน `/company-management` (live browser):**

| | เดิม (serial) | ใหม่ (parallel pool 8) |
|---|---|---|
| เวลาโหลด concession-projects ครบ 129 หน้า | **~14.8 วินาที** | **~0.3 วินาที** |
| | | **เร็วขึ้น ~50×** |

**Verification ที่ผ่านทั้งหมด:**
- ✅ `pnpm typecheck` — clean
- ✅ `pnpm build` (production) — built ใน 8.6s
- ✅ Live: `/company-management` render ปกติ, ไม่มี console error, ตารางบริษัทครบ
- ✅ Live: `/concession-project` render ปกติ (52 แถว)
- ✅ Adversarial review (3 agents อ่านครบ 18 ไฟล์) — **0 regressions**

---

## 6. ยังเหลือ (Recommendation — ต้องแตะ API, ยังไม่ทำ)

`/company-management` ต้องการแค่ **จำนวนโครงการต่อ TIN** แต่ถึงจะ parallel แล้ว
ก็ยัง download ทั้ง **~15 MB / 129 requests** อยู่ดี

**ตัวจริงคือเพิ่ม aggregate endpoint ฝั่ง `mts-api-v3`:**

```
GET /api/concession-projects/count-by-tin   →   [{ tin, count }]
```

(query เดียว `SELECT tin, count(*) ... GROUP BY tin`) → เหลือ **1 request / ~50 KB / ~50ms**

เป็น cross-project change (แตะ backend) เลยยังไม่ทำ เพราะ scope ที่สั่งไว้คือ `@mts-admin-v3`
ถ้าจะทำ: เพิ่ม route + controller ฝั่ง API แล้วชี้ `CompanyManagementPage` มาใช้
พร้อม fallback ไป `fetchAllPages` เผื่อ endpoint ยังไม่ deploy

---

## 7. หมายเหตุ / ข้อควรระวังในอนาคต

- **อย่า** เขียน serial page-walk เองอีก — ใช้ `fetchAllPages()` แทน
- **อย่า** ใช้ `?pageSize=500` (หรือ >100) แล้วคิดว่าได้ครบ — API cap ที่ 100
  - ถ้าต้องการทั้งหมด: ใช้ `fetchAllPages()` หรือ (เฉพาะ `/api/companies`) ยิงแบบไม่ใส่ param
- ตาราง `concession_projects` list มี `ORDER BY created_at DESC` ที่ไม่ stable
  (created_at ซ้ำกัน ไม่มี tiebreaker) → offset paging อาจคลาดได้แถวสองแถว
  เป็นของเดิม กระทบทั้ง serial/parallel เท่ากัน (ถ้าจะแก้จริงต้องเพิ่ม `, id DESC` ฝั่ง API)

---

## 8. Round 2 — ครบทั้ง admin + portal + root-cause (2026-07-11)

Round 1 ครอบ admin frontend เท่านั้น. Audit ซ้ำ (adversarial, อ่าน API route จริงทุกจุด) เจอที่ยังค้าง แล้วแก้ให้ครบ:

### 🔑 Root cause ที่เข้าใจผิดใน Round 1

`parsePagination` (`mts-api-v3/src/lib/pagination.ts`) อ่าน **`pageSize` อย่างเดียว** — `?limit=N` **ถูก ignore** → ตกกลับ default pageSize **20** (ไม่ใช่ cap 100 อย่างที่คิด). `/api/companies` ต่างออกไป: list handler paginate เฉพาะเมื่อมี `page|pageSize|search` → `?limit=` คืน **bare array ทั้งหมด** (harmless).

### ✅ แก้ #3 — API root-cause (`mts-api-v3/src/lib/pagination.ts`)

`parsePagination` alias `limit`→`pageSize` (`req.query.pageSize ?? req.query.limit`, ยัง clamp 100). ปลอดภัย: ไม่มี route ไหนใช้ทั้ง parsePagination และ `req.query.limit` พร้อมกัน.

### ✅ แก้ #4 — Portal helper ceiling (`mts-portal-v3/admin-app/src/lib/companyCompliance.ts`)

`fetchAllPages` ของ portal มี `maxPages` default = **100** → cap เงียบที่ 10,000 แถว (< 12,854) → callers เดิมก็ตกหล่น ~2,854 แถว. ยกเป็น **1000**.

### ✅ แก้ #5 — Leftover admin (doc Round 1 ไม่แตะ)

| ไฟล์ | แก้ |
|---|---|
| `MineralLedgerPage.tsx` | concession-projects `?limit=500`→fetchAllPages |
| `CompanyLedgerDetailPage.tsx` | concession-projects `?limit=500`→fetchAllPages |
| `MineralSalesDeclarationPage.tsx` | quota-sales `?limit=1000`→fetchAllPages |
| `CreateResourceCalculationPage.tsx` | quota-sales `?tin=..&limit=1000`→fetchAllPages(tin-scoped) |
| `ConcessionProjectDetailPage.tsx` | companies `?pageSize=1000`→`?search=<tin>&pageSize=100` (targeted) |
| `useMenuBadgeCounts.ts` | badge quota-sales `?limit=1000`→`?pageSize=100` (heuristic, capped by design) |

### ✅ แก้ #6 — Portal (ทั้งหมด — Round 1 ไม่แตะเลย)

Serial-waterfall → fetchAllPages: `ConcessionProjectPageGov.tsx`, `CompanyManagementPageGov.tsx` (ฝาแฝดหน้า symptom หลัก), `ConcessionMapPage.tsx`, `CreateAnnualQuotaForm.tsx`, `CreateSalesPlanForm.tsx` (quota-sales half).
Truncation → fetchAllPages / bare: portal `MineralLedgerPage.tsx`, `CompanyLedgerDetailPage.tsx`, `CreateResourceCalculationPage.tsx`, `CreateAnnualQuotaForm.tsx` (companies `?pageSize=500`), `useMenuBadgeCounts.ts`.
Next.js app: `src/app/(backoffice)/quota/annual-request/page.tsx` `?pageSize=200`→inline parallel page-walk (ไม่มี helper ใน Next app).

### Harmless — ปล่อยไว้ (verify แล้ว)

`companies?limit=500` (bare array), `licenses?pageSize=500` (route ไม่ cap), `companies?search=..&pageSize=15/100` (typeahead), `MyWorkspacePage concession-projects?pageSize=20` (recent-preview widget).

### Verification (Round 2)

- ✅ `mts-api-v3` tsc — EXIT 0
- ✅ `mts-admin-v3` tsc — EXIT 0
- ✅ `mts-portal-v3` Next `type-check` — EXIT 0
- ✅ `admin-app` (bundled via `@admin` alias, ไม่มี tsconfig เดี่ยว) — ไม่มี error ใหม่บนบรรทัดที่แก้; `fetchAllPages` import resolve ผ่าน (มี only pre-existing Vite-env noise: implicit-any handlers, `.webp` module decl, React19 JSX namespace ที่ Vite เติมให้เอง)
- ✅ Final sweep: ไม่เหลือ serial waterfall (นอกจาก helper fallback + SSE), ไม่เหลือ `?limit=` บน concession-projects/quota-sales, ไม่เหลือ `?pageSize>100` truncating

### ยังเหลือ (ไม่ทำ — ต้อง API เพิ่ม)

`GET /api/concession-projects/count-by-tin` (aggregate) จะตัด ~15MB download ของ CompanyManagementPage(+Gov) เหลือ ~50KB. เป็น backend feature ใหม่ — แยก scope.
