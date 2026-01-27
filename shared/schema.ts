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

// Products for Moodboard (Base Product Info)
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  // Legacy fields - kept for backward compatibility with existing products
  images: text("images").array().notNull().default(sql`'{}'::text[]`),
  imageType: text("image_type").default("close-up").notNull(), // "close-up" or "lifestyle"
  lifestyleImages: text("lifestyle_images").array().notNull().default(sql`'{}'::text[]`), // Lifestyle/in-use images (for close-up products)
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
  // New field to indicate if product has multiple finish variants
  hasVariants: boolean("has_variants").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Product Variants (Finishes) - e.g., "Soft Copper", "Black", "White"
export const productVariants = pgTable("product_variants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  finishName: text("finish_name").notNull(), // e.g., "Soft Copper", "Black", "White"
  images: text("images").array().notNull().default(sql`'{}'::text[]`),
  orientation: text("orientation"),
  aspectRatio: text("aspect_ratio"),
  sku: text("sku"), // Variant-specific SKU if different
  isDefault: boolean("is_default").default(false).notNull(), // Which variant to show first
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const productsRelations = relations(products, ({ many }) => ({
  variants: many(productVariants),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductVariantSchema = createInsertSchema(productVariants).omit({
  id: true,
  createdAt: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;
export type InsertProductVariant = z.infer<typeof insertProductVariantSchema>;
export type ProductVariant = typeof productVariants.$inferSelect;

// Moodboards for client presentations
export const moodboards = pgTable("moodboards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  // User Info
  userName: text("user_name").notNull(),
  userEmail: text("user_email").notNull(),
  userType: text("user_type").notNull(), // "designer" or "homeowner"
  firmName: text("firm_name"), // For designers - their firm/studio name
  
  // Client/Project Info (for designers)
  clientName: text("client_name"),
  clientEmail: text("client_email"),
  sendToClient: boolean("send_to_client").default(false),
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
  
  // PDF and Flipbook Links
  pdfUrl: text("pdf_url"), // Path to generated PDF file
  flipbookUrl: text("flipbook_url"), // Unique shareable flipbook link
  shareToken: text("share_token").unique(), // Unique token for public shareable links (e.g., /view/abc123xyz)
  layoutStyle: text("layout_style").default("standard"), // "standard" or "magazine"
  
  // AURA Processing Status (PDF/Email handled by AURA backend)
  auraProcessed: boolean("aura_processed").default(false),
  auraProcessedAt: timestamp("aura_processed_at"),
  
  // CRM Status (managed by AURA)
  crmStatus: text("crm_status").default("new").notNull(), // "new", "contacted", "qualified", "lost"
  crmNotes: text("crm_notes"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertMoodboardSchema = createInsertSchema(moodboards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  auraProcessed: true,
  auraProcessedAt: true,
  crmStatus: true,
  crmNotes: true,
});

export type InsertMoodboard = z.infer<typeof insertMoodboardSchema>;
export type Moodboard = typeof moodboards.$inferSelect;

// Product Images (raw uploaded images before becoming products)
export const productImages = pgTable("product_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: text("filename").notNull(),
  filepath: text("filepath").notNull(),
  orientation: text("orientation"),
  aspectRatio: text("aspect_ratio"),
  inUse: boolean("in_use").default(false).notNull(), // True if assigned to a product
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertProductImageSchema = createInsertSchema(productImages).omit({
  id: true,
  createdAt: true,
});

export type InsertProductImage = z.infer<typeof insertProductImageSchema>;
export type ProductImage = typeof productImages.$inferSelect;

// Magazine Presentation Metadata for Moodboards
export const moodboardPresentations = pgTable("moodboard_presentations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  moodboardId: varchar("moodboard_id").notNull().references(() => moodboards.id, { onDelete: 'cascade' }).unique(),
  
  // Magazine Layout Template
  layoutTemplate: text("layout_template").default("magazine").notNull(), // "magazine", "minimal", "luxury"
  
  // Hero Section Editorial
  heroHeadline: text("hero_headline"), // e.g., "A Vision of Modern Luxury"
  heroSubhead: text("hero_subhead"), // e.g., "Curated smart home solutions for discerning homeowners"
  heroDescription: text("hero_description"), // Longer descriptive copy
  
  // Category Narrative Blocks (JSON array of {category, headline, description})
  categoryNarratives: text("category_narratives"), // JSON string
  
  // Presentation Settings
  showFinishLabels: boolean("show_finish_labels").default(true).notNull(),
  showDescriptiveCopy: boolean("show_descriptive_copy").default(true).notNull(),
  showTechnicalSpecs: boolean("show_technical_specs").default(false).notNull(),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const moodboardPresentationsRelations = relations(moodboardPresentations, ({ one }) => ({
  moodboard: one(moodboards, {
    fields: [moodboardPresentations.moodboardId],
    references: [moodboards.id],
  }),
}));

export const insertMoodboardPresentationSchema = createInsertSchema(moodboardPresentations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertMoodboardPresentation = z.infer<typeof insertMoodboardPresentationSchema>;
export type MoodboardPresentation = typeof moodboardPresentations.$inferSelect;

// Moodboard Flipbook Analytics
export const moodboardAnalytics = pgTable("moodboard_analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  moodboardId: varchar("moodboard_id").notNull().references(() => moodboards.id, { onDelete: 'cascade' }),
  
  // Tracking Metrics
  viewCount: integer("view_count").default(0).notNull(),
  lastAccessedAt: timestamp("last_accessed_at"),
  firstAccessedAt: timestamp("first_accessed_at"),
  totalTimeSpent: integer("total_time_spent").default(0), // in seconds
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Individual view sessions for detailed analytics
export const moodboardViewSessions = pgTable("moodboard_view_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  moodboardId: varchar("moodboard_id").notNull().references(() => moodboards.id, { onDelete: 'cascade' }),
  
  // Session Details
  sessionStart: timestamp("session_start").defaultNow().notNull(),
  sessionEnd: timestamp("session_end"),
  duration: integer("duration"), // in seconds
  
  // Optional tracking (IP, user agent for fraud detection)
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const moodboardAnalyticsRelations = relations(moodboardAnalytics, ({ one }) => ({
  moodboard: one(moodboards, {
    fields: [moodboardAnalytics.moodboardId],
    references: [moodboards.id],
  }),
}));

export const moodboardViewSessionsRelations = relations(moodboardViewSessions, ({ one }) => ({
  moodboard: one(moodboards, {
    fields: [moodboardViewSessions.moodboardId],
    references: [moodboards.id],
  }),
}));

export const insertMoodboardAnalyticsSchema = createInsertSchema(moodboardAnalytics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMoodboardViewSessionSchema = createInsertSchema(moodboardViewSessions).omit({
  id: true,
  createdAt: true,
});

export type InsertMoodboardAnalytics = z.infer<typeof insertMoodboardAnalyticsSchema>;
export type MoodboardAnalytics = typeof moodboardAnalytics.$inferSelect;
export type InsertMoodboardViewSession = z.infer<typeof insertMoodboardViewSessionSchema>;
export type MoodboardViewSession = typeof moodboardViewSessions.$inferSelect;

// Page-level analytics - track which pages were viewed and for how long
export const pageViews = pgTable("page_views", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().references(() => moodboardViewSessions.id, { onDelete: 'cascade' }),
  moodboardId: varchar("moodboard_id").notNull().references(() => moodboards.id, { onDelete: 'cascade' }),
  
  pageNumber: integer("page_number").notNull(),
  timeSpent: integer("time_spent").default(0), // in seconds
  viewedAt: timestamp("viewed_at").defaultNow().notNull(),
});

// Product click tracking - track which products were clicked from the flipbook
export const productClicks = pgTable("product_clicks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().references(() => moodboardViewSessions.id, { onDelete: 'cascade' }),
  moodboardId: varchar("moodboard_id").notNull().references(() => moodboards.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  
  pageNumber: integer("page_number").notNull(), // Which page they clicked from
  clickedAt: timestamp("clicked_at").defaultNow().notNull(),
});

export const pageViewsRelations = relations(pageViews, ({ one }) => ({
  session: one(moodboardViewSessions, {
    fields: [pageViews.sessionId],
    references: [moodboardViewSessions.id],
  }),
  moodboard: one(moodboards, {
    fields: [pageViews.moodboardId],
    references: [moodboards.id],
  }),
}));

export const productClicksRelations = relations(productClicks, ({ one }) => ({
  session: one(moodboardViewSessions, {
    fields: [productClicks.sessionId],
    references: [moodboardViewSessions.id],
  }),
  moodboard: one(moodboards, {
    fields: [productClicks.moodboardId],
    references: [moodboards.id],
  }),
  product: one(products, {
    fields: [productClicks.productId],
    references: [products.id],
  }),
}));

export const insertPageViewSchema = createInsertSchema(pageViews).omit({
  id: true,
  viewedAt: true,
});

export const insertProductClickSchema = createInsertSchema(productClicks).omit({
  id: true,
  clickedAt: true,
});

export type InsertPageView = z.infer<typeof insertPageViewSchema>;
export type PageView = typeof pageViews.$inferSelect;
export type InsertProductClick = z.infer<typeof insertProductClickSchema>;
export type ProductClick = typeof productClicks.$inferSelect;

// Site Settings (key-value store for configuration)
export const siteSettings = pgTable("site_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(), // e.g., "team_notification_emails", "reply_to_email"
  value: text("value").notNull(), // JSON string for complex values
  description: text("description"), // Human-readable description
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSiteSettingSchema = createInsertSchema(siteSettings).omit({
  id: true,
  updatedAt: true,
});

export type InsertSiteSetting = z.infer<typeof insertSiteSettingSchema>;
export type SiteSetting = typeof siteSettings.$inferSelect;

// Consultation Requests
export const consultations = pgTable("consultations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userType: text("user_type").notNull(), // "designer" or "homeowner"
  userName: text("user_name").notNull(),
  userEmail: text("user_email").notNull(),
  userPhone: text("user_phone"),
  firmName: text("firm_name"), // For designers - their firm/studio name
  clientName: text("client_name"), // For designers
  projectName: text("project_name").notNull(),
  projectLocation: text("project_location"),
  projectDetails: text("project_details"),
  // Homeowner qualification fields
  propertyType: text("property_type"),
  propertySize: text("property_size"),
  projectTimeline: text("project_timeline"),
  budgetRange: text("budget_range"),
  primaryInterests: text("primary_interests").array().default(sql`'{}'::text[]`),
  status: text("status").default("new").notNull(), // "new", "contacted", "scheduled", "completed"
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertConsultationSchema = createInsertSchema(consultations).omit({
  id: true,
  status: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertConsultation = z.infer<typeof insertConsultationSchema>;
export type Consultation = typeof consultations.$inferSelect;

// Contact Form Submissions
export const contactSubmissions = pgTable("contact_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  source: text("source").default("contact_page").notNull(), // "contact_page", "consultation", etc.
  status: text("status").default("new").notNull(), // "new", "read", "replied", "archived"
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertContactSubmissionSchema = createInsertSchema(contactSubmissions).omit({
  id: true,
  status: true,
  notes: true,
  createdAt: true,
});

export type InsertContactSubmission = z.infer<typeof insertContactSubmissionSchema>;
export type ContactSubmission = typeof contactSubmissions.$inferSelect;

// Company Profile Requests (leads who download company profile)
export const companyProfileRequests = pgTable("company_profile_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  phone: text("phone"),
  source: text("source").default("about_page").notNull(), // "about_page", "footer", etc.
  emailSent: boolean("email_sent").default(false).notNull(),
  emailSentAt: timestamp("email_sent_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCompanyProfileRequestSchema = createInsertSchema(companyProfileRequests).omit({
  id: true,
  emailSent: true,
  emailSentAt: true,
  createdAt: true,
});

export type InsertCompanyProfileRequest = z.infer<typeof insertCompanyProfileRequestSchema>;
export type CompanyProfileRequest = typeof companyProfileRequests.$inferSelect;

// CMS: Hero Slides
export const heroSlides = pgTable("hero_slides", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  ctaText: text("cta_text"),
  ctaLink: text("cta_link"),
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertHeroSlideSchema = createInsertSchema(heroSlides).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertHeroSlide = z.infer<typeof insertHeroSlideSchema>;
export type HeroSlide = typeof heroSlides.$inferSelect;

// CMS: Testimonials
export const testimonials = pgTable("testimonials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  role: text("role").notNull(), // e.g., "Architect, Mumbai" or "Homeowner"
  company: text("company"),
  content: text("content").notNull(),
  rating: integer("rating").default(5).notNull(),
  avatarUrl: text("avatar_url"),
  featured: boolean("featured").default(false).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertTestimonialSchema = createInsertSchema(testimonials).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTestimonial = z.infer<typeof insertTestimonialSchema>;
export type Testimonial = typeof testimonials.$inferSelect;

// CMS: Stats/Numbers
export const stats = pgTable("stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  label: text("label").notNull(), // e.g., "Years of Excellence"
  value: text("value").notNull(), // e.g., "20+"
  description: text("description"), // Optional longer text
  icon: text("icon"), // Optional lucide icon name
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertStatSchema = createInsertSchema(stats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertStat = z.infer<typeof insertStatSchema>;
export type Stat = typeof stats.$inferSelect;

// CMS: Brand Logos (partners, featured brands)
export const brandLogos = pgTable("brand_logos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  logoUrl: text("logo_url").notNull(),
  websiteUrl: text("website_url"),
  category: text("category").default("partner").notNull(), // "partner", "featured", "certification"
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertBrandLogoSchema = createInsertSchema(brandLogos).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertBrandLogo = z.infer<typeof insertBrandLogoSchema>;
export type BrandLogo = typeof brandLogos.$inferSelect;

// CMS: Footer Links
export const footerLinks = pgTable("footer_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: text("category").notNull(), // "Solutions", "Partners", "Company", "Support"
  label: text("label").notNull(), // Display text
  url: text("url").default("#").notNull(), // Link URL
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertFooterLinkSchema = createInsertSchema(footerLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertFooterLink = z.infer<typeof insertFooterLinkSchema>;
export type FooterLink = typeof footerLinks.$inferSelect;

// CMS: Social Links
export const socialLinks = pgTable("social_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  platform: text("platform").notNull(), // "whatsapp", "instagram", "linkedin", "twitter", "facebook", "youtube", "email"
  url: text("url").notNull(), // Full URL or email/phone for whatsapp
  label: text("label"), // Optional display label
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSocialLinkSchema = createInsertSchema(socialLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSocialLink = z.infer<typeof insertSocialLinkSchema>;
export type SocialLink = typeof socialLinks.$inferSelect;

// CMS: Navigation Links (Header)
export const navLinks = pgTable("nav_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Display text (e.g., "Showcase", "About")
  href: text("href").notNull(), // Link URL (e.g., "/showcase", "/about")
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertNavLinkSchema = createInsertSchema(navLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertNavLink = z.infer<typeof insertNavLinkSchema>;
export type NavLink = typeof navLinks.$inferSelect;

// CMS: Company Profile Content (for PDF brochure)
export const companyProfileContent = pgTable("company_profile_content", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  section: text("section").notNull().unique(), // "cover", "milestones", "awards", "celebrities", "corporateClients", "pressFeatures", "journey"
  title: text("title"),
  subtitle: text("subtitle"),
  content: text("content"), // JSON string for complex data
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCompanyProfileContentSchema = createInsertSchema(companyProfileContent).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCompanyProfileContent = z.infer<typeof insertCompanyProfileContentSchema>;
export type CompanyProfileContent = typeof companyProfileContent.$inferSelect;

// CMS: Solution Pages
export const solutionPages = pgTable("solution_pages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(), // "lighting", "audio", "theater"
  title: text("title").notNull(), // "Lighting Intelligence"
  subtitle: text("subtitle").notNull(), // "LUTRON AUTHORIZED DEALER"
  heroImage: text("hero_image").notNull(),
  problemTitle: text("problem_title").notNull(),
  problemDescription: text("problem_description").notNull(),
  approachTitle: text("approach_title").notNull(),
  approachDescription: text("approach_description").notNull(),
  ctaTitle: text("cta_title").default("Ready to Transform Your Space?").notNull(),
  ctaDescription: text("cta_description").default("Schedule a consultation to discuss how we can create the perfect lighting experience for your home.").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSolutionPageSchema = createInsertSchema(solutionPages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSolutionPage = z.infer<typeof insertSolutionPageSchema>;
export type SolutionPage = typeof solutionPages.$inferSelect;

// Solution Page Problem Points
export const solutionProblemPoints = pgTable("solution_problem_points", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  content: text("content").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionProblemPointSchema = createInsertSchema(solutionProblemPoints).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionProblemPoint = z.infer<typeof insertSolutionProblemPointSchema>;
export type SolutionProblemPoint = typeof solutionProblemPoints.$inferSelect;

// Solution Page Features (Approach Section)
export const solutionFeatures = pgTable("solution_features", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionFeatureSchema = createInsertSchema(solutionFeatures).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionFeature = z.infer<typeof insertSolutionFeatureSchema>;
export type SolutionFeature = typeof solutionFeatures.$inferSelect;

// Solution Page Brands
export const solutionBrands = pgTable("solution_brands", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  description: text("description").notNull(),
  logoUrl: text("logo_url"),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionBrandSchema = createInsertSchema(solutionBrands).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionBrand = z.infer<typeof insertSolutionBrandSchema>;
export type SolutionBrand = typeof solutionBrands.$inferSelect;

// Solution Page Case Studies
export const solutionCaseStudies = pgTable("solution_case_studies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  location: text("location").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionCaseStudySchema = createInsertSchema(solutionCaseStudies).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionCaseStudy = z.infer<typeof insertSolutionCaseStudySchema>;
export type SolutionCaseStudy = typeof solutionCaseStudies.$inferSelect;

// Solution Page Lifestyle Images
export const solutionLifestyleImages = pgTable("solution_lifestyle_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  imageUrl: text("image_url").notNull(),
  caption: text("caption"),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionLifestyleImageSchema = createInsertSchema(solutionLifestyleImages).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionLifestyleImage = z.infer<typeof insertSolutionLifestyleImageSchema>;
export type SolutionLifestyleImage = typeof solutionLifestyleImages.$inferSelect;

// Solution Page Specifications
export const solutionSpecifications = pgTable("solution_specifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  content: text("content").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionSpecificationSchema = createInsertSchema(solutionSpecifications).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionSpecification = z.infer<typeof insertSolutionSpecificationSchema>;
export type SolutionSpecification = typeof solutionSpecifications.$inferSelect;

// Solution Page Related Solutions
export const solutionRelatedLinks = pgTable("solution_related_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  solutionPageId: varchar("solution_page_id").notNull().references(() => solutionPages.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  href: text("href").notNull(),
  icon: text("icon").notNull(), // "Lightbulb", "Volume2", "Tv"
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSolutionRelatedLinkSchema = createInsertSchema(solutionRelatedLinks).omit({
  id: true,
  createdAt: true,
});

export type InsertSolutionRelatedLink = z.infer<typeof insertSolutionRelatedLinkSchema>;
export type SolutionRelatedLink = typeof solutionRelatedLinks.$inferSelect;

// Relations for solution pages
export const solutionPagesRelations = relations(solutionPages, ({ many }) => ({
  problemPoints: many(solutionProblemPoints),
  features: many(solutionFeatures),
  brands: many(solutionBrands),
  caseStudies: many(solutionCaseStudies),
  lifestyleImages: many(solutionLifestyleImages),
  specifications: many(solutionSpecifications),
  relatedLinks: many(solutionRelatedLinks),
}));

export const solutionProblemPointsRelations = relations(solutionProblemPoints, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionProblemPoints.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionFeaturesRelations = relations(solutionFeatures, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionFeatures.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionBrandsRelations = relations(solutionBrands, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionBrands.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionCaseStudiesRelations = relations(solutionCaseStudies, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionCaseStudies.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionLifestyleImagesRelations = relations(solutionLifestyleImages, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionLifestyleImages.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionSpecificationsRelations = relations(solutionSpecifications, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionSpecifications.solutionPageId],
    references: [solutionPages.id],
  }),
}));

export const solutionRelatedLinksRelations = relations(solutionRelatedLinks, ({ one }) => ({
  solutionPage: one(solutionPages, {
    fields: [solutionRelatedLinks.solutionPageId],
    references: [solutionPages.id],
  }),
}));
