import { pgTable, serial, text, numeric, timestamp, boolean } from "drizzle-orm/pg-core";

export const subscriptionsTable = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  clientName: text("client_name").notNull(),
  email: text("email").notNull(),
  plan: text("plan").notNull().default("FREE"),
  status: text("status").notNull().default("ACTIVE"),
  monthlyFee: numeric("monthly_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  startDate: text("start_date"),
  renewalDate: text("renewal_date"),
  notes: text("notes"),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
