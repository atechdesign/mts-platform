# Performance Guide

## Performance Targets

| Metric | Target |
|---|---|
| App cold start | < 2.5s (iOS), < 3.5s (Android) |
| Screen transition | < 300ms |
| FlatList scroll FPS | 55+ |
| Bundle size (release) | < 30MB (iOS), < 50MB (Android) |
| Reanimated worklet | run on UI thread |

## List Virtualization

### ใช้ FlatList, ห้าม ScrollView + .map()

```tsx
// ❌ slow — render ทุก item ทันที
<ScrollView>{items.map((item) => <Card key={item.id} item={item} />)}</ScrollView>

// ✅ virtualized
<FlatList
  data={items}
  renderItem={renderItem}
  keyExtractor={(item) => item.id}
/>
```

### Optimize FlatList

```tsx
<FlatList
  data={items}
  renderItem={renderItem}
  keyExtractor={(item) => item.id}
  // Performance props
  initialNumToRender={10}
  maxToRenderPerBatch={10}
  windowSize={5}
  removeClippedSubviews={true}    // Android only meaningful
  // Stable functions
  ItemSeparatorComponent={Separator}
  ListEmptyComponent={EmptyState}
/>
```

### renderItem ต้อง stable

```tsx
// ❌ inline arrow — recreates every render
<FlatList renderItem={({ item }) => <Card item={item} />} />

// ✅ extracted + useCallback
const renderItem = useCallback(({ item }) => <Card item={item} />, []);
<FlatList renderItem={renderItem} />
```

### Item Component ต้อง memo

```tsx
export const Card = React.memo(function Card({ item }: Props) {
  // ...
});
```

## Reanimated Worklets

Animations ที่ smooth ต้องรันบน **UI thread** ผ่าน `useSharedValue` + `useAnimatedStyle`:

```tsx
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";

const offset = useSharedValue(0);
const animatedStyle = useAnimatedStyle(() => ({
  transform: [{ translateX: offset.value }],
}));

const handlePress = () => {
  offset.value = withSpring(100);  // runs on UI thread
};

<Animated.View style={animatedStyle} />
```

ห้ามใช้ Animated.timing() เก่า (rn-animated v1) สำหรับ heavy animations — ใช้ reanimated v3 แทน

## Image Optimization

```tsx
// ❌ load full-size image ทุกที่
<Image source={{ uri }} style={{ width: 100, height: 100 }} />

// ✅ specify resize
<Image
  source={{ uri }}
  style={{ width: 100, height: 100 }}
  resizeMode="cover"
/>
```

สำหรับ image-heavy screens (gallery, list with thumbnails):
- ใช้ `expo-image` แทน RN Image (built-in caching + better performance)
- Pre-fetch important images: `Image.prefetch(uri)`
- Use `Image.getSize()` to know dimensions before render

## Heavy Re-renders

### Profile แบบ React DevTools

ถ้า screen รู้สึก slow → เปิด **React DevTools Profiler** เพื่อหา component ที่ re-render บ่อย

### Common Fixes
- **Move state down:** state ที่ใช้ใน 1 component ไม่ควรอยู่ใน parent
- **Memoize derived data:** `useMemo` สำหรับ filter/sort/transform
- **Split context:** ถ้า context value object ใหญ่ → แยกเป็น 2-3 contexts ตาม access pattern
- **`React.memo`** สำหรับ pure list items

### Context Optimization

```tsx
// ❌ ทุก consumer re-render เมื่อ value เปลี่ยน
<ExampleContext.Provider value={{ a, setA, b, setB }}>

// ✅ แยก stable + dynamic
<ActionsContext.Provider value={useMemo(() => ({ setA, setB }), [])}>
  <StateContext.Provider value={{ a, b }}>
```

## Hermes (Default ใน Expo SDK 54)

- Hermes JS engine on by default — ห้ามปิด
- ถ้ามี library ที่ require `Function.prototype.toString()` หรือ eval → ห้าม
- Hermes ใช้ less memory + faster startup

## AsyncStorage

- ห้าม `getItem` ใน render — ใส่ใน `useEffect`
- หลีกเลี่ยง `getItem` หลายตัวพร้อมกัน → ใช้ `multiGet`
- ถ้าข้อมูล > 6MB → ใช้ SQLite (drizzle-orm + expo-sqlite ในอนาคต)

## Network

- `apiRequest` มี timeout 30s default — ปรับด้วย `signal: AbortSignal.timeout(60000)` ถ้าต้องนาน
- Concurrent requests: `Promise.all([...])` — ห้าม sequential await ที่ไม่จำเป็น
- Cache: TanStack Query มี cache อยู่แล้ว — ไม่ต้องเพิ่ม layer

## Bundle Size

- ห้าม import library ทั้งก้อน: `import _ from "lodash"` → `import debounce from "lodash/debounce"`
- ห้าม import icon library ใหญ่: `import * as Icons from "@expo/vector-icons"` → import เฉพาะที่ใช้

## Production Checklist

ก่อน release:
- [ ] `expo prebuild --clean` test
- [ ] Run `eas build --profile production` — check bundle size
- [ ] Test on lowest-end target device (e.g., Android 9, 2GB RAM)
- [ ] Disable console.log via Babel plugin: `transform-remove-console`
- [ ] Verify Hermes ON ใน `app.json` (default)
- [ ] Check Lighthouse score on web export (90+ for all)

## Common Mistakes

❌ **ห้าม:**
- `setState` ใน render body (loop)
- `console.log` ใน production build
- Heavy computation ใน render — ใช้ `useMemo`
- Nested `ScrollView` + `FlatList` ทิศเดียวกัน → ใช้ `nestedScrollEnabled` หรือ ListHeaderComponent
- `import { entire-library } from "..."` — tree-shake-friendly imports
