# Claude Rules — mts-api-v3

Best-practice rules สำหรับการพัฒนา mts-api-v3 (Node.js + Express 5 + Drizzle ORM + Postgres)

⚠️ **v3 ≠ v2** — v3 ใช้ Node/Express/Drizzle, ไม่ใช่ Go/Echo/GORM ของ v2. อย่า apply Clean Architecture (4 layers) จาก v2 — v3 ใช้ service-oriented (3 layers)

## Files

| Rule | สำหรับเมื่อ |
|---|---|
| [Project Overview](project-overview.md) | เริ่มต้น / อยากเข้าใจ scope + tech stack |
| [Express Architecture](express-architecture.md) | Route → Controller → Service pattern, middlewares, error handling, app.ts setup |
| [Drizzle Database Rules](drizzle-database-rules.md) | schema patterns, migrations, audit fields, transactions, query patterns |
| [API Conventions](api-conventions.md) | REST patterns, response shape, Zod validation, error codes |
| [TypeScript Standards](typescript-standards.md) | strict mode, imports (`.js` extension!), types |
| [Security Guidelines](security-guidelines.md) | OWASP, input validation, secrets, auth, rate limiting |
| [Performance Guide](performance-guide.md) | connection pooling, indexing, caching, profiling |
| [AI/OCR Integration](ai-ocr-integration.md) | OpenAI SDK, OCR endpoints, AI tools |
| [External Integrations](external-integrations.md) | TAXRIS, BCEL, LAOFIDA patterns + node-cron schedulers |
| [Decisions (ADR)](decisions/README.md) | architectural decisions specific to mts-api-v3 |

## When to read which file

- เริ่มต้น session ใหม่ → `project-overview.md`
- เพิ่ม feature/endpoint → `express-architecture.md` + `api-conventions.md`
- ทำงานกับ DB → `drizzle-database-rules.md`
- Validate input → `api-conventions.md` (Zod section)
- AI/chatbot/OCR → `ai-ocr-integration.md`
- TAXRIS / BCEL / LAOFIDA → `external-integrations.md`
- Security review → `security-guidelines.md`
- Slow queries / high memory → `performance-guide.md`
- ตัดสินใจ architecture → ตรวจ `decisions/` ว่ามี ADR ที่ตอบไหม

## Cross-Project

- API contract for consumers (frontend): root `claude-rules/cross-project-conventions.md`
- Vibecode workflow: root `claude-rules/vibecode-workflow.md`
- Context handoff: root `claude-rules/context-handoff-protocol.md`
