import type { Express } from "express";
import { createServer, type Server } from "http";
import express from "express";
import path from "path";
import fs from "fs";
import { storage } from "./storage";
import { insertProductSchema, insertMoodboardSchema, insertHeroSlideSchema, insertTestimonialSchema, insertStatSchema, insertBrandLogoSchema, insertFooterLinkSchema, insertSocialLinkSchema, insertNavLinkSchema, insertContactSubmissionSchema, insertCompanyProfileContentSchema, insertSolutionPageSchema, insertSolutionProblemPointSchema, insertSolutionFeatureSchema, insertSolutionBrandSchema, insertSolutionCaseStudySchema, insertSolutionLifestyleImageSchema, insertSolutionSpecificationSchema, insertSolutionRelatedLinkSchema } from "@shared/schema";
import { z } from "zod";
import OpenAI from "openai";
import { removeBackground } from "./removebg";
import fetch from "node-fetch";
import sharp from "sharp";
import { scrapeProductPage } from "./scraper";
import { extractProductDataFromPDF } from "./pdf-extractor";
import multer from "multer";
import { sendMoodboardEmail, sendInternalTeamNotification, sendTestShareEmails, sendConsultationNotification, sendConsultationAcknowledgement } from "./email-service";
import { prepareAURACRMData, sendToAURACRM } from "./aura-integration";
import crypto from "crypto";

// Simple in-memory cache to reduce database calls
const cache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 60 * 1000; // 1 minute cache

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) {
    return entry.data as T;
  }
  cache.delete(key);
  return null;
}

function setCache(key: string, data: any, ttl = CACHE_TTL): void {
  cache.set(key, { data, expires: Date.now() + ttl });
}

function invalidateCache(prefix: string): void {
  const keys = Array.from(cache.keys());
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
    }
  }
}

// Warm up database connection and pre-cache commonly accessed data
async function warmUpDatabase(): Promise<void> {
  try {
    console.log("Warming up database connection...");
    const start = Date.now();
    
    // Make parallel requests to warm up connection and pre-cache data
    const [navLinks, headerLogo, heroSlides] = await Promise.all([
      storage.getNavLinks(true),
      storage.getSetting("header_logo_url"),
      storage.getHeroSlides(true),
    ]);
    
    // Pre-cache the results
    setCache("nav-links-true", navLinks);
    setCache("hero-slides-true", heroSlides);
    if (headerLogo) {
      const headerHeight = await storage.getSetting("header_logo_height");
      setCache("header-settings", {
        headerLogoUrl: headerLogo?.value || null,
        headerLogoHeight: headerHeight?.value ? parseInt(headerHeight.value) : 40,
      });
    }
    
    console.log(`Database warmed up in ${Date.now() - start}ms`);
  } catch (error) {
    console.error("Database warm-up failed:", error);
  }
}

// Export warm-up function for server initialization
export { warmUpDatabase };

// Setting keys constants
const SETTINGS_KEYS = {
  TEAM_NOTIFICATION_EMAILS: 'team_notification_emails',
} as const;

// Helper function to generate unique share token for moodboards
function generateShareToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

// Validation schema for product variants
const variantSchema = z.object({
  finishName: z.string().min(1, "Finish name is required"),
  images: z.array(z.string()).min(1, "At least one image is required per finish"),
  isDefault: z.boolean().optional()
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Configure multer for memory storage (no disk writes)
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit for large manufacturer brochures and images
  fileFilter: (req, file, cb) => {
    console.log('Multer fileFilter - checking file:', file.originalname, 'mimetype:', file.mimetype);
    
    // Accept PDFs and common image formats
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/avif',
      'image/gif'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      console.log('✓ File accepted:', file.originalname);
      cb(null, true);
    } else {
      console.log('✗ File REJECTED:', file.originalname, 'mimetype:', file.mimetype);
      cb(null, false); // Silently reject instead of error
    }
  }
});

// Admin authentication middleware
function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.session?.isAdmin) {
    next();
  } else {
    res.status(401).json({ error: "Unauthorized - Admin login required" });
  }
}

// Helper function to recursively scan directory for image files
async function scanDirectoryForImages(dir: string, baseDir: string): Promise<string[]> {
  const fs = await import("fs/promises");
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      // Recursively scan subdirectories
      const subFiles = await scanDirectoryForImages(fullPath, baseDir);
      files.push(...subFiles);
    } else if (entry.isFile() && /\.(jpg|jpeg|png|gif|webp|avif)$/i.test(entry.name)) {
      // Get relative path from products directory
      const relativePath = path.relative(baseDir, fullPath);
      files.push(relativePath);
    }
  }
  
  return files;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Serve static files from attached_assets
  app.use('/attached_assets', express.static(path.join(process.cwd(), 'attached_assets')));
  
  // ============================================
  // Admin Authentication Routes
  // ============================================
  
  // Check if user is logged in as admin
  app.get("/api/auth/status", (req, res) => {
    res.json({ isAdmin: req.session?.isAdmin || false });
  });
  
  // Simple rate limiting for login attempts (in-memory, resets on restart)
  const loginAttempts = new Map<string, { count: number; lastAttempt: number }>();
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes
  
  // Admin login
  app.post("/api/auth/login", (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    
    // Check rate limiting
    const attempts = loginAttempts.get(clientIp);
    if (attempts) {
      if (now - attempts.lastAttempt < LOCKOUT_DURATION && attempts.count >= MAX_LOGIN_ATTEMPTS) {
        const remainingTime = Math.ceil((LOCKOUT_DURATION - (now - attempts.lastAttempt)) / 60000);
        return res.status(429).json({ 
          error: `Too many login attempts. Please try again in ${remainingTime} minutes.` 
        });
      }
      // Reset if lockout period has passed
      if (now - attempts.lastAttempt >= LOCKOUT_DURATION) {
        loginAttempts.delete(clientIp);
      }
    }
    
    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD;
    
    if (!adminPassword) {
      console.error("ADMIN_PASSWORD environment variable not set");
      return res.status(500).json({ error: "Admin authentication not configured" });
    }
    
    if (password === adminPassword) {
      // Clear failed attempts on successful login
      loginAttempts.delete(clientIp);
      req.session.isAdmin = true;
      res.json({ success: true, message: "Logged in successfully" });
    } else {
      // Track failed attempt
      const currentAttempts = loginAttempts.get(clientIp) || { count: 0, lastAttempt: now };
      loginAttempts.set(clientIp, { 
        count: currentAttempts.count + 1, 
        lastAttempt: now 
      });
      res.status(401).json({ error: "Invalid password" });
    }
  });
  
  // Admin logout
  app.post("/api/auth/logout", (req, res) => {
    req.session.isAdmin = false;
    req.session.destroy((err) => {
      if (err) {
        console.error("Error destroying session:", err);
      }
      res.json({ success: true, message: "Logged out successfully" });
    });
  });
  
  // Test endpoint for share email templates (admin only)
  app.post("/api/test-share-emails", requireAdmin, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email address required" });
      }
      
      const result = await sendTestShareEmails(email);
      res.json({ 
        success: true, 
        message: `Test emails sent to ${email}`,
        ...result 
      });
    } catch (error: any) {
      console.error("Test email error:", error);
      res.status(500).json({ error: error.message || "Failed to send test emails" });
    }
  });
  
  // AI-powered showcase search
  app.post("/api/showcase/search", async (req, res) => {
    try {
      const { query } = req.body;

      if (!query || typeof query !== "string") {
        return res.status(400).json({ error: "Query is required" });
      }

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an AI assistant for Trescent Lifestyles, a luxury smart home company. 
            
Available projects (by ID):
1. Mumbai Penthouse - Lutron Lighting Control - Forbes-listed Industrialist
2. Steinway Lyngdorf Private Cinema - Bollywood Celebrity - THX Certified Home Theater
3. C SEED Outdoor Entertainment - YPO Member - 201-inch outdoor display
4. Crestron Whole-Home Automation - Reliance Group - India's largest automated residence (1,20,000 sq ft)
5. Basalte Touch Interfaces - Architect Residence - Minimalist control panels
6. Sonos Multi-Room Audio - Business Family - 32-zone audio system
7. Climate & Shading Automation - Private Estate - Weather-responsive controls
8. Security & Access Control - Corporate Headquarters - AI surveillance and biometrics

Based on the user's natural language query, return:
1. An array of project IDs that match their search (between 1-8)
2. A friendly message explaining what you found

Return ONLY a JSON object in this exact format (no markdown, no extra text):
{"projectIds": [array of numbers], "message": "brief explanation"}`
          },
          {
            role: "user",
            content: query
          }
        ],
        temperature: 0.7,
      });

      const responseText = completion.choices[0]?.message?.content;
      if (!responseText) {
        return res.status(500).json({ error: "No response from AI" });
      }

      const result = JSON.parse(responseText);
      res.json(result);
    } catch (error: any) {
      console.error("AI search error:", error);
      res.status(500).json({ error: error.message || "Search failed" });
    }
  });

  // Product CRUD routes
  app.get("/api/products", async (req, res) => {
    try {
      const cacheKey = "products-all";
      const cached = getCached(cacheKey);
      if (cached) {
        return res.json(cached);
      }
      
      const productList = await storage.getAllProducts();
      
      // Enrich products with variant data if they have variants
      const enrichedProducts = await Promise.all(
        productList.map(async (product) => {
          if (product.hasVariants) {
            const variants = await storage.getProductVariants(product.id);
            return { ...product, variants };
          }
          return product;
        })
      );
      
      setCache(cacheKey, enrichedProducts, 30 * 1000); // Cache products for 30s
      res.json(enrichedProducts);
    } catch (error: any) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: error.message || "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.getProduct(req.params.id);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      
      // Enrich with variant data if product has variants
      if (product.hasVariants) {
        const variants = await storage.getProductVariants(product.id);
        return res.json({ ...product, variants });
      }
      
      res.json(product);
    } catch (error: any) {
      console.error("Error fetching product:", error);
      res.status(500).json({ error: error.message || "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const { variants, ...productData } = req.body;
      const validatedData = insertProductSchema.parse(productData);
      
      // Validate variant consistency
      if (validatedData.hasVariants) {
        if (!variants || !Array.isArray(variants) || variants.length === 0) {
          return res.status(400).json({ error: "Products with variants must have at least one finish" });
        }
        // Validate each variant object
        try {
          z.array(variantSchema).parse(variants);
        } catch (validationError: any) {
          return res.status(400).json({ error: `Invalid variant data: ${validationError.message}` });
        }
      } else if (variants && Array.isArray(variants) && variants.length > 0) {
        return res.status(400).json({ error: "Cannot add variants to a product without hasVariants enabled" });
      }
      
      const product = await storage.createProduct(validatedData);
      
      // Handle variants if hasVariants is true
      if (product.hasVariants && variants && Array.isArray(variants)) {
        for (const variant of variants) {
          await storage.createProductVariant({
            productId: product.id,
            finishName: variant.finishName,
            images: variant.images,
            isDefault: variant.isDefault || false
          });
        }
      }
      
      res.status(201).json(product);
    } catch (error: any) {
      console.error("Error creating product:", error);
      res.status(400).json({ error: error.message || "Failed to create product" });
    }
  });

  app.patch("/api/products/:id", async (req, res) => {
    try {
      const { variants, ...productData } = req.body;
      const validatedData = insertProductSchema.partial().parse(productData);
      
      // Get current product to determine final state
      const currentProduct = await storage.getProduct(req.params.id);
      if (!currentProduct) {
        return res.status(404).json({ error: "Product not found" });
      }
      
      // Determine final hasVariants state (use new value if provided, otherwise keep current)
      const finalHasVariants = validatedData.hasVariants !== undefined 
        ? validatedData.hasVariants 
        : currentProduct.hasVariants;
      
      // Validate variant consistency
      if (finalHasVariants) {
        // If product has variants, variants array must be provided and non-empty
        if (!variants || !Array.isArray(variants) || variants.length === 0) {
          return res.status(400).json({ error: "Products with variants must have at least one finish" });
        }
        // Validate each variant object structure
        try {
          z.array(variantSchema).parse(variants);
        } catch (validationError: any) {
          return res.status(400).json({ error: `Invalid variant data: ${validationError.message}` });
        }
      } else {
        // If product doesn't have variants, variants array must be empty or not provided
        if (variants && Array.isArray(variants) && variants.length > 0) {
          return res.status(400).json({ error: "Cannot add variants to a product without hasVariants enabled" });
        }
      }
      
      // Update product first
      const product = await storage.updateProduct(req.params.id, validatedData);
      
      // Handle variants atomically
      try {
        if (finalHasVariants && variants && Array.isArray(variants)) {
          // Clear existing variants and recreate with new data
          await storage.deleteProductVariants(req.params.id);
          
          for (const variant of variants) {
            await storage.createProductVariant({
              productId: req.params.id,
              finishName: variant.finishName,
              images: variant.images,
              isDefault: variant.isDefault || false
            });
          }
        } else if (!finalHasVariants) {
          // Remove all variants if hasVariants is false
          await storage.deleteProductVariants(req.params.id);
        }
      } catch (variantError: any) {
        console.error("Error updating variants:", variantError);
        throw new Error(`Product updated but variant operation failed: ${variantError.message}`);
      }
      
      res.json(product);
    } catch (error: any) {
      console.error("Error updating product:", error);
      res.status(400).json({ error: error.message || "Failed to update product" });
    }
  });

  app.post("/api/products/bulk-delete", async (req, res) => {
    try {
      const { productIds } = req.body;
      
      if (!Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ error: "Product IDs array is required" });
      }
      
      let deletedCount = 0;
      for (const id of productIds) {
        try {
          await storage.deleteProduct(id);
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete product ${id}:`, error);
        }
      }
      
      res.json({ success: true, deletedCount });
    } catch (error: any) {
      console.error("Error bulk deleting products:", error);
      res.status(500).json({ error: error.message || "Failed to bulk delete products" });
    }
  });

  app.post("/api/product-images/bulk-delete", async (req, res) => {
    try {
      const { imagePaths } = req.body;
      
      if (!Array.isArray(imagePaths) || imagePaths.length === 0) {
        return res.status(400).json({ error: "Image paths array is required" });
      }
      
      let deletedCount = 0;
      const productsDir = path.join(process.cwd(), "attached_assets", "products");
      
      for (const imagePath of imagePaths) {
        try {
          const fullPath = path.join(productsDir, imagePath);
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            deletedCount++;
          }
        } catch (error) {
          console.error(`Failed to delete image ${imagePath}:`, error);
        }
      }
      
      res.json({ success: true, deletedCount });
    } catch (error: any) {
      console.error("Error bulk deleting images:", error);
      res.status(500).json({ error: error.message || "Failed to bulk delete images" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    try {
      await storage.deleteProduct(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting product:", error);
      res.status(500).json({ error: error.message || "Failed to delete product" });
    }
  });

  // Product variants routes
  app.get("/api/products/:id/variants", async (req, res) => {
    try {
      const variants = await storage.getProductVariants(req.params.id);
      res.json(variants);
    } catch (error: any) {
      console.error("Error fetching product variants:", error);
      res.status(500).json({ error: error.message || "Failed to fetch variants" });
    }
  });

  // List available product images (recursively scan subdirectories)
  app.get("/api/product-images", async (req, res) => {
    try {
      const fs = await import("fs/promises");
      const productsDir = path.join(process.cwd(), "attached_assets", "products");
      
      // Ensure directory exists
      try {
        await fs.access(productsDir);
      } catch {
        return res.json([]);
      }
      
      const imageFiles = await scanDirectoryForImages(productsDir, productsDir);
      res.json(imageFiles);
    } catch (error: any) {
      console.error("Error listing product images:", error);
      res.status(500).json({ error: error.message || "Failed to list images" });
    }
  });

  // Delete a product image
  app.delete("/api/product-images/:imagePath(*)", async (req, res) => {
    try {
      const fs = await import("fs/promises");
      const imagePath = req.params.imagePath;
      
      if (!imagePath) {
        return res.status(400).json({ error: "Image path is required" });
      }
      
      const fullPath = path.join(process.cwd(), "attached_assets", "products", imagePath);
      
      // Ensure the path is within the products directory (security check)
      const productsDir = path.join(process.cwd(), "attached_assets", "products");
      if (!fullPath.startsWith(productsDir)) {
        return res.status(403).json({ error: "Invalid image path" });
      }
      
      // Check if file exists
      try {
        await fs.access(fullPath);
      } catch {
        return res.status(404).json({ error: "Image not found" });
      }
      
      // Delete the file
      await fs.unlink(fullPath);
      res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting image:", error);
      res.status(500).json({ error: error.message || "Failed to delete image" });
    }
  });

  // AI autofill product details from image
  app.post("/api/autofill-product", async (req, res) => {
    try {
      const { imageUrl } = req.body;

      if (!imageUrl || typeof imageUrl !== "string") {
        return res.status(400).json({ error: "Image URL is required" });
      }

      // Fetch the image and convert to base64
      let base64Image: string;
      let mimeType: string;
      try {
        const imageResponse = await fetch(imageUrl);
        if (!imageResponse.ok) {
          return res.status(400).json({ error: "Failed to fetch image" });
        }
        
        // Get actual MIME type from response headers
        const contentType = imageResponse.headers.get('content-type');
        const originalMimeType = contentType || 'image/jpeg';
        
        // OpenAI supports: png, jpeg, gif, webp (NOT avif)
        const supportedFormats = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
        
        let imageBuffer = await imageResponse.buffer();
        
        // Convert unsupported formats (like AVIF) to JPEG
        if (!supportedFormats.includes(originalMimeType)) {
          console.log(`Converting ${originalMimeType} to JPEG for OpenAI compatibility`);
          try {
            // Convert to JPEG with Sharp
            const convertedBuffer = await sharp(imageBuffer)
              .jpeg({ quality: 90, force: true })
              .toBuffer();
            
            // Validate conversion succeeded
            const metadata = await sharp(convertedBuffer).metadata();
            if (metadata.format !== 'jpeg') {
              throw new Error(`Conversion failed: output format is ${metadata.format}, not jpeg`);
            }
            
            imageBuffer = convertedBuffer;
            mimeType = 'image/jpeg';
            console.log(`Successfully converted ${originalMimeType} to JPEG`);
          } catch (conversionError: any) {
            console.error("Sharp conversion error:", conversionError);
            return res.status(400).json({ 
              error: "Image format conversion failed",
              details: `Could not convert ${originalMimeType} to supported format: ${conversionError.message}`
            });
          }
        } else {
          mimeType = originalMimeType;
        }
        
        base64Image = imageBuffer.toString("base64");
      } catch (fetchError: any) {
        console.error("Image fetch error:", fetchError);
        return res.status(400).json({ error: "Could not load image" });
      }

      const dataUrl = `data:${mimeType};base64,${base64Image}`;

      // Use OpenAI GPT-4o-mini with vision to analyze the product image
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert at analyzing smart home product images and identifying technical details.

Focus on VISUAL ANALYSIS ONLY. Examine the image carefully and provide:
1. A detailed description (2-3 sentences) highlighting:
   - Materials (e.g., copper finish, brushed aluminum, glass, matte black)
   - Physical characteristics (e.g., touchscreen, 5-inch display, keypad with 6 buttons)
   - Visible features (e.g., dimming controls, LED indicators, wireless antenna)
   - Form factor (e.g., wall-mounted, tabletop, in-wall)
   
2. Relevant technical tags (5-7 keywords) based on what you SEE:
   - Materials: "copper", "aluminum", "glass", "metal"
   - Interface type: "touchscreen", "keypad", "button", "slider"
   - Size indicators: "compact", "large", "5-inch", "wall-plate"
   - Features: "wireless", "LED", "dimmer", "multi-zone"
   - Finish: "brushed", "matte", "gloss", "premium"

Do NOT guess the brand, product name, or category - the user will provide those.
Focus ONLY on describing what you can physically see in the image.

Return ONLY a JSON object in this exact format (no markdown, no extra text):
{
  "description": "Detailed visual description based on the image",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]
}`
          },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: {
                  url: dataUrl
                }
              },
              {
                type: "text",
                text: "Analyze this smart home product image and provide the details in the specified JSON format."
              }
            ]
          }
        ],
        temperature: 0.3,
        max_tokens: 800
      });

      const responseText = completion.choices[0]?.message?.content;
      if (!responseText) {
        return res.status(500).json({ error: "No response from AI" });
      }

      const result = JSON.parse(responseText);
      res.json(result);
    } catch (error: any) {
      console.error("AI autofill error:", error);
      res.status(500).json({ 
        error: error.message || "Autofill failed",
        details: error.toString()
      });
    }
  });

  // Web scraping endpoint for product data extraction
  app.post("/api/scrape-product", async (req, res) => {
    try {
      const { url, useAI } = req.body;

      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "URL is required" });
      }

      // Validate URL format
      try {
        new URL(url);
      } catch {
        return res.status(400).json({ error: "Invalid URL format" });
      }

      // Scrape the product page
      const scrapedData = await scrapeProductPage(url, { 
        useAI: useAI === true,
        timeout: 15000 
      });

      res.json(scrapedData);
    } catch (error: any) {
      console.error("Scraping error:", error);
      
      // Provide helpful error messages
      let statusCode = 500;
      let message = error.message || "Scraping failed";
      
      if (message.includes('not in allowlist')) {
        statusCode = 403;
      } else if (message.includes('robots.txt')) {
        statusCode = 403;
      } else if (message.includes('Failed to fetch')) {
        statusCode = 400;
      } else if (message.includes('Could not extract')) {
        statusCode = 422;
      }
      
      res.status(statusCode).json({ 
        error: message,
        details: error.toString()
      });
    }
  });

  // PDF brochure extraction endpoint
  app.post("/api/extract-from-pdf", upload.single('pdf'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "PDF file is required" });
      }

      // Parse optional product context from request body
      const productContext = {
        name: req.body.name,
        brand: req.body.brand,
        category: req.body.category
      };

      // Parse text-only option
      const textOnly = req.body.textOnly === 'true';

      // Extract product data from PDF
      const extractedData = await extractProductDataFromPDF(
        req.file.buffer,
        productContext,
        { skipImages: textOnly }
      );

      res.json(extractedData);
    } catch (error: any) {
      console.error("PDF extraction error:", error);
      
      let statusCode = 500;
      let message = error.message || "PDF extraction failed";
      
      if (message.includes('Could not extract meaningful text')) {
        statusCode = 422;
      } else if (message.includes('OPENAI_API_KEY')) {
        statusCode = 500;
      }
      
      res.status(statusCode).json({ 
        error: message,
        details: error.toString()
      });
    }
  });

  // Bulk image upload endpoint
  app.post("/api/upload-images", upload.array('images', 50), async (req, res) => {
    try {
      console.log('Upload request received');
      console.log('req.files:', req.files);
      console.log('req.body:', req.body);
      console.log('req.file:', (req as any).file);
      
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        return res.status(400).json({ error: "No images provided" });
      }

      const uploadedFiles: string[] = [];
      const productsDir = path.join(process.cwd(), "attached_assets", "products");
      
      // Ensure directory exists
      await fs.promises.mkdir(productsDir, { recursive: true });

      for (const file of req.files) {
        // Generate unique filename with timestamp
        const timestamp = Date.now();
        const ext = path.extname(file.originalname);
        const basename = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9-_]/g, '_');
        const filename = `${basename}_${timestamp}${ext}`;
        const filepath = path.join(productsDir, filename);

        // Save file
        await fs.promises.writeFile(filepath, file.buffer);
        uploadedFiles.push(filename);
      }

      res.json({ 
        success: true,
        files: uploadedFiles,
        count: uploadedFiles.length
      });
    } catch (error: any) {
      console.error("Image upload error:", error);
      res.status(500).json({ 
        error: error.message || "Image upload failed",
        details: error.toString()
      });
    }
  });

  // Solution page image upload endpoint (admin only)
  app.post("/api/upload-solution-image", requireAdmin, upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image provided" });
      }
      
      // Validate image mimetype
      if (!req.file.mimetype.startsWith('image/')) {
        return res.status(400).json({ error: "Only image files are allowed" });
      }

      const solutionsDir = path.join(process.cwd(), "attached_assets", "website", "solutions");
      
      // Ensure directory exists
      await fs.promises.mkdir(solutionsDir, { recursive: true });

      // Generate unique filename with timestamp
      const timestamp = Date.now();
      const ext = path.extname(req.file.originalname);
      const basename = path.basename(req.file.originalname, ext).replace(/[^a-zA-Z0-9-_]/g, '_');
      const filename = `${basename}_${timestamp}${ext}`;
      const filepath = path.join(solutionsDir, filename);

      // Save file
      await fs.promises.writeFile(filepath, req.file.buffer);

      const imageUrl = `/attached_assets/website/solutions/${filename}`;

      res.json({ 
        success: true,
        url: imageUrl,
        filename: filename
      });
    } catch (error: any) {
      console.error("Solution image upload error:", error);
      res.status(500).json({ 
        error: error.message || "Image upload failed"
      });
    }
  });

  // Background removal endpoint - now saves directly to file
  app.post("/api/remove-background", async (req, res) => {
    try {
      const { imageUrl, originalFilename } = req.body;

      if (!imageUrl || typeof imageUrl !== "string") {
        return res.status(400).json({ error: "Image URL is required" });
      }

      if (!originalFilename || typeof originalFilename !== "string") {
        return res.status(400).json({ error: "Original filename is required" });
      }

      // Fetch the image from the URL
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        return res.status(400).json({ error: "Failed to fetch image from URL" });
      }

      const imageBuffer = await imageResponse.buffer();

      // Remove background using Remove.bg API
      const processedImageBuffer = await removeBackground(imageBuffer, {
        size: "full", // Full resolution for best quality
        format: "png",
        channels: "rgba",
      });

      // Save directly to file with _nobg suffix
      const ext = path.extname(originalFilename);
      const basename = path.basename(originalFilename, ext);
      const newFilename = `${basename}_nobg.png`; // Always save as PNG for transparency
      const filepath = path.join(process.cwd(), "attached_assets", "products", newFilename);

      await fs.promises.writeFile(filepath, processedImageBuffer);

      res.json({ 
        filename: newFilename,
        processedImageUrl: `/attached_assets/products/${newFilename}`
      });
    } catch (error: any) {
      console.error("Background removal error:", error);
      res.status(500).json({ 
        error: error.message || "Background removal failed",
        details: error.toString()
      });
    }
  });

  app.post("/api/save-processed-image", async (req, res) => {
    try {
      const { originalFilename, dataUri } = req.body;

      if (!originalFilename || typeof originalFilename !== "string") {
        return res.status(400).json({ error: "Original filename is required" });
      }

      if (!dataUri || typeof dataUri !== "string" || !dataUri.startsWith("data:")) {
        return res.status(400).json({ error: "Valid data URI is required" });
      }

      // Extract base64 data from data URI
      const base64Data = dataUri.split(",")[1];
      if (!base64Data) {
        return res.status(400).json({ error: "Invalid data URI format" });
      }

      const buffer = Buffer.from(base64Data, "base64");

      // Generate new filename with "_nobg" suffix
      const ext = path.extname(originalFilename);
      const basename = path.basename(originalFilename, ext);
      const newFilename = `${basename}_nobg${ext}`;
      const filepath = path.join(process.cwd(), "attached_assets", "products", newFilename);

      // Save the processed image
      await fs.promises.writeFile(filepath, buffer);

      res.json({ filename: newFilename });
    } catch (error: any) {
      console.error("Save processed image error:", error);
      res.status(500).json({ 
        error: error.message || "Failed to save processed image",
        details: error.toString()
      });
    }
  });

  // Temporary endpoint to generate sample PDF (for preview only)
  app.get("/api/moodboards/sample-pdf", async (req, res) => {
    try {
      const { generateMoodboardPDF } = await import("./pdf-generator");
      const layoutStyle = (req.query.style as 'standard' | 'magazine') || 'magazine';
      
      // Use hardcoded test products for PDF preview
      const testProducts = [
        {
          id: "test-1",
          name: "Sentido 2-Button",
          brand: "Basalte",
          category: "Lighting Control",
          description: "Elegant lighting control keypad designed for smart homes",
          images: ["/attached_assets/products/Basalte_Sentido_switch_brushed_aluminium_1764005707350_nobg.png"],
          imageType: "close-up",
          lifestyleImages: [],
          orientation: "square",
          aspectRatio: "1.0",
          sku: null,
          manufacturerUrl: "https://basalte.be",
          specSheetUrl: "https://basalte.be/en/product/sentido",
          tags: ["lighting control"],
          hasVariants: false,
          featured: false,
          useCases: [],
          capabilities: [],
          roomTypes: [],
          priceTier: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          selectedImageIndex: 0,
        },
        {
          id: "test-2",
          name: "Deseo",
          brand: "Basalte",
          category: "Audio Systems",
          description: "Premium in-wall speakers for distributed audio",
          images: ["/attached_assets/products/Basalte_Sentido_switch_brushed_aluminium_1764005707350_nobg.png"],
          imageType: "close-up",
          lifestyleImages: [],
          orientation: "square",
          aspectRatio: "1.0",
          sku: null,
          manufacturerUrl: "https://basalte.be",
          specSheetUrl: "https://basalte.be",
          tags: ["audio", "in-wall"],
          hasVariants: false,
          featured: false,
          useCases: [],
          capabilities: [],
          roomTypes: [],
          priceTier: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          selectedImageIndex: 0,
        },
        {
          id: "test-3",
          name: "Auro",
          brand: "Basalte",
          category: "Home Theater",
          description: "Motorized projection screen for luxury home theaters",
          images: ["/attached_assets/products/Basalte_Sentido_switch_brushed_aluminium_1764005707350_nobg.png"],
          imageType: "close-up",
          lifestyleImages: [],
          orientation: "square",
          aspectRatio: "1.0",
          sku: null,
          manufacturerUrl: "https://basalte.be",
          specSheetUrl: "https://basalte.be",
          tags: ["home theater", "projection"],
          hasVariants: false,
          featured: false,
          useCases: [],
          capabilities: [],
          roomTypes: [],
          priceTier: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          selectedImageIndex: 0,
        },
      ];

      const pdfFilepath = await generateMoodboardPDF({
        products: testProducts,
        userName: "John Designer",
        userEmail: "john@designstudio.com",
        clientName: "Premium Client LLC",
        projectName: "Luxury Penthouse Mumbai",
        projectLocation: "Mumbai, India",
        layoutStyle,
      });

      const downloadName = `moodboard-sample-${layoutStyle}.pdf`;
      res.download(pdfFilepath, downloadName);
    } catch (error: any) {
      console.error("Sample PDF generation error:", error);
      res.status(500).json({ error: error.message || "Failed to generate sample PDF" });
    }
  });

  // Moodboard lead capture endpoint (public for prospect submissions)
  // Note: This is intentionally public to allow website visitors to submit moodboards
  // Designer submissions → AURA creates/updates Firm records (handles deduplication)
  // Homeowner submissions → AURA creates Lead records
  // AURA backend handles: PDF generation, email delivery, CRM integration
  app.post("/api/moodboards", async (req, res) => {
    try {
      const validatedData = insertMoodboardSchema.parse(req.body);
      
      // Generate unique share token for flipbook viewing
      const shareToken = generateShareToken();
      const dataWithToken = { ...validatedData, shareToken };

      const moodboard = await storage.createMoodboard(dataWithToken);
      console.log(`✅ Moodboard saved: ${moodboard.id} (${validatedData.userType}) - Share Token: ${shareToken}`);

      const products = validatedData.productData 
        ? JSON.parse(validatedData.productData) 
        : [];

      if (products.length === 0) {
        res.json({ 
          success: true, 
          id: moodboard.id,
          message: "Moodboard saved successfully." 
        });
        return;
      }

      const replyToEmail = process.env.TRESCENT_REPLY_TO_EMAIL || 'info@trescent.com';
      let emailSuccess = false;
      let auraSuccess = false;
      let emailError: string | null = null;
      let auraError: string | null = null;
      let emailResult: { pdfBase64: string; flipbookUrl: string | null } | null = null;
      
      try {
        emailResult = await sendMoodboardEmail({
          moodboard,
          products,
          replyToEmail,
          replyToName: 'Trescent Lifestyles Team',
        });
        emailSuccess = true;
      } catch (error: any) {
        emailError = error.message;
        console.error(`❌ Email delivery failed for moodboard ${moodboard.id}:`, error.message);
      }

      try {
        const auraCRMData = prepareAURACRMData(moodboard, products);
        await sendToAURACRM(auraCRMData);
        auraSuccess = true;
      } catch (error: any) {
        auraError = error.message;
        console.error(`❌ AURA CRM sync failed for moodboard ${moodboard.id}:`, error.message);
      }
      
      // Send internal team notification (non-blocking) - includes PDF attachment and flipbook link
      try {
        const teamEmailsSetting = await storage.getSetting(SETTINGS_KEYS.TEAM_NOTIFICATION_EMAILS);
        if (teamEmailsSetting && teamEmailsSetting.value) {
          const teamEmails = JSON.parse(teamEmailsSetting.value) as string[];
          if (teamEmails.length > 0) {
            await sendInternalTeamNotification({
              moodboard,
              products,
              recipientEmails: teamEmails,
              pdfBase64: emailResult?.pdfBase64,
              flipbookUrl: emailResult?.flipbookUrl,
            });
            console.log(`✅ Internal team notification sent for moodboard ${moodboard.id}`);
          }
        }
      } catch (internalError: any) {
        // Log but don't fail the request for internal notification errors
        console.error(`⚠️ Internal team notification failed for moodboard ${moodboard.id}:`, internalError.message);
      }

      if (!emailSuccess && !auraSuccess) {
        res.status(500).json({ 
          error: "Moodboard saved, but we encountered issues sending your email and processing your request. Our team has been notified and will contact you shortly.",
          emailError,
          auraError,
          id: moodboard.id
        });
      } else if (!emailSuccess || !auraSuccess) {
        res.status(207).json({ 
          success: true, 
          id: moodboard.id,
          warning: !emailSuccess 
            ? "Moodboard saved and CRM updated, but email delivery encountered an issue. We'll send your moodboard shortly."
            : "Moodboard sent via email, but CRM processing encountered an issue. Our team will follow up with you shortly.",
          emailError: emailError || undefined,
          auraError: auraError || undefined
        });
      } else {
        res.json({ 
          success: true, 
          id: moodboard.id,
          message: "Thank you! We've sent your personalized moodboard PDF to your email. Our team will review your selections and contact you within 24 hours." 
        });
      }
    } catch (error: any) {
      console.error("❌ Error creating moodboard:", error);
      res.status(500).json({ error: error.message || "Failed to create moodboard" });
    }
  });
  
  // Public route: Get moodboard by share token (for flipbook viewer)
  // This is intentionally public to allow prospects to view their moodboards
  // IMPORTANT: Only returns sanitized data (NO PII) for public viewing
  app.get("/api/moodboards/share/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const moodboard = await storage.getMoodboardByShareToken(token);
      
      if (!moodboard) {
        return res.status(404).json({ error: "Moodboard not found" });
      }
      
      // Sanitize response: ONLY return data needed for public flipbook viewing
      // Exclude all PII and internal fields to protect user privacy
      const sanitizedResponse = {
        id: moodboard.id,
        // Project/presentation info (safe for public viewing)
        projectName: moodboard.projectName,
        projectLocation: moodboard.projectLocation,
        layoutStyle: moodboard.layoutStyle,
        // Product data for flipbook rendering
        productData: moodboard.productData,
        // Public display fields only
        userType: moodboard.userType, // "designer" or "homeowner" (generic type, no personal info)
        
        // EXCLUDED FIELDS (contain PII):
        // - userName, userEmail (contact details)
        // - clientName (client privacy)
        // - projectDetails (may contain sensitive info)
        // - propertyType, propertySize, budgetRange (homeowner financial info)
        // - designerEmail, designerName, sendToDesigner (contact details)
        // - crmStatus, crmNotes, auraProcessed (internal fields)
        // - All other internal/tracking fields
      };
      
      res.json(sanitizedResponse);
    } catch (error: any) {
      console.error("Error fetching moodboard by share token:", error);
      res.status(500).json({ error: error.message || "Failed to fetch moodboard" });
    }
  });

  // Admin endpoint: Regenerate PDF for a moodboard (used for development/testing)
  app.post("/api/regenerate-pdf/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Validate token format
      if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
        return res.status(400).json({ error: "Invalid token format" });
      }
      
      // Get moodboard by share token
      const moodboard = await storage.getMoodboardByShareToken(token);
      if (!moodboard) {
        return res.status(404).json({ error: "Moodboard not found" });
      }
      
      // Get product data from moodboard (stored as JSON string in productData field)
      let productData: any[] = [];
      try {
        productData = moodboard.productData ? JSON.parse(moodboard.productData as string) : [];
      } catch (e) {
        console.error("Failed to parse productData:", e);
        productData = [];
      }
      
      if (!Array.isArray(productData) || productData.length === 0) {
        return res.status(400).json({ error: "Moodboard has no products to regenerate" });
      }
      
      // Product data already contains all necessary info including selectedImageIndex
      const productsWithVariants = productData.map((product: any) => ({
        ...product,
        selectedImageIndex: product.selectedImageIndex || 0
      }));
      
      // Import and call PDF generator
      const { generateMoodboardPDF } = await import('./pdf-generator');
      const pdfPath = await generateMoodboardPDF({
        products: productsWithVariants,
        userName: moodboard.userName || undefined,
        userEmail: moodboard.userEmail || undefined,
        firmName: moodboard.firmName || undefined,
        clientName: moodboard.clientName || undefined,
        projectName: moodboard.projectName || undefined,
        projectLocation: moodboard.projectLocation || undefined,
        layoutStyle: 'magazine', // Always use magazine layout
        shareToken: token
      });
      
      res.json({ 
        success: true, 
        message: "PDF regenerated successfully",
        pdfPath 
      });
    } catch (error: any) {
      console.error("Error regenerating PDF:", error);
      res.status(500).json({ error: error.message || "Failed to regenerate PDF" });
    }
  });
  
  // Admin endpoint: Resend moodboard email (regenerates PDF and sends email)
  app.post("/api/moodboards/:id/resend-email", async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get moodboard by ID
      const moodboard = await storage.getMoodboard(id);
      if (!moodboard) {
        return res.status(404).json({ error: "Moodboard not found" });
      }
      
      // Get product data from moodboard
      let productData: any[] = [];
      try {
        productData = moodboard.productData ? JSON.parse(moodboard.productData as string) : [];
      } catch (e) {
        console.error("Failed to parse productData:", e);
        productData = [];
      }
      
      if (!Array.isArray(productData) || productData.length === 0) {
        return res.status(400).json({ error: "Moodboard has no products" });
      }
      
      // Product data already contains all necessary info including selectedImageIndex
      const productsWithVariants = productData.map((product: any) => ({
        ...product,
        selectedImageIndex: product.selectedImageIndex || 0
      }));
      
      // Get reply-to email from env
      const replyToEmail = process.env.TRESCENT_REPLY_TO_EMAIL || 'info@trescent.com';
      
      console.log(`🔄 Resending email for moodboard ${moodboard.id} to ${moodboard.userEmail}`);
      
      // Send the email with PDF
      const emailResult = await sendMoodboardEmail({
        moodboard,
        products: productsWithVariants,
        replyToEmail,
        replyToName: 'Trescent Lifestyles Team',
      });
      
      console.log(`✅ Email resent successfully for moodboard ${moodboard.id}`);
      
      res.json({ 
        success: true, 
        message: "Email sent successfully",
        flipbookUrl: emailResult?.flipbookUrl || null
      });
    } catch (error: any) {
      console.error("Error resending moodboard email:", error);
      res.status(500).json({ error: error.message || "Failed to resend email" });
    }
  });

  // Note: GET/PATCH/DELETE endpoints for moodboards are intentionally not exposed to prevent PII exposure
  // AURA backend business intelligence platform accesses the database directly to:
  // - Process moodboards (generate PDFs, send emails with attachments)
  // - Manage CRM (create Firms from designers, create Leads from homeowners)
  // - Update lead status, add notes, track follow-ups

  // Public route: Serve PDF by share token (for flipbook viewer and downloads)
  // Security: Only serves PDFs that have a corresponding moodboard with matching share token
  app.get("/api/pdf/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Sanitize token to prevent directory traversal
      if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
        return res.status(400).json({ error: "Invalid token format" });
      }
      
      // Verify the share token exists in the database
      const moodboard = await storage.getMoodboardByShareToken(token);
      if (!moodboard) {
        return res.status(404).json({ error: "PDF not found" });
      }
      
      // Construct the PDF file path (sanitized filename)
      const pdfDir = path.join(process.cwd(), 'private', 'moodboard-pdfs');
      const pdfPath = path.join(pdfDir, `moodboard-${token}.pdf`);
      
      // Security: Ensure the resolved path is within the expected directory
      const resolvedPath = path.resolve(pdfPath);
      if (!resolvedPath.startsWith(path.resolve(pdfDir))) {
        return res.status(400).json({ error: "Invalid path" });
      }
      
      // Check if PDF file exists
      if (!fs.existsSync(pdfPath)) {
        return res.status(404).json({ error: "PDF not yet generated" });
      }
      
      // Get file stats for caching and Content-Length
      const stats = fs.statSync(pdfPath);
      
      // Set caching headers (cache for 1 hour, revalidate)
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', stats.size);
      res.setHeader('Cache-Control', 'private, max-age=3600, must-revalidate');
      res.setHeader('ETag', `"${stats.mtime.getTime()}-${stats.size}"`);
      res.setHeader('Content-Disposition', `inline; filename="moodboard.pdf"`);
      
      // Stream the PDF file
      const stream = fs.createReadStream(pdfPath);
      stream.on('error', (err) => {
        console.error('PDF stream error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to stream PDF" });
        }
      });
      stream.pipe(res);
    } catch (error: any) {
      console.error("Error serving PDF:", error);
      res.status(500).json({ error: error.message || "Failed to serve PDF" });
    }
  });

  // Public route: Download PDF by share token
  app.get("/api/pdf/:token/download", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Sanitize token to prevent directory traversal
      if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
        return res.status(400).json({ error: "Invalid token format" });
      }
      
      // Verify the share token exists in the database
      const moodboard = await storage.getMoodboardByShareToken(token);
      if (!moodboard) {
        return res.status(404).json({ error: "PDF not found" });
      }
      
      // Construct the PDF file path (sanitized filename)
      const pdfDir = path.join(process.cwd(), 'private', 'moodboard-pdfs');
      const pdfPath = path.join(pdfDir, `moodboard-${token}.pdf`);
      
      // Security: Ensure the resolved path is within the expected directory
      const resolvedPath = path.resolve(pdfPath);
      if (!resolvedPath.startsWith(path.resolve(pdfDir))) {
        return res.status(400).json({ error: "Invalid path" });
      }
      
      // Check if PDF file exists
      if (!fs.existsSync(pdfPath)) {
        return res.status(404).json({ error: "PDF not yet generated" });
      }
      
      // Sanitize project name for filename
      const safeName = (moodboard.projectName || 'moodboard')
        .replace(/[^a-zA-Z0-9-_\s]/g, '')
        .replace(/\s+/g, '-')
        .toLowerCase();
      
      res.download(pdfPath, `${safeName}-selection.pdf`);
    } catch (error: any) {
      console.error("Error downloading PDF:", error);
      res.status(500).json({ error: error.message || "Failed to download PDF" });
    }
  });
  
  // Get moodboard product links for Quick Links panel in flipbook viewer
  app.get("/api/moodboard-links/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      // Sanitize token
      if (!token || !/^[a-zA-Z0-9_-]+$/.test(token)) {
        return res.status(400).json({ error: "Invalid token format" });
      }
      
      // Get moodboard by share token
      const moodboard = await storage.getMoodboardByShareToken(token);
      if (!moodboard) {
        return res.status(404).json({ error: "Moodboard not found" });
      }
      
      // Extract product links from productData JSON (contains full product info)
      let productData: any[] = [];
      try {
        productData = moodboard.productData ? JSON.parse(moodboard.productData as string) : [];
      } catch (e) {
        productData = [];
      }
      
      const productLinks = productData.map((product: any) => ({
        name: product.name || 'Unknown Product',
        brand: product.brand || 'Unknown Brand',
        specSheetUrl: product.specSheetUrl || null,
        manufacturerUrl: product.manufacturerUrl || null,
      }));
      
      res.json(productLinks);
    } catch (error: any) {
      console.error("Error fetching moodboard links:", error);
      res.status(500).json({ error: error.message || "Failed to fetch links" });
    }
  });
  
  // ============================================
  // Company Profile PDF Routes
  // ============================================
  
  // Generate and download company profile PDF
  app.get("/api/company-profile/download", async (req, res) => {
    try {
      console.log('📄 Generating company profile PDF...');
      
      // Force fresh generation - no caching
      const { generateCompanyProfilePDF } = await import("./pdf-generator");
      const { filepath: pdfPath } = await generateCompanyProfilePDF(true); // forceRegenerate flag
      
      console.log('✅ Company profile PDF generated:', pdfPath);
      
      // Add cache-busting headers
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      res.download(pdfPath, 'trescent-company-profile.pdf');
    } catch (error: any) {
      console.error("Error generating company profile PDF:", error);
      res.status(500).json({ error: error.message || "Failed to generate PDF" });
    }
  });
  
  // Stream company profile PDF (for viewing in browser)
  app.get("/api/company-profile/view", async (req, res) => {
    try {
      console.log('📄 Generating company profile PDF for viewing...');
      
      // Force fresh generation if requested via query param
      const forceRefresh = req.query.refresh === 'true';
      const { generateCompanyProfilePDF } = await import("./pdf-generator");
      const { filepath: pdfPath } = await generateCompanyProfilePDF(forceRefresh);
      
      const stats = fs.statSync(pdfPath);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', stats.size);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Disposition', 'inline; filename="trescent-company-profile.pdf"');
      
      const stream = fs.createReadStream(pdfPath);
      stream.on('error', (err) => {
        console.error('PDF stream error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to stream PDF" });
        }
      });
      stream.pipe(res);
    } catch (error: any) {
      console.error("Error viewing company profile PDF:", error);
      res.status(500).json({ error: error.message || "Failed to view PDF" });
    }
  });
  
  // Request company profile via email (with lead capture)
  app.post("/api/company-profile/request", async (req, res) => {
    try {
      const { name, email, company, phone } = req.body;
      
      if (!name || !email) {
        return res.status(400).json({ error: "Name and email are required" });
      }
      
      console.log(`📧 Company profile request from: ${name} (${email})`);
      
      // Save the request to database
      const request = await storage.createCompanyProfileRequest({
        name,
        email,
        company: company || null,
        phone: phone || null,
        source: 'about_page',
      });
      
      // Generate or get cached company profile PDF (with versioning)
      const { generateCompanyProfilePDF } = await import("./pdf-generator");
      const { filepath: pdfPath, version: currentVersion } = await generateCompanyProfilePDF();
      
      // Read PDF as base64
      const pdfBuffer = fs.readFileSync(pdfPath);
      const pdfBase64 = pdfBuffer.toString('base64');
      
      // Get or create Heyzine flipbook URL (versioned cache)
      const flipbookCacheKey = `company_profile_flipbook_url_${currentVersion}`;
      let flipbookUrl = '';
      const cachedFlipbookSetting = await storage.getSetting(flipbookCacheKey);
      
      if (cachedFlipbookSetting && cachedFlipbookSetting.value) {
        // Use cached flipbook URL
        flipbookUrl = cachedFlipbookSetting.value;
        console.log(`📚 Using cached flipbook URL: ${flipbookUrl}`);
      } else if (process.env.HEYZINE_API_KEY) {
        // Create new Heyzine flipbook
        try {
          const { convertPDFToFlipbook, getPublicPdfUrl } = await import("./heyzine-service");
          
          // Get public URL for the company profile PDF - must be publicly accessible
          const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;
          const replitDomains = process.env.REPLIT_DOMAINS;
          let baseUrl = process.env.APP_URL;
          
          // Use Replit domains if no APP_URL configured
          if (!baseUrl && replitDevDomain) {
            baseUrl = `https://${replitDevDomain}`;
          } else if (!baseUrl && replitDomains) {
            // REPLIT_DOMAINS might contain multiple domains, use the first one
            const firstDomain = replitDomains.split(',')[0];
            baseUrl = `https://${firstDomain}`;
          }
          
          if (!baseUrl) {
            console.warn('⚠️ No public URL available for Heyzine - skipping flipbook creation');
          } else {
            // Add version parameter to bust Heyzine's cache when PDF content changes
            const pdfPublicUrl = `${baseUrl}/api/company-profile/view?v=${currentVersion}`;
          
            console.log(`📚 Creating Heyzine flipbook for: ${pdfPublicUrl}`);
          
            const heyzineResult = await convertPDFToFlipbook(pdfPublicUrl);
          
            if (heyzineResult.success && heyzineResult.flipbookUrl) {
              flipbookUrl = heyzineResult.flipbookUrl;
              // Cache the versioned flipbook URL
              await storage.upsertSetting(
                flipbookCacheKey,
                flipbookUrl,
                `Heyzine flipbook URL for company profile PDF ${currentVersion}`
              );
              console.log(`✅ Heyzine flipbook created and cached (${currentVersion}): ${flipbookUrl}`);
            } else {
              console.warn(`⚠️ Heyzine conversion failed: ${heyzineResult.error}`);
            }
          }
        } catch (heyzineError) {
          console.error('Heyzine integration error:', heyzineError);
        }
      }
      
      // Fallback to local PDF viewer if no Heyzine URL
      if (!flipbookUrl) {
        // Build public URL for fallback
        const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;
        const replitDomains = process.env.REPLIT_DOMAINS;
        let fallbackBaseUrl = process.env.APP_URL;
        
        if (!fallbackBaseUrl && replitDevDomain) {
          fallbackBaseUrl = `https://${replitDevDomain}`;
        } else if (!fallbackBaseUrl && replitDomains) {
          const firstDomain = replitDomains.split(',')[0];
          fallbackBaseUrl = `https://${firstDomain}`;
        } else if (!fallbackBaseUrl) {
          fallbackBaseUrl = 'http://localhost:5000';
        }
        
        flipbookUrl = `${fallbackBaseUrl}/api/company-profile/view`;
      }
      
      // Send email with PDF and flipbook link
      const { sendCompanyProfileEmail } = await import("./email-service");
      
      await sendCompanyProfileEmail({
        name,
        email,
        company,
        flipbookUrl,
        pdfBase64,
        replyToEmail: process.env.TRESCENT_REPLY_TO_EMAIL || 'sales-team@trescent.in',
      });
      
      // Update request as email sent
      await storage.updateCompanyProfileRequestEmailSent(request.id);
      
      console.log(`✅ Company profile email sent to ${email}`);
      
      res.json({ 
        success: true, 
        message: 'Company profile sent to your email',
        flipbookUrl 
      });
    } catch (error: any) {
      console.error("Error processing company profile request:", error);
      res.status(500).json({ error: error.message || "Failed to send company profile" });
    }
  });
  
  // Moodboard Presentation routes (admin only - for magazine template authoring)
  app.get("/api/moodboards", async (req, res) => {
    try {
      const moodboards = await storage.getAllMoodboards();
      res.json(moodboards);
    } catch (error: any) {
      console.error("Error fetching moodboards:", error);
      res.status(500).json({ error: error.message || "Failed to fetch moodboards" });
    }
  });
  
  // Delete a moodboard (admin)
  app.delete("/api/moodboards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteMoodboard(id);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting moodboard:", error);
      res.status(500).json({ error: error.message || "Failed to delete moodboard" });
    }
  });
  
  // Bulk delete moodboards (admin)
  app.post("/api/moodboards/bulk-delete", async (req, res) => {
    try {
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "No moodboard IDs provided" });
      }
      
      let deleted = 0;
      for (const id of ids) {
        try {
          await storage.deleteMoodboard(id);
          deleted++;
        } catch (err) {
          console.error(`Failed to delete moodboard ${id}:`, err);
        }
      }
      
      res.json({ success: true, deleted });
    } catch (error: any) {
      console.error("Error bulk deleting moodboards:", error);
      res.status(500).json({ error: error.message || "Failed to bulk delete moodboards" });
    }
  });
  
  app.get("/api/moodboard-presentations/:moodboardId", async (req, res) => {
    try {
      const presentation = await storage.getMoodboardPresentation(req.params.moodboardId);
      if (!presentation) {
        return res.status(404).json({ error: "Presentation not found" });
      }
      res.json(presentation);
    } catch (error: any) {
      console.error("Error fetching presentation:", error);
      res.status(500).json({ error: error.message || "Failed to fetch presentation" });
    }
  });
  
  app.post("/api/moodboard-presentations", async (req, res) => {
    try {
      const { moodboardId, ...presentationData } = req.body;
      
      // Check if presentation already exists for this moodboard
      const existing = await storage.getMoodboardPresentation(moodboardId);
      
      if (existing) {
        // Update existing presentation
        const updated = await storage.updateMoodboardPresentation(moodboardId, presentationData);
        return res.json(updated);
      }
      
      // Create new presentation
      const created = await storage.createMoodboardPresentation({
        moodboardId,
        ...presentationData
      });
      res.json(created);
    } catch (error: any) {
      console.error("Error saving presentation:", error);
      res.status(500).json({ error: error.message || "Failed to save presentation" });
    }
  });
  
  // ============================================
  // Site Settings API Routes (Admin)
  // ============================================
  
  // Get all settings
  app.get("/api/settings", async (req, res) => {
    try {
      const settings = await storage.getAllSettings();
      res.json(settings);
    } catch (error: any) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ error: error.message || "Failed to fetch settings" });
    }
  });
  
  // Get specific setting by key
  app.get("/api/settings/:key", async (req, res) => {
    try {
      const setting = await storage.getSetting(req.params.key);
      if (!setting) {
        return res.status(404).json({ error: "Setting not found" });
      }
      res.json(setting);
    } catch (error: any) {
      console.error("Error fetching setting:", error);
      res.status(500).json({ error: error.message || "Failed to fetch setting" });
    }
  });
  
  // Update or create setting
  app.post("/api/settings", async (req, res) => {
    try {
      const { key, value, description } = req.body;
      
      if (!key || value === undefined) {
        return res.status(400).json({ error: "Key and value are required" });
      }
      
      const setting = await storage.upsertSetting(key, value, description);
      res.json(setting);
    } catch (error: any) {
      console.error("Error saving setting:", error);
      res.status(500).json({ error: error.message || "Failed to save setting" });
    }
  });
  
  // Delete setting
  app.delete("/api/settings/:key", async (req, res) => {
    try {
      await storage.deleteSetting(req.params.key);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting setting:", error);
      res.status(500).json({ error: error.message || "Failed to delete setting" });
    }
  });
  
  // Get homepage section visibility settings
  app.get("/api/site-settings/homepage", async (req, res) => {
    try {
      const showTestimonialsSetting = await storage.getSetting("show_testimonials");
      const showFeaturedBrandsSetting = await storage.getSetting("show_featured_brands");
      const showStatsSetting = await storage.getSetting("show_stats");
      
      res.json({
        showTestimonials: showTestimonialsSetting?.value === "true",
        showFeaturedBrands: showFeaturedBrandsSetting?.value === "true",
        showStats: showStatsSetting?.value !== "false", // Default to true
      });
    } catch (error: any) {
      console.error("Error fetching homepage settings:", error);
      res.status(500).json({ error: error.message || "Failed to fetch homepage settings" });
    }
  });
  
  // Get header settings (logo)
  app.get("/api/site-settings/header", async (req, res) => {
    try {
      const cacheKey = "header-settings";
      const cached = getCached(cacheKey);
      if (cached) {
        return res.json(cached);
      }
      
      const headerLogoSetting = await storage.getSetting("header_logo_url");
      const headerLogoHeightSetting = await storage.getSetting("header_logo_height");
      
      const result = {
        headerLogoUrl: headerLogoSetting?.value || null,
        headerLogoHeight: headerLogoHeightSetting?.value ? parseInt(headerLogoHeightSetting.value) : 40,
      };
      setCache(cacheKey, result);
      res.json(result);
    } catch (error: any) {
      console.error("Error fetching header settings:", error);
      res.status(500).json({ error: error.message || "Failed to fetch header settings" });
    }
  });
  
  // Update header logo
  app.post("/api/site-settings/header-logo", async (req, res) => {
    try {
      const { logoUrl, logoHeight } = req.body;
      
      // Only update logo URL if explicitly provided (null = remove, undefined = skip)
      if (logoUrl !== undefined) {
        if (logoUrl) {
          await storage.upsertSetting("header_logo_url", logoUrl);
        } else {
          await storage.deleteSetting("header_logo_url");
        }
      }
      
      if (logoHeight !== undefined) {
        await storage.upsertSetting("header_logo_height", String(logoHeight));
      }
      
      invalidateCache("header-settings");
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating header logo:", error);
      res.status(500).json({ error: error.message || "Failed to update header logo" });
    }
  });
  
  // ============================================
  // Consultation Requests API Routes
  // ============================================
  
  // Create new consultation request
  app.post("/api/consultations", async (req, res) => {
    try {
      const { 
        userType, userName, userEmail, userPhone, firmName, clientName, 
        projectName, projectLocation, projectDetails,
        propertyType, propertySize, budgetRange, projectTimeline, primaryInterests
      } = req.body;
      
      if (!userType || !userName || !userEmail || !projectName) {
        return res.status(400).json({ error: "Required fields missing" });
      }
      
      const consultation = await storage.createConsultation({
        userType,
        userName,
        userEmail,
        userPhone: userPhone || null,
        firmName: firmName || null,
        clientName: clientName || null,
        projectName,
        projectLocation: projectLocation || null,
        projectDetails: projectDetails || null,
        propertyType: propertyType || null,
        propertySize: propertySize || null,
        budgetRange: budgetRange || null,
        projectTimeline: projectTimeline || null,
        primaryInterests: primaryInterests || [],
      });
      
      // Send internal team notification for consultation request
      try {
        const teamEmailsSetting = await storage.getSetting(SETTINGS_KEYS.TEAM_NOTIFICATION_EMAILS);
        const teamEmails = teamEmailsSetting?.value ? JSON.parse(teamEmailsSetting.value) : [];
        
        if (teamEmails.length > 0) {
          // Send consultation notification email
          console.log('Sending consultation notification to team:', teamEmails);
          await sendConsultationNotification({
            consultation,
            teamEmails
          });
        }
      } catch (notificationError) {
        console.error('Failed to send consultation notification:', notificationError);
        // Don't fail the request if notification fails
      }
      
      // Send acknowledgement email to the submitter
      try {
        console.log('Sending acknowledgement email to:', consultation.userEmail);
        await sendConsultationAcknowledgement({
          consultation: {
            userType: consultation.userType,
            userName: consultation.userName,
            userEmail: consultation.userEmail,
            firmName: consultation.firmName,
            projectName: consultation.projectName,
            projectLocation: consultation.projectLocation,
            primaryInterests: consultation.primaryInterests,
          },
          replyToEmail: process.env.TRESCENT_REPLY_TO_EMAIL || 'info@trescent.com',
        });
      } catch (ackError) {
        console.error('Failed to send acknowledgement email:', ackError);
        // Don't fail the request if acknowledgement fails
      }
      
      res.status(201).json(consultation);
    } catch (error: any) {
      console.error("Error creating consultation:", error);
      res.status(500).json({ error: error.message || "Failed to create consultation request" });
    }
  });
  
  // Get all consultations (admin)
  app.get("/api/consultations", async (req, res) => {
    try {
      const consultations = await storage.getConsultations();
      res.json(consultations);
    } catch (error: any) {
      console.error("Error fetching consultations:", error);
      res.status(500).json({ error: error.message || "Failed to fetch consultations" });
    }
  });
  
  // Update consultation status (admin)
  app.patch("/api/consultations/:id", async (req, res) => {
    try {
      const { status, notes } = req.body;
      const consultation = await storage.updateConsultation(req.params.id, { status, notes });
      res.json(consultation);
    } catch (error: any) {
      console.error("Error updating consultation:", error);
      res.status(500).json({ error: error.message || "Failed to update consultation" });
    }
  });
  
  // ============================================
  // Contact Form Submissions API
  // ============================================
  
  app.post("/api/contact", async (req, res) => {
    try {
      const validated = insertContactSubmissionSchema.parse(req.body);
      const submission = await storage.createContactSubmission(validated);
      
      // Send email notification to team (optional - can be configured in settings)
      try {
        const teamEmailsSetting = await storage.getSetting('team_notification_emails');
        if (teamEmailsSetting?.value) {
          const teamEmails = teamEmailsSetting.value.split(',').map(e => e.trim()).filter(e => e);
          if (teamEmails.length > 0) {
            // Send notification email (uses existing email service)
            console.log(`Contact form notification would be sent to: ${teamEmails.join(', ')}`);
          }
        }
      } catch (emailError) {
        console.error("Error sending contact notification:", emailError);
        // Don't fail the request if email fails
      }
      
      res.status(201).json({ 
        success: true, 
        message: "Thank you for your message. We'll get back to you soon!",
        submission 
      });
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Please fill in all required fields correctly", details: error.errors });
      }
      console.error("Error creating contact submission:", error);
      res.status(500).json({ error: "Failed to submit your message. Please try again." });
    }
  });
  
  // Admin routes for viewing contact submissions
  app.get("/api/contact-submissions", requireAdmin, async (req, res) => {
    try {
      const submissions = await storage.getContactSubmissions();
      res.json(submissions);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch contact submissions" });
    }
  });
  
  app.patch("/api/contact-submissions/:id", requireAdmin, async (req, res) => {
    try {
      const { status, notes } = req.body;
      const submission = await storage.updateContactSubmission(req.params.id, { status, notes });
      res.json(submission);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update contact submission" });
    }
  });
  
  // ============================================
  // CMS API Routes - Hero Slides, Testimonials, Stats, Brand Logos
  // ============================================
  
  // Hero Slides
  app.get("/api/cms/hero-slides", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const cacheKey = `hero-slides-${activeOnly}`;
      const cached = getCached(cacheKey);
      if (cached) {
        return res.json(cached);
      }
      
      const slides = await storage.getHeroSlides(activeOnly);
      setCache(cacheKey, slides);
      res.json(slides);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch hero slides" });
    }
  });
  
  app.post("/api/cms/hero-slides", async (req, res) => {
    try {
      const validated = insertHeroSlideSchema.parse(req.body);
      const slide = await storage.createHeroSlide(validated);
      invalidateCache("hero-slides");
      res.status(201).json(slide);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create hero slide" });
    }
  });
  
  app.patch("/api/cms/hero-slides/:id", async (req, res) => {
    try {
      const validated = insertHeroSlideSchema.partial().parse(req.body);
      const slide = await storage.updateHeroSlide(req.params.id, validated);
      invalidateCache("hero-slides");
      res.json(slide);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update hero slide" });
    }
  });
  
  app.delete("/api/cms/hero-slides/:id", async (req, res) => {
    try {
      await storage.deleteHeroSlide(req.params.id);
      invalidateCache("hero-slides");
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete hero slide" });
    }
  });
  
  // Testimonials
  app.get("/api/cms/testimonials", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const testimonials = await storage.getTestimonials(activeOnly);
      res.json(testimonials);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch testimonials" });
    }
  });
  
  app.post("/api/cms/testimonials", async (req, res) => {
    try {
      const validated = insertTestimonialSchema.parse(req.body);
      const testimonial = await storage.createTestimonial(validated);
      res.status(201).json(testimonial);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create testimonial" });
    }
  });
  
  app.patch("/api/cms/testimonials/:id", async (req, res) => {
    try {
      const validated = insertTestimonialSchema.partial().parse(req.body);
      const testimonial = await storage.updateTestimonial(req.params.id, validated);
      res.json(testimonial);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update testimonial" });
    }
  });
  
  app.delete("/api/cms/testimonials/:id", async (req, res) => {
    try {
      await storage.deleteTestimonial(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete testimonial" });
    }
  });
  
  // Stats
  app.get("/api/cms/stats", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const stats = await storage.getStats(activeOnly);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch stats" });
    }
  });
  
  app.post("/api/cms/stats", async (req, res) => {
    try {
      const validated = insertStatSchema.parse(req.body);
      const stat = await storage.createStat(validated);
      res.status(201).json(stat);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create stat" });
    }
  });
  
  app.patch("/api/cms/stats/:id", async (req, res) => {
    try {
      const validated = insertStatSchema.partial().parse(req.body);
      const stat = await storage.updateStat(req.params.id, validated);
      res.json(stat);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update stat" });
    }
  });
  
  app.delete("/api/cms/stats/:id", async (req, res) => {
    try {
      await storage.deleteStat(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete stat" });
    }
  });
  
  // Brand Logos
  app.get("/api/cms/brand-logos", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const category = req.query.category as string | undefined;
      const logos = await storage.getBrandLogos(activeOnly, category);
      res.json(logos);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch brand logos" });
    }
  });
  
  app.post("/api/cms/brand-logos", async (req, res) => {
    try {
      const validated = insertBrandLogoSchema.parse(req.body);
      const logo = await storage.createBrandLogo(validated);
      res.status(201).json(logo);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create brand logo" });
    }
  });
  
  app.patch("/api/cms/brand-logos/:id", async (req, res) => {
    try {
      const validated = insertBrandLogoSchema.partial().parse(req.body);
      const logo = await storage.updateBrandLogo(req.params.id, validated);
      res.json(logo);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update brand logo" });
    }
  });
  
  app.delete("/api/cms/brand-logos/:id", async (req, res) => {
    try {
      await storage.deleteBrandLogo(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete brand logo" });
    }
  });

  // CMS: Footer Links
  app.get("/api/cms/footer-links", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const category = req.query.category as string | undefined;
      const links = await storage.getFooterLinks(activeOnly, category);
      res.json(links);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch footer links" });
    }
  });
  
  app.post("/api/cms/footer-links", async (req, res) => {
    try {
      const validated = insertFooterLinkSchema.parse(req.body);
      const link = await storage.createFooterLink(validated);
      res.status(201).json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create footer link" });
    }
  });
  
  app.patch("/api/cms/footer-links/:id", async (req, res) => {
    try {
      const validated = insertFooterLinkSchema.partial().parse(req.body);
      const link = await storage.updateFooterLink(req.params.id, validated);
      res.json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update footer link" });
    }
  });
  
  app.delete("/api/cms/footer-links/:id", async (req, res) => {
    try {
      await storage.deleteFooterLink(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete footer link" });
    }
  });

  // CMS: Social Links
  app.get("/api/cms/social-links", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const links = await storage.getSocialLinks(activeOnly);
      res.json(links);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch social links" });
    }
  });
  
  app.post("/api/cms/social-links", async (req, res) => {
    try {
      const validated = insertSocialLinkSchema.parse(req.body);
      const link = await storage.createSocialLink(validated);
      res.status(201).json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create social link" });
    }
  });
  
  app.patch("/api/cms/social-links/:id", async (req, res) => {
    try {
      const validated = insertSocialLinkSchema.partial().parse(req.body);
      const link = await storage.updateSocialLink(req.params.id, validated);
      res.json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update social link" });
    }
  });
  
  app.delete("/api/cms/social-links/:id", async (req, res) => {
    try {
      await storage.deleteSocialLink(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete social link" });
    }
  });

  // CMS: Navigation Links
  app.get("/api/cms/nav-links", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const cacheKey = `nav-links-${activeOnly}`;
      const cached = getCached(cacheKey);
      if (cached) {
        return res.json(cached);
      }
      
      const links = await storage.getNavLinks(activeOnly);
      setCache(cacheKey, links);
      res.json(links);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch nav links" });
    }
  });
  
  app.post("/api/cms/nav-links", async (req, res) => {
    try {
      const validated = insertNavLinkSchema.parse(req.body);
      const link = await storage.createNavLink(validated);
      invalidateCache("nav-links");
      res.status(201).json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create nav link" });
    }
  });
  
  app.patch("/api/cms/nav-links/:id", async (req, res) => {
    try {
      const validated = insertNavLinkSchema.partial().parse(req.body);
      const link = await storage.updateNavLink(req.params.id, validated);
      invalidateCache("nav-links");
      res.json(link);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update nav link" });
    }
  });
  
  app.delete("/api/cms/nav-links/:id", async (req, res) => {
    try {
      await storage.deleteNavLink(req.params.id);
      invalidateCache("nav-links");
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete nav link" });
    }
  });

  // CMS: Company Profile Content (for PDF brochure)
  app.get("/api/cms/company-profile", async (req, res) => {
    try {
      const content = await storage.getCompanyProfileContent();
      res.json(content);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get company profile content" });
    }
  });

  app.get("/api/cms/company-profile/:section", async (req, res) => {
    try {
      const content = await storage.getCompanyProfileSection(req.params.section);
      if (!content) {
        return res.status(404).json({ error: "Section not found" });
      }
      res.json(content);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to get company profile section" });
    }
  });

  app.post("/api/cms/company-profile", async (req, res) => {
    try {
      const validated = insertCompanyProfileContentSchema.parse(req.body);
      const content = await storage.upsertCompanyProfileContent(validated);
      res.status(201).json(content);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to save company profile content" });
    }
  });

  app.delete("/api/cms/company-profile/:id", async (req, res) => {
    try {
      await storage.deleteCompanyProfileContent(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete company profile content" });
    }
  });

  // ============================================
  // Cover Layout Settings API Routes
  // ============================================
  
  // Get cover layout settings
  app.get("/api/cms/cover-layout", requireAdmin, async (req, res) => {
    try {
      const setting = await storage.getSetting("cover_layout");
      const defaults = {
        logoTopPx: 100,
        logoMaxWidthPx: 420,
        footerBottomPx: 40,
        footerGapPx: 40,
        footerFontSize: 10,
      };
      
      if (setting?.value) {
        try {
          const parsed = JSON.parse(setting.value);
          res.json({ ...defaults, ...parsed });
        } catch {
          res.json(defaults);
        }
      } else {
        res.json(defaults);
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch cover layout" });
    }
  });
  
  // Update cover layout settings
  app.post("/api/cms/cover-layout", requireAdmin, async (req, res) => {
    try {
      const { logoTopPx, logoMaxWidthPx, footerBottomPx, footerGapPx, footerFontSize, customLogoPath } = req.body;
      
      const layoutSettings: Record<string, any> = {
        logoTopPx: logoTopPx || 100,
        logoMaxWidthPx: logoMaxWidthPx || 420,
        footerBottomPx: footerBottomPx || 40,
        footerGapPx: footerGapPx || 40,
        footerFontSize: footerFontSize || 10,
      };
      
      // Include custom logo path if provided
      if (customLogoPath !== undefined) {
        layoutSettings.customLogoPath = customLogoPath;
      }
      
      await storage.upsertSetting("cover_layout", JSON.stringify(layoutSettings), "Company profile cover page layout settings");
      
      // Clear cached PDF to regenerate with new settings
      const { clearCachedCompanyProfile } = await import("./pdf-generator");
      await clearCachedCompanyProfile();
      
      res.json({ success: true, settings: layoutSettings });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update cover layout" });
    }
  });
  
  // Upload custom cover logo
  app.post("/api/cms/cover-layout/upload-logo", requireAdmin, upload.single('logo'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      // Save to cover-logos directory
      const uploadDir = path.join(process.cwd(), 'uploads', 'cover-logos');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      
      const ext = path.extname(req.file.originalname) || '.png';
      const filename = `cover-logo-${Date.now()}${ext}`;
      const filepath = path.join(uploadDir, filename);
      
      fs.writeFileSync(filepath, req.file.buffer);
      
      const relativePath = `uploads/cover-logos/${filename}`;
      
      // Update setting with new logo path
      const existingSetting = await storage.getSetting("cover_layout");
      let layoutSettings: Record<string, any> = {
        logoTopPx: 100,
        logoMaxWidthPx: 420,
        footerBottomPx: 40,
        footerGapPx: 40,
        footerFontSize: 10,
      };
      
      if (existingSetting?.value) {
        try {
          layoutSettings = { ...layoutSettings, ...JSON.parse(existingSetting.value) };
        } catch {}
      }
      
      layoutSettings.customLogoPath = relativePath;
      
      await storage.upsertSetting("cover_layout", JSON.stringify(layoutSettings), "Company profile cover page layout settings");
      
      // Clear cached PDF
      const { clearCachedCompanyProfile } = await import("./pdf-generator");
      await clearCachedCompanyProfile();
      
      res.json({ success: true, logoPath: relativePath });
    } catch (error: any) {
      console.error("Error uploading cover logo:", error);
      res.status(500).json({ error: error.message || "Failed to upload logo" });
    }
  });
  
  // Clear custom logo (revert to default)
  app.delete("/api/cms/cover-layout/logo", requireAdmin, async (req, res) => {
    try {
      const existingSetting = await storage.getSetting("cover_layout");
      let layoutSettings: Record<string, any> = {};
      
      if (existingSetting?.value) {
        try {
          layoutSettings = JSON.parse(existingSetting.value);
        } catch {}
      }
      
      // Remove custom logo path
      delete layoutSettings.customLogoPath;
      
      await storage.upsertSetting("cover_layout", JSON.stringify(layoutSettings), "Company profile cover page layout settings");
      
      // Clear cached PDF
      const { clearCachedCompanyProfile } = await import("./pdf-generator");
      await clearCachedCompanyProfile();
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to clear logo" });
    }
  });

  // ============================================
  // CMS: Solution Pages
  // ============================================
  
  // Get all solution pages
  app.get("/api/cms/solution-pages", async (req, res) => {
    try {
      const activeOnly = req.query.active === 'true';
      const pages = await storage.getSolutionPages(activeOnly);
      res.json(pages);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch solution pages" });
    }
  });
  
  // Get single solution page by ID
  app.get("/api/cms/solution-pages/:id", async (req, res) => {
    try {
      const page = await storage.getSolutionPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Solution page not found" });
      }
      res.json(page);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch solution page" });
    }
  });
  
  // Get full solution page by slug (for frontend)
  app.get("/api/solutions/:slug", async (req, res) => {
    try {
      const fullPage = await storage.getFullSolutionPage(req.params.slug);
      if (!fullPage) {
        return res.status(404).json({ error: "Solution page not found" });
      }
      res.json(fullPage);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch solution page" });
    }
  });
  
  // Create solution page
  app.post("/api/cms/solution-pages", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionPageSchema.parse(req.body);
      const page = await storage.createSolutionPage(validated);
      res.status(201).json(page);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create solution page" });
    }
  });
  
  // Update solution page
  app.patch("/api/cms/solution-pages/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionPageSchema.partial().parse(req.body);
      const page = await storage.updateSolutionPage(req.params.id, validated);
      res.json(page);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to update solution page" });
    }
  });
  
  // Delete solution page
  app.delete("/api/cms/solution-pages/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionPage(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete solution page" });
    }
  });
  
  // Solution Page Problem Points
  app.get("/api/cms/solution-pages/:pageId/problem-points", async (req, res) => {
    try {
      const points = await storage.getSolutionProblemPoints(req.params.pageId);
      res.json(points);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch problem points" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/problem-points", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionProblemPointSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const point = await storage.createSolutionProblemPoint(validated);
      res.status(201).json(point);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create problem point" });
    }
  });
  
  app.patch("/api/cms/solution-problem-points/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionProblemPointSchema.partial().parse(req.body);
      const point = await storage.updateSolutionProblemPoint(req.params.id, validated);
      res.json(point);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update problem point" });
    }
  });
  
  app.delete("/api/cms/solution-problem-points/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionProblemPoint(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete problem point" });
    }
  });
  
  // Solution Page Features
  app.get("/api/cms/solution-pages/:pageId/features", async (req, res) => {
    try {
      const features = await storage.getSolutionFeatures(req.params.pageId);
      res.json(features);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch features" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/features", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionFeatureSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const feature = await storage.createSolutionFeature(validated);
      res.status(201).json(feature);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create feature" });
    }
  });
  
  app.patch("/api/cms/solution-features/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionFeatureSchema.partial().parse(req.body);
      const feature = await storage.updateSolutionFeature(req.params.id, validated);
      res.json(feature);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update feature" });
    }
  });
  
  app.delete("/api/cms/solution-features/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionFeature(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete feature" });
    }
  });
  
  // Solution Page Brands
  app.get("/api/cms/solution-pages/:pageId/brands", async (req, res) => {
    try {
      const brands = await storage.getSolutionBrands(req.params.pageId);
      res.json(brands);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch brands" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/brands", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionBrandSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const brand = await storage.createSolutionBrand(validated);
      res.status(201).json(brand);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create brand" });
    }
  });
  
  app.patch("/api/cms/solution-brands/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionBrandSchema.partial().parse(req.body);
      const brand = await storage.updateSolutionBrand(req.params.id, validated);
      res.json(brand);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update brand" });
    }
  });
  
  app.delete("/api/cms/solution-brands/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionBrand(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete brand" });
    }
  });
  
  // Solution Page Case Studies
  app.get("/api/cms/solution-pages/:pageId/case-studies", async (req, res) => {
    try {
      const studies = await storage.getSolutionCaseStudies(req.params.pageId);
      res.json(studies);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch case studies" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/case-studies", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionCaseStudySchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const study = await storage.createSolutionCaseStudy(validated);
      res.status(201).json(study);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create case study" });
    }
  });
  
  app.patch("/api/cms/solution-case-studies/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionCaseStudySchema.partial().parse(req.body);
      const study = await storage.updateSolutionCaseStudy(req.params.id, validated);
      res.json(study);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update case study" });
    }
  });
  
  app.delete("/api/cms/solution-case-studies/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionCaseStudy(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete case study" });
    }
  });
  
  // Solution Page Lifestyle Images
  app.get("/api/cms/solution-pages/:pageId/lifestyle-images", async (req, res) => {
    try {
      const images = await storage.getSolutionLifestyleImages(req.params.pageId);
      res.json(images);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch lifestyle images" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/lifestyle-images", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionLifestyleImageSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const image = await storage.createSolutionLifestyleImage(validated);
      res.status(201).json(image);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create lifestyle image" });
    }
  });
  
  app.patch("/api/cms/solution-lifestyle-images/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionLifestyleImageSchema.partial().parse(req.body);
      const image = await storage.updateSolutionLifestyleImage(req.params.id, validated);
      res.json(image);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update lifestyle image" });
    }
  });
  
  app.delete("/api/cms/solution-lifestyle-images/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionLifestyleImage(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete lifestyle image" });
    }
  });
  
  // Solution Page Specifications
  app.get("/api/cms/solution-pages/:pageId/specifications", async (req, res) => {
    try {
      const specs = await storage.getSolutionSpecifications(req.params.pageId);
      res.json(specs);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch specifications" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/specifications", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionSpecificationSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const spec = await storage.createSolutionSpecification(validated);
      res.status(201).json(spec);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create specification" });
    }
  });
  
  app.patch("/api/cms/solution-specifications/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionSpecificationSchema.partial().parse(req.body);
      const spec = await storage.updateSolutionSpecification(req.params.id, validated);
      res.json(spec);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update specification" });
    }
  });
  
  app.delete("/api/cms/solution-specifications/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionSpecification(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete specification" });
    }
  });
  
  // Solution Page Related Links
  app.get("/api/cms/solution-pages/:pageId/related-links", async (req, res) => {
    try {
      const links = await storage.getSolutionRelatedLinks(req.params.pageId);
      res.json(links);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to fetch related links" });
    }
  });
  
  app.post("/api/cms/solution-pages/:pageId/related-links", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionRelatedLinkSchema.parse({ ...req.body, solutionPageId: req.params.pageId });
      const link = await storage.createSolutionRelatedLink(validated);
      res.status(201).json(link);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: error.message || "Failed to create related link" });
    }
  });
  
  app.patch("/api/cms/solution-related-links/:id", requireAdmin, async (req, res) => {
    try {
      const validated = insertSolutionRelatedLinkSchema.partial().parse(req.body);
      const link = await storage.updateSolutionRelatedLink(req.params.id, validated);
      res.json(link);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to update related link" });
    }
  });
  
  app.delete("/api/cms/solution-related-links/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deleteSolutionRelatedLink(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to delete related link" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
