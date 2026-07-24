import { pgTable, serial, text, numeric, timestamp } from "drizzle-orm/pg-core";

export const marketPricesTable = pgTable("market_prices", {
  id: serial("id").primaryKey(),
  mineralCode: text("mineral_code").notNull(),
  mineralName: text("mineral_name"),
  priceUsd: numeric("price_usd"),
  unit: text("unit").default("ton"),
  source: text("source"),
  fetchedAt: timestamp("fetched_at").defaultNow(),
});
