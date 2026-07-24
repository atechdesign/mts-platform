# Shadcn + Tailwind v4 Standards — mts-admin-v3

## Tailwind v4

v3 ใช้ **Tailwind CSS v4** ผ่าน `@tailwindcss/vite` plugin (no `tailwind.config.js`!)

### Theme tokens
ตั้งค่าใน `src/index.css`:

```css
@import "tailwindcss";
@import "tw-animate-css";

@theme {
  --color-primary: oklch(0.59 0.16 247.7);
  --color-primary-foreground: oklch(0.985 0 0);
  --color-background: oklch(1 0 0);
  --color-foreground: oklch(0.145 0 0);
  /* ... more tokens ... */
  --radius: 0.5rem;
}

@layer base {
  :root {
    --background: 0 0% 100%;
    /* shadcn HSL tokens here */
  }
  .dark {
    --background: 240 10% 3.9%;
    /* dark mode overrides */
  }
}
```

### Differences from v3 (vs v2)

| v3 (Tailwind v4) | v2 (Tailwind v3) |
|---|---|
| No `tailwind.config.js` | Has `tailwind.config.js` |
| `@theme` directive in CSS | `theme:` in JS config |
| `@tailwindcss/vite` plugin | `@tailwindcss/postcss` |
| OKLCH color space supported | HSL |
| `--color-*` variable naming | `--primary`, `--background` only |

### Classes ที่นิยมใช้

```tsx
// Spacing
className="p-4 gap-4 mt-6"

// Layout
className="flex items-center justify-between"
className="grid grid-cols-3 gap-4"

// Responsive
className="text-sm md:text-base lg:text-lg"

// Dark mode
className="bg-background text-foreground dark:bg-zinc-900"

// shadcn semantic colors
className="bg-primary text-primary-foreground"
className="bg-destructive text-destructive-foreground"
className="bg-muted text-muted-foreground"
```

## Shadcn UI

shadcn/ui = copy-paste components (not npm install)

### Add a new primitive

```bash
npx shadcn@latest add button       # adds src/components/ui/button.tsx
npx shadcn@latest add dialog
npx shadcn@latest add data-table
```

### Config: `components.json`

```json
{
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": {
    "config": "",                   // empty for Tailwind v4
    "css": "src/index.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  }
}
```

### Available primitives in this project

```
src/components/ui/
├── accordion, alert-dialog, alert, aspect-ratio, avatar
├── badge, breadcrumb, button
├── calendar, card, carousel, checkbox, collapsible, combobox, command, context-menu
├── dialog, drawer, dropdown-menu
├── form, hover-card
├── input, input-otp, label
├── menubar, navigation-menu
├── pagination, popover, progress
├── radio-group, resizable, scroll-area, select, separator, sheet, skeleton, slider, sonner, switch
├── table, tabs, textarea, toast, toggle, toggle-group, tooltip
```

## Component Variants

ใช้ `class-variance-authority` (CVA):

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent",
        ghost: "hover:bg-accent",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-11 px-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
```

## `cn()` Utility

```tsx
// src/lib/utils.ts (shadcn standard)
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

ใช้ทุกครั้งที่ merge classes (resolves conflicts ของ Tailwind):

```tsx
<div className={cn("p-4", isActive && "bg-primary", className)} />
```

## Theme Toggle (Dark Mode)

ใช้ `next-themes` (works without Next.js — ติดตั้งได้ใน Vite):

```tsx
// src/components/ThemeToggle.tsx
import { useTheme } from "next-themes";

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <Button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      Toggle
    </Button>
  );
}
```

Wrap root กับ `<ThemeProvider attribute="class" defaultTheme="light">` ใน `App.tsx`

## Anti-Patterns

❌ **อย่าทำ:**
- Inline `style={{}}` สำหรับ static styles — ใช้ Tailwind class
- Hardcode color hex: `bg-[#1234ab]` — ใช้ semantic token: `bg-primary`
- Override Tailwind classes ใน CSS — ใช้ `cn()` + `twMerge`
- Create `tailwind.config.js` — v3 ใช้ `@theme` directive ใน CSS
- Skip `cn()` ถ้า merge user `className` prop — risk class conflict

✅ **ทำ:**
- ใช้ semantic colors (`bg-primary`, `text-foreground`) — auto dark mode
- ใช้ `cn()` ทุกครั้งที่ merge classes
- Reuse shadcn primitives จาก `src/components/ui/`
- Custom variants ผ่าน CVA — keep style logic close to component

## Reference

- shadcn docs: https://ui.shadcn.com/
- Tailwind v4 docs: https://tailwindcss.com/docs/v4-beta
- CVA: https://cva.style/
