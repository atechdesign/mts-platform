import {
  pgTable,
  integer,
  text,
  jsonb,
  timestamp,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

export const userPreferencesTable = pgTable(
  "user_preferences",
  {
    userId: integer("user_id").notNull(),
    key: text("key").notNull(),
    data: jsonb("data").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.key] }),
    userIdx: index("user_prefs_user_idx").on(t.userId),
  }),
);
