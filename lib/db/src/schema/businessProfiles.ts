import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const businessProfilesTable = pgTable("business_profiles", {
  id: serial("id").primaryKey(),
  businessName: text("business_name").notNull(),
  dunsNumber: text("duns_number"),
  ein: text("ein"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  industry: text("industry"),
  businessType: text("business_type"),
  yearEstablished: text("year_established"),
  employeeCount: text("employee_count"),
  paydexScore: integer("paydex_score"),
  dnbRating: text("dnb_rating"),
  dnbCreditLimit: text("dnb_credit_limit"),
  reportSummary: text("report_summary"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBusinessProfileSchema = createInsertSchema(businessProfilesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBusinessProfile = z.infer<typeof insertBusinessProfileSchema>;
export type BusinessProfile = typeof businessProfilesTable.$inferSelect;
