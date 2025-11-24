import OpenAI from 'openai';
import { getDocumentProxy, extractImages } from 'unpdf';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

interface ExtractedProductData {
  name?: string;
  description: string;
  tags: string[];
  specs?: Record<string, string>;
  rawText?: string;
  extractedImages?: string[]; // Filenames of extracted images
}

/**
 * Extract text from PDF buffer
 */
async function extractTextFromPDF(pdfBuffer: Buffer): Promise<string> {
  // Dynamic import for ESM module - pdf-parse v2+ uses named exports
  const { PDFParse } = await import('pdf-parse');
  
  // Create parser instance with buffer data
  const parser = new PDFParse({ data: pdfBuffer });
  const result = await parser.getText();
  
  return result.text;
}

/**
 * Extract images from PDF buffer and save to attached_assets/products/
 */
async function extractImagesFromPDF(pdfBuffer: Buffer): Promise<string[]> {
  try {
    // Convert Buffer to Uint8Array for unpdf
    const uint8Array = new Uint8Array(pdfBuffer);
    const doc = await getDocumentProxy(uint8Array);
    const savedImages: string[] = [];
    const outputDir = path.join(process.cwd(), 'attached_assets', 'products');
    
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    // Extract images from all pages
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      try {
        const images = await extractImages(doc, pageNum);
        
        for (let i = 0; i < images.length; i++) {
          const img = images[i];
          
          // Create unique filename
          const timestamp = Date.now();
          const filename = `pdf-extract-p${pageNum}-img${i + 1}_${timestamp}.jpg`;
          const filepath = path.join(outputDir, filename);
          
          // Convert and save image using sharp
          await sharp(img.data, {
            raw: {
              width: img.width,
              height: img.height,
              channels: img.channels || 4
            }
          })
          .jpeg({ quality: 90 })
          .toFile(filepath);
          
          savedImages.push(filename);
        }
      } catch (pageError) {
        console.warn(`Could not extract images from page ${pageNum}:`, pageError);
      }
    }
    
    return savedImages;
  } catch (error) {
    console.error('Image extraction from PDF failed:', error);
    return [];
  }
}

/**
 * Use OpenAI to structure extracted PDF text into product data
 */
export async function extractProductDataFromPDF(
  pdfBuffer: Buffer,
  productContext?: { name?: string; brand?: string; category?: string },
  options?: { skipImages?: boolean }
): Promise<ExtractedProductData> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }

  // Extract text from PDF
  const pdfText = await extractTextFromPDF(pdfBuffer);
  
  if (!pdfText || pdfText.trim().length < 50) {
    throw new Error('Could not extract meaningful text from PDF. The file may be image-based or corrupted.');
  }

  // Truncate to reasonable length for API (keep first ~4000 chars which is plenty for product info)
  const truncatedText = pdfText.substring(0, 4000);

  const openai = new OpenAI({ apiKey });

  // Build context message if provided
  let contextMsg = '';
  if (productContext?.name || productContext?.brand || productContext?.category) {
    contextMsg = `\n\nProduct Context:\n`;
    if (productContext.brand) contextMsg += `- Brand: ${productContext.brand}\n`;
    if (productContext.name) contextMsg += `- Product Name: ${productContext.name}\n`;
    if (productContext.category) contextMsg += `- Category: ${productContext.category}\n`;
  }

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a product data extraction expert specializing in smart home technology. 
Extract structured product information from manufacturer brochures and spec sheets.

Return JSON with:
{
  "name": "Product Name" // Extract the main product name/model from the brochure,
  "description": "2-3 sentence product description highlighting key features and benefits",
  "tags": ["relevant", "keywords", "array"] // 5-10 technical and material tags,
  "specs": {"key": "value"} // optional technical specifications found in the document
}

Focus on:
- Product name/model (e.g., "Seetouch Keypad", "Palladiom Shades", "Eve Plus Display")
- Materials and finishes (aluminum, glass, matte black, soft copper, etc.)
- Key features (wireless, touchscreen, multi-zone, dimming, etc.)
- Technical specs (dimensions, power, connectivity, compatibility)
- Use cases and benefits

Be concise and accurate. Only include information explicitly stated in the document.`
      },
      {
        role: 'user',
        content: `Extract product information from this manufacturer brochure:${contextMsg}\n\n${truncatedText}`
      }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
    max_tokens: 1000
  });

  const result = JSON.parse(completion.choices[0].message.content || '{}');
  
  // Extract images from PDF (unless skipImages option is true)
  let extractedImages: string[] = [];
  if (!options?.skipImages) {
    extractedImages = await extractImagesFromPDF(pdfBuffer);
  }
  
  // Return structured data without raw text to avoid leaking brochure content
  return {
    name: result.name || '',
    description: result.description || '',
    tags: result.tags || [],
    specs: result.specs || {},
    extractedImages
  };
}
