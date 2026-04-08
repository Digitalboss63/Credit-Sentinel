import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const detentionTimelineTable = pgTable("detention_timeline", {
  id: serial("id").primaryKey(),
  caseId: integer("case_id").notNull(),
  eventDate: text("event_date").notNull(),
  eventType: text("event_type").notNull(),
  description: text("description").notNull(),
  documentId: integer("document_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDetentionTimelineSchema = createInsertSchema(detentionTimelineTable).omit({
  id: true,
  createdAt: true,
});
export type InsertDetentionTimeline = z.infer<typeof insertDetentionTimelineSchema>;
export type DetentionTimeline = typeof detentionTimelineTable.$inferSelect;
