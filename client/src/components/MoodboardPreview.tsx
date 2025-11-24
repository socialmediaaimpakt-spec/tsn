import { Badge } from "@/components/ui/badge";
import type { Product } from "@shared/schema";
import { resolveMoodboardLayout } from "@/lib/moodboardLayout";
import { ExternalLink } from "lucide-react";

// MoodboardItem type for items with selected finishes
interface MoodboardItem extends Product {
  selectedImageIndex?: number;
  moodboardItemId?: string;
}

interface MoodboardPreviewProps {
  products: (Product | MoodboardItem)[];
  userName?: string;
  userEmail?: string;
  clientName?: string;
  projectName?: string;
  projectLocation?: string;
}

export default function MoodboardPreview({ 
  products, 
  userName, 
  userEmail, 
  clientName, 
  projectName, 
  projectLocation 
}: MoodboardPreviewProps) {
  // Group products by category
  const productsByCategory = products.reduce((acc, product) => {
    if (!acc[product.category]) {
      acc[product.category] = [];
    }
    acc[product.category].push(product);
    return acc;
  }, {} as Record<string, Product[]>);

  const categories = Object.keys(productsByCategory).sort();
  
  const formatDate = () => {
    return new Date().toLocaleDateString('en-US', { 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  return (
    <div className="w-full min-h-[1100px] bg-gradient-to-br from-[#0A1120] via-[#0D1528] to-[#0A1120] p-12 relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 opacity-30">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-cyan-400/10 rounded-full blur-3xl"></div>
      </div>

      {/* Grid Pattern Overlay */}
      <div className="absolute inset-0 opacity-5" style={{
        backgroundImage: 'linear-gradient(rgba(0, 200, 255, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 200, 255, 0.3) 1px, transparent 1px)',
        backgroundSize: '40px 40px'
      }}></div>

      <div className="relative z-10 h-full flex flex-col">
        {/* Magazine-Style Personalized Header */}
        <div className="mb-12">
          {/* Brand Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-light tracking-tight text-foreground">
                TRESCENT
              </h1>
              <div className="h-6 w-px bg-primary/30"></div>
              <span className="text-xs text-muted-foreground font-light">Architectural Intelligence</span>
            </div>
            <p className="text-xs text-muted-foreground">{formatDate()}</p>
          </div>

          {/* Client/Project Hero Section - Magazine Style */}
          {(clientName || projectName) && (
            <div className="border-t border-b border-primary/10 py-8 mb-6">
              <div className="max-w-3xl">
                {projectName && (
                  <h2 className="text-5xl font-light tracking-tight text-foreground mb-3 leading-tight">
                    {projectName}
                  </h2>
                )}
                <div className="flex items-center gap-6 text-sm">
                  {clientName && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground uppercase tracking-wider text-xs">For</span>
                      <span className="text-foreground font-light">{clientName}</span>
                    </div>
                  )}
                  {projectLocation && (
                    <>
                      <div className="h-4 w-px bg-primary/20"></div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground uppercase tracking-wider text-xs">Location</span>
                        <span className="text-foreground font-light">{projectLocation}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Subheading */}
          <div className="flex items-baseline gap-3">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Curated Smart Home Selection</p>
            <div className="h-px flex-1 bg-gradient-to-r from-primary/20 to-transparent"></div>
          </div>
        </div>

        {/* Product Sections by Category */}
        <div className="mb-8 space-y-12">
          {categories.map((category) => {
            const categoryProducts = productsByCategory[category];
            const categoryLayout = resolveMoodboardLayout(categoryProducts);
            
            return (
              <div key={category}>
                {/* Category Header */}
                <div className="mb-4">
                  <h2 className="text-lg font-light text-foreground mb-1">{category}</h2>
                  <div className="h-px bg-gradient-to-r from-primary/50 via-primary/20 to-transparent"></div>
                </div>
                
                {/* Category Products Grid */}
                <div className="grid grid-cols-3 gap-4 grid-flow-dense">
                  {categoryLayout.map(({ product, gridColumn, gridRow }) => {
                    const itemKey = ('moodboardItemId' in product && product.moodboardItemId) ? product.moodboardItemId : product.id;
                    return (
                      <div 
                        key={String(itemKey)}
                        className="glass-premium rounded-xl overflow-hidden border border-primary/20 flex flex-col"
                        style={{
                          gridColumn,
                          gridRow
                        }}
                      >
                        <div className="relative flex-1 min-h-0 bg-background/10">
                          <img 
                            src={product.images['selectedImageIndex' in product && typeof product.selectedImageIndex === 'number' ? product.selectedImageIndex : 0]} 
                            alt={product.name}
                            className="w-full h-full object-contain p-3"
                          />
                          <div className="absolute top-2 right-2">
                            <Badge className="bg-primary/90 backdrop-blur-sm border-primary/30 text-xs">
                              {product.brand}
                            </Badge>
                          </div>
                        </div>
                        <div className="p-3 bg-background/40 backdrop-blur-sm border-t border-border/20">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-light text-foreground line-clamp-1">{product.name}</p>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {product.tags.slice(0, 2).map((tag) => (
                                  <span key={tag} className="text-[9px] text-muted-foreground bg-background/30 px-1.5 py-0.5 rounded">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </div>
                            {(product.manufacturerUrl || product.specSheetUrl) && (
                              <div className="flex gap-1">
                                {product.manufacturerUrl && (
                                  <a 
                                    href={product.manufacturerUrl} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="w-5 h-5 rounded bg-primary/20 hover:bg-primary/30 transition-colors flex items-center justify-center"
                                    title="Brand website"
                                    data-testid={`link-brand-${product.id}`}
                                  >
                                    <ExternalLink className="w-3 h-3 text-primary" />
                                  </a>
                                )}
                                {product.specSheetUrl && (
                                  <a 
                                    href={product.specSheetUrl} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="w-5 h-5 rounded bg-cyan-400/20 hover:bg-cyan-400/30 transition-colors flex items-center justify-center"
                                    title="Product details"
                                    data-testid={`link-product-${product.id}`}
                                  >
                                    <ExternalLink className="w-3 h-3 text-cyan-400" />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-6 pb-4 border-t border-primary/20 mb-6">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Curated by</p>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-cyan-400 flex items-center justify-center">
                <span className="text-xs font-light text-white">T</span>
              </div>
              <div>
                <p className="text-sm font-light text-foreground">Trescent Lifestyles</p>
                <p className="text-[10px] text-muted-foreground">20 Years of Architectural Intelligence</p>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground mb-1">Contact</p>
            <p className="text-xs text-foreground">contact@trescent.in</p>
            <p className="text-xs text-primary">+91 98765 43210</p>
          </div>
        </div>
      </div>

      {/* Electric Accent Line */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>
    </div>
  );
}
