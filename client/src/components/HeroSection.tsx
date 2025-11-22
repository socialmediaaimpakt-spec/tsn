import { Button } from "@/components/ui/button";
import { ArrowRight, ChevronDown } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";
import Autoplay from "embla-carousel-autoplay";

import lutronHome from "@assets/lutron-3672936_luxury_portfolio_brochure-images-109_1763798644206.jpg";
import cseedN1_30 from "@assets/C SEED N1_30_1763798811502.jpg";
import cseedN1_31 from "@assets/C SEED N1_31_1763798811503.jpg";
import basalteControl from "@assets/27_BASALTE_EVEPLUS_01072024_LR_2051 (met scherm)_1763799683921.jpg";
import basalteHome from "@assets/basalte-home-hero-big_1763801678336.jpg";

const slides = [
  { image: lutronHome, alt: "Luxury Smart Home", position: "center" },
  { image: cseedN1_30, alt: "C SEED N1 Display", position: "center" },
  { image: cseedN1_31, alt: "C SEED Home Theater", position: "center" },
  { image: basalteControl, alt: "Basalte Smart Control", position: "center" },
  { image: basalteHome, alt: "Basalte Home Control", position: "right" },
];

export default function HeroSection() {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 5000, stopOnInteraction: false }),
  ]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const scrollTo = useCallback(
    (index: number) => emblaApi && emblaApi.scrollTo(index),
    [emblaApi]
  );

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <>
      {/* Full-screen Carousel */}
      <section className="relative h-screen overflow-hidden">
        <div className="absolute inset-0 z-0 overflow-hidden" ref={emblaRef}>
          <div className="flex">
            {slides.map((slide, index) => (
              <div
                key={index}
                className="flex-[0_0_100%] min-w-0 relative"
                data-testid={`carousel-slide-${index}`}
              >
                <div
                  className={`w-full h-screen bg-cover ${slide.position === 'right' ? 'bg-right' : 'bg-center'}`}
                  style={{ backgroundImage: `url(${slide.image})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/40" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Carousel navigation dots - floating overlay */}
        <div className="absolute bottom-8 left-0 right-0 z-10 flex justify-center">
          <div className="flex gap-2">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => scrollTo(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === selectedIndex
                    ? "bg-white w-8"
                    : "bg-white/50 hover:bg-white/70"
                }`}
                data-testid={`carousel-dot-${index}`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Ribbon Content Section - Below Carousel */}
      <section className="relative z-20 -mt-1">
        <div className="glass-heavy border-t border-white/10 pt-16 pb-16 px-6 shadow-2xl shadow-black/40">
          <div className="max-w-6xl mx-auto text-center">
            <h1
              className="text-4xl md:text-6xl lg:text-7xl font-light mb-6 text-white leading-[1.1] tracking-tight"
              data-testid="text-hero-title"
            >
              Crafting <span className="bg-gradient-to-r from-primary via-cyan-300 to-primary bg-clip-text text-transparent">Intelligent Spaces</span>
            </h1>

            <p
              className="text-base md:text-lg text-white/80 mb-10 max-w-3xl mx-auto font-light tracking-wide leading-relaxed"
              data-testid="text-hero-description"
            >
              A new design philosophy where technology enhances architecture instead of competing with it. Intelligence that adapts to your lifestyle, your routines, and your space. Powered by <span className="text-white/90">AURA</span> — the Autonomous Unified Response Agent built by Trescent. A seamless blend of design, engineering, and next-generation intelligence.
            </p>

            <Button
              size="lg"
              className="glass-premium bg-white/10 text-white border border-white/30 hover:bg-white/20 text-sm md:text-base px-8 font-light tracking-wide glow-primary-hover hover-elevate active-elevate-2 shadow-lg shadow-primary/20"
              data-testid="button-explore-now"
            >
              Schedule Consultation
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>

            <div className="flex items-center justify-center mt-12">
              <ChevronDown className="w-6 h-6 text-primary animate-bounce opacity-60" data-testid="icon-scroll-indicator" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
