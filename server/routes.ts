import type { Express } from "express";
import { createServer, type Server } from "http";
import express from "express";
import path from "path";
import { storage } from "./storage";
import { insertProductSchema } from "@shared/schema";
import OpenAI from "openai";
import { removeBackground } from "./photoroom";
import fetch from "node-fetch";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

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
      const productList = await storage.getAllProducts();
      res.json(productList);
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
      res.json(product);
    } catch (error: any) {
      console.error("Error fetching product:", error);
      res.status(500).json({ error: error.message || "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const validatedData = insertProductSchema.parse(req.body);
      const product = await storage.createProduct(validatedData);
      res.status(201).json(product);
    } catch (error: any) {
      console.error("Error creating product:", error);
      res.status(400).json({ error: error.message || "Failed to create product" });
    }
  });

  app.patch("/api/products/:id", async (req, res) => {
    try {
      const validatedData = insertProductSchema.partial().parse(req.body);
      const product = await storage.updateProduct(req.params.id, validatedData);
      res.json(product);
    } catch (error: any) {
      console.error("Error updating product:", error);
      res.status(400).json({ error: error.message || "Failed to update product" });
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
      try {
        const imageResponse = await fetch(imageUrl);
        if (!imageResponse.ok) {
          return res.status(400).json({ error: "Failed to fetch image" });
        }
        const imageBuffer = await imageResponse.buffer();
        base64Image = imageBuffer.toString("base64");
      } catch (fetchError: any) {
        console.error("Image fetch error:", fetchError);
        return res.status(400).json({ error: "Could not load image" });
      }

      // Determine image type from URL
      const imageType = imageUrl.toLowerCase().endsWith('.png') ? 'png' : 'jpeg';
      const dataUrl = `data:image/${imageType};base64,${base64Image}`;

      // Use OpenAI GPT-4o-mini with vision to analyze the product image
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert at identifying smart home products from luxury brands like Lutron, Crestron, Basalte, C SEED, Sonos, and Steinway Lyngdorf.

Analyze the product image and provide:
1. Product name (specific model if identifiable)
2. Brand (must be one of: Lutron, Crestron, Basalte, C SEED, Sonos, Steinway Lyngdorf, or Other)
3. Category (must be one of: Lighting Control, Home Theater, Audio Systems, Climate Control, Security & Access, Shading & Blinds, Networking, Complete Automation)
4. Description (brief 2-3 sentence description highlighting key features)
5. Tags (3-5 relevant keywords like "touch panel", "dimmer", "keypad", "wireless", "premium", etc.)
6. Manufacturer URL (official brand website, e.g., https://www.lutron.com)
7. Product URL (if you can identify the specific product page)

Return ONLY a JSON object in this exact format (no markdown, no extra text):
{
  "name": "Product Model Name",
  "brand": "Brand Name",
  "category": "Category Name",
  "description": "Product description",
  "tags": ["tag1", "tag2", "tag3"],
  "manufacturerUrl": "https://brand.com",
  "specSheetUrl": "https://brand.com/products/model"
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

  // Background removal endpoint
  app.post("/api/remove-background", async (req, res) => {
    try {
      const { imageUrl } = req.body;

      if (!imageUrl || typeof imageUrl !== "string") {
        return res.status(400).json({ error: "Image URL is required" });
      }

      // Fetch the image from the URL
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        return res.status(400).json({ error: "Failed to fetch image from URL" });
      }

      const imageBuffer = await imageResponse.buffer();

      // Remove background using Photoroom API
      const processedImageBuffer = await removeBackground(imageBuffer, {
        format: "png",
        channels: "rgba",
      });

      // Convert buffer to base64 for easy transport
      const base64Image = processedImageBuffer.toString("base64");
      const dataUrl = `data:image/png;base64,${base64Image}`;

      res.json({ processedImage: dataUrl });
    } catch (error: any) {
      console.error("Background removal error:", error);
      res.status(500).json({ 
        error: error.message || "Background removal failed",
        details: error.toString()
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
