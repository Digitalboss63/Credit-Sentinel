import { pgTable, text, serial, timestamp, boolean, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const accountsTable = pgTable("accounts", {
  id: serial("id").primaryKey(),
  creditorName: text("creditor_name").notNull(),
  accountNumber: text("account_number").notNull(),
  balance: numeric("balance"),
  debtType: text("debt_type").notNull(),
  secured: boolean("secured").notNull().default(false),
  currentHolder: text("current_holder").notNull().default("Original Creditor"),
  arbitrationClause: boolean("arbitration_clause").notNull().default(false),
  solStatus: text("sol_status").notNull().default("Unknown"),
  solExpiry: text("sol_expiry"),
  sevenYearDelete: text("seven_year_delete"),
  bureaus: text("bureaus").notNull().default(""),
  priority: text("priority").notNull().default("HIGH"),
  status: text("status").notNull().default("Active"),
  tilaViolation: boolean("tila_violation").notNull().default(false),
  fcraViolation: boolean("fcra_violation").notNull().default(false),
  fdcpaViolation: boolean("fdcpa_violation").notNull().default(false),
  mlaNotes: text("mla_notes"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAccountSchema = createInsertSchema(accountsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Account = typeof accountsTable.$inferSelect;
