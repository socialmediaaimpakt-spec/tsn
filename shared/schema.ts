import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Admin Users
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Projects
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  category: text("category").notNull(),
  client: text("client").notNull(),
  location: text("location").notNull(),
  solution: text("solution").notNull(),
  description: text("description").notNull(),
  brand: text("brand").notNull(),
  images: text("images").array().notNull().default(sql`'{}'::text[]`),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  featured: boolean("featured").default(false).notNull(),
  status: text("status").default("draft").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// Password Reset Tokens
export const passwordResets = pgTable("password_resets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPasswordResetSchema = createInsertSchema(passwordResets).omit({
  id: true,
  createdAt: true,
});

export type InsertPasswordReset = z.infer<typeof insertPasswordResetSchema>;
export type PasswordReset = typeof passwordResets.$inferSelect;

// Products for Moodboard
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  images: text("images").array().notNull().default(sql`'{}'::text[]`),
  orientation: text("orientation"),
  aspectRatio: text("aspect_ratio"),
  sku: text("sku"),
  manufacturerUrl: text("manufacturer_url"),
  specSheetUrl: text("spec_sheet_url"),
  useCases: text("use_cases").array().notNull().default(sql`'{}'::text[]`),
  capabilities: text("capabilities").array().notNull().default(sql`'{}'::text[]`),
  roomTypes: text("room_types").array().notNull().default(sql`'{}'::text[]`),
  priceTier: text("price_tier"),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  featured: boolean("featured").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

// Moodboards for client presentations
export const moodboards = pgTable("moodboards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  // User Info
  userName: text("user_name").notNull(),
  userEmail: text("user_email").notNull(),
  userType: text("user_type").notNull(), // "designer" or "homeowner"
  
  // Client/Project Info (for designers)
  clientName: text("client_name"),
  projectName: text("project_name"),
  projectLocation: text("project_location"),
  projectDetails: text("project_details"),
  
  // Homeowner Qualification Info
  propertyType: text("property_type"),
  propertySize: text("property_size"),
  projectTimeline: text("project_timeline"),
  budgetRange: text("budget_range"),
  primaryInterests: text("primary_interests").array().default(sql`'{}'::text[]`),
  
  // Designer Referral (for homeowners)
  sendToDesigner: boolean("send_to_designer").default(false),
  designerEmail: text("designer_email"),
  designerName: text("designer_name"),
  
  // Moodboard Content
  productIds: text("product_ids").array().notNull().default(sql`'{}'::text[]`),
  productData: text("product_data"), // JSON string of full product data with selected images
  
  // PDF Generation
  pdfGenerated: boolean("pdf_generated").default(false),
  pdfUrl: text("pdf_url"),
  
  // Email Status
  emailSent: boolean("email_sent").default(false),
  emailSentAt: timestamp("email_sent_at"),
  
  // Lead Status
  status: text("status").default("new").notNull(), // "new", "contacted", "qualified", "lost"
  notes: text("notes"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertMoodboardSchema = createInsertSchema(moodboards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  pdfGenerated: true,
  pdfUrl: true,
  emailSent: true,
  emailSentAt: true,
});

export type InsertMoodboard = z.infer<typeof insertMoodboardSchema>;
export type Moodboard = typeof moodboards.$inferSelect;
