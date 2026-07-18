import { pgTable, serial, integer, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { techniciansTable } from "./technicians";

export const technicianReportsTable = pgTable("technician_reports", {
  id: serial("id").primaryKey(),
  technicianId: integer("technician_id").notNull().references(() => techniciansTable.id, { onDelete: "cascade" }),
  technicianName: text("technician_name").notNull(),
  reporterName: text("reporter_name"),
  reporterContact: text("reporter_contact"),
  reason: text("reason").notNull(),
  details: text("details"),
  isReviewed: boolean("is_reviewed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type TechnicianReport = typeof technicianReportsTable.$inferSelect;
