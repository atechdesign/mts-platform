# AI / OCR Integration — mts-api-v3

## Overview

v3 มี AI features หลายตัว:
- **AI Chatbot** — chat ผ่าน OpenAI (gpt-4o-mini)
- **AI Knowledge Base** — RAG / knowledge retrieval
- **AI OCR Extract** — extract structured data จาก document
- **AI Tools** — utility functions ผ่าน OpenAI tool/function calling
- **OCR Screenshot** — screenshot OCR

## OpenAI SDK Setup

### Install
```bash
# Already in deps
pnpm add openai
```

### Client
```typescript
// src/lib/openai-client.ts (suggested — create if needed)
import OpenAI from "openai";

export const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,   // optional — for proxy/Azure
});
```

⚠️ Verify `src/routes/ai-chat.ts` ว่าใช้ shared client หรือ inline ใน route

### Env vars
```bash
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1   # or proxy
AI_MODEL=gpt-4o-mini                                          # default model
AI_SITE_URL=https://mts.example.la
AI_SITE_NAME=MTS Productions
```

## Chat Pattern (`/api/ai-chat`)

```typescript
// src/routes/ai-chat.ts
import { Router } from "express";
import { openai } from "../lib/openai-client.js";

const router = Router();

router.post("/ai-chat", async (req, res) => {
  const { messages, model = process.env.AI_MODEL ?? "gpt-4o-mini" } = req.body;

  // Validate
  // ... Zod schema for messages array

  const completion = await openai.chat.completions.create({
    model,
    messages,
    max_tokens: 2000,
    temperature: 0.7,
  });

  res.json({
    content: completion.choices[0]?.message?.content ?? "",
    usage: completion.usage,
  });
});

export default router;
```

### Streaming (advanced)

```typescript
router.post("/ai-chat/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");

  const stream = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: req.body.messages,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || "";
    if (content) res.write(`data: ${JSON.stringify({ content })}\n\n`);
  }

  res.write("data: [DONE]\n\n");
  res.end();
});
```

## OCR Pattern (`/api/ai-ocr-extract`)

Pattern: send image/PDF → OpenAI vision model → return structured JSON

```typescript
router.post("/ai-ocr-extract", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "VALIDATION_ERROR", message: "File required" });

  const imageBase64 = await fs.readFile(req.file.path, "base64");
  const mimeType = req.file.mimetype;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",   // vision-capable
    messages: [
      {
        role: "system",
        content: "Extract structured data from the document. Return JSON only.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Extract: company_name, registration_number, address, ..." },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
        ],
      },
    ],
    response_format: { type: "json_object" },
  });

  const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
  res.json(parsed);
});
```

⚠️ `response_format: { type: "json_object" }` requires "Use JSON" in system prompt

## Function Calling (Tools) Pattern (`/api/ai-tools`)

```typescript
const tools = [
  {
    type: "function" as const,
    function: {
      name: "get_company_by_name",
      description: "Get company info by name",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
        },
        required: ["name"],
      },
    },
  },
];

const completion = await openai.chat.completions.create({
  model: "gpt-4o-mini",
  messages,
  tools,
  tool_choice: "auto",
});

const toolCalls = completion.choices[0]?.message?.tool_calls;
if (toolCalls?.length) {
  for (const call of toolCalls) {
    const args = JSON.parse(call.function.arguments);
    if (call.function.name === "get_company_by_name") {
      const result = await companiesService.findByName(args.name);
      // ... append tool message back to conversation, call again
    }
  }
}
```

## Knowledge Base Pattern (`/api/ai-knowledge`)

ใช้ RAG (Retrieval Augmented Generation):
1. **Index documents** → embeddings → store in DB (pgvector หรือ jsonb array)
2. **Query** → embed question → similarity search → fetch top-k → pass to GPT as context

```typescript
// Embed
const embedding = await openai.embeddings.create({
  model: "text-embedding-3-small",
  input: text,
});
const vector = embedding.data[0].embedding;   // number[]

// Store
await db.insert(knowledgeChunksTable).values({
  content: text,
  embedding: vector,   // pgvector column
  metadata: { source: "..." },
});

// Search (using pgvector)
const results = await db.execute(sql`
  SELECT content, embedding <-> ${queryVector}::vector AS distance
  FROM knowledge_chunks
  ORDER BY distance ASC
  LIMIT 5
`);
```

⚠️ ต้องติดตั้ง pgvector extension ใน Postgres + use jsonb fallback ถ้าไม่มี

## Cost Optimization

### Use cheap models when possible
- `gpt-4o-mini` for chat, simple OCR — ~$0.15/M input
- `gpt-4o` only for complex vision / reasoning — ~$2.50/M input
- `text-embedding-3-small` for embeddings — ~$0.02/M

### Cache responses
- Identical queries → cache (Redis or in-memory)
- Embeddings → cache + reuse

### Limit tokens
- `max_tokens` in completion calls (don't let model ramble)
- Truncate long input messages

### Rate limit per user
```typescript
const aiLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,   // 10 AI calls per minute per user
  keyGenerator: (req) => req.user?.id ?? req.ip,
});
app.use("/api/ai-chat", aiLimiter);
```

## Error Handling

```typescript
try {
  const completion = await openai.chat.completions.create({...});
  res.json({ content: completion.choices[0]?.message?.content });
} catch (err: unknown) {
  if (err instanceof OpenAI.APIError) {
    return res.status(502).json({
      error: "AI_SERVICE_ERROR",
      message: err.message,
    });
  }
  throw err;
}
```

OpenAI errors:
- `401` → API key invalid
- `429` → rate limit
- `500/503` → OpenAI downtime
- `400` → invalid request (model name, params)

## Security

### Don't expose API key
- Never include in response
- Never log full request (truncate messages)
- Don't pass user input as `system` prompt (prompt injection risk)

### Sanitize user input
```typescript
// Strip control chars, limit length
const sanitized = userInput.replace(/[\x00-\x1F\x7F]/g, "").slice(0, 4000);
```

### Don't trust AI output
- Validate AI-generated JSON with Zod
- Don't `eval()` AI suggestions
- Treat AI output as user input (sanitize, escape HTML in display)

## OCR — Local (tesseract.js)

`tesseract.js` already in deps (used client-side ใน mts-admin-v3). Server-side ใช้ได้:

```typescript
import { createWorker } from "tesseract.js";

const worker = await createWorker("eng+lao");
const result = await worker.recognize(filePath);
console.log(result.data.text);
await worker.terminate();
```

⚠️ Tesseract download languages (~10MB each) — slow first time. ถ้า heavy use → ใช้ OpenAI vision แทน (faster, more accurate)

## Reference Files

- Chat: `src/routes/ai-chat.ts`
- Knowledge: `src/routes/ai-knowledge.ts`
- OCR (AI): `src/routes/ai-ocr-extract.ts`
- OCR (screenshot): `src/routes/ocr-screenshot.ts`
- Tools: `src/routes/ai-tools.ts`

## Anti-Patterns

❌ **อย่าทำ:**
- Pass user input direct as system prompt (prompt injection)
- Don't `max_tokens` limit (cost runaway)
- Log full prompts/responses with PII
- Use gpt-4o for every call (cost)
- Hardcode model name (use env var)
- Skip Zod validate AI-returned JSON
- Block API requests waiting for slow AI calls (use queue/background)

✅ **ทำ:**
- Cheap model first, escalate to expensive only if needed
- Cache identical queries
- Streaming for chat UX (faster perceived response)
- Rate limit AI endpoints per user
- Validate AI output with Zod
- Sanitize user input before passing to AI
- Log token usage for cost tracking
