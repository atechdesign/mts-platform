---
description: Prepare context handoff for switching to a new chat session in mts-admin-v3
---

Context handoff for mts-admin-v3 — เมื่อ chat ปัจจุบันใกล้เต็ม:

## ขั้นตอน

1. **สรุปงานทั้งหมดใน chat นี้** (ไม่ใช่แค่ session ล่าสุด):
   - Goals จาก user
   - Pages/components ที่เพิ่ม/แก้
   - API integrations ที่ทำ
   - Decisions (state strategy, component structure, etc.)
   - In-flight files (เริ่มแก้แต่ยังไม่เสร็จ)

2. **Append "### Chat Handoff" block** ใน `.vibecode/<today>.md`:

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user (ทั้งหมดจาก chat นี้):**
- <goal>

**สิ่งที่ทำเสร็จ:**
- เพิ่ม page `src/pages/<Name>Page.tsx`
- Register route in `src/App.tsx` line XX
- <other>

**สิ่งที่ค้าง:**
- <task — specific actionable>

**In-flight files (เริ่มแก้แต่ยังไม่เสร็จ):**
- `src/pages/Foo.tsx` line 42 — ยังไม่เพิ่ม error state
- `src/components/Bar.tsx` — refactor props ยังเหลือ 1 ส่วน

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- ใช้ shadcn Table แทน custom — *Why:* consistent กับ pages อื่น
- API endpoint = `/api/foo-bar` (kebab plural) — *Why:* convention

**Open questions ที่รอ user ตอบ:**
- (ถ้ามี)

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้) + `CLAUDE.md`
2. อ่าน `claude-rules/wouter-routing.md` (ถ้างานเกี่ยว routing)
3. Continue at `src/pages/Foo.tsx` line 42 — เพิ่ม error state
```

3. **บอก user** ให้เปิด chat ใหม่ใน folder เดียวกัน:
   ```
   เปิด chat ใหม่ที่ /Users/sindev/Documents/AIDC/mts-productions-v3/mts-admin-v3
   SessionStart hook จะ cat .vibecode/<today>.md ให้
   อ่าน Chat Handoff block ล่าสุดแล้วทำงานต่อ
   ```

4. **อย่า** dump conversation transcript — เขียนเฉพาะ state

## Verification

- [ ] Handoff block อยู่ใน `.vibecode/<today>.md`
- [ ] In-flight files ระบุ path + line + what's left
- [ ] Decisions already-made ระบุพร้อม why
- [ ] Next steps actionable + specific
- [ ] ถ้ากระทบ project อื่น → root journal มี summary

ดู root `claude-rules/context-handoff-protocol.md` สำหรับ full protocol
