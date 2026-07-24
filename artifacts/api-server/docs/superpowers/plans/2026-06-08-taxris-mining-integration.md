# TaxRIS Mining Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ส่งใบคิดไล่ค่าทรัพยากรที่อนุมัติแล้วไปออก BARCD ที่ TaxRIS (`createNaturalResourceBarCode`) แล้วดึงสถานะการจ่ายกลับมาทุกชั่วโมง (`inquireMiningBarcdInfo`) เพื่อ gate การออก permit.

**Architecture:** Layered ตาม v3 — `lib/taxris/*` (pure logic: payload builder, hash-key provider, client, payment-status), `routes/taxris-mining.ts` (submit/preview/poll endpoints), `lib/taxris-poller-scheduler.ts` (node-cron hourly). Source of truth = คอลัมน์ `calculations.taxris_*` (มีอยู่แล้ว). ของที่ TaxRIS ยังไม่ตอบ (HASH_KEY algorithm, code lists, paid-field) ถูกแยกไว้หลัง interface/constant ที่มี seam ชัดเจน → build ได้เลยตอนนี้ แล้ว plug ค่าจริงทีหลังโดยไม่แตะที่อื่น.

**Tech Stack:** Node 20 + TypeScript (strict) + Express 5 + `pg` pool (raw SQL `ensure*Schema`) + node-cron + `node:test`/tsx. Native `fetch` + `AbortSignal.timeout`.

---

## Dependency Register (สถานะ ณ 2026-06-08)

| ปัจจัย | สถานะ | ผลต่อแผน |
|---|---|---|
| baseUrl (test) `http://202.123.182.165:8080/mediate/TaxRIS` | ✅ ยืนยัน + ยิงผ่าน | ใส่ใน `.env` เป็น `TAXRIS_BASE_URL` |
| IP whitelist `202.137.155.37` | ✅ ลงทะเบียนแล้ว | ไม่บล็อก |
| `inquireTinTaxInfo2` known-good sample | ✅ ใช้เป็น test vector | Task I.1 |
| **Q1 HASH_KEY algorithm/secret** | 🔴 ลอถ้า TaxRIS | Task H.1 (seam = `lib/taxris/hash-key.ts`) |
| **Q5 ACT_CD value** | 🔴 ลอถ้า | Task H.2 (`taxris-codes.ts`, default `"1"`) |
| **Q6/Q7 MIN_SAL_TP / PAY_TP code lists** | 🔴 ลอถ้า | Task H.2 |
| **Q8 doc-number format** | 🔴 ลอถ้า | Task H.3 (resolver seam) |
| **Q9 paid-status field** | 🔴 ลอถ้า | Task H.3 (`payment-status.ts` seam) |
| Production baseUrl | 🔴 ลอถ้า (ปัจจุบัน=test) | Task H.4 |

**กฎสำคัญ:** Phase A–G สร้างได้ทันที **โดยไม่ต้องรอ TaxRIS** (ใช้ stub/ค่า default). Phase H = เติมค่าจริงเมื่อได้คำตอบ. Phase I = ทดสอบ end-to-end บน test env.

---

## HASH_KEY Abstraction (การตัดสินใจหลัก)

เราพิสูจน์แล้วว่า HASH_KEY = ค่า crypto 48-byte ต่อ request ที่สร้างเองไม่ได้จนกว่า TaxRIS จะให้ algorithm+secret. เพื่อไม่ให้บล็อกงานทั้งหมด เราซ่อนมันหลัง interface:

```ts
export interface HashKeyProvider {
  /** สร้าง HASH_KEY สำหรับ payload หนึ่งๆ. โยน HashKeyUnavailable ถ้ายังไม่รู้วิธี. */
  forPayload(payload: Record<string, unknown>): Promise<string>;
}
```

- ตอนนี้ใช้ `StubHashKeyProvider` (โยน `HashKeyUnavailable`) → submit endpoint จะ build payload + เก็บเป็น `draft` แต่ยังไม่ยิง gateway.
- เมื่อได้ Q1 → เขียน `RealHashKeyProvider` (Task H.1) ใส่ algorithm จริง → factory สลับให้อัตโนมัติ. **ไม่ต้องแก้ payload-builder / client / route.**

---

## File Structure

| ไฟล์ | สร้าง/แก้ | หน้าที่ |
|---|---|---|
| `src/lib/taxris/taxris-codes.ts` | สร้าง | constants: ACT_CD, MIN_SAL_TP, PAY_TP, defaults + PENDING markers |
| `src/lib/taxris/hash-key.ts` | สร้าง | `HashKeyProvider` interface + stub + factory |
| `src/lib/taxris/payload-builder.ts` | สร้าง | `buildCreateBarcodePayload()` → 33-field ReqTaxBill + `{ready, missingFields}` |
| `src/lib/taxris/payment-status.ts` | สร้าง | `extractPaymentStatus()` — แยก seam Q9 |
| `src/lib/taxris/taxris-client.ts` | สร้าง | `createNaturalResourceBarCode()` + `inquireMiningBarcdInfo()` (fetch) |
| `src/lib/taxris-poller-scheduler.ts` | สร้าง | node-cron รายชั่วโมง → poll + update `taxris_status` |
| `src/routes/taxris-mining.ts` | สร้าง | `POST /submit/:calcId`, `GET /preview/:calcId`, `POST /poll-now` |
| `src/routes/calculations.ts` | แก้ (`ensureCalculationSchema`) | +4 คอลัมน์: `sale_type`, `train_station`, `transport_type`, `currency` |
| `src/routes/master-data-ref.ts` | แก้ | +ตาราง `sale_types` (+ seed + CRUD ผ่าน `mountSimpleRef`) |
| `src/index.ts` | แก้ | register route + start poller scheduler |
| `.env` / `.env.example` | แก้ | `TAXRIS_BASE_URL`, `TAXRIS_ENABLED`, `TAXRIS_HASH_*` (เมื่อรู้) |

---

## Env vars (เพิ่มใน `.env` + `.env.example`)

```ini
# TaxRIS mining gateway (real, HASH_KEY auth)
TAXRIS_BASE_URL=http://202.123.182.165:8080/mediate/TaxRIS   # test env (confirmed)
TAXRIS_ENABLED=false          # true เมื่อได้ HASH_KEY แล้ว (เปิดการยิงจริง)
TAXRIS_HASH_SECRET=           # ลอถ้า TaxRIS (Q1)
TAXRIS_ACT_CD=1               # default; ยืนยันกับ TaxRIS (Q5)
```

---

# Phase A — Schema & Master Data (build ได้ทันที)

### Task A1: เพิ่ม 4 คอลัมน์ลง `calculations`

**Files:**
- Modify: `src/routes/calculations.ts` (ภายใน `ensureCalculationSchema`, หลังบล็อก cert columns ~บรรทัด 158)

- [ ] **Step 1: เพิ่ม ALTER TABLE**

ใน `ensureCalculationSchema()` หลัง `ADD COLUMN ... cert_doc_date` เพิ่ม:

```ts
await pool.query(`
  ALTER TABLE calculations
  ADD COLUMN IF NOT EXISTS sale_type      varchar(8),
  ADD COLUMN IF NOT EXISTS train_station  varchar(16),
  ADD COLUMN IF NOT EXISTS transport_type varchar(8),
  ADD COLUMN IF NOT EXISTS currency       varchar(8) DEFAULT 'USD'
`);
```

- [ ] **Step 2: ตรวจ typecheck**

Run: `pnpm typecheck`
Expected: ไม่มี error ใหม่

- [ ] **Step 3: push schema + ยืนยันคอลัมน์**

Run: `pnpm db:push` แล้ว
Run: `psql "$DATABASE_URL" -c "\d calculations" | grep -E "sale_type|train_station|transport_type|currency"`
Expected: เห็น 4 คอลัมน์

- [ ] **Step 4: Commit**

```bash
git add src/routes/calculations.ts
git commit -m "feat(taxris): add sale_type/train_station/transport_type/currency columns to calculations"
```

### Task A2: เพิ่มตาราง master `sale_types`

**Files:**
- Modify: `src/routes/master-data-ref.ts` (ใน `ensureSchema()` + เรียก `mountSimpleRef`)
- Create: `src/data/sale-types-seed.json`

- [ ] **Step 1: seed file** — `src/data/sale-types-seed.json` (โครงเดียวกับ transport-types-seed; ค่า `"02"` ยืนยันกับ TaxRIS Q6)

```json
[
  ["01", "ຂາຍພາຍໃນ", "Domestic sale", 1, true],
  ["02", "ສົ່ງອອກ", "Export", 2, true]
]
```

- [ ] **Step 2:** ใน `ensureSchema()` เพิ่ม `"sale_types"` เข้า array `for (const table of ["countries","units","mineral_types","transport_types","sale_types"])` และเพิ่ม slug map `sale_types: "sale-types-seed.json"`

- [ ] **Step 3:** หลัง `mountSimpleRef("transport-types", ...)` เพิ่ม:

```ts
mountSimpleRef("sale-types", "sale_types", "sale type");
```

- [ ] **Step 4: ยืนยัน endpoint**

Run: `pnpm dev` แล้ว `curl -s localhost:5001/api/master-data/sale-types -H "Cookie: mts_jwt=<token>"`
Expected: `{"data":[{"code":"01",...},{"code":"02",...}]}`

- [ ] **Step 5: Commit**

```bash
git add src/routes/master-data-ref.ts src/data/sale-types-seed.json
git commit -m "feat(taxris): add sale_types master data table + CRUD"
```

---

# Phase B — Code Constants + HASH_KEY Seam (build ได้ทันที)

### Task B1: `taxris-codes.ts`

**Files:**
- Create: `src/lib/taxris/taxris-codes.ts`
- Test: `src/lib/taxris/__tests__/taxris-codes.test.ts`

- [ ] **Step 1: เขียนเทสต์ที่ fail**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACT_CD, isPendingTaxris, SALE_TYPE_PENDING } from "../taxris-codes.ts";

test("ACT_CD default is '1' until TaxRIS confirms", () => {
  assert.equal(ACT_CD, "1");
});
test("pending sentinel is detectable", () => {
  assert.equal(isPendingTaxris(SALE_TYPE_PENDING), true);
  assert.equal(isPendingTaxris("02"), false);
});
```

- [ ] **Step 2: รันให้ fail**

Run: `node --import tsx --test src/lib/taxris/__tests__/taxris-codes.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: เขียน implementation**

```ts
// src/lib/taxris/taxris-codes.ts
// ค่าที่ยัง "ລໍຖ້າ TaxRIS" ใช้ sentinel นี้ — payload-builder จะถือว่าเป็น missing field
export const PENDING = "__PENDING_TAXRIS__";
export const SALE_TYPE_PENDING = PENDING;

export function isPendingTaxris(v: string | null | undefined): boolean {
  return v == null || v === "" || v === PENDING;
}

// Q5: default ตามที่คาด (1=ส้าง). ยืนยันกับ TaxRIS แล้วแก้ที่นี่ที่เดียว.
export const ACT_CD = process.env["TAXRIS_ACT_CD"] || "1";

// Q6/Q7: code list ที่ MTS เลือกจะถูก validate ตอน build payload.
// เมื่อ TaxRIS ส่ง list มา → เติม map นี้เพื่อ "อธิบาย/แสดงผล" (การส่งใช้ code ตรงๆ).
export const MIN_SAL_TP_LABELS: Record<string, string> = {
  "01": "ຂາຍພາຍໃນ",
  "02": "ສົ່ງອອກ",
};
export const PAY_TP_LABELS: Record<string, string> = {
  // BLOCKED Q7 — เติมเมื่อ TaxRIS ตอบ
};
```

- [ ] **Step 4: รันให้ pass**

Run: `node --import tsx --test src/lib/taxris/__tests__/taxris-codes.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/taxris/taxris-codes.ts src/lib/taxris/__tests__/taxris-codes.test.ts
git commit -m "feat(taxris): code constants + pending-value sentinel"
```

### Task B2: `hash-key.ts` (interface + stub + factory)

**Files:**
- Create: `src/lib/taxris/hash-key.ts`
- Test: `src/lib/taxris/__tests__/hash-key.test.ts`

- [ ] **Step 1: เทสต์**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { getHashKeyProvider, HashKeyUnavailable } from "../hash-key.ts";

test("stub provider throws HashKeyUnavailable until algorithm is known", async () => {
  const p = getHashKeyProvider();
  await assert.rejects(() => p.forPayload({ TIN: "x" }), HashKeyUnavailable);
});
```

- [ ] **Step 2: รันให้ fail**

Run: `node --import tsx --test src/lib/taxris/__tests__/hash-key.test.ts`
Expected: FAIL

- [ ] **Step 3: implementation**

```ts
// src/lib/taxris/hash-key.ts
export class HashKeyUnavailable extends Error {
  constructor() {
    super("TaxRIS HASH_KEY algorithm not yet provided (Q1 pending)");
    this.name = "HashKeyUnavailable";
  }
}

export interface HashKeyProvider {
  forPayload(payload: Record<string, unknown>): Promise<string>;
}

class StubHashKeyProvider implements HashKeyProvider {
  async forPayload(): Promise<string> {
    throw new HashKeyUnavailable();
  }
}

// Task H.1 จะเพิ่ม RealHashKeyProvider แล้วสลับที่นี่เมื่อ TAXRIS_HASH_SECRET ถูกตั้ง
export function getHashKeyProvider(): HashKeyProvider {
  return new StubHashKeyProvider();
}
```

- [ ] **Step 4: รันให้ pass** → Run เดิม, Expected: PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib/taxris/hash-key.ts src/lib/taxris/__tests__/hash-key.test.ts
git commit -m "feat(taxris): HashKeyProvider interface + stub + factory"
```

---

# Phase C — Payload Builder (build ได้ทันที, TDD)

### Task C1: `payload-builder.ts`

แปลง calc row + items + ผลคำนวณ → ReqTaxBill 33 ช่อง. รับ input ที่ resolve code แล้ว (4 คอลัมน์ใหม่เก็บ code ตรงจาก dropdown master).

**Files:**
- Create: `src/lib/taxris/payload-builder.ts`
- Test: `src/lib/taxris/__tests__/payload-builder.test.ts`

- [ ] **Step 1: เทสต์**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCreateBarcodePayload } from "../payload-builder.ts";

const baseInput = {
  tin: "185589021900",
  expDocNo: "10", expDocDd: "20260303",
  minSalNo: "11", minYear: "2026", minSalTp: "02",
  minExpNatTp: "CN", minExpBorder: "R2C50", minTrsportTp: "02", minTrainSt: "01",
  caculDocNo: "13", caculDocDd: "20260303", curTp: "USD",
  minerals: [{
    minTp: "02", minWeigAmt: "50", minUnit: "01", minQltRate: "80",
    minHmdRate: "2", minUnitPrice: "5000000", minSaleAmt: "250000000",
    minCaculRate: "12", minPayAmt: "30000000",
  }],
};

test("ready payload has HASH_KEY placeholder + 33-field shape", () => {
  const r = buildCreateBarcodePayload(baseInput);
  assert.equal(r.ready, true);
  assert.equal(r.missingFields.length, 0);
  assert.equal(r.payload.ACT_CD, "1");
  assert.equal(r.payload.TIN, "185589021900");
  assert.equal(r.payload.MineralList[0].MIN_PAY_AMT, "30000000");
});

test("missing required field is reported, not silently sent", () => {
  const r = buildCreateBarcodePayload({ ...baseInput, minTrainSt: "" });
  assert.equal(r.ready, false);
  assert.ok(r.missingFields.includes("MIN_TRAIN_ST"));
});
```

- [ ] **Step 2: รันให้ fail**

Run: `node --import tsx --test src/lib/taxris/__tests__/payload-builder.test.ts`
Expected: FAIL

- [ ] **Step 3: implementation**

```ts
// src/lib/taxris/payload-builder.ts
import { ACT_CD, isPendingTaxris } from "./taxris-codes.ts";

export interface MineralLine {
  minTp: string; minWeigAmt: string; minUnit: string;
  minWeigOunces?: string; minQltRate: string; minHmdRate: string;
  minUnitPrice: string; minSaleAmt: string; minCaculRate: string; minPayAmt: string;
}
export interface BarcodeInput {
  tin: string;
  expDocNo: string; expDocDd: string;
  minSalNo: string; minYear: string; minSalTp: string;
  minByTin?: string; minByCoNm?: string; minByAgmtNo?: string; minByAgmtDd?: string;
  minExpNatTp: string; minExpBorder: string; minTrsportTp?: string; minTrainSt: string;
  payTp?: string; caculDocNo: string; caculDocDd: string; curTp: string; rmk?: string;
  minerals: MineralLine[];
}
export interface BuildResult {
  ready: boolean;
  missingFields: string[];
  payload: Record<string, unknown>;
}

// ลำดับ + ความจำเป็น ตรงตาม Schema Sheet (.xls). HASH_KEY เติมทีหลังโดย client.
const REQUIRED_HEADER: Array<[keyof BarcodeInput, string]> = [
  ["tin", "TIN"], ["expDocNo", "EXP_DOC_NO"], ["expDocDd", "EXP_DOC_DD"],
  ["minSalNo", "MIN_SAL_NO"], ["minYear", "MIN_YEAR"], ["minSalTp", "MIN_SAL_TP"],
  ["minExpNatTp", "MIN_EXP_NAT_TP"], ["minExpBorder", "MIN_EXP_BORDER"],
  ["minTrainSt", "MIN_TRAIN_ST"], ["caculDocNo", "CACUL_DOC_NO"],
  ["caculDocDd", "CACUL_DOC_DD"], ["curTp", "CUR_TP"],
];
const REQUIRED_LINE: Array<[keyof MineralLine, string]> = [
  ["minTp", "MIN_TP"], ["minWeigAmt", "MIN_WEIG_AMT"], ["minUnit", "MIN_UNIT"],
  ["minQltRate", "MIN_QLT_RATE"], ["minHmdRate", "MIN_HMD_RATE"],
  ["minUnitPrice", "MIN_UNIT_PRICE"], ["minSaleAmt", "MIN_SALE_AMT"],
  ["minCaculRate", "MIN_CACUL_RATE"], ["minPayAmt", "MIN_PAY_AMT"],
];

export function buildCreateBarcodePayload(input: BarcodeInput): BuildResult {
  const missing: string[] = [];
  for (const [k, label] of REQUIRED_HEADER) {
    if (isPendingTaxris(input[k] as string)) missing.push(label);
  }
  if (!input.minerals?.length) missing.push("MineralList");
  input.minerals?.forEach((m, i) => {
    for (const [k, label] of REQUIRED_LINE) {
      if (isPendingTaxris(m[k] as string)) missing.push(`MineralList[${i}].${label}`);
    }
  });

  const payload: Record<string, unknown> = {
    // HASH_KEY ใส่ทีหลังใน client (หลัง build เสร็จ)
    ACT_CD,
    TIN: input.tin,
    EXP_DOC_NO: input.expDocNo, EXP_DOC_DD: input.expDocDd,
    MIN_SAL_NO: input.minSalNo, MIN_YEAR: input.minYear, MIN_SAL_TP: input.minSalTp,
    MIN_BY_TIN: input.minByTin ?? "", MIN_BY_CO_NM: input.minByCoNm ?? "",
    MIN_BY_AGMT_NO: input.minByAgmtNo ?? "", MIN_BY_AGMT_DD: input.minByAgmtDd ?? "",
    MIN_EXP_NAT_TP: input.minExpNatTp, MIN_EXP_BORDER: input.minExpBorder,
    MIN_TRSPORT_TP: input.minTrsportTp ?? "", MIN_TRAIN_ST: input.minTrainSt,
    PAY_TP: input.payTp ?? "", CACUL_DOC_NO: input.caculDocNo,
    CACUL_DOC_DD: input.caculDocDd, CUR_TP: input.curTp, RMK: input.rmk ?? "",
    MineralList: input.minerals.map((m) => ({
      MIN_TP: m.minTp, MIN_WEIG_AMT: m.minWeigAmt, MIN_UNIT: m.minUnit,
      MIN_WEIG_OUNCES: m.minWeigOunces ?? "0", MIN_QLT_RATE: m.minQltRate,
      MIN_HMD_RATE: m.minHmdRate, MIN_UNIT_PRICE: m.minUnitPrice,
      MIN_SALE_AMT: m.minSaleAmt, MIN_CACUL_RATE: m.minCaculRate, MIN_PAY_AMT: m.minPayAmt,
    })),
  };
  return { ready: missing.length === 0, missingFields: missing, payload };
}
```

- [ ] **Step 4: รันให้ pass** → Expected: PASS
- [ ] **Step 5: Commit**

```bash
git add src/lib/taxris/payload-builder.ts src/lib/taxris/__tests__/payload-builder.test.ts
git commit -m "feat(taxris): createNaturalResourceBarCode payload builder + validation"
```

### Task C2: `resolveBarcodeInput()` — ดึงค่าจาก calc row → BarcodeInput

**Files:**
- Modify: `src/lib/taxris/payload-builder.ts` (เพิ่ม resolver)
- Test: `src/lib/taxris/__tests__/payload-builder.test.ts` (เพิ่มเคส)

- [ ] **Step 1: เทสต์** — calc row (snake_case จาก pg) + ผลคำนวณ → BarcodeInput

```ts
import { resolveBarcodeInput } from "../payload-builder.ts";
test("resolveBarcodeInput maps calc row + computed items", () => {
  const calc = {
    company_tin: "185589021900", calculation_year: 2026, sale_type: "02",
    destination_country: "CN", export_checkpoint: "R2C50", transport_type: "02",
    train_station: "01", currency: "USD", cert_doc_number: "13", cert_doc_date: "2026-03-03",
    letter_doc_number: "10", letter_doc_date: "2026-03-03", min_sal_no: "11",
    items: [{ taxCode: "02", unitCode: "01", quantity: "50", quality: "80",
              moisture: "2", unitPrice: "5000000", saleAmt: "250000000",
              caculRate: "12", payAmt: "30000000" }],
  };
  const input = resolveBarcodeInput(calc as any);
  assert.equal(input.minExpBorder, "R2C50");
  assert.equal(input.minerals[0].minPayAmt, "30000000");
});
```

- [ ] **Step 2: รันให้ fail**
- [ ] **Step 3: implementation** (เพิ่มใน payload-builder.ts)

```ts
// หมายเหตุ: calc.items แต่ละตัวควรเก็บ code + ผลคำนวณจาก MineralCalculationService
// (taxCode -> mineral_types.code, unitCode -> units.code). ถ้า items เก็บชื่อ ให้
// resolve ผ่าน master data ก่อน (ทำใน admin ตอนสร้าง calc — นอก scope plan นี้).
export function resolveBarcodeInput(calc: any): BarcodeInput {
  const items = Array.isArray(calc.items) ? calc.items : [];
  return {
    tin: String(calc.company_tin ?? ""),
    expDocNo: String(calc.letter_doc_number ?? ""),
    expDocDd: toYmd(calc.letter_doc_date),
    minSalNo: String(calc.min_sal_no ?? ""),
    minYear: String(calc.calculation_year ?? ""),
    minSalTp: String(calc.sale_type ?? ""),
    minExpNatTp: String(calc.destination_country ?? ""),
    minExpBorder: String(calc.export_checkpoint ?? ""),
    minTrsportTp: String(calc.transport_type ?? ""),
    minTrainSt: String(calc.train_station ?? ""),
    caculDocNo: String(calc.cert_doc_number ?? ""),
    caculDocDd: toYmd(calc.cert_doc_date),
    curTp: String(calc.currency ?? "USD"),
    minerals: items.map((it: any) => ({
      minTp: String(it.taxCode ?? ""), minWeigAmt: String(it.quantity ?? ""),
      minUnit: String(it.unitCode ?? ""), minQltRate: String(it.quality ?? ""),
      minHmdRate: String(it.moisture ?? ""), minUnitPrice: String(it.unitPrice ?? ""),
      minSaleAmt: String(it.saleAmt ?? ""), minCaculRate: String(it.caculRate ?? ""),
      minPayAmt: String(it.payAmt ?? ""),
    })),
  };
}
function toYmd(d: unknown): string {
  if (!d) return "";
  const s = String(d).slice(0, 10).replace(/-/g, "");
  return /^\d{8}$/.test(s) ? s : "";
}
```

> **SEAM Q8:** `min_sal_no` ยังไม่มีคอลัมน์ — ถ้า TaxRIS ตอบว่า "เราออกเลขเอง" ให้เพิ่มคอลัมน์ + generator; ถ้า "TaxRIS ออกให้" ให้ส่งค่าว่าง/ละเว้น. แก้ที่ resolver นี้จุดเดียว (Task H.3).

- [ ] **Step 4: รันให้ pass**
- [ ] **Step 5: Commit**

```bash
git commit -am "feat(taxris): resolveBarcodeInput from calculation row"
```

---

# Phase D — Payment-Status Extractor (build ได้ทันที, seam Q9)

### Task D1: `payment-status.ts`

**Files:**
- Create: `src/lib/taxris/payment-status.ts`
- Test: `src/lib/taxris/__tests__/payment-status.test.ts`

- [ ] **Step 1: เทสต์** (อิงโครงสร้าง response จริงที่ TaxRIS ส่งตัวอย่างมา)

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractPaymentStatus } from "../payment-status.ts";

const resp = { Result: { CD: "000" }, TaxBill: {
  BARCD: "N261090000022", CONF_DD: "20260303", PAY_AMT: "644490000000",
  CUR_PAY_AMT: "30000000", CUR_CD: "USD" } };

test("CONF_DD present => treated as paid (current heuristic)", () => {
  const s = extractPaymentStatus(resp);
  assert.equal(s.paid, true);
  assert.equal(s.paidAt, "20260303");
  assert.equal(s.amount, "644490000000");
});
test("no TaxBill => not paid", () => {
  assert.equal(extractPaymentStatus({ Result: { CD: "000" } }).paid, false);
});
```

- [ ] **Step 2: รันให้ fail**
- [ ] **Step 3: implementation**

```ts
// src/lib/taxris/payment-status.ts
export interface PaymentStatus {
  paid: boolean;
  paidAt: string | null;   // YYYYMMDD
  ref: string | null;      // BARCD / payment ref
  amount: string | null;   // PAY_AMT (LAK)
}

// SEAM Q9: heuristic ปัจจุบัน = มี TaxBill + CONF_DD => จ่ายแล้ว.
// เมื่อ TaxRIS ยืนยันว่าช่องไหน = paid ให้แก้เฉพาะฟังก์ชันนี้.
export function extractPaymentStatus(resp: any): PaymentStatus {
  const bill = resp?.TaxBill;
  if (!bill) return { paid: false, paidAt: null, ref: null, amount: null };
  const confDd = bill.CONF_DD ? String(bill.CONF_DD) : null;
  return {
    paid: Boolean(confDd),
    paidAt: confDd,
    ref: bill.BARCD ? String(bill.BARCD) : null,
    amount: bill.PAY_AMT != null ? String(bill.PAY_AMT) : null,
  };
}
```

- [ ] **Step 4: รันให้ pass**
- [ ] **Step 5: Commit**

```bash
git add src/lib/taxris/payment-status.ts src/lib/taxris/__tests__/payment-status.test.ts
git commit -m "feat(taxris): payment-status extractor (Q9 seam)"
```

---

# Phase E — TaxRIS Client (build ได้ทันที; ยิงจริงเมื่อ HASH_KEY พร้อม)

### Task E1: `taxris-client.ts`

**Files:**
- Create: `src/lib/taxris/taxris-client.ts`

- [ ] **Step 1: implementation** (ไม่มี unit test — เป็น I/O glue; ทดสอบใน Phase I ด้วย test vector)

```ts
// src/lib/taxris/taxris-client.ts
import { getHashKeyProvider, HashKeyUnavailable } from "./hash-key.ts";

function baseUrl(): string {
  const u = process.env["TAXRIS_BASE_URL"];
  if (!u) throw new Error("TAXRIS_BASE_URL not configured");
  return u.replace(/\/+$/, "");
}
function enabled(): boolean {
  return String(process.env["TAXRIS_ENABLED"]).toLowerCase() === "true";
}

async function post(path: string, body: Record<string, unknown>): Promise<any> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  return { httpStatus: res.status, body: json };
}

/** สร้าง BARCD. payload ต้องผ่าน buildCreateBarcodePayload (ready=true) มาแล้ว. */
export async function createNaturalResourceBarCode(
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; barcd: string | null; cd: string | null; raw: any }> {
  if (!enabled()) throw new HashKeyUnavailable(); // ยังไม่เปิดยิงจริง
  const HASH_KEY = await getHashKeyProvider().forPayload(payload);
  const { httpStatus, body } = await post(
    "/createNaturalResourceBarCode/ReqTaxBill", { HASH_KEY, ...payload });
  const cd = body?.Result?.CD ?? null;
  const barcd = body?.TaxBill?.BARCD ?? body?.BARCD ?? null;
  return { ok: httpStatus === 200 && cd === "000", barcd, cd, raw: body };
}

/** ดึงสถานะใบแร่. */
export async function inquireMiningBarcdInfo(
  barcd: string,
): Promise<{ ok: boolean; raw: any }> {
  const HASH_KEY = await getHashKeyProvider().forPayload({ BARCD: barcd });
  const { httpStatus, body } = await post(
    "/inquireMiningBarcdInfo/ReqTaxBill", { HASH_KEY, BARCD: barcd });
  return { ok: httpStatus === 200 && body?.Result?.CD === "000", raw: body };
}
```

- [ ] **Step 2: typecheck** → `pnpm typecheck` → Expected: clean
- [ ] **Step 3: Commit**

```bash
git add src/lib/taxris/taxris-client.ts
git commit -m "feat(taxris): gateway client (create + inquire)"
```

---

# Phase F — Submit Route + Wire Into Approval (build ได้ทันที)

### Task F1: `routes/taxris-mining.ts`

**Files:**
- Create: `src/routes/taxris-mining.ts`
- Modify: `src/index.ts` (register)

- [ ] **Step 1: implementation**

```ts
// src/routes/taxris-mining.ts
import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { resolveBarcodeInput, buildCreateBarcodePayload } from "../lib/taxris/payload-builder";
import { createNaturalResourceBarCode } from "../lib/taxris/taxris-client";
import { HashKeyUnavailable } from "../lib/taxris/hash-key";

const router = Router();

async function loadCalc(id: string) {
  const { rows } = await pool.query(`SELECT * FROM calculations WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

// GET preview — โชว์ payload + ช่องที่ขาด (ใช้ debug/admin ก่อนส่ง)
router.get("/preview/:calcId", requireAuth, async (req, res) => {
  const calc = await loadCalc(req.params.calcId);
  if (!calc) return res.status(404).json({ error: "calculation not found" });
  const built = buildCreateBarcodePayload(resolveBarcodeInput(calc));
  res.json(built);
});

// POST submit — build + (ถ้า enabled) ยิง create → เก็บ BARCD + set pending_payment
router.post("/submit/:calcId", requireAuth, async (req, res) => {
  const calc = await loadCalc(req.params.calcId);
  if (!calc) return res.status(404).json({ error: "calculation not found" });
  const built = buildCreateBarcodePayload(resolveBarcodeInput(calc));
  if (!built.ready) {
    return res.status(400).json({ error: "missing fields", missingFields: built.missingFields });
  }
  try {
    const r = await createNaturalResourceBarCode(built.payload);
    if (!r.ok || !r.barcd) {
      return res.status(502).json({ error: "TaxRIS rejected", cd: r.cd, raw: r.raw });
    }
    await pool.query(
      `UPDATE calculations
         SET taxris_tracking_number = $1, taxris_status = 'pending', status = 'pending_payment'
       WHERE id = $2`,
      [r.barcd, calc.id]);
    res.json({ ok: true, barcd: r.barcd });
  } catch (e) {
    if (e instanceof HashKeyUnavailable) {
      return res.status(503).json({
        error: "TAXRIS_NOT_READY",
        message: "HASH_KEY ยังไม่พร้อม (รอ TaxRIS) — payload พร้อมส่งแล้ว",
        payload: built.payload,
      });
    }
    throw e;
  }
});

export default router;
```

- [ ] **Step 2: register** ใน `src/index.ts`:

```ts
import taxrisMiningRouter from "./routes/taxris-mining";
app.use("/api/taxris-mining", taxrisMiningRouter);
```

- [ ] **Step 3: ทดสอบ preview** (ไม่ต้องมี HASH_KEY)

Run: `curl -s -X GET localhost:5001/api/taxris-mining/preview/<calcId> -H "Cookie: mts_jwt=<token>"`
Expected: JSON `{ready, missingFields, payload}`

- [ ] **Step 4: ทดสอบ submit เมื่อ TAXRIS_ENABLED=false**

Run: `curl -s -X POST localhost:5001/api/taxris-mining/submit/<calcId> -H "Cookie: mts_jwt=<token>"`
Expected: `503 {"error":"TAXRIS_NOT_READY",...}` (ถ้า ready) — พิสูจน์ว่า flow ทำงานครบยกเว้น HASH_KEY

- [ ] **Step 5: Commit**

```bash
git add src/routes/taxris-mining.ts src/index.ts
git commit -m "feat(taxris): submit/preview endpoints wired to approval"
```

---

# Phase G — Hourly Poller Scheduler (build ได้ทันที)

### Task G1: `lib/taxris-poller-scheduler.ts`

**Files:**
- Create: `src/lib/taxris-poller-scheduler.ts`
- Modify: `src/index.ts` (start)

- [ ] **Step 1: implementation** (pattern จาก `auth-cleanup-scheduler.ts`)

```ts
// src/lib/taxris-poller-scheduler.ts
import cron from "node-cron";
import { pool } from "../db";
import { inquireMiningBarcdInfo } from "./taxris/taxris-client";
import { extractPaymentStatus } from "./taxris/payment-status";

let task: ReturnType<typeof cron.schedule> | null = null;

export async function pollPendingBarcodes(): Promise<number> {
  const { rows } = await pool.query(
    `SELECT id, taxris_tracking_number AS barcd FROM calculations
      WHERE taxris_status = 'pending' AND coalesce(taxris_tracking_number,'') <> ''`);
  let updated = 0;
  for (const row of rows) {
    try {
      const r = await inquireMiningBarcdInfo(row.barcd);
      if (!r.ok) continue;
      const s = extractPaymentStatus(r.raw);
      if (s.paid) {
        await pool.query(
          `UPDATE calculations
             SET taxris_status = 'paid', taxris_paid_at = now(), taxris_payment_ref = $1
           WHERE id = $2`, [s.ref ?? row.barcd, row.id]);
        updated++;
      }
    } catch (e) {
      console.warn(`[taxris-poller] ${row.barcd}:`, (e as Error).message);
    }
  }
  return updated;
}

export function startTaxrisPoller(): void {
  if (String(process.env["TAXRIS_ENABLED"]).toLowerCase() !== "true") {
    console.log("[taxris-poller] disabled (TAXRIS_ENABLED!=true)");
    return;
  }
  task = cron.schedule("0 * * * *", async () => {   // ทุกชั่วโมง นาทีที่ 0
    const n = await pollPendingBarcodes();
    if (n) console.log(`[taxris-poller] marked ${n} calculations paid`);
  });
}
```

- [ ] **Step 2: register** ใน `src/index.ts` (ใกล้ schedulers อื่น ~บรรทัด 106):

```ts
import { startTaxrisPoller } from "./lib/taxris-poller-scheduler.js";
startTaxrisPoller();
```

- [ ] **Step 3: typecheck** → `pnpm typecheck` → clean
- [ ] **Step 4: Commit**

```bash
git add src/lib/taxris-poller-scheduler.ts src/index.ts
git commit -m "feat(taxris): hourly payment-status poller (gated by TAXRIS_ENABLED)"
```

---

# Phase H — เติมค่าจริงจาก TaxRIS (ทำเมื่อได้คำตอบ)

> **ทั้ง Phase นี้ BLOCKED จนกว่า TaxRIS ตอบ — ทุก seam ถูกออกแบบให้แก้จุดเดียว**

### Task H1: RealHashKeyProvider (ต้องการ **Q1**)
**Files:** `src/lib/taxris/hash-key.ts`, `src/lib/taxris/__tests__/hash-key.test.ts`
- เพิ่ม `RealHashKeyProvider` ตาม algorithm ที่ TaxRIS ให้ (เดา: HMAC-SHA384(secret, canonical(payload)) → base64). 
- แก้ `getHashKeyProvider()` ให้คืน Real เมื่อ `process.env["TAXRIS_HASH_SECRET"]` ถูกตั้ง.
- **เทสต์ด้วย test vector จริง** (Task I1) — HASH_KEY ของ `inquireTinTaxInfo2 + TIN 220375239000` = `CX6N1203xi/...` ต้อง match.

### Task H2: เติม code lists (ต้องการ **Q5/Q6/Q7**)
**Files:** `src/lib/taxris/taxris-codes.ts`, `src/data/sale-types-seed.json`
- ยืนยัน `ACT_CD`, เติม `MIN_SAL_TP_LABELS` / `PAY_TP_LABELS` + อัปเดต seed `sale_types` ให้ตรง list จริง.

### Task H3: doc-number + paid-field (ต้องการ **Q8/Q9**)
**Files:** `src/lib/taxris/payload-builder.ts` (resolver), `src/lib/taxris/payment-status.ts`
- Q8: ถ้า MTS ออกเลขเอง → เพิ่มคอลัมน์ `min_sal_no` + generator ใน resolver; ถ้า TaxRIS ออก → ละเว้น.
- Q9: แก้ `extractPaymentStatus` ให้ใช้ช่องที่ TaxRIS ระบุ (แทน heuristic CONF_DD) + อัปเดตเทสต์.

### Task H4: production go-live (ต้องการ **prod URL**)
**Files:** `.env`, `.env.example`
- ใส่ `TAXRIS_BASE_URL` = prod, ตั้ง `TAXRIS_ENABLED=true`, `TAXRIS_HASH_SECRET=<จริง>`.

---

# Phase I — End-to-End Validation (test env)

### Task I1: ตรวจ HASH_KEY กับ test vector
**Files:** `src/lib/taxris/__tests__/hash-key.vector.test.ts`
- [ ] เขียนเทสต์: `RealHashKeyProvider.forPayload({TIN:"220375239000"})` (ตาม input ที่ TaxRIS บอก) ต้องได้ `"CX6N1203xi/ZKcG1eORY9d1k9binXsqdgEnmRx/hjt5TfCSYexAmjBzd8Y/mfhZ/"`. ถ้า match = algorithm ถูก.

### Task I2: smoke test ยิง create จริงบน test env
- [ ] ตั้ง `TAXRIS_ENABLED=true` + secret. เลือก calc ทดสอบ 1 ใบ → `POST /api/taxris-mining/submit/:id` → ควรได้ BARCD จริง.
- [ ] รอ/บังคับ `pollPendingBarcodes()` → ตรวจ `taxris_status` อัปเดต.
- [ ] verify: `SELECT taxris_tracking_number, taxris_status FROM calculations WHERE id='<id>'`

---

## Verification Checklist (ก่อน merge แต่ละ Phase)

- [ ] `pnpm typecheck` — ไม่มี error ใหม่
- [ ] `node --import tsx --test src/lib/taxris/__tests__/*.test.ts` — ผ่านหมด
- [ ] `GET /api/taxris-mining/preview/:calcId` คืน payload 33 ช่อง + missingFields ถูกต้อง
- [ ] เมื่อ `TAXRIS_ENABLED=false`: submit คืน 503 TAXRIS_NOT_READY (ไม่ crash, payload พร้อม)
- [ ] Poller ไม่ทำงานเมื่อ disabled; log ชัดเจน

## Open-Questions Register (แผน ↔ คำถาม TaxRIS)

| Task | บล็อกโดย | ปลดเมื่อได้ |
|---|---|---|
| H1, I1 | **Q1 HASH_KEY** | algorithm + secret + input composition |
| H2 | Q5 ACT_CD, Q6 MIN_SAL_TP, Q7 PAY_TP | code lists + ความหมาย |
| H3 | Q8 doc-number, Q9 paid-field | format + ช่องที่ = จ่ายแล้ว |
| H4 | production URL | go-live |

## Out of Scope (งานแยก)
- Admin UI: dropdown 4 ช่องใหม่ (sale_type/train_station/transport_type/currency) บนหน้าคิดไล่ — `mts-admin-v3`
- บันทึก `gov_revenue_resources` ตอน paid (ปิด loop รายรับ) — เฟสถัดไป
- Buyer block (MIN_BY_*) — optional, ยังไม่เก็บ
