---
description: Wrap up the day in mts-admin-v3 — append today's journal entry, mirror cross-project changes
---

ขั้นตอน end day ของ mts-admin-v3:

1. รัน `git log --since="1 day ago" --oneline` — ดู commits วันนี้

2. รัน `git diff --stat HEAD~5..HEAD` (ถ้ามี commits) — ดูไฟล์ที่แก้

3. Append / สร้าง `.vibecode/<today>.md` — ใช้ template:

```markdown
### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence>

**Worked on:**
- <feature/file/area>

**Decisions made:**
- <decision> — *Why:* <reason>

**Files touched:**
- <paths>

**Commits:**
- `abc1234` <msg>

**Blockers / open questions:**
- <blocker>

**Next session should:**
- [ ] <concrete actionable next step>
```

4. ถ้ามี cross-project change (API contract, shared type) → mirror to root `mts-productions-v3/.vibecode/<today>.md`:
   ```markdown
   ## Cross-Project Changes / Decisions
   - mts-admin-v3: <change> — affects: mts-api-v3 / mts-portal-v3 / mts-app-v3
   ```

5. ถ้ามี new page ที่ register ใน `App.tsx` → ระบุใน journal — chat ใหม่จะรู้จะ navigate ไปไหน

6. แสดง summary ให้ user confirm ก่อน save
