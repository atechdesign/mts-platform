---
description: Scaffold a new page/feature in mts-admin-v3 (Vite + React + Wouter + shadcn)
---

Scaffold a new feature in mts-admin-v3:

ขั้นตอน:

1. **เข้าใจ scope กับ user:**
   - ชื่อ feature: `<Name>` (PascalCase, e.g., `CompanyManagement`, `TransportPermit`)
   - Route path: `/<kebab-case-path>`
   - Need auth? (default: yes, ใช้ `<ProtectedRoute>`)
   - Need role gating? (e.g., superadmin only)
   - API endpoints จะใช้: list / get / create / update / delete?
   - UI components: table, form, modal, map, chart?

2. **Check existing pages** — `ls src/pages/` ดูว่ามี page คล้าย ๆ ที่ copy pattern ได้ไหม

3. **Scaffold:**
   - Create `src/pages/<Name>Page.tsx`
     - Default export component
     - Use `useQuery` for data fetch (from `@/lib/queryClient`)
     - Use shadcn components from `@/components/ui/*`
     - Use Tailwind v4 classes
     - LoadingState + EmptyState + ErrorState
   - Register route in `src/App.tsx`:
     ```tsx
     <Route path="/my-path" component={MyNamePage} />
     ```
   - ถ้า protected → wrap:
     ```tsx
     <Route path="/my-path">
       <ProtectedRoute>
         <MyNamePage />
       </ProtectedRoute>
     </Route>
     ```
   - ถ้าต้อง role gating → check role ใน component (read from AuthContext)

4. **Add navigation entry** ใน sidebar/menu component ที่เกี่ยวข้อง

5. **Optional:** เพิ่ม `src/lib/<feature>Store.ts` ถ้าต้อง localStorage persist

6. **Type definitions:** ใส่ใน `src/shared/types.ts` ถ้า shared, หรือ inline ใน page

7. **Test:**
   - `pnpm typecheck` — ตรวจ TS errors
   - `pnpm dev` แล้ว navigate ไป `/<your-path>` ทดสอบ

8. **Journal:** append session block ใน `.vibecode/<today>.md` — ระบุ page ใหม่ + route path

---

## File template

```tsx
// src/pages/<Name>Page.tsx
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";

export default function <Name>Page() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["<resource-name>"],
    queryFn: () => apiRequest("/api/<resource>"),
  });

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {String(error)}</div>;

  return (
    <div className="container py-6">
      <Card>
        <CardHeader>
          <CardTitle><Name></CardTitle>
        </CardHeader>
        <CardContent>
          {/* content */}
        </CardContent>
      </Card>
    </div>
  );
}
```

ก่อน implement ถาม user confirm scope ก่อน — อย่า scaffold เกินที่ต้องการ
