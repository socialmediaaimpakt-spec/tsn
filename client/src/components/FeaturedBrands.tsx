import { useQuery } from "@tanstack/react-query";
import type { BrandLogo } from "@shared/schema";

const defaultBrands = [
  { id: "1", name: "LUTRON", logoUrl: "" },
  { id: "2", name: "CRESTRON", logoUrl: "" },
  { id: "3", name: "BASALTE", logoUrl: "" },
  { id: "4", name: "C SEED", logoUrl: "" },
  { id: "5", name: "SONOS", logoUrl: "" },
  { id: "6", name: "STEINWAY LYNGDORF", logoUrl: "" },
];

export default function FeaturedBrands() {
  const { data: cmsLogos = [] } = useQuery<BrandLogo[]>({
    queryKey: ["/api/cms/brand-logos?active=true"],
  });

  const brands = cmsLogos.length > 0 
    ? cmsLogos.filter(b => b.active).sort((a, b) => a.sortOrder - b.sortOrder)
    : defaultBrands;

  // Double the brands array for seamless infinite scroll
  const scrollBrands = [...brands, ...brands];

  return (
    <section className="py-12 md:py-16 overflow-hidden border-t border-white/5">
      <div className="max-w-7xl mx-auto px-6 mb-8">
        <div className="text-center">
          <p className="text-[10px] uppercase tracking-[0.4em] text-primary/60 mb-2">
            Trusted Partners
          </p>
          <h2 className="text-xl md:text-2xl font-extralight text-white/80 tracking-wide">
            World-Class Brands
          </h2>
        </div>
      </div>

      {/* Infinite Scroll Marquee */}
      <div className="relative">
        {/* Gradient fade edges */}
        <div className="absolute left-0 top-0 bottom-0 w-24 md:w-40 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-24 md:w-40 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />
        
        {/* Scrolling container */}
        <div className="flex animate-marquee">
          {scrollBrands.map((brand, index) => (
            <div
              key={`${brand.id}-${index}`}
              className="flex-shrink-0 mx-6 md:mx-10"
              data-testid={`brand-logo-${brand.id}`}
            >
              <div className="h-12 flex items-center justify-center group cursor-default">
                {brand.logoUrl ? (
                  <img
                    src={brand.logoUrl}
                    alt={brand.name}
                    className="max-w-full max-h-full object-contain brightness-0 invert opacity-40 group-hover:opacity-80 transition-opacity duration-300"
                  />
                ) : (
                  <span className="text-white/30 text-sm md:text-base font-light tracking-[0.2em] group-hover:text-white/60 transition-colors duration-300 whitespace-nowrap">
                    {brand.name.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
