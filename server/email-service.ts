import { getUncachableResendClient } from './resend-client';
import type { Product, Moodboard } from '@shared/schema';
import { generateMoodboardPDF } from './pdf-generator';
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
  });

  if (!fs.existsSync(pdfFilepath)) {
    throw new Error(`PDF generation failed: file not created at ${pdfFilepath}`);
  }

  const pdfBuffer = fs.readFileSync(pdfFilepath);
  if (pdfBuffer.length === 0) {
    throw new Error('PDF generation failed: empty file created');
  }
  
  const pdfBase64 = pdfBuffer.toString('base64');
  
  const { client, fromEmail } = await getUncachableResendClient();
  
  const isDesigner = moodboard.userType === 'designer';
  const subject = isDesigner 
    ? `Your Personalized Moodboard for ${moodboard.projectName || 'Your Project'}`
    : `Your Luxury Smart Home Moodboard`;
  
  const htmlContent = generateEmailHTML(moodboard, isDesigner);
  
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

function generateEmailHTML(moodboard: Moodboard, isDesigner: boolean): string {
  const greeting = isDesigner 
    ? `Hello ${moodboard.userName},`
    : `Hello ${moodboard.userName},`;
  
  const projectDetails = isDesigner && moodboard.projectName
    ? `<p style="color: #64748B; margin: 16px 0;">Project: <strong style="color: #E2E8F0;">${moodboard.projectName}</strong>${moodboard.projectLocation ? ` | ${moodboard.projectLocation}` : ''}</p>`
    : '';
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: linear-gradient(135deg, #0A1120 0%, #0D1528 100%); color: #E2E8F0;">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 40px auto; background: rgba(15, 23, 42, 0.95); border: 1px solid rgba(0, 200, 255, 0.2); border-radius: 16px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 24px; text-align: center; background: linear-gradient(135deg, rgba(0, 200, 255, 0.1) 0%, rgba(15, 23, 42, 0.8) 100%); border-bottom: 1px solid rgba(0, 200, 255, 0.2);">
              <h1 style="margin: 0; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #E2E8F0;">TRESCENT</h1>
              <p style="margin: 8px 0 0; font-size: 12px; color: #00C8FF; letter-spacing: 1px; text-transform: uppercase;">Architectural Intelligence</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 24px; font-size: 16px; color: #E2E8F0; line-height: 1.6;">${greeting}</p>
              
              ${projectDetails}
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                Thank you for creating your personalized moodboard with us. We've attached a beautifully designed PDF featuring your selected products, organized by category for easy reference.
              </p>
              
              <p style="margin: 24px 0; font-size: 15px; color: #94A3B8; line-height: 1.7;">
                Our team will review your selections and reach out within 24 hours to discuss your project in detail and provide personalized recommendations.
              </p>
              
              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" style="margin: 32px 0;">
                <tr>
                  <td style="background: linear-gradient(135deg, #00C8FF 0%, #0088CC 100%); border-radius: 8px; padding: 14px 32px;">
                    <a href="mailto:${moodboard.userEmail}?subject=Re: Your Trescent Moodboard" style="color: #0A1120; text-decoration: none; font-weight: 500; font-size: 14px; letter-spacing: 0.5px;">
                      Questions? Reply to this email
                    </a>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 32px 0 0; font-size: 14px; color: #64748B; line-height: 1.6;">
                Best regards,<br>
                <strong style="color: #00C8FF;">The Trescent Team</strong><br>
                <span style="font-size: 12px;">Powered by AURA</span>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; text-align: center; background: rgba(0, 0, 0, 0.3); border-top: 1px solid rgba(0, 200, 255, 0.1);">
              <p style="margin: 0; font-size: 11px; color: #64748B; line-height: 1.6;">
                © ${new Date().getFullYear()} Trescent Lifestyles | Celebrating 20 Years of Architectural Intelligence
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}
