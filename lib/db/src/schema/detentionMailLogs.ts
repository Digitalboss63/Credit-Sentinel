import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const detentionMailLogsTable = pgTable("detention_mail_logs", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  documentId: integer("document_id"),
  docType: text("doc_type").notNull(),
  recipient: text("recipient").notNull(),
  address: text("address").default(""),
  dateSent: text("date_sent").notNull(),
  deliveryMethod: text("delivery_method").notNull().default("mail"),
  trackingNumber: text("tracking_number").default(""),
  status: text("status").notNull().default("sent"),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDetentionMailLogSchema = createInsertSchema(detentionMailLogsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertDetentionMailLog = z.infer<typeof insertDetentionMailLogSchema>;
export type DetentionMailLog = typeof detentionMailLogsTable.$inferSelect;
