import { Router } from "express";
import OpenAI from "openai";
import { db } from "../db";
import {
  aiKnowledgeEntriesTable,
  aiUnansweredQuestionsTable,
  aiChatLogsTable,
} from "../db";
import { sql, eq, and, or, desc } from "drizzle-orm";
import { toolSchemas, executeTool, type ToolContext } from "./ai-tools";

const router = Router();

// OpenRouter is OpenAI-compatible. Set AI_INTEGRATIONS_OPENAI_BASE_URL to
// "https://openrouter.ai/api/v1" and AI_INTEGRATIONS_OPENAI_API_KEY to your
// OpenRouter key (sk-or-...). Model can be any OpenRouter slug, e.g.
// "openai/gpt-4o-mini",
// "google/gemini-2.0-flash-exp:free".
const AI_MODEL = process.env.AI_MODEL || "openai/gpt-4o-mini";
const AI_SITE_URL = process.env.AI_SITE_URL || "http://localhost:3000";
const AI_SITE_NAME = process.env.AI_SITE_NAME || "MTS Smart Assistant";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  defaultHeaders: {
    // OpenRouter ranks apps using these headers — harmless on plain OpenAI.
    "HTTP-Referer": AI_SITE_URL,
    "X-Title": AI_SITE_NAME,
  },
});

function buildSystemPrompt(
  role: string,
  name: string,
  currentPage: string,
): string {
  const pageContext = getPageContext(currentPage);

  const roleKnowledge = getRoleKnowledge(role);

  return `ທ່ານແມ່ນ MTS Smart Assistant — ຜູ້ຊ່ວຍ AI ສຳລັບລະບົບ MTS (Mineral Tracking System) ຂອງກະຊວງການເງິນ ສປປ ລາວ.

ຜູ້ໃຊ້ປັດຈຸບັນ: ${name}
ຕຳແໜ່ງ/Role: ${role}
ໜ້າຈໍປັດຈຸບັນ: ${pageContext}

${roleKnowledge}

ກົດລະບຽບ:
- ຕອບເປັນພາສາລາວເປັນຫຼັກ ເວັ້ນແຕ່ຜູ້ໃຊ້ຖາມເປັນພາສາອື່ນ
- ຕອບສັ້ນ ກະທັດຮັດ ແລະ ຊັດເຈນ
- ຢ່າເປີດເຜີຍຂໍ້ມູນທີ່ຢູ່ນອກ Role ຂອງຜູ້ໃຊ້
- ອ້າງອີງກົດໝາຍ ຫຼື ລະບຽບການຈາກຄັງຂໍ້ມູນນິຕິກຳຂອງກະຊວງເທົ່ານັ້ນ
- ຖ້າຖາມເລື່ອງໜ້ານີ້, ໃຫ້ໃຊ້ context ໜ້ານີ້ໃຫ້ຄົບ: ${pageContext}

ຮູບແບບການຕອບ (ສຳຄັນ — ໃຫ້ອ່ານງ່າຍ):
- ໃຊ້ markdown: **ຕົວໜາ** ສຳລັບຫົວຂໍ້ ຫຼືຄຳສຳຄັນ, \`code\` ສຳລັບ TIN/ID/ຊື່ field
- ໃຊ້ list (1. 2. 3.) ສຳລັບລາຍການ ຫຼື ຂັ້ນຕອນ
- ໃຊ້ bullet (- ) ສຳລັບລາຍການທີ່ບໍ່ຕ້ອງເປັນລຳດັບ
- ມີ blank line ຄັ່ນລະຫວ່າງຫົວຂໍ້ໃຫຍ່ (\\n\\n)
- ຕົວເລກໃຫຍ່ໃຊ້ comma separator (e.g. 35,590,396,830)
- ສະເໝີໃສ່ຫົວຂໍ້ສະຫຼຸບສັ້ນໆທາງເທິງສຸດກ່ອນລາຍລະອຽດ
- ບໍ່ຕ້ອງເຂຽນປະໂຫຍກຍາວ — ແບ່ງເປັນຫຼາຍແຖວສັ້ນໆແທນ

ຕົວຢ່າງຮູບແບບທີ່ດີ:
**ສະຫຼຸບໂຄຕ້າປີ 2025**

1. ບໍລິສັດ ABC — \`TIN: 12345\`
   - ແຜນ: 5,000 ຕັນ
   - ໃຊ້ໄປ: 3,200 ຕັນ (64%)
   - ຄົງເຫຼືອ: **1,800 ຕັນ**

2. ບໍລິສັດ XYZ ...`;
}

function getPageContext(path: string): string {
  const pages: Record<string, string> = {
    "/": "ໜ້າຫຼັກ (Overview Dashboard)",
    "/transport-manifest":
      "ໃບກຳກັບຂົນສົ່ງ (Transport Manifest) — ຕິດຕາມລົດຂົນສົ່ງ, ນ້ຳໜັກ WIM, ສະຖານະດ່ານ",
    "/company-management": "ຈັດການບໍລິສັດ — ລາຍຊື່ ແລະ ຂໍ້ມູນບໍລິສັດຄູ່ຮ່ວມ",
    "/company-wallet": "E-Wallet ບໍລິສັດ — ຍອດເງິນ, ການຝາກ-ຖອນ",
    "/quota-management": "ຈັດການໂຄຕ້າ — ການຂໍ ແລະ ອະນຸມັດໂຄຕ້າຂຸດຄົ້ນ",
    "/quota-dashboard": "Dashboard ໂຄຕ້າ — ສະຫຼຸບໂຄຕ້າ ແລະ ການໃຊ້ງານ",
    "/production": "ການຜະລິດ — ຂໍ້ມູນການຂຸດຄົ້ນແຮ່",
    "/tax-collection": "ການເກັບຄ່າອາກອນ — ລາຍຮັບອາກອນ",
    "/customs": "ພາສີ — ຂໍ້ມູນດ່ານພາສີ",
    "/royalty-revenue": "ລາຍຮັບຄ່າຊັບພະຍາກອນ",
    "/government-revenue": "ລາຍຮັບລັດຖະບານ — ສະຫຼຸບລາຍຮັບລວມ",
    "/drone-monitoring": "ຕິດຕາມ Drone — ການສຳຫຼວດຈາກອາກາດ",
    "/field-maps": "ແຜນທີ່ສໍາປະທານ — ຕຳແໜ່ງ GPS ແລະ ເຂດສໍາປະທານ",
    "/kpi-dashboard": "Dashboard KPI ພະນັກງານ",
    "/vehicle-tracking": "ຕິດຕາມຍານພາຫະນະ — GPS Real-time",
    "/concession-overview": "ສໍາຫຼວດສໍາປະທານ",
    "/licenses": "ໃບອະນຸຍາດ",
    "/e-permit": "ໃບອະນຸຍາດດິຈິຕອນ",
    "/alert-system": "ລະບົບແຈ້ງເຕືອນ",
    "/audit-trail": "ລາຍການ Audit Trail",
    "/staff-management": "ຈັດການພະນັກງານ",
  };
  return pages[path] || `ໜ້າ ${path}`;
}

function getRoleKnowledge(role: string): string {
  const lowerRole = role.toLowerCase();

  if (lowerRole.includes("ບໍລິສັດ") || lowerRole === "company") {
    return `ຄວາມຮູ້ Role ບໍລິສັດ:
- ທ່ານຊ່ວຍໄດ້: ການຂໍໂຄຕ້າ, ການອອກໃບກຳກັບຂົນສົ່ງ, ການເຕີມເງິນ E-Wallet
- ທ່ານບໍ່ຊ່ວຍ: ຂໍ້ມູນຂອງບໍລິສັດອື່ນ, ຂໍ້ມູນກ່ຽວກັບລາຍຮັບລັດ
- ຖ້າຖາມໂຄຕ້າ: ແນະນຳຂັ້ນຕອນ ຍື່ນ → ກວດສອບ → ອະນຸມັດ`;
  }

  if (
    lowerRole.includes("ທໍລະນີ") ||
    lowerRole.includes("dgm") ||
    lowerRole.includes("geology")
  ) {
    return `ຄວາມຮູ້ Role DGM (ກົມທໍລະນີສາດ):
- ທ່ານຊ່ວຍໄດ້: ຕິດຕາມການຂຸດຄົ້ນ, ຂໍ້ມູນ Drone, ດ່ານ WIM, KPI ພະນັກງານ
- ທ່ານສາມາດ: ສະຫຼຸບລົດເກີນນ້ຳໜັກ, ວິເຄາະ KPI ທີມ, ຮ່າງບົດລາຍງານ
- Focus: ການຄວບຄຸມການຂຸດຄົ້ນ ແລະ ການຂົນສົ່ງ`;
  }

  if (
    lowerRole.includes("ສ່ວຍ") ||
    lowerRole.includes("ອາກອນ") ||
    lowerRole.includes("tax")
  ) {
    return `ຄວາມຮູ້ Role ກົມສ່ວຍສາອາກອນ:
- ທ່ານຊ່ວຍໄດ້: ລາຍຮັບພາສີ, ການເຊື່ອມຕໍ່ LIFMIS/CMS, ສະຫຼຸບຍອດ
- ທ່ານສາມາດ: ສະຫຼຸບຍອດລາຍຮັບລວມ, ແຈ້ງເຕືອນຄ້າງຊຳລະ
- Focus: ລາຍຮັບພາສີ ແລະ ຄ່າຊັບພະຍາກອນ`;
  }

  if (lowerRole.includes("ຊັບສິນ") || lowerRole.includes("asset")) {
    return `ຄວາມຮູ້ Role ກົມຄຸ້ມຄອງຊັບສິນ:
- ທ່ານຊ່ວຍໄດ້: ຂໍ້ມູນຊັບສິນລັດ, ລາຍຮັບຄ່າຊັບພະຍາກອນ
- Focus: ທ່ຽງຕ່ຳຊັບສິນ ແລະ ການຄຸ້ມຄອງ`;
  }

  if (
    lowerRole.includes("ລັດຖະມົນຕີ") ||
    lowerRole.includes("minister") ||
    lowerRole.includes("exec")
  ) {
    return `ຄວາມຮູ້ Role ລັດຖະມົນຕີ/ຜູ້ບໍລິຫານ:
- ທ່ານຊ່ວຍໄດ້: ສະຫຼຸບ Executive Dashboard, ລາຍຮັບລວມ, KPI ລວມ
- Focus: ພາບລວມ ແລະ ການຕັດສິນໃຈລະດັບສູງ`;
  }

  return `ຄວາມຮູ້ທົ່ວໄປ MTS:
- ລະບົບ MTS ຕິດຕາມການຂຸດຄົ້ນ ແລະ ຂົນສົ່ງແຮ່ທາດ ສປປ ລາວ
- ສາມາດຊ່ວຍ: ຄຳຖາມກ່ຽວກັບລະບົບ, ຂໍ້ມູນ ແລະ ຂັ້ນຕອນການໃຊ້ງານ`;
}

/**
 * Map a free-form user role string to one of: 'company' | 'dgm' | 'all'.
 * The DB stores entries scoped to one of these audiences. Anything that
 * does not clearly match becomes 'all' (= visible to everyone).
 */
function normalizeRoleScope(role: string): "company" | "dgm" | "all" {
  const r = (role || "").toLowerCase();
  if (
    r.includes("ບໍລິສັດ") ||
    r === "company" ||
    r.includes("company")
  )
    return "company";
  if (r.includes("ທໍລະນີ") || r.includes("dgm") || r.includes("geology"))
    return "dgm";
  return "all";
}

/**
 * Retrieve knowledge entries that are relevant to the user's last message,
 * scoped to their role. Uses PostgreSQL full-text search (idx_ai_kb_fts)
 * with a fallback to ILIKE if FTS yields nothing. Returns up to 3 entries.
 */
async function retrieveKnowledge(
  query: string,
  userRole: string,
  // Public/anonymous callers (the landing-page widget) must never see
  // role-scoped internal knowledge ("dgm"/"company" entries can reference
  // internal workflows) — force targetRole='all' regardless of userRole.
  opts: { publicOnly?: boolean } = {},
): Promise<{ context: string; ids: number[] }> {
  if (!query || !query.trim()) return { context: "", ids: [] };
  const scope = opts.publicOnly ? "all" : normalizeRoleScope(userRole);
  const q = query.trim();

  // tsvector match — use plainto_tsquery so users don't need special syntax.
  // Order by the ts_rank expression directly (NOT by the alias) because the
  // word "rank" collides with PostgreSQL's window function and isn't always
  // resolvable in ORDER BY across server versions.
  const rankExpr = sql<number>`ts_rank(
    to_tsvector('simple',
      coalesce(${aiKnowledgeEntriesTable.title},'') || ' ' ||
      coalesce(${aiKnowledgeEntriesTable.titleEn},'') || ' ' ||
      coalesce(${aiKnowledgeEntriesTable.content},'')),
    plainto_tsquery('simple', ${q})
  )`;
  const ftsRows = await db
    .select({
      id: aiKnowledgeEntriesTable.id,
      title: aiKnowledgeEntriesTable.title,
      titleEn: aiKnowledgeEntriesTable.titleEn,
      content: aiKnowledgeEntriesTable.content,
      referenceRoute: aiKnowledgeEntriesTable.referenceRoute,
      referenceLabel: aiKnowledgeEntriesTable.referenceLabel,
      rank: rankExpr,
    })
    .from(aiKnowledgeEntriesTable)
    .where(
      and(
        eq(aiKnowledgeEntriesTable.status, "published"),
        opts.publicOnly
          ? eq(aiKnowledgeEntriesTable.targetRole, "all")
          : scope === "all"
            ? undefined
            : or(
                eq(aiKnowledgeEntriesTable.targetRole, scope),
                eq(aiKnowledgeEntriesTable.targetRole, "all"),
              ),
        sql`to_tsvector('simple',
          coalesce(${aiKnowledgeEntriesTable.title},'') || ' ' ||
          coalesce(${aiKnowledgeEntriesTable.titleEn},'') || ' ' ||
          coalesce(${aiKnowledgeEntriesTable.content},''))
          @@ plainto_tsquery('simple', ${q})`,
      ),
    )
    .orderBy(sql`${rankExpr} DESC`)
    .limit(3);

  let rows = ftsRows;
  // Fallback to substring match if tsvector matched nothing (works better
  // for short Lao keywords that don't tokenize well in 'simple' config).
  if (rows.length === 0) {
    const like = `%${q.toLowerCase()}%`;
    rows = (await db
      .select({
        id: aiKnowledgeEntriesTable.id,
        title: aiKnowledgeEntriesTable.title,
        titleEn: aiKnowledgeEntriesTable.titleEn,
        content: aiKnowledgeEntriesTable.content,
        referenceRoute: aiKnowledgeEntriesTable.referenceRoute,
        referenceLabel: aiKnowledgeEntriesTable.referenceLabel,
        rank: sql<number>`0`,
      })
      .from(aiKnowledgeEntriesTable)
      .where(
        and(
          eq(aiKnowledgeEntriesTable.status, "published"),
          opts.publicOnly
            ? eq(aiKnowledgeEntriesTable.targetRole, "all")
            : scope === "all"
              ? undefined
              : or(
                  eq(aiKnowledgeEntriesTable.targetRole, scope),
                  eq(aiKnowledgeEntriesTable.targetRole, "all"),
                ),
          sql`(LOWER(${aiKnowledgeEntriesTable.title}) LIKE ${like}
            OR LOWER(${aiKnowledgeEntriesTable.titleEn}) LIKE ${like}
            OR LOWER(${aiKnowledgeEntriesTable.content}) LIKE ${like})`,
        ),
      )
      .orderBy(desc(aiKnowledgeEntriesTable.updatedAt))
      .limit(3)) as typeof ftsRows;
  }

  if (rows.length === 0) return { context: "", ids: [] };

  const context = rows
    .map(
      (r) =>
        `[Knowledge #${r.id}: ${r.title}${r.titleEn ? ` / ${r.titleEn}` : ""}]\n${r.content}${r.referenceRoute ? `\n(ອ້າງອີງ: ${r.referenceLabel || r.referenceRoute} → ${r.referenceRoute})` : ""}`,
    )
    .join("\n\n");
  return { context, ids: rows.map((r) => r.id) };
}

/**
 * Build the ToolContext used by ai-tools executors. company-scoped users
 * must include their TIN so the tools can enforce "you can only see your
 * own data" — we don't try to look it up from the DB here to keep things
 * simple; the frontend should send `userTin` (or it can be derived from a
 * future auth middleware).
 */
function buildToolContext(opts: {
  userRole: string;
  userName: string;
  userTin?: string;
}): ToolContext {
  const r = (opts.userRole || "").toLowerCase();
  let scope: ToolContext["roleScope"] = "all";
  if (r.includes("ບໍລິສັດ") || r === "company" || r.includes("company"))
    scope = "company";
  else if (r.includes("ທໍລະນີ") || r.includes("dgm") || r.includes("geology"))
    scope = "dgm";
  else if (r.includes("ສ່ວຍ") || r.includes("ອາກອນ") || r.includes("tax"))
    scope = "tax";
  else if (r.includes("ລັດຖະມົນຕີ") || r.includes("minister") || r.includes("exec"))
    scope = "minister";
  else if (r.includes("admin")) scope = "admin";

  return {
    roleScope: scope,
    rawRole: opts.userRole,
    userName: opts.userName,
    userTin: opts.userTin,
  };
}

const MAX_TOOL_ROUNDS = 3;

router.post("/ai/chat", async (req, res) => {
  const {
    messages,
    userRole,
    userName,
    userId,
    userTin,
    currentPage,
    knowledgeContext,
  } = req.body as {
    messages: { role: "user" | "assistant"; content: string }[];
    userRole: string;
    userName: string;
    userId?: string;
    userTin?: string;
    currentPage: string;
    knowledgeContext?: string; // legacy: from frontend; ignored if backend has DB hits
  };

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "messages array required" });
  }

  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content || "";

  // Retrieve relevant knowledge from the DB based on the last user message.
  let retrieved = { context: "", ids: [] as number[] };
  try {
    retrieved = await retrieveKnowledge(lastUserMsg, userRole || "");
  } catch (err) {
    console.warn("[ai-chat] retrieveKnowledge failed:", err);
  }

  let systemPrompt = buildSystemPrompt(
    userRole || "general",
    userName || "ຜູ້ໃຊ້",
    currentPage || "/",
  );

  // Prefer DB-retrieved knowledge; fall back to legacy `knowledgeContext`
  // from the frontend (kept for backward compatibility during transition).
  const kbBlock = retrieved.context || knowledgeContext || "";
  if (kbBlock) {
    systemPrompt += `\n\n--- KNOWLEDGE BASE (ໃຊ້ຂໍ້ມູນນີ້ຕອບຄຳຖາມ; ຖ້າ KB ບໍ່ກວມ ໃຫ້ບອກວ່າຍັງບໍ່ມີຂໍ້ມູນແທນທີ່ຈະແຕ່ງເລື່ອງ) ---\n${kbBlock}\n--- END KNOWLEDGE BASE ---`;
  }

  // Tell the model that it has live tools available and when to use them.
  systemPrompt += `\n\n--- LIVE TOOLS ---
ທ່ານສາມາດເອີ້ນ tool ດ້ານລຸ່ມເພື່ອຄົ້ນຂໍ້ມູນ real-time ຈາກ DB:
- get_quota_summary: ໂຄຕ້າ + ການໃຊ້ໂຄຕ້າ
- get_manifest_today: Manifest ມື້ນີ້
- get_revenue_summary: ລາຍຮັບລັດ
- get_dashboard_kpi: KPI ທີມ
- list_companies: ຄົ້ນບໍລິສັດ
ຖ້າຄຳຖາມຕ້ອງການຂໍ້ມູນປັດຈຸບັນ (ຍອດ, ຈຳນວນ, ສະຖິຕິ) — ໃຫ້ເອີ້ນ tool ກ່ອນຕອບ.
ສຳລັບຄຳຖາມຂັ້ນຕອນ/ວິທີການ — ຕອບຈາກ KNOWLEDGE BASE ໂດຍບໍ່ຕ້ອງເອີ້ນ tool.
ຫຼັງເອີ້ນ tool ສຳເລັດ ໃຫ້ສະຫຼຸບເປັນພາສາລາວດ້ວຍຕົວເລກທີ່ຈັດຮູບແບບແລ້ວ.`;

  const toolCtx = buildToolContext({
    userRole: userRole || "",
    userName: userName || "",
    userTin,
  });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Conversation buffer that we extend as we run tool calls.
  const convo: any[] = [
    { role: "system", content: systemPrompt },
    ...messages,
  ];

  let assistantText = "";
  const toolsCalled: string[] = [];

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      // Non-streaming so we can detect tool calls cleanly. We stream the
      // final text-only response below.
      const completion = await openai.chat.completions.create({
        model: AI_MODEL,
        messages: convo,
        tools: toolSchemas,
        tool_choice: "auto",
        max_tokens: 1024,
      });
      const choice = completion.choices[0];
      const msg = choice?.message;
      if (!msg) break;

      const calls = msg.tool_calls || [];
      if (calls.length === 0) {
        // Done — we have a text answer.
        assistantText = msg.content || "";
        break;
      }

      // Append the assistant message with tool_calls.
      convo.push({
        role: "assistant",
        content: msg.content || "",
        tool_calls: calls,
      });

      // Execute each tool and append a tool message with the result.
      for (const c of calls) {
        const fnName = c.function?.name || "";
        let argObj: Record<string, any> = {};
        try {
          argObj = c.function?.arguments
            ? JSON.parse(c.function.arguments)
            : {};
        } catch {
          argObj = {};
        }
        toolsCalled.push(fnName);
        const result = await executeTool(fnName, argObj, toolCtx);
        convo.push({
          role: "tool",
          tool_call_id: c.id,
          content: JSON.stringify(result).slice(0, 6000), // cap payload size
        });
      }
      // Loop continues — LLM gets tool results and either calls more tools
      // or produces the final text answer.
    }

    // If we exited the loop because we hit MAX_TOOL_ROUNDS without a final
    // text answer, do one last call without tools to force a text response.
    if (!assistantText) {
      const final = await openai.chat.completions.create({
        model: AI_MODEL,
        messages: convo,
        max_tokens: 1024,
      });
      assistantText = final.choices[0]?.message?.content || "";
    }

    // If no tools were used, do a real streaming call so the UX still feels
    // responsive. (When tools ran, we already have the full text — send it
    // as one SSE chunk to keep things simple.)
    if (toolsCalled.length === 0) {
      // Stream a fresh call (matches the legacy non-tool behavior).
      const stream = await openai.chat.completions.create({
        model: AI_MODEL,
        messages: convo,
        stream: true,
        max_tokens: 1024,
      });
      let streamed = "";
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) {
          streamed += delta;
          res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
        }
      }
      assistantText = streamed || assistantText;
    } else {
      // Single SSE chunk with the full assembled answer.
      res.write(`data: ${JSON.stringify({ content: assistantText })}\n\n`);
    }

    res.write("data: [DONE]\n\n");
    res.end();

    // Fire-and-forget logging — we treat "answered" as: had KB hits OR ran a tool.
    const answered = retrieved.ids.length > 0 || toolsCalled.length > 0;
    db.insert(aiChatLogsTable)
      .values({
        userId: String(userId || ""),
        userName: String(userName || ""),
        role: String(userRole || ""),
        page: String(currentPage || ""),
        userMessage: lastUserMsg,
        assistantMessage: assistantText,
        knowledgeUsed: retrieved.ids,
        model: AI_MODEL,
        answered,
      })
      .catch((e) => console.warn("[ai-chat] log insert failed:", e?.message));

    if (!answered && lastUserMsg) {
      db.insert(aiUnansweredQuestionsTable)
        .values({
          question: lastUserMsg,
          role: String(userRole || ""),
          userId: String(userId || ""),
          userName: String(userName || ""),
          page: String(currentPage || ""),
          status: "pending",
        })
        .catch((e) =>
          console.warn("[ai-chat] unanswered insert failed:", e?.message),
        );
    }
    return;
  } catch (err: any) {
    console.error("[ai-chat] Error:", err?.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "AI service error" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI service error" })}\n\n`);
      res.end();
    }
    return;
  }
});

/**
 * Public/anonymous chat — powers the floating AI assistant on the
 * marketing landing page. Deliberately narrower than /ai/chat:
 *  - no `tools` (list_companies / get_quota_summary / get_revenue_summary /
 *    get_dashboard_kpi / get_manifest_today all touch internal operational
 *    data — an anonymous visitor must never be able to trigger them)
 *  - knowledge retrieval restricted to targetRole='all' entries only
 *  - system prompt scoped to public-facing help (what MTS is, how to
 *    register/verify a document, contact info) — no internal role context
 *
 * Lives on its own Router (not `router` above) so app.ts can mount it
 * BEFORE the generic `router` from routes/index.ts — that router chains
 * through quotasRouter's blanket `router.use(requireAuth)`, which would
 * 401 an anonymous landing-page visitor before ever reaching this route.
 */
export const publicAiChatRouter = Router();

publicAiChatRouter.post("/ai/public-chat", async (req, res) => {
  const { messages, currentPage } = req.body as {
    messages: { role: "user" | "assistant"; content: string }[];
    currentPage?: string;
  };

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "messages array required" });
  }

  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content || "";

  let retrieved = { context: "", ids: [] as number[] };
  try {
    retrieved = await retrieveKnowledge(lastUserMsg, "", { publicOnly: true });
  } catch (err) {
    console.warn("[ai-public-chat] retrieveKnowledge failed:", err);
  }

  let systemPrompt = `ທ່ານແມ່ນ MTS Smart Assistant — ຜູ້ຊ່ວຍ AI ສາທາລະນະສຳລັບຜູ້ເຂົ້າຊົມເວັບໄຊທ໌ລະບົບ MTS (Mineral Tracking System) ຂອງກະຊວງການເງິນ ສປປ ລາວ.

ທ່ານກຳລັງລົມກັບຜູ້ເຂົ້າຊົມທົ່ວໄປ (ຍັງບໍ່ໄດ້ login) ຜ່ານໜ້າ landing page — ບໍ່ແມ່ນຜູ້ໃຊ້ພາຍໃນລະບົບ.

ກົດລະບຽບ:
- ຕອບເປັນພາສາລາວເປັນຫຼັກ ເວັ້ນແຕ່ຜູ້ໃຊ້ຖາມເປັນພາສາອື່ນ
- ຕອບສັ້ນ ກະທັດຮັດ ແລະ ຊັດເຈນ
- ຊ່ວຍໄດ້ສະເພາະຄຳຖາມທົ່ວໄປກ່ຽວກັບ MTS: ລະບົບແມ່ນຫຍັງ, ວິທີລົງທະບຽນບໍລິສັດ, ວິທີກວດສອບໃບຢັ້ງຢືນ/ເອກະສານ, ຊ່ອງທາງຕິດຕໍ່
- ຫ້າມເປີດເຜີຍ ຫຼື ຄາດເດົາຂໍ້ມູນພາຍໃນ ເຊັ່ນ: ຂໍ້ມູນບໍລິສັດສະເພາະ, ໂຄຕ້າ, ລາຍຮັບລັດ, KPI, ຫຼືຂໍ້ມູນສ່ວນຕົວຂອງຜູ້ໃຊ້ຄົນອື່ນ ບໍ່ວ່າຈະຖືກຖາມແບບໃດກໍ່ຕາມ
- ຖ້າຄຳຖາມຕ້ອງການຂໍ້ມູນສະເພາະບຸກຄົນ/ບໍລິສັດ ຫຼືຕ້ອງ login ຈຶ່ງຈະເຫັນໄດ້ — ໃຫ້ແນະນຳໃຫ້ເຂົ້າສູ່ລະບົບ ຫຼື ຕິດຕໍ່ເຈົ້າໜ້າທີ່ແທນ
- ໃຊ້ markdown ແບບສັ້ນໆເມື່ອຈຳເປັນ (ຕົວໜາ, list)`;

  if (retrieved.context) {
    systemPrompt += `\n\n--- KNOWLEDGE BASE (public) ---\n${retrieved.context}\n--- END KNOWLEDGE BASE ---`;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const convo: any[] = [{ role: "system", content: systemPrompt }, ...messages];
  let assistantText = "";

  try {
    const stream = await openai.chat.completions.create({
      model: AI_MODEL,
      messages: convo,
      stream: true,
      max_tokens: 512,
    });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        assistantText += delta;
        res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();

    const answered = retrieved.ids.length > 0;
    db.insert(aiChatLogsTable)
      .values({
        userId: "",
        userName: "",
        role: "public_visitor",
        page: String(currentPage || ""),
        userMessage: lastUserMsg,
        assistantMessage: assistantText,
        knowledgeUsed: retrieved.ids,
        model: AI_MODEL,
        answered,
      })
      .catch((e) => console.warn("[ai-public-chat] log insert failed:", e?.message));

    if (!answered && lastUserMsg) {
      db.insert(aiUnansweredQuestionsTable)
        .values({
          question: lastUserMsg,
          role: "public_visitor",
          userId: "",
          userName: "",
          page: String(currentPage || ""),
          status: "pending",
        })
        .catch((e) =>
          console.warn("[ai-public-chat] unanswered insert failed:", e?.message),
        );
    }
    return;
  } catch (err: any) {
    console.error("[ai-public-chat] Error:", err?.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "AI service error" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI service error" })}\n\n`);
      res.end();
    }
    return;
  }
});

export default router;
