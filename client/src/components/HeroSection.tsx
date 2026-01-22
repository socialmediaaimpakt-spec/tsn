import { ChevronDown } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";
import Autoplay from "embla-carousel-autoplay";
import { useQuery } from "@tanstack/react-query";
import type { HeroSlide } from "@shared/schema";
import { motion, AnimatePresence } from "framer-motion";

import lutronHome from "@assets/website/lutron-3672936_luxury_portfolio_brochure-images-109_1763798644206.jpg";
import cseedN1_30 from "@assets/website/C SEED N1_30_1763798811502.jpg";
import cseedN1_31 from "@assets/website/C SEED N1_31_1763798811503.jpg";
import crestronControl from "@assets/website/final_composite_glow_clean_1763808587976.png";
import luxuryLiving from "@assets/website/CANVAS_1763815364382.png";

const defaultSlides = [
  { id: "default-1", image: lutronHome, alt: "Luxury Smart Home", position: "center", title: "Lutron Lighting", subtitle: "Precision light control for every moment" },
  { id: "default-2", image: luxuryLiving, alt: "Premium Living Room Design", position: "center", title: "Immersive Living", subtitle: "Where luxury meets intelligent design" },
  { id: "default-3", image: cseedN1_30, alt: "C SEED N1 Display", position: "center", title: "C SEED N1", subtitle: "The world's largest foldable TV" },
  { id: "default-4", image: cseedN1_31, alt: "C SEED Home Theater", position: "center", title: "Home Cinema", subtitle: "Cinematic experiences at home" },
  { id: "default-5", image: crestronControl, alt: "Crestron Smart Home Control", position: "center", title: "Crestron Control", subtitle: "Unified home automation" },
];

export default function HeroSection() {
  const { data: cmsSlides = [] } = useQuery<HeroSlide[]>({
    queryKey: ["/api/cms/hero-slides?active=true"],
  });

  const slides = cmsSlides && cmsSlides.length > 0
    ? cmsSlides.map(s => ({ 
        id: s.id, 
        image: s.imageUrl, 
        alt: s.title, 
        position: "center",
        title: s.title,
        subtitle: s.subtitle 
      }))
    : defaultSlides;

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 6000, stopOnInteraction: false }),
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
      <section className="relative h-screen overflow-hidden">
        <div className="absolute inset-0 z-0 overflow-hidden" ref={emblaRef}>
          <div className="flex">
            {slides.map((slide, index) => (
              <div
                key={slide.id || index}
                className="flex-[0_0_100%] min-w-0 relative"
                data-testid={`carousel-slide-${index}`}
              >
                <div
                  className={`w-full h-screen bg-cover ${slide.position === 'right' ? 'bg-right' : 'bg-center'}`}
                  style={{ backgroundImage: `url(${slide.image})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute inset-0 z-10 flex items-end justify-start pb-32 px-6 md:px-12 lg:px-20">
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedIndex}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl"
            >
              <div className="mb-4">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="h-px w-16 bg-gradient-to-r from-gold to-gold-light origin-left mb-6"
                />
                <p className="text-gold-light text-xs tracking-[0.3em] uppercase font-light mb-2">
                  20 Years of Excellence
                </p>
              </div>
              
              {slides[selectedIndex]?.title && (
                <h2 className="text-white text-4xl md:text-5xl lg:text-6xl font-light tracking-tight leading-[1.1] mb-4">
                  {slides[selectedIndex].title}
                </h2>
              )}
              
              {slides[selectedIndex]?.subtitle && (
                <p className="text-white/70 text-lg md:text-xl font-light tracking-wide">
                  {slides[selectedIndex].subtitle}
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute bottom-8 left-6 md:left-12 lg:left-20 z-10 flex items-center gap-4">
          <div 
            role="tablist" 
            aria-label="Carousel slides"
            className="flex gap-2"
          >
            {slides.map((_, index) => (
              <div
                key={index}
                role="tab"
                tabIndex={0}
                onClick={() => scrollTo(index)}
                onKeyDown={(e) => e.key === 'Enter' && scrollTo(index)}
                className={`cursor-pointer rounded-full transition-all duration-500 ${
                  index === selectedIndex 
                    ? "w-12 h-1.5 bg-gradient-to-r from-gold to-gold-light" 
                    : "w-6 h-1.5 bg-white/40"
                }`}
                data-testid={`carousel-dot-${index}`}
                aria-label={`Slide ${index + 1}`}
                aria-selected={index === selectedIndex}
              />
            ))}
          </div>
          <span className="text-white/40 text-sm font-light tabular-nums">
            {String(selectedIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
          </span>
        </div>

        <nav 
          className="absolute right-6 md:right-12 lg:right-20 top-1/2 -translate-y-1/2 z-10 hidden lg:flex flex-col gap-3"
          aria-label="Slide navigation"
        >
          {slides.map((_, index) => (
            <div
              key={index}
              role="tab"
              tabIndex={0}
              onClick={() => scrollTo(index)}
              onKeyDown={(e) => e.key === 'Enter' && scrollTo(index)}
              className="flex items-center gap-3 cursor-pointer"
              aria-label={`Go to slide ${index + 1}`}
              aria-selected={index === selectedIndex}
            >
              <span className={`text-xs tabular-nums ${
                index === selectedIndex ? "text-gold" : "text-white/40"
              }`}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className={`h-px ${
                index === selectedIndex 
                  ? "bg-gradient-to-r from-gold to-gold-light w-12" 
                  : "bg-white/30 w-8"
              }`} />
            </div>
          ))}
        </nav>
      </section>

      <section className="relative z-20 -mt-1">
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-transparent" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/30 to-transparent" />
          
          <div className="relative pt-20 pb-16 px-6">
            <div className="max-w-5xl mx-auto text-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <p className="text-gold text-xs tracking-[0.3em] uppercase font-light mb-6">
                  Architectural Intelligence
                </p>
              </motion.div>
              
              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.1 }}
                className="text-4xl md:text-6xl lg:text-7xl font-light mb-8 text-foreground leading-[1.1] tracking-tight"
                data-testid="text-hero-title"
              >
                Where Technology{" "}
                <span className="block mt-2">
                  <span className="text-gradient-gold">Becomes Invisible</span>
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="text-base md:text-lg text-muted-foreground max-w-3xl mx-auto font-light tracking-wide leading-relaxed mb-10"
                data-testid="text-hero-description"
              >
                Smart home technology that enhances your space without cluttering it. 
                We design complete home automation — lighting, audio, cinema, climate, security — 
                unified into one seamless experience that learns how you live.
              </motion.p>

              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="flex items-center justify-center"
              >
                <div className="flex flex-col items-center gap-2">
                  <span className="text-xs text-muted-foreground/60 uppercase tracking-widest">Explore</span>
                  <ChevronDown className="w-5 h-5 text-gold/60 animate-bounce" data-testid="icon-scroll-indicator" />
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
