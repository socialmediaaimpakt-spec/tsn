import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, Plus, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type ProductVariant = {
  id: string;
  productId: string;
  finishName: string;
  images: string[];
  orientation: string | null;
  aspectRatio: string | null;
  sku: string | null;
  isDefault: boolean;
  createdAt: string;
};

type ProductWithVariants = {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  images: string[];
  tags: string[];
  featured: boolean;
  hasVariants: boolean;
  variants?: ProductVariant[];
};

export default function ProductDetail() {
  const [, params] = useRoute("/product/:id");
  const [, setLocation] = useLocation();
  const productId = params?.id;
  const { toast } = useToast();

  const [selectedFinishIndex, setSelectedFinishIndex] = useState<number>(0);
  const [isAdding, setIsAdding] = useState(false);

  const { data: product, isLoading } = useQuery<ProductWithVariants>({
    queryKey: [`/api/products/${productId}`],
    enabled: !!productId,
  });

  if (isLoading || !product) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background/95 to-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading product...</p>
        </div>
      </div>
    );
  }

  const displayImages = product.hasVariants && product.variants && product.variants.length > 0
    ? product.variants[selectedFinishIndex]?.images || product.images
    : product.images;

  const selectedFinish = product.hasVariants && product.variants
    ? product.variants[selectedFinishIndex]
    : null;

  const handleAddToMoodboard = () => {
    setIsAdding(true);
    
    // Get existing moodboard from localStorage
    const existingMoodboard = localStorage.getItem("moodboard");
    const moodboardItems = existingMoodboard ? JSON.parse(existingMoodboard) : [];

    // Create moodboard item
    const moodboardItem = {
      ...product,
      selectedImageIndex: 0,
      selectedImages: displayImages,
      selectedFinish: selectedFinish?.finishName || null,
      addedAt: new Date().toISOString(),
    };

    // Add to moodboard
    moodboardItems.push(moodboardItem);
    localStorage.setItem("moodboard", JSON.stringify(moodboardItems));

    toast({
      title: "Added to Moodboard",
      description: selectedFinish 
        ? `${product.name} (${selectedFinish.finishName}) has been added to your moodboard`
        : `${product.name} has been added to your moodboard`,
    });

    setTimeout(() => {
      setIsAdding(false);
      setLocation("/moodboard");
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background/95 to-background">
      {/* Header with Back Button */}
      <header className="border-b border-border/40 backdrop-blur-xl bg-background/80 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => setLocation("/moodboard")}
            className="gap-2"
            data-testid="button-back-to-gallery"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Gallery
          </Button>
          <Badge className="bg-primary/90">{product.brand}</Badge>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid lg:grid-cols-2 gap-16 items-start">
          {/* Left: Hero Image */}
          <div className="space-y-6">
            <div className="aspect-square bg-background/30 rounded-lg overflow-hidden border border-border/40">
              <img
                src={displayImages[0]}
                alt={selectedFinish ? `${product.name} - ${selectedFinish.finishName}` : product.name}
                className="w-full h-full object-contain p-12"
                data-testid="img-product-hero"
              />
            </div>

            {/* Additional Images */}
            {displayImages.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {displayImages.slice(1, 5).map((image, index) => (
                  <div
                    key={index}
                    className="aspect-square bg-background/20 rounded-md overflow-hidden border border-border/30"
                  >
                    <img
                      src={image}
                      alt={`${product.name} view ${index + 2}`}
                      className="w-full h-full object-contain p-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Details */}
          <div className="space-y-8">
            {/* Product Title & Category */}
            <div className="space-y-3">
              <h1 className="text-4xl font-light text-foreground tracking-tight">
                {product.name}
              </h1>
              <p className="text-lg text-muted-foreground font-light">
                {product.category}
              </p>
            </div>

            {/* Luxury Tagline */}
            {product.hasVariants && (
              <div className="py-6 border-y border-border/30">
                <h2 className="text-2xl font-light text-foreground mb-2">
                  Your {product.name.split(' ')[0]}, Your Style
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Blend in or stand out. Our high-end finishes give you the ultimate freedom of design when it comes to your living spaces.
                </p>
              </div>
            )}

            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
                About This Product
              </h3>
              <p className="text-base text-foreground/90 leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Finish Selector */}
            {product.hasVariants && product.variants && product.variants.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
                  Choose Your Finish
                </h3>
                <p className="text-sm text-foreground font-medium">
                  {selectedFinish?.finishName || product.variants[0].finishName}
                </p>
                
                <div className="grid grid-cols-4 gap-4">
                  {product.variants.map((variant, index) => (
                    <button
                      key={variant.id}
                      onClick={() => setSelectedFinishIndex(index)}
                      className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover:scale-105 ${
                        selectedFinishIndex === index
                          ? 'border-primary ring-4 ring-primary/20'
                          : 'border-border/40 hover:border-primary/60'
                      }`}
                      data-testid={`button-finish-${index}`}
                    >
                      <div className="relative w-full h-full bg-background/20">
                        <img
                          src={variant.images[0]}
                          alt={variant.finishName}
                          className="w-full h-full object-contain p-3"
                        />
                        {selectedFinishIndex === index && (
                          <div className="absolute top-2 right-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                            <Check className="w-4 h-4 text-white" />
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Finish Names Grid */}
                <div className="grid grid-cols-4 gap-4 text-center">
                  {product.variants.map((variant, index) => (
                    <p
                      key={variant.id}
                      className={`text-xs leading-tight ${
                        selectedFinishIndex === index
                          ? 'text-foreground font-semibold'
                          : 'text-muted-foreground font-normal'
                      }`}
                    >
                      {variant.finishName}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            {product.tags.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
                  Features
                </h3>
                <div className="flex flex-wrap gap-2">
                  {product.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="border-primary/20">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Add to Moodboard Button */}
            <div className="pt-6">
              <Button
                size="lg"
                className="w-full h-14 text-base"
                onClick={handleAddToMoodboard}
                disabled={isAdding}
                data-testid="button-add-to-moodboard"
              >
                {isAdding ? (
                  <>
                    <Check className="w-5 h-5 mr-2" />
                    Added to Moodboard
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 mr-2" />
                    Add to Moodboard
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
