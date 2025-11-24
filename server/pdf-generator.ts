import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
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
}

async function imageToDataUri(imagePath: string): Promise<string> {
  try {
    const normalizedPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
    const fullPath = path.join(process.cwd(), normalizedPath);
    
    if (!fs.existsSync(fullPath)) {
      console.warn(`Image not found: ${fullPath} - using placeholder`);
      return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzBBMTEyMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM2NDc0OEIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIwLjNlbSI+SW1hZ2UgTm90IEF2YWlsYWJsZTwvdGV4dD48L3N2Zz4=';
    }
    
    const imageBuffer = fs.readFileSync(fullPath);
    const mimeType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  } catch (error) {
    console.error(`Failed to convert image ${imagePath} to data URI:`, error);
    return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzBBMTEyMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM2NDc0OEIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIwLjNlbSI+SW1hZ2UgTm90IEF2YWlsYWJsZTwvdGV4dD48L3N2Zz4=';
  }
}

export async function generateMoodboardPDF(options: PDFGeneratorOptions): Promise<string> {
  const { products, userName, userEmail, clientName, projectName, projectLocation } = options;

  // Convert all product images to data URIs
  const productsWithDataUris = await Promise.all(
    products.map(async (product) => {
      const selectedIndex = product.selectedImageIndex ?? 0;
      const imageDataUri = await imageToDataUri(product.images[selectedIndex]);
      return {
        ...product,
        imageDataUri,
      };
    })
  );

  const html = generateMoodboardHTML(productsWithDataUris, userName, userEmail, clientName, projectName, projectLocation);

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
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

    const timestamp = Date.now();
    const filename = `moodboard-${timestamp}.pdf`;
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
          
          ${categories.map(category => `
            <div class="category-section">
              <h2 class="category-title">${category}</h2>
              <div class="products-grid">
                ${productsByCategory[category].map(product => {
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
          `).join('')}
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
