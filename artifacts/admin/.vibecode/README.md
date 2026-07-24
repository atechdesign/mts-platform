# Vibecode Journal — mts-admin-v3

โฟลเดอร์นี้เก็บ **daily journal** ของ mts-admin-v3 — บันทึกว่าวันนี้ทำอะไร, ตัดสินใจอะไร, พรุ่งนี้ต้องทำอะไรต่อ

## รูปแบบ

- **1 ไฟล์ ต่อ 1 วัน**: `YYYY-MM-DD.md` (เช่น `2026-05-17.md`)
- ถ้าวันเดียวมีหลาย session → append "### Session — HH:MM" blocks ลงในไฟล์เดียวกัน
- เรื่องที่กระทบ project อื่น → mirror ลง root `.vibecode/YYYY-MM-DD.md` ด้วย
- ถ้า context chat ใกล้เต็ม → append "### Chat Handoff — HH:MM" block (ดู root `claude-rules/context-handoff-protocol.md`)

## Template

```markdown
# Vibecode Journal — mts-admin-v3 — YYYY-MM-DD

## Sessions Today

### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence: วันนี้ตั้งใจจะทำอะไร>

**Worked on:**
- <feature/file/area>

**Decisions made:**
- <decision> — *Why:* <reason>

**Files touched:**
- src/pages/CompanyManagementPage.tsx
- src/components/CompanyPicker.tsx

**Commits:**
- `abc1234` feat(admin): add company filter modal

**Blockers / open questions:**
- <blocker>

**Next session should:**
- [ ] <concrete next step>

---

## End-of-Day Summary
**Net progress:** <ship แล้ว / ค้าง>

**Carry-over to tomorrow:**
- [ ] <item>

**Cross-project notes:** (mirror to root if applicable)
- <change>
```

## Chat Handoff Template (ใช้เมื่อ context จะเต็ม)

```markdown
### Chat Handoff — HH:MM (Asia/Bangkok)
**Context:** เปลี่ยน chat ใหม่เพราะ context เต็ม

**Goals จาก user:**
- <goal>

**สิ่งที่ทำเสร็จ:**
- <items>

**สิ่งที่ค้าง:**
- <items>

**In-flight files (เริ่มแก้แต่ยังไม่เสร็จ):**
- `src/pages/Foo.tsx` — <ค้างที่ไหน>

**Decisions ที่ตัดสินไปแล้ว (อย่าถามใหม่):**
- <decision> — *Why:* <reason>

**Next chat should start by:**
1. อ่าน `.vibecode/<today>.md` (ไฟล์นี้)
2. อ่าน `CLAUDE.md` + relevant `claude-rules/`
3. <action>
```
