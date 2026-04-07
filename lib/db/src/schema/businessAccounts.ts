import { pgTable, text, serial, timestamp, boolean, numeric, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessAccountsTable = pgTable("business_accounts", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  creditorName: text("creditor_name").notNull(),
  accountNumber: text("account_number").notNull(),
  balance: numeric("balance"),
  highCredit: numeric("high_credit"),
  accountType: text("account_type").notNull().default("Trade Experience"),
  paymentStatus: text("payment_status").notNull().default("Current"),
  reportingBureau: text("reporting_bureau").notNull().default("D&B"),
  dateOpened: text("date_opened"),
  lastActivityDate: text("last_activity_date"),
  terms: text("terms"),
  daysBeyondTerms: integer("days_beyond_terms"),
  paydexImpact: text("paydex_impact").notNull().default("MEDIUM"),
  priority: text("priority").notNull().default("HIGH"),
  status: text("status").notNull().default("Active"),
  uccFiling: boolean("ucc_filing").notNull().default(false),
  legalFiling: boolean("legal_filing").notNull().default(false),
  identityMixup: boolean("identity_mixup").notNull().default(false),
  disputeable: boolean("disputeable").notNull().default(true),
  uccViolation: boolean("ucc_violation").notNull().default(false),
  ecoaViolation: boolean("ecoa_violation").notNull().default(false),
  ftcViolation: boolean("ftc_violation").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBusinessAccountSchema = createInsertSchema(businessAccountsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBusinessAccount = z.infer<typeof insertBusinessAccountSchema>;
export type BusinessAccount = typeof businessAccountsTable.$inferSelect;
