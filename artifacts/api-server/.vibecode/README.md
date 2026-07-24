# Vibecode Journal — mts-api-v3

โฟลเดอร์นี้เก็บ **daily journal** ของ mts-api-v3 — บันทึกว่าวันนี้ทำอะไร, ตัดสินใจอะไร, พรุ่งนี้ต้องทำอะไรต่อ

## รูปแบบ

- **1 ไฟล์ ต่อ 1 วัน**: `YYYY-MM-DD.md` (เช่น `2026-05-17.md`)
- ถ้าวันเดียวมีหลาย session → append "### Session — HH:MM" blocks ลงในไฟล์เดียวกัน
- เรื่องที่กระทบ project อื่น (API contract change, DB schema change กระทบ frontend) → mirror ลง root `.vibecode/YYYY-MM-DD.md` ด้วย
- ถ้า context chat ใกล้เต็ม → append "### Chat Handoff — HH:MM" block (ดู root `claude-rules/context-handoff-protocol.md`)

## Template

```markdown
# Vibecode Journal — mts-api-v3 — YYYY-MM-DD

## Sessions Today

### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence: วันนี้ตั้งใจจะทำอะไร>

**Worked on:**
- <feature/file/area>

**Decisions made:**
- <decision> — *Why:* <reason>

**Files touched:**
- src/routes/transport.ts
- src/db/schema/transport.ts
- src/services/transport.service.ts

**DB schema changes:**
- เพิ่ม column `vehicle_type` ใน `transport_orders` table — `pnpm db:push` แล้ว
- (ถ้ายังไม่ push → ระบุ "pending push")

**API contract changes:**
- เพิ่ม endpoint `GET /api/transport/orders/:id/timeline`
- เพิ่ม field `vehicle_type` ใน response ของ `GET /api/transport/orders` — affects: mts-admin-v3, mts-app-v3

**Commits:**
- `abc1234` feat(transport): add vehicle_type field

**Blockers / open questions:**
- <blocker>

**Next session should:**
- [ ] <concrete next step>

---

## End-of-Day Summary
**Net progress:** <ship แล้ว / ค้าง>

**Carry-over to tomorrow:**
- [ ] <item>

**Cross-project notes:** (mirror to root)
- <change>
```

## Chat Handoff Template (ใช้เมื่อ context จะเต็ม)

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user:**
- <goal>

**สิ่งที่ทำเสร็จ:**
- เพิ่ม endpoint X
- Update schema Y
- pnpm db:push run แล้ว (หรือยัง?)

**สิ่งที่ค้าง:**
- <task — specific actionable>

**In-flight files (เริ่มแก้แต่ยังไม่เสร็จ):**
- `src/services/foo.service.ts` line 42 — เพิ่ม function `bar()` ยังไม่จบ
- `src/routes/foo.ts` — register route ใหม่แต่ยังไม่ทดสอบ

**DB state:**
- Schema เปลี่ยน X ใน `src/db/schema/foo.ts`
- pnpm db:push: ทำแล้ว / ยัง

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- ใช้ Drizzle relations API — *Why:* type-safe, no manual joins
- Endpoint shape = flat JSON, ไม่มี data wrapper — *Why:* match existing v3 endpoints

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้)
2. อ่าน `CLAUDE.md` + `claude-rules/express-architecture.md`
3. Continue at `src/services/foo.service.ts` line 42 — finish `bar()` function
```
