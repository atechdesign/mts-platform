---
description: Guide through API contract change — checklist + mirror to all affected sub-projects
---

API contract change checklist (mts-api-v3):

User กำลังจะเปลี่ยน API contract ของ mts-api-v3. ช่วยทำให้เสร็จครบ:

1. **Identify the change:**
   - Endpoint: `<METHOD> /api/...`
   - What changes: request body / response shape / status code / error code / new field / removed field
   - Reason: why เปลี่ยน

2. **Impact assessment:** เช็คว่ากระทบ frontend ตัวไหน:
   - mts-admin-v3 — search `grep -r "endpoint-path" /Users/sindev/Documents/AIDC/mts-productions-v3/mts-admin-v3/src/`
   - mts-portal-v3 — search similarly
   - mts-app-v3 — search in `app/`, `lib/`, `components/`
   - หรือ search ทั้งหมดผ่าน `grep -r "/api/transport/orders"` ใน root

3. **Update plan ใน mts-api-v3:**
   - [ ] ถ้าเปลี่ยน DB → update `src/db/schema/<feature>.ts` + `pnpm db:push` (DEV) — confirm with user
   - [ ] Update Zod schema ใน `src/schemas/<feature>.ts` (drizzle-zod auto-tracks)
   - [ ] Update service ใน `src/services/<feature>.service.ts`
   - [ ] Update controller ใน `src/controllers/<feature>.controller.ts`
   - [ ] Update route ใน `src/routes/<feature>.ts` (if path change)
   - [ ] Update Swagger annotation if applicable
   - [ ] Update `api-spec/` documentation ถ้ามี

4. **Frontend updates** (ทำใน sub-project แต่ละตัว):
   - [ ] mts-admin-v3: update service + Zod schema + types
   - [ ] mts-portal-v3: update service + types
   - [ ] mts-app-v3: update `lib/service-requests.ts` + Zod schema in `shared/schema.ts`

5. **Backward compatibility:** ถ้าเป็น breaking change:
   - Bump endpoint version (`/api/v2/...`)?
   - Add deprecation header to old endpoint?
   - Migration window?
   - Keep old endpoint live for X days?

6. **Documentation:**
   - Update `mts-api-v3/AGENTS.md` + `CLAUDE.md` ถ้ามี endpoint list
   - Mirror to root `.vibecode/<today>.md` — section "API Contract Changes"
   - Update per-project `.vibecode/<today>.md` ที่กระทบ

7. **Test:**
   - `pnpm dev` — start API
   - Use curl/Postman to verify new contract
   - Start frontend (mts-admin-v3 dev) → test integration

ก่อน implement ถาม user confirm scope ก่อน. **อย่า** silent rename ที่ break consumers.

⚠️ **Breaking change red flags:**
- Removing field from response → frontend may crash
- Changing field type (string → number) → typing errors
- Changing required-ness (optional → required) on request → breaks existing callers
- Changing endpoint path → all callers must update
- Changing auth requirement → some callers may lose access

ถ้ามี red flag → consider versioning (`/api/v2/...`) แทน in-place change
