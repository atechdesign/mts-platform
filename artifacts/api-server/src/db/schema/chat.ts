import {
  pgTable,
  text,
  integer,
  jsonb,
  timestamp,
  serial,
  index,
} from "drizzle-orm/pg-core";

export const chatHistoryTable = pgTable(
  "chat_history",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    role: text("role").notNull(), // "user" | "assistant" | "system"
    content: text("content").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    userTimeIdx: index("chat_user_time_idx").on(t.userId, t.createdAt),
  }),
);
