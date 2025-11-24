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
  layoutStyle?: 'standard' | 'magazine';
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
    
    const imageBuffer = fs.readFileSync(fullPath);
    const mimeType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  } catch (error) {
    console.error(`Failed to convert image ${imagePath} to data URI:`, error);
    return 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iIzBBMTEyMCIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM2NDc0OEIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIwLjNlbSI+SW1hZ2UgTm90IEF2YWlsYWJsZTwvdGV4dD48L3N2Zz4=';
  }
}

export async function generateMoodboardPDF(options: PDFGeneratorOptions): Promise<string> {
  const { products, userName, userEmail, clientName, projectName, projectLocation, layoutStyle = 'standard' } = options;

  // Convert all product images to data URIs
  const productsWithDataUris = await Promise.all(
    products.map(async (product) => {
      // Determine which image to use
      let imagePath: string | undefined;
      
      // Try to use product images first
      if (product.images && product.images.length > 0) {
        const selectedIndex = product.selectedImageIndex ?? 0;
        imagePath = product.images[selectedIndex];
      }
      // Fall back to variant images if product has no direct images
      else if (product.hasVariants && (product as any).variants && (product as any).variants.length > 0) {
        const variants = (product as any).variants;
        const defaultVariant = variants.find((v: any) => v.isDefault) || variants[0];
        if (defaultVariant && defaultVariant.images && defaultVariant.images.length > 0) {
          imagePath = defaultVariant.images[0];
        }
      }
      
      // Convert to data URI (or use placeholder if no image found)
      const imageDataUri = imagePath ? await imageToDataUri(imagePath) : await imageToDataUri('');
      
      return {
        ...product,
        imageDataUri,
      };
    })
  );

  const html = layoutStyle === 'magazine' 
    ? generateMagazineHTML(productsWithDataUris, userName, userEmail, clientName, projectName, projectLocation)
    : generateMoodboardHTML(productsWithDataUris, userName, userEmail, clientName, projectName, projectLocation);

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

function generateMagazineHTML(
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
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>Trescent Moodboard - Magazine Edition</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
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
            padding: 48px 60px 80px 60px;
            min-height: 100vh;
            position: relative;
          }
          
          .cover-page {
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            text-align: center;
            padding: 80px 60px;
            background: radial-gradient(circle at top right, rgba(0, 200, 255, 0.08) 0%, transparent 70%);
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
            border-radius: 16px;
            padding: 40px;
            max-width: 600px;
            margin-top: 64px;
          }
          
          .info-row {
            display: flex;
            justify-content: space-between;
            padding: 12px 0;
            border-bottom: 1px solid rgba(100, 116, 139, 0.2);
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
            font-size: 15px;
            color: #E2E8F0;
            text-align: right;
          }
          
          .category-opener {
            page-break-before: always;
            padding: 64px 60px;
            background: linear-gradient(135deg, rgba(0, 200, 255, 0.03) 0%, transparent 100%);
            border-left: 4px solid #00C8FF;
            margin-bottom: 48px;
          }
          
          .category-masthead {
            font-family: 'Poppins', sans-serif;
            font-size: 42px;
            font-weight: 300;
            color: #00C8FF;
            letter-spacing: 8px;
            text-transform: uppercase;
            margin-bottom: 16px;
          }
          
          .category-dek {
            font-size: 16px;
            color: #94A3B8;
            line-height: 1.8;
            max-width: 700px;
            font-weight: 300;
          }
          
          .hero-feature {
            margin-bottom: 64px;
            page-break-inside: avoid;
          }
          
          .hero-image-container {
            width: 100%;
            height: 600px;
            background: rgba(15, 23, 42, 0.3);
            border-radius: 16px;
            overflow: hidden;
            margin-bottom: 32px;
            position: relative;
          }
          
          .hero-image {
            width: 100%;
            height: 100%;
            object-fit: contain;
            padding: 64px;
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
            padding: 0 32px;
          }
          
          .hero-name {
            font-family: 'Poppins', sans-serif;
            font-size: 32px;
            font-weight: 300;
            color: #E2E8F0;
            margin-bottom: 16px;
            letter-spacing: 1px;
          }
          
          .hero-description {
            font-size: 16px;
            color: #94A3B8;
            line-height: 1.8;
            margin-bottom: 24px;
            max-width: 800px;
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
            gap: 32px;
            margin-bottom: 64px;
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
            background: rgba(15, 23, 42, 0.3);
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
            margin-top: 48px;
            padding: 32px;
            background: rgba(15, 23, 42, 0.4);
            border: 1px solid rgba(0, 200, 255, 0.15);
            border-radius: 12px;
          }
          
          .manufacturer-title {
            font-size: 11px;
            color: #64748B;
            text-transform: uppercase;
            letter-spacing: 2px;
            margin-bottom: 16px;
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
          
          .footer {
            margin-top: 64px;
            padding-top: 24px;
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
        <!-- Cover Page -->
        <div class="page cover-page">
          <div class="magazine-title">TRESCENT</div>
          <div class="magazine-subtitle">Architectural Intelligence Collection</div>
          <div class="cover-info">
            ${userName ? `
              <div class="info-row">
                <span class="info-label">Curated By</span>
                <span class="info-value">${userName}</span>
              </div>
            ` : ''}
            ${userEmail ? `
              <div class="info-row">
                <span class="info-label">Contact</span>
                <span class="info-value">${userEmail}</span>
              </div>
            ` : ''}
            ${clientName && clientName !== userName ? `
              <div class="info-row">
                <span class="info-label">Client</span>
                <span class="info-value">${clientName}</span>
              </div>
            ` : ''}
            ${projectName ? `
              <div class="info-row">
                <span class="info-label">Project</span>
                <span class="info-value">${projectName}</span>
              </div>
            ` : ''}
            ${projectLocation ? `
              <div class="info-row">
                <span class="info-label">Location</span>
                <span class="info-value">${projectLocation}</span>
              </div>
            ` : ''}
            <div class="info-row">
              <span class="info-label">Date</span>
              <span class="info-value">${formatDate()}</span>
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
          
          return `
            <div class="page">
              <!-- Category Opener -->
              <div class="category-opener">
                <h2 class="category-masthead">${category}</h2>
                <p class="category-dek">Explore our curated selection of ${category.toLowerCase()} solutions, designed to elevate your living experience with seamless integration and sophisticated control.</p>
              </div>
              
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
              
              <!-- Manufacturer Links -->
              ${manufacturerLinks.length > 0 ? `
                <div class="manufacturer-section">
                  <div class="manufacturer-title">Featured Manufacturers</div>
                  <div class="manufacturer-links">
                    ${manufacturerLinks.map(({ brand, url }) => `
                      <a href="${url}" target="_blank" class="manufacturer-link">${brand}</a>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
              
              ${categoryIndex < categories.length - 1 ? '<div class="section-divider"></div>' : ''}
              
              <div class="footer">
                <div class="footer-brand">
                  <span>TRESCENT LIFESTYLES</span>
                  <span style="color: #475569;">•</span>
                  <span>20 Years of Innovation</span>
                </div>
                <div class="footer-aura">Powered by AURA</div>
              </div>
            </div>
          `;
        }).join('')}
      </body>
    </html>
  `;
}
