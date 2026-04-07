import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const usageLogsTable = pgTable("usage_logs", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: integer("entity_id"),
  metadata: text("metadata"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
