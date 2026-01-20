import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import type { Product } from '@shared/schema';
import { storage } from './storage';

// Company profile CMS content interface
interface CompanyProfileCMSContent {
  milestones: Array<{ year: string; title: string; description: string }>;
  awards: string[];
  celebrities: string[];
  corporateClients: string[];
  pressFeatures: Array<{ publication: string; description: string }>;
}

// Solutions data for company profile
const SOLUTIONS_DATA = [
  { 
    title: "Lighting Intelligence", 
    description: "Lutron-powered systems with circadian tuning, daylight harvesting, and architectural integration",
    icon: "sun"
  },
  { 
    title: "Climate Harmony", 
    description: "Zone-based climate control systems for perfect comfort in every room",
    icon: "thermometer"
  },
  { 
    title: "Architectural Audio", 
    description: "Invisible speakers and whole-home audio from Sonos and Steinway Lyngdorf",
    icon: "music"
  },
  { 
    title: "Visual Experiences", 
    description: "C SEED retractable displays and Sony projection systems",
    icon: "tv"
  },
  { 
    title: "Intelligent Security", 
    description: "AI surveillance with biometric access and proactive monitoring",
    icon: "shield"
  },
  { 
    title: "Automated Shading", 
    description: "Motorized blinds that adapt to natural light throughout the day",
    icon: "blinds"
  },
  { 
    title: "Unified Control", 
    description: "Elegant Basalte and Crestron interfaces to manage all systems",
    icon: "touchpad"
  },
  { 
    title: "Network Foundation", 
    description: "Enterprise-grade connectivity for seamless smart home operation",
    icon: "wifi"
  }
];

// Helper function to get SVG icon for solutions
function getSolutionIcon(iconName: string): string {
  const icons: Record<string, string> = {
    sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
    thermometer: `<svg viewBox="0 0 24 24"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>`,
    music: `<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    tv: `<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>`,
    shield: `<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    blinds: `<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="2"/><line x1="2" y1="9" x2="22" y2="9"/><line x1="2" y1="15" x2="22" y2="15"/><line x1="12" y1="3" x2="12" y2="21"/></svg>`,
    touchpad: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="12" cy="12" r="2"/><line x1="12" y1="8" x2="12" y2="10"/><line x1="12" y1="14" x2="12" y2="16"/><line x1="8" y1="12" x2="10" y2="12"/><line x1="14" y1="12" x2="16" y2="12"/></svg>`,
    wifi: `<svg viewBox="0 0 24 24"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`,
  };
  return icons[iconName] || icons.sun;
}

// Cover page configuration
interface CoverPageConfig {
  backgroundImage: string; // base64 data URL
  logoImage: string; // base64 data URL
  tagline: string;
}

// Process logo to remove black background
async function processLogoWithTransparency(logoPath: string): Promise<string> {
  try {
    const processedLogo = await sharp(logoPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    
    const { data, info } = processedLogo;
    const { width, height, channels } = info;
    
    // Create new buffer with transparency where black pixels exist
    const newData = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      
      // Check if pixel is close to black (threshold for near-black colors)
      const isBlack = r < 25 && g < 25 && b < 25;
      
      if (isBlack) {
        newData[i] = 0;
        newData[i + 1] = 0;
        newData[i + 2] = 0;
        newData[i + 3] = 0; // Fully transparent
      } else {
        newData[i] = r;
        newData[i + 1] = g;
        newData[i + 2] = b;
        newData[i + 3] = 255; // Fully opaque
      }
    }
    
    // Convert back to PNG with transparency
    const transparentLogo = await sharp(newData, {
      raw: { width, height, channels: 4 }
    })
      .png()
      .toBuffer();
    
    return `data:image/png;base64,${transparentLogo.toString('base64')}`;
  } catch (error) {
    console.error('[Cover Assets] Error processing logo:', error);
    const logoBuffer = fs.readFileSync(logoPath);
    return `data:image/png;base64,${logoBuffer.toString('base64')}`;
  }
}

// Load and encode images for PDF embedding
async function loadCoverAssets(customLogoPath?: string): Promise<CoverPageConfig> {
  const assetsDir = path.join(process.cwd(), 'attached_assets');
  
  // Load background image (new magazine cover image)
  let backgroundImage = '';
  const bgPath = path.join(assetsDir, 'Magazine-cover-image-only_1768920800474.png');
  if (fs.existsSync(bgPath)) {
    const bgBuffer = fs.readFileSync(bgPath);
    backgroundImage = `data:image/png;base64,${bgBuffer.toString('base64')}`;
  }
  
  // Load logo - use custom if provided, otherwise default
  let logoImage = '';
  const defaultLogoPath = path.join(assetsDir, 'NEW_LOGO_1768921662689.png');
  
  // Check for custom logo first
  if (customLogoPath) {
    const customPath = path.join(process.cwd(), customLogoPath);
    if (fs.existsSync(customPath)) {
      console.log(`[Cover Assets] Using custom logo: ${customLogoPath}`);
      logoImage = await processLogoWithTransparency(customPath);
    }
  }
  
  // Fall back to default logo
  if (!logoImage && fs.existsSync(defaultLogoPath)) {
    logoImage = await processLogoWithTransparency(defaultLogoPath);
  }
  
  return {
    backgroundImage,
    logoImage,
    tagline: ''
  };
}

// Default content as fallback
const DEFAULT_CMS_CONTENT: CompanyProfileCMSContent = {
  milestones: [
    { year: "2006", title: "Foundation", description: "Trescent Lifestyles founded by Harshul Parikh with a vision to redefine luxury living" },
    { year: "2010", title: "Steinway Lyngdorf", description: "Brought Steinway Lyngdorf to India, becoming exclusive distributor for 10+ years" },
    { year: "2012", title: "CEDIA India", description: "Founding member of CEDIA India Chapter, establishing industry standards" },
    { year: "2016", title: "Design Collaboration", description: "Strategic partnership with Steinway Lyngdorf and Gauri Khan Design" },
    { year: "2022", title: "Best Residential Award", description: "Smart Home Expo recognition for groundbreaking residential automation" },
    { year: "2026", title: "Trescent 2.0", description: "20th Anniversary evolution into Architectural Intelligence" },
  ],
  awards: [
    "Best of Houzz Design - 3 Consecutive Years",
    "Lutron West India Champion - 2 Consecutive Years",
    "#1 Home Theatre Install - What Hi-Fi Magazine",
    "Smart Home Expo Best Residential Award 2022",
    "THX Home Theater Certified - Level 1 & 2",
    "Featured in Robb Report - 5 Consecutive Years",
  ],
  celebrities: [
    "Shah Rukh Khan",
    "Ranbir Kapoor",
    "Alia Bhatt",
    "Shilpa Shetty Kundra",
    "Akshay Kumar",
    "Twinkle Khanna",
    "Shahid Kapoor",
  ],
  corporateClients: [
    "Reliance Group",
    "Orbit Construction",
    "Lupin Pharma",
    "ISPAT Industries",
    "Kamala Group",
    "Biyanis",
    "Zee Entertainment",
    "Emami Group",
  ],
  pressFeatures: [
    { publication: "Robb Report", description: "Featured 5 consecutive years for luxury smart home innovation" },
    { publication: "Architectural Digest", description: "Showcasing India's most prestigious smart home installations" },
    { publication: "Elle Decor", description: "Featured for seamless integration of technology and design" },
    { publication: "GQ India", description: "Luxury lifestyle technology for India's elite" },
    { publication: "Bloomberg TV India", description: "Industry leadership and technology excellence coverage" },
    { publication: "The Economic Times", description: "Pioneering smart home automation in India" },
  ],
};

// Fetch CMS content for company profile
async function getCompanyProfileCMSContent(): Promise<CompanyProfileCMSContent> {
  try {
    const sections = await storage.getCompanyProfileContent();
    // Deep clone default content to avoid mutation
    const content: CompanyProfileCMSContent = JSON.parse(JSON.stringify(DEFAULT_CMS_CONTENT));
    
    for (const section of sections) {
      try {
        if (!section.content) continue;
        const parsed = JSON.parse(section.content);
        // Support both camelCase (from frontend) and snake_case (legacy) section names
        switch (section.section) {
          case 'milestones':
            content.milestones = parsed;
            break;
          case 'awards':
            content.awards = parsed;
            break;
          case 'celebrities':
            content.celebrities = parsed;
            break;
          case 'corporateClients':
          case 'corporate_clients':
            content.corporateClients = parsed;
            break;
          case 'pressFeatures':
          case 'press_features':
            content.pressFeatures = parsed;
            break;
        }
      } catch (e) {
        console.error(`Failed to parse CMS content for section ${section.section}:`, e);
      }
    }
    
    return content;
  } catch (error) {
    console.error('Failed to fetch CMS content, using defaults:', error);
    // Deep clone to avoid mutation
    return JSON.parse(JSON.stringify(DEFAULT_CMS_CONTENT));
  }
}

// Generate content hash for versioning
function generateContentHash(content: CompanyProfileCMSContent): string {
  const hash = crypto.createHash('md5').update(JSON.stringify(content)).digest('hex');
  return hash.substring(0, 8);
}

interface MoodboardItem extends Product {
  selectedImageIndex?: number;
}

interface PDFGeneratorOptions {
  products: MoodboardItem[];
  userName?: string;
  userEmail?: string;
  clientName?: string;
  projectName?: string;
  projectLocation?: string;
  layoutStyle?: 'standard' | 'magazine';
  shareToken?: string; // Optional: if provided, saves PDF with this token for flipbook access
  primaryInterests?: string[]; // Areas of interest selected by the user
}

async function imageToDataUri(imagePath: string): Promise<string> {
  try {
    // Return placeholder for empty paths
    if (!imagePath || imagePath.trim() === '') {
      console.warn('Empty image path - using placeholder');
      return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzBBMTEyMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM2NDc0OEIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIwLjNlbSI+SW1hZ2UgTm90IEF2YWlsYWJsZTwvdGV4dD48L3N2Zz4=';
    }
    
    const normalizedPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
    const fullPath = path.join(process.cwd(), normalizedPath);
    
    if (!fs.existsSync(fullPath)) {
      console.warn(`Image not found: ${fullPath} - using placeholder`);
      return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzBBMTEyMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM2NDc0OEIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIwLjNlbSI+SW1hZ2UgTm90IEF2YWlsYWJsZTwvdGV4dD48L3N2Zz4=';
    }
    
    // Optimize image: resize and compress using Sharp
    // For transparent PNGs: keep as PNG to preserve transparency
    // For others: convert to JPEG with 90% quality for crisp images
    const image = sharp(fullPath);
    const metadata = await image.metadata();
    
    let optimizedBuffer: Buffer;
    let mimeType: string;
    
    // Check if image has alpha channel (transparency)
    if (metadata.hasAlpha) {
      // Keep transparent images as PNG to preserve transparency
      optimizedBuffer = await image
        .resize(1200, null, { 
          withoutEnlargement: true,
          fit: 'inside'
        })
        .png({ 
          compressionLevel: 9, // Maximum compression
          quality: 90 
        })
        .toBuffer();
      mimeType = 'image/png';
    } else {
      // Non-transparent images: optimize as JPEG
      optimizedBuffer = await image
        .resize(1200, null, { 
          withoutEnlargement: true,
          fit: 'inside'
        })
        .jpeg({ quality: 90, progressive: true })
        .toBuffer();
      mimeType = 'image/jpeg';
    }
    
    return `data:${mimeType};base64,${optimizedBuffer.toString('base64')}`;
  } catch (error) {
    console.error(`Failed to convert image ${imagePath} to data URI:`, error);
    return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ0MDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQwMCIgaGVpZ2h0PSI0MDAiIGZpbGw9IiMwQTExMjAiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE4IiBmaWxsPSIjNjQ3NDhCIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iMC4zZW0iPkltYWdlIE5vdCBBdmFpbGFibGU8L3RleHQ+PC9zdmc+';
  }
}

export async function generateMoodboardPDF(options: PDFGeneratorOptions): Promise<string> {
  const { products, userName, userEmail, clientName, projectName, projectLocation, layoutStyle = 'standard', shareToken, primaryInterests = [] } = options;

  // Convert all product images to data URIs
  // Note: Frontend flattens variant images before sending, so images array contains all variants
  const productsWithDataUris = await Promise.all(
    products.map(async (product) => {
      const selectedIndex = product.selectedImageIndex ?? 0;
      const imagePath = product.images && product.images.length > 0 
        ? product.images[selectedIndex] 
        : '';
      
      const imageDataUri = await imageToDataUri(imagePath);
      
      // Convert lifestyle images to data URIs if present
      // Lifestyle images may be stored as just filenames, so prepend path if needed
      let lifestyleImageDataUris: string[] = [];
      if (product.lifestyleImages && product.lifestyleImages.length > 0) {
        console.log(`[PDF] Processing ${product.lifestyleImages.length} lifestyle images for ${product.name}`);
        lifestyleImageDataUris = await Promise.all(product.lifestyleImages.map(async (img) => {
          const imagePath = img.startsWith('/') || img.startsWith('attached_assets') 
            ? img 
            : `/attached_assets/products/${img}`;
          console.log(`[PDF] Lifestyle image path: ${imagePath}`);
          const dataUri = await imageToDataUri(imagePath);
          console.log(`[PDF] Lifestyle image converted: ${dataUri.substring(0, 50)}...`);
          return dataUri;
        }));
      }
      
      return {
        ...product,
        imageDataUri,
        lifestyleImageDataUris,
      };
    })
  );

  const html = layoutStyle === 'magazine' 
    ? generateMagazineHTML(productsWithDataUris, userName, userEmail, clientName, projectName, projectLocation, primaryInterests)
    : generateMoodboardHTML(productsWithDataUris, userName, userEmail, clientName, projectName, projectLocation);

  // Standard Puppeteer configuration - works on any Node host
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    // Store PDFs outside public directory for security
    // AURA backend will access these directly from the database pdfUrl field
    // and serve them through authenticated endpoints with proper access control
    const pdfDir = path.join(process.cwd(), 'private', 'moodboard-pdfs');
    if (!fs.existsSync(pdfDir)) {
      fs.mkdirSync(pdfDir, { recursive: true });
    }

    // Use share token for filename if provided (enables flipbook access)
    // Otherwise fall back to timestamp-based naming
    const filename = shareToken 
      ? `moodboard-${shareToken}.pdf`
      : `moodboard-${Date.now()}.pdf`;
    const filepath = path.join(pdfDir, filename);

    await page.pdf({
      path: filepath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '0mm',
        right: '0mm',
        bottom: '0mm',
        left: '0mm',
      },
    });

    return filepath;
  } finally {
    await browser.close();
  }
}

interface ProductWithDataUri extends Product {
  imageDataUri: string;
  lifestyleImageDataUris?: string[];
}

function generateMoodboardHTML(
  products: ProductWithDataUri[],
  userName?: string,
  userEmail?: string,
  clientName?: string,
  projectName?: string,
  projectLocation?: string
): string {
  const productsByCategory = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push(product);
    return acc;
  }, {} as Record<string, ProductWithDataUri[]>);

  const categories = Object.keys(productsByCategory).sort();
  const formatDate = () => {
    return new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600&family=Poppins:wght@300;400;500;600&display=swap');
          
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Inter', sans-serif;
            background: linear-gradient(135deg, #0A1120 0%, #0D1528 50%, #0A1120 100%);
            color: #E2E8F0;
            padding: 48px 60px 80px 60px;
            position: relative;
          }
          
          a {
            text-decoration: none;
            color: inherit;
          }
          
          .bg-pattern {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-image: 
              linear-gradient(rgba(0, 200, 255, 0.05) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0, 200, 255, 0.05) 1px, transparent 1px);
            background-size: 40px 40px;
            opacity: 0.3;
            z-index: 0;
          }
          
          .bg-blur-top {
            position: absolute;
            top: 0;
            right: 0;
            width: 384px;
            height: 384px;
            background: rgba(0, 200, 255, 0.15);
            border-radius: 50%;
            filter: blur(120px);
            z-index: 0;
          }
          
          .bg-blur-bottom {
            position: absolute;
            bottom: 0;
            left: 0;
            width: 384px;
            height: 384px;
            background: rgba(100, 200, 255, 0.08);
            border-radius: 50%;
            filter: blur(120px);
            z-index: 0;
          }
          
          .content {
            position: relative;
            z-index: 10;
          }
          
          .header {
            display: flex;
            justify-content: space-between;
            align-items: start;
            margin-bottom: 32px;
          }
          
          .brand {
            display: flex;
            align-items: center;
            gap: 12px;
          }
          
          .brand h1 {
            font-family: 'Poppins', sans-serif;
            font-size: 28px;
            font-weight: 300;
            letter-spacing: 1px;
            color: #E2E8F0;
          }
          
          .brand .badge {
            background: rgba(0, 200, 255, 0.15);
            color: #00C8FF;
            padding: 4px 12px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 500;
            letter-spacing: 0.5px;
            border: 1px solid rgba(0, 200, 255, 0.3);
          }
          
          .date {
            font-size: 12px;
            color: #94A3B8;
            font-weight: 300;
          }
          
          .info-section {
            background: rgba(15, 23, 42, 0.4);
            backdrop-filter: blur(12px);
            border: 1px solid rgba(100, 116, 139, 0.2);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 32px;
          }
          
          .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
          }
          
          .info-item {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          
          .info-label {
            font-size: 11px;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            font-weight: 500;
          }
          
          .info-value {
            font-size: 15px;
            color: #E2E8F0;
            font-weight: 300;
          }
          
          .category-section {
            margin-bottom: 64px;
            page-break-before: auto;
            page-break-inside: avoid;
          }
          
          .category-title {
            font-family: 'Poppins', sans-serif;
            font-size: 28px;
            font-weight: 300;
            color: #00C8FF;
            margin: 0 0 32px 0;
            padding-bottom: 16px;
            border-bottom: 2px solid rgba(0, 200, 255, 0.3);
            letter-spacing: 0.5px;
          }
          
          .products-grid {
            display: grid;
            grid-template-columns: 1fr;
            gap: 48px;
            margin-bottom: 48px;
          }
          
          .product-card {
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 16px;
            overflow: hidden;
            break-inside: avoid;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
          }
          
          .product-image {
            width: 100%;
            height: 480px;
            object-fit: contain;
            object-position: center;
            background: rgba(15, 23, 42, 0.3);
            padding: 48px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          
          .product-info {
            padding: 24px 32px;
            background: rgba(15, 23, 42, 0.5);
            border-top: 1px solid rgba(0, 200, 255, 0.1);
          }
          
          .product-brand {
            position: absolute;
            top: 24px;
            right: 24px;
            background: rgba(0, 200, 255, 0.95);
            color: #0A1120;
            padding: 8px 16px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.5px;
            border: 1px solid rgba(0, 200, 255, 0.3);
            text-transform: uppercase;
          }
          
          .product-name {
            font-size: 22px;
            font-weight: 300;
            color: #E2E8F0;
            margin-bottom: 12px;
            line-height: 1.3;
          }
          
          .product-description {
            font-size: 14px;
            color: #94A3B8;
            margin-bottom: 16px;
            line-height: 1.6;
          }
          
          .product-link {
            font-size: 13px;
            color: #00C8FF;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            margin-top: 8px;
            border-bottom: 1px solid transparent;
            transition: border-color 0.2s;
          }
          
          .product-link:hover {
            border-bottom-color: #00C8FF;
          }
          
          .product-tags {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
            margin-top: 6px;
          }
          
          .product-tag {
            font-size: 9px;
            color: #94A3B8;
            background: rgba(15, 23, 42, 0.5);
            padding: 2px 6px;
            border-radius: 3px;
          }
          
          .lifestyle-page {
            page-break-before: always;
            width: 100vw;
            min-height: 100vh;
            position: relative;
            overflow: hidden;
            padding: 0;
            margin: -48px -60px;
            background: linear-gradient(135deg, #0A1120 0%, #0D1528 50%, #0A1120 100%);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
          }
          
          .lifestyle-image {
            width: 100%;
            height: 100%;
            object-fit: cover;
            object-position: center;
            display: block;
            position: absolute;
            top: 0;
            left: 0;
          }
          
          .lifestyle-caption {
            position: absolute;
            bottom: 50px;
            left: 30px;
            right: 30px;
            background: rgba(10, 17, 32, 0.9);
            backdrop-filter: blur(20px);
            border: 1px solid rgba(0, 200, 255, 0.3);
            border-radius: 10px;
            padding: 12px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          
          .lifestyle-product-name {
            font-size: 16px;
            font-weight: 400;
            color: #E2E8F0;
          }
          
          .lifestyle-brand {
            font-size: 12px;
            font-weight: 600;
            color: #00C8FF;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          
          .footer {
            margin-top: 48px;
            padding-top: 16px;
            border-top: 1px solid rgba(0, 200, 255, 0.2);
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11px;
            color: #64748B;
          }
          
          .footer-brand {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .footer-aura {
            color: #00C8FF;
            font-weight: 500;
          }
        </style>
      </head>
      <body>
        <div class="bg-pattern"></div>
        <div class="bg-blur-top"></div>
        <div class="bg-blur-bottom"></div>
        
        <div class="content">
          <div class="header">
            <div class="brand">
              <h1>TRESCENT</h1>
              <span class="badge">20TH ANNIVERSARY</span>
            </div>
            <div class="date">${formatDate()}</div>
          </div>
          
          <div class="info-section">
            <div class="info-grid">
              ${userName ? `
                <div class="info-item">
                  <div class="info-label">Created By</div>
                  <div class="info-value">${userName}</div>
                </div>
              ` : ''}
              ${userEmail ? `
                <div class="info-item">
                  <div class="info-label">Contact</div>
                  <div class="info-value">${userEmail}</div>
                </div>
              ` : ''}
              ${clientName && clientName !== userName ? `
                <div class="info-item">
                  <div class="info-label">Client</div>
                  <div class="info-value">${clientName}</div>
                </div>
              ` : ''}
              ${projectName ? `
                <div class="info-item">
                  <div class="info-label">Project</div>
                  <div class="info-value">${projectName}</div>
                </div>
              ` : ''}
              ${projectLocation ? `
                <div class="info-item">
                  <div class="info-label">Location</div>
                  <div class="info-value">${projectLocation}</div>
                </div>
              ` : ''}
            </div>
          </div>
          
          ${categories.map(category => {
            // Separate products with and without lifestyle images for proper rendering
            const productsInCategory = productsByCategory[category];
            
            return `
            <div class="category-section">
              <h2 class="category-title">${category}</h2>
              <div class="products-grid">
                ${productsInCategory.map(product => {
                  const productLink = product.manufacturerUrl || '#';
                  return `
                    <div class="product-card" style="position: relative;">
                      <a href="${productLink}" target="_blank" style="display: block;">
                        <img src="${product.imageDataUri}" alt="${product.name}" class="product-image" />
                        <div class="product-brand">${product.brand}</div>
                      </a>
                      <div class="product-info">
                        <div class="product-name">${product.name}</div>
                        ${product.description ? `<div class="product-description">${product.description}</div>` : ''}
                        <div class="product-tags">
                          ${product.tags.slice(0, 4).map(tag => `<span class="product-tag">${tag}</span>`).join('')}
                        </div>
                        ${product.specSheetUrl ? `
                          <a href="${product.specSheetUrl}" target="_blank" class="product-link" style="display: block; margin-top: 12px;">
                            📄 Product Spec Sheet →
                          </a>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              
              ${productsInCategory.map(product => {
                // Render lifestyle pages outside the grid for full-page layout
                if (product.imageType === 'close-up' && product.lifestyleImageDataUris && product.lifestyleImageDataUris.length > 0) {
                  return product.lifestyleImageDataUris.map((lifestyleImg: string) => `
                    <div class="lifestyle-page">
                      <img src="${lifestyleImg}" alt="${product.name} - Lifestyle" class="lifestyle-image" />
                      <div class="lifestyle-caption">
                        <div class="lifestyle-product-name">${product.name}</div>
                        <div class="lifestyle-brand">${product.brand}</div>
                      </div>
                    </div>
                  `).join('');
                }
                return '';
              }).join('')}
              
              ${(() => {
                const manufacturerLinks = productsByCategory[category]
                  .filter(p => p.manufacturerUrl && p.manufacturerUrl.trim() !== '')
                  .reduce((acc, p) => {
                    if (!acc.some(item => item.brand === p.brand)) {
                      acc.push({ brand: p.brand, url: p.manufacturerUrl! });
                    }
                    return acc;
                  }, [] as Array<{ brand: string; url: string }>);
                
                return manufacturerLinks.length > 0 ? `
                  <div style="margin-top: 32px; padding: 20px; background: rgba(15, 23, 42, 0.4); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px;">
                    <div style="font-size: 13px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">Manufacturer Websites</div>
                    <div style="display: flex; flex-wrap: wrap; gap: 12px;">
                      ${manufacturerLinks.map(({ brand, url }) => `
                        <a href="${url}" target="_blank" style="font-size: 13px; color: #00C8FF; text-decoration: none; border-bottom: 1px solid transparent; transition: border-color 0.2s;">
                          ${brand} →
                        </a>
                      `).join('')}
                    </div>
                  </div>
                ` : '';
              })()}
            </div>
          `;
          }).join('')}
        </div>
        
        <div class="footer">
          <div class="footer-brand">
            <span>TRESCENT LIFESTYLES</span>
            <span style="color: #475569;">•</span>
            <span>Architectural Intelligence</span>
          </div>
          <div class="footer-aura">Powered by AURA</div>
        </div>
      </body>
    </html>
  `;
}

function generateMagazineHTML(
  products: ProductWithDataUri[],
  userName?: string,
  userEmail?: string,
  clientName?: string,
  projectName?: string,
  projectLocation?: string,
  primaryInterests: string[] = []
): string {
  const productsByCategory = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push(product);
    return acc;
  }, {} as Record<string, ProductWithDataUri[]>);

  const categories = Object.keys(productsByCategory).sort();
  const formatDate = () => {
    return new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };
  
  const formatDateFooter = () => {
    const date = new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(-2);
    return `${day}/${month}/${year}`;
  };

  // Pre-calculate total pages: 1 (cover) + product pages + lifestyle pages + 1 (closing)
  let lifestylePageCount = 0;
  categories.forEach(category => {
    const categoryProducts = productsByCategory[category];
    categoryProducts.forEach(product => {
      if (product.imageType === 'close-up' && product.lifestyleImageDataUris && product.lifestyleImageDataUris.length > 0) {
        lifestylePageCount += product.lifestyleImageDataUris.length;
      }
    });
  });
  const totalPages = 1 + categories.length + lifestylePageCount + 1; // +1 for closing page
  
  // Track page numbers for each category (product page + lifestyle pages)
  let pageTracker = 1; // Start after cover
  const categoryPageInfo: { productPage: number; lifestylePages: number[] }[] = categories.map(category => {
    pageTracker++;
    const productPage = pageTracker;
    const lifestylePages: number[] = [];
    const categoryProducts = productsByCategory[category];
    categoryProducts.forEach(product => {
      if (product.imageType === 'close-up' && product.lifestyleImageDataUris && product.lifestyleImageDataUris.length > 0) {
        product.lifestyleImageDataUris.forEach(() => {
          pageTracker++;
          lifestylePages.push(pageTracker);
        });
      }
    });
    return { productPage, lifestylePages };
  });

  // Pre-generate systems of interest HTML for closing page
  const systemOrder = [
    { key: 'Lighting Control', display: 'Lighting Control' },
    { key: 'Shading', display: 'Motorised Shades & Curtains' },
    { key: 'Climate Control', display: 'Climate Control' },
    { key: 'Audio Systems', display: 'Whole House Audio' },
    { key: 'Home Theater', display: 'Home Theater' },
    { key: 'Security', display: 'Security' },
    { key: 'Complete Automation', display: 'Integrated Home Automation' },
    { key: 'Outdoor Integration', display: 'Outdoor Integration' }
  ];
  
  const systemIconMap: Record<string, string> = {
    'Lighting Control': '<path d="M9 21h6M12 3a6 6 0 0 0-6 6c0 3 2 5 2 8h8c0-3 2-5 2-8a6 6 0 0 0-6-6z" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 17v1a2 2 0 0 0 4 0v-1" stroke-linecap="round" stroke-linejoin="round"/>',
    'Shading': '<rect x="3" y="3" width="18" height="18" rx="1" stroke-linecap="round" stroke-linejoin="round"/><line x1="3" y1="9" x2="21" y2="9" stroke-linecap="round" stroke-linejoin="round"/><line x1="3" y1="15" x2="21" y2="15" stroke-linecap="round" stroke-linejoin="round"/>',
    'Climate Control': '<path d="M12 2v20M12 6l-2-2M12 6l2-2M12 10l-3-3M12 10l3-3M12 14l-3 3M12 14l3 3M12 18l-2 2M12 18l2 2" stroke-linecap="round" stroke-linejoin="round"/>',
    'Audio Systems': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke-linecap="round" stroke-linejoin="round"/>',
    'Home Theater': '<rect x="2" y="3" width="20" height="14" rx="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="8" y1="21" x2="16" y2="21" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="17" x2="12" y2="21" stroke-linecap="round" stroke-linejoin="round"/>',
    'Security': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke-linecap="round" stroke-linejoin="round"/>',
    'Complete Automation': '<rect x="4" y="4" width="16" height="16" rx="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="9" r="1.5" fill="#00C8FF"/><circle cx="15" cy="9" r="1.5" fill="#00C8FF"/><circle cx="9" cy="15" r="1.5" fill="#00C8FF"/><circle cx="15" cy="15" r="1.5" fill="#00C8FF"/>',
    'Outdoor Integration': '<circle cx="12" cy="12" r="5" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="1" x2="12" y2="3" stroke-linecap="round" stroke-linejoin="round"/><line x1="12" y1="21" x2="12" y2="23" stroke-linecap="round" stroke-linejoin="round"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke-linecap="round" stroke-linejoin="round"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke-linecap="round" stroke-linejoin="round"/><line x1="1" y1="12" x2="3" y2="12" stroke-linecap="round" stroke-linejoin="round"/><line x1="21" y1="12" x2="23" y2="12" stroke-linecap="round" stroke-linejoin="round"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke-linecap="round" stroke-linejoin="round"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  
  const selectedSystems = systemOrder.filter(sys => primaryInterests.includes(sys.key));
  const systemsHtml = selectedSystems.map(sys => `
    <div class="system-card">
      <div class="system-icon">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${systemIconMap[sys.key] || ''}</svg>
      </div>
      <div>
        <div class="system-name">${sys.display}</div>
      </div>
    </div>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>Trescent Moodboard - Magazine Edition</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
          @page {
            size: A4;
            margin: 0;
          }
          
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Inter', sans-serif;
            background: linear-gradient(135deg, #0A1120 0%, #0D1528 50%, #0A1120 100%);
            color: #E2E8F0;
            padding: 0;
            position: relative;
          }
          
          .page {
            width: 210mm;
            height: 297mm;
            padding: 25px 35px 25px 35px;
            page-break-after: always;
            overflow: hidden;
            display: flex;
            flex-direction: column;
          }
          
          .cover-page {
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            text-align: center;
            padding: 60px 50px;
            background: radial-gradient(circle at top right, rgba(0, 200, 255, 0.08) 0%, transparent 70%);
            page-break-after: always;
          }
          
          .magazine-title {
            font-family: 'Poppins', sans-serif;
            font-size: 64px;
            font-weight: 300;
            color: #00C8FF;
            letter-spacing: 8px;
            margin-bottom: 24px;
            text-transform: uppercase;
          }
          
          .magazine-subtitle {
            font-size: 18px;
            color: #94A3B8;
            letter-spacing: 4px;
            text-transform: uppercase;
            margin-bottom: 48px;
          }
          
          .cover-info {
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(24px);
            border: 1px solid rgba(0, 200, 255, 0.2);
            border-radius: 12px;
            padding: 32px;
            max-width: 500px;
            margin-top: 0;
          }
          
          /* Smart Home Subsystem Icons */
          .subsystem-icons {
            display: flex;
            justify-content: center;
            gap: 20px;
            margin-top: 60px;
            margin-bottom: 24px;
            flex-wrap: wrap;
          }
          
          .subsystem-icon-box {
            width: 70px;
            height: 70px;
            border: 1.5px solid rgba(0, 200, 255, 0.5);
            border-radius: 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(0, 200, 255, 0.03);
            transition: all 0.3s ease;
          }
          
          .subsystem-icon-box.active {
            border-color: rgba(0, 200, 255, 0.8);
            background: rgba(0, 200, 255, 0.08);
            box-shadow: 0 0 20px rgba(0, 200, 255, 0.15);
          }
          
          .subsystem-icon-box svg {
            width: 32px;
            height: 32px;
            stroke: #00C8FF;
            stroke-width: 1.5;
            fill: none;
          }
          
          .subsystem-icon-box.active svg {
            stroke-width: 2;
          }
          
          /* Wave Pattern Backdrop */
          .wave-backdrop {
            position: absolute;
            bottom: 60px;
            left: 0;
            right: 0;
            height: 140px;
            overflow: hidden;
            pointer-events: none;
          }
          
          .wave-backdrop svg {
            width: 100%;
            height: 100%;
          }
          
          /* Closing Page Styles */
          .closing-page {
            display: flex;
            flex-direction: column;
            padding: 50px;
            background: radial-gradient(circle at bottom left, rgba(0, 200, 255, 0.06) 0%, transparent 60%);
            position: relative;
          }
          
          .closing-header {
            text-align: center;
            margin-bottom: 40px;
          }
          
          .closing-title {
            font-family: 'Poppins', sans-serif;
            font-size: 28px;
            font-weight: 300;
            color: #00C8FF;
            letter-spacing: 4px;
            text-transform: uppercase;
            margin-bottom: 8px;
          }
          
          .closing-subtitle {
            font-size: 13px;
            color: #64748B;
            letter-spacing: 2px;
            text-transform: uppercase;
          }
          
          .systems-section {
            margin-bottom: 40px;
          }
          
          .systems-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
          }
          
          .system-card {
            background: rgba(15, 23, 42, 0.5);
            border: 1px solid rgba(0, 200, 255, 0.3);
            border-radius: 12px;
            padding: 20px;
            display: flex;
            align-items: center;
            gap: 14px;
          }
          
          .system-icon {
            width: 44px;
            height: 44px;
            border-radius: 10px;
            background: rgba(0, 200, 255, 0.1);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          
          .system-icon svg {
            width: 22px;
            height: 22px;
            stroke: #00C8FF;
            stroke-width: 1.5;
            fill: none;
          }
          
          .system-name {
            font-size: 14px;
            font-weight: 500;
            color: #E2E8F0;
          }
          
          .system-count {
            font-size: 11px;
            color: #64748B;
            margin-top: 2px;
          }
          
          .about-section {
            flex: 1;
          }
          
          .about-grid {
            display: grid;
            grid-template-columns: 1.2fr 1fr;
            gap: 30px;
          }
          
          .about-left {
            background: rgba(15, 23, 42, 0.4);
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 14px;
            padding: 28px;
          }
          
          .about-title {
            font-family: 'Poppins', sans-serif;
            font-size: 22px;
            font-weight: 300;
            color: #E2E8F0;
            margin-bottom: 16px;
          }
          
          .about-text {
            font-size: 12px;
            color: #94A3B8;
            line-height: 1.7;
            margin-bottom: 20px;
          }
          
          .stats-row {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
            margin-top: 24px;
          }
          
          .stat-item {
            text-align: center;
            padding: 16px 8px;
            background: rgba(0, 200, 255, 0.05);
            border-radius: 10px;
            border: 1px solid rgba(0, 200, 255, 0.1);
          }
          
          .stat-value {
            font-family: 'Poppins', sans-serif;
            font-size: 24px;
            font-weight: 300;
            color: #00C8FF;
          }
          
          .stat-label {
            font-size: 10px;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 4px;
          }
          
          .about-right {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          
          .awards-box {
            background: rgba(15, 23, 42, 0.4);
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 14px;
            padding: 22px;
            flex: 1;
          }
          
          .awards-title {
            font-size: 13px;
            color: #00C8FF;
            text-transform: uppercase;
            letter-spacing: 2px;
            margin-bottom: 14px;
          }
          
          .award-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 0;
            border-bottom: 1px solid rgba(100, 116, 139, 0.15);
          }
          
          .award-item:last-child {
            border-bottom: none;
          }
          
          .award-icon {
            width: 6px;
            height: 6px;
            background: #00C8FF;
            border-radius: 50%;
          }
          
          .award-text {
            font-size: 11px;
            color: #94A3B8;
          }
          
          .contact-box {
            background: linear-gradient(135deg, rgba(0, 200, 255, 0.08) 0%, rgba(15, 23, 42, 0.6) 100%);
            border: 1px solid rgba(0, 200, 255, 0.25);
            border-radius: 14px;
            padding: 22px;
          }
          
          .contact-title {
            font-size: 13px;
            color: #E2E8F0;
            font-weight: 500;
            margin-bottom: 14px;
          }
          
          .contact-row {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 6px 0;
          }
          
          .contact-label {
            font-size: 10px;
            color: #64748B;
            text-transform: uppercase;
            width: 60px;
          }
          
          .contact-value {
            font-size: 11px;
            color: #E2E8F0;
          }
          
          .info-row {
            display: grid;
            grid-template-columns: 120px 1fr;
            gap: 16px;
            padding: 10px 0;
            border-bottom: 1px solid rgba(100, 116, 139, 0.2);
            align-items: center;
          }
          
          .info-row:last-child {
            border-bottom: none;
          }
          
          .info-label {
            font-size: 11px;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 1px;
          }
          
          .info-value {
            font-size: 14px;
            color: #E2E8F0;
            text-align: left;
          }
          
          .category-opener {
            padding: 40px 0 32px 0;
            background: linear-gradient(135deg, rgba(0, 200, 255, 0.03) 0%, transparent 100%);
            border-left: 4px solid #00C8FF;
            padding-left: 24px;
            margin-bottom: 32px;
          }
          
          .category-masthead {
            font-family: 'Poppins', sans-serif;
            font-size: 32px;
            font-weight: 300;
            color: #00C8FF;
            letter-spacing: 4px;
            text-transform: uppercase;
            margin-bottom: 12px;
          }
          
          .category-dek {
            font-size: 14px;
            color: #94A3B8;
            line-height: 1.6;
            max-width: 650px;
            font-weight: 300;
          }
          
          .hero-feature {
            margin-bottom: 40px;
            page-break-inside: avoid;
          }
          
          .hero-image-container {
            width: 100%;
            height: 420px;
            background: transparent;
            border-radius: 12px;
            overflow: hidden;
            margin-bottom: 20px;
            position: relative;
          }
          
          .hero-image {
            width: 100%;
            height: 100%;
            object-fit: contain;
            padding: 48px;
          }
          
          .brand-badge {
            position: absolute;
            top: 32px;
            right: 32px;
            background: rgba(0, 200, 255, 0.95);
            color: #0A1120;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            letter-spacing: 1px;
            text-transform: uppercase;
          }
          
          .hero-content {
            padding: 0;
          }
          
          .hero-name {
            font-family: 'Poppins', sans-serif;
            font-size: 24px;
            font-weight: 300;
            color: #E2E8F0;
            margin-bottom: 12px;
            letter-spacing: 0.5px;
          }
          
          .hero-description {
            font-size: 14px;
            color: #94A3B8;
            line-height: 1.6;
            margin-bottom: 16px;
            max-width: 700px;
          }
          
          .hero-links {
            display: flex;
            gap: 24px;
            align-items: center;
          }
          
          .hero-link {
            font-size: 14px;
            color: #00C8FF;
            text-decoration: none;
            border-bottom: 1px solid rgba(0, 200, 255, 0.3);
            padding-bottom: 4px;
            transition: border-color 0.2s;
          }
          
          .product-grid-2col {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 24px;
            margin-bottom: 40px;
          }
          
          .grid-card {
            background: rgba(15, 23, 42, 0.5);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(0, 200, 255, 0.1);
            border-radius: 12px;
            overflow: hidden;
            page-break-inside: avoid;
          }
          
          .grid-image-container {
            width: 100%;
            height: 320px;
            background: transparent;
            position: relative;
          }
          
          .grid-image {
            width: 100%;
            height: 100%;
            object-fit: contain;
            padding: 32px;
          }
          
          .grid-brand-badge {
            position: absolute;
            top: 16px;
            right: 16px;
            background: rgba(0, 200, 255, 0.9);
            color: #0A1120;
            padding: 6px 12px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.5px;
            text-transform: uppercase;
          }
          
          .grid-content {
            padding: 24px;
          }
          
          .grid-name {
            font-size: 18px;
            font-weight: 400;
            color: #E2E8F0;
            margin-bottom: 12px;
          }
          
          .grid-description {
            font-size: 13px;
            color: #94A3B8;
            line-height: 1.6;
            margin-bottom: 16px;
          }
          
          .grid-link {
            font-size: 12px;
            color: #00C8FF;
            text-decoration: none;
            border-bottom: 1px solid transparent;
          }
          
          .section-divider {
            width: 100%;
            height: 1px;
            background: linear-gradient(90deg, transparent 0%, rgba(0, 200, 255, 0.5) 50%, transparent 100%);
            margin: 64px 0;
          }
          
          .manufacturer-section {
            margin-top: 0;
            margin-bottom: 0;
            padding: 24px;
            background: rgba(15, 23, 42, 0.4);
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 12px;
            width: 100%;
            box-sizing: border-box;
          }
          
          .manufacturer-title {
            font-size: 10px;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            margin-bottom: 12px;
          }
          
          .manufacturer-links {
            display: flex;
            flex-wrap: wrap;
            gap: 16px;
          }
          
          .manufacturer-link {
            font-size: 14px;
            color: #00C8FF;
            text-decoration: none;
            border-bottom: 1px solid rgba(0, 200, 255, 0.3);
            padding-bottom: 2px;
          }
          
          /* Grid-based page layout with fixed zones */
          .page-content {
            flex: 1;
            display: grid;
            grid-template-rows: auto 1fr auto;
            gap: 0;
          }
          
          /* Zone 1: Header - fixed height at top */
          .zone-header {
            /* Fixed position header zone */
          }
          
          /* Zone 2: Content - flexible, fills remaining space */
          .zone-content {
            display: flex;
            flex-direction: column;
            min-height: 0;
          }
          
          /* Zone 3: Manufacturers - fixed height at bottom */
          .zone-manufacturers {
            height: 100px;
            margin-top: 16px;
            margin-bottom: 5px;
            display: flex;
            align-items: flex-end;
          }
          
          .footer {
            padding-top: 12px;
            border-top: 1px solid rgba(0, 200, 255, 0.2);
            display: grid;
            grid-template-columns: 1fr auto 1fr;
            align-items: center;
            font-size: 11px;
            color: #94A3B8;
          }
          
          .footer-left {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .footer-center {
            text-align: center;
            display: flex;
            flex-direction: column;
            gap: 3px;
          }
          
          .footer-right {
            text-align: right;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 6px;
          }
          
          /* Clickable links styling */
          a.hero-link, a.grid-link, a.manufacturer-link {
            cursor: pointer;
            text-decoration: underline;
            text-underline-offset: 3px;
          }
          
          a.hero-link:hover, a.grid-link:hover, a.manufacturer-link:hover {
            opacity: 0.8;
          }
          
          /* Cover page footer */
          .cover-footer {
            position: absolute;
            bottom: 30px;
            left: 35px;
            right: 35px;
            padding-top: 12px;
            border-top: 1px solid rgba(0, 200, 255, 0.2);
            display: grid;
            grid-template-columns: 1fr auto 1fr;
            align-items: center;
            font-size: 9px;
            color: #64748B;
          }
          
          /* Lifestyle page - full bleed image */
          .lifestyle-page {
            width: 100%;
            height: 100%;
            position: relative;
            display: flex;
            flex-direction: column;
            background: linear-gradient(135deg, #0A1120 0%, #0D1528 50%, #0A1120 100%);
            padding: 25px 35px;
          }
          
          .lifestyle-image-container {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 0;
          }
          
          .lifestyle-image {
            max-width: 100%;
            max-height: 100%;
            width: auto;
            height: auto;
            object-fit: contain;
            object-position: center;
          }
          
          .lifestyle-caption {
            margin-top: 16px;
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(20px);
            border: 1px solid rgba(0, 200, 255, 0.2);
            border-radius: 10px;
            padding: 14px 24px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          
          .lifestyle-product-name {
            font-size: 16px;
            font-weight: 400;
            color: #E2E8F0;
          }
          
          .lifestyle-brand {
            font-size: 12px;
            font-weight: 600;
            color: #0A1120;
            background: rgba(0, 200, 255, 0.95);
            padding: 6px 14px;
            border-radius: 6px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          
          .lifestyle-header {
            margin-bottom: 16px;
            padding-left: 16px;
            border-left: 3px solid #00C8FF;
          }
          
          .lifestyle-header-label {
            font-size: 11px;
            color: #00C8FF;
            text-transform: uppercase;
            letter-spacing: 2px;
            margin-bottom: 4px;
          }
          
          .lifestyle-header-title {
            font-family: 'Poppins', sans-serif;
            font-size: 24px;
            font-weight: 300;
            color: #E2E8F0;
            letter-spacing: 0.5px;
          }
        </style>
      </head>
      <body>
        <!-- Cover Page -->
        <div class="page cover-page" style="position: relative;">
          <!-- Wave Backdrop -->
          <div class="wave-backdrop">
            <svg viewBox="0 0 800 200" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="waveGradient1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" style="stop-color:rgba(0,200,255,0.0)"/>
                  <stop offset="30%" style="stop-color:rgba(0,200,255,0.15)"/>
                  <stop offset="70%" style="stop-color:rgba(0,200,255,0.15)"/>
                  <stop offset="100%" style="stop-color:rgba(0,200,255,0.0)"/>
                </linearGradient>
                <linearGradient id="waveGradient2" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" style="stop-color:rgba(0,200,255,0.0)"/>
                  <stop offset="25%" style="stop-color:rgba(0,200,255,0.1)"/>
                  <stop offset="75%" style="stop-color:rgba(0,200,255,0.1)"/>
                  <stop offset="100%" style="stop-color:rgba(0,200,255,0.0)"/>
                </linearGradient>
                <linearGradient id="waveGradient3" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" style="stop-color:rgba(0,200,255,0.0)"/>
                  <stop offset="20%" style="stop-color:rgba(0,200,255,0.08)"/>
                  <stop offset="80%" style="stop-color:rgba(0,200,255,0.08)"/>
                  <stop offset="100%" style="stop-color:rgba(0,200,255,0.0)"/>
                </linearGradient>
              </defs>
              <!-- Wave lines -->
              <path d="M0,120 Q100,80 200,120 T400,120 T600,120 T800,120" stroke="url(#waveGradient1)" stroke-width="1.5" fill="none" opacity="0.8"/>
              <path d="M0,100 Q100,140 200,100 T400,100 T600,100 T800,100" stroke="url(#waveGradient2)" stroke-width="1" fill="none" opacity="0.6"/>
              <path d="M0,140 Q100,100 200,140 T400,140 T600,140 T800,140" stroke="url(#waveGradient2)" stroke-width="1" fill="none" opacity="0.5"/>
              <path d="M0,80 Q100,120 200,80 T400,80 T600,80 T800,80" stroke="url(#waveGradient3)" stroke-width="0.8" fill="none" opacity="0.4"/>
              <path d="M0,160 Q100,120 200,160 T400,160 T600,160 T800,160" stroke="url(#waveGradient3)" stroke-width="0.8" fill="none" opacity="0.3"/>
              <path d="M0,60 Q100,100 200,60 T400,60 T600,60 T800,60" stroke="url(#waveGradient3)" stroke-width="0.5" fill="none" opacity="0.25"/>
              <path d="M0,180 Q100,140 200,180 T400,180 T600,180 T800,180" stroke="url(#waveGradient3)" stroke-width="0.5" fill="none" opacity="0.2"/>
            </svg>
          </div>
          
          <div class="magazine-title">TRESCENT</div>
          <div class="magazine-subtitle">Architectural Intelligence</div>
          <div style="font-family: 'Poppins', sans-serif; font-size: 24px; font-weight: 200; color: #00C8FF; letter-spacing: 5px; text-transform: uppercase; margin-bottom: 48px; opacity: 0.85;">— Moodboard —</div>
          
          <div class="cover-info">
            ${projectName ? `
              <div class="info-row" style="padding: 14px 0; border-bottom: 2px solid rgba(0, 200, 255, 0.3);">
                <span class="info-label" style="font-size: 10px; color: #00C8FF;">Project</span>
                <span class="info-value" style="font-size: 18px; font-weight: 500; color: #00C8FF;">${projectName}</span>
              </div>
            ` : ''}
            ${clientName ? `
              <div class="info-row">
                <span class="info-label">Client</span>
                <span class="info-value" style="font-size: 16px;">${clientName}</span>
              </div>
            ` : ''}
            ${projectLocation ? `
              <div class="info-row">
                <span class="info-label">Location</span>
                <span class="info-value">${projectLocation}</span>
              </div>
            ` : ''}
            ${userName ? `
              <div class="info-row">
                <span class="info-label">Prepared By</span>
                <span class="info-value">${userName}</span>
              </div>
            ` : ''}
            <div class="info-row">
              <span class="info-label">Date</span>
              <span class="info-value">${formatDate()}</span>
            </div>
          </div>
          
          <!-- Cover Page Footer -->
          <div class="cover-footer">
            <div class="footer-left">
              <span>${formatDateFooter()}</span>
            </div>
            <div class="footer-center">
              <span>Page 1 of ${totalPages}</span>
            </div>
            <div class="footer-right">
              <span>Trescent Lifestyles</span>
              <span style="color: #475569;">•</span>
              <span style="color: #00C8FF;">Powered by AURA</span>
            </div>
          </div>
        </div>
        
        <!-- Category Sections -->
        ${categories.map((category, categoryIndex) => {
          const categoryProducts = productsByCategory[category];
          const heroProduct = categoryProducts[0];
          const gridProducts = categoryProducts.slice(1);
          
          const manufacturerLinks = categoryProducts
            .filter(p => p.manufacturerUrl && p.manufacturerUrl.trim() !== '')
            .reduce((acc, p) => {
              if (!acc.some(item => item.brand === p.brand)) {
                acc.push({ brand: p.brand, url: p.manufacturerUrl! });
              }
              return acc;
            }, [] as Array<{ brand: string; url: string }>);
          
          // Prepare lifestyle pages for this category with page numbers
          const lifestylePageNumbers = categoryPageInfo[categoryIndex].lifestylePages;
          let lifestylePageIdx = 0;
          const lifestylePagesHtml = categoryProducts.map(product => {
            if (product.imageType === 'close-up' && product.lifestyleImageDataUris && product.lifestyleImageDataUris.length > 0) {
              // Get manufacturer link for this product
              const productManufacturer = product.manufacturerUrl && product.manufacturerUrl.trim() !== '' 
                ? { brand: product.brand, url: product.manufacturerUrl } 
                : null;
              
              return product.lifestyleImageDataUris.map((lifestyleImg: string) => {
                const pageNum = lifestylePageNumbers[lifestylePageIdx++];
                return `
                <div class="page">
                  <div class="page-content">
                    <!-- ZONE 1: Header -->
                    <div class="zone-header">
                      <div class="category-opener">
                        <h2 class="category-masthead">${product.name}</h2>
                        <p class="category-dek">As installed in a luxury residence, showcasing seamless integration with sophisticated interior design.</p>
                      </div>
                    </div>
                    
                    <!-- ZONE 2: Content - Flexible Image Area -->
                    <div class="zone-content">
                      <div style="flex: 1; background: rgba(15, 23, 42, 0.3); border-radius: 12px; overflow: hidden; position: relative; display: flex; align-items: center; justify-content: center;">
                        <img src="${lifestyleImg}" alt="${product.name} - Lifestyle" style="max-width: 100%; max-height: 100%; object-fit: contain;" />
                        <div class="brand-badge">${product.brand}</div>
                      </div>
                    </div>
                    
                    <!-- ZONE 3: Manufacturers - Fixed Position -->
                    <div class="zone-manufacturers">
                      ${productManufacturer ? `
                        <div class="manufacturer-section">
                          <div class="manufacturer-title">FEATURED MANUFACTURERS</div>
                          <div class="manufacturer-links">
                            <a href="${productManufacturer.url}" target="_blank" class="manufacturer-link">${productManufacturer.brand}</a>
                          </div>
                        </div>
                      ` : '<div style="height: 80px;"></div>'}
                    </div>
                  </div>
                  
                  <!-- Footer -->
                  <div class="footer">
                    <div class="footer-left">
                      <span>${formatDateFooter()}</span>
                    </div>
                    <div class="footer-center">
                      ${projectName ? `<span style="color: #E2E8F0; font-weight: 500;">${projectName}</span>` : ''}
                      <span>Page ${pageNum} of ${totalPages}</span>
                    </div>
                    <div class="footer-right">
                      <span>Trescent Lifestyles</span>
                      <span style="color: #475569;">•</span>
                      <span style="color: #00C8FF;">Powered by AURA</span>
                    </div>
                  </div>
                </div>
              `}).join('');
            }
            return '';
          }).join('');
          
          return `
            <div class="page">
              <div class="page-content">
                <!-- ZONE 1: Header -->
                <div class="zone-header">
                  <div class="category-opener">
                    <h2 class="category-masthead">${category}</h2>
                    <p class="category-dek">Explore our curated selection of ${category.toLowerCase()} solutions, designed to elevate your living experience with seamless integration and sophisticated control.</p>
                  </div>
                </div>
              
                <!-- ZONE 2: Content - Flexible -->
                <div class="zone-content">
                  <!-- Hero Feature Product -->
                  ${heroProduct ? `
                    <div class="hero-feature">
                      <div class="hero-image-container">
                        <img src="${heroProduct.imageDataUri}" alt="${heroProduct.name}" class="hero-image" />
                        <div class="brand-badge">${heroProduct.brand}</div>
                      </div>
                      <div class="hero-content">
                        <h3 class="hero-name">${heroProduct.name}</h3>
                        ${heroProduct.description ? `<p class="hero-description">${heroProduct.description}</p>` : ''}
                        <div class="hero-links">
                          ${heroProduct.specSheetUrl ? `
                            <a href="${heroProduct.specSheetUrl}" target="_blank" class="hero-link">
                              View Specifications
                            </a>
                          ` : ''}
                          ${heroProduct.manufacturerUrl ? `
                            <a href="${heroProduct.manufacturerUrl}" target="_blank" class="hero-link">
                              Visit ${heroProduct.brand}
                            </a>
                          ` : ''}
                        </div>
                      </div>
                    </div>
                  ` : ''}
                  
                  <!-- Grid Products -->
                  ${gridProducts.length > 0 ? `
                    <div class="product-grid-2col">
                      ${gridProducts.map(product => `
                        <div class="grid-card">
                          <div class="grid-image-container">
                            <img src="${product.imageDataUri}" alt="${product.name}" class="grid-image" />
                            <div class="grid-brand-badge">${product.brand}</div>
                          </div>
                          <div class="grid-content">
                            <h4 class="grid-name">${product.name}</h4>
                            ${product.description ? `<p class="grid-description">${product.description}</p>` : ''}
                            ${product.specSheetUrl ? `
                              <a href="${product.specSheetUrl}" target="_blank" class="grid-link">
                                View Specifications →
                              </a>
                            ` : ''}
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
                
                <!-- ZONE 3: Manufacturers - Fixed Position -->
                <div class="zone-manufacturers">
                  ${manufacturerLinks.length > 0 ? `
                    <div class="manufacturer-section">
                      <div class="manufacturer-title">FEATURED MANUFACTURERS</div>
                      <div class="manufacturer-links">
                        ${manufacturerLinks.map(({ brand, url }) => `
                          <a href="${url}" target="_blank" class="manufacturer-link">${brand}</a>
                        `).join('')}
                      </div>
                    </div>
                  ` : '<div style="height: 80px;"></div>'}
                </div>
              </div>
              
              <!-- Footer -->
              <div class="footer">
                <div class="footer-left">
                  <span>${formatDateFooter()}</span>
                </div>
                <div class="footer-center">
                  ${projectName ? `<span style="color: #E2E8F0; font-weight: 500;">${projectName}</span>` : ''}
                  <span>Page ${categoryPageInfo[categoryIndex].productPage} of ${totalPages}</span>
                </div>
                <div class="footer-right">
                  <span>Trescent Lifestyles</span>
                  <span style="color: #475569;">•</span>
                  <span style="color: #00C8FF;">Powered by AURA</span>
                </div>
              </div>
            </div>
            
            ${lifestylePagesHtml}
          `;
        }).join('')}
        
        <!-- Closing Page -->
        <div class="page closing-page">
          <div class="closing-header">
            <div class="closing-title">Your Smart Home Vision</div>
            <div class="closing-subtitle">Systems of Interest</div>
          </div>
          
          <div class="systems-section">
            <div class="systems-grid">
              ${systemsHtml}
            </div>
          </div>
          
          <div class="about-section">
            <div class="about-grid">
              <div class="about-left">
                <div class="about-title">About Trescent Lifestyles</div>
                <div class="about-text">
                  Founded in 2006 by visionary entrepreneur Harshul Parikh, Trescent Lifestyles has spent nearly two decades bringing world-class smart home experiences to India's most discerning residents.
                </div>
                <div class="about-text">
                  <br/>Today, Trescent 2.0 represents our evolution from smart home installation to <span style="color: #00C8FF;">Architectural Intelligence</span> — where technology becomes an invisible extension of architecture itself.
                </div>
                <div class="stats-row">
                  <div class="stat-item">
                    <div class="stat-value">20+</div>
                    <div class="stat-label">Years Experience</div>
                  </div>
                  <div class="stat-item">
                    <div class="stat-value">500+</div>
                    <div class="stat-label">Projects Delivered</div>
                  </div>
                  <div class="stat-item">
                    <div class="stat-value">1,20,000</div>
                    <div class="stat-label">Largest Install (sq ft)</div>
                  </div>
                </div>
              </div>
              
              <div class="about-right">
                <div class="awards-box">
                  <div class="awards-title">Industry Recognition</div>
                  <div class="award-item">
                    <div class="award-icon"></div>
                    <div class="award-text">Smart Home Expo Best Residential Award 2022</div>
                  </div>
                  <div class="award-item">
                    <div class="award-icon"></div>
                    <div class="award-text">Lutron West India Champion — 2 Consecutive Years</div>
                  </div>
                  <div class="award-item">
                    <div class="award-icon"></div>
                    <div class="award-text">#1 Home Theatre Install — What Hi-Fi Magazine</div>
                  </div>
                  <div class="award-item">
                    <div class="award-icon"></div>
                    <div class="award-text">Featured in Robb Report — 5 Consecutive Years</div>
                  </div>
                </div>
                
                <div class="contact-box">
                  <div class="contact-title">Ready to Transform Your Space?</div>
                  <div class="contact-row">
                    <span class="contact-label">Email</span>
                    <span class="contact-value">sales-team@trescent.in</span>
                  </div>
                  <div class="contact-row">
                    <span class="contact-label">Phone</span>
                    <span class="contact-value">+91-93723-45545</span>
                  </div>
                  <div class="contact-row">
                    <span class="contact-label">Studio</span>
                    <span class="contact-value">Experience Studio, Worli, Mumbai</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Footer -->
          <div class="footer" style="position: absolute; bottom: 30px; left: 50px; right: 50px;">
            <div class="footer-left">
              <span>${formatDateFooter()}</span>
            </div>
            <div class="footer-center">
              ${projectName ? `<span style="color: #E2E8F0; font-weight: 500;">${projectName}</span>` : ''}
              <span>Page ${totalPages} of ${totalPages}</span>
            </div>
            <div class="footer-right">
              <span>Trescent Lifestyles</span>
              <span style="color: #475569;">•</span>
              <span style="color: #00C8FF;">Powered by AURA</span>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

// Company Profile PDF Generator with versioning
// Base version - combined with content hash for dynamic versioning
export const COMPANY_PROFILE_BASE_VERSION = 'v28'; // Editorial Robb Report style for Pages 4-6

// Style options for company profile
export type CompanyProfileStyle = 'standard' | 'premium';

// Get current version (includes content hash and style)
export async function getCompanyProfileVersion(style: CompanyProfileStyle = 'standard'): Promise<string> {
  const cmsContent = await getCompanyProfileCMSContent();
  const contentHash = generateContentHash(cmsContent);
  const styleSuffix = style === 'premium' ? '-premium' : '';
  return `${COMPANY_PROFILE_BASE_VERSION}-${contentHash}${styleSuffix}`;
}

export interface CompanyProfilePDFResult {
  filepath: string;
  version: string;
  style: CompanyProfileStyle;
}

// Clear cached company profile PDFs
export async function clearCachedCompanyProfile(): Promise<void> {
  const pdfDir = path.join(process.cwd(), 'private', 'company-profiles');
  if (fs.existsSync(pdfDir)) {
    const files = fs.readdirSync(pdfDir);
    for (const file of files) {
      if (file.startsWith('trescent-company-profile-')) {
        fs.unlinkSync(path.join(pdfDir, file));
        console.log(`[Company Profile] Cleared cached PDF: ${file}`);
      }
    }
  }
}

// Cover layout settings interface
interface CoverLayoutSettings {
  logoTopPx: number;
  logoMaxWidthPx: number;
  footerBottomPx: number;
  footerGapPx: number;
  footerFontSize: number;
  customLogoPath?: string;
}

// Get cover layout settings from database
async function getCoverLayoutSettings(): Promise<CoverLayoutSettings> {
  const defaults: CoverLayoutSettings = {
    logoTopPx: 100,
    logoMaxWidthPx: 420,
    footerBottomPx: 40,
    footerGapPx: 40,
    footerFontSize: 10,
  };
  
  try {
    const { storage } = await import('./storage');
    const setting = await storage.getSetting('cover_layout');
    if (setting?.value) {
      const parsed = JSON.parse(setting.value);
      return { ...defaults, ...parsed };
    }
  } catch (error) {
    console.error('[Cover Layout] Failed to fetch settings:', error);
  }
  return defaults;
}

export async function generateCompanyProfilePDF(forceRegenerate: boolean = false, style: CompanyProfileStyle = 'standard'): Promise<CompanyProfilePDFResult> {
  const pdfDir = path.join(process.cwd(), 'private', 'company-profiles');
  if (!fs.existsSync(pdfDir)) {
    fs.mkdirSync(pdfDir, { recursive: true });
  }

  // Fetch CMS content and generate content-based version hash
  const cmsContent = await getCompanyProfileCMSContent();
  const contentHash = generateContentHash(cmsContent);
  const styleSuffix = style === 'premium' ? '-premium' : '';
  const version = `${COMPANY_PROFILE_BASE_VERSION}-${contentHash}${styleSuffix}`;
  
  // Use versioned filename based on content hash and style
  const filename = `trescent-company-profile-${version}.pdf`;
  const filepath = path.join(pdfDir, filename);

  // Check if versioned PDF already exists (skip regeneration unless forced)
  if (!forceRegenerate && fs.existsSync(filepath)) {
    console.log(`[Company Profile] Using cached ${style} PDF: ${filename}`);
    return { filepath, version, style };
  }

  console.log(`[Company Profile] Generating new ${style} PDF with CMS content: ${filename}`);
  
  // Get cover layout settings
  const layoutSettings = await getCoverLayoutSettings();
  const coverAssets = await loadCoverAssets(layoutSettings.customLogoPath);
  const html = generateCompanyProfileHTML(cmsContent, version, coverAssets, layoutSettings, style);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ],
  });

  try {
    const page = await browser.newPage();
    
    // Use domcontentloaded first, then wait for stability
    // This avoids the "Navigating frame was detached" error with networkidle0
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 60000 });
    
    // Wait for fonts and images to load
    await page.evaluate(() => document.fonts.ready);
    
    // Additional wait to ensure all content is rendered
    await new Promise(resolve => setTimeout(resolve, 2000));

    await page.pdf({
      path: filepath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: '0mm',
        right: '0mm',
        bottom: '0mm',
        left: '0mm',
      },
    });

    console.log(`[Company Profile] PDF generated successfully: ${filename}`);
    return { filepath, version, style };
  } finally {
    await browser.close();
  }
}

function generateCompanyProfileHTML(content: CompanyProfileCMSContent, version: string, coverAssets: CoverPageConfig, layoutSettings: CoverLayoutSettings, style: CompanyProfileStyle = 'standard'): string {
  const { milestones, awards, celebrities, corporateClients, pressFeatures } = content;
  const { backgroundImage, logoImage, tagline } = coverAssets;
  const { logoTopPx, logoMaxWidthPx, footerBottomPx, footerGapPx, footerFontSize } = layoutSettings;
  const isPremium = style === 'premium';
  
  const formatDate = () => new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600&family=Poppins:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&display=swap');
          
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Inter', sans-serif;
            background: #070B14;
            color: #E2E8F0;
          }
          
          .page {
            width: 210mm;
            height: 297mm;
            padding: 50px;
            padding-bottom: 70px;
            page-break-after: always;
            position: relative;
            overflow: hidden;
          }
          
          .page-bg {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: #070B14;
            z-index: 0;
          }
          
          .page-gradient {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: ${isPremium ? `
              linear-gradient(135deg, 
                rgba(13, 21, 38, 1) 0%, 
                rgba(7, 11, 20, 1) 30%, 
                rgba(15, 10, 25, 1) 70%, 
                rgba(7, 11, 20, 1) 100%)
            ` : 'linear-gradient(135deg, #0D1526 0%, #070B14 50%, #0D1526 100%)'};
            z-index: 1;
          }
          
          /* Premium Enhanced Styles - Luxury Visual Treatment */
          ${isPremium ? `
          /* Ambient glow effects */
          .premium-glow {
            position: absolute;
            top: -50%;
            right: -20%;
            width: 60%;
            height: 100%;
            background: radial-gradient(ellipse, rgba(0, 200, 255, 0.05) 0%, transparent 60%);
            z-index: 1;
            pointer-events: none;
          }
          
          .premium-glow-purple {
            position: absolute;
            bottom: -30%;
            left: -20%;
            width: 50%;
            height: 80%;
            background: radial-gradient(ellipse, rgba(147, 51, 234, 0.06) 0%, transparent 60%);
            z-index: 1;
            pointer-events: none;
          }
          
          /* Gradient border card with glow */
          .premium-card {
            position: relative;
            background: linear-gradient(145deg, 
              rgba(12, 22, 42, 0.95), 
              rgba(8, 15, 28, 0.98));
            border-radius: 16px;
            padding: 24px;
            box-shadow: 
              0 4px 30px rgba(0, 200, 255, 0.08),
              0 1px 3px rgba(0, 0, 0, 0.3),
              inset 0 1px 0 rgba(255, 255, 255, 0.05);
          }
          
          .premium-card::before {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: 16px;
            padding: 1px;
            background: linear-gradient(135deg, 
              rgba(0, 200, 255, 0.4) 0%, 
              rgba(147, 51, 234, 0.3) 50%, 
              rgba(0, 200, 255, 0.2) 100%);
            -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            -webkit-mask-composite: xor;
            mask-composite: exclude;
          }
          
          /* Gradient text treatment */
          .premium-gradient-text {
            background: linear-gradient(135deg, #00C8FF 0%, #7C3AED 50%, #00C8FF 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
          }
          
          /* Shimmer accent line */
          .premium-shimmer {
            height: 2px;
            background: linear-gradient(90deg, 
              transparent 0%, 
              rgba(0, 200, 255, 0.6) 25%, 
              rgba(147, 51, 234, 0.6) 50%, 
              rgba(0, 200, 255, 0.6) 75%, 
              transparent 100%);
          }
          
          /* Circuit pattern background */
          .premium-circuit-bg {
            background-image: url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M10 10h80v80H10z' fill='none' stroke='%2300C8FF' stroke-opacity='0.03' stroke-width='0.5'/%3E%3Ccircle cx='10' cy='10' r='2' fill='%2300C8FF' fill-opacity='0.05'/%3E%3Ccircle cx='90' cy='10' r='2' fill='%2300C8FF' fill-opacity='0.05'/%3E%3Ccircle cx='10' cy='90' r='2' fill='%2300C8FF' fill-opacity='0.05'/%3E%3Ccircle cx='90' cy='90' r='2' fill='%2300C8FF' fill-opacity='0.05'/%3E%3Cpath d='M50 10v30M10 50h30M50 60v30M60 50h30' stroke='%2300C8FF' stroke-opacity='0.03' stroke-width='0.5'/%3E%3C/svg%3E");
          }
          
          /* Gradient icon container */
          .premium-icon {
            width: 44px;
            height: 44px;
            border-radius: 12px;
            background: linear-gradient(135deg, 
              rgba(0, 200, 255, 0.15) 0%, 
              rgba(147, 51, 234, 0.1) 100%);
            border: 1px solid rgba(0, 200, 255, 0.25);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 0 20px rgba(0, 200, 255, 0.1);
          }
          
          /* Client pill with gradient border */
          .premium-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 10px 16px;
            background: linear-gradient(145deg, rgba(12, 22, 42, 0.9), rgba(8, 15, 28, 0.95));
            border-radius: 10px;
            position: relative;
            box-shadow: 0 2px 12px rgba(0, 200, 255, 0.06);
          }
          
          .premium-pill::before {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: 10px;
            padding: 1px;
            background: linear-gradient(135deg, rgba(0, 200, 255, 0.3), rgba(147, 51, 234, 0.2));
            -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            -webkit-mask-composite: xor;
            mask-composite: exclude;
          }
          ` : ''}
          
          .page-content {
            position: relative;
            z-index: 2;
          }
          
          .page:last-child {
            page-break-after: avoid;
          }
          
          /* Cover Page Styles - Luxury Branded */
          .cover-page {
            padding: 0 !important;
          }
          
          .cover-bg-image {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background-size: cover;
            background-position: center bottom;
            z-index: 0;
          }
          
          .cover-gradient-overlay {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: linear-gradient(
              to bottom,
              rgba(7, 11, 20, 0.6) 0%,
              rgba(7, 11, 20, 0.25) 30%,
              rgba(7, 11, 20, 0.1) 60%,
              rgba(7, 11, 20, 0.4) 100%
            );
            z-index: 1;
          }
          
          .cover-page .page-content {
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            align-items: center;
            text-align: center;
            height: 100%;
            padding-top: ${logoTopPx}px;
            position: relative;
            z-index: 2;
          }
          
          .cover-logo {
            max-width: ${logoMaxWidthPx}px;
            height: auto;
            margin-bottom: 30px;
            filter: drop-shadow(0 4px 30px rgba(0, 200, 255, 0.3));
          }
          
          .cover-tagline {
            font-family: 'Inter', sans-serif;
            font-size: 16px;
            font-weight: 300;
            letter-spacing: 10px;
            text-transform: uppercase;
            color: rgba(255, 255, 255, 0.85);
            text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
          }
          
          .cover-footer {
            position: absolute;
            bottom: ${footerBottomPx}px;
            left: 0;
            right: 0;
            display: flex;
            justify-content: center;
            gap: ${footerGapPx}px;
            font-family: 'Inter', sans-serif;
            font-size: ${footerFontSize}px;
            font-weight: 400;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: rgba(255, 255, 255, 0.7);
            z-index: 2;
          }
          
          .cover-footer-accent {
            color: #00C8FF;
          }
          
          /* Content Page Styles */
          .section-title {
            font-family: 'Poppins', sans-serif;
            font-size: 32px;
            font-weight: 300;
            color: #FFFFFF;
            margin-bottom: 8px;
            letter-spacing: 1px;
          }
          
          .section-subtitle {
            font-family: 'Inter', sans-serif;
            font-size: 11px;
            font-weight: 400;
            letter-spacing: 4px;
            text-transform: uppercase;
            color: rgba(0, 200, 255, 0.8);
            margin-bottom: 30px;
          }
          
          .glass-card {
            background: #0c1628;
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 16px;
            padding: 24px;
          }
          
          .journey-text {
            font-size: 13px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.9);
            line-height: 1.8;
            margin-bottom: 16px;
          }
          
          .journey-highlight {
            color: #00C8FF;
            font-weight: 400;
          }
          
          .journey-name {
            color: #FFFFFF;
            font-weight: 400;
          }
          
          .achievement-box {
            background: #0c1628;
            border: 1px solid #1a3a5c;
            border-radius: 12px;
            padding: 16px;
            margin-bottom: 12px;
          }
          
          .achievement-title {
            font-size: 14px;
            font-weight: 400;
            color: #FFFFFF;
            margin-bottom: 4px;
          }
          
          .achievement-desc {
            font-size: 11px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.8);
          }
          
          .milestone-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 16px;
          }
          
          .milestone-card {
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-radius: 12px;
            padding: 20px;
          }
          
          .milestone-year {
            font-family: 'Poppins', sans-serif;
            font-size: 28px;
            font-weight: 300;
            color: #00C8FF;
            margin-bottom: 8px;
          }
          
          .milestone-title {
            font-size: 14px;
            font-weight: 500;
            color: #FFFFFF;
            margin-bottom: 6px;
          }
          
          .milestone-desc {
            font-size: 11px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.8);
            line-height: 1.5;
          }
          
          .award-item {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 12px 16px;
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-radius: 10px;
            margin-bottom: 8px;
          }
          
          .award-icon {
            width: 32px;
            height: 32px;
            background: rgba(0, 200, 255, 0.15);
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          
          .award-icon svg {
            width: 16px;
            height: 16px;
            stroke: #00C8FF;
            fill: none;
            stroke-width: 2;
          }
          
          .award-text {
            font-size: 12px;
            font-weight: 300;
            color: #E2E8F0;
          }
          
          .press-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
          }
          
          .press-card {
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-radius: 12px;
            padding: 16px;
          }
          
          .press-publication {
            font-size: 14px;
            font-weight: 500;
            color: #FFFFFF;
            margin-bottom: 4px;
          }
          
          .press-desc {
            font-size: 11px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.8);
            line-height: 1.4;
          }
          
          .clients-section {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
          }
          
          .clients-column-title {
            font-size: 16px;
            font-weight: 400;
            color: #FFFFFF;
            margin-bottom: 16px;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          
          .clients-column-title svg {
            width: 18px;
            height: 18px;
            stroke: #00C8FF;
            fill: none;
            stroke-width: 2;
          }
          
          .client-item {
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 5px 8px;
            background: #0a1220;
            border: 1px solid #1a2840;
            border-radius: 6px;
            margin-bottom: 3px;
          }
          
          .client-list {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 3px 8px;
          }
          
          .client-list .client-item {
            margin-bottom: 0;
          }
          
          .client-check {
            width: 12px;
            height: 12px;
            flex-shrink: 0;
            stroke: #00C8FF;
            fill: none;
            stroke-width: 2;
          }
          
          .client-name {
            font-size: 10px;
            font-weight: 300;
            color: #E2E8F0;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          
          /* Solutions Section Styles */
          .solutions-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-top: 16px;
          }
          
          .solution-card {
            background: linear-gradient(145deg, rgba(15, 25, 45, 0.9), rgba(10, 18, 32, 0.95));
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 12px;
            padding: 14px 16px;
            display: flex;
            align-items: flex-start;
            gap: 12px;
          }
          
          .solution-icon {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            background: linear-gradient(135deg, rgba(0, 200, 255, 0.15), rgba(0, 200, 255, 0.05));
            border: 1px solid rgba(0, 200, 255, 0.2);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          
          .solution-icon svg {
            width: 16px;
            height: 16px;
            stroke: #00C8FF;
            fill: none;
            stroke-width: 2;
          }
          
          .solution-content {
            flex: 1;
          }
          
          .solution-title {
            font-family: 'Poppins', sans-serif;
            font-size: 13px;
            font-weight: 500;
            color: #FFFFFF;
            margin-bottom: 4px;
          }
          
          .solution-desc {
            font-size: 10px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.8);
            line-height: 1.4;
          }
          
          .vision-box {
            background: #0c1628;
            border: 1px solid #1a3a5c;
            border-radius: 20px;
            padding: 40px;
            text-align: center;
          }
          
          .vision-title {
            font-family: 'Poppins', sans-serif;
            font-size: 26px;
            font-weight: 300;
            color: #FFFFFF;
            margin-bottom: 20px;
          }
          
          .vision-text {
            font-size: 14px;
            font-weight: 300;
            color: rgba(148, 163, 184, 0.9);
            line-height: 1.8;
            max-width: 500px;
            margin: 0 auto 16px;
          }
          
          .vision-highlight {
            color: #00C8FF;
            font-weight: 400;
          }
          
          .contact-section {
            background: #0c1628;
            border: 1px solid #1a3a5c;
            border-radius: 16px;
            padding: 20px;
            margin-top: auto;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          
          .contact-title {
            font-size: 20px;
            font-weight: 500;
            color: #FFFFFF;
            margin-bottom: 24px;
            text-align: center;
          }
          
          .contact-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 16px;
          }
          
          .contact-item {
            text-align: center;
            padding: 12px 8px;
            background: #0f1a2e;
            border-radius: 8px;
            border: 1px solid #1e3048;
          }
          
          .contact-label {
            font-size: 9px;
            font-weight: 500;
            letter-spacing: 2px;
            text-transform: uppercase;
            color: #00C8FF;
            margin-bottom: 8px;
          }
          
          .contact-value {
            font-size: 12px;
            font-weight: 400;
            line-height: 1.4;
            color: #E2E8F0;
          }
          
          .footer {
            position: absolute;
            bottom: 30px;
            left: 50px;
            right: 50px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 10px;
            color: rgba(100, 116, 139, 0.9);
            z-index: 10;
          }
          
          .footer > span:first-child {
            flex: 1;
            text-align: left;
          }
          
          .footer-center {
            flex: 0 0 auto;
            text-align: center;
          }
          
          .footer > span:last-child {
            flex: 1;
            text-align: right;
          }
          
          .footer-accent {
            color: #00C8FF;
          }
        </style>
      </head>
      <body>
        <!-- Cover Page - Luxury Branded -->
        <div class="cover-page page">
          ${backgroundImage ? `<div class="cover-bg-image" style="background-image: url('${backgroundImage}');"></div>` : '<div class="page-bg"></div>'}
          <div class="cover-gradient-overlay"></div>
          <div class="page-content">
            ${logoImage ? `<img src="${logoImage}" class="cover-logo" alt="Trescent" />` : '<div class="cover-title" style="font-size: 48px; letter-spacing: 12px; color: #FFFFFF; margin-bottom: 20px;">TRESCENT</div>'}
          </div>
          <div class="cover-footer">
            <span>EST. 2006</span>
            <span class="cover-footer-accent">WWW.TRESCENT.COM</span>
            <span>COMPANY PROFILE</span>
          </div>
        </div>
        
        <!-- Page 2: The Journey -->
        <div class="page">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="page-content">
          <div class="section-subtitle">OUR STORY</div>
          <div class="section-title">The Journey</div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-top: 30px;">
            <div>
              <p class="journey-text">
                Founded in 2006 by visionary entrepreneur <span class="journey-name">Harshul Parikh</span>, 
                Trescent Lifestyles began with a singular mission: to bring world-class smart home 
                experiences to India's most discerning residents.
              </p>
              <p class="journey-text">
                Over 20 years, we've delivered India's most prestigious smart home projects, 
                including the nation's largest fully automated <span class="journey-highlight">1,20,000 sq ft residence</span>, 
                and established ourselves as the trusted technology partner for Bollywood's elite, 
                Forbes-listed industrialists, India's wealthiest families, and YPO members.
              </p>
              <p class="journey-text">
                Today, <span class="journey-name">Trescent 2.0</span> represents our evolution from 
                smart home installation to <span class="journey-highlight">Architectural Intelligence</span> — 
                where technology becomes an invisible extension of architecture itself.
              </p>
            </div>
            <div>
              <div class="achievement-box">
                <div class="achievement-title">India's Largest Residence</div>
                <div class="achievement-desc">1,20,000 sq ft fully automated estate for one of India's most prominent families</div>
              </div>
              <div class="achievement-box">
                <div class="achievement-title">Ultra-High-Net-Worth Clientele</div>
                <div class="achievement-desc">Trusted by India's wealthiest families, Forbes listers, and Bollywood's biggest names</div>
              </div>
              <div class="achievement-box">
                <div class="achievement-title">CEDIA Founding Member</div>
                <div class="achievement-desc">Established industry standards as founding member of CEDIA India Chapter</div>
              </div>
            </div>
          </div>
          
          <div style="margin-top: 40px;">
            <div class="section-subtitle">TWO DECADES OF INNOVATION</div>
            <div class="section-title" style="font-size: 26px;">Key Milestones</div>
            
            <div class="milestone-grid" style="margin-top: 20px;">
              ${milestones.map(m => `
                <div class="milestone-card">
                  <div class="milestone-year">${m.year}</div>
                  <div class="milestone-title">${m.title}</div>
                  <div class="milestone-desc">${m.description}</div>
                </div>
              `).join('')}
            </div>
          </div>
          
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 2</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        
        <!-- Page 3: Awards & Press -->
        <div class="page">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="page-content">
          <div class="section-subtitle">INDUSTRY RECOGNITION</div>
          <div class="section-title">Awards & Accolades</div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 24px;">
            ${awards.map(award => `
              <div class="award-item">
                <div class="award-icon">
                  <svg viewBox="0 0 24 24"><path d="M12 15l-2 5h4l-2-5z"/><circle cx="12" cy="8" r="6"/></svg>
                </div>
                <div class="award-text">${award}</div>
              </div>
            `).join('')}
          </div>
          
          <div style="margin-top: 40px;">
            <div class="section-subtitle">IN THE SPOTLIGHT</div>
            <div class="section-title" style="font-size: 26px;">Press & Media Coverage</div>
            <p style="font-size: 12px; color: rgba(148, 163, 184, 0.7); margin-top: 8px; margin-bottom: 20px;">
              Featured in India's most prestigious publications for pioneering luxury smart home innovation
            </p>
            
            <div class="press-grid">
              ${pressFeatures.map(p => `
                <div class="press-card">
                  <div class="press-publication">${p.publication}</div>
                  <div class="press-desc">${p.description}</div>
                </div>
              `).join('')}
            </div>
          </div>
          
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 3</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        
        <!-- Page 4: Solutions -->
        ${isPremium ? `
        <!-- PREMIUM ENHANCED - Dashboard Solutions with Luxury Gradients -->
        <div class="page premium-circuit-bg">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="premium-glow"></div>
          <div class="premium-glow-purple"></div>
          <div class="page-content">
            <div style="font-size: 10px; letter-spacing: 4px; color: rgba(0, 200, 255, 0.7); margin-bottom: 12px; text-transform: uppercase;">Architectural Intelligence</div>
            <div class="premium-gradient-text" style="font-size: 30px; font-weight: 600; margin-bottom: 10px;">Our Solutions</div>
            <div class="premium-shimmer" style="width: 80px; margin-bottom: 16px;"></div>
            <p style="font-size: 12px; color: rgba(148, 163, 184, 0.9); max-width: 600px; line-height: 1.5;">
              Comprehensive smart home automation that seamlessly integrates with your architecture, 
              making technology invisible while elevating your living experience.
            </p>
            
            <!-- Premium Card Grid -->
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 22px;">
              ${SOLUTIONS_DATA.map(s => `
                <div class="premium-card" style="padding: 16px;">
                  <div class="premium-icon" style="margin-bottom: 10px;">
                    ${getSolutionIcon(s.icon)}
                  </div>
                  <div style="font-size: 13px; font-weight: 600; color: #FFFFFF; margin-bottom: 6px;">${s.title}</div>
                  <div style="font-size: 10px; color: rgba(148, 163, 184, 0.85); line-height: 1.5;">${s.description}</div>
                </div>
              `).join('')}
            </div>
            
            <!-- Integration callout with gradient border -->
            <div class="premium-card" style="margin-top: 20px; display: flex; align-items: center; gap: 16px; padding: 18px;">
              <div class="premium-icon" style="width: 50px; height: 50px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5">
                  <circle cx="12" cy="12" r="3"></circle>
                  <circle cx="12" cy="5" r="1.5"></circle>
                  <circle cx="19" cy="12" r="1.5"></circle>
                  <circle cx="12" cy="19" r="1.5"></circle>
                  <circle cx="5" cy="12" r="1.5"></circle>
                  <path d="M12 8v-1.5M12 17.5V16M15 12h1.5M6.5 12H8"></path>
                </svg>
              </div>
              <div style="flex: 1;">
                <div class="premium-gradient-text" style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">Complete Integration</div>
                <div style="font-size: 11px; color: rgba(148, 163, 184, 0.9); line-height: 1.5;">All systems work together harmoniously, controlled from a single elegant interface</div>
              </div>
            </div>
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 4</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        ` : `
        <!-- STANDARD - Dashboard Solutions Page -->
        <div class="page">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="page-content">
          <div class="section-subtitle">ARCHITECTURAL INTELLIGENCE</div>
          <div class="section-title" style="font-size: 26px;">Our Solutions</div>
          <p style="font-size: 12px; color: rgba(148, 163, 184, 0.9); margin-top: 10px; max-width: 650px; line-height: 1.5;">
            Comprehensive smart home automation that seamlessly integrates with your architecture, 
            making technology invisible while elevating your living experience.
          </p>
          
          <div class="solutions-grid">
            ${SOLUTIONS_DATA.map(s => `
              <div class="solution-card">
                <div class="solution-icon">
                  ${getSolutionIcon(s.icon)}
                </div>
                <div class="solution-content">
                  <div class="solution-title">${s.title}</div>
                  <div class="solution-desc">${s.description}</div>
                </div>
              </div>
            `).join('')}
          </div>
          
          <div style="margin-top: 24px; padding: 16px 20px; background: linear-gradient(145deg, rgba(15, 25, 45, 0.8), rgba(10, 18, 32, 0.9)); border: 1px solid rgba(0, 200, 255, 0.1); border-radius: 12px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="width: 40px; height: 40px; border-radius: 10px; background: linear-gradient(135deg, rgba(0, 200, 255, 0.2), rgba(0, 200, 255, 0.05)); border: 1px solid rgba(0, 200, 255, 0.3); display: flex; align-items: center; justify-content: center;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2">
                  <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
                </svg>
              </div>
              <div>
                <div style="font-family: 'Poppins', sans-serif; font-size: 14px; font-weight: 500; color: #FFFFFF; margin-bottom: 3px;">Complete Integration</div>
                <div style="font-size: 11px; color: rgba(148, 163, 184, 0.9); line-height: 1.4;">All systems work together harmoniously, controlled from a single elegant interface</div>
              </div>
            </div>
          </div>
          
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 4</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        `}
        
        <!-- Page 5: Notable Clients -->
        ${isPremium ? `
        <!-- PREMIUM ENHANCED - Dashboard Clients with Gradient Pills -->
        <div class="page premium-circuit-bg">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="premium-glow"></div>
          <div class="premium-glow-purple"></div>
          <div class="page-content">
            <div style="font-size: 10px; letter-spacing: 4px; color: rgba(0, 200, 255, 0.7); margin-bottom: 12px; text-transform: uppercase;">Trusted by the Elite</div>
            <div class="premium-gradient-text" style="font-size: 30px; font-weight: 600; margin-bottom: 10px;">Notable Clients</div>
            <div class="premium-shimmer" style="width: 80px; margin-bottom: 16px;"></div>
            <p style="font-size: 12px; color: rgba(148, 163, 184, 0.9); margin-bottom: 24px; max-width: 600px; line-height: 1.5;">
              For two decades, we've had the privilege of creating intelligent living spaces for India's most discerning families and personalities.
            </p>
            
            <!-- Entertainment Icons - Premium Card -->
            <div class="premium-card" style="margin-bottom: 18px;">
              <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                <div class="premium-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5">
                    <circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>
                  </svg>
                </div>
                <div>
                  <div class="premium-gradient-text" style="font-size: 16px; font-weight: 600;">Entertainment Icons</div>
                  <div style="font-size: 10px; color: rgba(148, 163, 184, 0.8);">India's celebrated personalities</div>
                </div>
              </div>
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
                ${celebrities.map(c => `
                  <div class="premium-pill">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                    <span style="font-size: 11px; color: #E2E8F0; font-weight: 500;">${c}</span>
                  </div>
                `).join('')}
              </div>
            </div>
            
            <!-- Business Families - Premium Card -->
            <div class="premium-card">
              <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                <div class="premium-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5">
                    <path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01M9 12v.01M9 15v.01M9 18v.01"/>
                  </svg>
                </div>
                <div>
                  <div class="premium-gradient-text" style="font-size: 16px; font-weight: 600;">Business Families</div>
                  <div style="font-size: 10px; color: rgba(148, 163, 184, 0.8);">India's leading business houses</div>
                </div>
              </div>
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
                ${corporateClients.map(c => `
                  <div class="premium-pill">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                    <span style="font-size: 11px; color: #E2E8F0; font-weight: 500;">${c}</span>
                  </div>
                `).join('')}
              </div>
            </div>
            
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 5</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        ` : `
        <!-- STANDARD - Dashboard Clients Page -->
        <div class="page">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="page-content">
          <div class="section-subtitle">TRUSTED BY THE ELITE</div>
          <div class="section-title" style="font-size: 28px; margin-bottom: 20px;">Notable Clients</div>
          <p style="font-size: 12px; color: rgba(148, 163, 184, 0.9); margin-bottom: 24px; max-width: 600px; line-height: 1.5;">
            For two decades, we've had the privilege of creating intelligent living spaces for India's most discerning families and personalities.
          </p>
          
          <!-- Celebrities Card -->
          <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.9), rgba(10, 18, 32, 0.95)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 16px; padding: 20px 24px; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
              <div style="width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, rgba(0, 200, 255, 0.2), rgba(0, 200, 255, 0.05)); border: 1px solid rgba(0, 200, 255, 0.3); display: flex; align-items: center; justify-content: center;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2">
                  <circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>
                </svg>
              </div>
              <div>
                <div style="font-family: 'Poppins', sans-serif; font-size: 16px; font-weight: 500; color: #FFFFFF;">Entertainment Icons</div>
                <div style="font-size: 10px; color: rgba(148, 163, 184, 0.8);">India's celebrated personalities</div>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
              ${celebrities.map(c => `
                <div style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: rgba(0, 200, 255, 0.05); border: 1px solid rgba(0, 200, 255, 0.1); border-radius: 8px;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  <span style="font-size: 11px; color: #E2E8F0; font-weight: 400;">${c}</span>
                </div>
              `).join('')}
            </div>
          </div>
          
          <!-- Business Families Card -->
          <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.9), rgba(10, 18, 32, 0.95)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 16px; padding: 20px 24px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
              <div style="width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, rgba(0, 200, 255, 0.2), rgba(0, 200, 255, 0.05)); border: 1px solid rgba(0, 200, 255, 0.3); display: flex; align-items: center; justify-content: center;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2">
                  <rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="12" y1="6" x2="12" y2="18"/><line x1="8" y1="10" x2="8" y2="18"/><line x1="16" y1="10" x2="16" y2="18"/>
                </svg>
              </div>
              <div>
                <div style="font-family: 'Poppins', sans-serif; font-size: 16px; font-weight: 500; color: #FFFFFF;">Business Families</div>
                <div style="font-size: 10px; color: rgba(148, 163, 184, 0.8);">India's leading business houses</div>
              </div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
              ${corporateClients.map(c => `
                <div style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: rgba(0, 200, 255, 0.05); border: 1px solid rgba(0, 200, 255, 0.1); border-radius: 8px;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  <span style="font-size: 11px; color: #E2E8F0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${c}</span>
                </div>
              `).join('')}
            </div>
          </div>
          
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 5</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        `}
        
        <!-- Page 6: Vision & Contact -->
        ${isPremium ? `
        <!-- PREMIUM ENHANCED - Dashboard Vision with Hero Background -->
        <div class="page premium-circuit-bg">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="premium-glow" style="top: -30%; right: -10%; width: 70%; height: 80%;"></div>
          <div class="premium-glow-purple" style="bottom: -20%; left: -10%; width: 60%; height: 60%;"></div>
          
          <!-- Hero Background Glow -->
          <div style="position: absolute; top: 0; left: 0; right: 0; height: 45%; background: linear-gradient(180deg, rgba(0, 100, 150, 0.08) 0%, transparent 100%); z-index: 1;"></div>
          
          <div class="page-content" style="height: calc(100% - 40px); display: flex; flex-direction: column; justify-content: space-between;">
            
            <!-- Top Section - Vision -->
            <div style="text-align: center; padding-top: 32px;">
              <div style="font-size: 10px; letter-spacing: 5px; color: rgba(0, 200, 255, 0.8); margin-bottom: 20px; text-transform: uppercase;">Celebrating 20 Years</div>
              
              <div class="premium-gradient-text" style="font-size: 42px; font-weight: 700; margin-bottom: 8px; letter-spacing: 1px; line-height: 1.1;">The Future</div>
              <div class="premium-gradient-text" style="font-size: 42px; font-weight: 700; margin-bottom: 28px; letter-spacing: 1px; line-height: 1.1;">of Living</div>
              
              <div class="premium-shimmer" style="width: 100px; margin: 0 auto 28px;"></div>
              
              <div style="max-width: 450px; margin: 0 auto;">
                <p style="font-size: 14px; color: rgba(226, 232, 240, 0.9); line-height: 1.7; margin-bottom: 20px;">
                  At our 20th anniversary, we're pioneering the future of architectural intelligence — where technology becomes an invisible extension of your home.
                </p>
                <p style="font-size: 15px; color: #E2E8F0; line-height: 1.7; font-weight: 500;">
                  <span class="premium-gradient-text">Trescent 2.0</span> — where homes <span style="color: #00C8FF;">think with you</span>.
                </p>
              </div>
              
              <div style="margin-top: 24px; display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; background: rgba(0, 200, 255, 0.08); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 20px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                <span style="font-size: 11px; letter-spacing: 2px; color: rgba(0, 200, 255, 0.9); text-transform: uppercase;">Powered by AURA</span>
              </div>
            </div>
            
            <!-- Contact Section with Gradient Cards -->
            <div style="padding-bottom: 20px;">
              <div style="text-align: center; margin-bottom: 24px;">
                <div class="premium-gradient-text" style="font-size: 20px; font-weight: 600; margin-bottom: 6px;">Ready to Transform Your Space?</div>
                <div style="font-size: 12px; color: rgba(148, 163, 184, 0.7); letter-spacing: 1px;">Let's begin your journey</div>
              </div>
              
              <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; max-width: 550px; margin: 0 auto;">
                <div class="premium-pill" style="padding: 14px 16px; justify-content: flex-start;">
                  <div class="premium-icon" style="width: 32px; height: 32px; border-radius: 8px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  </div>
                  <div style="flex: 1;">
                    <div style="font-size: 9px; letter-spacing: 1px; color: rgba(0, 200, 255, 0.7); margin-bottom: 3px; text-transform: uppercase;">Email</div>
                    <div style="font-size: 12px; color: #E2E8F0; font-weight: 500;">sales-team@trescent.in</div>
                  </div>
                </div>
                <div class="premium-pill" style="padding: 14px 16px; justify-content: flex-start;">
                  <div class="premium-icon" style="width: 32px; height: 32px; border-radius: 8px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  </div>
                  <div style="flex: 1;">
                    <div style="font-size: 9px; letter-spacing: 1px; color: rgba(0, 200, 255, 0.7); margin-bottom: 3px; text-transform: uppercase;">Phone</div>
                    <div style="font-size: 12px; color: #E2E8F0; font-weight: 500;">+91-93723-45545</div>
                  </div>
                </div>
                <div class="premium-pill" style="padding: 14px 16px; justify-content: flex-start;">
                  <div class="premium-icon" style="width: 32px; height: 32px; border-radius: 8px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                  </div>
                  <div style="flex: 1;">
                    <div style="font-size: 9px; letter-spacing: 1px; color: rgba(0, 200, 255, 0.7); margin-bottom: 3px; text-transform: uppercase;">Website</div>
                    <div style="font-size: 12px; color: #E2E8F0; font-weight: 500;">www.trescent.com</div>
                  </div>
                </div>
                <div class="premium-pill" style="padding: 14px 16px; justify-content: flex-start;">
                  <div class="premium-icon" style="width: 32px; height: 32px; border-radius: 8px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#00C8FF" stroke-width="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                  </div>
                  <div style="flex: 1;">
                    <div style="font-size: 9px; letter-spacing: 1px; color: rgba(0, 200, 255, 0.7); margin-bottom: 3px; text-transform: uppercase;">Experience Studio</div>
                    <div style="font-size: 11px; color: #E2E8F0; font-weight: 500; line-height: 1.3;">324 TV Industrial Estate, Worli, Mumbai</div>
                  </div>
                </div>
              </div>
              
              <div style="text-align: center; margin-top: 24px;">
                <div class="premium-shimmer" style="width: 60px; margin: 0 auto 12px;"></div>
                <div style="font-size: 9px; color: rgba(148, 163, 184, 0.5); letter-spacing: 4px; text-transform: uppercase;">Architectural Intelligence</div>
              </div>
            </div>
            
          </div>
          
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 6</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        ` : `
        <!-- STANDARD VERSION -->
        <div class="page">
          <div class="page-bg"></div>
          <div class="page-gradient"></div>
          <div class="page-content" style="display: flex; flex-direction: column; justify-content: center;">
          
          <div class="section-subtitle">20 YEARS OF EXCELLENCE</div>
          <div class="section-title" style="font-size: 32px; margin-bottom: 24px;">The Future of Living</div>
          
          <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.9), rgba(10, 18, 32, 0.95)); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 20px; padding: 32px 40px; margin-bottom: 32px;">
            <div style="text-align: center; max-width: 550px; margin: 0 auto;">
              <p style="font-size: 14px; color: rgba(148, 163, 184, 0.9); line-height: 1.7; margin-bottom: 20px;">
                At our 20th anniversary, we're pioneering the future of architectural intelligence.
              </p>
              <p style="font-size: 14px; color: #E2E8F0; line-height: 1.7; margin-bottom: 20px;">
                <span style="color: #00C8FF; font-weight: 500;">Trescent 2.0</span> represents our evolution where 
                homes <span style="color: #00C8FF; font-weight: 500;">think with you</span>.
              </p>
              <p style="font-size: 13px; color: rgba(148, 163, 184, 0.9); line-height: 1.7;">
                Powered by <span style="color: #00C8FF; font-weight: 500;">AURA</span> — our Autonomous Unified Response Agent — 
                building intelligent spaces that are silent, seamless, and invisible.
              </p>
            </div>
          </div>
          
          <div style="text-align: center; margin-bottom: 24px;">
            <div style="font-family: 'Poppins', sans-serif; font-size: 20px; font-weight: 500; color: #FFFFFF;">Ready to Transform Your Living Space?</div>
          </div>
          
          <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px;">
            <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.8), rgba(10, 18, 32, 0.9)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px; padding: 20px; text-align: center;">
              <div style="font-size: 10px; letter-spacing: 1px; color: #00C8FF; margin-bottom: 8px;">EMAIL</div>
              <div style="font-size: 12px; color: #E2E8F0; font-weight: 400;">sales-team@trescent.in</div>
            </div>
            <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.8), rgba(10, 18, 32, 0.9)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px; padding: 20px; text-align: center;">
              <div style="font-size: 10px; letter-spacing: 1px; color: #00C8FF; margin-bottom: 8px;">PHONE</div>
              <div style="font-size: 12px; color: #E2E8F0; font-weight: 400;">+91-93723-45545</div>
            </div>
            <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.8), rgba(10, 18, 32, 0.9)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px; padding: 20px; text-align: center;">
              <div style="font-size: 10px; letter-spacing: 1px; color: #00C8FF; margin-bottom: 8px;">WEBSITE</div>
              <div style="font-size: 12px; color: #E2E8F0; font-weight: 400;">www.trescent.com</div>
            </div>
            <div style="background: linear-gradient(145deg, rgba(15, 25, 45, 0.8), rgba(10, 18, 32, 0.9)); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px; padding: 20px; text-align: center;">
              <div style="font-size: 10px; letter-spacing: 1px; color: #00C8FF; margin-bottom: 8px;">EXPERIENCE STUDIO</div>
              <div style="font-size: 11px; color: #E2E8F0; font-weight: 400; line-height: 1.4;">324 TV Industrial Estate,<br/>Behind Glaxo Labs, Worli,<br/>Mumbai 400030</div>
            </div>
          </div>
          
          <div style="text-align: center; margin-top: 40px;">
            <div style="font-size: 11px; color: rgba(148, 163, 184, 0.6); letter-spacing: 2px;">ARCHITECTURAL INTELLIGENCE</div>
          </div>
          
          </div>
          <div class="footer">
            <span>${formatDate()}</span>
            <div class="footer-center">
              <span>Page 6</span>
            </div>
            <span>Trescent Lifestyles • ${version} • <span class="footer-accent">Powered by AURA</span></span>
          </div>
        </div>
        `}
      </body>
    </html>
  `;
}
