import { 
  type User, 
  type InsertUser, 
  type Project, 
  type InsertProject,
  type PasswordReset,
  type InsertPasswordReset,
  type Product,
  type InsertProduct,
  type ProductVariant,
  type InsertProductVariant,
  type Moodboard,
  type InsertMoodboard,
  type MoodboardPresentation,
  type InsertMoodboardPresentation,
  type SiteSetting,
  type InsertSiteSetting,
  type Consultation,
  type InsertConsultation,
  users, 
  projects,
  passwordResets,
  products,
  productVariants,
  moodboards,
  moodboardPresentations,
  siteSettings,
  consultations
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserResetToken(email: string, token: string | null, expiry: Date | null): Promise<void>;
  
  // Project methods
  getAllProjects(status?: string): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  
  // Password reset methods
  createPasswordReset(reset: InsertPasswordReset): Promise<PasswordReset>;
  getPasswordReset(token: string): Promise<PasswordReset | undefined>;
  deletePasswordReset(token: string): Promise<void>;
  
  // Product methods
  getAllProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  createProduct(product: InsertProduct): Promise<Product>;
  updateProduct(id: string, product: Partial<InsertProduct>): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  
  // Product Variant methods
  getProductVariants(productId: string): Promise<ProductVariant[]>;
  getProductVariant(id: string): Promise<ProductVariant | undefined>;
  createProductVariant(variant: InsertProductVariant): Promise<ProductVariant>;
  updateProductVariant(id: string, variant: Partial<InsertProductVariant>): Promise<ProductVariant>;
  deleteProductVariant(id: string): Promise<void>;
  deleteProductVariants(productId: string): Promise<void>;
  
  // Moodboard methods
  getAllMoodboards(): Promise<Moodboard[]>;
  getMoodboard(id: string): Promise<Moodboard | undefined>;
  getMoodboardByShareToken(shareToken: string): Promise<Moodboard | undefined>;
  createMoodboard(moodboard: InsertMoodboard): Promise<Moodboard>;
  updateMoodboard(id: string, moodboard: Partial<InsertMoodboard>): Promise<Moodboard>;
  deleteMoodboard(id: string): Promise<void>;
  
  // Moodboard Presentation methods
  getMoodboardPresentation(moodboardId: string): Promise<MoodboardPresentation | undefined>;
  createMoodboardPresentation(presentation: InsertMoodboardPresentation): Promise<MoodboardPresentation>;
  updateMoodboardPresentation(moodboardId: string, presentation: Partial<InsertMoodboardPresentation>): Promise<MoodboardPresentation>;
  deleteMoodboardPresentation(moodboardId: string): Promise<void>;
  
  // Site Settings methods
  getSetting(key: string): Promise<SiteSetting | undefined>;
  getAllSettings(): Promise<SiteSetting[]>;
  upsertSetting(key: string, value: string, description?: string): Promise<SiteSetting>;
  deleteSetting(key: string): Promise<void>;
  
  // Consultation methods
  getConsultations(): Promise<Consultation[]>;
  getConsultation(id: string): Promise<Consultation | undefined>;
  createConsultation(consultation: InsertConsultation): Promise<Consultation>;
  updateConsultation(id: string, consultation: Partial<{ status: string; notes: string }>): Promise<Consultation>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUserResetToken(email: string, token: string | null, expiry: Date | null): Promise<void> {
    await db
      .update(users)
      .set({ resetToken: token, resetTokenExpiry: expiry })
      .where(eq(users.email, email));
  }

  // Project methods
  async getAllProjects(status?: string): Promise<Project[]> {
    if (status) {
      return await db.select().from(projects).where(eq(projects.status, status)).orderBy(desc(projects.createdAt));
    }
    return await db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project || undefined;
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(insertProject)
      .returning();
    return project;
  }

  async updateProject(id: string, updateData: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  // Password reset methods
  async createPasswordReset(insertReset: InsertPasswordReset): Promise<PasswordReset> {
    const [reset] = await db
      .insert(passwordResets)
      .values(insertReset)
      .returning();
    return reset;
  }

  async getPasswordReset(token: string): Promise<PasswordReset | undefined> {
    const [reset] = await db.select().from(passwordResets).where(eq(passwordResets.token, token));
    return reset || undefined;
  }

  async deletePasswordReset(token: string): Promise<void> {
    await db.delete(passwordResets).where(eq(passwordResets.token, token));
  }

  // Product methods
  async getAllProducts(): Promise<Product[]> {
    return await db.select().from(products).orderBy(desc(products.createdAt));
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product || undefined;
  }

  async createProduct(insertProduct: InsertProduct): Promise<Product> {
    const [product] = await db
      .insert(products)
      .values(insertProduct)
      .returning();
    return product;
  }

  async updateProduct(id: string, updateData: Partial<InsertProduct>): Promise<Product> {
    const [product] = await db
      .update(products)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return product;
  }

  async deleteProduct(id: string): Promise<void> {
    await db.delete(products).where(eq(products.id, id));
  }

  // Product Variant methods
  async getProductVariants(productId: string): Promise<ProductVariant[]> {
    return await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .orderBy(desc(productVariants.isDefault), desc(productVariants.createdAt));
  }

  async getProductVariant(id: string): Promise<ProductVariant | undefined> {
    const [variant] = await db.select().from(productVariants).where(eq(productVariants.id, id));
    return variant || undefined;
  }

  async createProductVariant(insertVariant: InsertProductVariant): Promise<ProductVariant> {
    const [variant] = await db
      .insert(productVariants)
      .values(insertVariant)
      .returning();
    return variant;
  }

  async updateProductVariant(id: string, updateData: Partial<InsertProductVariant>): Promise<ProductVariant> {
    const [variant] = await db
      .update(productVariants)
      .set(updateData)
      .where(eq(productVariants.id, id))
      .returning();
    return variant;
  }

  async deleteProductVariant(id: string): Promise<void> {
    await db.delete(productVariants).where(eq(productVariants.id, id));
  }

  async deleteProductVariants(productId: string): Promise<void> {
    await db.delete(productVariants).where(eq(productVariants.productId, productId));
  }

  // Moodboard methods
  async getAllMoodboards(): Promise<Moodboard[]> {
    return await db.select().from(moodboards).orderBy(desc(moodboards.createdAt));
  }

  async getMoodboard(id: string): Promise<Moodboard | undefined> {
    const [moodboard] = await db.select().from(moodboards).where(eq(moodboards.id, id));
    return moodboard || undefined;
  }
  
  async getMoodboardByShareToken(shareToken: string): Promise<Moodboard | undefined> {
    const [moodboard] = await db.select().from(moodboards).where(eq(moodboards.shareToken, shareToken));
    return moodboard || undefined;
  }

  async createMoodboard(insertMoodboard: InsertMoodboard): Promise<Moodboard> {
    const [moodboard] = await db
      .insert(moodboards)
      .values(insertMoodboard)
      .returning();
    return moodboard;
  }

  async updateMoodboard(id: string, updateData: Partial<InsertMoodboard>): Promise<Moodboard> {
    const [moodboard] = await db
      .update(moodboards)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(moodboards.id, id))
      .returning();
    return moodboard;
  }

  async deleteMoodboard(id: string): Promise<void> {
    await db.delete(moodboards).where(eq(moodboards.id, id));
  }
  
  // Moodboard Presentation methods
  async getMoodboardPresentation(moodboardId: string): Promise<MoodboardPresentation | undefined> {
    const [presentation] = await db
      .select()
      .from(moodboardPresentations)
      .where(eq(moodboardPresentations.moodboardId, moodboardId));
    return presentation || undefined;
  }
  
  async createMoodboardPresentation(insertPresentation: InsertMoodboardPresentation): Promise<MoodboardPresentation> {
    const [presentation] = await db
      .insert(moodboardPresentations)
      .values(insertPresentation)
      .returning();
    return presentation;
  }
  
  async updateMoodboardPresentation(moodboardId: string, updateData: Partial<InsertMoodboardPresentation>): Promise<MoodboardPresentation> {
    const [presentation] = await db
      .update(moodboardPresentations)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(moodboardPresentations.moodboardId, moodboardId))
      .returning();
    return presentation;
  }
  
  async deleteMoodboardPresentation(moodboardId: string): Promise<void> {
    await db.delete(moodboardPresentations).where(eq(moodboardPresentations.moodboardId, moodboardId));
  }
  
  // Site Settings methods
  async getSetting(key: string): Promise<SiteSetting | undefined> {
    const [setting] = await db.select().from(siteSettings).where(eq(siteSettings.key, key));
    return setting || undefined;
  }
  
  async getAllSettings(): Promise<SiteSetting[]> {
    return await db.select().from(siteSettings);
  }
  
  async upsertSetting(key: string, value: string, description?: string): Promise<SiteSetting> {
    const existing = await this.getSetting(key);
    if (existing) {
      const [updated] = await db
        .update(siteSettings)
        .set({ value, description: description || existing.description, updatedAt: new Date() })
        .where(eq(siteSettings.key, key))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(siteSettings)
        .values({ key, value, description })
        .returning();
      return created;
    }
  }
  
  async deleteSetting(key: string): Promise<void> {
    await db.delete(siteSettings).where(eq(siteSettings.key, key));
  }
  
  // Consultation methods
  async getConsultations(): Promise<Consultation[]> {
    return await db.select().from(consultations).orderBy(desc(consultations.createdAt));
  }
  
  async getConsultation(id: string): Promise<Consultation | undefined> {
    const [consultation] = await db.select().from(consultations).where(eq(consultations.id, id));
    return consultation || undefined;
  }
  
  async createConsultation(insertConsultation: InsertConsultation): Promise<Consultation> {
    const [consultation] = await db
      .insert(consultations)
      .values(insertConsultation)
      .returning();
    return consultation;
  }
  
  async updateConsultation(id: string, updateData: Partial<{ status: string; notes: string }>): Promise<Consultation> {
    const [consultation] = await db
      .update(consultations)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(consultations.id, id))
      .returning();
    return consultation;
  }
}

export const storage = new DatabaseStorage();
