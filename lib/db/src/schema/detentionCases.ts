import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const detentionCasesTable = pgTable("detention_cases", {
  id: serial("id").primaryKey(),
  detaineeFullName: text("detainee_full_name").notNull(),
  mailingAddress: text("mailing_address").default(""),
  city: text("city").default(""),
  state: text("state").default(""),
  zip: text("zip").default(""),
  facilityName: text("facility_name").default(""),
  facilityAddress: text("facility_address").default(""),
  county: text("county").default(""),
  stateOfCase: text("state_of_case").default(""),
  bookingDate: text("booking_date").default(""),
  releaseDate: text("release_date").default(""),
  daysHeld: integer("days_held"),
  caseNumber: text("case_number").default(""),
  charges: text("charges").default(""),
  courtName: text("court_name").default(""),
  clerkAddress: text("clerk_address").default(""),
  senderRole: text("sender_role").default("detainee"),
  supporterName: text("supporter_name").default(""),
  supporterAddress: text("supporter_address").default(""),
  supporterPhone: text("supporter_phone").default(""),
  relationshipToDetainee: text("relationship_to_detainee").default(""),
  patternFlag: boolean("pattern_flag").default(false),
  status: text("status").default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDetentionCaseSchema = createInsertSchema(detentionCasesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDetentionCase = z.infer<typeof insertDetentionCaseSchema>;
export type DetentionCase = typeof detentionCasesTable.$inferSelect;
