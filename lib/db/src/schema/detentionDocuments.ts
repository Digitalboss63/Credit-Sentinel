import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const detentionDocumentsTable = pgTable("detention_documents", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  docType: text("doc_type").notNull(),
  docName: text("doc_name").notNull(),
  content: text("content").notNull(),
  path: text("path").default("inside"),
  status: text("status").default("generated"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDetentionDocumentSchema = createInsertSchema(detentionDocumentsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertDetentionDocument = z.infer<typeof insertDetentionDocumentSchema>;
export type DetentionDocument = typeof detentionDocumentsTable.$inferSelect;
