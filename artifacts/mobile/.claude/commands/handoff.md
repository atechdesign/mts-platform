---
description: Prepare context handoff for switching to a new chat session in mts-app-v3
---

Context handoff for mts-app-v3 — เมื่อ chat ปัจจุบันใกล้เต็ม:

## ขั้นตอน

1. **สรุปงานทั้งหมดใน chat นี้** (ไม่ใช่แค่ session ล่าสุด):
   - Goals จาก user
   - Screens / components / contexts ที่แก้
   - Bilingual strings ที่เพิ่ม
   - In-flight files

2. **Append "### Chat Handoff" block** ใน `.vibecode/<today>.md`:

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user:**
- <goal>

**สิ่งที่ทำเสร็จ:**
- เพิ่ม screen `app/(officer)/<name>.tsx`
- Update context `lib/<feature>-context.tsx`
- Add LaoText strings (lo + en versions)

**สิ่งที่ค้าง:**
- <task — specific>

**In-flight files:**
- `app/(officer)/foo.tsx` line 42 — handler ยังไม่ implement
- `components/Bar.tsx` — refactor ยังไม่จบ

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- ใช้ LaoText แทน Text — *Why:* mandatory in project (ADR 0031)
- ใช้ Context ไม่ใช้ Redux — *Why:* ADR 0030
- Bilingual ทุก string — *Why:* official requirement

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้) + `CLAUDE.md`
2. อ่าน `claude-rules/expo-architecture.md` (ถ้างาน routing) หรือ `i18n-bilingual.md` (ถ้า text)
3. Continue at `app/(officer)/foo.tsx` line 42

**Critical reminders:**
- ❗ ห้ามใช้ `Text` จาก react-native — ใช้ `LaoText as Text` from `@/components/LaoText`
- ❗ ทุก string ต้อง bilingual: `{lo ? "ສະບາຍດີ" : "Hello"}`
- ❗ No Redux — use Context + TanStack Query
```

3. **บอก user** ให้เปิด chat ใหม่:
   ```
   เปิด chat ใหม่ที่ /Users/sindev/Documents/AIDC/mts-productions-v3/mts-app-v3
   SessionStart hook จะ cat .vibecode/<today>.md ให้
   อ่าน Chat Handoff block ล่าสุดแล้วทำงานต่อ
   ```

ดู root `claude-rules/context-handoff-protocol.md` สำหรับ full protocol
