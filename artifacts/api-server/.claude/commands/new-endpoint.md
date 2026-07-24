---
description: Add a new endpoint to an existing feature in mts-api-v3
---

Add a new endpoint to existing feature:

ขั้นตอน:

1. **เข้าใจ scope:**
   - Feature: `<feature>` (e.g., `transport`)
   - Endpoint: `<METHOD> /api/<feature>/<path>` (e.g., `POST /api/transport/orders/:id/approve`)
   - Purpose: what does this endpoint do?
   - Auth required? Role gating?
   - Request body shape?
   - Response shape?
   - Affects other projects?

2. **Locate existing files:**
   - Route: `src/routes/<feature>.ts`
   - Controller: `src/controllers/<feature>.controller.ts`
   - Service: `src/services/<feature>.service.ts`
   - Schema: `src/db/schema/<feature>.ts` (if DB change)
   - Validation: `src/schemas/<feature>.ts` (if input validation)

3. **DB schema change** (if needed):
   - Edit `src/db/schema/<feature>.ts`
   - Run `pnpm db:push` (dev) — confirm with user
   - Update `src/schemas/<feature>.ts` (drizzle-zod will auto-pickup, but explicit types may need re-export)

4. **Service method:**
   ```typescript
   // src/services/<feature>.service.ts
   export const <feature>Service = {
     // ... existing methods ...
     async <newAction>(input) {
       // business logic + DB query
     },
   };
   ```

5. **Controller method:**
   ```typescript
   // src/controllers/<feature>.controller.ts
   export const <feature>Controller = {
     // ... existing methods ...
     async <newAction>(req: Request, res: Response) {
       const parsed = <inputSchema>.safeParse(req.body);
       if (!parsed.success) {
         return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
       }
       const result = await <feature>Service.<newAction>(parsed.data);
       res.json(result);
     },
   };
   ```

6. **Route:**
   ```typescript
   // src/routes/<feature>.ts
   router.<method>("<path>", <feature>Controller.<newAction>);
   ```
   ⚠️ Order matters — specific paths before catch-all `:id`

7. **Test:**
   - `pnpm dev` — start server
   - Test with curl / Postman
   - Verify Swagger UI at `/api-docs` if endpoint annotated

8. **Update Swagger docs** if applicable (JSDoc comments above route handler)

9. **Journal:**
   - Append session block
   - List endpoint + request/response shape
   - If gives frontend new data → mirror ไป root `.vibecode/<today>.md` as "API Contract Change"

⚠️ **Don't:**
- Forget Zod validation if endpoint accepts user input
- Skip auth middleware if endpoint requires auth
- Return raw DB errors to client — wrap with friendly message
- Hardcode IDs / values that should come from auth context (use `req.user.id` etc.)

ก่อน implement → confirm scope กับ user
