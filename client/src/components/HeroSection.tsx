import { Button } from "@/components/ui/button";
import { ArrowRight, ChevronDown } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";
import Autoplay from "embla-carousel-autoplay";

import livingRoom from "@assets/generated_images/luxury_living_room_lifestyle.png";
import bedroom from "@assets/generated_images/luxury_bedroom_lifestyle.png";
import homeTheater from "@assets/generated_images/luxury_home_theater_lifestyle.png";
import homeOffice from "@assets/generated_images/luxury_home_office_lifestyle.png";
import kitchen from "@assets/generated_images/luxury_kitchen_lifestyle.png";
import bathroom from "@assets/generated_images/luxury_bathroom_spa_lifestyle.png";
import lutronHome from "@assets/lutron-3672936_luxury_portfolio_brochure-images-109_1763798644206.jpg";

const slides = [
  { image: lutronHome, alt: "Luxury Smart Home" },
  { image: livingRoom, alt: "Luxury Living Room" },
  { image: bedroom, alt: "Luxury Bedroom" },
  { image: homeTheater, alt: "Home Theater" },
  { image: kitchen, alt: "Luxury Kitchen" },
  { image: bathroom, alt: "Luxury Bathroom" },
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
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 z-0 overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {slides.map((slide, index) => (
            <div
              key={index}
              className="flex-[0_0_100%] min-w-0 relative"
              data-testid={`carousel-slide-${index}`}
            >
              <div
                className="w-full h-screen bg-cover bg-center"
                style={{ backgroundImage: `url(${slide.image})` }}
              >
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/60" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 z-10">
        <div className="backdrop-blur-xl bg-gradient-to-t from-black/60 via-black/40 to-transparent border-t border-white/20 pt-8 pb-6 px-6">
          <div className="max-w-6xl mx-auto text-center">
            <h1
              className="text-3xl md:text-5xl lg:text-6xl font-light mb-3 text-white leading-tight tracking-tight"
              data-testid="text-hero-title"
            >
              Intelligent living starts with AURA
            </h1>

            <p
              className="text-sm md:text-base text-white/90 mb-6 max-w-2xl mx-auto font-light"
              data-testid="text-hero-description"
            >
              Transform your home with seamless automation and architectural intelligence
            </p>

            <Button
              size="lg"
              className="backdrop-blur-md bg-white/10 text-white border border-white/30 hover:bg-white/20 text-sm md:text-base px-6 font-medium hover-elevate active-elevate-2"
              data-testid="button-explore-now"
            >
              Schedule Consultation
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>

            <div className="flex items-center justify-center gap-8 mt-6">
              <ChevronDown className="w-6 h-6 text-primary animate-bounce" data-testid="icon-scroll-indicator" />
              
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
              
              <div className="w-6" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
