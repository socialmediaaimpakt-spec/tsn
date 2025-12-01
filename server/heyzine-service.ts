import fetch from 'node-fetch';

interface HeyzineConversionResult {
  success: boolean;
  flipbookUrl?: string;
  thumbnailUrl?: string;
  heyzineId?: string;
  error?: string;
}

interface HeyzineAPIResponse {
  url?: string;         // Main flipbook URL (from successful conversion)
  flipbook?: string;    // Alternative field name for flipbook URL
  thumbnail?: string;
  pdf?: string;
  id?: string;
  status?: string;
  error?: string;
  meta?: {
    num_pages?: number;
    aspect_ratio?: number;
  };
}

export async function convertPDFToFlipbook(pdfPublicUrl: string): Promise<HeyzineConversionResult> {
  const apiKey = process.env.HEYZINE_API_KEY;
  
  if (!apiKey) {
    console.error('HEYZINE_API_KEY not configured');
    return { success: false, error: 'Heyzine API key not configured' };
  }

  try {
    console.log(`[Heyzine] Converting PDF to flipbook: ${pdfPublicUrl}`);
    
    const encodedPdfUrl = encodeURIComponent(pdfPublicUrl);
    const apiUrl = `https://heyzine.com/api1/rest?k=${apiKey}&pdf=${encodedPdfUrl}`;
    
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Heyzine] API error: ${response.status} - ${errorText}`);
      return { success: false, error: `Heyzine API error: ${response.status}` };
    }

    const data = await response.json() as HeyzineAPIResponse;
    console.log('[Heyzine] API response:', JSON.stringify(data, null, 2));

    if (data.status === 'failed' || data.error) {
      return { success: false, error: data.error || 'Conversion failed' };
    }

    if (data.status === 'started') {
      console.log('[Heyzine] Conversion started, polling for completion...');
      return await pollForCompletion(apiUrl);
    }

    // Check for flipbook URL in either 'url' or 'flipbook' field
    const flipbookUrl = data.url || data.flipbook;
    if (flipbookUrl) {
      console.log(`[Heyzine] Flipbook created: ${flipbookUrl}`);
      return {
        success: true,
        flipbookUrl: flipbookUrl,
        thumbnailUrl: data.thumbnail,
        heyzineId: data.id,
      };
    }

    return { success: false, error: 'Unexpected API response format' };
  } catch (error: any) {
    console.error('[Heyzine] Conversion error:', error);
    return { success: false, error: error.message || 'Conversion failed' };
  }
}

async function pollForCompletion(apiUrl: string, maxAttempts = 30, delayMs = 2000): Promise<HeyzineConversionResult> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await new Promise(resolve => setTimeout(resolve, delayMs));
    
    console.log(`[Heyzine] Polling attempt ${attempt}/${maxAttempts}...`);
    
    try {
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });

      if (!response.ok) {
        continue;
      }

      const data = await response.json() as HeyzineAPIResponse;

      const flipbookUrl = data.url || data.flipbook;
      
      if (data.status === 'processed' && flipbookUrl) {
        console.log(`[Heyzine] Flipbook ready: ${flipbookUrl}`);
        return {
          success: true,
          flipbookUrl: flipbookUrl,
          thumbnailUrl: data.thumbnail,
          heyzineId: data.id,
        };
      }

      if (data.status === 'failed') {
        return { success: false, error: data.error || 'Conversion failed' };
      }

      if (flipbookUrl) {
        return {
          success: true,
          flipbookUrl: flipbookUrl,
          thumbnailUrl: data.thumbnail,
          heyzineId: data.id,
        };
      }
    } catch (error) {
      console.error(`[Heyzine] Poll attempt ${attempt} failed:`, error);
    }
  }

  return { success: false, error: 'Conversion timeout - flipbook may still be processing' };
}

export function getPublicPdfUrl(shareToken: string, baseUrl?: string, version?: string): string {
  // Use APP_URL for production, fallback to Replit URL for dev, or localhost
  const base = baseUrl || process.env.APP_URL || process.env.REPLIT_URL || 'http://localhost:5000';
  // Add version parameter to bust Heyzine cache when PDF content changes
  const versionParam = version ? `?v=${version}` : '';
  return `${base}/api/pdf/${shareToken}${versionParam}`;
}
