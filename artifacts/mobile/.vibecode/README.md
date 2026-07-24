# Vibecode Journal — mts-app

โฟลเดอร์นี้เก็บ **daily journal** ของ mts-app — บันทึกว่าวันนี้ทำอะไร, ตัดสินใจอะไร, พรุ่งนี้ต้องทำอะไรต่อ

## รูปแบบ

- **1 ไฟล์ ต่อ 1 วัน**: `YYYY-MM-DD.md` (เช่น `2026-05-11.md`)
- ถ้าวันเดียวมีหลาย session → append "### Session — HH:MM" blocks ลงในไฟล์เดียวกัน
- เรื่องที่กระทบ project อื่น → mirror ลง root `.vibecode/YYYY-MM-DD.md` ด้วย

## Template

```markdown
# Vibecode Journal — mts-app — YYYY-MM-DD

## Sessions Today

### Session — HH:MM (Asia/Bangkok)
**Goal:** <one sentence: วันนี้ตั้งใจจะทำอะไร>

**Worked on:**
- <feature/file/area>

**Decisions made:**
- <decision> — *Why:* <reason>

**Files touched:**
- app/(officer)/requests.tsx
- components/RegistrantsView.tsx

**Commits:**
- `abc1234` feat(officer): add approval timeline modal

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
