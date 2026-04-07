import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessProcessStepsTable = pgTable("business_process_steps", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  phaseNumber: integer("phase_number").notNull(),
  phaseName: text("phase_name").notNull(),
  stepNumber: integer("step_number").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  legalAuthority: text("legal_authority").notNull(),
  deadline: text("deadline"),
  completed: boolean("completed").notNull().default(false),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBusinessProcessStepSchema = createInsertSchema(businessProcessStepsTable).omit({
  id: true,
  createdAt: true,
  completedAt: true,
});
export type InsertBusinessProcessStep = z.infer<typeof insertBusinessProcessStepSchema>;
export type BusinessProcessStep = typeof businessProcessStepsTable.$inferSelect;
