import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const questionnaireAnswersTable = pgTable("questionnaire_answers", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull(),
  questionId: text("question_id").notNull(),
  questionText: text("question_text").notNull(),
  answer: text("answer").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertQuestionnaireAnswerSchema = createInsertSchema(questionnaireAnswersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertQuestionnaireAnswer = z.infer<typeof insertQuestionnaireAnswerSchema>;
export type QuestionnaireAnswer = typeof questionnaireAnswersTable.$inferSelect;
