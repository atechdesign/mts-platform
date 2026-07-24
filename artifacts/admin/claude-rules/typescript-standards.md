# TypeScript Standards — mts-admin-v3

## Config

`tsconfig.json` enforces:
- `strict: true`
- `noImplicitAny: true`
- `noUncheckedIndexedAccess: true` (recommended — check existing)
- `target: ES2022`
- `module: ESNext`
- `moduleResolution: bundler`
- `jsx: "react-jsx"` (no need to import React)
- `paths` aliases

## Naming

| Category | Style | Example |
|---|---|---|
| Variable / function | camelCase | `userId`, `formatDate()` |
| Type / interface | PascalCase | `User`, `CompanyInput` |
| Component | PascalCase | `CompanyCard`, `<UserAvatar />` |
| Component file | PascalCase | `CompanyCard.tsx` |
| Hook | `useFooBar` | `useAuth`, `useDebounce` |
| Hook file | kebab-case | `use-auth.ts` (project may vary — check existing) |
| Page file | PascalCase + Page | `CompanyManagementPage.tsx` |
| Constants | UPPER_SNAKE_CASE | `MAX_FILE_SIZE`, `API_BASE` |
| Enum (string) | PascalCase keys, lowercase values | `UserRole.Admin = "admin"` |

## Types vs Interfaces

**Use `type` for:**
- Unions / intersections / mapped types / utility types
- Component props (modern convention)
- Function signatures

**Use `interface` for:**
- Class shapes (rarely used here)
- Extensible API types ที่ third-party อาจ extend
- Same-name interface merging (legacy)

```typescript
// ✅ Component props as type
type CompanyCardProps = {
  company: Company;
  onSelect?: (id: string) => void;
};

// ✅ Union
type UserRole = "superadmin" | "admin" | "officer" | "minister" | "operator" | "company";

// ✅ Utility
type CompanyInput = Omit<Company, "id" | "createdAt" | "updatedAt">;
```

## Component Typing

```tsx
type Props = {
  title: string;
  count?: number;
  onClick?: (id: string) => void;
  children?: React.ReactNode;
};

export function MyComponent({ title, count = 0, onClick, children }: Props) {
  return <div onClick={() => onClick?.(id)}>{title}: {count}</div>;
}

// Or with default export (preferred for page components):
export default function MyPage() { ... }
```

⚠️ ไม่ต้อง `React.FC` — modern convention uses function declaration + props type

## Hooks Typing

```tsx
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
```

## API Response Typing

```typescript
// Define matching mts-api-v3 response
type Company = {
  id: string;
  name: string;
  registration_number: string;
  created_at: string;          // ISO 8601 string, not Date
  updated_at: string;
};

// TanStack Query auto-infers from queryFn return type
const { data } = useQuery({
  queryKey: ["company", id],
  queryFn: (): Promise<Company> => apiRequest(`/api/companies/${id}`),
});
// data: Company | undefined
```

## Zod for Forms

```typescript
import { z } from "zod";

const companySchema = z.object({
  name: z.string().min(1, "Required"),
  registration_number: z.string().regex(/^\d{10}$/),
  email: z.string().email(),
});

type CompanyInput = z.infer<typeof companySchema>;

// With react-hook-form + zodResolver
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

const form = useForm<CompanyInput>({
  resolver: zodResolver(companySchema),
  defaultValues: { name: "", registration_number: "", email: "" },
});
```

## Discriminated Unions (สำคัญ)

```typescript
type LoadingState = { status: "loading" };
type SuccessState<T> = { status: "success"; data: T };
type ErrorState = { status: "error"; error: Error };

type AsyncState<T> = LoadingState | SuccessState<T> | ErrorState;

function render(state: AsyncState<Company>) {
  switch (state.status) {
    case "loading":
      return <Skeleton />;
    case "success":
      return <div>{state.data.name}</div>;       // state.data is Company
    case "error":
      return <Alert>{state.error.message}</Alert>;
  }
}
```

## Strict-Mode Patterns

### Avoid `any`
```typescript
// ❌
function parse(input: any) { ... }

// ✅
function parse<T>(input: unknown, validator: (x: unknown) => T): T { ... }
```

### Type Guards
```typescript
function isCompany(obj: unknown): obj is Company {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "id" in obj &&
    "name" in obj
  );
}
```

### Non-null assertion (sparingly!)
```typescript
// ❌ ใช้บ่อย ๆ — มัก mask bugs
const user = data.user!;

// ✅ explicit check
if (!data.user) throw new Error("User missing");
const user = data.user;
```

## Anti-Patterns

❌ **อย่าทำ:**
- ใช้ `any` (เผยกูทยกเว้น migration legacy)
- `as Type` casts (preferred: type guards / proper inference)
- Skip return type on exported functions
- Use `Object` หรือ `{}` as type — ใช้ `Record<string, unknown>`
- Inline complex types หลายครั้ง — extract เป็น named `type`

✅ **ทำ:**
- Explicit return types on public functions/hooks
- `unknown` แทน `any` ตอนรับ external data
- Discriminated unions สำหรับ state machines
- `readonly` arrays/objects ที่ไม่ควร mutate
- `as const` สำหรับ tuple-like / literal-narrowing

## Reference

- TypeScript handbook: https://www.typescriptlang.org/docs/handbook/
- React + TS cheatsheet: https://react-typescript-cheatsheet.netlify.app/
