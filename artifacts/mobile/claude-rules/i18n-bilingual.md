# i18n — Bilingual Lao/English

mts-app เป็น bilingual app — Lao (primary) + English (fallback)

## Core Pattern

ใช้ **`useLanguage()`** + `lo` flag — **ห้าม** ใช้ i18next / react-intl ใน mts-app (เลือกแบบ lightweight)

```tsx
import { useLanguage } from "@/lib/language-context";

export function MyComponent() {
  const { language } = useLanguage();
  const lo = language === "lo";

  return (
    <Text>{lo ? "ສະບາຍດີ" : "Hello"}</Text>
  );
}
```

**`lo` ย่อมาจาก `lao`** — flag boolean ที่ derive จาก `language === "lo"` — ใช้ทั่วทั้ง codebase

## Text Component (LaoText)

**สำคัญ:** ห้าม import `Text` จาก `react-native` ตรง — ใช้ `LaoText` แทน:

```tsx
import { LaoText as Text } from "@/components/LaoText";
```

`LaoText`:
- Auto-applies Noto Sans Lao font
- Patches RN Text globally ผ่าน `lib/lao-text-setup.ts` (side-effect import แรกใน root `_layout.tsx`)
- Theme-aware fallback color

> ⚠️ **Global patch caveat:** `lao-text-setup.ts` overrides React Native `Text.defaultProps` ตั้งแต่ module load. ถ้า third-party library ตัวไหน assign `Text.defaultProps` ของตัวเอง (rare แต่เกิดได้กับ chart / form libs ที่ทำ default styling), มันจะ overwrite Noto Sans Lao patch. เจอเคสแบบนี้:
> 1. Import library ก่อน `lao-text-setup.ts` (แต่ side-effect import ต้องเป็น import แรก — ดังนั้นเลี่ยงไม่ได้)
> 2. หรือ wrap library's text component ด้วย `<LaoText>` แทน
> 3. หรือ patch font กลับใน screen ที่ใช้ library นั้นๆ
> สังเกตได้จาก Lao characters แสดงเป็นกรอบสี่เหลี่ยม `□□□` ในบาง widget — นั่นคือ font fallback failed.

## Font Loading

ใน `app/_layout.tsx`:

```tsx
import {
  NotoSansLao_400Regular,
  NotoSansLao_500Medium,
  NotoSansLao_600SemiBold,
  NotoSansLao_700Bold,
} from "@expo-google-fonts/noto-sans-lao";

const [fontsLoaded] = useFonts({
  NotoSansLao_400Regular,
  NotoSansLao_500Medium,
  NotoSansLao_600SemiBold,
  NotoSansLao_700Bold,
});
```

Splash screen ซ่อนเมื่อ `fontsLoaded === true`

## Inline Translation Pattern

ใช้ ternary inline สำหรับ short strings:

```tsx
<Text>{lo ? "ໃບອະນຸຍາດ" : "Permit"}</Text>
<Text>{lo ? "ສ້າງໃໝ່" : "Create New"}</Text>
```

สำหรับ long content / structured content → ใช้ helper:

```tsx
const labels = {
  title: lo ? "ການຈັດການອະນຸຍາດ" : "Permit Management",
  subtitle: lo ? "ລາຍລະອຽດອະນຸຍາດທັງໝົດ" : "All permit details",
  cta: lo ? "ສ້າງໃໝ່" : "Create New",
};

<Text>{labels.title}</Text>
```

## Lao Text Tips

- **ໝວດໝູ່:** Lao characters ใช้ Unicode normalize NFC (Drizzle/Postgres default)
- **เครื่องหมายวรรค:** Lao ไม่มี space ระหว่างคำ — `wordBreak: "break-word"` (web), `flexWrap: "wrap"` ใน RN
- **ตัวเลข:** ใช้ Arabic numerals (0-9) ปกติ — ไม่ต้อง localize เป็น Lao numerals
- **วันที่:** format ผ่าน `date-fns` + locale `lo` หรือ `en-US`

## Language Switching

```tsx
import { useLanguage } from "@/lib/language-context";

const { language, setLanguage } = useLanguage();

<Pressable onPress={() => setLanguage(language === "lo" ? "en" : "lo")}>
  <Text>{language === "lo" ? "EN" : "ລາວ"}</Text>
</Pressable>
```

Language state persist ใน AsyncStorage ผ่าน `language-context`

## API Error Messages (i18n)

Server errors มี `code` (เช่น `VALIDATION_ERROR`). Client แปลง code → user-facing message:

```tsx
const errorMessages: Record<string, { lo: string; en: string }> = {
  VALIDATION_ERROR: { lo: "ຂໍ້ມູນບໍ່ຖືກຕ້ອງ", en: "Invalid input" },
  UNAUTHORIZED: { lo: "ກະລຸນາເຂົ້າສູ່ລະບົບ", en: "Please log in" },
  // ...
};

const msg = errorMessages[error.code]?.[language] ?? error.message;
```

ในอนาคต ถ้า message เยอะ → ย้ายเป็น JSON files แล้ว lazy-load (i18next pattern)

## Common Mistakes

❌ **ห้าม:**
```tsx
import { Text } from "react-native";           // ❌ Lao ไม่ render
<Text style={{ fontFamily: "Roboto" }}>...</Text>  // ❌ override Lao font
<Text>{i18n.t("hello")}</Text>                  // ❌ ไม่ใช้ i18next ในแอปนี้
<Text>Hello / ສະບາຍດີ</Text>                     // ❌ ห้าม hardcode ทั้ง 2 ภาษาในจอเดียวกัน
```

✅ **ใช้:**
```tsx
import { LaoText as Text } from "@/components/LaoText";
const { language } = useLanguage();
const lo = language === "lo";
<Text>{lo ? "ສະບາຍດີ" : "Hello"}</Text>
```
