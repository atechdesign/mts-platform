# Decision Log (ADR) — mts-admin-v3

> Project-specific architectural decisions. Cross-project ADRs อยู่ที่ root.

## Active ADRs

| # | Title | Date | Status |
|---|---|---|---|
| [0001](0001-page-naming-convention.md) | Page Naming Convention — `<Name>Page.tsx` | 2026-05-17 | Accepted |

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
- Choose framework version (e.g., React 19 vs 18)
- Routing library (Wouter vs React Router)
- State management strategy (Context + Query vs Redux)
- Folder structure conventions
- Build config decisions

❌ No:
- Bug fix
- Variable naming
- Style of single component
