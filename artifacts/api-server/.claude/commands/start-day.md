---
description: Start a new work day in mts-api-v3 — review yesterday's journal, git status, propose today's plan
---

ขั้นตอน start day ของ mts-api-v3:

1. อ่าน `.vibecode/` — หาไฟล์ล่าสุด แล้วสรุปสั้นๆ:
   - เมื่อวานทำอะไรไป
   - **Carry-over to tomorrow** + **DB schema changes** ที่ pending push
   - **Chat Handoff** block — ถ้ามี ดู in-flight files / open questions
   - ค้าง endpoint / schema ไหนยังไม่เสร็จ

2. รัน:
   - `git status` + `git log --oneline -10` — ดู uncommitted + recent commits
   - `cat .env | grep DATABASE_URL` — ตรวจ DB connection (อย่า leak ค่า, แค่ confirm มี)
   - ถ้ามี schema diff: `pnpm db:push` (dev) ไหม — ถาม user

3. ดู root `.vibecode/` วันล่าสุด — ตรวจสอบว่ามี cross-project API contract change ที่กระทบ mts-api-v3 ไหม

4. เสนอ **today's plan** ให้ user เลือก:
   - "ทำต่อ X" (จาก carry-over)
   - "เพิ่ม feature ใหม่" (ใช้ `/new-feature <name>`)
   - "เพิ่ม endpoint" (ใช้ `/new-endpoint <name>`)
   - "แก้ DB schema" (`pnpm db:push` flow)
   - "Debug existing issue"

5. รอ user ยืนยันก่อนเริ่ม code

อย่าเริ่ม code ทันที — phase นี้คือ alignment เท่านั้น
