---
description: Start work day on mts-app — load yesterday's journal, git state, propose today's plan
---

1. หาไฟล์ล่าสุดใน `.vibecode/` แล้วอ่าน — สรุป Worked on / Carry-over / Blockers

2. รัน `git status` + `git log --oneline -5`

3. รัน `ls app/` — ดู screens + route groups
4. รัน `ls components/ | wc -l` — count components (ตอนนี้ ~37)

5. **เตือนตัวเองเรื่อง mts-app conventions:**
   - Import `LaoText as Text` — ห้าม `react-native` Text ตรง
   - Bilingual ทุกข้อความ ผ่าน `lo` flag
   - State: Context + TanStack Query (NO Redux)
   - 5-tab × 4-role matrix สำหรับ navigation

6. เสนอ today's plan, รอ user confirm
