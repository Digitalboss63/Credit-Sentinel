import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const agentProfilesTable = pgTable("agent_profiles", {
  id: serial("id").primaryKey(),
  senderName: text("sender_name").notNull().default(""),
  firmName: text("firm_name").notNull().default(""),
  barNumber: text("bar_number").notNull().default(""),
  address: text("address").notNull().default(""),
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  zip: text("zip").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAgentProfileSchema = createInsertSchema(agentProfilesTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertAgentProfile = z.infer<typeof insertAgentProfileSchema>;
export type AgentProfile = typeof agentProfilesTable.$inferSelect;
