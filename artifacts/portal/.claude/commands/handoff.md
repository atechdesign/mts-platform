---
description: Prepare context handoff for switching to a new chat session in mts-portal-v3
---

Context handoff for mts-portal-v3 — เมื่อ chat ปัจจุบันใกล้เต็ม:

## ขั้นตอน

1. **สรุปงานทั้งหมดใน chat นี้** (ไม่ใช่แค่ session ล่าสุด):
   - Goals จาก user
   - Files แก้ใน Next.js side vs admin-app/ SPA side
   - In-flight files

2. **Append "### Chat Handoff" block** ใน `.vibecode/<today>.md`:

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user:**
- <goal>

**สิ่งที่ทำเสร็จ:**
- เพิ่ม Next.js page `src/app/<route>/page.tsx`
- หรือ admin SPA page `admin-app/src/pages/<page>.tsx`

**สิ่งที่ค้าง:**
- <task — specific>

**In-flight files:**
- `src/app/<route>/page.tsx` line 30 — ยังไม่ wire up form
- `admin-app/src/pages/Bar.tsx` — ยังไม่ register route

**Side context:**
- ทำงานอยู่ Next.js side OR admin-app/ SPA side (clarify!)
- หาก gotcha → admin-app ใช้ Vite + Wouter, NOT Next.js

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- ใช้ Wouter ใน admin-app — *Why:* ADR 0040
- API mock ที่ src/app/api/* — placeholder จนถึง mts-api-v3 ready
- ไม่แก้ทั้ง claude-rules/ + copilot-instructions/ — แก้ที่ claude-rules/ เท่านั้น

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้) + `CLAUDE.md`
2. อ่าน `claude-rules/existing-features-audit.md` (avoid re-invent)
3. อ่าน `claude-rules/<topic>.md` ที่ relevant
4. Continue at `<file>` line X
```

3. **บอก user** ให้เปิด chat ใหม่:
   ```
   เปิด chat ใหม่ที่ /Users/sindev/Documents/AIDC/mts-productions-v3/mts-portal-v3
   SessionStart hook จะ cat .vibecode/<today>.md ให้
   อ่าน Chat Handoff block ล่าสุดแล้วทำงานต่อ
   ```

ดู root `claude-rules/context-handoff-protocol.md` สำหรับ full protocol
