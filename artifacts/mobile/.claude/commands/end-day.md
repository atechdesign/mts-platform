---
description: Wrap up work day on mts-app — append session block to today's journal
---

1. `git log --since="6 hours ago" --oneline`
2. `git diff --stat`
3. รวบรวม:
   - Goal
   - Worked on (screen path, e.g., `app/(officer)/requests.tsx`)
   - Decisions + Why
   - Files touched
   - Blockers
   - **Next session should:** (concrete + actionable)

4. ถ้ามี API contract dependency (e.g., screen เรียก endpoint ใหม่) → mirror ลง root journal

5. Append/create `.vibecode/<today>.md`

6. Show summary ให้ user confirm
