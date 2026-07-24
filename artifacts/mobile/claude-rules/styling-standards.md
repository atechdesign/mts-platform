# Styling Standards

## Design System

**Style:** Glassmorphic — translucent cards + gradient backgrounds + blur

**Brand color:** `#0035BD` (Royal Blue)

**Role colors:**
- Officer / Minister / Admin → `#0035BD` (blue)
- Company → `#0891b2` (cyan)
- Operator → `#059669` (green)

**Dark/Light:** ผ่าน `useTheme()` — ทุก color ต้องมาจาก `colors` object, ห้ามใช้ hex ตรงใน screen

## Theme Hook

```tsx
import { useTheme } from "@/lib/theme-context";
const { colors, isDark } = useTheme();
```

`colors` มี keys (อ้างอิงจาก `constants/colors.ts` + `theme-context.tsx`):
- `background`, `card`, `cardBorder`
- `text`, `textSecondary`, `textTertiary`
- `primary` (role-aware), `primaryMuted`
- `success`, `warning`, `danger`, `info`
- `surface`, `surfaceElevated`

## Patterns

### Full-screen Gradient
```tsx
import { GradientBackground } from "@/components/GradientBackground";

export default function Screen() {
  return (
    <GradientBackground>
      {/* content */}
    </GradientBackground>
  );
}
```

### Glass Card
```tsx
import { GlassCard } from "@/components/GlassCard";

<GlassCard style={{ padding: 16 }}>
  <Text>...</Text>
</GlassCard>
```

### LinearGradient (hero / summary strip)
```tsx
import { LinearGradient } from "expo-linear-gradient";

<LinearGradient
  colors={[colors.primary, colors.primaryMuted]}
  start={{ x: 0, y: 0 }}
  end={{ x: 1, y: 1 }}
  style={styles.hero}
>
  <Text style={{ color: "#fff" }}>...</Text>
</LinearGradient>
```

### Blur (iOS native — use sparingly)
```tsx
import { BlurView } from "expo-blur";
<BlurView intensity={50} tint={isDark ? "dark" : "light"}>...</BlurView>
```

## StyleSheet Rules

- **ใช้ `StyleSheet.create()`** — ไม่ใช้ inline static styles
- Dynamic / theme-aware → spread เข้า array:
  ```tsx
  style={[styles.container, { backgroundColor: colors.card }]}
  ```
- ห้าม Tailwind / styled-components / CSS-in-JS

## Spacing Scale (recommended)

ใช้ multiples of 4:
- `4, 8, 12, 16, 20, 24, 32, 40, 48`

ห้าม `7px`, `13px`, etc.

## Typography

- Font: **Noto Sans Lao** (auto-applied ผ่าน LaoText)
- Sizes (recommended):
  - Heading XL: 28, weight 700
  - Heading L: 22, weight 700
  - Heading M: 18, weight 600
  - Body: 14-16, weight 400
  - Caption: 12, weight 500
- ห้ามใช้ `fontFamily` override ใน style — Lao font จะหายไป

## Borders & Shadows

- Border radius: `8` (small), `12` (card), `16` (large), `999` (pill)
- Shadow: ใช้ `elevation` (Android) + `shadowColor/Offset/Opacity/Radius` (iOS)
  ```tsx
  shadow: {
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  }
  ```

## Web-Specific

mts-app รัน web ได้ผ่าน Expo. Insets fixed:
- Top: `67px`
- Bottom: `34px`

ใช้ `Platform.select({ web: 67, default: insets.top })` เมื่อจำเป็น

## Status Bar

ตั้งใน root `_layout.tsx`:
```tsx
import { StatusBar } from "expo-status-bar";
<StatusBar style={isDark ? "light" : "dark"} />
```

## Common Mistakes

❌ **ห้าม:**
```tsx
style={{ color: "#0035BD" }}                        // ❌ ใช้ colors.primary
style={{ fontFamily: "Roboto" }}                    // ❌ override Lao font
style={{ padding: 13 }}                             // ❌ off-scale
const styles = { container: { ... } };              // ❌ ไม่ใช้ StyleSheet.create
className="bg-blue-500"                              // ❌ Tailwind ไม่รองรับใน RN
```

✅ **ใช้:**
```tsx
style={{ color: colors.primary }}
style={[styles.container, { backgroundColor: colors.card }]}
const styles = StyleSheet.create({ ... });
```
