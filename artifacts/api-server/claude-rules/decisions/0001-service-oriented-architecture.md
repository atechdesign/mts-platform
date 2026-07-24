# 0001. Service-Oriented Architecture (Not Clean Architecture)

**Date:** 2026-05-17
**Status:** Accepted

## Context

v2 mts-api ใช้ Clean Architecture (4 layers: domain → usecase → interfaces → infrastructure) ตามที่ Go community ชอบ.

v3 ปรับมาเป็น Node.js + Express + Drizzle. คำถาม: ใช้ pattern เดียวกัน (Clean Architecture) หรือไม่?

Factors:
- v3 codebase ปัจจุบัน implementation ใช้ pattern แบบ layered ง่าย (Route → Controller → Service → DB)
- v3 ส่วนใหญ่เป็น CRUD-heavy + integration logic (TAXRIS/BCEL/LAOFIDA)
- Business rules ไม่ซับซ้อนถึงต้อง domain layer แยก
- Drizzle ORM แตกต่างจาก GORM — schema เป็น code, ไม่ใช่ struct + methods
- Team familiarity: most devs prefer simple layered pattern in Node/Express world

## Decision

v3 mts-api-v3 ใช้ **Service-Oriented Layered Architecture (3 layers)**:

```
Router (Express)
  ↓
Controller (HTTP-aware: parse req, validate Zod, call service, format response)
  ↓
Service (business logic + DB queries via Drizzle)
  ↓
Drizzle ORM + Postgres
```

**Don't use:**
- Domain layer (`internal/domain/entity.go` style)
- Use case classes
- Repository pattern interfaces
- Manual dependency wiring

**Why:**
- Match existing v3 codebase (don't refactor working code)
- Simpler — fewer files per feature
- Faster onboarding — direct map: route file ↔ controller ↔ service
- Drizzle schemas are code-first → no need for entity-mapper layer
- Most operations are CRUD or integration — no complex domain rules

## Consequences

### Pros
- **Less code** — 3 files per feature (route, controller, service) vs 7+ in Clean
- **Faster onboarding** — TS devs in Node world expect this pattern
- **Drizzle-native** — schema file = data shape, no manual entity mapping
- **Easier refactoring** — no port/adapter inversion to maintain
- **Match existing v3 code** — consistent

### Cons
- **Less testable in isolation** — service depends on DB directly (no repository injection)
- **Business logic coupled with DB** — hard to swap DB
- **Domain rules in service** — can grow messy if domain becomes complex
- **No clear "core" vs "shell"** — every layer can do everything

### Mitigations
- For testing: use test DB (Postgres in Docker) — integration tests
- If service grows complex → extract pure functions into `src/lib/<feature>-logic.ts`
- For complex domain (e.g., concession workflow state machine) → consider extracting state machine logic to `lib/`
- Don't import Drizzle into route handlers (preserve controller boundary)

### What This Enables
- Fast feature development (Schema → Service → Controller → Route)
- Consistent codebase pattern
- Easy code review (small file count per feature)

### What This Forbids
- ❌ Importing Express types into "service" layer (keep services HTTP-agnostic where possible)
- ❌ Putting business logic in routes (delegate to controllers)
- ❌ Bypassing service layer — controllers ไม่ใช้ Drizzle ตรง (use service)
- ❌ Adding Clean Architecture / Hexagonal abstractions retroactively without consensus

## Alternatives considered

- **Clean Architecture (4 layers)** — rejected: over-engineered สำหรับ CRUD-heavy app, ไม่ match existing code
- **Hexagonal / Ports & Adapters** — rejected: ทำให้ Drizzle ต้อง wrap ใน repository — เสีย type-inference benefit
- **NestJS (DI container + decorators)** — rejected: heavy framework, learning curve, slower dev iteration
- **No layers (all in route file)** — rejected: รวมทุกอย่างใน 1 file ทำให้ scaffold/review ยาก, ไม่ scalable
- **Repository pattern only (no service)** — rejected: business logic ต้องไปอยู่ใน controller → controllers ใหญ่เกิน

## Notes

- v2 ADRs ของ Go (Clean Architecture rules) **ไม่ apply** ที่นี่
- ถ้า business rules ของ feature ใดซับซ้อนพอ — extract domain logic to `src/lib/<feature>-logic.ts` (pure functions), service เรียกใช้
- For state machines / workflow engines (concession application flow) — consider XState หรือ custom pattern แยก
