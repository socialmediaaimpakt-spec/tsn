import type { Product } from "@shared/schema";

export interface LayoutSlot {
  product: Product;
  gridColumn: string;
  gridRow: string;
}

export function detectOrientation(aspectRatio: number): 'landscape' | 'portrait' | 'square' {
  if (aspectRatio > 1.2) return 'landscape';
  if (aspectRatio < 0.8) return 'portrait';
  return 'square';
}

export function resolveMoodboardLayout(products: Product[]): LayoutSlot[] {
  if (products.length === 0) return [];

  const slots: LayoutSlot[] = [];
  const firstProduct = products[0];
  const firstOrientation = firstProduct.orientation || 'square';

  // Hero layout (first product)
  if (firstOrientation === 'landscape') {
    // Landscape hero: full width, 2 rows tall
    slots.push({
      product: firstProduct,
      gridColumn: 'span 3',
      gridRow: 'span 2'
    });
  } else if (firstOrientation === 'portrait') {
    // Portrait hero: 1 column, 2 rows tall
    slots.push({
      product: firstProduct,
      gridColumn: 'span 1',
      gridRow: 'span 2'
    });
  } else {
    // Square hero: 2 columns, 2 rows
    slots.push({
      product: firstProduct,
      gridColumn: 'span 2',
      gridRow: 'span 2'
    });
  }

  // Remaining products - smart layout based on orientation
  for (let i = 1; i < Math.min(products.length, 9); i++) {
    const product = products[i];
    const orientation = product.orientation || 'square';

    if (orientation === 'landscape') {
      // Landscape: 2 columns wide, 1 row tall
      slots.push({
        product,
        gridColumn: 'span 2',
        gridRow: 'span 1'
      });
    } else if (orientation === 'portrait') {
      // Portrait: 1 column wide, 2 rows tall  
      slots.push({
        product,
        gridColumn: 'span 1',
        gridRow: 'span 2'
      });
    } else {
      // Square: 1 column, 1 row
      slots.push({
        product,
        gridColumn: 'span 1',
        gridRow: 'span 1'
      });
    }
  }

  return slots;
}
