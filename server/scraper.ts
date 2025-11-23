import axios from 'axios';
import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import OpenAI from 'openai';

// Domain allowlist for scraping (can be extended)
const ALLOWED_DOMAINS = [
  'lutron.com',
  'crestron.com',
  'basalte.be',
  'c-seed.com',
  'sonos.com',
  'steinwaylyngdorf.com',
  'bang-olufsen.com',
  'loxone.com',
  'savant.com',
  'control4.com'
];

interface ScrapedData {
  description: string;
  tags: string[];
  specs?: Record<string, string>;
  sourceMeta?: {
    title?: string;
    url: string;
    scrapedAt: string;
  };
}

interface ScraperOptions {
  useAI?: boolean;
  timeout?: number;
}

/**
 * Check if URL is allowed for scraping based on domain allowlist
 */
function isAllowedDomain(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return ALLOWED_DOMAINS.some(domain => hostname.endsWith(domain));
  } catch {
    return false;
  }
}

/**
 * Check robots.txt to see if we're allowed to scrape this URL
 */
async function checkRobotsTxt(url: string): Promise<boolean> {
  try {
    const urlObj = new URL(url);
    const robotsUrl = `${urlObj.protocol}//${urlObj.hostname}/robots.txt`;
    
    const response = await axios.get(robotsUrl, { timeout: 5000 });
    const robots = robotsParser(robotsUrl, response.data);
    
    // Check if our user agent is allowed to access this path
    return robots.isAllowed(url, 'TrescentBot') ?? true;
  } catch (error) {
    // If robots.txt doesn't exist or fails, assume allowed
    console.log('robots.txt check failed, assuming allowed:', error);
    return true;
  }
}

/**
 * Extract structured data from HTML using brand-agnostic selectors
 */
function extractFromHTML(html: string, url: string): Partial<ScrapedData> {
  const $ = cheerio.load(html);
  const data: Partial<ScrapedData> = {
    tags: [],
    specs: {},
    sourceMeta: {
      url,
      scrapedAt: new Date().toISOString()
    }
  };

  // Extract title
  data.sourceMeta!.title = $('title').text().trim() || 
                           $('meta[property="og:title"]').attr('content') || 
                           $('h1').first().text().trim();

  // Extract description from multiple sources
  const descriptions: string[] = [];
  
  // Meta description
  const metaDesc = $('meta[name="description"]').attr('content');
  if (metaDesc) descriptions.push(metaDesc);
  
  // OpenGraph description
  const ogDesc = $('meta[property="og:description"]').attr('content');
  if (ogDesc && ogDesc !== metaDesc) descriptions.push(ogDesc);
  
  // Product description from common selectors
  const productDesc = $('.product-description, .description, [itemprop="description"]').first().text().trim();
  if (productDesc) descriptions.push(productDesc);
  
  // Main content paragraphs (first 2-3)
  $('article p, .content p, .main p').slice(0, 3).each((_, el) => {
    const text = $(el).text().trim();
    if (text.length > 50) descriptions.push(text);
  });
  
  // Combine descriptions (deduplicate)
  data.description = Array.from(new Set(descriptions))
    .filter(d => d.length > 20)
    .join(' ')
    .substring(0, 1000); // Limit length

  // Extract keywords/tags
  const keywords = $('meta[name="keywords"]').attr('content');
  if (keywords) {
    data.tags = keywords.split(',').map(k => k.trim().toLowerCase()).filter(k => k.length > 0);
  }
  
  // Extract tags from OpenGraph
  const ogTags = $('meta[property^="og:"]').map((_, el) => {
    const property = $(el).attr('property');
    const content = $(el).attr('content');
    if (property?.includes('tag') && content) return content.toLowerCase();
    return null;
  }).get().filter(Boolean);
  data.tags = Array.from(new Set([...data.tags!, ...ogTags]));

  // Extract specifications from tables
  $('table').each((_, table) => {
    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('td, th');
      if (cells.length === 2) {
        const key = $(cells[0]).text().trim();
        const value = $(cells[1]).text().trim();
        if (key && value) {
          data.specs![key] = value;
        }
      }
    });
  });

  // Extract specs from definition lists
  $('dl').each((_, dl) => {
    const terms = $(dl).find('dt');
    const defs = $(dl).find('dd');
    terms.each((i, term) => {
      const key = $(term).text().trim();
      const value = $(defs[i]).text().trim();
      if (key && value) {
        data.specs![key] = value;
      }
    });
  });

  // Try JSON-LD structured data
  try {
    $('script[type="application/ld+json"]').each((_, script) => {
      const jsonLD = JSON.parse($(script).html() || '{}');
      if (jsonLD['@type'] === 'Product') {
        if (jsonLD.description && !data.description) {
          data.description = jsonLD.description;
        }
        if (jsonLD.name && data.sourceMeta) {
          data.sourceMeta.title = jsonLD.name;
        }
      }
    });
  } catch (e) {
    console.log('JSON-LD parsing failed:', e);
  }

  return data;
}

/**
 * Use OpenAI to summarize and extract structured data from HTML content
 */
async function aiSummarize(htmlContent: string, url: string): Promise<Partial<ScrapedData>> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }

  const openai = new OpenAI({ apiKey });
  
  // Extract just text content for AI processing (remove scripts, styles)
  const $ = cheerio.load(htmlContent);
  $('script, style, nav, footer, header').remove();
  const textContent = $('body').text().replace(/\s+/g, ' ').trim().substring(0, 3000);

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: `You are a product data extraction expert. Extract structured product information from webpage content. Return JSON with: 
{
  "description": "clear 2-3 sentence product description",
  "tags": ["relevant", "keywords", "as", "array"],
  "specs": {"key": "value"} // optional technical specifications
}`
      },
      {
        role: 'user',
        content: `Extract product information from this webpage (${url}):\n\n${textContent}`
      }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3
  });

  const result = JSON.parse(completion.choices[0].message.content || '{}');
  return {
    description: result.description || '',
    tags: result.tags || [],
    specs: result.specs || {}
  };
}

/**
 * Main scraping function
 */
export async function scrapeProductPage(
  url: string, 
  options: ScraperOptions = {}
): Promise<ScrapedData> {
  const { useAI = false, timeout = 10000 } = options;

  // Validate URL
  if (!url || !url.startsWith('http')) {
    throw new Error('Invalid URL provided');
  }

  // Check domain allowlist
  if (!isAllowedDomain(url)) {
    throw new Error(`Domain not in allowlist. Allowed domains: ${ALLOWED_DOMAINS.join(', ')}`);
  }

  // Check robots.txt
  const robotsAllowed = await checkRobotsTxt(url);
  if (!robotsAllowed) {
    throw new Error('Scraping disallowed by robots.txt');
  }

  // Fetch the page with realistic browser headers
  let html: string;
  try {
    const response = await axios.get(url, {
      timeout,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"macOS"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1'
      },
      maxContentLength: 5 * 1024 * 1024, // 5MB limit
      validateStatus: (status) => status === 200
    });
    html = response.data;
  } catch (error: any) {
    // Provide more specific error messages
    if (error.response?.status === 403) {
      throw new Error(`Website blocks automated requests (403 Forbidden). This manufacturer uses anti-bot protection. Please enter product details manually.`);
    } else if (error.response?.status === 429) {
      throw new Error(`Rate limited (429). Too many requests to this website. Please try again later.`);
    } else if (error.code === 'ECONNABORTED') {
      throw new Error(`Request timeout. The website took too long to respond.`);
    }
    throw new Error(`Failed to fetch page: ${error.message}`);
  }

  // Extract data using HTML parsing
  let extractedData = extractFromHTML(html, url);

  // Optionally use AI to enhance/validate extraction
  if (useAI && (!extractedData.description || extractedData.description.length < 50)) {
    try {
      const aiData = await aiSummarize(html, url);
      extractedData = {
        ...extractedData,
        description: aiData.description || extractedData.description || '',
        tags: Array.from(new Set([...(extractedData.tags || []), ...(aiData.tags || [])])),
        specs: { ...extractedData.specs, ...aiData.specs }
      };
    } catch (aiError) {
      console.error('AI summarization failed:', aiError);
      // Continue with HTML-only extraction
    }
  }

  // Ensure we have at least basic data
  if (!extractedData.description || extractedData.description.length < 20) {
    throw new Error('Could not extract meaningful product description from page');
  }

  return extractedData as ScrapedData;
}
