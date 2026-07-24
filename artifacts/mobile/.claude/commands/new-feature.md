---
description: Scaffold a new screen / feature in mts-app (Expo + expo-router + bilingual)
argument-hint: <screen_name>
---

User wants to scaffold screen / feature: `$ARGUMENTS`

**Step 1 — Pick scope:**

Ask user:
- **Role-specific screen?** (officer / company / admin / operator only) → `app/(role)/$ARGUMENTS.tsx`
- **Cross-role screen?** (any user) → `app/$ARGUMENTS.tsx`
- **Reusable component?** → `components/${Arguments}.tsx` (PascalCase)

**Step 2 — Screen scaffold (kebab-case for screen files):**

Template:
```tsx
import { View, ScrollView } from "react-native";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ${ScreenName}Screen() {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const insets = useSafeAreaInsets();

  return (
    <GradientBackground>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: "700" }}>
          {lo ? "<Lao title>" : "<English title>"}
        </Text>
        {/* content */}
      </ScrollView>
    </GradientBackground>
  );
}
```

**Step 3 — Required imports/setup:**
- `LaoText as Text` (never `react-native` Text)
- `useTheme()`, `useLanguage()`, `useSafeAreaInsets()`
- Wrap in `GradientBackground` for visual consistency

**Step 4 — Data (if needed):**
- API fetch → `useQuery` + `apiRequest` from `@/lib/query-client`
- Form → `react-hook-form` + Zod schema in `shared/schema.ts`
- Persisted state → AsyncStorage inside existing context (don't create new context for one screen)

**Step 5 — Navigation:**
- Tab? → add `<Tabs.Screen name="..." />` in role `_layout.tsx`
- Modal/Stack? → add `<Stack.Screen name="..." />` in root `_layout.tsx`

**DON'T:**
- Import `Text` from `react-native` directly
- Hardcode strings without `lo` flag
- Add Redux (this project uses Context)
- Add provider outside root `_layout.tsx`

Confirm scope (role / file path / data sources) with user before creating files.
