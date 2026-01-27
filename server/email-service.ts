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
    firmName: moodboard.firmName || undefined,
    clientName: moodboard.clientName || undefined,
    projectName: moodboard.projectName || undefined,
    projectLocation: moodboard.projectLocation || undefined,
    layoutStyle: 'magazine',
    shareToken: moodboard.shareToken || undefined,
    primaryInterests: moodboard.primaryInterests || [],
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
      // Use APP_URL for production, fallback to Replit URLs for dev, or localhost
      const baseUrl = process.env.APP_URL 
        || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null)
        || (process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` : null)
        || 'http://localhost:5000';
      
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
  
  // Use APP_URL for production, fallback to Replit URLs for dev, or default to production domain
  const baseUrl = process.env.APP_URL 
    || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null)
    || 'https://trescent.com';
  
  const flipbookUrl = heyzineFlipbookUrl || (moodboard.shareToken 
    ? `${baseUrl}/view/${moodboard.shareToken}`
    : null);
  
  const htmlContent = generateEmailHTML(moodboard, isDesigner, flipbookUrl, !!heyzineFlipbookUrl);
  
  const pdfFilename = `Trescent-Moodboard-${Date.now()}.pdf`;
  const attachments = [
    {
      filename: pdfFilename,
      content: pdfBase64,
      content_type: 'application/pdf',
    },
  ];
  
  // Send primary email to the submitter
  const primaryResult = await client.emails.send({
    from: fromEmail,
    to: moodboard.userEmail,
    subject,
    html: htmlContent,
    replyTo: replyToEmail,
    attachments,
  });
  
  if (!primaryResult.data?.id) {
    throw new Error(`Email delivery failed: ${JSON.stringify(primaryResult.error || 'Unknown error')}`);
  }
  
  console.log(`✅ Email sent successfully to ${moodboard.userEmail} (Resend ID: ${primaryResult.data.id})`);
  
  // Send separate personalized email to designer if homeowner chose to share
  if (moodboard.sendToDesigner && moodboard.designerEmail) {
    try {
      const designerSubject = `${moodboard.userName} shared their Smart Home Moodboard with you`;
      const designerHtml = generateDesignerNotificationHTML(moodboard, flipbookUrl, !!heyzineFlipbookUrl);
      
      const designerResult = await client.emails.send({
        from: fromEmail,
        to: moodboard.designerEmail,
        subject: designerSubject,
        html: designerHtml,
        replyTo: replyToEmail,
        attachments,
      });
      
      if (designerResult.data?.id) {
        console.log(`✅ Designer notification sent to ${moodboard.designerEmail} (Resend ID: ${designerResult.data.id})`);
      }
    } catch (designerError) {
      console.error(`⚠️ Failed to send designer notification:`, designerError);
    }
  }
  
  // Send separate personalized email to client if designer chose to share
  if (moodboard.sendToClient && moodboard.clientEmail) {
    try {
      const clientSubject = `${moodboard.userName} shared a Moodboard for ${moodboard.projectName || 'Your Project'}`;
      const clientHtml = generateClientNotificationHTML(moodboard, flipbookUrl, !!heyzineFlipbookUrl);
      
      const clientResult = await client.emails.send({
        from: fromEmail,
        to: moodboard.clientEmail,
        subject: clientSubject,
        html: clientHtml,
        replyTo: replyToEmail,
        attachments,
      });
      
      if (clientResult.data?.id) {
        console.log(`✅ Client notification sent to ${moodboard.clientEmail} (Resend ID: ${clientResult.data.id})`);
      }
    } catch (clientError) {
      console.error(`⚠️ Failed to send client notification:`, clientError);
    }
  }
  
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
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1E293B 0%, #334155 100%); color: #E2E8F0;">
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
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 600; letter-spacing: 0.5px; margin-left: 4px; vertical-align: middle;">BETA</span> - Trescent Lifestyles CRM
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
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1E293B 0%, #334155 100%); color: #E2E8F0;">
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
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 2px 5px; border-radius: 3px; font-size: 8px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - AI-Driven Design Intelligence
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

// Email template for designers when a homeowner shares their moodboard with them
function generateDesignerNotificationHTML(moodboard: Moodboard, flipbookUrl: string | null, isHeyzineFlipbook: boolean): string {
  const designerName = moodboard.designerName || 'Designer';
  const homeownerName = moodboard.userName;
  
  const flipbookButtonText = isHeyzineFlipbook 
    ? 'View Interactive Magazine'
    : 'View Interactive Flipbook';
  
  const flipbookButton = flipbookUrl ? `
    <div style="text-align: center; margin: 32px 0;">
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
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1E293B 0%, #334155 100%); color: #E2E8F0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 40px auto; background: rgba(15, 23, 42, 0.98); border: 1px solid rgba(0, 200, 255, 0.25); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 32px; text-align: center; background: linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(16, 185, 129, 0.3); position: relative;">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: rgba(16, 185, 129, 0.15); color: #10B981; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(16, 185, 129, 0.3); text-transform: uppercase;">Client Moodboard</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">TRESCENT</h1>
              <p style="margin: 0; font-size: 11px; color: #10B981; letter-spacing: 1px; text-transform: uppercase; font-weight: 400;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 24px; font-size: 16px; color: #E2E8F0; line-height: 1.6;">Hello ${designerName},</p>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                Your client <strong style="color: #10B981;">${homeownerName}</strong> has created a smart home moodboard using Trescent's AI-powered design platform and has chosen to share it with you.
              </p>
              
              <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.2); border-radius: 12px; padding: 20px; margin: 24px 0;">
                <h3 style="margin: 0 0 12px 0; font-size: 14px; color: #10B981; font-weight: 500;">Client Details</h3>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px; width: 100px;">Name</td>
                    <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${homeownerName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Email</td>
                    <td style="padding: 4px 0;"><a href="mailto:${moodboard.userEmail}" style="color: #00C8FF; font-size: 13px;">${moodboard.userEmail}</a></td>
                  </tr>
                  ${moodboard.propertyType ? `
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Property</td>
                    <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${moodboard.propertyType}</td>
                  </tr>` : ''}
                  ${moodboard.budgetRange ? `
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Budget</td>
                    <td style="padding: 4px 0; color: #10B981; font-size: 13px; font-weight: 500;">${moodboard.budgetRange}</td>
                  </tr>` : ''}
                  ${moodboard.projectTimeline ? `
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Timeline</td>
                    <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${moodboard.projectTimeline}</td>
                  </tr>` : ''}
                </table>
              </div>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                The moodboard showcases their smart home product preferences, including lighting control, audio systems, and automation solutions. This is an excellent opportunity to discuss how these technologies can be integrated into your design.
              </p>
              
              ${flipbookButton}
              
              <p style="margin: 24px 0; font-size: 14px; color: #64748B; line-height: 1.7; background: rgba(0, 200, 255, 0.05); border-radius: 8px; padding: 16px; border-left: 3px solid #00C8FF;">
                <strong style="color: #00C8FF;">Partnership Note:</strong> As a design professional, you may be interested in Trescent's trade program. Reply to this email for exclusive pricing and specification support.
              </p>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="mailto:${moodboard.userEmail}?subject=Re: Your Trescent Smart Home Moodboard" style="display: inline-block; background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 14px 32px; color: #10B981; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                  Contact Your Client
                </a>
              </div>
              
              <p style="margin: 32px 0 0; font-size: 14px; color: #64748B; line-height: 1.6;">
                Best regards,<br>
                <strong style="color: #00C8FF;">AURA</strong><br>
                <span style="font-size: 12px; color: #64748B;">AI Design Intelligence by Trescent Lifestyles</span>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 28px 40px; text-align: center; background: linear-gradient(135deg, rgba(0, 0, 0, 0.4) 0%, rgba(15, 23, 42, 0.6) 100%); border-top: 1px solid rgba(16, 185, 129, 0.2);">
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #E2E8F0; font-weight: 300; line-height: 1.5;">
                <strong style="color: #00C8FF;">Trescent Lifestyles</strong> | Architectural Intelligence
              </p>
              <p style="margin: 0 0 12px 0; font-size: 11px; color: #64748B; line-height: 1.5;">
                Celebrating 20 Years of Innovation in Smart Home Design
              </p>
              <p style="margin: 0; font-size: 10px; color: #475569; line-height: 1.4;">
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 2px 5px; border-radius: 3px; font-size: 8px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - AI-Driven Design Intelligence
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

// Email template for clients (homeowners) when a designer shares a moodboard with them
function generateClientNotificationHTML(moodboard: Moodboard, flipbookUrl: string | null, isHeyzineFlipbook: boolean): string {
  const designerName = moodboard.userName;
  const clientName = moodboard.clientName || 'there';
  const projectName = moodboard.projectName || 'your project';
  
  const flipbookButtonText = isHeyzineFlipbook 
    ? 'View Interactive Magazine'
    : 'View Interactive Flipbook';
  
  const flipbookButton = flipbookUrl ? `
    <div style="text-align: center; margin: 32px 0;">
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
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1E293B 0%, #334155 100%); color: #E2E8F0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 40px auto; background: rgba(15, 23, 42, 0.98); border: 1px solid rgba(0, 200, 255, 0.25); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 32px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.3); position: relative;">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: rgba(0, 200, 255, 0.15); color: #00C8FF; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(0, 200, 255, 0.3); text-transform: uppercase;">Design Proposal</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">TRESCENT</h1>
              <p style="margin: 0; font-size: 11px; color: #00C8FF; letter-spacing: 1px; text-transform: uppercase; font-weight: 400;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 24px; font-size: 16px; color: #E2E8F0; line-height: 1.6;">Hello ${clientName},</p>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                Your designer <strong style="color: #00C8FF;">${designerName}</strong> has curated a personalized smart home moodboard for <strong style="color: #E2E8F0;">${projectName}</strong> and would like to share it with you.
              </p>
              
              <div style="background: rgba(0, 200, 255, 0.05); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 12px; padding: 20px; margin: 24px 0;">
                <h3 style="margin: 0 0 12px 0; font-size: 14px; color: #00C8FF; font-weight: 500;">Project Details</h3>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px; width: 100px;">Project</td>
                    <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${projectName}</td>
                  </tr>
                  ${moodboard.projectLocation ? `
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Location</td>
                    <td style="padding: 4px 0; color: #E2E8F0; font-size: 13px;">${moodboard.projectLocation}</td>
                  </tr>` : ''}
                  <tr>
                    <td style="padding: 4px 0; color: #64748B; font-size: 13px;">Designer</td>
                    <td style="padding: 4px 0;"><a href="mailto:${moodboard.userEmail}" style="color: #00C8FF; font-size: 13px;">${designerName}</a></td>
                  </tr>
                </table>
              </div>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                This moodboard showcases premium smart home products carefully selected for your space, including intelligent lighting, immersive audio, and seamless home automation solutions from world-renowned brands.
              </p>
              
              ${flipbookButton}
              
              <p style="margin: 24px 0; font-size: 14px; color: #64748B; line-height: 1.7; background: rgba(0, 200, 255, 0.05); border-radius: 8px; padding: 16px; border-left: 3px solid #00C8FF;">
                <strong style="color: #00C8FF;">What's Next?</strong> Review the moodboard and discuss your favorites with ${designerName}. Our team is available to provide detailed specifications and arrange demonstrations.
              </p>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="mailto:${moodboard.userEmail}?subject=Re: ${projectName} - Smart Home Moodboard" style="display: inline-block; background: rgba(0, 200, 255, 0.1); border: 1px solid rgba(0, 200, 255, 0.3); border-radius: 8px; padding: 14px 32px; color: #00C8FF; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                  Discuss with ${designerName}
                </a>
              </div>
              
              <p style="margin: 32px 0 0; font-size: 14px; color: #64748B; line-height: 1.6;">
                Best regards,<br>
                <strong style="color: #00C8FF;">AURA</strong><br>
                <span style="font-size: 12px; color: #64748B;">AI Design Intelligence by Trescent Lifestyles</span>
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
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 2px 5px; border-radius: 3px; font-size: 8px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - AI-Driven Design Intelligence
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

// Test function to send sample emails for both share scenarios
export async function sendTestShareEmails(recipientEmail: string): Promise<{ designerEmailSent: boolean; clientEmailSent: boolean }> {
  const { client, fromEmail } = await getUncachableResendClient();
  
  // Sample moodboard data for testing - homeowner scenario
  const homeownerMoodboard = {
    id: 'test-homeowner-001',
    userName: 'Priya Sharma',
    userEmail: 'priya.sharma@example.com',
    userType: 'homeowner',
    propertyType: 'Luxury Penthouse',
    propertySize: '5000+ sq ft',
    budgetRange: '₹1 Crore+',
    projectTimeline: 'Within 6 months',
    primaryInterests: ['Lighting Control', 'Home Theater', 'Audio Systems'],
    designerName: 'Rahul Kapoor',
    designerEmail: recipientEmail,
    sendToDesigner: true,
    clientName: null,
    projectName: null,
    projectLocation: null,
    projectDetails: null,
    productData: null,
    productIds: [],
    layoutStyle: 'magazine',
    shareToken: 'test-token-123',
    flipbookUrl: null,
    pdfUrl: null,
    auraProcessed: false,
    auraProcessedAt: null,
    crmStatus: null,
    crmNotes: null,
    clientEmail: null,
    sendToClient: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Moodboard;
  
  const sampleFlipbookUrl = 'https://heyzine.com/flip-book/example-flipbook';
  
  let designerEmailSent = false;
  let clientEmailSent = false;
  
  // Test 1: Designer notification (homeowner shares with designer)
  try {
    const designerSubject = `[TEST] ${homeownerMoodboard.userName} shared their Smart Home Moodboard with you`;
    const designerHtml = generateDesignerNotificationHTML(homeownerMoodboard, sampleFlipbookUrl, true);
    
    const designerResult = await client.emails.send({
      from: fromEmail,
      to: recipientEmail,
      subject: designerSubject,
      html: designerHtml,
    });
    
    if (designerResult.data?.id) {
      console.log(`✅ Test designer email sent to ${recipientEmail} (Resend ID: ${designerResult.data.id})`);
      designerEmailSent = true;
    }
  } catch (error) {
    console.error('Failed to send test designer email:', error);
  }
  
  // Test 2: Client notification (designer shares with client)
  const designerMoodboard = {
    id: 'test-designer-001',
    userName: 'Rahul Kapoor',
    userEmail: 'rahul@designstudio.com',
    userType: 'designer',
    clientName: 'Priya Sharma',
    clientEmail: recipientEmail,
    projectName: 'Sharma Residence - Smart Living',
    projectLocation: 'Bandra West, Mumbai',
    sendToClient: true,
    sendToDesigner: false,
    designerName: null,
    designerEmail: null,
    propertyType: null,
    propertySize: null,
    budgetRange: null,
    projectTimeline: null,
    primaryInterests: null,
    projectDetails: null,
    productData: null,
    productIds: [],
    layoutStyle: 'magazine',
    shareToken: 'test-token-456',
    flipbookUrl: null,
    pdfUrl: null,
    auraProcessed: false,
    auraProcessedAt: null,
    crmStatus: null,
    crmNotes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Moodboard;
  
  try {
    const clientSubject = `[TEST] ${designerMoodboard.userName} shared a Moodboard for ${designerMoodboard.projectName}`;
    const clientHtml = generateClientNotificationHTML(designerMoodboard, sampleFlipbookUrl, true);
    
    const clientResult = await client.emails.send({
      from: fromEmail,
      to: recipientEmail,
      subject: clientSubject,
      html: clientHtml,
    });
    
    if (clientResult.data?.id) {
      console.log(`✅ Test client email sent to ${recipientEmail} (Resend ID: ${clientResult.data.id})`);
      clientEmailSent = true;
    }
  } catch (error) {
    console.error('Failed to send test client email:', error);
  }
  
  return { designerEmailSent, clientEmailSent };
}

// ============================================
// Consultation Request Notifications
// ============================================

interface ConsultationNotificationOptions {
  consultation: {
    id: string;
    userType: string;
    userName: string;
    userEmail: string;
    userPhone: string | null;
    firmName: string | null;
    clientName: string | null;
    projectName: string;
    projectLocation: string | null;
    projectDetails: string | null;
    propertyType: string | null;
    propertySize: string | null;
    budgetRange: string | null;
    projectTimeline: string | null;
    primaryInterests: string[] | null;
    createdAt: Date;
  };
  teamEmails: string[];
}

export async function sendConsultationNotification(options: ConsultationNotificationOptions): Promise<void> {
  const { consultation, teamEmails } = options;
  
  if (teamEmails.length === 0) {
    console.log('[Email] No team emails configured for consultation notifications');
    return;
  }
  
  const { client, fromEmail } = await getUncachableResendClient();
  
  const isDesigner = consultation.userType === 'designer';
  const userTypeLabel = isDesigner ? 'Designer/Architect' : 'Homeowner';
  const userTypeColor = isDesigner ? '#10b981' : '#00C8FF';
  
  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #0a0f1a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0a0f1a; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(10, 15, 26, 0.98) 100%); border-radius: 16px; border: 1px solid rgba(0, 200, 255, 0.2); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(139, 92, 246, 0.1) 100%); padding: 30px 40px; border-bottom: 1px solid rgba(0, 200, 255, 0.2);">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 300; letter-spacing: 0.05em;">
                      New Consultation Request
                    </h1>
                    <p style="margin: 8px 0 0 0; color: rgba(255, 255, 255, 0.6); font-size: 14px;">
                      ${new Date(consultation.createdAt).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; background: ${userTypeColor}20; color: ${userTypeColor}; padding: 6px 16px; border-radius: 20px; font-size: 12px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase;">
                      ${userTypeLabel}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Contact Details -->
          <tr>
            <td style="padding: 30px 40px;">
              <h2 style="margin: 0 0 20px 0; color: #ffffff; font-size: 16px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase;">
                Contact Information
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(0, 200, 255, 0.05); border-radius: 12px; border: 1px solid rgba(0, 200, 255, 0.1);">
                <tr>
                  <td style="padding: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Name</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.userName}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Email</span>
                          <p style="margin: 4px 0 0 0;"><a href="mailto:${consultation.userEmail}" style="color: #00C8FF; text-decoration: none; font-size: 16px;">${consultation.userEmail}</a></p>
                        </td>
                      </tr>
                      ${consultation.userPhone ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Phone</span>
                          <p style="margin: 4px 0 0 0;"><a href="tel:${consultation.userPhone}" style="color: #00C8FF; text-decoration: none; font-size: 16px;">${consultation.userPhone}</a></p>
                        </td>
                      </tr>
                      ` : ''}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Project Details -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <h2 style="margin: 0 0 20px 0; color: #ffffff; font-size: 16px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase;">
                Project Details
              </h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(139, 92, 246, 0.05); border-radius: 12px; border: 1px solid rgba(139, 92, 246, 0.1);">
                <tr>
                  <td style="padding: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Project Name</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.projectName}</p>
                        </td>
                      </tr>
                      ${consultation.projectLocation ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Location</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.projectLocation}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${isDesigner && consultation.firmName ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Firm / Studio</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.firmName}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${isDesigner && consultation.clientName ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Client Name</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.clientName}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${!isDesigner && consultation.propertyType ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Property Type</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.propertyType}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${!isDesigner && consultation.propertySize ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Property Size</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.propertySize}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${!isDesigner && consultation.budgetRange ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Budget Range</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.budgetRange}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${!isDesigner && consultation.projectTimeline ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Timeline</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 16px;">${consultation.projectTimeline}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${consultation.primaryInterests && consultation.primaryInterests.length > 0 ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Systems of Interest</span>
                          <p style="margin: 4px 0 0 0; color: #00C8FF; font-size: 14px;">${consultation.primaryInterests.join(' • ')}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${consultation.projectDetails ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Additional Details</span>
                          <p style="margin: 4px 0 0 0; color: rgba(255, 255, 255, 0.8); font-size: 14px; line-height: 1.6;">${consultation.projectDetails}</p>
                        </td>
                      </tr>
                      ` : ''}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Action Button -->
          <tr>
            <td style="padding: 0 40px 40px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="mailto:${consultation.userEmail}?subject=Re: Consultation Request - ${encodeURIComponent(consultation.projectName)}" style="display: inline-block; background: linear-gradient(135deg, #00C8FF 0%, #0ea5e9 100%); color: #0a0f1a; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; letter-spacing: 0.05em;">
                      Reply to ${consultation.userName.split(' ')[0]}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background: rgba(0, 0, 0, 0.3); padding: 20px 40px; border-top: 1px solid rgba(255, 255, 255, 0.05);">
              <p style="margin: 0; color: rgba(255, 255, 255, 0.4); font-size: 12px; text-align: center;">
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 1px 5px; border-radius: 3px; font-size: 9px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - Trescent Lifestyles CRM
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
  
  // Send to all team members
  for (const email of teamEmails) {
    try {
      const result = await client.emails.send({
        from: fromEmail,
        to: email,
        subject: `New Consultation Request: ${consultation.projectName}`,
        html: htmlContent,
      });
      
      if (result.data?.id) {
        console.log(`✅ Consultation notification sent to ${email} (Resend ID: ${result.data.id})`);
      }
    } catch (error) {
      console.error(`Failed to send consultation notification to ${email}:`, error);
    }
  }
}

// ============================================
// Consultation Acknowledgement Email
// ============================================

interface ConsultationAcknowledgementOptions {
  consultation: {
    userType: string;
    userName: string;
    userEmail: string;
    firmName: string | null;
    projectName: string;
    projectLocation: string | null;
    primaryInterests: string[] | null;
  };
  replyToEmail?: string;
}

export async function sendConsultationAcknowledgement(options: ConsultationAcknowledgementOptions): Promise<void> {
  const { consultation, replyToEmail } = options;
  
  const { client, fromEmail } = await getUncachableResendClient();
  
  const isDesigner = consultation.userType === 'designer';
  const firstName = consultation.userName.split(' ')[0];
  
  const interestsSection = consultation.primaryInterests && consultation.primaryInterests.length > 0 
    ? `
      <tr>
        <td style="padding: 16px 0 0 0;">
          <p style="margin: 0 0 8px 0; color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Systems of Interest</p>
          <p style="margin: 0; color: #00C8FF; font-size: 14px;">${consultation.primaryInterests.join(' • ')}</p>
        </td>
      </tr>
    ` : '';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1E293B 0%, #334155 100%); color: #E2E8F0;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #1E293B 0%, #334155 100%);">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 16px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 32px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.3);">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: rgba(16, 185, 129, 0.15); color: #10B981; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(16, 185, 129, 0.3); text-transform: uppercase;">Consultation Confirmed</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">TRESCENT</h1>
              <p style="margin: 0; font-size: 11px; color: #00C8FF; letter-spacing: 1px; text-transform: uppercase; font-weight: 400;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Greeting -->
          <tr>
            <td style="padding: 40px 40px 24px 40px;">
              <h2 style="margin: 0 0 16px 0; color: #ffffff; font-size: 24px; font-weight: 300;">
                Thank you, ${firstName}!
              </h2>
              <p style="margin: 0; color: rgba(255, 255, 255, 0.7); font-size: 15px; line-height: 1.7;">
                ${isDesigner 
                  ? `We've received your consultation request for <strong style="color: #00C8FF;">${consultation.projectName}</strong>. Our team is excited to learn more about your client's vision and explore how we can bring it to life with our smart home solutions.`
                  : `We've received your consultation request for <strong style="color: #00C8FF;">${consultation.projectName}</strong>. Our team is excited to learn more about your vision and help you create the intelligent home of your dreams.`
                }
              </p>
            </td>
          </tr>
          
          <!-- What's Next -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(0, 200, 255, 0.05); border-radius: 12px; border: 1px solid rgba(0, 200, 255, 0.1);">
                <tr>
                  <td style="padding: 24px;">
                    <h3 style="margin: 0 0 16px 0; color: #00C8FF; font-size: 14px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase;">What Happens Next</h3>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;">
                          <table cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="width: 28px; vertical-align: top;">
                                <div style="width: 20px; height: 20px; background: rgba(0, 200, 255, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #00C8FF; font-size: 11px; font-weight: 600; text-align: center; line-height: 20px;">1</div>
                              </td>
                              <td style="color: rgba(255, 255, 255, 0.8); font-size: 14px; line-height: 1.5;">
                                Our team will review your request within 24 hours
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <table cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="width: 28px; vertical-align: top;">
                                <div style="width: 20px; height: 20px; background: rgba(0, 200, 255, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #00C8FF; font-size: 11px; font-weight: 600; text-align: center; line-height: 20px;">2</div>
                              </td>
                              <td style="color: rgba(255, 255, 255, 0.8); font-size: 14px; line-height: 1.5;">
                                We'll reach out to schedule your 30-minute discovery call
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <table cellpadding="0" cellspacing="0">
                            <tr>
                              <td style="width: 28px; vertical-align: top;">
                                <div style="width: 20px; height: 20px; background: rgba(0, 200, 255, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #00C8FF; font-size: 11px; font-weight: 600; text-align: center; line-height: 20px;">3</div>
                              </td>
                              <td style="color: rgba(255, 255, 255, 0.8); font-size: 14px; line-height: 1.5;">
                                Receive personalized recommendations tailored to your project
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Request Summary -->
          <tr>
            <td style="padding: 0 40px 30px 40px;">
              <h3 style="margin: 0 0 16px 0; color: rgba(255, 255, 255, 0.5); font-size: 12px; font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase;">Your Request Summary</h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="background: rgba(139, 92, 246, 0.05); border-radius: 12px; border: 1px solid rgba(139, 92, 246, 0.1);">
                <tr>
                  <td style="padding: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Project</span>
                          <p style="margin: 4px 0 0 0; color: #00C8FF; font-size: 16px; font-weight: 500;">${consultation.projectName}</p>
                        </td>
                      </tr>
                      ${consultation.projectLocation ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Location</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 14px;">${consultation.projectLocation}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${isDesigner && consultation.firmName ? `
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: rgba(255, 255, 255, 0.5); font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Firm</span>
                          <p style="margin: 4px 0 0 0; color: #ffffff; font-size: 14px;">${consultation.firmName}</p>
                        </td>
                      </tr>
                      ` : ''}
                      ${interestsSection}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Explore CTA -->
          <tr>
            <td style="padding: 0 40px 40px 40px; text-align: center;">
              <p style="margin: 0 0 20px 0; color: rgba(255, 255, 255, 0.6); font-size: 14px;">
                While you wait, explore our curated smart home solutions
              </p>
              <a href="https://trescent.com/moodboard" style="display: inline-block; background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); border-radius: 8px; padding: 14px 32px; box-shadow: 0 4px 16px rgba(0, 200, 255, 0.3); color: #0A1120; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                Browse Our Product Gallery
              </a>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background: rgba(0, 0, 0, 0.3); padding: 30px 40px; border-top: 1px solid rgba(255, 255, 255, 0.05);">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="text-align: center;">
                    <p style="margin: 0 0 8px 0; color: rgba(255, 255, 255, 0.6); font-size: 13px;">Questions? We're here to help</p>
                    <p style="margin: 0; color: #00C8FF; font-size: 14px;">
                      <a href="mailto:info@trescent.com" style="color: #00C8FF; text-decoration: none;">info@trescent.com</a>
                      &nbsp;•&nbsp;
                      <a href="tel:+912248888800" style="color: #00C8FF; text-decoration: none;">+91 22 4888 8800</a>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="text-align: center; padding-top: 16px;">
                    <p style="margin: 0; color: rgba(255, 255, 255, 0.4); font-size: 10px;">
                      Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 1px 5px; border-radius: 3px; font-size: 8px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - AI-Driven Design Intelligence
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="text-align: center; padding-top: 12px;">
                    <p style="margin: 0; color: rgba(255, 255, 255, 0.3); font-size: 11px;">
                      Trescent Lifestyles Pvt. Ltd. • Mumbai, India
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
  
  try {
    const emailOptions: any = {
      from: fromEmail,
      to: consultation.userEmail,
      subject: `Your Consultation Request - ${consultation.projectName}`,
      html: htmlContent,
    };
    
    if (replyToEmail) {
      emailOptions.reply_to = replyToEmail;
    }
    
    const result = await client.emails.send(emailOptions);
    
    if (result.data?.id) {
      console.log(`✅ Consultation acknowledgement sent to ${consultation.userEmail} (Resend ID: ${result.data.id})`);
    }
  } catch (error) {
    console.error(`Failed to send consultation acknowledgement to ${consultation.userEmail}:`, error);
  }
}

// Company Profile Email Service
interface CompanyProfileEmailOptions {
  name: string;
  email: string;
  company?: string;
  flipbookUrl: string;
  pdfBase64: string;
  replyToEmail?: string;
}

export async function sendCompanyProfileEmail(options: CompanyProfileEmailOptions): Promise<boolean> {
  const { name, email, company, flipbookUrl, pdfBase64, replyToEmail } = options;
  
  const { client, fromEmail } = await getUncachableResendClient();
  
  const subject = `Your Trescent Company Profile - 20 Years of Architectural Intelligence`;
  const htmlContent = generateCompanyProfileEmailHTML(name, company, flipbookUrl);
  
  // Log PDF attachment details for debugging
  const pdfSizeBytes = Buffer.from(pdfBase64, 'base64').length;
  console.log(`[Company Profile Email] PDF size: ${(pdfSizeBytes / 1024).toFixed(1)}KB, base64 length: ${pdfBase64.length}`);
  
  const pdfFilename = `Trescent-Company-Profile.pdf`;
  const attachments = [
    {
      filename: pdfFilename,
      content: pdfBase64,
    },
  ];
  
  try {
    const emailOptions: any = {
      from: fromEmail,
      to: email,
      subject,
      html: htmlContent,
      attachments,
    };
    
    if (replyToEmail) {
      emailOptions.replyTo = replyToEmail;
    }
    
    const result = await client.emails.send(emailOptions);
    
    if (result.data?.id) {
      console.log(`✅ Company profile sent to ${email} (Resend ID: ${result.data.id})`);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error(`Failed to send company profile to ${email}:`, error);
    throw error;
  }
}

function generateCompanyProfileEmailHTML(name: string, company: string | undefined, flipbookUrl: string): string {
  const greeting = `Hello ${name},`;
  const companyLine = company ? `<p style="color: #64748B; margin: 8px 0 0 0; font-size: 14px;">${company}</p>` : '';
  
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trescent Company Profile</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Poppins:wght@300;400;500;600&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0A1120;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #0A1120; min-height: 100vh;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table width="600" cellpadding="0" cellspacing="0" style="background: linear-gradient(180deg, #0F172A 0%, #0A1120 100%); border-radius: 16px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6); border: 1px solid rgba(0, 200, 255, 0.15);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 32px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.3); position: relative;">
              <div style="margin-bottom: 12px;">
                <span style="display: inline-block; background: rgba(0, 200, 255, 0.15); color: #00C8FF; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(0, 200, 255, 0.3); text-transform: uppercase;">Company Profile</span>
              </div>
              <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0; font-family: 'Poppins', sans-serif;">TRESCENT</h1>
              <p style="margin: 0; font-size: 11px; color: #00C8FF; letter-spacing: 1px; text-transform: uppercase; font-weight: 400;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 8px; font-size: 16px; color: #E2E8F0; line-height: 1.6;">${greeting}</p>
              ${companyLine}
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                Thank you for your interest in <strong style="color: #00C8FF;">Trescent Lifestyles</strong>. We're delighted to share our company profile celebrating <strong style="color: #E2E8F0;">20 years of Architectural Intelligence</strong>.
              </p>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                From pioneering smart home integration in India to partnering with the world's most prestigious brands, our journey represents a commitment to creating living spaces where technology becomes invisible and experiences become extraordinary.
              </p>
              
              <!-- PDF Attachment Notice - Prominent -->
              <div style="margin: 24px 0; padding: 20px; background: linear-gradient(135deg, #1a2744 0%, #0f172a 100%); border: 2px solid #00C8FF; border-radius: 12px; text-align: center;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="text-align: center;">
                      <div style="display: inline-block; width: 48px; height: 48px; background: rgba(0, 200, 255, 0.15); border-radius: 12px; line-height: 48px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">📎</span>
                      </div>
                      <p style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600; color: #E2E8F0;">PDF Attached Below</p>
                      <p style="margin: 0; font-size: 13px; color: #94A3B8;">Trescent-Company-Profile.pdf • Scroll down to view attachment</p>
                    </td>
                  </tr>
                </table>
              </div>
              
              <!-- Flipbook Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="${flipbookUrl}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); border-radius: 8px; padding: 16px 40px; box-shadow: 0 8px 25px rgba(0, 200, 255, 0.35); color: #0A1120; text-decoration: none; font-weight: 600; font-size: 15px; letter-spacing: 0.5px;">
                  View Interactive Magazine
                </a>
                <p style="margin: 12px 0 0 0; font-size: 12px; color: #64748B;">Best viewing experience with page-turning animation</p>
              </div>
              
              <!-- Highlights -->
              <div style="margin: 32px 0; padding: 24px; background: rgba(0, 200, 255, 0.05); border: 1px solid rgba(0, 200, 255, 0.15); border-radius: 12px;">
                <h3 style="margin: 0 0 16px 0; font-size: 14px; color: #00C8FF; font-weight: 500; text-transform: uppercase; letter-spacing: 1px;">Inside This Profile</h3>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding: 8px 0; color: #94A3B8; font-size: 14px;">
                      <span style="color: #00C8FF; margin-right: 8px;">•</span>Our 20-year journey of innovation
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94A3B8; font-size: 14px;">
                      <span style="color: #00C8FF; margin-right: 8px;">•</span>Premium brand partnerships
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94A3B8; font-size: 14px;">
                      <span style="color: #00C8FF; margin-right: 8px;">•</span>Industry awards & recognition
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #94A3B8; font-size: 14px;">
                      <span style="color: #00C8FF; margin-right: 8px;">•</span>Our vision for Architectural Intelligence
                    </td>
                  </tr>
                </table>
              </div>
              
              <!-- Contact CTA -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="mailto:sales-team@trescent.in?subject=Inquiry from Company Profile" style="display: inline-block; background: rgba(0, 200, 255, 0.1); border: 1px solid rgba(0, 200, 255, 0.3); border-radius: 8px; padding: 14px 32px; color: #00C8FF; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                  Schedule a Consultation
                </a>
              </div>
              
              <p style="margin: 32px 0 0; font-size: 14px; color: #64748B; line-height: 1.6;">
                Warm regards,<br>
                <strong style="color: #E2E8F0;">The Trescent Team</strong><br>
                <span style="font-size: 12px; color: #64748B;">Celebrating 20 Years of Excellence</span>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 28px 40px; text-align: center; background: linear-gradient(180deg, rgba(0, 200, 255, 0.05) 0%, rgba(10, 17, 32, 0.8) 100%); border-top: 1px solid rgba(0, 200, 255, 0.1);">
              <p style="margin: 0 0 8px 0; color: #64748B; font-size: 12px;">Questions? We're here to help</p>
              <p style="margin: 0 0 16px 0; font-size: 13px;">
                <a href="mailto:sales-team@trescent.in" style="color: #00C8FF; text-decoration: none;">sales-team@trescent.in</a>
                <span style="color: #475569; margin: 0 8px;">•</span>
                <a href="tel:+919372345545" style="color: #00C8FF; text-decoration: none;">+91-93723-45545</a>
              </p>
              <p style="margin: 0 0 8px 0; color: #475569; font-size: 11px;">
                Experience Studio: 324 TV Industrial Estate, Behind Glaxo Labs, Worli, Mumbai 400030
              </p>
              <p style="margin: 0; color: #475569; font-size: 11px;">
                <a href="https://www.trescent.com" style="color: #00C8FF; text-decoration: none;">www.trescent.com</a>
              </p>
              <p style="margin: 16px 0 0 0; color: rgba(255, 255, 255, 0.4); font-size: 10px;">
                Powered by <strong style="color: #00C8FF;">AURA</strong> <span style="display: inline-block; background: rgba(139, 92, 246, 0.2); color: #A78BFA; padding: 1px 5px; border-radius: 3px; font-size: 8px; font-weight: 600; letter-spacing: 0.3px; vertical-align: middle;">BETA</span> - AI-Driven Design Intelligence
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}
