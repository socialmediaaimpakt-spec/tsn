import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import type { Product } from '@shared/schema';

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
            justify-content: flex-start;
            align-items: center;
            text-align: center;
            padding: 60px 50px;
            background: radial-gradient(circle at top right, rgba(0, 200, 255, 0.08) 0%, transparent 70%);
            page-break-after: always;
          }
          
          .cover-top-spacer {
            flex: 0 0 80px;
          }
          
          .cover-bottom-group {
            margin-top: auto;
            margin-bottom: 100px;
            display: flex;
            flex-direction: column;
            align-items: center;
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
          
          <div class="cover-top-spacer"></div>
          
          <div class="magazine-title">TRESCENT</div>
          <div class="magazine-subtitle">Architectural Intelligence</div>
          <div style="font-family: 'Poppins', sans-serif; font-size: 24px; font-weight: 200; color: #00C8FF; letter-spacing: 5px; text-transform: uppercase; opacity: 0.85;">— Moodboard —</div>
          
          <!-- Icons + Project Info grouped together -->
          <div class="cover-bottom-group">
            <!-- Smart Home Subsystem Icons -->
            <div class="subsystem-icons" style="margin-top: 0; margin-bottom: 20px;">
            <!-- Lighting -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('light')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 21h6M12 3a6 6 0 0 0-6 6c0 3 2 5 2 8h8c0-3 2-5 2-8a6 6 0 0 0-6-6z" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M10 17v1a2 2 0 0 0 4 0v-1" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <!-- Climate/HVAC -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('climate') || c.toLowerCase().includes('hvac')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2v20M12 6l-2-2M12 6l2-2M12 10l-3-3M12 10l3-3M12 14l-3 3M12 14l3 3M12 18l-2 2M12 18l2 2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <!-- Audio -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('audio') || c.toLowerCase().includes('sound')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <!-- Home Theater/Video -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('theater') || c.toLowerCase().includes('video') || c.toLowerCase().includes('tv') || c.toLowerCase().includes('display')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="8" y1="21" x2="16" y2="21" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="12" y1="17" x2="12" y2="21" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <!-- Shades/Blinds -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('shade') || c.toLowerCase().includes('blind') || c.toLowerCase().includes('window')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="3" width="18" height="18" rx="1" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="3" y1="9" x2="21" y2="9" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="3" y1="15" x2="21" y2="15" stroke-linecap="round" stroke-linejoin="round"/>
                <line x1="12" y1="15" x2="12" y2="21" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="12" cy="18" r="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <!-- Control/Automation -->
            <div class="subsystem-icon-box ${categories.some(c => c.toLowerCase().includes('control') || c.toLowerCase().includes('automation') || c.toLowerCase().includes('system')) ? 'active' : ''}">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <rect x="4" y="4" width="16" height="16" rx="2" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="9" cy="9" r="1.5" fill="#00C8FF"/>
                <circle cx="15" cy="9" r="1.5" fill="#00C8FF"/>
                <circle cx="9" cy="15" r="1.5" fill="#00C8FF"/>
                <circle cx="15" cy="15" r="1.5" fill="#00C8FF"/>
              </svg>
            </div>
          </div>
          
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
          </div><!-- End cover-bottom-group -->
          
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
                  Today, Trescent 2.0 represents our evolution from smart home installation to <span style="color: #00C8FF;">Architectural Intelligence</span> — where technology becomes an invisible extension of architecture itself.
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
