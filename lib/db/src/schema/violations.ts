import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const violationsTable = pgTable("violations", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  statute: text("statute").notNull(),
  violationType: text("violation_type").notNull(),
  description: text("description").notNull(),
  severity: text("severity").notNull().default("MEDIUM"),
  actionRequired: text("action_required").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertViolationSchema = createInsertSchema(violationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertViolation = z.infer<typeof insertViolationSchema>;
export type Violation = typeof violationsTable.$inferSelect;
