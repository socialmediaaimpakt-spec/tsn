import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(app: Express): Promise<Server> {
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

  const httpServer = createServer(app);
  return httpServer;
}
