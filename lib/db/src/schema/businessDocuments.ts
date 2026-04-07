import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessDocumentsTable = pgTable("business_documents", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  accountId: integer("account_id"),
  documentType: text("document_type").notNull(),
  documentName: text("document_name").notNull(),
  content: text("content").notNull(),
  status: text("status").notNull().default("Generated"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertBusinessDocumentSchema = createInsertSchema(businessDocumentsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertBusinessDocument = z.infer<typeof insertBusinessDocumentSchema>;
export type BusinessDocument = typeof businessDocumentsTable.$inferSelect;
