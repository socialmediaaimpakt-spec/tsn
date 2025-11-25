import { getUncachableResendClient } from './resend-client';
import type { Product, Moodboard } from '@shared/schema';
import { generateMoodboardPDF } from './pdf-generator';
import { convertPDFToFlipbook, getPublicPdfUrl } from './heyzine-service';
import { storage } from './storage';
import fs from 'fs';

interface MoodboardItem extends Product {
  selectedImageIndex?: number;
}

interface EmailMoodboardOptions {
  moodboard: Moodboard;
  products: MoodboardItem[];
  replyToEmail: string;
  replyToName?: string;
}

interface MoodboardEmailResult {
  pdfBase64: string;
  flipbookUrl: string | null;
}

export async function sendMoodboardEmail(options: EmailMoodboardOptions): Promise<MoodboardEmailResult> {
  const { moodboard, products, replyToEmail, replyToName = 'Trescent Lifestyles' } = options;
  
  const pdfFilepath = await generateMoodboardPDF({
    products,
    userName: moodboard.userName,
    userEmail: moodboard.userEmail,
    clientName: moodboard.clientName || undefined,
    projectName: moodboard.projectName || undefined,
    projectLocation: moodboard.projectLocation || undefined,
    layoutStyle: 'magazine',
    shareToken: moodboard.shareToken || undefined,
  });

  if (!fs.existsSync(pdfFilepath)) {
    throw new Error(`PDF generation failed: file not created at ${pdfFilepath}`);
  }

  const pdfBuffer = fs.readFileSync(pdfFilepath);
  if (pdfBuffer.length === 0) {
    throw new Error('PDF generation failed: empty file created');
  }
  
  const pdfBase64 = pdfBuffer.toString('base64');
  
  let heyzineFlipbookUrl: string | null = null;
  
  if (moodboard.shareToken && process.env.HEYZINE_API_KEY) {
    try {
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}`
        : process.env.REPL_SLUG 
          ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
          : 'http://localhost:5000';
      
      const pdfPublicUrl = getPublicPdfUrl(moodboard.shareToken, baseUrl);
      console.log(`[Email] Converting PDF to Heyzine flipbook: ${pdfPublicUrl}`);
      
      const heyzineResult = await convertPDFToFlipbook(pdfPublicUrl);
      
      if (heyzineResult.success && heyzineResult.flipbookUrl) {
        heyzineFlipbookUrl = heyzineResult.flipbookUrl;
        console.log(`[Email] Heyzine flipbook created: ${heyzineFlipbookUrl}`);
        
        await storage.updateMoodboard(moodboard.id, {
          flipbookUrl: heyzineFlipbookUrl,
        });
      } else {
        console.warn('[Email] Heyzine conversion failed:', heyzineResult.error);
      }
    } catch (heyzineError) {
      console.error('[Email] Heyzine integration error:', heyzineError);
    }
  }
  
  const { client, fromEmail } = await getUncachableResendClient();
  
  const isDesigner = moodboard.userType === 'designer';
  const subject = isDesigner 
    ? `AURA: Your Personalized Moodboard for ${moodboard.projectName || 'Your Project'}`
    : `AURA: Your Luxury Smart Home Moodboard`;
  
  const baseUrl = process.env.REPLIT_DEV_DOMAIN 
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : 'https://trescentlifestyles.com';
  
  const flipbookUrl = heyzineFlipbookUrl || (moodboard.shareToken 
    ? `${baseUrl}/view/${moodboard.shareToken}`
    : null);
  
  const htmlContent = generateEmailHTML(moodboard, isDesigner, flipbookUrl, !!heyzineFlipbookUrl);
  
  const emailOptions: any = {
    from: fromEmail,
    to: moodboard.userEmail,
    subject,
    html: htmlContent,
    replyTo: replyToEmail,
    attachments: [
      {
        filename: `Trescent-Moodboard-${Date.now()}.pdf`,
        content: pdfBase64,
      },
    ],
  };
  
  // Build CC list - can include designer (for homeowners) or client (for designers)
  const ccRecipients: string[] = [];
  if (moodboard.sendToDesigner && moodboard.designerEmail) {
    ccRecipients.push(moodboard.designerEmail);
  }
  if (moodboard.sendToClient && moodboard.clientEmail) {
    ccRecipients.push(moodboard.clientEmail);
  }
  if (ccRecipients.length > 0) {
    emailOptions.cc = ccRecipients;
  }
  
  const result = await client.emails.send(emailOptions);
  
  if (!result.data?.id) {
    throw new Error(`Email delivery failed: ${JSON.stringify(result.error || 'Unknown error')}`);
  }
  
  console.log(`✅ Email sent successfully to ${moodboard.userEmail} (Resend ID: ${result.data.id})`);
  
  return {
    pdfBase64,
    flipbookUrl,
  };
}

interface InternalNotificationOptions {
  moodboard: Moodboard;
  products: MoodboardItem[];
  recipientEmails: string[];
  pdfBase64?: string;
  flipbookUrl?: string | null;
}

export async function sendInternalTeamNotification(options: InternalNotificationOptions): Promise<void> {
  const { moodboard, products, recipientEmails, pdfBase64, flipbookUrl } = options;
  
  if (!recipientEmails || recipientEmails.length === 0) {
    console.log('[Internal Email] No team recipients configured, skipping notification');
    return;
  }

  const { client, fromEmail } = await getUncachableResendClient();
  
  const isDesigner = moodboard.userType === 'designer';
  const leadType = isDesigner ? 'Designer/Architect' : 'Homeowner';
  
  const subject = `🔔 New Lead: ${moodboard.userName} (${leadType}) - ${products.length} Products`;
  
  const htmlContent = generateInternalEmailHTML(moodboard, products, flipbookUrl);
  
  const emailOptions: any = {
    from: fromEmail,
    to: recipientEmails,
    subject,
    html: htmlContent,
  };
  
  // Attach PDF if available
  if (pdfBase64) {
    emailOptions.attachments = [
      {
        filename: `Moodboard-${moodboard.userName.replace(/\s+/g, '-')}-${Date.now()}.pdf`,
        content: pdfBase64,
        content_type: 'application/pdf',
      },
    ];
  }
  
  const result = await client.emails.send(emailOptions);
  
  if (!result.data?.id) {
    throw new Error(`Internal email delivery failed: ${JSON.stringify(result.error || 'Unknown error')}`);
  }
  
  console.log(`✅ Internal team notification sent to ${recipientEmails.join(', ')} (Resend ID: ${result.data.id})`);
}

function generateInternalEmailHTML(moodboard: Moodboard, products: MoodboardItem[], flipbookUrl?: string | null): string {
  const isDesigner = moodboard.userType === 'designer';
  const submittedAt = new Date().toLocaleString('en-IN', { 
    dateStyle: 'full', 
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata'
  });
  
  // Group products by category
  const productsByCategory = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push(product);
    return acc;
  }, {} as Record<string, MoodboardItem[]>);
  
  // Get unique brands
  const brands = Array.from(new Set(products.map(p => p.brand))).sort();
  
  // Build customer info section
  const customerInfo = isDesigner ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Type</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);"><strong style="color: #00C8FF;">Designer/Architect</strong></td>
    </tr>
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Name</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.userName}</td>
    </tr>
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Email</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);"><a href="mailto:${moodboard.userEmail}" style="color: #00C8FF;">${moodboard.userEmail}</a></td>
    </tr>
    ${moodboard.clientName ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Client Name</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.clientName}</td>
    </tr>` : ''}
    ${moodboard.projectName ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Project Name</td>
      <td style="padding: 8px 16px; color: #00C8FF; font-size: 13px; font-weight: 500; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.projectName}</td>
    </tr>` : ''}
    ${moodboard.projectLocation ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Location</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.projectLocation}</td>
    </tr>` : ''}
    ${moodboard.projectDetails ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; vertical-align: top;">Project Details</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px;">${moodboard.projectDetails}</td>
    </tr>` : ''}
    ${moodboard.clientEmail ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Client Email</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);"><a href="mailto:${moodboard.clientEmail}" style="color: #00C8FF;">${moodboard.clientEmail}</a></td>
    </tr>
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Client CC'd</td>
      <td style="padding: 8px 16px; color: ${moodboard.sendToClient ? '#10B981' : '#64748B'}; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.sendToClient ? 'Yes - Client received copy' : 'No - Not copied on email'}</td>
    </tr>` : ''}
  ` : `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Type</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);"><strong style="color: #10B981;">Homeowner</strong></td>
    </tr>
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Name</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.userName}</td>
    </tr>
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Email</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);"><a href="mailto:${moodboard.userEmail}" style="color: #00C8FF;">${moodboard.userEmail}</a></td>
    </tr>
    ${moodboard.propertyType ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Property Type</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.propertyType}</td>
    </tr>` : ''}
    ${moodboard.propertySize ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Property Size</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.propertySize}</td>
    </tr>` : ''}
    ${moodboard.budgetRange ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Budget Range</td>
      <td style="padding: 8px 16px; color: #10B981; font-size: 13px; font-weight: 500; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.budgetRange}</td>
    </tr>` : ''}
    ${moodboard.projectTimeline ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">Timeline</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px; border-bottom: 1px solid rgba(0, 200, 255, 0.1);">${moodboard.projectTimeline}</td>
    </tr>` : ''}
    ${moodboard.primaryInterests && moodboard.primaryInterests.length > 0 ? `
    <tr>
      <td style="padding: 8px 16px; color: #94A3B8; font-size: 13px; vertical-align: top;">Interests</td>
      <td style="padding: 8px 16px; color: #E2E8F0; font-size: 13px;">${moodboard.primaryInterests.join(', ')}</td>
    </tr>` : ''}
  `;
  
  // Build interior designer section if homeowner provided designer details
  const hasDesignerInfo = !isDesigner && (moodboard.designerName || moodboard.designerEmail);
  const designerReferral = hasDesignerInfo ? `
    <div style="margin-top: 24px; padding: 16px; background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px;">
      <h3 style="margin: 0 0 12px 0; font-size: 14px; color: #10B981; font-weight: 500;">🏠 Interior Designer${moodboard.sendToDesigner ? ' (Copy Sent)' : ''}</h3>
      <table width="100%" cellpadding="0" cellspacing="0">
        ${moodboard.designerName ? `
        <tr>
          <td style="padding: 4px 0; color: #94A3B8; font-size: 12px; width: 80px;">Name</td>
          <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${moodboard.designerName}</td>
        </tr>` : ''}
        ${moodboard.designerEmail ? `
        <tr>
          <td style="padding: 4px 0; color: #94A3B8; font-size: 12px; width: 80px;">Email</td>
          <td style="padding: 4px 0;"><a href="mailto:${moodboard.designerEmail}" style="color: #00C8FF; font-size: 13px;">${moodboard.designerEmail}</a></td>
        </tr>` : ''}
        <tr>
          <td style="padding: 4px 0; color: #94A3B8; font-size: 12px; width: 80px;">CC'd</td>
          <td style="padding: 4px 0; color: ${moodboard.sendToDesigner ? '#10B981' : '#64748B'}; font-size: 13px;">${moodboard.sendToDesigner ? 'Yes - Designer received copy' : 'No - Not copied on email'}</td>
        </tr>
      </table>
    </div>
  ` : '';
  
  // Build products by category section
  const productsSection = Object.entries(productsByCategory).map(([category, categoryProducts]) => `
    <div style="margin-bottom: 24px;">
      <h3 style="margin: 0 0 12px 0; font-size: 14px; color: #00C8FF; font-weight: 500; padding-bottom: 8px; border-bottom: 1px solid rgba(0, 200, 255, 0.2);">${category} (${categoryProducts.length})</h3>
      ${categoryProducts.map(product => `
        <div style="padding: 12px; margin-bottom: 8px; background: rgba(15, 23, 42, 0.6); border-radius: 6px; border-left: 3px solid #00C8FF;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div>
              <strong style="color: #E2E8F0; font-size: 14px;">${product.name}</strong>
              <span style="color: #64748B; font-size: 12px; margin-left: 8px;">${product.brand}</span>
            </div>
          </div>
          ${product.description ? `<p style="margin: 8px 0 0 0; font-size: 12px; color: #94A3B8; line-height: 1.5;">${product.description.substring(0, 150)}${product.description.length > 150 ? '...' : ''}</p>` : ''}
          <div style="margin-top: 8px;">
            ${product.specSheetUrl ? `<a href="${product.specSheetUrl}" style="font-size: 11px; color: #00C8FF; text-decoration: none; margin-right: 12px;">Spec Sheet →</a>` : ''}
            ${product.manufacturerUrl ? `<a href="${product.manufacturerUrl}" style="font-size: 11px; color: #00C8FF; text-decoration: none;">Manufacturer →</a>` : ''}
          </div>
        </div>
      `).join('')}
    </div>
  `).join('');
  
  // Build brands section
  const brandsSection = brands.map(brand => 
    `<span style="display: inline-block; background: rgba(0, 200, 255, 0.1); color: #00C8FF; padding: 4px 12px; border-radius: 4px; font-size: 12px; margin: 4px 4px 4px 0; border: 1px solid rgba(0, 200, 255, 0.2);">${brand}</span>`
  ).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #0A1120 0%, #0D1528 100%); color: #E2E8F0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 700px; margin: 40px auto; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 40px 24px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.3);">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: ${isDesigner ? 'rgba(0, 200, 255, 0.15)' : 'rgba(16, 185, 129, 0.15)'}; color: ${isDesigner ? '#00C8FF' : '#10B981'}; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 600; letter-spacing: 0.8px; border: 1px solid ${isDesigner ? 'rgba(0, 200, 255, 0.3)' : 'rgba(16, 185, 129, 0.3)'}; text-transform: uppercase;">🔔 New ${isDesigner ? 'Designer' : 'Homeowner'} Lead</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 28px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">AURA CRM</h1>
              <p style="margin: 0; font-size: 11px; color: #64748B; letter-spacing: 1px; text-transform: uppercase;">Lead Notification</p>
            </td>
          </tr>
          
          <!-- Submitted At -->
          <tr>
            <td style="padding: 16px 40px; background: rgba(0, 0, 0, 0.2); border-bottom: 1px solid rgba(0, 200, 255, 0.1);">
              <p style="margin: 0; font-size: 12px; color: #64748B; text-align: center;">
                Submitted: <strong style="color: #94A3B8;">${submittedAt}</strong>
              </p>
            </td>
          </tr>
          
          <!-- Customer Information -->
          <tr>
            <td style="padding: 32px 40px;">
              <h2 style="margin: 0 0 16px 0; font-size: 16px; color: #E2E8F0; font-weight: 500; padding-bottom: 8px; border-bottom: 2px solid rgba(0, 200, 255, 0.3);">👤 Lead Information</h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(15, 23, 42, 0.4); border-radius: 8px; overflow: hidden;">
                ${customerInfo}
              </table>
              ${designerReferral}
            </td>
          </tr>
          
          <!-- Brands -->
          <tr>
            <td style="padding: 0 40px 24px;">
              <h2 style="margin: 0 0 12px 0; font-size: 16px; color: #E2E8F0; font-weight: 500;">🏷️ Brands of Interest (${brands.length})</h2>
              <div style="padding: 16px; background: rgba(15, 23, 42, 0.4); border-radius: 8px;">
                ${brandsSection}
              </div>
            </td>
          </tr>
          
          <!-- Products by Category -->
          <tr>
            <td style="padding: 0 40px 32px;">
              <h2 style="margin: 0 0 16px 0; font-size: 16px; color: #E2E8F0; font-weight: 500;">📦 Products Selected (${products.length})</h2>
              ${productsSection}
            </td>
          </tr>
          
          <!-- Quick Stats -->
          <tr>
            <td style="padding: 24px 40px; background: rgba(0, 200, 255, 0.05); border-top: 1px solid rgba(0, 200, 255, 0.2);">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="text-align: center; padding: 8px;">
                    <div style="font-size: 24px; color: #00C8FF; font-weight: 300;">${products.length}</div>
                    <div style="font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Products</div>
                  </td>
                  <td style="text-align: center; padding: 8px;">
                    <div style="font-size: 24px; color: #00C8FF; font-weight: 300;">${Object.keys(productsByCategory).length}</div>
                    <div style="font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Categories</div>
                  </td>
                  <td style="text-align: center; padding: 8px;">
                    <div style="font-size: 24px; color: #00C8FF; font-weight: 300;">${brands.length}</div>
                    <div style="font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">Brands</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          ${flipbookUrl ? `
          <!-- Flipbook Link -->
          <tr>
            <td style="padding: 24px 40px; text-align: center; border-top: 1px solid rgba(0, 200, 255, 0.1);">
              <h2 style="margin: 0 0 16px 0; font-size: 16px; color: #E2E8F0; font-weight: 500;">📖 Interactive Flipbook</h2>
              <p style="margin: 0 0 16px 0; font-size: 13px; color: #94A3B8;">View the moodboard as an interactive magazine-style flipbook:</p>
              <a href="${flipbookUrl}" style="display: inline-block; background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); color: #0A1120; padding: 12px 32px; border-radius: 8px; font-size: 14px; font-weight: 600; text-decoration: none; letter-spacing: 0.5px;">View Flipbook</a>
              <p style="margin: 16px 0 0 0; font-size: 11px; color: #64748B; word-break: break-all;">${flipbookUrl}</p>
            </td>
          </tr>
          ` : ''}
          
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 40px; text-align: center; background: linear-gradient(135deg, rgba(0, 0, 0, 0.4) 0%, rgba(15, 23, 42, 0.6) 100%); border-top: 1px solid rgba(0, 200, 255, 0.2);">
              <p style="margin: 0; font-size: 11px; color: #64748B;">
                Powered by <strong style="color: #00C8FF;">AURA</strong> - Trescent Lifestyles CRM
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

function generateEmailHTML(moodboard: Moodboard, isDesigner: boolean, flipbookUrl: string | null, isHeyzineFlipbook: boolean): string {
  const greeting = `Hello ${moodboard.userName},`;
  
  const projectDetails = isDesigner && moodboard.projectName
    ? `<p style="color: #64748B; margin: 16px 0;">Project: <strong style="color: #E2E8F0;">${moodboard.projectName}</strong>${moodboard.projectLocation ? ` | ${moodboard.projectLocation}` : ''}</p>`
    : '';
  
  const flipbookButtonText = isHeyzineFlipbook 
    ? 'View Interactive Magazine'
    : 'View Interactive Flipbook';
  
  const flipbookButton = flipbookUrl ? `
    <div style="text-align: center; margin: 24px 0;">
      <a href="${flipbookUrl}" style="display: inline-block; background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); border-radius: 8px; padding: 14px 32px; box-shadow: 0 4px 16px rgba(0, 200, 255, 0.3); color: #0A1120; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
        ${flipbookButtonText}
      </a>
      <p style="margin: 16px 0 0; font-size: 13px; color: #64748B;">
        Or download the PDF attached to this email
      </p>
    </div>
  ` : '';
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #0A1120 0%, #0D1528 100%); color: #E2E8F0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 40px auto; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 32px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.3); position: relative;">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: rgba(0, 200, 255, 0.15); color: #00C8FF; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(0, 200, 255, 0.3); text-transform: uppercase;">Moodboard</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">TRESCENT</h1>
              <p style="margin: 0; font-size: 11px; color: #00C8FF; letter-spacing: 1px; text-transform: uppercase; font-weight: 400;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 24px; font-size: 16px; color: #E2E8F0; line-height: 1.6;">${greeting}</p>
              
              ${projectDetails}
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                I'm <strong style="color: #00C8FF;">AURA</strong>, your AI design intelligence assistant. I've created a personalized moodboard based on your selections, beautifully organized by category with detailed product information and manufacturer links.
              </p>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                I'll be analyzing your preferences and coordinating with our design team to provide tailored recommendations.
              </p>
              
              ${flipbookButton}
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="mailto:sales-team@trescent.in?subject=Re: My Trescent Moodboard" style="display: inline-block; background: rgba(0, 200, 255, 0.1); border: 1px solid rgba(0, 200, 255, 0.3); border-radius: 8px; padding: 14px 32px; color: #00C8FF; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                  Questions? Reply to this email
                </a>
              </div>
              
              <p style="margin: 32px 0 0; font-size: 14px; color: #64748B; line-height: 1.6;">
                Best regards,<br>
                <strong style="color: #00C8FF;">AURA</strong><br>
                <span style="font-size: 12px; color: #64748B;">Your AI Design Intelligence Assistant</span>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 28px 40px; text-align: center; background: linear-gradient(135deg, rgba(0, 0, 0, 0.4) 0%, rgba(15, 23, 42, 0.6) 100%); border-top: 1px solid rgba(0, 200, 255, 0.2);">
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #E2E8F0; font-weight: 300; line-height: 1.5;">
                <strong style="color: #00C8FF;">Trescent Lifestyles</strong> | Architectural Intelligence
              </p>
              <p style="margin: 0 0 12px 0; font-size: 11px; color: #64748B; line-height: 1.5;">
                Celebrating 20 Years of Innovation in Smart Home Design
              </p>
              <p style="margin: 0; font-size: 10px; color: #475569; line-height: 1.4;">
                Powered by <strong style="color: #00C8FF;">AURA</strong> - AI-Driven Design Intelligence
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}
