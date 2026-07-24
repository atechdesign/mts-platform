# Decision Log (ADR) — mts-api-v3

> Project-specific architectural decisions. Cross-project ADRs (เช่น tech stack shift) อยู่ที่ root.

## Active ADRs

| # | Title | Date | Status |
|---|---|---|---|
| [0001](0001-service-oriented-architecture.md) | Service-Oriented Architecture (Not Clean Architecture) | 2026-05-17 | Accepted |

## Format

```markdown
# NNNN. <Title>

**Date:** YYYY-MM-DD
**Status:** Accepted | Superseded by NNNN | Deprecated

## Context
<situation, problem, constraints>

## Decision
<choice — 1-2 sentences>

## Consequences
- Pros: ...
- Cons: ...

## Alternatives considered
- <option B> — why rejected
```

## When to Write

✅ Yes:
- Architecture pattern (layered vs Clean vs Hexagonal)
- ORM choice (Drizzle vs Prisma vs TypeORM)
- Auth strategy (JWT vs sessions, cookie vs Bearer)
- File upload strategy (multer disk vs S3 stream)
- Caching layer (in-memory vs Redis)
- Migration strategy (push vs generate)

❌ No:
- Bug fix
- Variable naming
- Single function rewrite
- Library minor version upgrade

## Cross-Project ADRs

ดู root `claude-rules/decisions/`:
- 0001 — Vibecode Tracking System
- 0002 — Multi-Agent Compatibility
- 0003 — v3 Tech Stack Shift (Go → Node)
- 0004 — Context Handoff via Journal
