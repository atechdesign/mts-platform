---
description: Start work day on mts-portal — load yesterday's journal, git state, propose today's plan
---

1. หาไฟล์ล่าสุดใน `.vibecode/` แล้วอ่าน — สรุป Worked on / Carry-over / Blockers

2. รัน `git status` + `git log --oneline -5`

3. **อ่าน `claude-rules/existing-features-audit.md`** — เพื่อรู้ว่า feature ไหนมีอยู่แล้ว ไม่ reinvent

4. รัน `ls src/features/` (Next.js side) + `ls admin-app/src/pages/ 2>/dev/null | head -20` (admin SPA side) — ดูสถานะ feature

5. เสนอ today's plan, รอ user confirm
