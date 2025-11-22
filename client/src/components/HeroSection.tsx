import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useState } from "react";
import Autoplay from "embla-carousel-autoplay";

import livingRoom from "@assets/generated_images/luxury_living_room_lifestyle.png";
import bedroom from "@assets/generated_images/luxury_bedroom_lifestyle.png";
import homeTheater from "@assets/generated_images/luxury_home_theater_lifestyle.png";
import homeOffice from "@assets/generated_images/luxury_home_office_lifestyle.png";
import kitchen from "@assets/generated_images/luxury_kitchen_lifestyle.png";
import bathroom from "@assets/generated_images/luxury_bathroom_spa_lifestyle.png";

const slides = [
  { image: livingRoom, alt: "Luxury Living Room" },
  { image: bedroom, alt: "Luxury Bedroom" },
  { image: homeTheater, alt: "Home Theater" },
  { image: homeOffice, alt: "Home Office" },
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

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-32 text-center">
        <div className="backdrop-blur-2xl bg-white/10 border border-white/20 rounded-3xl p-12 md:p-16 shadow-2xl max-w-4xl mx-auto">
          <h1
            className="text-5xl md:text-7xl lg:text-8xl font-light mb-6 text-white leading-tight tracking-tight"
            data-testid="text-hero-title"
          >
            Intelligent living
            <br />
            <span className="font-normal">starts with AURA</span>
          </h1>

          <p
            className="text-lg md:text-xl text-white/80 mb-12 max-w-2xl mx-auto font-light"
            data-testid="text-hero-description"
          >
            Transform your home with seamless automation and architectural intelligence
          </p>

          <Button
            size="lg"
            className="backdrop-blur-md bg-white/90 text-foreground hover:bg-white border-0 text-lg px-8 hover-elevate active-elevate-2"
            data-testid="button-explore-now"
          >
            Schedule Consultation
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-2">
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
    </section>
  );
}
