import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessViolationsTable = pgTable("business_violations", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  statute: text("statute").notNull(),
  violationType: text("violation_type").notNull(),
  description: text("description").notNull(),
  severity: text("severity").notNull().default("MEDIUM"),
  actionRequired: text("action_required").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBusinessViolationSchema = createInsertSchema(businessViolationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertBusinessViolation = z.infer<typeof insertBusinessViolationSchema>;
export type BusinessViolation = typeof businessViolationsTable.$inferSelect;
