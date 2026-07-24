# Claude Rules — mts-admin-v3

Best-practice rules สำหรับการพัฒนา mts-admin-v3 (Vite + React + Wouter + shadcn + Tailwind v4)

## Files

| Rule | สำหรับเมื่อ |
|---|---|
| [Project Overview](project-overview.md) | เริ่มต้น / อยากเข้าใจ scope + tech stack |
| [Vite + React Architecture](vite-react-architecture.md) | SPA bootstrap, code-splitting, build setup |
| [Wouter Routing](wouter-routing.md) | route patterns, protected routes, navigation |
| [Shadcn + Tailwind Standards](shadcn-tailwind-standards.md) | theme tokens, components, Tailwind v4 conventions |
| [API Conventions](api-conventions.md) | fetch patterns, TanStack Query, error handling |
| [TypeScript Standards](typescript-standards.md) | strict mode, types vs interfaces, generics |
| [Performance Guide](performance-guide.md) | code-splitting, memoization, bundle optimization |
| [Decisions (ADR)](decisions/README.md) | architectural decisions specific to mts-admin-v3 |

## When to read which file

- เริ่มต้น session ใหม่ → `project-overview.md`
- เพิ่ม page / route → `wouter-routing.md` + `vite-react-architecture.md`
- ทำ UI / form / modal → `shadcn-tailwind-standards.md`
- เรียก API → `api-conventions.md`
- Optimize performance → `performance-guide.md`
- ตัดสินใจ architecture → ตรวจ `decisions/` ว่ามี ADR ที่ตอบไหม

## Cross-Project

- API contract: ดู `mts-productions-v3/claude-rules/cross-project-conventions.md`
- Vibecode workflow: ดู `mts-productions-v3/claude-rules/vibecode-workflow.md`
- Context handoff: ดู `mts-productions-v3/claude-rules/context-handoff-protocol.md`
