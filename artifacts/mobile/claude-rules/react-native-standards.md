# React Native Standards

## Component Anatomy

```tsx
// components/PermitCard.tsx
import { View, Pressable } from "react-native";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

type PermitCardProps = {
  permit: Permit;
  onPress?: () => void;
};

export function PermitCard({ permit, onPress }: PermitCardProps) {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  return (
    <Pressable onPress={onPress} style={[styles.container, { backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        {lo ? "ໃບອະນຸຍາດ" : "Permit"} #{permit.number}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, borderRadius: 12 },
  title: { fontSize: 16, fontWeight: "600" },
});
```

## Rules

### Imports
- **Text:** `import { LaoText as Text } from "@/components/LaoText"` — ห้าม import จาก `react-native` ตรง
- **Path aliases:** `@/*` → root, `@shared/*` → `shared/`
- Order: react/expo → react-native → third-party → `@/*` → `@shared/*` → relative

### Typing
- Component props → `type ComponentNameProps = { ... }` (ใช้ `type` ไม่ใช้ `interface`)
- Export as **named export** (`export function Foo()`) — ไม่ใช้ default export ใน components/ (อนุญาตเฉพาะ screens ใน `app/`)
- Screens ใน `app/` **ต้อง** default export (expo-router requirement)

### Styling
- ใช้ `StyleSheet.create()` — ห้าม inline `style={{}}` สำหรับ static styles
- Dynamic styles (theme-aware) → spread เข้า array: `style={[styles.x, { color: colors.text }]}`
- ห้ามใช้ class names / CSS-in-JS / styled-components — มี StyleSheet พอ

### State (component-level)
- `useState` สำหรับ local UI state
- ถ้าซ้ำหลาย component → ย้ายขึ้น context (`lib/<feature>-context.tsx`)
- ถ้าเป็น server data → `useQuery` จาก TanStack Query

### Side Effects
- `useEffect` เฉพาะเมื่อต้อง sync กับ external system จริง — ไม่ใช้ derive state
- Cleanup เสมอ (return function) ถ้า subscribe / setInterval

## Safe Area & Keyboard

ทุก screen ที่มี content scroll หรือ form ต้องใช้:

```tsx
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

export default function MyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAwareScrollViewCompat
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      {/* content */}
    </KeyboardAwareScrollViewCompat>
  );
}
```

หมายเหตุ web mode ใช้ insets `top: 67, bottom: 34` (hard-coded ใน components)

## Touchables / Pressables

- ใช้ **`Pressable`** เป็น default — modern API, รองรับ hover/press state
- `TouchableOpacity` ใช้ได้ในไฟล์เก่า — code ใหม่ใช้ Pressable
- `Pressable` `style={({ pressed }) => [...]}` สำหรับ press effect

## Lists

- **`FlatList`** เสมอ สำหรับ scrollable list — มี virtualization
- ห้ามใช้ `.map()` ใน `ScrollView` ถ้า list ยาว > 10 items
- ต้องมี `keyExtractor` (อย่าใช้ index)
- ต้องมี `renderItem` (extracted, ไม่ใช่ inline arrow)

```tsx
const renderItem = useCallback(({ item }: { item: Permit }) => (
  <PermitCard permit={item} />
), []);

<FlatList
  data={permits}
  renderItem={renderItem}
  keyExtractor={(item) => item.id}
  estimatedItemSize={120}
/>
```

ดู [performance-guide.md](performance-guide.md) สำหรับรายละเอียด list optimization

## Component Size Threshold

- **< 200 lines:** ปกติ ใช้ได้
- **200-400 lines:** เริ่มยาว — พิจารณาแยก subcomponents
- **> 400 lines:** ต้องแยก — extract sections เป็น component แยก

ตัวอย่าง: `components/RegistrantsView.tsx` (53KB) — ต้อง refactor ในรอบหน้า

## Error Boundaries

- Root `_layout.tsx` มี `<ErrorBoundary>` wrap ทั้งแอปแล้ว
- Screen ที่ทำ async heavy หรือใช้ third-party library เสี่ยง crash → wrap เพิ่มได้
- ทุก ErrorBoundary ต้องมี `<ErrorFallback />` ที่แสดง LaoText + ปุ่ม retry

## Modal / Sheet

- ใช้ **`Modal`** จาก `react-native` หรือ **`expo-router` modal screen** สำหรับ full-screen
- Bottom sheet → ใช้ existing pattern ใน mts-app (เช่นใน wallet screens)

## Accessibility

- ทุก interactive element ต้องมี:
  - `accessibilityLabel` (Lao + EN if bilingual)
  - `accessibilityRole` (`"button"`, `"link"`, etc.)
  - `accessibilityHint` ถ้า action ไม่ obvious
- Touch target อย่างน้อย 44×44 pt

## Common Mistakes

❌ **ห้าม:**
```tsx
import { Text } from "react-native";              // ❌ ไม่ใช้ Lao font
<Text>{loading ? "..." : data?.[0]?.name}</Text>  // ❌ ไม่ใช้ Lao font + no skeleton
<ScrollView>{items.map(...)}</ScrollView>          // ❌ no virtualization
const styles = { container: { ... } };             // ❌ ไม่ใช้ StyleSheet.create
style={{ marginTop: 10, padding: 8 }}              // ❌ inline static style
```

✅ **ใช้:**
```tsx
import { LaoText as Text } from "@/components/LaoText";
<FlatList data={items} renderItem={...} keyExtractor={...} />
const styles = StyleSheet.create({ container: { ... } });
```
