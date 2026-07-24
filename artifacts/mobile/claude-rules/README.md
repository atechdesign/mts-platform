# Claude Rules — mts-app

Best-practice rules สำหรับ Expo React Native + mobile patterns

## Files

| Rule | สำหรับเมื่อ |
|---|---|
| [Project Overview](project-overview.md) | เริ่มต้น — 5-tab × 4-role matrix, design system, AI features |
| [Expo Architecture](expo-architecture.md) | expo-router file-based routing, route groups, `.native/.web` splits, _layout patterns, deep linking |
| [React Native Standards](react-native-standards.md) | component patterns, StyleSheet, props typing, SafeArea, KeyboardAware |
| [State Management](state-management.md) | เมื่อไหร่ใช้ Context vs TanStack Query vs AsyncStorage vs useState |
| [Data Layer](data-layer.md) | Drizzle ORM (server/), Zod schemas, `shared/schema.ts` contract |
| [Styling Standards](styling-standards.md) | glassmorphic theme, LinearGradient, dark/light, role colors, web insets |
| [i18n Bilingual](i18n-bilingual.md) | `useLanguage()` hook, `lo` flag, LaoText, Noto Sans Lao loading |
| [Role Architecture](role-architecture.md) | 5-tab × 4-role matrix detail, screen mappings, RBAC routing |
| [API Client Conventions](api-client-conventions.md) | `apiRequest()` usage, auth header, error handling, retry policy |
| [Performance Guide](performance-guide.md) | FlatList virtualization, Reanimated worklets, image, Hermes |

## When to Consult

| ทำงาน... | อ่าน... |
|---|---|
| สร้าง screen ใหม่ | expo-architecture + role-architecture |
| สร้าง component ใหม่ | react-native-standards + styling-standards |
| เพิ่ม global state | state-management |
| เรียก API | api-client-conventions |
| เพิ่มข้อความใหม่ | i18n-bilingual |
| optimize performance | performance-guide |
| แก้ schema / type | data-layer |
