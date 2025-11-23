import { Badge } from "@/components/ui/badge";

interface Product {
  id: number;
  name: string;
  brand: string;
  category: string;
  image: string;
  description: string;
  tags: string[];
}

interface MoodboardPreviewProps {
  products: Product[];
  userName?: string;
  userEmail?: string;
}

export default function MoodboardPreview({ products, userName, userEmail }: MoodboardPreviewProps) {
  const formatDate = () => {
    return new Date().toLocaleDateString('en-US', { 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  return (
    <div className="w-full aspect-[8.5/11] bg-gradient-to-br from-[#0A1120] via-[#0D1528] to-[#0A1120] p-12 relative overflow-hidden">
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
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-light tracking-tight">
                <span className="text-foreground">TRESCENT</span>
              </h1>
              <div className="h-8 w-px bg-primary/30"></div>
              <span className="text-sm text-muted-foreground font-light">Architectural Intelligence</span>
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Smart Home Moodboard</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-foreground font-light">{userName || 'Curated Selection'}</p>
            <p className="text-xs text-muted-foreground">{formatDate()}</p>
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 grid grid-cols-3 gap-4 mb-8">
          {products.slice(0, 9).map((product, index) => (
            <div 
              key={product.id}
              className="glass-premium rounded-xl overflow-hidden border border-primary/20 flex flex-col"
              style={{
                gridColumn: index === 0 ? 'span 2' : 'span 1',
                gridRow: index === 0 ? 'span 2' : 'span 1'
              }}
            >
              <div className="relative flex-1 min-h-0">
                <img 
                  src={product.image} 
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 right-2">
                  <Badge className="bg-primary/90 backdrop-blur-sm border-primary/30 text-xs">
                    {product.brand}
                  </Badge>
                </div>
              </div>
              <div className="p-3 bg-background/40 backdrop-blur-sm border-t border-border/20">
                <p className="text-xs font-light text-foreground line-clamp-1">{product.name}</p>
                <p className="text-[10px] text-muted-foreground line-clamp-1">{product.category}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-6 border-t border-primary/20">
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

        {/* Electric Accent Line */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>
      </div>
    </div>
  );
}
