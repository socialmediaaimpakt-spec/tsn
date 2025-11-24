import { Resend } from 'resend';

export async function getUncachableResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  
  if (!apiKey) {
    throw new Error('RESEND_API_KEY environment variable not found');
  }
  
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'sales-team@trescent.in';
  
  return {
    client: new Resend(apiKey),
    fromEmail
  };
}
