# Expo Architecture

## expo-router (File-Based Routing)

โครงสร้างใน `app/` คือ routes — ทำงานเหมือน Next.js App Router แต่สำหรับ React Native

### File → Route Mapping

| File | Route / URL |
|---|---|
| `app/index.tsx` | `/` |
| `app/login.tsx` | `/login` |
| `app/(auth)/_layout.tsx` | wraps `(auth)/*` (no URL segment) |
| `app/(officer)/index.tsx` | `/` for officer role |
| `app/(officer)/reports.tsx` | `/reports` for officer role |
| `app/wallet-topup.tsx` | `/wallet-topup` |

### Route Groups `()`

ใช้ parentheses เพื่อ **จัดกลุ่ม screens โดยไม่เพิ่ม URL segment** — ใช้สำหรับ role separation

```
app/
├── (auth)/      → login/register (no auth)
├── (tabs)/      → company role
├── (admin)/     → admin/superadmin
├── (officer)/   → officer/minister
├── (operator)/  → operator
├── (company)/   → company subscreens
└── (designer)/  → designer
```

แต่ละ route group ต้องมี `_layout.tsx` ของตัวเอง

## Root Layout (`app/_layout.tsx`)

Root layout เป็นจุดที่:
1. **โหลด font** Noto Sans Lao (4 weights) ผ่าน `useFonts()` + ซ่อน splash screen เมื่อ load เสร็จ
2. **ลำดับ provider** สำคัญ — outer-most คือ provider ที่ดูแล cross-cutting concerns:
   ```
   GestureHandlerRootView → KeyboardProvider → QueryClientProvider →
   ThemeProvider → LanguageProvider → AuthProvider →
   NotificationProvider → PermissionsProvider → ModuleProvider →
   QuickActionProvider → PolicyProvider → NewsProvider →
   BannerProvider → PermitWorkflowProvider →
   ErrorBoundary → Stack
   ```
3. **Protected route logic** ผ่าน `useProtectedRoute()` — เช็ค `segments[0]` + `user.role` แล้ว redirect
4. **Side-effect import** `@/lib/lao-text-setup` ต้องเป็น **import แรก** เพื่อ patch RN `Text` ก่อน UI render

### กฎสำคัญ

- ห้ามเพิ่ม provider ใน screen — ทุก global provider ต้องอยู่ใน root `_layout.tsx`
- ห้ามเช็ค auth ใน screen — `useProtectedRoute()` จัดการแล้ว
- ถ้า `isLoading` จาก auth → return null / splash

## Tab Layout (Per Role)

ทุก role มี `_layout.tsx` ของตัวเองที่ define 5 tabs:

```tsx
// app/(officer)/_layout.tsx
import { Tabs } from "expo-router";

export default function OfficerLayout() {
  return (
    <Tabs screenOptions={{ /* role color, glassmorphic tab bar */ }}>
      <Tabs.Screen name="index" options={{ title: "Overview" }} />
      <Tabs.Screen name="reports" options={{ title: "Revenue" }} />
      <Tabs.Screen name="mywork" options={{ title: "Workspace" }} />
      <Tabs.Screen name="requests" options={{ title: "Requests" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
```

## Platform Splits (`.native.tsx` / `.web.tsx`)

ถ้า component ใช้ API ที่ต่างกันบน native vs web (เช่น maps, native modules):

```
components/
├── GisMapView.native.tsx   # iOS + Android implementation
└── GisMapView.web.tsx      # Web fallback
```

Bundler อัตโนมัติเลือกไฟล์ถูก. **ห้ามใช้** `Platform.OS === "web"` ใน body ถ้า logic ใหญ่ — แยกไฟล์แทน

## Deep Linking

`app/+native-intent.tsx` handle deep linking สำหรับ native intents (e.g., universal links). ทำงานคู่กับ `scheme` ใน `app.json`

## Special Files

| File | Purpose |
|---|---|
| `_layout.tsx` | wraps children — every route group ต้องมี |
| `index.tsx` | default screen (`/`) |
| `+not-found.tsx` | 404 catch-all |
| `+native-intent.tsx` | deep link handler |

## File Naming

- **Screens:** `kebab-case` (เช่น `wallet-topup.tsx`, `transport-manifest-create.tsx`)
- **Components:** `PascalCase` (เช่น `BcelRateWidget.tsx`)
- **Contexts:** `<feature>-context.tsx` (เช่น `auth-context.tsx`)
- **Utility / Hook:** `camelCase` (เช่น `useAuth.ts`)
- **Type / Schema:** `camelCase` (เช่น `schema.ts`)

## What to Watch For

❌ **ห้าม:**
- เพิ่ม provider นอก root `_layout.tsx`
- import `Text` จาก `react-native` ตรง — ใช้ `LaoText` (import as Text)
- เช็ค auth ซ้ำใน screen
- ใช้ `Platform.OS === "web"` ใน body ของ component ใหญ่ — แยกเป็น `.native/.web` แทน
- สร้าง screen file ใน root `app/` ถ้ามันเป็น role-specific — ใส่ใน `(role)/` group
