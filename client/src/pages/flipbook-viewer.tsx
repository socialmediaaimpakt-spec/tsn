import { useEffect, useRef, useState } from 'react';
import { useRoute } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import HTMLFlipBook from 'react-pageflip';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Loader2, AlertCircle } from 'lucide-react';
import type { Moodboard } from '@shared/schema';

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  images: string[];
  imageType: string;
  lifestyleImages?: string[];
  selectedImageIndex?: number;
  selectedFinish?: string;
}

export default function FlipbookViewer() {
  const [, params] = useRoute('/view/:token');
  const token = params?.token;
  const bookRef = useRef<any>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Fetch moodboard by share token
  const { data: moodboard, isLoading, error } = useQuery<Moodboard>({
    queryKey: ['/api/moodboards/share', token],
    queryFn: async () => {
      const response = await fetch(`/api/moodboards/share/${token}`);
      if (!response.ok) {
        throw new Error('Moodboard not found');
      }
      return response.json();
    },
    enabled: !!token,
  });

  // Parse products from moodboard data with error handling
  let products: Product[] = [];
  try {
    products = moodboard?.productData 
      ? JSON.parse(moodboard.productData) 
      : [];
  } catch (error) {
    console.error('Failed to parse product data:', error);
    products = [];
  }

  // Group products by category for magazine layout
  const groupedProducts: Record<string, Product[]> = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push(product);
    return acc;
  }, {} as Record<string, Product[]>);

  // Create pages: cover + category sections with products + lifestyle images
  const pages: Array<{ type: 'cover' | 'category-header' | 'product' | 'lifestyle'; data?: any }> = [];
  
  // Cover page
  pages.push({ type: 'cover', data: moodboard });
  
  // Add category sections
  Object.entries(groupedProducts).forEach(([category, categoryProducts]) => {
    // Category header page
    pages.push({ type: 'category-header', data: { category } });
    
    // Product pages
    categoryProducts.forEach((product) => {
      pages.push({ type: 'product', data: product });
      
      // Add lifestyle pages if available
      if (product.lifestyleImages && product.lifestyleImages.length > 0) {
        product.lifestyleImages.forEach((lifestyleImage) => {
          pages.push({ 
            type: 'lifestyle', 
            data: { 
              image: lifestyleImage,
              productName: product.name,
              brand: product.brand 
            } 
          });
        });
      }
    });
  });

  useEffect(() => {
    setTotalPages(pages.length);
  }, [pages.length]);

  const onFlip = (e: any) => {
    setCurrentPage(e.data);
  };

  const nextPage = () => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipNext();
    }
  };

  const prevPage = () => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipPrev();
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading your moodboard...</p>
        </div>
      </div>
    );
  }

  if (error || !moodboard) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-destructive" />
          <h2 className="text-2xl font-bold mb-2">Moodboard Not Found</h2>
          <p className="text-muted-foreground">
            The moodboard you're looking for doesn't exist or the link has expired.
          </p>
        </Card>
      </div>
    );
  }

  // Handle empty product arrays
  if (products.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">No Products Found</h2>
          <p className="text-muted-foreground">
            This moodboard doesn't contain any products yet.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/10">
      {/* Navigation Header */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img 
              src="/trescent-logo.svg" 
              alt="Trescent Lifestyles" 
              className="h-8"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div>
              <h1 className="text-xl font-bold">Your Personalized Moodboard</h1>
              <p className="text-sm text-muted-foreground">
                {moodboard.userType === 'designer' 
                  ? `${moodboard.projectName || 'Project'} for ${moodboard.clientName}`
                  : `Created for ${moodboard.userName}`}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={prevPage}
              disabled={currentPage === 0}
              data-testid="button-prev-page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <span className="text-sm font-medium min-w-[80px] text-center" data-testid="text-page-number">
              Page {currentPage + 1} / {totalPages}
            </span>
            
            <Button
              variant="outline"
              size="icon"
              onClick={nextPage}
              disabled={currentPage >= totalPages - 1}
              data-testid="button-next-page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Flipbook Container */}
      <div className="pt-24 pb-8 flex items-center justify-center min-h-screen">
        <div className="flipbook-container" data-testid="flipbook-container">
          <HTMLFlipBook
            width={600}
            height={800}
            size="stretch"
            minWidth={315}
            maxWidth={1000}
            minHeight={420}
            maxHeight={1350}
            showCover={true}
            mobileScrollSupport={true}
            onFlip={onFlip}
            ref={bookRef}
            className="shadow-2xl"
            style={{}}
            startPage={0}
            drawShadow={true}
            flippingTime={1000}
            usePortrait={true}
            startZIndex={0}
            autoSize={true}
            maxShadowOpacity={0.5}
            showPageCorners={true}
            disableFlipByClick={false}
            clickEventForward={true}
            useMouseEvents={true}
            swipeDistance={30}
          >
            {pages.map((page, index) => (
              <div key={index} className="page bg-white" data-testid={`page-${index}`}>
                {page.type === 'cover' && (
                  <CoverPage data={page.data} />
                )}
                {page.type === 'category-header' && (
                  <CategoryHeaderPage category={page.data.category} />
                )}
                {page.type === 'product' && (
                  <ProductPage product={page.data} />
                )}
                {page.type === 'lifestyle' && (
                  <LifestylePage data={page.data} />
                )}
              </div>
            ))}
          </HTMLFlipBook>
        </div>
      </div>
    </div>
  );
}

// Cover Page Component  
function CoverPage({ data }: { data: any }) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5 p-12">
      <div className="text-center space-y-6">
        <h1 className="text-5xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          Architectural Intelligence
        </h1>
        <div className="w-24 h-1 bg-gradient-to-r from-primary to-accent mx-auto" />
        <h2 className="text-3xl font-light">
          {data?.projectName || 'Your Personalized Selection'}
        </h2>
        <div className="pt-8 space-y-2">
          <p className="text-sm text-muted-foreground uppercase tracking-wider">
            Powered by AURA
          </p>
          <p className="text-xs text-muted-foreground">
            Trescent Lifestyles - Luxury Smart Home Integration
          </p>
        </div>
      </div>
    </div>
  );
}

// Category Header Page
function CategoryHeaderPage({ category }: { category: string }) {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-accent/10 to-background p-12">
      <div className="text-center">
        <div className="w-16 h-1 bg-accent mx-auto mb-8" />
        <h2 className="text-4xl font-bold mb-4">{category}</h2>
        <p className="text-lg text-muted-foreground max-w-md mx-auto">
          Discover our curated selection of premium solutions
        </p>
        <div className="w-16 h-1 bg-accent mx-auto mt-8" />
      </div>
    </div>
  );
}

// Product Page
function ProductPage({ product }: { product: Product }) {
  const imagePath = product.images[product.selectedImageIndex || 0];
  const fullImagePath = imagePath?.startsWith('/')
    ? imagePath
    : `/attached_assets/products/${imagePath}`;

  return (
    <div className="w-full h-full flex flex-col p-8 bg-white">
      {/* Product Image */}
      <div className="flex-1 flex items-center justify-center mb-6">
        <img
          src={fullImagePath}
          alt={product.name}
          className="max-w-full max-h-[500px] object-contain"
          onError={(e) => {
            e.currentTarget.src = '/placeholder-product.jpg';
          }}
        />
      </div>

      {/* Product Info */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold">{product.name}</h3>
          <span className="text-sm text-muted-foreground uppercase tracking-wider">
            {product.brand}
          </span>
        </div>
        
        {product.selectedFinish && (
          <p className="text-sm font-medium text-accent">
            Finish: {product.selectedFinish}
          </p>
        )}
        
        <p className="text-sm text-muted-foreground line-clamp-3">
          {product.description}
        </p>
        
        <div className="pt-2 border-t">
          <p className="text-xs text-muted-foreground uppercase tracking-wider">
            {product.category}
          </p>
        </div>
      </div>
    </div>
  );
}

// Lifestyle Page (Full-page spread)
function LifestylePage({ data }: { data: { image: string; productName: string; brand: string } }) {
  const fullImagePath = data.image.startsWith('/')
    ? data.image
    : `/attached_assets/products/${data.image}`;

  return (
    <div className="w-full h-full relative overflow-hidden">
      <img
        src={fullImagePath}
        alt={`${data.productName} lifestyle`}
        className="w-full h-full object-cover"
        onError={(e) => {
          e.currentTarget.src = '/placeholder-lifestyle.jpg';
        }}
      />
      {/* Overlay with product name */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-8">
        <h3 className="text-white text-2xl font-bold mb-1">{data.productName}</h3>
        <p className="text-white/80 text-sm uppercase tracking-wider">{data.brand}</p>
      </div>
    </div>
  );
}
