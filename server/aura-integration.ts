import type { Moodboard, Product } from '@shared/schema';

interface MoodboardItem extends Product {
  selectedImageIndex?: number;
}

interface AURAInterest {
  category: string;
  products: Array<{
    id: string;
    name: string;
    brand: string;
    description: string | null;
    tags: string[];
    specSheetUrl: string | null;
    manufacturerUrl: string | null;
  }>;
}

interface AURACustomerInfo {
  name: string;
  email: string;
  type: 'designer' | 'homeowner';
  propertyType?: string | null;
  propertySize?: string | null;
  projectTimeline?: string | null;
  budgetRange?: string | null;
  primaryInterests?: string[];
}

interface AURAArchitectInfo {
  name: string | null;
  email: string | null;
  firm?: string | null;
  clientName?: string | null;
  projectName?: string | null;
  projectLocation?: string | null;
  projectDetails?: string | null;
}

interface AURACRMPayload {
  moodboardId: string;
  customer: AURACustomerInfo;
  architect: AURAArchitectInfo | null;
  interests: AURAInterest[];
  activities: Array<{
    type: 'moodboard_sent';
    timestamp: string;
    details: string;
  }>;
  metadata: {
    productCount: number;
    categoriesCount: number;
    sendToDesigner: boolean;
    designerEmail?: string | null;
    designerName?: string | null;
  };
}

export function prepareAURACRMData(
  moodboard: Moodboard,
  products: MoodboardItem[]
): AURACRMPayload {
  const isDesigner = moodboard.userType === 'designer';
  
  const interestsByCategory = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push({
      id: product.id,
      name: product.name,
      brand: product.brand,
      description: product.description,
      tags: product.tags,
      specSheetUrl: product.specSheetUrl,
      manufacturerUrl: product.manufacturerUrl,
    });
    return acc;
  }, {} as Record<string, Array<any>>);
  
  const interests: AURAInterest[] = Object.keys(interestsByCategory)
    .sort()
    .map(category => ({
      category,
      products: interestsByCategory[category],
    }));
  
  const customer: AURACustomerInfo = {
    name: moodboard.userName,
    email: moodboard.userEmail,
    type: moodboard.userType as 'designer' | 'homeowner',
  };
  
  if (!isDesigner) {
    customer.propertyType = moodboard.propertyType;
    customer.propertySize = moodboard.propertySize;
    customer.projectTimeline = moodboard.projectTimeline;
    customer.budgetRange = moodboard.budgetRange;
    customer.primaryInterests = moodboard.primaryInterests || [];
  }
  
  const architect: AURAArchitectInfo | null = isDesigner ? {
    name: moodboard.userName,
    email: moodboard.userEmail,
    firm: null,
    clientName: moodboard.clientName,
    projectName: moodboard.projectName,
    projectLocation: moodboard.projectLocation,
    projectDetails: moodboard.projectDetails,
  } : null;
  
  return {
    moodboardId: moodboard.id,
    customer,
    architect,
    interests,
    activities: [
      {
        type: 'moodboard_sent',
        timestamp: new Date().toISOString(),
        details: `Personalized moodboard with ${products.length} products across ${interests.length} categories sent via email`,
      },
    ],
    metadata: {
      productCount: products.length,
      categoriesCount: interests.length,
      sendToDesigner: moodboard.sendToDesigner || false,
      designerEmail: moodboard.designerEmail,
      designerName: moodboard.designerName,
    },
  };
}

export async function sendToAURACRM(payload: AURACRMPayload): Promise<void> {
  console.log('=== AURA CRM Data Payload ===');
  console.log(JSON.stringify(payload, null, 2));
  console.log('=============================');
  
  console.log(`✅ AURA CRM: Moodboard ${payload.moodboardId} ready for processing`);
  console.log(`   - Customer: ${payload.customer.name} (${payload.customer.type})`);
  console.log(`   - Products: ${payload.metadata.productCount} across ${payload.metadata.categoriesCount} categories`);
  console.log(`   - Interests:`);
  payload.interests.forEach(interest => {
    console.log(`     • ${interest.category}: ${interest.products.length} products`);
  });
  if (payload.architect) {
    console.log(`   - Project: ${payload.architect.projectName || 'N/A'}`);
    console.log(`   - Client: ${payload.architect.clientName || 'N/A'}`);
  }
}
