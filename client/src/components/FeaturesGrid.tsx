import { Sparkles, Zap, Shield, Palette, Code, Layers, ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback } from "react";

const features = [
  {
    icon: Sparkles,
    label: "AI DRIVEN",
    title: "AURA Intelligence",
    description: "AI-powered automation that learns your preferences and anticipates your needs for seamless living.",
  },
  {
    icon: Zap,
    label: "PREMIUM BRANDS",
    title: "Luxury Integration",
    description: "Seamlessly integrates with Lutron, Crestron, Basalte, and other luxury control systems.",
  },
  {
    icon: Shield,
    label: "ENTERPRISE GRADE",
    title: "Military Security",
    description: "Military-grade encryption with 99.9% uptime guarantee for ultimate peace of mind.",
  },
  {
    icon: Palette,
    label: "BESPOKE DESIGN",
    title: "Architectural Harmony",
    description: "Bespoke solutions that complement your home's aesthetic with invisible technology integration.",
  },
  {
    icon: Code,
    label: "AUDIO EXCELLENCE",
    title: "Premium Sound",
    description: "Premium audio systems featuring Sonos, Steinway Lyngdorf, and custom architectural speakers.",
  },
  {
    icon: Layers,
    label: "ENTERTAINMENT",
    title: "Cinema Experience",
    description: "Stunning home theaters with C SEED displays and immersive multi-room entertainment.",
  },
];

export default function FeaturesGrid() {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: false,
    slidesToScroll: 1,
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-12">
          <div>
            <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
              SMART HOME INTELLIGENCE
            </p>
            <h2 className="text-4xl md:text-5xl font-light text-foreground" data-testid="text-features-title">
              Platform Features
            </h2>
          </div>
          
          <div className="hidden md:flex gap-3">
            <button
              onClick={scrollPrev}
              className="w-12 h-12 rounded-full border border-border hover-elevate active-elevate-2 flex items-center justify-center"
              data-testid="button-features-prev"
              aria-label="Previous features"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={scrollNext}
              className="w-12 h-12 rounded-full border border-border hover-elevate active-elevate-2 flex items-center justify-center"
              data-testid="button-features-next"
              aria-label="Next features"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="flex-[0_0_100%] min-w-0 md:flex-[0_0_calc(50%-12px)] lg:flex-[0_0_calc(33.333%-16px)]"
                data-testid={`card-feature-${index}`}
              >
                <div className="relative h-[400px] rounded-3xl overflow-hidden bg-gradient-to-br from-primary/20 via-primary/10 to-accent/20 border border-border/50 hover-elevate p-8 flex flex-col">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
                  
                  <div className="relative z-10">
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-background/50 backdrop-blur-sm border border-border/50 mb-4">
                      <span className="text-sm font-medium text-foreground">{index + 1}</span>
                    </div>
                    
                    <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider">
                      {feature.label}
                    </p>
                    
                    <h3 className="text-2xl md:text-3xl font-light mb-4 text-foreground" data-testid={`text-feature-title-${index}`}>
                      {feature.title}
                    </h3>
                  </div>

                  <div className="flex-1 flex items-center justify-center relative z-10">
                    <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-primary/30 to-accent/30 backdrop-blur-xl border border-white/20 flex items-center justify-center shadow-2xl">
                      <feature.icon className="w-16 h-16 text-primary" data-testid={`icon-feature-${index}`} />
                    </div>
                  </div>

                  <p className="relative z-10 text-sm text-muted-foreground leading-relaxed" data-testid={`text-feature-description-${index}`}>
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
