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
  type ContactSubmission,
  type InsertContactSubmission,
  type CompanyProfileRequest,
  type InsertCompanyProfileRequest,
  type HeroSlide,
  type InsertHeroSlide,
  type Testimonial,
  type InsertTestimonial,
  type Stat,
  type InsertStat,
  type BrandLogo,
  type InsertBrandLogo,
  type FooterLink,
  type InsertFooterLink,
  type SocialLink,
  type InsertSocialLink,
  type NavLink,
  type InsertNavLink,
  type CompanyProfileContent,
  type InsertCompanyProfileContent,
  type SolutionPage,
  type InsertSolutionPage,
  type SolutionProblemPoint,
  type InsertSolutionProblemPoint,
  type SolutionFeature,
  type InsertSolutionFeature,
  type SolutionBrand,
  type InsertSolutionBrand,
  type SolutionCaseStudy,
  type InsertSolutionCaseStudy,
  type SolutionLifestyleImage,
  type InsertSolutionLifestyleImage,
  type SolutionSpecification,
  type InsertSolutionSpecification,
  type SolutionRelatedLink,
  type InsertSolutionRelatedLink,
  users, 
  projects,
  passwordResets,
  products,
  productVariants,
  moodboards,
  moodboardPresentations,
  siteSettings,
  consultations,
  contactSubmissions,
  companyProfileRequests,
  heroSlides,
  testimonials,
  stats,
  brandLogos,
  footerLinks,
  socialLinks,
  navLinks,
  companyProfileContent,
  solutionPages,
  solutionProblemPoints,
  solutionFeatures,
  solutionBrands,
  solutionCaseStudies,
  solutionLifestyleImages,
  solutionSpecifications,
  solutionRelatedLinks
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, asc, and } from "drizzle-orm";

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
  
  // Contact Submission methods
  getContactSubmissions(): Promise<ContactSubmission[]>;
  getContactSubmission(id: string): Promise<ContactSubmission | undefined>;
  createContactSubmission(submission: InsertContactSubmission): Promise<ContactSubmission>;
  updateContactSubmission(id: string, submission: Partial<{ status: string; notes: string }>): Promise<ContactSubmission>;
  
  // Company Profile Request methods
  getCompanyProfileRequests(): Promise<CompanyProfileRequest[]>;
  createCompanyProfileRequest(request: InsertCompanyProfileRequest): Promise<CompanyProfileRequest>;
  updateCompanyProfileRequestEmailSent(id: string): Promise<CompanyProfileRequest>;
  
  // CMS: Hero Slides
  getHeroSlides(activeOnly?: boolean): Promise<HeroSlide[]>;
  getHeroSlide(id: string): Promise<HeroSlide | undefined>;
  createHeroSlide(slide: InsertHeroSlide): Promise<HeroSlide>;
  updateHeroSlide(id: string, slide: Partial<InsertHeroSlide>): Promise<HeroSlide>;
  deleteHeroSlide(id: string): Promise<void>;
  
  // CMS: Testimonials
  getTestimonials(activeOnly?: boolean): Promise<Testimonial[]>;
  getTestimonial(id: string): Promise<Testimonial | undefined>;
  createTestimonial(testimonial: InsertTestimonial): Promise<Testimonial>;
  updateTestimonial(id: string, testimonial: Partial<InsertTestimonial>): Promise<Testimonial>;
  deleteTestimonial(id: string): Promise<void>;
  
  // CMS: Stats
  getStats(activeOnly?: boolean): Promise<Stat[]>;
  getStat(id: string): Promise<Stat | undefined>;
  createStat(stat: InsertStat): Promise<Stat>;
  updateStat(id: string, stat: Partial<InsertStat>): Promise<Stat>;
  deleteStat(id: string): Promise<void>;
  
  // CMS: Brand Logos
  getBrandLogos(activeOnly?: boolean, category?: string): Promise<BrandLogo[]>;
  getBrandLogo(id: string): Promise<BrandLogo | undefined>;
  createBrandLogo(logo: InsertBrandLogo): Promise<BrandLogo>;
  updateBrandLogo(id: string, logo: Partial<InsertBrandLogo>): Promise<BrandLogo>;
  deleteBrandLogo(id: string): Promise<void>;
  
  // CMS: Footer Links
  getFooterLinks(activeOnly?: boolean, category?: string): Promise<FooterLink[]>;
  getFooterLink(id: string): Promise<FooterLink | undefined>;
  createFooterLink(link: InsertFooterLink): Promise<FooterLink>;
  updateFooterLink(id: string, link: Partial<InsertFooterLink>): Promise<FooterLink>;
  deleteFooterLink(id: string): Promise<void>;
  
  // CMS: Social Links
  getSocialLinks(activeOnly?: boolean): Promise<SocialLink[]>;
  getSocialLink(id: string): Promise<SocialLink | undefined>;
  createSocialLink(link: InsertSocialLink): Promise<SocialLink>;
  updateSocialLink(id: string, link: Partial<InsertSocialLink>): Promise<SocialLink>;
  deleteSocialLink(id: string): Promise<void>;
  
  // CMS: Navigation Links
  getNavLinks(activeOnly?: boolean): Promise<NavLink[]>;
  getNavLink(id: string): Promise<NavLink | undefined>;
  createNavLink(link: InsertNavLink): Promise<NavLink>;
  updateNavLink(id: string, link: Partial<InsertNavLink>): Promise<NavLink>;
  deleteNavLink(id: string): Promise<void>;
  
  // CMS: Company Profile Content
  getCompanyProfileContent(): Promise<CompanyProfileContent[]>;
  getCompanyProfileSection(section: string): Promise<CompanyProfileContent | undefined>;
  upsertCompanyProfileContent(content: InsertCompanyProfileContent): Promise<CompanyProfileContent>;
  deleteCompanyProfileContent(id: string): Promise<void>;
  
  // CMS: Solution Pages
  getSolutionPages(activeOnly?: boolean): Promise<SolutionPage[]>;
  getSolutionPage(id: string): Promise<SolutionPage | undefined>;
  getSolutionPageBySlug(slug: string): Promise<SolutionPage | undefined>;
  createSolutionPage(page: InsertSolutionPage): Promise<SolutionPage>;
  updateSolutionPage(id: string, page: Partial<InsertSolutionPage>): Promise<SolutionPage>;
  deleteSolutionPage(id: string): Promise<void>;
  
  // Solution Page Problem Points
  getSolutionProblemPoints(pageId: string): Promise<SolutionProblemPoint[]>;
  createSolutionProblemPoint(point: InsertSolutionProblemPoint): Promise<SolutionProblemPoint>;
  updateSolutionProblemPoint(id: string, point: Partial<InsertSolutionProblemPoint>): Promise<SolutionProblemPoint>;
  deleteSolutionProblemPoint(id: string): Promise<void>;
  deleteSolutionProblemPoints(pageId: string): Promise<void>;
  
  // Solution Page Features
  getSolutionFeatures(pageId: string): Promise<SolutionFeature[]>;
  createSolutionFeature(feature: InsertSolutionFeature): Promise<SolutionFeature>;
  updateSolutionFeature(id: string, feature: Partial<InsertSolutionFeature>): Promise<SolutionFeature>;
  deleteSolutionFeature(id: string): Promise<void>;
  deleteSolutionFeatures(pageId: string): Promise<void>;
  
  // Solution Page Brands
  getSolutionBrands(pageId: string): Promise<SolutionBrand[]>;
  createSolutionBrand(brand: InsertSolutionBrand): Promise<SolutionBrand>;
  updateSolutionBrand(id: string, brand: Partial<InsertSolutionBrand>): Promise<SolutionBrand>;
  deleteSolutionBrand(id: string): Promise<void>;
  deleteSolutionBrands(pageId: string): Promise<void>;
  
  // Solution Page Case Studies
  getSolutionCaseStudies(pageId: string): Promise<SolutionCaseStudy[]>;
  createSolutionCaseStudy(study: InsertSolutionCaseStudy): Promise<SolutionCaseStudy>;
  updateSolutionCaseStudy(id: string, study: Partial<InsertSolutionCaseStudy>): Promise<SolutionCaseStudy>;
  deleteSolutionCaseStudy(id: string): Promise<void>;
  deleteSolutionCaseStudies(pageId: string): Promise<void>;
  
  // Solution Page Lifestyle Images
  getSolutionLifestyleImages(pageId: string): Promise<SolutionLifestyleImage[]>;
  createSolutionLifestyleImage(image: InsertSolutionLifestyleImage): Promise<SolutionLifestyleImage>;
  updateSolutionLifestyleImage(id: string, image: Partial<InsertSolutionLifestyleImage>): Promise<SolutionLifestyleImage>;
  deleteSolutionLifestyleImage(id: string): Promise<void>;
  deleteSolutionLifestyleImages(pageId: string): Promise<void>;
  
  // Solution Page Specifications
  getSolutionSpecifications(pageId: string): Promise<SolutionSpecification[]>;
  createSolutionSpecification(spec: InsertSolutionSpecification): Promise<SolutionSpecification>;
  updateSolutionSpecification(id: string, spec: Partial<InsertSolutionSpecification>): Promise<SolutionSpecification>;
  deleteSolutionSpecification(id: string): Promise<void>;
  deleteSolutionSpecifications(pageId: string): Promise<void>;
  
  // Solution Page Related Links
  getSolutionRelatedLinks(pageId: string): Promise<SolutionRelatedLink[]>;
  createSolutionRelatedLink(link: InsertSolutionRelatedLink): Promise<SolutionRelatedLink>;
  updateSolutionRelatedLink(id: string, link: Partial<InsertSolutionRelatedLink>): Promise<SolutionRelatedLink>;
  deleteSolutionRelatedLink(id: string): Promise<void>;
  deleteSolutionRelatedLinks(pageId: string): Promise<void>;
  
  // Full solution page with all relations
  getFullSolutionPage(slug: string): Promise<{
    page: SolutionPage;
    problemPoints: SolutionProblemPoint[];
    features: SolutionFeature[];
    brands: SolutionBrand[];
    caseStudies: SolutionCaseStudy[];
    lifestyleImages: SolutionLifestyleImage[];
    specifications: SolutionSpecification[];
    relatedLinks: SolutionRelatedLink[];
  } | undefined>;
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
  
  // Contact Submission methods
  async getContactSubmissions(): Promise<ContactSubmission[]> {
    return await db.select().from(contactSubmissions).orderBy(desc(contactSubmissions.createdAt));
  }
  
  async getContactSubmission(id: string): Promise<ContactSubmission | undefined> {
    const [submission] = await db.select().from(contactSubmissions).where(eq(contactSubmissions.id, id));
    return submission || undefined;
  }
  
  async createContactSubmission(insertSubmission: InsertContactSubmission): Promise<ContactSubmission> {
    const [submission] = await db
      .insert(contactSubmissions)
      .values(insertSubmission)
      .returning();
    return submission;
  }
  
  async updateContactSubmission(id: string, updateData: Partial<{ status: string; notes: string }>): Promise<ContactSubmission> {
    const [submission] = await db
      .update(contactSubmissions)
      .set(updateData)
      .where(eq(contactSubmissions.id, id))
      .returning();
    return submission;
  }
  
  // Company Profile Requests
  async getCompanyProfileRequests(): Promise<CompanyProfileRequest[]> {
    return await db.select().from(companyProfileRequests).orderBy(desc(companyProfileRequests.createdAt));
  }
  
  async createCompanyProfileRequest(insertRequest: InsertCompanyProfileRequest): Promise<CompanyProfileRequest> {
    const [request] = await db
      .insert(companyProfileRequests)
      .values(insertRequest)
      .returning();
    return request;
  }
  
  async updateCompanyProfileRequestEmailSent(id: string): Promise<CompanyProfileRequest> {
    const [request] = await db
      .update(companyProfileRequests)
      .set({ emailSent: true, emailSentAt: new Date() })
      .where(eq(companyProfileRequests.id, id))
      .returning();
    return request;
  }
  
  // CMS: Hero Slides
  async getHeroSlides(activeOnly = false): Promise<HeroSlide[]> {
    if (activeOnly) {
      return await db.select().from(heroSlides).where(eq(heroSlides.active, true)).orderBy(asc(heroSlides.sortOrder));
    }
    return await db.select().from(heroSlides).orderBy(asc(heroSlides.sortOrder));
  }
  
  async getHeroSlide(id: string): Promise<HeroSlide | undefined> {
    const [slide] = await db.select().from(heroSlides).where(eq(heroSlides.id, id));
    return slide || undefined;
  }
  
  async createHeroSlide(insertSlide: InsertHeroSlide): Promise<HeroSlide> {
    const [slide] = await db.insert(heroSlides).values(insertSlide).returning();
    return slide;
  }
  
  async updateHeroSlide(id: string, updateData: Partial<InsertHeroSlide>): Promise<HeroSlide> {
    const [slide] = await db
      .update(heroSlides)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(heroSlides.id, id))
      .returning();
    return slide;
  }
  
  async deleteHeroSlide(id: string): Promise<void> {
    await db.delete(heroSlides).where(eq(heroSlides.id, id));
  }
  
  // CMS: Testimonials
  async getTestimonials(activeOnly = false): Promise<Testimonial[]> {
    if (activeOnly) {
      return await db.select().from(testimonials).where(eq(testimonials.active, true)).orderBy(asc(testimonials.sortOrder));
    }
    return await db.select().from(testimonials).orderBy(asc(testimonials.sortOrder));
  }
  
  async getTestimonial(id: string): Promise<Testimonial | undefined> {
    const [testimonial] = await db.select().from(testimonials).where(eq(testimonials.id, id));
    return testimonial || undefined;
  }
  
  async createTestimonial(insertTestimonial: InsertTestimonial): Promise<Testimonial> {
    const [testimonial] = await db.insert(testimonials).values(insertTestimonial).returning();
    return testimonial;
  }
  
  async updateTestimonial(id: string, updateData: Partial<InsertTestimonial>): Promise<Testimonial> {
    const [testimonial] = await db
      .update(testimonials)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(testimonials.id, id))
      .returning();
    return testimonial;
  }
  
  async deleteTestimonial(id: string): Promise<void> {
    await db.delete(testimonials).where(eq(testimonials.id, id));
  }
  
  // CMS: Stats
  async getStats(activeOnly = false): Promise<Stat[]> {
    if (activeOnly) {
      return await db.select().from(stats).where(eq(stats.active, true)).orderBy(asc(stats.sortOrder));
    }
    return await db.select().from(stats).orderBy(asc(stats.sortOrder));
  }
  
  async getStat(id: string): Promise<Stat | undefined> {
    const [stat] = await db.select().from(stats).where(eq(stats.id, id));
    return stat || undefined;
  }
  
  async createStat(insertStat: InsertStat): Promise<Stat> {
    const [stat] = await db.insert(stats).values(insertStat).returning();
    return stat;
  }
  
  async updateStat(id: string, updateData: Partial<InsertStat>): Promise<Stat> {
    const [stat] = await db
      .update(stats)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(stats.id, id))
      .returning();
    return stat;
  }
  
  async deleteStat(id: string): Promise<void> {
    await db.delete(stats).where(eq(stats.id, id));
  }
  
  // CMS: Brand Logos
  async getBrandLogos(activeOnly = false, category?: string): Promise<BrandLogo[]> {
    if (activeOnly && category) {
      return await db.select().from(brandLogos)
        .where(and(eq(brandLogos.active, true), eq(brandLogos.category, category)))
        .orderBy(asc(brandLogos.sortOrder));
    }
    if (activeOnly) {
      return await db.select().from(brandLogos).where(eq(brandLogos.active, true)).orderBy(asc(brandLogos.sortOrder));
    }
    if (category) {
      return await db.select().from(brandLogos).where(eq(brandLogos.category, category)).orderBy(asc(brandLogos.sortOrder));
    }
    return await db.select().from(brandLogos).orderBy(asc(brandLogos.sortOrder));
  }
  
  async getBrandLogo(id: string): Promise<BrandLogo | undefined> {
    const [logo] = await db.select().from(brandLogos).where(eq(brandLogos.id, id));
    return logo || undefined;
  }
  
  async createBrandLogo(insertLogo: InsertBrandLogo): Promise<BrandLogo> {
    const [logo] = await db.insert(brandLogos).values(insertLogo).returning();
    return logo;
  }
  
  async updateBrandLogo(id: string, updateData: Partial<InsertBrandLogo>): Promise<BrandLogo> {
    const [logo] = await db
      .update(brandLogos)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(brandLogos.id, id))
      .returning();
    return logo;
  }
  
  async deleteBrandLogo(id: string): Promise<void> {
    await db.delete(brandLogos).where(eq(brandLogos.id, id));
  }
  
  // CMS: Footer Links
  async getFooterLinks(activeOnly = false, category?: string): Promise<FooterLink[]> {
    if (activeOnly && category) {
      return await db.select().from(footerLinks)
        .where(and(eq(footerLinks.active, true), eq(footerLinks.category, category)))
        .orderBy(asc(footerLinks.sortOrder));
    }
    if (activeOnly) {
      return await db.select().from(footerLinks).where(eq(footerLinks.active, true)).orderBy(asc(footerLinks.sortOrder));
    }
    if (category) {
      return await db.select().from(footerLinks).where(eq(footerLinks.category, category)).orderBy(asc(footerLinks.sortOrder));
    }
    return await db.select().from(footerLinks).orderBy(asc(footerLinks.sortOrder));
  }
  
  async getFooterLink(id: string): Promise<FooterLink | undefined> {
    const [link] = await db.select().from(footerLinks).where(eq(footerLinks.id, id));
    return link || undefined;
  }
  
  async createFooterLink(insertLink: InsertFooterLink): Promise<FooterLink> {
    const [link] = await db.insert(footerLinks).values(insertLink).returning();
    return link;
  }
  
  async updateFooterLink(id: string, updateData: Partial<InsertFooterLink>): Promise<FooterLink> {
    const [link] = await db
      .update(footerLinks)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(footerLinks.id, id))
      .returning();
    return link;
  }
  
  async deleteFooterLink(id: string): Promise<void> {
    await db.delete(footerLinks).where(eq(footerLinks.id, id));
  }
  
  // CMS: Social Links
  async getSocialLinks(activeOnly = false): Promise<SocialLink[]> {
    if (activeOnly) {
      return await db.select().from(socialLinks).where(eq(socialLinks.active, true)).orderBy(asc(socialLinks.sortOrder));
    }
    return await db.select().from(socialLinks).orderBy(asc(socialLinks.sortOrder));
  }
  
  async getSocialLink(id: string): Promise<SocialLink | undefined> {
    const [link] = await db.select().from(socialLinks).where(eq(socialLinks.id, id));
    return link || undefined;
  }
  
  async createSocialLink(insertLink: InsertSocialLink): Promise<SocialLink> {
    const [link] = await db.insert(socialLinks).values(insertLink).returning();
    return link;
  }
  
  async updateSocialLink(id: string, updateData: Partial<InsertSocialLink>): Promise<SocialLink> {
    const [link] = await db
      .update(socialLinks)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(socialLinks.id, id))
      .returning();
    return link;
  }
  
  async deleteSocialLink(id: string): Promise<void> {
    await db.delete(socialLinks).where(eq(socialLinks.id, id));
  }
  
  // CMS: Navigation Links
  async getNavLinks(activeOnly = false): Promise<NavLink[]> {
    if (activeOnly) {
      return await db.select().from(navLinks).where(eq(navLinks.active, true)).orderBy(asc(navLinks.sortOrder));
    }
    return await db.select().from(navLinks).orderBy(asc(navLinks.sortOrder));
  }
  
  async getNavLink(id: string): Promise<NavLink | undefined> {
    const [link] = await db.select().from(navLinks).where(eq(navLinks.id, id));
    return link || undefined;
  }
  
  async createNavLink(insertLink: InsertNavLink): Promise<NavLink> {
    const [link] = await db.insert(navLinks).values(insertLink).returning();
    return link;
  }
  
  async updateNavLink(id: string, updateData: Partial<InsertNavLink>): Promise<NavLink> {
    const [link] = await db
      .update(navLinks)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(navLinks.id, id))
      .returning();
    return link;
  }
  
  async deleteNavLink(id: string): Promise<void> {
    await db.delete(navLinks).where(eq(navLinks.id, id));
  }
  
  // CMS: Company Profile Content
  async getCompanyProfileContent(): Promise<CompanyProfileContent[]> {
    return await db.select().from(companyProfileContent).orderBy(asc(companyProfileContent.sortOrder));
  }
  
  async getCompanyProfileSection(section: string): Promise<CompanyProfileContent | undefined> {
    const [content] = await db.select().from(companyProfileContent).where(eq(companyProfileContent.section, section));
    return content || undefined;
  }
  
  async upsertCompanyProfileContent(insertContent: InsertCompanyProfileContent): Promise<CompanyProfileContent> {
    // Check if section exists
    const existing = await this.getCompanyProfileSection(insertContent.section);
    if (existing) {
      const [updated] = await db
        .update(companyProfileContent)
        .set({ ...insertContent, updatedAt: new Date() })
        .where(eq(companyProfileContent.section, insertContent.section))
        .returning();
      return updated;
    }
    const [created] = await db.insert(companyProfileContent).values(insertContent).returning();
    return created;
  }
  
  async deleteCompanyProfileContent(id: string): Promise<void> {
    await db.delete(companyProfileContent).where(eq(companyProfileContent.id, id));
  }
  
  // CMS: Solution Pages
  async getSolutionPages(activeOnly?: boolean): Promise<SolutionPage[]> {
    if (activeOnly) {
      return db.select().from(solutionPages).where(eq(solutionPages.active, true)).orderBy(asc(solutionPages.sortOrder));
    }
    return db.select().from(solutionPages).orderBy(asc(solutionPages.sortOrder));
  }
  
  async getSolutionPage(id: string): Promise<SolutionPage | undefined> {
    const [page] = await db.select().from(solutionPages).where(eq(solutionPages.id, id));
    return page || undefined;
  }
  
  async getSolutionPageBySlug(slug: string): Promise<SolutionPage | undefined> {
    const [page] = await db.select().from(solutionPages).where(eq(solutionPages.slug, slug));
    return page || undefined;
  }
  
  async createSolutionPage(insertPage: InsertSolutionPage): Promise<SolutionPage> {
    const [page] = await db.insert(solutionPages).values(insertPage).returning();
    return page;
  }
  
  async updateSolutionPage(id: string, updatePage: Partial<InsertSolutionPage>): Promise<SolutionPage> {
    const [page] = await db.update(solutionPages).set({ ...updatePage, updatedAt: new Date() }).where(eq(solutionPages.id, id)).returning();
    return page;
  }
  
  async deleteSolutionPage(id: string): Promise<void> {
    await db.delete(solutionPages).where(eq(solutionPages.id, id));
  }
  
  // Solution Page Problem Points
  async getSolutionProblemPoints(pageId: string): Promise<SolutionProblemPoint[]> {
    return db.select().from(solutionProblemPoints).where(eq(solutionProblemPoints.solutionPageId, pageId)).orderBy(asc(solutionProblemPoints.sortOrder));
  }
  
  async createSolutionProblemPoint(point: InsertSolutionProblemPoint): Promise<SolutionProblemPoint> {
    const [created] = await db.insert(solutionProblemPoints).values(point).returning();
    return created;
  }
  
  async updateSolutionProblemPoint(id: string, point: Partial<InsertSolutionProblemPoint>): Promise<SolutionProblemPoint> {
    const [updated] = await db.update(solutionProblemPoints).set(point).where(eq(solutionProblemPoints.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionProblemPoint(id: string): Promise<void> {
    await db.delete(solutionProblemPoints).where(eq(solutionProblemPoints.id, id));
  }
  
  async deleteSolutionProblemPoints(pageId: string): Promise<void> {
    await db.delete(solutionProblemPoints).where(eq(solutionProblemPoints.solutionPageId, pageId));
  }
  
  // Solution Page Features
  async getSolutionFeatures(pageId: string): Promise<SolutionFeature[]> {
    return db.select().from(solutionFeatures).where(eq(solutionFeatures.solutionPageId, pageId)).orderBy(asc(solutionFeatures.sortOrder));
  }
  
  async createSolutionFeature(feature: InsertSolutionFeature): Promise<SolutionFeature> {
    const [created] = await db.insert(solutionFeatures).values(feature).returning();
    return created;
  }
  
  async updateSolutionFeature(id: string, feature: Partial<InsertSolutionFeature>): Promise<SolutionFeature> {
    const [updated] = await db.update(solutionFeatures).set(feature).where(eq(solutionFeatures.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionFeature(id: string): Promise<void> {
    await db.delete(solutionFeatures).where(eq(solutionFeatures.id, id));
  }
  
  async deleteSolutionFeatures(pageId: string): Promise<void> {
    await db.delete(solutionFeatures).where(eq(solutionFeatures.solutionPageId, pageId));
  }
  
  // Solution Page Brands
  async getSolutionBrands(pageId: string): Promise<SolutionBrand[]> {
    return db.select().from(solutionBrands).where(eq(solutionBrands.solutionPageId, pageId)).orderBy(asc(solutionBrands.sortOrder));
  }
  
  async createSolutionBrand(brand: InsertSolutionBrand): Promise<SolutionBrand> {
    const [created] = await db.insert(solutionBrands).values(brand).returning();
    return created;
  }
  
  async updateSolutionBrand(id: string, brand: Partial<InsertSolutionBrand>): Promise<SolutionBrand> {
    const [updated] = await db.update(solutionBrands).set(brand).where(eq(solutionBrands.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionBrand(id: string): Promise<void> {
    await db.delete(solutionBrands).where(eq(solutionBrands.id, id));
  }
  
  async deleteSolutionBrands(pageId: string): Promise<void> {
    await db.delete(solutionBrands).where(eq(solutionBrands.solutionPageId, pageId));
  }
  
  // Solution Page Case Studies
  async getSolutionCaseStudies(pageId: string): Promise<SolutionCaseStudy[]> {
    return db.select().from(solutionCaseStudies).where(eq(solutionCaseStudies.solutionPageId, pageId)).orderBy(asc(solutionCaseStudies.sortOrder));
  }
  
  async createSolutionCaseStudy(study: InsertSolutionCaseStudy): Promise<SolutionCaseStudy> {
    const [created] = await db.insert(solutionCaseStudies).values(study).returning();
    return created;
  }
  
  async updateSolutionCaseStudy(id: string, study: Partial<InsertSolutionCaseStudy>): Promise<SolutionCaseStudy> {
    const [updated] = await db.update(solutionCaseStudies).set(study).where(eq(solutionCaseStudies.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionCaseStudy(id: string): Promise<void> {
    await db.delete(solutionCaseStudies).where(eq(solutionCaseStudies.id, id));
  }
  
  async deleteSolutionCaseStudies(pageId: string): Promise<void> {
    await db.delete(solutionCaseStudies).where(eq(solutionCaseStudies.solutionPageId, pageId));
  }
  
  // Solution Page Lifestyle Images
  async getSolutionLifestyleImages(pageId: string): Promise<SolutionLifestyleImage[]> {
    return db.select().from(solutionLifestyleImages).where(eq(solutionLifestyleImages.solutionPageId, pageId)).orderBy(asc(solutionLifestyleImages.sortOrder));
  }
  
  async createSolutionLifestyleImage(image: InsertSolutionLifestyleImage): Promise<SolutionLifestyleImage> {
    const [created] = await db.insert(solutionLifestyleImages).values(image).returning();
    return created;
  }
  
  async updateSolutionLifestyleImage(id: string, image: Partial<InsertSolutionLifestyleImage>): Promise<SolutionLifestyleImage> {
    const [updated] = await db.update(solutionLifestyleImages).set(image).where(eq(solutionLifestyleImages.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionLifestyleImage(id: string): Promise<void> {
    await db.delete(solutionLifestyleImages).where(eq(solutionLifestyleImages.id, id));
  }
  
  async deleteSolutionLifestyleImages(pageId: string): Promise<void> {
    await db.delete(solutionLifestyleImages).where(eq(solutionLifestyleImages.solutionPageId, pageId));
  }
  
  // Solution Page Specifications
  async getSolutionSpecifications(pageId: string): Promise<SolutionSpecification[]> {
    return db.select().from(solutionSpecifications).where(eq(solutionSpecifications.solutionPageId, pageId)).orderBy(asc(solutionSpecifications.sortOrder));
  }
  
  async createSolutionSpecification(spec: InsertSolutionSpecification): Promise<SolutionSpecification> {
    const [created] = await db.insert(solutionSpecifications).values(spec).returning();
    return created;
  }
  
  async updateSolutionSpecification(id: string, spec: Partial<InsertSolutionSpecification>): Promise<SolutionSpecification> {
    const [updated] = await db.update(solutionSpecifications).set(spec).where(eq(solutionSpecifications.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionSpecification(id: string): Promise<void> {
    await db.delete(solutionSpecifications).where(eq(solutionSpecifications.id, id));
  }
  
  async deleteSolutionSpecifications(pageId: string): Promise<void> {
    await db.delete(solutionSpecifications).where(eq(solutionSpecifications.solutionPageId, pageId));
  }
  
  // Solution Page Related Links
  async getSolutionRelatedLinks(pageId: string): Promise<SolutionRelatedLink[]> {
    return db.select().from(solutionRelatedLinks).where(eq(solutionRelatedLinks.solutionPageId, pageId)).orderBy(asc(solutionRelatedLinks.sortOrder));
  }
  
  async createSolutionRelatedLink(link: InsertSolutionRelatedLink): Promise<SolutionRelatedLink> {
    const [created] = await db.insert(solutionRelatedLinks).values(link).returning();
    return created;
  }
  
  async updateSolutionRelatedLink(id: string, link: Partial<InsertSolutionRelatedLink>): Promise<SolutionRelatedLink> {
    const [updated] = await db.update(solutionRelatedLinks).set(link).where(eq(solutionRelatedLinks.id, id)).returning();
    return updated;
  }
  
  async deleteSolutionRelatedLink(id: string): Promise<void> {
    await db.delete(solutionRelatedLinks).where(eq(solutionRelatedLinks.id, id));
  }
  
  async deleteSolutionRelatedLinks(pageId: string): Promise<void> {
    await db.delete(solutionRelatedLinks).where(eq(solutionRelatedLinks.solutionPageId, pageId));
  }
  
  // Full solution page with all relations
  async getFullSolutionPage(slug: string): Promise<{
    page: SolutionPage;
    problemPoints: SolutionProblemPoint[];
    features: SolutionFeature[];
    brands: SolutionBrand[];
    caseStudies: SolutionCaseStudy[];
    lifestyleImages: SolutionLifestyleImage[];
    specifications: SolutionSpecification[];
    relatedLinks: SolutionRelatedLink[];
  } | undefined> {
    const page = await this.getSolutionPageBySlug(slug);
    if (!page) return undefined;
    
    const [problemPoints, features, brands, caseStudies, lifestyleImages, specifications, relatedLinks] = await Promise.all([
      this.getSolutionProblemPoints(page.id),
      this.getSolutionFeatures(page.id),
      this.getSolutionBrands(page.id),
      this.getSolutionCaseStudies(page.id),
      this.getSolutionLifestyleImages(page.id),
      this.getSolutionSpecifications(page.id),
      this.getSolutionRelatedLinks(page.id),
    ]);
    
    return { page, problemPoints, features, brands, caseStudies, lifestyleImages, specifications, relatedLinks };
  }
}

export const storage = new DatabaseStorage();
