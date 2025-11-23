import OpenAI from 'openai';

interface ExtractedProductData {
  name?: string;
  description: string;
  tags: string[];
  specs?: Record<string, string>;
  rawText?: string;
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
 * Use OpenAI to structure extracted PDF text into product data
 */
export async function extractProductDataFromPDF(
  pdfBuffer: Buffer,
  productContext?: { name?: string; brand?: string; category?: string }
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
  
  // Return structured data without raw text to avoid leaking brochure content
  return {
    name: result.name || '',
    description: result.description || '',
    tags: result.tags || [],
    specs: result.specs || {}
  };
}
