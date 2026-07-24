---
description: Prepare context handoff for switching to a new chat session in mts-api-v3
---

Context handoff for mts-api-v3:

## ขั้นตอน

1. **สรุปงานทั้งหมดใน chat นี้** (ไม่ใช่แค่ session ล่าสุด):
   - Goals จาก user
   - Routes/services/schemas ที่แก้/เพิ่ม
   - DB schema changes (push หรือยัง?)
   - API contract changes (mirror to root ไปแล้วยัง?)
   - In-flight files (เริ่มแก้แต่ยังไม่เสร็จ)

2. **Append "### Chat Handoff" block** ใน `.vibecode/<today>.md`:

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user (ทั้งหมดจาก chat นี้):**
- <goal>

**สิ่งที่ทำเสร็จ:**
- เพิ่ม route `POST /api/transport/orders/:id/approve` ใน `src/routes/transport.ts`
- Add service method `transportService.approveOrder()` ใน `src/services/transport.service.ts`
- DB column `approved_at` added — pnpm db:push ✅ done
- <other>

**สิ่งที่ค้าง:**
- <task — specific actionable>

**In-flight files (เริ่มแก้แต่ยังไม่เสร็จ):**
- `src/controllers/transport.controller.ts` line 87 — เพิ่ม `approve` method ยังไม่จบ (Zod validation ยังไม่ได้)
- `src/db/schema/transport.ts` — เพิ่ม column แต่ยังไม่ verify type ของ `approved_by` (uuid ref users?)

**DB State:**
- Schema changed: `transport_orders` table — column `approved_at`, `approved_by` (uuid)
- pnpm db:push: ✅ ran successfully
- ❗ ถ้า rollback needed → manual SQL หรือ revert schema + `db:push-force`

**API Contract Changes (กระทบ frontend):**
- ✅ Mirror to root `.vibecode/2026-05-17.md` already
- Affected: mts-admin-v3 (TransportOrderListPage), mts-app-v3 (officer/requests.tsx)

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- ใช้ soft-delete (`deletedAt`) แทน hard delete — *Why:* audit requirement
- Response shape = flat (not `{ data: ... }`) — *Why:* consistent กับ existing endpoints
- `approved_by` = uuid ref to users table, not officer enum — *Why:* trace specific user, not role

**Open questions ที่รอ user ตอบ:**
- (ถ้ามี)

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้) + `CLAUDE.md`
2. อ่าน `claude-rules/express-architecture.md` (recipe)
3. Continue at `src/controllers/transport.controller.ts` line 87 — finish `approve` controller method with Zod validation
4. Then add route registration in `src/routes/transport.ts`
5. Run `pnpm dev` + curl test
```

3. **บอก user** ให้เปิด chat ใหม่:
   ```
   เปิด chat ใหม่ที่ /Users/sindev/Documents/AIDC/mts-productions-v3/mts-api-v3
   SessionStart hook จะ cat .vibecode/<today>.md ให้
   อ่าน Chat Handoff block ล่าสุดแล้วทำงานต่อ
   ```

4. **อย่า** dump conversation transcript — เขียนเฉพาะ state

## Verification

- [ ] Handoff block อยู่ใน `.vibecode/<today>.md`
- [ ] In-flight files ระบุ path + line + what's left
- [ ] DB state ระบุ (push status, schema diff)
- [ ] API contract changes ระบุ (และ mirror to root ถ้ากระทบ frontend)
- [ ] Decisions already-made ระบุพร้อม why
- [ ] Next steps actionable + specific
- [ ] ถ้ามี breaking change → flag ใน handoff
