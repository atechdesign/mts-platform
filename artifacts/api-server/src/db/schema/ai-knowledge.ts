import {
  pgTable,
  serial,
  text,
  timestamp,
  index,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core";

/**
 * AI Knowledge Base — entries that the MTS chatbot retrieves from when
 * answering user questions. Created/edited via /ai-knowledge admin UI.
 */
export const aiKnowledgeEntriesTable = pgTable(
  "ai_knowledge_entries",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    titleEn: text("title_en").default(""),
    // category: 'quota' | 'sales' | 'transport' | 'other'
    category: text("category").notNull().default("other"),
    // targetRole: 'company' | 'dgm' | 'all'
    targetRole: text("target_role").notNull().default("all"),
    content: text("content").notNull(),
    referenceRoute: text("reference_route").default(""),
    referenceLabel: text("reference_label").default(""),
    attachedFiles: jsonb("attached_files").$type<string[]>().default([]),
    // status: 'draft' | 'published'
    status: text("status").notNull().default("draft"),
    // Free-form keywords / synonyms to boost retrieval
    keywords: jsonb("keywords").$type<string[]>().default([]),
    createdBy: text("created_by").default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_ai_kb_category").on(t.category),
    index("idx_ai_kb_role").on(t.targetRole),
    index("idx_ai_kb_status").on(t.status),
    index("idx_ai_kb_created").on(t.createdAt),
  ],
);

/**
 * Unanswered questions — logged when the chatbot can't confidently answer
 * (no matching knowledge entry). Admins can convert these into new entries
 * via the "ຕິດຕາມ & ຝຶກ AI" tab.
 */
export const aiUnansweredQuestionsTable = pgTable(
  "ai_unanswered_questions",
  {
    id: serial("id").primaryKey(),
    question: text("question").notNull(),
    role: text("role").default(""),
    userId: text("user_id").default(""),
    userName: text("user_name").default(""),
    page: text("page").default(""),
    // status: 'pending' | 'resolved' | 'dismissed'
    status: text("status").notNull().default("pending"),
    resolvedKnowledgeId: text("resolved_knowledge_id").default(""),
    askedAt: timestamp("asked_at").defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at"),
  },
  (t) => [
    index("idx_ai_uq_status").on(t.status),
    index("idx_ai_uq_asked").on(t.askedAt),
  ],
);

/**
 * Chat conversation logs — used for analytics and to spot questions where
 * the bot's answer was unsatisfactory.
 */
export const aiChatLogsTable = pgTable(
  "ai_chat_logs",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").default(""),
    userName: text("user_name").default(""),
    role: text("role").default(""),
    page: text("page").default(""),
    userMessage: text("user_message").notNull(),
    assistantMessage: text("assistant_message").default(""),
    knowledgeUsed: jsonb("knowledge_used").$type<number[]>().default([]),
    model: text("model").default(""),
    feedback: text("feedback").default(""), // 'up' | 'down' | ''
    answered: boolean("answered").default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_ai_log_user").on(t.userId),
    index("idx_ai_log_created").on(t.createdAt),
    index("idx_ai_log_answered").on(t.answered),
  ],
);

export type AiKnowledgeEntry = typeof aiKnowledgeEntriesTable.$inferSelect;
export type AiKnowledgeEntryInsert =
  typeof aiKnowledgeEntriesTable.$inferInsert;
export type AiUnansweredQuestion =
  typeof aiUnansweredQuestionsTable.$inferSelect;
export type AiChatLog = typeof aiChatLogsTable.$inferSelect;
