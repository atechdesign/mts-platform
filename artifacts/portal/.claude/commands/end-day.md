---
description: Wrap up work day on mts-portal — append session block to today's journal
---

1. `git log --since="6 hours ago" --oneline`
2. `git diff --stat`
3. รวบรวม:
   - Goal
   - Worked on (แยก Next.js side vs admin-app side ชัดเจน)
   - Decisions + Why
   - Files touched
   - Blockers
   - **Next session should:** (concrete + actionable)

4. **ถ้าเพิ่ม feature ใหม่** → update `claude-rules/existing-features-audit.md` ด้วย

5. Append/create `.vibecode/<today>.md`

6. Cross-project change → mirror ลง root journal

7. Show summary ให้ user confirm
