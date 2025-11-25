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

export async function sendMoodboardEmail(options: EmailMoodboardOptions): Promise<void> {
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
  
  if (moodboard.sendToDesigner && moodboard.designerEmail) {
    emailOptions.cc = moodboard.designerEmail;
  }
  
  const result = await client.emails.send(emailOptions);
  
  if (!result.data?.id) {
    throw new Error(`Email delivery failed: ${JSON.stringify(result.error || 'Unknown error')}`);
  }
  
  console.log(`✅ Email sent successfully to ${moodboard.userEmail} (Resend ID: ${result.data.id})`);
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
    <table cellpadding="0" cellspacing="0" style="margin: 24px 0;">
      <tr>
        <td style="background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); border-radius: 8px; padding: 14px 32px; box-shadow: 0 4px 16px rgba(0, 200, 255, 0.3);">
          <a href="${flipbookUrl}" style="color: #0A1120; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
            ${flipbookButtonText}
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; font-size: 13px; color: #64748B; text-align: center;">
      Or download the PDF attached to this email
    </p>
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
                <span style="display: inline-block; background: rgba(0, 200, 255, 0.15); color: #00C8FF; padding: 6px 16px; border-radius: 8px; font-size: 11px; font-weight: 500; letter-spacing: 0.8px; border: 1px solid rgba(0, 200, 255, 0.3); text-transform: uppercase;">AURA AI</span>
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
                I'll be analyzing your preferences and coordinating with our design team to provide tailored recommendations. Expect to hear from me within 24 hours with insights specific to your project.
              </p>
              
              ${flipbookButton}
              
              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td style="background: rgba(0, 200, 255, 0.1); border: 1px solid rgba(0, 200, 255, 0.3); border-radius: 8px; padding: 14px 32px;">
                    <a href="mailto:sales-team@trescent.in?subject=Re: My Trescent Moodboard" style="color: #00C8FF; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                      Questions? Reply to this email
                    </a>
                  </td>
                </tr>
              </table>
              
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
