import { pgTable, serial, text, timestamp, integer, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const technicianStatusEnum = pgEnum("technician_status", ["pending", "approved", "rejected", "suspended"]);

export const techniciansTable = pgTable("technicians", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  whatsapp: text("whatsapp").notNull(),
  governorate: text("governorate").notNull(),
  district: text("district").notNull(),
  address: text("address").notNull(),
  bio: text("bio").notNull(),
  serviceAreas: text("service_areas").notNull(),
  idImageUrl: text("id_image_url").notNull(),
  profileImageUrl: text("profile_image_url"),
  worksImages: text("works_images").array().default([]),
  serviceType: text("service_type").notNull().default("cameras"),
  status: technicianStatusEnum("status").notNull().default("pending"),
  rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const technicianReviewsTable = pgTable("technician_reviews", {
  id: serial("id").primaryKey(),
  technicianId: integer("technician_id").notNull().references(() => techniciansTable.id, { onDelete: "cascade" }),
  userId: integer("user_id"),
  userName: text("user_name").notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTechnicianSchema = createInsertSchema(techniciansTable).omit({
  id: true, status: true, rating: true, reviewCount: true, worksImages: true,
  adminNotes: true, createdAt: true, updatedAt: true,
});
export const insertTechnicianReviewSchema = createInsertSchema(technicianReviewsTable).omit({
  id: true, createdAt: true,
});

export type Technician = typeof techniciansTable.$inferSelect;
export type InsertTechnician = z.infer<typeof insertTechnicianSchema>;
export type TechnicianReview = typeof technicianReviewsTable.$inferSelect;
