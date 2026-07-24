# Wouter Routing — mts-admin-v3

## Why Wouter

- Lightweight (~1.5KB vs React Router ~30KB)
- Hooks-based, simple API
- No context wrapper required at app root (works with `<Switch>` directly)

## Basic Patterns

### Defining Routes

```tsx
// src/App.tsx
import { Route, Switch } from "wouter";
import CompanyManagementPage from "@/pages/CompanyManagementPage";

<Switch>
  <Route path="/" component={HomePage} />
  <Route path="/companies" component={CompanyManagementPage} />
  <Route path="/companies/:id" component={CompanyDetailPage} />
  <Route>{() => <NotFoundPage />}</Route>  {/* catch-all */}
</Switch>
```

### Dynamic Segments

```tsx
import { useParams } from "wouter";

function CompanyDetailPage() {
  const { id } = useParams();   // { id: "abc-uuid" }
  // ...
}
```

### Navigation

```tsx
import { Link, useLocation } from "wouter";

// Declarative
<Link href="/companies">Companies</Link>

// Programmatic
const [location, setLocation] = useLocation();
setLocation("/companies/123");
```

### Active Link Highlight

```tsx
import { Link, useRoute } from "wouter";

function NavItem({ href, children }: { href: string; children: React.ReactNode }) {
  const [active] = useRoute(href);
  return (
    <Link href={href} className={active ? "font-bold" : ""}>
      {children}
    </Link>
  );
}
```

## Protected Routes

ใช้ `<ProtectedRoute>` wrapper component (exists in `src/components/ProtectedRoute.tsx`):

```tsx
<Route path="/admin/users">
  {() => (
    <ProtectedRoute>
      <UserManagementPage />
    </ProtectedRoute>
  )}
</Route>
```

`<ProtectedRoute>`:
- ตรวจ `AuthContext.user`
- ถ้าไม่ login → redirect ไป `/login` (with `useLocation`)
- ถ้า role ไม่ใช่ที่กำหนด → redirect ไป `/unauthorized`

## Role-Gating

ทำใน component body (ไม่ใช่ใน route definition):

```tsx
import { useAuth } from "@/context/AuthContext";

function AdminOnlyPage() {
  const { user } = useAuth();
  if (user?.role !== "admin" && user?.role !== "superadmin") {
    return <Redirect to="/unauthorized" />;
  }
  return <div>Admin content</div>;
}
```

## Layout Components

Wouter ไม่มี layout route — ใช้ component composition:

```tsx
// AppLayout.tsx
function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="flex-1">{children}</main>
    </div>
  );
}

// App.tsx
<Switch>
  <Route path="/login" component={LoginPage} />  {/* no layout */}
  <Route>
    {() => (
      <AppLayout>
        <Switch>
          <Route path="/" component={HomePage} />
          <Route path="/companies" component={CompanyManagementPage} />
          {/* ... */}
        </Switch>
      </AppLayout>
    )}
  </Route>
</Switch>
```

## Code-Splitting per Route

```tsx
import { lazy, Suspense } from "react";
import { Route } from "wouter";

const HeavyPage = lazy(() => import("@/pages/HeavyPage"));

<Route path="/heavy">
  {() => (
    <Suspense fallback={<LoadingSpinner />}>
      <HeavyPage />
    </Suspense>
  )}
</Route>
```

## URL Query Params

Wouter ไม่ build-in — ใช้ `URLSearchParams`:

```tsx
import { useLocation } from "wouter";

function MyPage() {
  const [location] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const filter = params.get("filter");
  // ...
}
```

หรือใช้ helper `src/lib/useSearchParams.ts` (ถ้ามี — สร้างเมื่อต้อง)

## Anti-Patterns

❌ **อย่าทำ:**
- Import `react-router-dom` หรือ `next/link` — ใช้ Wouter
- Define route ใน sub-component — ทุก route ต้องอยู่ใน `App.tsx` (single source of truth)
- Use `window.location.href = ...` — ใช้ `setLocation()`
- Skip `<ProtectedRoute>` สำหรับ authed pages — security risk

✅ **ทำ:**
- Keep `App.tsx` flat — easy to scan all routes
- Use kebab-case for paths: `/transport-permits` not `/transportPermits`
- Plural for collection: `/companies`, `/permits`
- Singular for detail: `/companies/:id` (not `/company/:id`)
- 404 catch-all at the end: `<Route>{() => <NotFoundPage />}</Route>`

## Reference

- Wouter docs: https://github.com/molefrog/wouter
- ใน v3 mts-portal-v3 admin-app ก็ใช้ Wouter pattern เดียวกัน
