---
description: Wrap up the day in mts-api-v3 — append today's journal entry, mirror cross-project changes
---

ขั้นตอน end day ของ mts-api-v3:

1. รัน `git log --since="1 day ago" --oneline` — ดู commits วันนี้

2. รัน `git diff --stat HEAD~5..HEAD` (ถ้ามี commits) — ดูไฟล์ที่แก้

3. ตรวจ DB schema state:
   - `git diff src/db/schema/` — ถ้ามี change ที่ยังไม่ push → ระบุใน journal
   - ถ้า push แล้วแต่ยังไม่ commit → flag ใน journal

4. Append / สร้าง `.vibecode/<today>.md`:

```markdown
### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence>

**Worked on:**
- <feature/file/area>

**Decisions made:**
- <decision> — *Why:* <reason>

**Files touched:**
- <paths>

**DB schema changes:**
- <table> column added/removed — `pnpm db:push` status

**API contract changes:**
- <endpoint> — <change> — affects: <projects>

**Commits:**
- `abc1234` <msg>

**Blockers / open questions:**
- <blocker>

**Next session should:**
- [ ] <concrete actionable>
```

5. ถ้ามี cross-project change (API contract / schema affecting frontend) → mirror to root `mts-productions-v3/.vibecode/<today>.md`:
   ```markdown
   ## API Contract Changes
   - mts-api-v3: <endpoint> — <change> — affects: mts-admin-v3 / mts-portal-v3 / mts-app-v3
   ```

6. ถ้ามี new endpoint → list ใน journal:
   - Method + path
   - Request shape
   - Response shape
   - Auth requirement

7. แสดง summary ให้ user confirm ก่อน save
