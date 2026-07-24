---
description: Start a new work day in mts-admin-v3 — review yesterday's journal, git status, propose today's plan
---

ขั้นตอน start day ของ mts-admin-v3:

1. อ่าน `.vibecode/` ของ project — หาไฟล์ล่าสุด แล้วสรุปสั้นๆ:
   - เมื่อวานทำอะไรไป
   - **Carry-over to tomorrow** มีอะไรบ้าง
   - **Chat Handoff** block — ถ้ามี ดูว่า chat ก่อนหน้าค้าง in-flight files / open questions ไว้ไหม
   - มี decisions ที่ทำไปแล้วยังไม่ commit ไหม

2. รัน `git status` + `git log --oneline -10` — ดู uncommitted changes + recent commits

3. ดู root `.vibecode/` วันล่าสุด — ตรวจสอบว่ามี API contract change ที่กระทบ mts-admin-v3 ไหม

4. เสนอ **today's plan** ให้ user เลือก:
   - "ทำต่อ X" (จาก carry-over)
   - "เริ่ม Y page ใหม่" (ถ้าใช่ → `/new-feature <name>`)
   - หรือ propose alternatives based on what looks important

5. รอ user ยืนยันก่อนเริ่ม code

อย่าเริ่ม code ทันที — phase นี้คือ alignment เท่านั้น
